package storage

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"math/big"
	"strconv"
	"strings"
	"time"

	"github.com/mintrail/mintrail/internal/chain"
)

const (
	OrderStatusPending    = "pending"
	OrderStatusConfirming = "confirming"
	OrderStatusPaid       = "paid"
	OrderStatusExpired    = "expired"
)

// Order represents a persisted payment order with its unique HD-derived receiving address.
type Order struct {
	ID              string     `json:"id"`
	ExternalID      string     `json:"external_id"`
	PaymentLinkID   string     `json:"payment_link_id"`
	Title           string     `json:"title"`
	AmountUnits     string     `json:"amount_units"`   // Base-10 integer string (6 decimals)
	ReceivedUnits   string     `json:"received_units"` // Base-10 integer string (6 decimals)
	Status          string     `json:"status"`
	DerivationIndex uint32     `json:"derivation_index"`
	ReceiveAddress  string     `json:"receive_address"` // Lowercase normalized 0x address
	PaidChainID     string     `json:"paid_chain_id"`
	PaidToken       string     `json:"paid_token"`
	PaidTxHash      string     `json:"paid_tx_hash"`
	PaidBlockNumber uint64     `json:"paid_block_number"`
	MetadataJSON    string     `json:"metadata_json"`
	RedirectURL     string     `json:"redirect_url"`
	ExpiresAt       time.Time  `json:"expires_at"`
	PaidAt          *time.Time `json:"paid_at,omitempty"`
	CreatedAt       time.Time  `json:"created_at"`
	UpdatedAt       time.Time  `json:"updated_at"`
}

// CreateOrderAtomic atomically allocates the next BIP-44 derivation index, invokes deriveFn
// to compute the unique receiving address from xPub, and inserts the order in one transaction.
func (db *DB) CreateOrderAtomic(
	ctx context.Context,
	order Order,
	deriveFn func(index uint32) (string, error),
) (Order, error) {
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return Order{}, fmt.Errorf("begin create order tx: %w", err)
	}
	defer func() { _ = tx.Rollback() }()

	var nextIdx uint32
	var rawIdx string
	err = tx.QueryRowContext(ctx, `SELECT value FROM settings WHERE key = ?`, SettingXPubNextIndex).Scan(&rawIdx)
	if err != nil && !errors.Is(err, sql.ErrNoRows) {
		return Order{}, fmt.Errorf("read xpub_next_index: %w", err)
	}
	if rawIdx != "" {
		parsed, parseErr := strconv.ParseUint(rawIdx, 10, 32)
		if parseErr != nil {
			return Order{}, fmt.Errorf("invalid xpub_next_index %q: %w", rawIdx, parseErr)
		}
		nextIdx = uint32(parsed)
	}

	var gen uint32 = 1
	var rawGen string
	err = tx.QueryRowContext(ctx, `SELECT value FROM settings WHERE key = ?`, SettingXPubGeneration).Scan(&rawGen)
	if err != nil && !errors.Is(err, sql.ErrNoRows) {
		return Order{}, fmt.Errorf("read xpub_generation: %w", err)
	}
	if rawGen != "" {
		if parsed, parseErr := strconv.ParseUint(rawGen, 10, 32); parseErr == nil && parsed > 0 {
			gen = uint32(parsed)
		}
	}

	addr, err := deriveFn(nextIdx)
	if err != nil {
		return Order{}, fmt.Errorf("derive address for index %d: %w", nextIdx, err)
	}
	normalizedAddr := strings.ToLower(strings.TrimSpace(addr))

	if _, err := tx.ExecContext(ctx, `
		INSERT INTO settings (key, value, updated_at)
		VALUES (?, ?, CURRENT_TIMESTAMP)
		ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP
	`, SettingXPubNextIndex, strconv.FormatUint(uint64(nextIdx+1), 10)); err != nil {
		return Order{}, fmt.Errorf("increment xpub_next_index: %w", err)
	}

	order.DerivationIndex = nextIdx
	order.ReceiveAddress = normalizedAddr
	if order.Status == "" {
		order.Status = OrderStatusPending
	}
	if order.ReceivedUnits == "" {
		order.ReceivedUnits = "0"
	}
	if order.MetadataJSON == "" {
		order.MetadataJSON = "{}"
	}

	var linkID any
	if order.PaymentLinkID != "" {
		linkID = order.PaymentLinkID
	}

	if _, err := tx.ExecContext(ctx, `
		INSERT INTO orders (
			id, external_id, payment_link_id, title, amount_units, received_units,
			status, xpub_generation, derivation_index, receive_address, metadata_json, redirect_url, expires_at
		) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
	`,
		order.ID, order.ExternalID, linkID, order.Title, order.AmountUnits, order.ReceivedUnits,
		order.Status, gen, order.DerivationIndex, order.ReceiveAddress, order.MetadataJSON,
		order.RedirectURL, order.ExpiresAt.UTC(),
	); err != nil {
		return Order{}, fmt.Errorf("insert order: %w", err)
	}

	if err := tx.Commit(); err != nil {
		return Order{}, fmt.Errorf("commit create order tx: %w", err)
	}

	return db.GetOrderByID(ctx, order.ID)
}

// CreateOrderStaticAtomic creates an order in Quick Mode (single 0x wallet address)
// by atomically allocating the smallest unused micro-decimal offset (+0.0001, +0.0002...)
// using math/big so concurrent pending orders on the same address never collide.
func (db *DB) CreateOrderStaticAtomic(ctx context.Context, order Order, baseUnits *big.Int) (Order, error) {
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return Order{}, fmt.Errorf("begin static order tx: %w", err)
	}
	defer func() { _ = tx.Rollback() }()

	normalizedAddr := strings.ToLower(strings.TrimSpace(order.ReceiveAddress))

	var seq uint32
	var rawSeq string
	err = tx.QueryRowContext(ctx, `SELECT value FROM settings WHERE key = ?`, SettingStaticNextSeq).Scan(&rawSeq)
	if err != nil && !errors.Is(err, sql.ErrNoRows) {
		return Order{}, fmt.Errorf("read static_next_seq: %w", err)
	}
	if rawSeq != "" {
		if parsed, pErr := strconv.ParseUint(rawSeq, 10, 32); pErr == nil {
			seq = uint32(parsed)
		}
	}

	// Collect all currently active amount_units for this static address.
	rows, err := tx.QueryContext(ctx, `
		SELECT amount_units FROM orders
		WHERE receive_address = ? AND status IN (?, ?)
	`, normalizedAddr, OrderStatusPending, OrderStatusConfirming)
	if err != nil {
		return Order{}, fmt.Errorf("query active static amounts: %w", err)
	}
	usedAmounts := make(map[string]struct{})
	for rows.Next() {
		var amt string
		if scanErr := rows.Scan(&amt); scanErr == nil {
			usedAmounts[amt] = struct{}{}
		}
	}
	_ = rows.Close()

	// Find smallest unique micro-offset (+0.0001 = +100 units) in math/big.
	step := big.NewInt(100)
	candidate := new(big.Int).Set(baseUnits)
	for offset := int64(1); offset <= 9999; offset++ {
		c := new(big.Int).Add(baseUnits, new(big.Int).Mul(big.NewInt(offset), step))
		if _, taken := usedAmounts[c.String()]; !taken {
			candidate = c
			break
		}
	}

	if _, err := tx.ExecContext(ctx, `
		INSERT INTO settings (key, value, updated_at)
		VALUES (?, ?, CURRENT_TIMESTAMP)
		ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP
	`, SettingStaticNextSeq, strconv.FormatUint(uint64(seq+1), 10)); err != nil {
		return Order{}, fmt.Errorf("increment static_next_seq: %w", err)
	}

	order.DerivationIndex = seq
	order.ReceiveAddress = normalizedAddr
	order.AmountUnits = candidate.String()
	if order.Status == "" {
		order.Status = OrderStatusPending
	}
	if order.ReceivedUnits == "" {
		order.ReceivedUnits = "0"
	}
	if order.MetadataJSON == "" {
		order.MetadataJSON = "{}"
	}

	var linkID any
	if order.PaymentLinkID != "" {
		linkID = order.PaymentLinkID
	}

	if _, err := tx.ExecContext(ctx, `
		INSERT INTO orders (
			id, external_id, payment_link_id, title, amount_units, received_units,
			status, xpub_generation, derivation_index, receive_address, metadata_json, redirect_url, expires_at
		) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?)
	`,
		order.ID, order.ExternalID, linkID, order.Title, order.AmountUnits, order.ReceivedUnits,
		order.Status, order.DerivationIndex, order.ReceiveAddress, order.MetadataJSON,
		order.RedirectURL, order.ExpiresAt.UTC(),
	); err != nil {
		return Order{}, fmt.Errorf("insert static order: %w", err)
	}

	if err := tx.Commit(); err != nil {
		return Order{}, fmt.Errorf("commit static order tx: %w", err)
	}
	return db.GetOrderByID(ctx, order.ID)
}

// ListActiveOrdersByAddress returns all pending/confirming orders watching a receiving address.
func (db *DB) ListActiveOrdersByAddress(ctx context.Context, addr string) ([]Order, error) {
	rows, err := db.QueryContext(ctx, `
		SELECT id, external_id, COALESCE(payment_link_id, ''), title, amount_units, received_units,
		       status, derivation_index, receive_address, paid_chain_id, paid_token, paid_tx_hash,
		       paid_block_number, metadata_json, redirect_url, expires_at, paid_at, created_at, updated_at
		FROM orders
		WHERE receive_address = ? AND status IN (?, ?)
		ORDER BY created_at ASC
	`, strings.ToLower(strings.TrimSpace(addr)), OrderStatusPending, OrderStatusConfirming)
	if err != nil {
		return nil, fmt.Errorf("list active orders by address: %w", err)
	}
	defer func() { _ = rows.Close() }()

	var out []Order
	for rows.Next() {
		var o Order
		var paidAt sql.NullTime
		if err := rows.Scan(
			&o.ID, &o.ExternalID, &o.PaymentLinkID, &o.Title, &o.AmountUnits, &o.ReceivedUnits,
			&o.Status, &o.DerivationIndex, &o.ReceiveAddress, &o.PaidChainID, &o.PaidToken, &o.PaidTxHash,
			&o.PaidBlockNumber, &o.MetadataJSON, &o.RedirectURL, &o.ExpiresAt, &paidAt, &o.CreatedAt, &o.UpdatedAt,
		); err != nil {
			return nil, err
		}
		if paidAt.Valid {
			t := paidAt.Time
			o.PaidAt = &t
		}
		out = append(out, o)
	}
	return out, rows.Err()
}

func (db *DB) GetOrderByID(ctx context.Context, id string) (Order, error) {
	return db.getOrder(ctx, `WHERE id = ?`, id)
}

func (db *DB) UpdateOrderMetadata(ctx context.Context, orderID, metadataJSON string) error {
	_, err := db.ExecContext(ctx, `
		UPDATE orders SET metadata_json = ?, updated_at = CURRENT_TIMESTAMP
		WHERE id = ?
	`, metadataJSON, orderID)
	return err
}

func (db *DB) GetOrderByAddress(ctx context.Context, addr string) (Order, error) {
	return db.getOrder(ctx, `WHERE receive_address = ?`, strings.ToLower(strings.TrimSpace(addr)))
}

func (db *DB) getOrder(ctx context.Context, where string, arg any) (Order, error) {
	row := db.QueryRowContext(ctx, `
		SELECT id, external_id, COALESCE(payment_link_id, ''), title, amount_units, received_units,
		       status, derivation_index, receive_address, paid_chain_id, paid_token, paid_tx_hash,
		       paid_block_number, metadata_json, redirect_url, expires_at, paid_at, created_at, updated_at
		FROM orders `+where, arg)

	var o Order
	var paidAt sql.NullTime
	if err := row.Scan(
		&o.ID, &o.ExternalID, &o.PaymentLinkID, &o.Title, &o.AmountUnits, &o.ReceivedUnits,
		&o.Status, &o.DerivationIndex, &o.ReceiveAddress, &o.PaidChainID, &o.PaidToken, &o.PaidTxHash,
		&o.PaidBlockNumber, &o.MetadataJSON, &o.RedirectURL, &o.ExpiresAt, &paidAt, &o.CreatedAt, &o.UpdatedAt,
	); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return Order{}, ErrNotFound
		}
		return Order{}, fmt.Errorf("get order: %w", err)
	}
	if paidAt.Valid {
		t := paidAt.Time
		o.PaidAt = &t
	}
	return o, nil
}

func (db *DB) ListOrders(ctx context.Context, limit int) ([]Order, error) {
	if limit <= 0 || limit > 200 {
		limit = 50
	}
	rows, err := db.QueryContext(ctx, `
		SELECT id, external_id, COALESCE(payment_link_id, ''), title, amount_units, received_units,
		       status, derivation_index, receive_address, paid_chain_id, paid_token, paid_tx_hash,
		       paid_block_number, metadata_json, redirect_url, expires_at, paid_at, created_at, updated_at
		FROM orders
		ORDER BY created_at DESC
		LIMIT ?
	`, limit)
	if err != nil {
		return nil, fmt.Errorf("list orders: %w", err)
	}
	defer func() { _ = rows.Close() }()

	var out []Order
	for rows.Next() {
		var o Order
		var paidAt sql.NullTime
		if err := rows.Scan(
			&o.ID, &o.ExternalID, &o.PaymentLinkID, &o.Title, &o.AmountUnits, &o.ReceivedUnits,
			&o.Status, &o.DerivationIndex, &o.ReceiveAddress, &o.PaidChainID, &o.PaidToken, &o.PaidTxHash,
			&o.PaidBlockNumber, &o.MetadataJSON, &o.RedirectURL, &o.ExpiresAt, &paidAt, &o.CreatedAt, &o.UpdatedAt,
		); err != nil {
			return nil, err
		}
		if paidAt.Valid {
			t := paidAt.Time
			o.PaidAt = &t
		}
		out = append(out, o)
	}
	return out, rows.Err()
}

// ActiveAddresses implements chain.AddressProvider.
// Returns lowercase receiving addresses -> orderID for all pending or confirming orders.
func (db *DB) ActiveAddresses(ctx context.Context, family chain.ChainFamily) (map[string]string, error) {
	if family != chain.FamilyEVM {
		return map[string]string{}, nil
	}
	rows, err := db.QueryContext(ctx, `
		SELECT receive_address, id
		FROM orders
		WHERE status IN (?, ?)
	`, OrderStatusPending, OrderStatusConfirming)
	if err != nil {
		return nil, fmt.Errorf("query active addresses: %w", err)
	}
	defer func() { _ = rows.Close() }()

	result := make(map[string]string)
	for rows.Next() {
		var addr, id string
		if err := rows.Scan(&addr, &id); err != nil {
			return nil, err
		}
		result[strings.ToLower(addr)] = id
	}
	return result, rows.Err()
}

// UpdateOrderConfirming transitions a pending order to confirming upon detecting a transfer.
func (db *DB) UpdateOrderConfirming(ctx context.Context, orderID, chainID, token, txHash, receivedUnits string, blockNum uint64) (bool, error) {
	res, err := db.ExecContext(ctx, `
		UPDATE orders
		SET status = ?, paid_chain_id = ?, paid_token = ?, paid_tx_hash = ?,
		    paid_block_number = ?, received_units = ?, updated_at = CURRENT_TIMESTAMP
		WHERE id = ? AND status IN (?, ?)
	`, OrderStatusConfirming, chainID, token, txHash, blockNum, receivedUnits, orderID, OrderStatusPending, OrderStatusConfirming)
	if err != nil {
		return false, fmt.Errorf("update order confirming: %w", err)
	}
	n, _ := res.RowsAffected()
	return n > 0, nil
}

// MarkOrderPaid atomically marks a pending/confirming order as paid.
// Returns transitioned=true only on the first transition (idempotent protection).
func (db *DB) MarkOrderPaid(ctx context.Context, orderID, chainID, token, txHash, receivedUnits string, blockNum uint64) (bool, error) {
	res, err := db.ExecContext(ctx, `
		UPDATE orders
		SET status = ?, paid_chain_id = ?, paid_token = ?, paid_tx_hash = ?,
		    paid_block_number = ?, received_units = ?, paid_at = CURRENT_TIMESTAMP,
		    updated_at = CURRENT_TIMESTAMP
		WHERE id = ? AND status IN (?, ?)
	`, OrderStatusPaid, chainID, token, txHash, blockNum, receivedUnits, orderID, OrderStatusPending, OrderStatusConfirming)
	if err != nil {
		return false, fmt.Errorf("mark order paid: %w", err)
	}
	n, _ := res.RowsAffected()
	return n > 0, nil
}

// IsTxHashUsed reports whether txHash has already been credited to any order (replay protection).
func (db *DB) IsTxHashUsed(ctx context.Context, txHash string) (bool, error) {
	txHash = strings.TrimSpace(txHash)
	if txHash == "" {
		return false, nil
	}
	var exists int
	err := db.QueryRowContext(ctx, `
		SELECT 1 FROM orders WHERE LOWER(paid_tx_hash) = LOWER(?) AND status = ? LIMIT 1
	`, txHash, OrderStatusPaid).Scan(&exists)
	if errors.Is(err, sql.ErrNoRows) {
		return false, nil
	}
	if err != nil {
		return false, fmt.Errorf("check tx_hash used: %w", err)
	}
	return true, nil
}

// ForceMarkOrderPaid allows an admin to mark a pending, confirming, or expired order as paid.
func (db *DB) ForceMarkOrderPaid(ctx context.Context, orderID, chainID, token, txHash, receivedUnits string, blockNum uint64) (bool, error) {
	res, err := db.ExecContext(ctx, `
		UPDATE orders
		SET status = ?, paid_chain_id = ?, paid_token = ?, paid_tx_hash = ?,
		    paid_block_number = ?, received_units = ?, paid_at = CURRENT_TIMESTAMP,
		    updated_at = CURRENT_TIMESTAMP
		WHERE id = ? AND status IN (?, ?, ?)
	`, OrderStatusPaid, chainID, token, txHash, blockNum, receivedUnits, orderID, OrderStatusPending, OrderStatusConfirming, OrderStatusExpired)
	if err != nil {
		return false, fmt.Errorf("force mark order paid: %w", err)
	}
	n, _ := res.RowsAffected()
	return n > 0, nil
}

// ExpireStaleOrders marks pending orders whose expires_at <= now as expired and returns them.
func (db *DB) ExpireStaleOrders(ctx context.Context, now time.Time) ([]Order, error) {
	rows, err := db.QueryContext(ctx, `
		SELECT id FROM orders WHERE status = ? AND expires_at <= ?
	`, OrderStatusPending, now.UTC())
	if err != nil {
		return nil, fmt.Errorf("find stale orders: %w", err)
	}
	var ids []string
	for rows.Next() {
		var id string
		if err := rows.Scan(&id); err != nil {
			_ = rows.Close()
			return nil, err
		}
		ids = append(ids, id)
	}
	_ = rows.Close()

	var expired []Order
	for _, id := range ids {
		res, err := db.ExecContext(ctx, `
			UPDATE orders SET status = ?, updated_at = CURRENT_TIMESTAMP
			WHERE id = ? AND status = ?
		`, OrderStatusExpired, id, OrderStatusPending)
		if err != nil {
			return expired, err
		}
		if n, _ := res.RowsAffected(); n > 0 {
			if ord, err := db.GetOrderByID(ctx, id); err == nil {
				expired = append(expired, ord)
			}
		}
	}
	return expired, nil
}

// OrderFilter specifies search, status/chain filters, and pagination for listing orders.
type OrderFilter struct {
	Query   string
	Status  string
	ChainID string
	Limit   int
	Offset  int
}

// SearchOrders returns filtered, paginated orders along with the total matching count.
func (db *DB) SearchOrders(ctx context.Context, f OrderFilter) ([]Order, int, error) {
	if f.Limit <= 0 || f.Limit > 200 {
		f.Limit = 25
	}
	if f.Offset < 0 {
		f.Offset = 0
	}

	var conds []string
	var args []any

	if q := strings.TrimSpace(f.Query); q != "" {
		like := "%" + q + "%"
		conds = append(conds, `(id LIKE ? OR external_id LIKE ? OR title LIKE ? OR paid_tx_hash LIKE ? OR receive_address LIKE ?)`)
		args = append(args, like, like, like, like, like)
	}
	if st := strings.TrimSpace(f.Status); st != "" && st != "all" {
		if st == OrderStatusPending {
			conds = append(conds, `status IN (?, ?)`)
			args = append(args, OrderStatusPending, OrderStatusConfirming)
		} else {
			conds = append(conds, `status = ?`)
			args = append(args, st)
		}
	}
	if ch := strings.TrimSpace(f.ChainID); ch != "" && ch != "all" {
		conds = append(conds, `paid_chain_id = ?`)
		args = append(args, ch)
	}

	where := ""
	if len(conds) > 0 {
		where = "WHERE " + strings.Join(conds, " AND ")
	}

	var total int
	if err := db.QueryRowContext(ctx, `SELECT COUNT(*) FROM orders `+where, args...).Scan(&total); err != nil {
		return nil, 0, fmt.Errorf("count orders: %w", err)
	}

	queryArgs := append(append([]any{}, args...), f.Limit, f.Offset)
	rows, err := db.QueryContext(ctx, `
		SELECT id, external_id, COALESCE(payment_link_id, ''), title, amount_units, received_units,
		       status, derivation_index, receive_address, paid_chain_id, paid_token, paid_tx_hash,
		       paid_block_number, metadata_json, redirect_url, expires_at, paid_at, created_at, updated_at
		FROM orders `+where+`
		ORDER BY created_at DESC
		LIMIT ? OFFSET ?
	`, queryArgs...)
	if err != nil {
		return nil, 0, fmt.Errorf("search orders: %w", err)
	}
	defer func() { _ = rows.Close() }()

	var out []Order
	for rows.Next() {
		var o Order
		var paidAt sql.NullTime
		if err := rows.Scan(
			&o.ID, &o.ExternalID, &o.PaymentLinkID, &o.Title, &o.AmountUnits, &o.ReceivedUnits,
			&o.Status, &o.DerivationIndex, &o.ReceiveAddress, &o.PaidChainID, &o.PaidToken, &o.PaidTxHash,
			&o.PaidBlockNumber, &o.MetadataJSON, &o.RedirectURL, &o.ExpiresAt, &paidAt, &o.CreatedAt, &o.UpdatedAt,
		); err != nil {
			return nil, 0, err
		}
		if paidAt.Valid {
			t := paidAt.Time
			o.PaidAt = &t
		}
		out = append(out, o)
	}
	return out, total, rows.Err()
}

// RevenueStats holds exact math/big revenue totals across today, 7d, 30d, and all-time.
type RevenueStats struct {
	TodayUnits     *big.Int
	TodayCount     int
	Last7dUnits    *big.Int
	Last7dCount    int
	Last30dUnits   *big.Int
	Last30dCount   int
	TotalUnits     *big.Int
	TotalPaidCount int
}

// GetRevenueStats aggregates paid order revenue using math/big.
func (db *DB) GetRevenueStats(ctx context.Context) (RevenueStats, error) {
	stats := RevenueStats{
		TodayUnits:   new(big.Int),
		Last7dUnits:  new(big.Int),
		Last30dUnits: new(big.Int),
		TotalUnits:   new(big.Int),
	}
	rows, err := db.QueryContext(ctx, `
		SELECT amount_units, received_units, paid_at, created_at
		FROM orders
		WHERE status = ?
	`, OrderStatusPaid)
	if err != nil {
		return stats, fmt.Errorf("get revenue stats: %w", err)
	}
	defer func() { _ = rows.Close() }()

	now := time.Now().UTC()
	todayStart := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, time.UTC)
	d7 := now.Add(-7 * 24 * time.Hour)
	d30 := now.Add(-30 * 24 * time.Hour)

	for rows.Next() {
		var amtStr, recvStr string
		var paidAtNull sql.NullTime
		var createdAt time.Time
		if err := rows.Scan(&amtStr, &recvStr, &paidAtNull, &createdAt); err != nil {
			return stats, err
		}
		paidAt := createdAt
		if paidAtNull.Valid {
			paidAt = paidAtNull.Time
		}
		u, ok := new(big.Int).SetString(recvStr, 10)
		if !ok || u.Sign() <= 0 {
			u, _ = new(big.Int).SetString(amtStr, 10)
		}
		if u == nil {
			u = new(big.Int)
		}
		stats.TotalUnits.Add(stats.TotalUnits, u)
		stats.TotalPaidCount++
		if !paidAt.Before(todayStart) {
			stats.TodayUnits.Add(stats.TodayUnits, u)
			stats.TodayCount++
		}
		if !paidAt.Before(d7) {
			stats.Last7dUnits.Add(stats.Last7dUnits, u)
			stats.Last7dCount++
		}
		if !paidAt.Before(d30) {
			stats.Last30dUnits.Add(stats.Last30dUnits, u)
			stats.Last30dCount++
		}
	}
	return stats, rows.Err()
}
