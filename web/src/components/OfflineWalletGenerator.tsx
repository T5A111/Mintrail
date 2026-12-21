import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { HDKey } from '@scure/bip32';
import { generateMnemonic, mnemonicToSeedSync } from '@scure/bip39';
import { wordlist as english } from '@scure/bip39/wordlists/english';
import { Check, Copy, RefreshCw, ShieldAlert, Sparkles, X } from 'lucide-react';
import { pickLocale, useI18n } from '../lib/i18n';

interface OfflineWalletGeneratorProps {
  onApplyXPub: (xpub: string) => void;
}

export function OfflineWalletGenerator({ onApplyXPub }: OfflineWalletGeneratorProps) {
  const { locale } = useI18n();
  const [open, setOpen] = useState(false);
  const [mnemonic, setMnemonic] = useState('');
  const [derivedXPub, setDerivedXPub] = useState('');
  const [backedUp, setBackedUp] = useState(false);
  const [copied, setCopied] = useState(false);

  const c = pickLocale(locale, {
    en: {
      openBtn: 'No xPub? Generate a fresh receiving wallet locally in your browser',
      title: 'Browser-Local Offline Wallet Generator',
      regen: 'Regenerate',
      warn: 'These 12 words are generated strictly inside your browser and never sent to the server. Write them down safely; import them into MetaMask / Rabby anytime to withdraw funds.',
      copied: '12 words copied',
      copy: 'Copy seed phrase',
      confirmBackup: 'I have safely backed up these 12 words offline (confirming clears them from screen)',
      applyBtn: 'Apply this wallet xPub & clear seed phrase',
    },
    'zh-TW': {
      openBtn: '沒有 xPub？在瀏覽器本機一鍵產生全新收款錢包',
      title: '瀏覽器本機離線錢包產生器',
      regen: '換一組',
      warn: '這 12 個字僅在您的瀏覽器產生，絕不傳送給伺服器。請立即抄寫妥善保存；日後匯入 MetaMask / Rabby 即可提領收到的穩定幣。',
      copied: '已複製 12 個助記詞',
      copy: '複製助記詞',
      confirmBackup: '我已離線妥善備份這 12 個助記詞（確認後畫面將自動清除助記詞）',
      applyBtn: '套用此錢包的 xPub 並清除助記詞',
    },
    'zh-CN': {
      openBtn: '没有 xPub？在浏览器本机一键生成全新收款钱包',
      title: '浏览器本机离线钱包生成器',
      regen: '换一组',
      warn: '这 12 个词仅在您的浏览器生成，绝不传送给服务器。请立即抄写妥善保存；日后导入 MetaMask / Rabby 即可提现收到的稳定币。',
      copied: '已复制 12 个助记词',
      copy: '复制助记词',
      confirmBackup: '我已离线妥善备份这 12 个助记词（确认后页面将自动清除助记词）',
      applyBtn: '应用此钱包的 xPub 并清除助记词',
    },
    ja: {
      openBtn: 'xPub がない場合：ブラウザ内で新しい受取ウォレットを生成',
      title: 'ブラウザ内オフラインウォレット生成器',
      regen: '再生成',
      warn: 'この12単語はブラウザ内でのみ生成され、サーバーへは一切送信されません。必ず紙などに控え、出金時は MetaMask / Rabby 等へインポートしてください。',
      copied: '12単語をコピーしました',
      copy: 'シードフレーズをコピー',
      confirmBackup: '12単語をオフラインで安全にバックアップしました（適用後に画面から消去されます）',
      applyBtn: 'このウォレットの xPub を適用してフレーズを消去',
    },
    ko: {
      openBtn: 'xPub가 없나요? 브라우저에서 새 수금 지갑 바로 생성',
      title: '브라우저 로컬 오프라인 지갑 생성기',
      regen: '다시 생성',
      warn: '이 12개 단어는 브라우저 내에서만 생성되며 서버로 전송되지 않습니다. 안전하게 보관한 뒤 출금 시 MetaMask / Rabby로 불러오세요.',
      copied: '12개 단어 복사됨',
      copy: '니모닉 복사',
      confirmBackup: '12개 단어를 오프라인에 안전하게 백업했습니다 (적용 시 화면에서 삭제됩니다)',
      applyBtn: '이 지갑의 xPub 적용 및 니모닉 지우기',
    },
  });

  const generateFresh = () => {
    const phrase = generateMnemonic(english, 128);
    const seed = mnemonicToSeedSync(phrase);
    const accountNode = HDKey.fromMasterSeed(seed).derive("m/44'/60'/0'");
    const xpub = accountNode.publicExtendedKey;
    setMnemonic(phrase);
    setDerivedXPub(xpub);
    setBackedUp(false);
    setCopied(false);
  };

  const handleOpen = () => {
    generateFresh();
    setOpen(true);
  };

  const handleClose = () => {
    setMnemonic('');
    setDerivedXPub('');
    setBackedUp(false);
    setOpen(false);
  };

  const handleApply = () => {
    const xpubToUse = derivedXPub;
    setMnemonic('');
    setDerivedXPub('');
    setBackedUp(false);
    setOpen(false);
    onApplyXPub(xpubToUse);
  };

  const handleCopyMnemonic = async () => {
    if (!mnemonic) return;
    await navigator.clipboard.writeText(mnemonic);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const words = mnemonic ? mnemonic.split(' ') : [];

  return (
    <div>
      {!open ? (
        <button
          type="button"
          onClick={handleOpen}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-emerald-500/40 bg-emerald-500/5 px-4 py-2.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-500/10 dark:text-emerald-400"
        >
          <Sparkles className="h-3.5 w-3.5" />
          {c.openBtn}
        </button>
      ) : (
        <AnimatePresence>
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="space-y-3.5 rounded-xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-950"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-900 dark:text-white">{c.title}</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={generateFresh}
                  className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-white px-2 py-1 text-[11px] text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                >
                  <RefreshCw className="h-3 w-3" /> {c.regen}
                </button>
                <button
                  type="button"
                  onClick={handleClose}
                  className="rounded-md p-1 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-800 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-300">
              <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{c.warn}</span>
            </div>

            <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
              {words.map((word, idx) => (
                <div
                  key={`${idx}-${word}`}
                  className="flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2 py-1.5 font-mono text-xs dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <span className="text-[10px] text-zinc-400">{idx + 1}.</span>
                  <span className="font-medium text-zinc-900 dark:text-zinc-100">{word}</span>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={handleCopyMnemonic}
                className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 hover:underline dark:text-emerald-400"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5" /> {c.copied}
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" /> {c.copy}
                  </>
                )}
              </button>
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300">
              <input
                type="checkbox"
                checked={backedUp}
                onChange={(e) => setBackedUp(e.target.checked)}
                className="h-4 w-4 rounded border-zinc-300 text-emerald-600 focus:ring-emerald-500"
              />
              {c.confirmBackup}
            </label>

            <button
              type="button"
              disabled={!backedUp}
              onClick={handleApply}
              className="w-full rounded-lg bg-zinc-950 py-2 text-xs font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-40 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
            >
              {c.applyBtn}
            </button>
          </motion.div>
        </AnimatePresence>
      )}
    </div>
  );
}
