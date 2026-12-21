package main

import (
	"context"
	"crypto/ecdsa"
	"crypto/hmac"
	"crypto/sha512"
	"encoding/binary"
	"encoding/json"
	"flag"
	"fmt"
	"math/big"
	"os"
	"strings"
	"time"

	"github.com/ethereum/go-ethereum"
	"github.com/ethereum/go-ethereum/common"
	"github.com/ethereum/go-ethereum/core/types"
	"github.com/ethereum/go-ethereum/crypto"
	"github.com/ethereum/go-ethereum/ethclient"
	"github.com/mintrail/mintrail/internal/chain"
	"github.com/mintrail/mintrail/internal/core/amount"
)

// Standalone 100% LOCAL xPub/xPrv Sweep Tool for Mintrail merchants.
// Private keys NEVER touch your server — run this tool on your own computer to sweep
// USDC/USDT from derived xPub order addresses into your main wallet in one command.
//
// Usage:
//   # 1. Dry-run (inspect balances safely without sending transactions):
//   mintrail-sweep -chain base -token USDC -to 0xYourMainWallet -file mintrail-sweep-list.json -xprv xprv...
//
//   # 2. Execute sweep (broadcast ERC-20 transfer to your main wallet):
//   mintrail-sweep -chain base -token USDC -to 0xYourMainWallet -file mintrail-sweep-list.json -xprv xprv... -execute

var (
	erc20BalanceOfSel = crypto.Keccak256([]byte("balanceOf(address)"))[:4]
	erc20TransferSel  = crypto.Keccak256([]byte("transfer(address,uint256)"))[:4]
)

type sweepFile struct {
	Addresses []struct {
		DerivationIndex uint32 `json:"derivation_index"`
		Address         string `json:"address"`
	} `json:"addresses"`
}

func main() {
	chainID := flag.String("chain", "base", "Network: base | arbitrum | polygon | bsc")
	tokenSym := flag.String("token", "USDC", "Token symbol: USDC | USDT")
	toAddrStr := flag.String("to", "", "Destination main wallet address (0x...)")
	filePath := flag.String("file", "", "Optional sweep-list.json exported from Mintrail Admin")
	fromIdx := flag.Uint("from", 0, "Start derivation index (when -file is not set)")
	endIdx := flag.Uint("end", 20, "End derivation index inclusive (when -file is not set)")
	rpcOverride := flag.String("rpc", "", "Optional custom RPC URL")
	xprvFlag := flag.String("xprv", "", "Account extended private key (xprv...) matching your xPub (or set MINTRAIL_SWEEP_XPRV)")
	execute := flag.Bool("execute", false, "Broadcast sweep transactions (default false = safe dry-run preview)")
	flag.Parse()

	if !common.IsHexAddress(*toAddrStr) {
		fmt.Fprintln(os.Stderr, "error: please provide a valid destination wallet address via -to 0x...")
		os.Exit(1)
	}
	destAddr := common.HexToAddress(*toAddrStr)

	xprv := strings.TrimSpace(*xprvFlag)
	if xprv == "" {
		xprv = strings.TrimSpace(os.Getenv("MINTRAIL_SWEEP_XPRV"))
	}
	if xprv == "" {
		fmt.Fprintln(os.Stderr, "error: please provide your extended private key via -xprv or MINTRAIL_SWEEP_XPRV env var")
		os.Exit(1)
	}

	parentKey, parentChainCode, err := decodeXPrv(xprv)
	if err != nil {
		fmt.Fprintf(os.Stderr, "error decoding xprv: %v\n", err)
		os.Exit(1)
	}

	spec, ok := chain.FindSpec(*chainID)
	if !ok {
		fmt.Fprintf(os.Stderr, "error: unsupported chain %q\n", *chainID)
		os.Exit(1)
	}
	var tok chain.TokenSpec
	foundTok := false
	for _, t := range spec.Tokens {
		if strings.EqualFold(t.Symbol, *tokenSym) {
			tok = t
			foundTok = true
			break
		}
	}
	if !foundTok {
		fmt.Fprintf(os.Stderr, "error: token %s not configured on %s\n", *tokenSym, spec.Name)
		os.Exit(1)
	}

	rpcURL := strings.TrimSpace(*rpcOverride)
	if rpcURL == "" && len(spec.DefaultRPCURLs) > 0 {
		rpcURL = spec.DefaultRPCURLs[0]
	}

	// Collect derivation indices to scan
	var indices []uint32
	if *filePath != "" {
		raw, err := os.ReadFile(*filePath)
		if err != nil {
			fmt.Fprintf(os.Stderr, "error reading %s: %v\n", *filePath, err)
			os.Exit(1)
		}
		var sf sweepFile
		if err := json.Unmarshal(raw, &sf); err != nil {
			fmt.Fprintf(os.Stderr, "error parsing %s: %v\n", *filePath, err)
			os.Exit(1)
		}
		for _, item := range sf.Addresses {
			indices = append(indices, item.DerivationIndex)
		}
	} else {
		for i := *fromIdx; i <= *endIdx; i++ {
			indices = append(indices, uint32(i))
		}
	}

	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Minute)
	defer cancel()

	client, err := ethclient.DialContext(ctx, rpcURL)
	if err != nil {
		fmt.Fprintf(os.Stderr, "error connecting to RPC %s: %v\n", rpcURL, err)
		os.Exit(1)
	}
	defer client.Close()

	tokenContract := common.HexToAddress(tok.Contract)
	evmChainID := new(big.Int).SetUint64(spec.EVMChainID)
	totalFound := big.NewInt(0)
	sweptCount := 0

	fmt.Printf("Scanning %d derived addresses on %s (%s) -> destination %s\n",
		len(indices), spec.Name, tok.Symbol, destAddr.Hex())
	if !*execute {
		fmt.Println("[DRY-RUN MODE] No transactions will be broadcast. Pass -execute to sweep funds.")
	}
	fmt.Println(strings.Repeat("-", 72))

	for _, idx := range indices {
		privKey, err := deriveChildPriv(parentKey, parentChainCode, idx)
		if err != nil {
			fmt.Fprintf(os.Stderr, "#%d derive failed: %v\n", idx, err)
			continue
		}
		addr := crypto.PubkeyToAddress(privKey.PublicKey)

		bal, err := queryERC20Balance(ctx, client, tokenContract, addr)
		if err != nil {
			fmt.Fprintf(os.Stderr, "#%d (%s) balance query failed: %v\n", idx, addr.Hex(), err)
			continue
		}
		if bal.Sign() <= 0 {
			continue
		}

		totalFound.Add(totalFound, bal)
		humanBal := amount.FormatUnits(bal, tok.Decimals)
		nativeBal, _ := client.BalanceAt(ctx, addr, nil)

		fmt.Printf("#%-4d %s | %s %s | gas=%.6f\n",
			idx, addr.Hex(), humanBal, tok.Symbol, float64(nativeBal.Uint64())/1e18)

		if !*execute {
			continue
		}
		if nativeBal == nil || nativeBal.Sign() == 0 {
			fmt.Printf("   -> SKIPPED (address has 0 native gas; send a tiny amount of ETH/BNB/POL to %s first)\n", addr.Hex())
			continue
		}

		txHash, err := broadcastERC20Transfer(ctx, client, evmChainID, privKey, tokenContract, destAddr, bal)
		if err != nil {
			fmt.Printf("   -> FAILED: %v\n", err)
			continue
		}
		sweptCount++
		fmt.Printf("   -> SWEPT! tx: %s\n", fmt.Sprintf(spec.ExplorerTxURLTemplate, txHash))
	}

	fmt.Println(strings.Repeat("-", 72))
	fmt.Printf("Total balance found: %s %s\n", amount.FormatUnits(totalFound, tok.Decimals), tok.Symbol)
	if *execute {
		fmt.Printf("Successfully swept %d addresses to %s\n", sweptCount, destAddr.Hex())
	}
}

func queryERC20Balance(ctx context.Context, client *ethclient.Client, contract, owner common.Address) (*big.Int, error) {
	data := make([]byte, 36)
	copy(data[:4], erc20BalanceOfSel)
	copy(data[16:36], owner.Bytes())
	res, err := client.CallContract(ctx, ethereum.CallMsg{To: &contract, Data: data}, nil)
	if err != nil {
		return nil, err
	}
	return new(big.Int).SetBytes(res), nil
}

func broadcastERC20Transfer(
	ctx context.Context,
	client *ethclient.Client,
	chainID *big.Int,
	privKey *ecdsa.PrivateKey,
	contract, to common.Address,
	val *big.Int,
) (string, error) {
	from := crypto.PubkeyToAddress(privKey.PublicKey)
	nonce, err := client.PendingNonceAt(ctx, from)
	if err != nil {
		return "", err
	}
	gasPrice, err := client.SuggestGasPrice(ctx)
	if err != nil {
		return "", err
	}
	data := make([]byte, 68)
	copy(data[:4], erc20TransferSel)
	copy(data[16:36], to.Bytes())
	valBytes := val.Bytes()
	copy(data[68-len(valBytes):68], valBytes)

	gasLimit := uint64(85_000)
	tx := types.NewTransaction(nonce, contract, big.NewInt(0), gasLimit, gasPrice, data)
	signed, err := types.SignTx(tx, types.LatestSignerForChainID(chainID), privKey)
	if err != nil {
		return "", err
	}
	if err := client.SendTransaction(ctx, signed); err != nil {
		return "", err
	}
	return signed.Hash().Hex(), nil
}

// --- Minimal pure-Go BIP-32 non-hardened private child derivation (xprv -> m/.../index) ---

const base58Alphabet = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz"

func decodeXPrv(xprv string) (*big.Int, []byte, error) {
	raw, err := base58Decode(xprv)
	if err != nil || len(raw) != 82 {
		return nil, nil, fmt.Errorf("invalid xprv length")
	}
	// Version 0x0488ade4 = mainnet xprv
	if raw[0] != 0x04 || raw[1] != 0x88 || raw[2] != 0xad || raw[3] != 0xe4 {
		return nil, nil, fmt.Errorf("not a valid mainnet xprv key")
	}
	chainCode := make([]byte, 32)
	copy(chainCode, raw[13:45])
	if raw[45] != 0x00 {
		return nil, nil, fmt.Errorf("invalid private key prefix in xprv")
	}
	keyInt := new(big.Int).SetBytes(raw[46:78])
	return keyInt, chainCode, nil
}

func deriveChildPriv(parentKey *big.Int, chainCode []byte, index uint32) (*ecdsa.PrivateKey, error) {
	if index >= 0x80000000 {
		return nil, fmt.Errorf("hardened index unsupported")
	}
	curve := crypto.S256()
	px, py := curve.ScalarBaseMult(parentKey.Bytes())
	compPub := crypto.CompressPubkey(&ecdsa.PublicKey{Curve: curve, X: px, Y: py})

	data := make([]byte, 37)
	copy(data[:33], compPub)
	binary.BigEndian.PutUint32(data[33:], index)

	mac := hmac.New(sha512.New, chainCode)
	mac.Write(data)
	I := mac.Sum(nil)

	il := new(big.Int).SetBytes(I[:32])
	childInt := new(big.Int).Add(il, parentKey)
	childInt.Mod(childInt, curve.Params().N)

	privBytes := childInt.FillBytes(make([]byte, 32))
	return crypto.ToECDSA(privBytes)
}

func base58Decode(s string) ([]byte, error) {
	val := big.NewInt(0)
	base := big.NewInt(58)
	for _, r := range s {
		idx := strings.IndexRune(base58Alphabet, r)
		if idx < 0 {
			return nil, fmt.Errorf("invalid base58 character %q", r)
		}
		val.Mul(val, base)
		val.Add(val, big.NewInt(int64(idx)))
	}
	decoded := val.Bytes()
	leadingZeros := 0
	for _, r := range s {
		if r == '1' {
			leadingZeros++
		} else {
			break
		}
	}
	out := make([]byte, leadingZeros+len(decoded))
	copy(out[leadingZeros:], decoded)
	return out, nil
}
