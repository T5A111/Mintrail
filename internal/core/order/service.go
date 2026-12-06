package order

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"errors"
	"fmt"
	"log/slog"
	"math/big"
	"strings"
	"time"

	"github.com/mintrail/mintrail/internal/chain"
	"github.com/mintrail/mintrail/internal/core/amount"
	"github.com/mintrail/mintrail/internal/core/bus"
	"github.com/mintrail/mintrail/internal/core/fx"
	"github.com/mintrail/mintrail/internal/core/hdwallet"
	"github.com/mintrail/mintrail/internal/storage"
)

const DefaultOrderTTL = 30 * time.Minute

var (
	ErrSetupNotComplete = errors.New("mintrail setup is not completed yet (missing xpub)")
	ErrLinkInactive     = errors.New("payment link is inactive")
)

// CreateOrderInput defines parameters for creating a new payment order.
type CreateOrderInput struct {
	ExternalID    string
	PaymentLinkID string
	Title         string
	AmountUSD     string // Decimal string e.g. "29.99" (mutually exclusive with AmountUnits)
	AmountUnits   string // Pre-validated base units string (optional)
	MetadataJSON  string
	RedirectURL   string
	TTL           time.Duration
}

// Service coordinates order creation, HD address derivation, on-chain transfer matching,
// expiration background loops, and Event Bus publishing.
type Service struct {
	db     *storage.DB
	bus    *bus.Bus
	logger *slog.Logger
}

func NewService(db *storage.DB, eventBus *bus.Bus, logger *slog.Logger) *Service {
	if logger == nil {
		logger = slog.Default()
	}
	return &Service{
		db:     db,
		bus:    eventBus,
		logger: logger,
	}
}

// CreateOrder validates amount strictly with math/big, allocates a unique receiving address
// (xPub HD mode) or unique micro-decimal amount on a single wallet address (Quick Mode),
// persists the order, and emits OnOrderCreated.
func (s *Service) CreateOrder(ctx context.Context, in CreateOrderInput) (storage.Order, error) {
	mode, _ := s.db.GetSettingOrDefault(ctx, storage.SettingReceiveMode, storage.ReceiveModeXPub)

	var units *big.Int
	var err error
	if in.AmountUnits != "" {
		units, err = amount.ParseRawUnits(in.AmountUnits)
	} else {
		units, err = amount.ParsePositiveUnits(in.AmountUSD, amount.StablecoinDecimals)
	}
	if err != nil {
		return storage.Order{}, fmt.Errorf("invalid order amount: %w", err)
	}
	if units.Sign() <= 0 {
		return storage.Order{}, amount.ErrNonPositive
	}

	title := strings.TrimSpace(in.Title)
	if title == "" {
		title = "Mintrail Payment"
	}

	ttl := in.TTL
	if ttl <= 0 {
		ttl = DefaultOrderTTL
	}

	orderID, err := newOrderID()
	if err != nil {
		return storage.Order{}, err
	}

	meta := strings.TrimSpace(in.MetadataJSON)
	if meta == "" {
		meta = "{}"
	}

	baseOrder := storage.Order{
		ID:            orderID,
		ExternalID:    strings.TrimSpace(in.ExternalID),
		PaymentLinkID: strings.TrimSpace(in.PaymentLinkID),
		Title:         title,
		AmountUnits:   units.String(),
		Status:        storage.OrderStatusPending,
		MetadataJSON:  meta,
		RedirectURL:   strings.TrimSpace(in.RedirectURL),
		ExpiresAt:     time.Now().UTC().Add(ttl),
	}

	var created storage.Order
	if mode == storage.ReceiveModeAddress {
		staticAddr, addrErr := s.db.GetSetting(ctx, storage.SettingStaticAddress)
		if addrErr != nil || strings.TrimSpace(staticAddr) == "" {
			return storage.Order{}, ErrSetupNotComplete
		}
		baseOrder.ReceiveAddress = staticAddr
		created, err = s.db.CreateOrderStaticAtomic(ctx, baseOrder, units)
	} else {
		xpub, xpubErr := s.db.GetSetting(ctx, storage.SettingXPub)
		if xpubErr != nil || strings.TrimSpace(xpub) == "" {
			return storage.Order{}, ErrSetupNotComplete
		}
		created, err = s.db.CreateOrderAtomic(ctx, baseOrder, func(index uint32) (string, error) {
			return hdwallet.DeriveEVMAddress(xpub, index)
		})
	}
	if err != nil {
		return storage.Order{}, err
	}

	s.publishOrderEvent(ctx, bus.EventOrderCreated, created, 0)
	return created, nil
}

// CreateOrderFromLink creates a fresh order from an active PaymentLink slug.
func (s *Service) CreateOrderFromLink(ctx context.Context, slug string) (storage.Order, error) {
	return s.CreateOrderFromLinkWithMetadata(ctx, slug, "")
}

// CreateOrderFromLinkWithMetadata creates a fresh order from an active PaymentLink slug
// and attaches optional JSON metadata (e.g. vendor license domain binding).
func (s *Service) CreateOrderFromLinkWithMetadata(ctx context.Context, slug, metadataJSON string) (storage.Order, error) {
	link, err := s.db.GetPaymentLinkBySlug(ctx, slug)
	if err != nil {
		return storage.Order{}, err
	}
	if !link.Active {
		return storage.Order{}, ErrLinkInactive
	}
	units := link.AmountUnits
	if link.Currency != "" && link.Currency != "USD" && link.FiatAmount != "" {
		if liveUnits, fxErr := fx.ConvertToUSDUnits(ctx, link.FiatAmount, link.Currency); fxErr == nil && liveUnits.Sign() > 0 {
			units = liveUnits.String()
		}
	}
	return s.CreateOrder(ctx, CreateOrderInput{
		PaymentLinkID: link.ID,
		Title:         link.Title,
		AmountUnits:   units,
		MetadataJSON:  metadataJSON,
		RedirectURL:   link.RedirectURL,
	})
}

// HandleIncomingTransfer matches a detected ERC-20 transfer against active orders on ToAddress:
// - When 1 active order watches ToAddress (always true in xPub mode), matches if AmountUnits >= order.AmountUnits.
// - When multiple active orders share ToAddress (Quick Mode single 0x address), matches exact AmountUnits.
func (s *Service) HandleIncomingTransfer(ctx context.Context, tr chain.IncomingTransfer) error {
	if tr.AmountUnits == nil || tr.AmountUnits.Sign() <= 0 {
		return nil
	}
	if tr.TxHash != "" {
		if used, err := s.db.IsTxHashUsed(ctx, tr.TxHash); err == nil && used {
			s.logger.Warn("ignoring already-credited tx_hash (replay protection)", "tx", tr.TxHash, "chain", tr.ChainID)
			return nil
		}
	}
	candidates, err := s.db.ListActiveOrdersByAddress(ctx, tr.ToAddress)
	if err != nil {
		return err
	}
	if len(candidates) == 0 {
		return nil
	}

	var matched *storage.Order
	if len(candidates) == 1 {
		expectedUnits, parseErr := amount.ParseRawUnits(candidates[0].AmountUnits)
		if parseErr != nil {
			return fmt.Errorf("parse order %s amount_units: %w", candidates[0].ID, parseErr)
		}
		if tr.AmountUnits.Cmp(expectedUnits) < 0 {
			s.logger.Warn("underpaid transfer detected; order remains pending",
				"order_id", candidates[0].ID,
				"chain", tr.ChainID,
				"token", tr.TokenSymbol,
				"tx", tr.TxHash,
				"expected", expectedUnits.String(),
				"received", tr.AmountUnits,
			)
			if s.bus != nil {
				s.bus.Publish(ctx, bus.Event{
					Type: bus.EventOrderUnderpaid,
					Payload: bus.OrderEventPayload{
						OrderID:        candidates[0].ID,
						ExternalID:     candidates[0].ExternalID,
						PaymentLinkID:  candidates[0].PaymentLinkID,
						Title:          candidates[0].Title,
						Status:         candidates[0].Status,
						AmountUnits:    expectedUnits,
						ReceivedUnits:  new(big.Int).Set(tr.AmountUnits),
						ReceiveAddress: candidates[0].ReceiveAddress,
						PaidChainID:    tr.ChainID,
						PaidToken:      tr.TokenSymbol,
						PaidTxHash:     tr.TxHash,
						Confirmations:  tr.Confirmations,
						MetadataJSON:   candidates[0].MetadataJSON,
						OccurredAt:     time.Now().UTC(),
					},
				})
			}
			return nil
		}
		matched = &candidates[0]
	} else {
		// Multiple active orders on the same static 0x address: match exact micro-amount.
		for i := range candidates {
			expectedUnits, parseErr := amount.ParseRawUnits(candidates[i].AmountUnits)
			if parseErr == nil && tr.AmountUnits.Cmp(expectedUnits) == 0 {
				matched = &candidates[i]
				break
			}
		}
		if matched == nil {
			return nil
		}
	}

	ord := *matched

	chainCfg, err := s.db.GetChainConfig(ctx, tr.ChainID)
	requiredConfs := uint64(1)
	if err == nil && chainCfg.RequiredConfirmations > 0 {
		requiredConfs = chainCfg.RequiredConfirmations
	}

	if tr.Confirmations < requiredConfs {
		updated, err := s.db.UpdateOrderConfirming(
			ctx, ord.ID, tr.ChainID, tr.TokenSymbol, tr.TxHash, tr.AmountUnits.String(), tr.BlockNumber,
		)
		if err != nil {
			return err
		}
		if updated {
			refreshed, _ := s.db.GetOrderByID(ctx, ord.ID)
			s.publishOrderEvent(ctx, bus.EventOrderConfirming, refreshed, tr.Confirmations)
		}
		return nil
	}

	transitioned, err := s.db.MarkOrderPaid(
		ctx, ord.ID, tr.ChainID, tr.TokenSymbol, tr.TxHash, tr.AmountUnits.String(), tr.BlockNumber,
	)
	if err != nil {
		return err
	}
	if transitioned {
		refreshed, _ := s.db.GetOrderByID(ctx, ord.ID)
		s.logger.Info("order marked paid",
			"order_id", refreshed.ID,
			"chain", tr.ChainID,
			"token", tr.TokenSymbol,
			"tx", tr.TxHash,
			"amount_units", tr.AmountUnits.String(),
		)
		s.publishOrderEvent(ctx, bus.EventOrderPaid, refreshed, tr.Confirmations)
	}
	return nil
}

// HandleIncomingNonEVMTransfer matches an incoming TRON (TRC20) or Solana (SPL)
// transfer against active pending orders by exact AmountUnits.
func (s *Service) HandleIncomingNonEVMTransfer(ctx context.Context, tr chain.IncomingTransfer) error {
	if tr.AmountUnits == nil || tr.AmountUnits.Sign() <= 0 {
		return nil
	}
	if tr.TxHash != "" {
		if used, err := s.db.IsTxHashUsed(ctx, tr.TxHash); err == nil && used {
			s.logger.Warn("ignoring already-credited non-EVM tx_hash (replay protection)", "tx", tr.TxHash, "chain", tr.ChainID)
			return nil
		}
	}
	pending, err := s.db.ListOrders(ctx, 100)
	if err != nil {
		return err
	}
	var matched *storage.Order
	for i := range pending {
		o := pending[i]
		if o.Status != storage.OrderStatusPending && o.Status != storage.OrderStatusConfirming {
			continue
		}
		if o.PaidTxHash != "" && strings.EqualFold(o.PaidTxHash, tr.TxHash) {
			return nil
		}
		reqAmt, parseErr := amount.ParseRawUnits(o.AmountUnits)
		if parseErr != nil {
			continue
		}
		if tr.AmountUnits.Cmp(reqAmt) == 0 {
			matched = &o
			break
		}
	}
	if matched == nil {
		return nil
	}
	transitioned, err := s.db.MarkOrderPaid(ctx, matched.ID, tr.ChainID, tr.TokenSymbol, tr.TxHash, tr.AmountUnits.String(), tr.BlockNumber)
	if err != nil {
		return err
	}
	if transitioned {
		updated, err := s.db.GetOrderByID(ctx, matched.ID)
		if err == nil {
			s.publishOrderEvent(ctx, bus.EventOrderPaid, updated, tr.Confirmations)
		}
	}
	return nil
}

// ManualMarkPaid lets an admin force-confirm a pending, confirming, or expired order after verifying
// receipt in their own wallet (e.g. exchange withdrawal fee dust or late transfer).
func (s *Service) ManualMarkPaid(ctx context.Context, orderID, txHash string) (storage.Order, error) {
	ord, err := s.db.GetOrderByID(ctx, orderID)
	if err != nil {
		return storage.Order{}, err
	}
	if ord.Status == storage.OrderStatusPaid {
		return ord, nil
	}
	tx := strings.TrimSpace(txHash)
	if tx == "" {
		tx = "manual_" + ord.ID
	}
	transitioned, err := s.db.ForceMarkOrderPaid(ctx, ord.ID, "manual", "USDC", tx, ord.AmountUnits, 0)
	if err != nil {
		return storage.Order{}, err
	}
	updated, err := s.db.GetOrderByID(ctx, ord.ID)
	if err != nil {
		return storage.Order{}, err
	}
	if transitioned {
		s.publishOrderEvent(ctx, bus.EventOrderPaid, updated, 1)
	}
	return updated, nil
}

// RunExpirationLoop periodically expires pending orders past expires_at and emits OnOrderExpired.
func (s *Service) RunExpirationLoop(ctx context.Context, interval time.Duration) {
	if interval <= 0 {
		interval = 15 * time.Second
	}
	ticker := time.NewTicker(interval)
	defer ticker.Stop()

	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			expired, err := s.db.ExpireStaleOrders(ctx, time.Now().UTC())
			if err != nil {
				if ctx.Err() == nil {
					s.logger.Warn("expire stale orders failed", "error", err)
				}
				continue
			}
			for _, ord := range expired {
				s.publishOrderEvent(ctx, bus.EventOrderExpired, ord, 0)
			}
		}
	}
}

func (s *Service) publishOrderEvent(ctx context.Context, evType bus.EventType, ord storage.Order, confs uint64) {
	if s.bus == nil {
		return
	}
	amtUnits, _ := amount.ParseRawUnits(ord.AmountUnits)
	recUnits, _ := amount.ParseRawUnits(ord.ReceivedUnits)
	if amtUnits == nil {
		amtUnits = big.NewInt(0)
	}
	if recUnits == nil {
		recUnits = big.NewInt(0)
	}

	s.bus.Publish(ctx, bus.Event{
		Type: evType,
		Payload: bus.OrderEventPayload{
			OrderID:        ord.ID,
			ExternalID:     ord.ExternalID,
			PaymentLinkID:  ord.PaymentLinkID,
			Title:          ord.Title,
			Status:         ord.Status,
			AmountUnits:    amtUnits,
			ReceivedUnits:  recUnits,
			ReceiveAddress: ord.ReceiveAddress,
			PaidChainID:    ord.PaidChainID,
			PaidToken:      ord.PaidToken,
			PaidTxHash:     ord.PaidTxHash,
			Confirmations:  confs,
			MetadataJSON:   ord.MetadataJSON,
			OccurredAt:     time.Now().UTC(),
		},
	})
}

func newOrderID() (string, error) {
	b := make([]byte, 12)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	return "ord_" + hex.EncodeToString(b), nil
}
