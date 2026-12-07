package chain

import (
	"context"
	"math/big"
)

// ChainFamily identifies the underlying blockchain execution family.
// Designed for EVM out-of-the-box and extensible to Solana / Tron (TRC-20) in Pro.
type ChainFamily string

const (
	FamilyEVM    ChainFamily = "evm"
	FamilySolana ChainFamily = "solana"
	FamilyTron   ChainFamily = "tron"
)

// TokenSpec describes a supported stablecoin contract on a specific chain.
type TokenSpec struct {
	Symbol   string `json:"symbol"`   // "USDC" | "USDT"
	Contract string `json:"contract"` // Lowercase normalized contract address
	Decimals uint8  `json:"decimals"` // 6 for USDC/USDT
}

// ChainSpec holds static metadata and default public RPC endpoints for a network.
type ChainSpec struct {
	ChainID               string      `json:"chain_id"`
	Family                ChainFamily `json:"family"`
	Name                  string      `json:"name"`
	EVMChainID            uint64      `json:"evm_chain_id,omitempty"`
	IsTestnet             bool        `json:"is_testnet"`
	DefaultRPCURLs        []string    `json:"default_rpc_urls"`
	ExplorerTxURLTemplate string      `json:"explorer_tx_url_template"`
	RequiredConfirmations uint64      `json:"required_confirmations"`
	Tokens                []TokenSpec `json:"tokens"`
}

// IncomingTransfer represents a detected stablecoin transfer to a monitored order address.
type IncomingTransfer struct {
	ChainID       string
	TokenSymbol   string
	TokenContract string
	ToAddress     string
	FromAddress   string
	AmountUnits   *big.Int // Strictly math/big in smallest token units
	TxHash        string
	BlockNumber   uint64
	Confirmations uint64
}

// AddressProvider supplies currently active order receiving addresses to watchers.
type AddressProvider interface {
	// ActiveAddresses returns a map of normalized address -> orderID for pending/confirming orders.
	ActiveAddresses(ctx context.Context, family ChainFamily) (map[string]string, error)
}

// CheckpointStore persists per-chain scanned block height for zero-missed-order recovery.
type CheckpointStore interface {
	GetLastScannedBlock(ctx context.Context, chainID string) (uint64, error)
	SetLastScannedBlock(ctx context.Context, chainID string, block uint64) error
}

// TransferHandler is invoked whenever a ChainWatcher detects a matching stablecoin transfer.
type TransferHandler func(ctx context.Context, transfer IncomingTransfer) error

// ChainWatcher abstracts blockchain-specific transfer monitoring.
// Every enabled chain runs inside its own goroutine governed by context.Context.
type ChainWatcher interface {
	ChainID() string
	Family() ChainFamily
	Run(ctx context.Context, onTransfer TransferHandler) error
}
