package hdwallet

import (
	"bytes"
	"crypto/hmac"
	"crypto/sha256"
	"crypto/sha512"
	"encoding/binary"
	"errors"
	"fmt"
	"math/big"
	"strings"

	"github.com/ethereum/go-ethereum/common"
	"github.com/ethereum/go-ethereum/crypto"
)

const (
	// BIP-32 serialization length is always 78 bytes (+ 4 byte Base58Check checksum = 82 bytes).
	extendedKeyLen = 78
	// FirstHardenedChild is 2^31; public-key-only derivation (CKDpub) can only derive non-hardened indices.
	FirstHardenedChild = uint32(0x80000000)
)

var (
	// Mainnet xpub: 0x0488B21E, Testnet tpub: 0x043587CF
	versionXPub = []byte{0x04, 0x88, 0xb2, 0x1e}
	versionTPub = []byte{0x04, 0x35, 0x87, 0xcf}
	// Explicitly recognized private key prefixes to reject immediately.
	versionXPrv = []byte{0x04, 0x88, 0xad, 0xe4}
	versionTPrv = []byte{0x04, 0x35, 0x83, 0x94}

	ErrPrivateKeyRejected = errors.New("private extended keys (xprv/tprv) are strictly rejected; provide an xpub only")
	ErrInvalidXPub        = errors.New("invalid extended public key (xpub)")
	ErrHardenedIndex      = errors.New("cannot derive hardened child index from public key")
)

// ExtendedPubKey represents a validated BIP-32 extended public key (zero private key material).
type ExtendedPubKey struct {
	version     [4]byte
	depth       byte
	fingerprint [4]byte
	childNum    uint32
	chainCode   [32]byte
	pubKey      [33]byte
}

// ParseXPub validates a Base58Check-encoded BIP-32 extended public key (xpub/tpub).
// It strictly rejects xprv/tprv keys to guarantee Mintrail's zero-private-key security boundary.
func ParseXPub(xpub string) (*ExtendedPubKey, error) {
	trimmed := strings.TrimSpace(xpub)
	if trimmed == "" {
		return nil, fmt.Errorf("%w: empty input", ErrInvalidXPub)
	}

	raw, err := base58CheckDecode(trimmed)
	if err != nil {
		return nil, fmt.Errorf("%w: %v", ErrInvalidXPub, err)
	}
	if len(raw) != extendedKeyLen {
		return nil, fmt.Errorf("%w: unexpected decoded length %d", ErrInvalidXPub, len(raw))
	}

	ver := raw[0:4]
	if bytes.Equal(ver, versionXPrv) || bytes.Equal(ver, versionTPrv) {
		return nil, ErrPrivateKeyRejected
	}
	if !bytes.Equal(ver, versionXPub) && !bytes.Equal(ver, versionTPub) {
		return nil, fmt.Errorf("%w: unsupported version prefix %x", ErrInvalidXPub, ver)
	}

	keyBytes := raw[45:78]
	if _, err := crypto.DecompressPubkey(keyBytes); err != nil {
		return nil, fmt.Errorf("%w: invalid secp256k1 compressed public key", ErrInvalidXPub)
	}

	k := &ExtendedPubKey{
		depth:    raw[4],
		childNum: binary.BigEndian.Uint32(raw[9:13]),
	}
	copy(k.version[:], ver)
	copy(k.fingerprint[:], raw[5:9])
	copy(k.chainCode[:], raw[13:45])
	copy(k.pubKey[:], keyBytes)

	return k, nil
}

// DeriveChild performs BIP-32 public parent -> public child derivation (CKDpub).
func (k *ExtendedPubKey) DeriveChild(index uint32) (*ExtendedPubKey, error) {
	if index >= FirstHardenedChild {
		return nil, ErrHardenedIndex
	}

	// Data = serP(K_par) || ser32(i)
	var data [37]byte
	copy(data[0:33], k.pubKey[:])
	binary.BigEndian.PutUint32(data[33:37], index)

	mac := hmac.New(sha512.New, k.chainCode[:])
	_, _ = mac.Write(data[:])
	ilIr := mac.Sum(nil)
	il := ilIr[:32]
	ir := ilIr[32:]

	curve := crypto.S256()
	ilInt := new(big.Int).SetBytes(il)
	if ilInt.Sign() == 0 || ilInt.Cmp(curve.Params().N) >= 0 {
		return nil, errors.New("derived scalar out of secp256k1 order range")
	}

	parentPub, err := crypto.DecompressPubkey(k.pubKey[:])
	if err != nil {
		return nil, fmt.Errorf("decompress parent pubkey: %w", err)
	}

	// K_i = point(parse256(I_L)) + K_par
	ilX, ilY := curve.ScalarBaseMult(il)
	childX, childY := curve.Add(ilX, ilY, parentPub.X, parentPub.Y)
	if childX == nil || childY == nil {
		return nil, errors.New("derived point is at infinity")
	}

	childPub := *parentPub
	childPub.X = childX
	childPub.Y = childY
	compressed := crypto.CompressPubkey(&childPub)

	child := &ExtendedPubKey{
		version:  k.version,
		depth:    k.depth + 1,
		childNum: index,
	}
	copy(child.chainCode[:], ir)
	copy(child.pubKey[:], compressed)

	return child, nil
}

// EVMAddress computes the EIP-55 checksummed Ethereum address (Keccak-256 of uncompressed pubkey).
func (k *ExtendedPubKey) EVMAddress() (common.Address, error) {
	pub, err := crypto.DecompressPubkey(k.pubKey[:])
	if err != nil {
		return common.Address{}, err
	}
	return crypto.PubkeyToAddress(*pub), nil
}

// DeriveEVMAddress derives an external EVM receiving address at path `0/{index}`
// from an account-level xPub (e.g. exported at m/44'/60'/0').
// If the xPub is already at depth 4 (e.g. m/44'/60'/0'/0), it derives `{index}` directly.
func DeriveEVMAddress(xpub string, index uint32) (string, error) {
	key, err := ParseXPub(xpub)
	if err != nil {
		return "", err
	}

	branch := key
	if key.depth < 4 {
		branch, err = key.DeriveChild(0)
		if err != nil {
			return "", fmt.Errorf("derive external branch 0: %w", err)
		}
	}

	leaf, err := branch.DeriveChild(index)
	if err != nil {
		return "", fmt.Errorf("derive address index %d: %w", index, err)
	}

	addr, err := leaf.EVMAddress()
	if err != nil {
		return "", err
	}
	return addr.Hex(), nil
}

// PreviewAddresses validates xpub and returns the first `count` derived EVM addresses
// for instant verification in the Setup Wizard.
func PreviewAddresses(xpub string, count int) ([]string, error) {
	if count <= 0 {
		count = 3
	}
	if count > 20 {
		count = 20
	}

	key, err := ParseXPub(xpub)
	if err != nil {
		return nil, err
	}

	branch := key
	if key.depth < 4 {
		branch, err = key.DeriveChild(0)
		if err != nil {
			return nil, err
		}
	}

	addrs := make([]string, 0, count)
	for i := uint32(0); i < uint32(count); i++ {
		leaf, err := branch.DeriveChild(i)
		if err != nil {
			return nil, err
		}
		addr, err := leaf.EVMAddress()
		if err != nil {
			return nil, err
		}
		addrs = append(addrs, addr.Hex())
	}
	return addrs, nil
}

// --- Pure Go Base58Check decoder ---

const base58Alphabet = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz"

var base58Index = func() [256]int8 {
	var table [256]int8
	for i := range table {
		table[i] = -1
	}
	for i := 0; i < len(base58Alphabet); i++ {
		table[base58Alphabet[i]] = int8(i)
	}
	return table
}()

func base58CheckDecode(input string) ([]byte, error) {
	decoded, err := base58Decode(input)
	if err != nil {
		return nil, err
	}
	if len(decoded) < 5 {
		return nil, errors.New("base58 payload too short")
	}

	payload := decoded[:len(decoded)-4]
	checksum := decoded[len(decoded)-4:]

	first := sha256.Sum256(payload)
	second := sha256.Sum256(first[:])
	if !bytes.Equal(checksum, second[:4]) {
		return nil, errors.New("base58check checksum mismatch")
	}
	return payload, nil
}

func base58Decode(input string) ([]byte, error) {
	result := big.NewInt(0)
	base := big.NewInt(58)

	for i := 0; i < len(input); i++ {
		ch := input[i]
		val := base58Index[ch]
		if val < 0 {
			return nil, fmt.Errorf("invalid base58 character %q", ch)
		}
		result.Mul(result, base)
		result.Add(result, big.NewInt(int64(val)))
	}

	raw := result.Bytes()
	leadingZeros := 0
	for leadingZeros < len(input) && input[leadingZeros] == '1' {
		leadingZeros++
	}

	out := make([]byte, leadingZeros+len(raw))
	copy(out[leadingZeros:], raw)
	return out, nil
}
