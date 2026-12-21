import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, HelpCircle, ShieldAlert } from 'lucide-react';
import { pickLocale, useI18n } from '../lib/i18n';

export function XPubGuideAccordion() {
  const { locale } = useI18n();
  const [open, setOpen] = useState(false);

  const c = pickLocale(locale, {
    en: {
      trigger: 'How to export an xPub from MetaMask / Rabby or a hardware wallet?',
      warn: 'Security rule: Never paste your seed phrase into any online website, and always copy the public xpub (never xprv).',
      hotTitle: '1. Software Wallets (MetaMask / Rabby / OKX / Trust Wallet)',
      hotDesc: 'Most browser wallets hide xpub by default. Create a dedicated receiving seed phrase and derive the m/44\'/60\'/0\' xpub offline:',
      tool1: 'Offline open-source tool: Download bip39-standalone.html (Ian Coleman), disconnect from the internet, choose ETH - Ethereum, and copy Account Extended Public Key (xpub...).',
      tool2: 'Local Node.js one-liner (offline):',
      hwTitle: '2. Hardware Wallets (Ledger / Trezor — Recommended)',
      trezor: 'Trezor Suite: Open Ethereum account -> Settings gear (Details) -> Show public key (XPUB).',
      ledger: 'Ledger Live: Open Ethereum account -> Settings gear -> Advanced -> copy xpub.',
      verify: 'How to verify: Check that the derived #0 address below matches your wallet\'s first 0x... address exactly.',
    },
    'zh-TW': {
      trigger: '如何從熱錢包（MetaMask / Rabby）或冷錢包取得 xPub？',
      warn: '安全原則：絕對不要把助記詞貼到任何連網的未知網站，也請務必複製 xpub（公鑰）而非 xprv（私鑰）。',
      hotTitle: '① 熱錢包（MetaMask / Rabby / OKX / Trust Wallet）',
      hotDesc: '熱錢包介面預設不顯示 xpub。建議新開一組「收款專用」助記詞，並用以下任一離線方式取得路徑 m/44\'/60\'/0\' 的擴展公鑰：',
      tool1: '開源離線工具：下載 GitHub 上的 bip39-standalone.html（Ian Coleman），斷網後開啟，Coin 選 ETH - Ethereum，複製 Account Extended Public Key（開頭為 xpub...）。',
      tool2: '本機 Node.js 離線一行指令：',
      hwTitle: '② 硬體冷錢包（Ledger / Trezor — 正式收款推薦）',
      trezor: 'Trezor Suite：進入 Ethereum 帳戶 ➔ 右上角齒輪 Details ➔ Show public key (XPUB)。',
      ledger: 'Ledger Live：進入 Ethereum 帳戶 ➔ 右上角齒輪 ➔ Advanced ➔ 複製 xpub。',
      verify: '如何確認沒有貼錯？貼上後請核對下方自動算出的 #0 地址，只要與你錢包裡的第一個 0x... 收款地址完全相同，即代表正確。',
    },
    'zh-CN': {
      trigger: '如何从热钱包（MetaMask / Rabby）或冷钱包获取 xPub？',
      warn: '安全原则：绝对不要把助记词贴到任何联网的未知网站，也请务必复制 xpub（公钥）而非 xprv（私钥）。',
      hotTitle: '① 热钱包（MetaMask / Rabby / OKX / Trust Wallet）',
      hotDesc: '热钱包界面默认不显示 xpub。建议新开一组「收款专用」助记词，并用以下任一离线方式获取路径 m/44\'/60\'/0\' 的扩展公钥：',
      tool1: '开源离线工具：下载 GitHub 上的 bip39-standalone.html（Ian Coleman），断网后打开，Coin 选 ETH - Ethereum，复制 Account Extended Public Key（开头为 xpub...）。',
      tool2: '本机 Node.js 离线一行指令：',
      hwTitle: '② 硬件冷钱包（Ledger / Trezor — 正式收款推荐）',
      trezor: 'Trezor Suite：进入 Ethereum 账户 ➔ 右上角齿轮 Details ➔ Show public key (XPUB)。',
      ledger: 'Ledger Live：进入 Ethereum 账户 ➔ 右上角齿轮 ➔ Advanced ➔ 复制 xpub。',
      verify: '如何确认没有贴错？贴上后请核对下方自动算出的 #0 地址，只要与你钱包里的第一个 0x... 收款地址完全相同，即代表正确。',
    },
    ja: {
      trigger: 'MetaMask / Rabby やハードウェアウォレットから xPub を取得する方法',
      warn: '安全原則：シードフレーズをオンラインサイトに貼り付けず、必ず秘密鍵（xprv）ではなく公開鍵（xpub）をコピーしてください。',
      hotTitle: '① ソフトウェアウォレット（MetaMask / Rabby / OKX / Trust Wallet）',
      hotDesc: '通常は xpub が非表示のため、受取専用シードフレーズを用意し、オフラインで m/44\'/60\'/0\' の xpub を取得します：',
      tool1: 'オフラインツール：bip39-standalone.html をダウンロードし、ネットを切断して ETH を選択、Account Extended Public Key（xpub...）をコピー。',
      tool2: 'ローカル Node.js コマンド（オフライン）：',
      hwTitle: '② ハードウェアウォレット（Ledger / Trezor 推奨）',
      trezor: 'Trezor Suite：Ethereum アカウント ➔ Details ➔ Show public key (XPUB)。',
      ledger: 'Ledger Live：Ethereum アカウント ➔ 歯車 ➔ Advanced ➔ xpub をコピー。',
      verify: '確認方法：貼り付け後に算出される #0 アドレスがウォレットの最初の 0x... アドレスと一致すれば正しく設定されています。',
    },
    ko: {
      trigger: 'MetaMask / Rabby 또는 하드웨어 지갑에서 xPub를 가져오는 방법',
      warn: '보안 원칙: 니모닉을 온라인 웹사이트에 절대 붙여넣지 말고, 개인키(xprv)가 아닌 공개키(xpub)만 복사하세요.',
      hotTitle: '① 소프트웨어 지갑 (MetaMask / Rabby / OKX / Trust Wallet)',
      hotDesc: '대부분의 지갑은 xpub를 기본 표시하지 않습니다. 수금 전용 니모닉을 생성해 오프라인으로 m/44\'/60\'/0\' xpub를 추출하세요:',
      tool1: '오프라인 오픈소스 도구: bip39-standalone.html 다운로드 후 인터넷을 끊고 ETH 선택, Account Extended Public Key (xpub...) 복사.',
      tool2: '로컬 Node.js 오프라인 명령어:',
      hwTitle: '② 하드웨어 지갑 (Ledger / Trezor 권장)',
      trezor: 'Trezor Suite: Ethereum 계정 ➔ Details ➔ Show public key (XPUB).',
      ledger: 'Ledger Live: Ethereum 계정 ➔ 설정 ➔ Advanced ➔ xpub 복사.',
      verify: '확인 방법: 붙여넣기 후 자동 계산된 #0 주소가 지갑의 첫 번째 0x... 주소와 일치하면 정확합니다.',
    },
  });

  return (
    <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 dark:border-zinc-800 dark:bg-zinc-950/60">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs font-medium text-zinc-700 hover:text-zinc-950 dark:text-zinc-300 dark:hover:text-white"
      >
        <span className="inline-flex items-center gap-1.5">
          <HelpCircle className="h-3.5 w-3.5 text-emerald-500" />
          {c.trigger}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-zinc-400 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden border-t border-zinc-200/80 dark:border-zinc-800"
          >
            <div className="space-y-3 p-3.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
              <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-300">
                <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{c.warn}</span>
              </div>

              <div>
                <div className="font-semibold text-zinc-900 dark:text-zinc-100">{c.hotTitle}</div>
                <p className="mt-1">{c.hotDesc}</p>
                <ul className="mt-1.5 list-disc space-y-1 pl-4">
                  <li>{c.tool1}</li>
                  <li>
                    <strong>{c.tool2}</strong>
                    <div className="mt-1 overflow-x-auto rounded bg-zinc-950 px-2.5 py-1.5 font-mono text-[10px] text-emerald-300">
                      node -e &quot;const {'{'}HDNodeWallet{'}'}=require(&apos;ethers&apos;);console.log(HDNodeWallet.fromPhrase(&apos;YOUR_12_WORDS&apos;,&apos;&apos;,&quot;m/44&apos;/60&apos;/0&apos;&quot;).neuter().extendedKey)&quot;
                    </div>
                  </li>
                </ul>
              </div>

              <div>
                <div className="font-semibold text-zinc-900 dark:text-zinc-100">{c.hwTitle}</div>
                <ul className="mt-1 list-disc space-y-1 pl-4">
                  <li>{c.trezor}</li>
                  <li>{c.ledger}</li>
                </ul>
              </div>

              <div className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-[11px] dark:border-zinc-800 dark:bg-zinc-900">
                {c.verify}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
