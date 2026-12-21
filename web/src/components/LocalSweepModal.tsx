import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { HDKey } from '@scure/bip32';
import { mnemonicToSeedSync, validateMnemonic } from '@scure/bip39';
import { wordlist as english } from '@scure/bip39/wordlists/english';
import {
  createPublicClient,
  createWalletClient,
  formatEther,
  formatUnits,
  http,
  isAddress,
  type Chain,
} from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { arbitrum, base, bsc, polygon } from 'viem/chains';
import { useAccount, useConnect, useSendTransaction, useSwitchChain } from 'wagmi';
import {
  AlertCircle,
  ArrowRightLeft,
  CheckCircle2,
  ExternalLink,
  Fuel,
  Loader2,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { pickLocale, useI18n } from '../lib/i18n';

const erc20Abi = [
  {
    name: 'balanceOf',
    type: 'function',
    stateMutability: 'view',
    inputs: [{ name: 'owner', type: 'address' }],
    outputs: [{ name: '', type: 'uint256' }],
  },
  {
    name: 'transfer',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'to', type: 'address' },
      { name: 'amount', type: 'uint256' },
    ],
    outputs: [{ name: '', type: 'bool' }],
  },
] as const;

interface SweepChainCfg {
  id: string;
  label: string;
  viemChain: Chain;
  rpc: string;
  explorerTx: string;
  tokens: { symbol: string; contract: `0x${string}`; decimals: number }[];
}

const SWEEP_CHAINS: SweepChainCfg[] = [
  {
    id: 'base',
    label: 'Base',
    viemChain: base,
    rpc: 'https://mainnet.base.org',
    explorerTx: 'https://basescan.org/tx/',
    tokens: [
      { symbol: 'USDC', contract: '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913', decimals: 6 },
      { symbol: 'USDT', contract: '0xfde4c96c8593536e31f229ea8f37b2ada2699bb2', decimals: 6 },
    ],
  },
  {
    id: 'arbitrum',
    label: 'Arbitrum One',
    viemChain: arbitrum,
    rpc: 'https://arb1.arbitrum.io/rpc',
    explorerTx: 'https://arbiscan.io/tx/',
    tokens: [
      { symbol: 'USDC', contract: '0xaf88d065e77c8cc2239327c5edb3a432268e5831', decimals: 6 },
      { symbol: 'USDT', contract: '0xfd086bc7cd5c481dcc9c85ebe478a1c0b69fcbb9', decimals: 6 },
    ],
  },
  {
    id: 'polygon',
    label: 'Polygon PoS',
    viemChain: polygon,
    rpc: 'https://polygon-bor-rpc.publicnode.com',
    explorerTx: 'https://polygonscan.com/tx/',
    tokens: [
      { symbol: 'USDC', contract: '0x3c499c542cef5e3811e1192ce70d8cc03d5c3359', decimals: 6 },
      { symbol: 'USDT', contract: '0xc2132d05d31c914a87c6611c10748aeb04b58e8f', decimals: 6 },
    ],
  },
  {
    id: 'bsc',
    label: 'BNB Smart Chain',
    viemChain: bsc,
    rpc: 'https://bsc-dataseed.binance.org',
    explorerTx: 'https://bscscan.com/tx/',
    tokens: [
      { symbol: 'USDT', contract: '0x55d398326f99059ff775485246999027b3197955', decimals: 18 },
      { symbol: 'USDC', contract: '0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d', decimals: 18 },
    ],
  },
];

interface ScannedRow {
  index: number;
  address: `0x${string}`;
  privateKeyHex: `0x${string}`;
  tokenBalance: bigint;
  nativeBalance: bigint;
  status: 'ready' | 'no_gas' | 'sweeping' | 'done' | 'error';
  txHash?: string;
  errMsg?: string;
}

function bytesToHex(bytes: Uint8Array): `0x${string}` {
  return ('0x' + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')) as `0x${string}`;
}

export function LocalSweepModal() {
  const { locale } = useI18n();
  const [open, setOpen] = useState(false);

  const l = pickLocale(locale, {
    en: {
      openBtn: 'One-Click Local Sweep (Browser)',
      title: 'Sweep xPub Funds to Main Wallet',
      securityNote: '100% signed locally in your browser memory. Seed phrase is never sent to the server and is wiped on close.',
      netLabel: 'Select network to sweep',
      tokLabel: 'Select stablecoin',
      mnemonicLabel: 'Your 12 / 24-word seed phrase (matching current xPub)',
      mnemonicPh: 'Enter 12 or 24 English words (derived locally, never uploaded)',
      destLabel: 'Destination main wallet / exchange address',
      destPh: 'e.g. 0x71C7656EC7ab88b098defB751B7401B5f6d8976F',
      scanBtn: '1. Scan Balances',
      scanning: 'Scanning on-chain balances...',
      sweepBtn: (amt: string, sym: string) => `2. Sweep ${amt} ${sym}`,
      sweeping: 'Sweeping...',
      found: (n: number) => `Found ${n} funded addresses`,
      total: 'Total',
      ready: 'Ready',
      noGas: 'Needs Gas',
      sending: 'Sending',
      done: 'Swept',
      failed: 'Failed',
      errMnemonic: 'Invalid seed phrase (enter 12 or 24 English words separated by spaces)',
      errEmpty: (chain: string, count: number, sym: string) => `Scanned ${count} addresses on ${chain}; no ${sym} balance found.`,
      errScan: 'Scan failed, check network connection',
      errDest: 'Enter a valid destination address (0x... 42 chars)',
      topUpBtn: (n: number) => `Auto Top-Up Gas (${n})`,
      toppingUp: 'Topping up Gas...',
      connectAndTopUp: (n: number) => `Connect Wallet & Top-Up Gas (${n})`,
      errNoWallet: 'No browser wallet detected (install MetaMask / OKX Wallet)',
      errTopUp: 'Gas top-up failed or rejected',
    },
    'zh-TW': {
      openBtn: '一鍵資金歸集（瀏覽器本地）',
      title: 'xPub 資金一鍵歸集至主錢包',
      securityNote: '100% 在您自己的瀏覽器記憶體中離線簽署，助記詞絕不傳送至伺服器，關閉視窗即清除。',
      netLabel: '選擇要歸集的網路',
      tokLabel: '選擇穩定幣',
      mnemonicLabel: '您的 12 / 24 字助記詞（對應目前設定的 xPub）',
      mnemonicPh: '輸入 12 或 24 個英文助記詞（僅於本機瀏覽器計算私鑰，絕不上傳）',
      destLabel: '目標主錢包地址（歸集收款地址）',
      destPh: '例如：0x71C7656EC7ab88b098defB751B7401B5f6d8976F',
      scanBtn: '1. 掃描各地址餘額',
      scanning: '掃描鏈上餘額中...',
      sweepBtn: (amt: string, sym: string) => `2. 一鍵歸集 ${amt} ${sym}`,
      sweeping: '歸集中...',
      found: (n: number) => `發現 ${n} 個有餘額地址`,
      total: '合計',
      ready: '可歸集',
      noGas: '需先轉微量 Gas',
      sending: '轉帳中',
      done: '已歸集',
      failed: '失敗',
      errMnemonic: '助記詞格式不正確（請輸入標準 12 或 24 個英文單字，以空白分隔）',
      errEmpty: (chain: string, count: number, sym: string) => `在 ${chain} 上掃描了 ${count} 個派生地址，目前無 ${sym} 餘額。`,
      errScan: '掃描失敗，請檢查網路連線',
      errDest: '請輸入有效的目標主錢包地址（0x 開頭 42 字元）',
      topUpBtn: (n: number) => `自動補微量 Gas（${n} 個）`,
      toppingUp: '自動補發 Gas 中...',
      connectAndTopUp: (n: number) => `連接錢包並自動補 Gas（${n} 個）`,
      errNoWallet: '未偵測到瀏覽器錢包（請先安裝 OKX / MetaMask）',
      errTopUp: '補發 Gas 失敗或已取消',
    },
    'zh-CN': {
      openBtn: '一键资金归集（浏览器本地）',
      title: 'xPub 资金一键归集至主钱包',
      securityNote: '100% 在您自己的浏览器内存中离线签名，助记词绝不传送至服务器，关闭窗口即清除。',
      netLabel: '选择要归集的网络',
      tokLabel: '选择稳定币',
      mnemonicLabel: '您的 12 / 24 词助记词（对应当前设置的 xPub）',
      mnemonicPh: '输入 12 或 24 个英文助记词（仅在本地浏览器计算私钥，绝不上传）',
      destLabel: '目标主钱包地址（归集收款地址）',
      destPh: '例如：0x71C7656EC7ab88b098defB751B7401B5f6d8976F',
      scanBtn: '1. 扫描各地址余额',
      scanning: '扫描链上余额中...',
      sweepBtn: (amt: string, sym: string) => `2. 一键归集 ${amt} ${sym}`,
      sweeping: '归集中...',
      found: (n: number) => `发现 ${n} 个有余额地址`,
      total: '合计',
      ready: '可归集',
      noGas: '需先转微量 Gas',
      sending: '转账中',
      done: '已归集',
      failed: '失败',
      errMnemonic: '助记词格式不正确（请输入标准 12 或 24 个英文单词，以空格分隔）',
      errEmpty: (chain: string, count: number, sym: string) => `在 ${chain} 上扫描了 ${count} 个派生地址，目前无 ${sym} 余额。`,
      errScan: '扫描失败，请检查网络连接',
      errDest: '请输入有效的目标主钱包地址（0x 开头 42 字符）',
      topUpBtn: (n: number) => `自动补微量 Gas（${n} 个）`,
      toppingUp: '自动补发 Gas 中...',
      connectAndTopUp: (n: number) => `连接钱包并自动补 Gas（${n} 个）`,
      errNoWallet: '未检测到浏览器钱包（请先安装 OKX / MetaMask）',
      errTopUp: '补发 Gas 失败或已取消',
    },
    ja: {
      openBtn: 'ローカル一括集約（ブラウザ内）',
      title: 'xPub 残高をメインウォレットへ一括集約',
      securityNote: '100% ブラウザ内メモリでローカル署名され、シードフレーズはサーバーへ送信されず閉じると消去されます。',
      netLabel: '集約するネットワーク',
      tokLabel: 'ステーブルコイン',
      mnemonicLabel: '12 / 24 単語のシードフレーズ（現在の xPub に対応）',
      mnemonicPh: '12 または 24 単語を入力（ブラウザ内でのみ計算・送信なし）',
      destLabel: '集約先メインウォレット / 取引所アドレス',
      destPh: '例：0x71C7656EC7ab88b098defB751B7401B5f6d8976F',
      scanBtn: '1. 残高をスキャン',
      scanning: '残高スキャン中...',
      sweepBtn: (amt: string, sym: string) => `2. ${amt} ${sym} を一括集約`,
      sweeping: '集約中...',
      found: (n: number) => `残高あり ${n} 件`,
      total: '合計',
      ready: '送金可能',
      noGas: 'Gas 不足',
      sending: '送金中',
      done: '完了',
      failed: '失敗',
      errMnemonic: 'シードフレーズの形式が正しくありません（12または24単語をスペース区切りで入力）',
      errEmpty: (chain: string, count: number, sym: string) => `${chain} 上で ${count} 件スキャンしましたが ${sym} 残高はありませんでした。`,
      errScan: 'スキャンに失敗しました',
      errDest: '有効な宛先アドレス（0x... 42文字）を入力してください',
      topUpBtn: (n: number) => `Gas 自動補充 (${n}件)`,
      toppingUp: 'Gas 補充中...',
      connectAndTopUp: (n: number) => `ウォレット接続して Gas 補充 (${n}件)`,
      errNoWallet: 'ブラウザウォレットが検出されません',
      errTopUp: 'Gas 補充に失敗またはキャンセルされました',
    },
    ko: {
      openBtn: '로컬 일괄 집금 (브라우저)',
      title: 'xPub 잔액을 메인 지갑으로 일괄 집금',
      securityNote: '100% 브라우저 메모리 내에서 로컬 서명되며 니모닉은 서버로 전송되지 않고 창을 닫으면 삭제됩니다.',
      netLabel: '집금할 네트워크 선택',
      tokLabel: '스테이블코인 선택',
      mnemonicLabel: '12 / 24단어 니모닉 (현재 설정된 xPub와 일치)',
      mnemonicPh: '12 또는 24개 영문 단어 입력 (로컬 계산, 서버 업로드 없음)',
      destLabel: '목적지 메인 지갑 / 거래소 주소',
      destPh: '예: 0x71C7656EC7ab88b098defB751B7401B5f6d8976F',
      scanBtn: '1. 주소별 잔액 스캔',
      scanning: '온체인 잔액 스캔 중...',
      sweepBtn: (amt: string, sym: string) => `2. ${amt} ${sym} 일괄 집금`,
      sweeping: '집금 중...',
      found: (n: number) => `잔액 보유 주소 ${n}개 발견`,
      total: '합계',
      ready: '집금 가능',
      noGas: '가스비 부족',
      sending: '전송 중',
      done: '완료',
      failed: '실패',
      errMnemonic: '니모닉 형식이 올바르지 않습니다 (공백으로 구분된 12 또는 24개 영문 단어)',
      errEmpty: (chain: string, count: number, sym: string) => `${chain}에서 ${count}개 주소를 스캔했으나 ${sym} 잔액이 없습니다.`,
      errScan: '스캔 실패, 네트워크 연결을 확인하세요',
      errDest: '유효한 목적지 주소(0x... 42자)를 입력하세요',
      topUpBtn: (n: number) => `가스비 자동 충전 (${n}개)`,
      toppingUp: '가스비 전송 중...',
      connectAndTopUp: (n: number) => `지갑 연결 후 가스비 충전 (${n}개)`,
      errNoWallet: '브라우저 지갑이 감지되지 않습니다',
      errTopUp: '가스비 충전에 실패했거나 취소되었습니다',
    },
  });
  const [chainId, setChainId] = useState('base');
  const [tokenSymbol, setTokenSymbol] = useState('USDC');
  const [destAddress, setDestAddress] = useState('');
  const [mnemonic, setMnemonic] = useState('');
  const [scanning, setScanning] = useState(false);
  const [sweeping, setSweeping] = useState(false);
  const [toppingUp, setToppingUp] = useState(false);
  const [error, setError] = useState('');
  const [rows, setRows] = useState<ScannedRow[]>([]);

  const { isConnected, chainId: walletChainId } = useAccount();
  const { connectors, connectAsync } = useConnect();
  const { switchChainAsync } = useSwitchChain();
  const { sendTransactionAsync } = useSendTransaction();

  const selectedChain = SWEEP_CHAINS.find((c) => c.id === chainId) || SWEEP_CHAINS[0];
  const selectedToken =
    selectedChain.tokens.find((t) => t.symbol === tokenSymbol) || selectedChain.tokens[0];

  const handleClose = () => {
    setMnemonic('');
    setRows([]);
    setError('');
    setOpen(false);
  };

  const handleScan = async () => {
    setError('');
    setRows([]);
    const phrase = mnemonic.trim().replace(/\s+/g, ' ');
    if (!validateMnemonic(phrase, english)) {
      setError(l.errMnemonic);
      return;
    }
    setScanning(true);
    try {
      // Load paid derivation indices from Mintrail Admin API + include 0..19
      const indexSet = new Set<number>();
      for (let i = 0; i < 20; i++) indexSet.add(i);
      try {
        const res = await fetch('/admin/api/orders/sweep-list.json', { credentials: 'include' });
        if (res.ok) {
          const data = (await res.json()) as { addresses?: { derivation_index: number }[] };
          for (const item of data.addresses || []) {
            indexSet.add(item.derivation_index);
          }
        }
      } catch {
        // Fallback to default 0..19
      }

      const seed = mnemonicToSeedSync(phrase);
      const root = HDKey.fromMasterSeed(seed);
      const client = createPublicClient({
        chain: selectedChain.viemChain,
        transport: http(selectedChain.rpc),
      });

      const found: ScannedRow[] = [];
      const sortedIndices = Array.from(indexSet).sort((a, b) => a - b);

      for (const idx of sortedIndices) {
        const child = root.derive(`m/44'/60'/0'/0/${idx}`);
        if (!child.privateKey) continue;
        const pkHex = bytesToHex(child.privateKey);
        const account = privateKeyToAccount(pkHex);
        const [tokenBal, nativeBal] = await Promise.all([
          client.readContract({
            address: selectedToken.contract,
            abi: erc20Abi,
            functionName: 'balanceOf',
            args: [account.address],
          }),
          client.getBalance({ address: account.address }),
        ]);

        if (tokenBal > 0n) {
          found.push({
            index: idx,
            address: account.address,
            privateKeyHex: pkHex,
            tokenBalance: tokenBal,
            nativeBalance: nativeBal,
            status: nativeBal > 0n ? 'ready' : 'no_gas',
          });
        }
      }

      setRows(found);
      if (found.length === 0) {
        setError(l.errEmpty(selectedChain.label, sortedIndices.length, selectedToken.symbol));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : l.errScan);
    } finally {
      setScanning(false);
    }
  };

  const handleTopUpGas = async () => {
    setError('');
    const targets = rows
      .map((r, idx) => ({ row: r, idx }))
      .filter(({ row }) => row.status === 'no_gas');
    if (targets.length === 0) return;

    setToppingUp(true);
    try {
      if (!isConnected) {
        if (connectors.length === 0) {
          setError(l.errNoWallet);
          return;
        }
        await connectAsync({ connector: connectors[0] });
      }
      if (walletChainId !== selectedChain.viemChain.id) {
        await switchChainAsync({ chainId: selectedChain.viemChain.id });
      }

      const client = createPublicClient({
        chain: selectedChain.viemChain,
        transport: http(selectedChain.rpc),
      });
      const gasPrice = await client.getGasPrice();
      // 120,000 gas (~2x ERC-20 transfer safety margin) with a tiny chain-appropriate floor
      const estimated = gasPrice * 120000n;
      const floorWei =
        selectedChain.id === 'polygon'
          ? 5_000_000_000_000_000n // 0.005 POL
          : selectedChain.id === 'bsc'
          ? 100_000_000_000_000n // 0.0001 BNB
          : 20_000_000_000_000n; // 0.00002 ETH (Base / Arbitrum)
      const targetGas = estimated > floorWei ? estimated : floorWei;

      for (const { row, idx } of targets) {
        const diff = targetGas > row.nativeBalance ? targetGas - row.nativeBalance : 0n;
        if (diff === 0n) continue;
        const hash = await sendTransactionAsync({
          to: row.address,
          value: diff,
          chainId: selectedChain.viemChain.id,
        });
        const receipt = await client.waitForTransactionReceipt({ hash });
        let newBal = await client.getBalance({ address: row.address }).catch(() => 0n);
        if (newBal === 0n && receipt.status === 'success') {
          // Public RPC replicas may lag 1 block behind receipt confirmation; use confirmed funded balance.
          newBal = row.nativeBalance + diff;
        }
        setRows((prev) =>
          prev.map((r, i) =>
            i === idx
              ? { ...r, nativeBalance: newBal, status: newBal > 0n ? 'ready' : 'no_gas' }
              : r
          )
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message.slice(0, 120) : l.errTopUp);
    } finally {
      setToppingUp(false);
    }
  };

  const handleSweepAll = async () => {
    setError('');
    if (!isAddress(destAddress.trim(), { strict: false })) {
      setError(l.errDest);
      return;
    }
    const target = destAddress.trim() as `0x${string}`;
    setSweeping(true);
    try {
      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        if (row.status !== 'ready') continue;

        setRows((prev) => prev.map((r, idx) => (idx === i ? { ...r, status: 'sweeping' } : r)));
        try {
          const account = privateKeyToAccount(row.privateKeyHex);
          const walletClient = createWalletClient({
            account,
            chain: selectedChain.viemChain,
            transport: http(selectedChain.rpc),
          });
          const hash = await walletClient.writeContract({
            address: selectedToken.contract,
            abi: erc20Abi,
            functionName: 'transfer',
            args: [target, row.tokenBalance],
          });
          setRows((prev) =>
            prev.map((r, idx) => (idx === i ? { ...r, status: 'done', txHash: hash } : r))
          );
        } catch (err) {
          setRows((prev) =>
            prev.map((r, idx) =>
              idx === i
                ? {
                    ...r,
                    status: 'error',
                    errMsg: err instanceof Error ? err.message.slice(0, 80) : l.failed,
                  }
                : r
            )
          );
        }
      }
    } finally {
      setSweeping(false);
    }
  };

  const totalUnits = rows.reduce((acc, r) => acc + r.tokenBalance, 0n);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-500/15 dark:text-emerald-300"
      >
        <ArrowRightLeft className="h-3.5 w-3.5" />
        {l.openBtn}
      </button>

      <AnimatePresence>
        {open && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={handleClose}
              className="fixed inset-0 bg-zinc-950/55 backdrop-blur-xs"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              className="relative z-10 max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-zinc-900"
            >
              <div className="mb-4 flex items-start justify-between gap-3">
                <div>
                  <h3 className="flex items-center gap-2 text-base font-semibold text-zinc-950 dark:text-white">
                    <ArrowRightLeft className="h-4 w-4 text-emerald-500" />
                    {l.title}
                  </h3>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400">
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                    {l.securityNote}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleClose}
                  className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs text-zinc-500">{l.netLabel}</label>
                    <select
                      value={chainId}
                      onChange={(e) => {
                        const next = SWEEP_CHAINS.find((c) => c.id === e.target.value) || SWEEP_CHAINS[0];
                        setChainId(next.id);
                        if (!next.tokens.some((t) => t.symbol === tokenSymbol)) {
                          setTokenSymbol(next.tokens[0].symbol);
                        }
                        setRows([]);
                      }}
                      className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                    >
                      {SWEEP_CHAINS.map((c) => (
                        <option key={c.id} value={c.id}>{c.label}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-zinc-500">{l.tokLabel}</label>
                    <select
                      value={selectedToken.symbol}
                      onChange={(e) => {
                        setTokenSymbol(e.target.value);
                        setRows([]);
                      }}
                      className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                    >
                      {selectedChain.tokens.map((t) => (
                        <option key={t.symbol} value={t.symbol}>{t.symbol}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs text-zinc-500">
                    {l.mnemonicLabel}
                  </label>
                  <textarea
                    rows={2}
                    value={mnemonic}
                    onChange={(e) => setMnemonic(e.target.value)}
                    placeholder={l.mnemonicPh}
                    className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 font-mono text-xs outline-none focus:border-zinc-950 dark:border-zinc-700 dark:bg-zinc-950"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs text-zinc-500">{l.destLabel}</label>
                  <input
                    value={destAddress}
                    onChange={(e) => setDestAddress(e.target.value)}
                    placeholder={l.destPh}
                    className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 font-mono text-xs outline-none focus:border-zinc-950 dark:border-zinc-700 dark:bg-zinc-950"
                  />
                </div>

                {error && (
                  <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300">
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={scanning || sweeping || toppingUp || !mnemonic.trim()}
                    onClick={handleScan}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-950 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-40 dark:bg-white dark:text-zinc-950"
                  >
                    {scanning ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
                    {scanning ? l.scanning : l.scanBtn}
                  </button>

                  {rows.some((r) => r.status === 'no_gas') && (
                    <button
                      type="button"
                      disabled={toppingUp || sweeping}
                      onClick={handleTopUpGas}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-600 disabled:opacity-40"
                    >
                      {toppingUp ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Fuel className="h-3.5 w-3.5" />}
                      {toppingUp
                        ? l.toppingUp
                        : isConnected
                        ? l.topUpBtn(rows.filter((r) => r.status === 'no_gas').length)
                        : l.connectAndTopUp(rows.filter((r) => r.status === 'no_gas').length)}
                    </button>
                  )}

                  {rows.length > 0 && (
                    <button
                      type="button"
                      disabled={sweeping || toppingUp || !rows.some((r) => r.status === 'ready')}
                      onClick={handleSweepAll}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-40"
                    >
                      {sweeping ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ArrowRightLeft className="h-3.5 w-3.5" />}
                      {sweeping
                        ? l.sweeping
                        : l.sweepBtn(formatUnits(totalUnits, selectedToken.decimals), selectedToken.symbol)}
                    </button>
                  )}
                </div>

                {rows.length > 0 && (
                  <div className="space-y-2 rounded-xl border border-zinc-200 p-3 dark:border-zinc-800">
                    <div className="flex items-center justify-between text-xs font-medium text-zinc-600 dark:text-zinc-300">
                      <span>{l.found(rows.length)}</span>
                      <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                        {l.total} {formatUnits(totalUnits, selectedToken.decimals)} {selectedToken.symbol}
                      </span>
                    </div>
                    <div className="max-h-56 space-y-1.5 overflow-y-auto">
                      {rows.map((r) => (
                        <div
                          key={r.address}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-100 bg-zinc-50 px-3 py-2 text-[11px] dark:border-zinc-800 dark:bg-zinc-950"
                        >
                          <div className="min-w-0">
                            <div className="font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                              #{r.index} · {r.address.slice(0, 10)}...{r.address.slice(-6)}
                            </div>
                            <div className="font-mono text-zinc-500">
                              {formatUnits(r.tokenBalance, selectedToken.decimals)} {selectedToken.symbol} · Gas:{' '}
                              {Number(formatEther(r.nativeBalance)).toFixed(5)}
                            </div>
                          </div>
                          <div>
                            {r.status === 'ready' && (
                              <span className="rounded bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                                {l.ready}
                              </span>
                            )}
                            {r.status === 'no_gas' && (
                              <span className="rounded bg-amber-50 px-2 py-0.5 font-medium text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
                                {l.noGas}
                              </span>
                            )}
                            {r.status === 'sweeping' && (
                              <span className="inline-flex items-center gap-1 text-zinc-500">
                                <Loader2 className="h-3 w-3 animate-spin" /> {l.sending}
                              </span>
                            )}
                            {r.status === 'done' && r.txHash && (
                              <a
                                href={`${selectedChain.explorerTx}${r.txHash}`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 font-medium text-emerald-600 underline dark:text-emerald-400"
                              >
                                <CheckCircle2 className="h-3 w-3" /> {l.done} <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                            {r.status === 'error' && (
                              <span className="text-rose-500">{r.errMsg || l.failed}</span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
