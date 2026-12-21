package chain

import "strings"

// DefaultChains returns the built-in EVM networks (Base, Arbitrum, Polygon + testnets)
// with official USDC/USDT contract addresses and free public RPC defaults.
func DefaultChains() []ChainSpec {
	return []ChainSpec{
		{
			ChainID:               "base",
			Family:                FamilyEVM,
			Name:                  "Base",
			EVMChainID:            8453,
			IsTestnet:             false,
			DefaultRPCURLs:        []string{"https://mainnet.base.org", "https://base-rpc.publicnode.com"},
			ExplorerTxURLTemplate: "https://basescan.org/tx/%s",
			RequiredConfirmations: 2,
			Tokens: []TokenSpec{
				{Symbol: "USDC", Contract: "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913", Decimals: 6},
				{Symbol: "USDT", Contract: "0xfde4c96c8593536e31f229ea8f37b2ada2699bb2", Decimals: 6},
			},
		},
		{
			ChainID:               "arbitrum",
			Family:                FamilyEVM,
			Name:                  "Arbitrum One",
			EVMChainID:            42161,
			IsTestnet:             false,
			DefaultRPCURLs:        []string{"https://arb1.arbitrum.io/rpc", "https://arbitrum-one-rpc.publicnode.com"},
			ExplorerTxURLTemplate: "https://arbiscan.io/tx/%s",
			RequiredConfirmations: 2,
			Tokens: []TokenSpec{
				{Symbol: "USDC", Contract: "0xaf88d065e77c8cc2239327c5edb3a432268e5831", Decimals: 6},
				{Symbol: "USDT", Contract: "0xfd086bc7cd5c481dcc9c85ebe478a1c0b69fcbb9", Decimals: 6},
			},
		},
		{
			ChainID:               "polygon",
			Family:                FamilyEVM,
			Name:                  "Polygon PoS",
			EVMChainID:            137,
			IsTestnet:             false,
			DefaultRPCURLs:        []string{"https://polygon-rpc.com", "https://polygon-bor-rpc.publicnode.com"},
			ExplorerTxURLTemplate: "https://polygonscan.com/tx/%s",
			RequiredConfirmations: 5,
			Tokens: []TokenSpec{
				{Symbol: "USDC", Contract: "0x3c499c542cef5e3811e1192ce70d8cc03d5c3359", Decimals: 6},
				{Symbol: "USDT", Contract: "0xc2132d05d31c914a87c6611c10748aeb04b58e8f", Decimals: 6},
			},
		},
		{
			ChainID:               "bsc",
			Family:                FamilyEVM,
			Name:                  "BNB Smart Chain",
			EVMChainID:            56,
			IsTestnet:             false,
			DefaultRPCURLs:        []string{"https://bsc-dataseed.binance.org", "https://bsc-rpc.publicnode.com"},
			ExplorerTxURLTemplate: "https://bscscan.com/tx/%s",
			RequiredConfirmations: 3,
			Tokens: []TokenSpec{
				{Symbol: "USDT", Contract: "0x55d398326f99059ff775485246999027b3197955", Decimals: 18},
				{Symbol: "USDC", Contract: "0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d", Decimals: 18},
			},
		},
		{
			ChainID:               "base-sepolia",
			Family:                FamilyEVM,
			Name:                  "Base Sepolia (Testnet)",
			EVMChainID:            84532,
			IsTestnet:             true,
			DefaultRPCURLs:        []string{"https://sepolia.base.org", "https://base-sepolia-rpc.publicnode.com"},
			ExplorerTxURLTemplate: "https://sepolia.basescan.org/tx/%s",
			RequiredConfirmations: 1,
			Tokens: []TokenSpec{
				{Symbol: "USDC", Contract: "0x036cbd53842c5426634e7929541ec2318f3dcf7e", Decimals: 6},
			},
		},
		{
			ChainID:               "arbitrum-sepolia",
			Family:                FamilyEVM,
			Name:                  "Arbitrum Sepolia (Testnet)",
			EVMChainID:            421614,
			IsTestnet:             true,
			DefaultRPCURLs:        []string{"https://sepolia-rollup.arbitrum.io/rpc", "https://arbitrum-sepolia-rpc.publicnode.com"},
			ExplorerTxURLTemplate: "https://sepolia.arbiscan.io/tx/%s",
			RequiredConfirmations: 1,
			Tokens: []TokenSpec{
				{Symbol: "USDC", Contract: "0x75faf114eafb1bdbe2f0316df893fd58ce46aa4d", Decimals: 6},
			},
		},
		{
			ChainID:               "polygon-amoy",
			Family:                FamilyEVM,
			Name:                  "Polygon Amoy (Testnet)",
			EVMChainID:            80002,
			IsTestnet:             true,
			DefaultRPCURLs:        []string{"https://rpc-amoy.polygon.technology", "https://polygon-amoy-bor-rpc.publicnode.com"},
			ExplorerTxURLTemplate: "https://amoy.polygonscan.com/tx/%s",
			RequiredConfirmations: 2,
			Tokens: []TokenSpec{
				{Symbol: "USDC", Contract: "0x41e94eb019c0762f9bfcf9fb1e58725bfb0e7582", Decimals: 6},
			},
		},
	}
}

// FindSpec looks up a built-in ChainSpec by chain ID.
func FindSpec(chainID string) (ChainSpec, bool) {
	target := strings.ToLower(strings.TrimSpace(chainID))
	for _, spec := range DefaultChains() {
		if spec.ChainID == target {
			return spec, true
		}
	}
	return ChainSpec{}, false
}
