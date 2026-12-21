import { Check, Copy } from 'lucide-react';
import { pickLocale, type Locale } from '../lib/i18n';

interface DocsNewFeaturesSectionProps {
  locale: Locale;
  copiedId: string | null;
  onCopy: (id: string, text: string) => void;
}

export function getMultiChannelNavLabel(locale: Locale): string {
  return pickLocale(locale, {
    en: 'Multi-Channel & x402',
    'zh-TW': '多通道收銀與 x402',
    'zh-CN': '多通道收银与 x402',
    ja: 'マルチチャネル & x402',
    ko: '멀티 채널 & x402',
  });
}

export function DocsNewFeaturesSection({
  locale,
  copiedId,
  onCopy,
}: DocsNewFeaturesSectionProps) {
  const c = pickLocale(locale, {
    en: {
      title: 'Multi-Channel Cashier, USDC Discounts & AI Micropayments (x402)',
      desc: 'In addition to 0%-fee USDC/USDT, Mintrail lets you connect up to 9 local and global payment channels on the same checkout page—only showing the channels you turn on.',
      copy: 'Copy',
      copied: 'Copied',
      channelsHeading: 'Supported Direct Payment Channels',
      regions: [
        {
          label: 'Taiwan',
          items: 'LINE Pay (Direct v3), ECPay, NewebPay — USD orders automatically convert to whole TWD.',
        },
        {
          label: 'China',
          items: 'WeChat Pay (in-page QR code), Alipay (QR & web pay), plus drop-in EPay (/epay/submit.php).',
        },
        {
          label: 'Global',
          items: 'Stripe (Cards & Apple Pay), Polar.sh, Creem, and PayPal.',
        },
      ],
      stepsHeading: 'How to Enable a Channel in 3 Steps',
      steps: [
        'Open Admin → Settings → Fiat Channels & Discount, then click "Add Channel" and pick the provider from the dropdown.',
        'Paste your merchant ID and keys (encrypted automatically before saving), then copy the Notify URL shown in Mintrail into your provider dashboard.',
        'Turn on "Enable on Checkout" (use Test Mode first to verify, then switch off Test Mode for live orders). Disabled channels stay hidden from buyers.',
      ],
      discountTitle: 'USDC Auto-Discount (Save on Card Fees)',
      discountDesc:
        'Set a percentage (for example 5%) in Admin or per order via API. Fiat tabs stay at full price while the USDC tab highlights a "Save 5%" badge and calculates the discounted USDC amount automatically.',
      webhookTitle: 'One Unified Notification for Every Channel',
      webhookDesc:
        'Whether a buyer pays with LINE Pay, ECPay, WeChat Pay, Stripe, or Base USDC, Mintrail sends the exact same signed JSON notification (event: "checkout.completed") and tells you the source in data.payment_method.',
      x402Title: 'AI Agent Micropayments (HTTP 402 / x402)',
      x402Desc:
        'Need AI agents to pay per API call without credit cards? Call GET /api/v1/x402/resource without payment to receive an HTTP 402 challenge with a fresh xPub Base USDC address, then retry with the X-PAYMENT header after settlement.',
      upgradeTitle: 'One-Command Upgrade & Multi-Store EPay',
      upgradeDesc:
        'Single-binary users can run ./mintrail upgrade to verify SHA-256 checksums and update automatically. Pro Multi-Store users can also assign each store its own logo, brand color, webhook, and /epay/{store}/submit.php gateway.',
      mcpTitle: 'Built-In MCP Server (Zero-Touch Setup + 11 Operations Tools)',
      mcpDesc:
        'Fresh servers expose POST /api/setup/mcp so an AI agent can run initial setup end-to-end (and auto-lock once done). After setup, connect any AI agent to POST /mcp with your API key to create orders, manage links, retry webhooks, adjust USDC discounts, and query revenue.',
    },
    'zh-TW': {
      title: '多通道法幣收銀、USDC 折扣與 AI 微支付（x402）',
      desc: '除了 0% 手續費的 USDC / USDT，你還能在同一個結帳頁自由加掛 9 大本地與國際付款方式。後台有啟用的通道才會顯示給買家，未啟用時維持純加密貨幣畫面。',
      copy: '複製',
      copied: '已複製',
      channelsHeading: '支援的直連付款通道',
      regions: [
        {
          label: '台灣常用',
          items: 'LINE Pay 官方直連、綠界 ECPay、藍新 NewebPay（美元商品會自動依即時匯率換算新台幣整數）。',
        },
        {
          label: '中國大陸',
          items: '微信支付（結帳頁內直接顯示掃碼二維碼）、支付寶（當面付掃碼／網頁），以及原生易支付介面。',
        },
        {
          label: '國際通用',
          items: 'Stripe（信用卡／Apple Pay）、Polar.sh、Creem、PayPal。',
        },
      ],
      stepsHeading: '3 步驟快速啟用付款通道',
      steps: [
        '進入後台「系統設定 → 多通道收銀與折扣」，點右上角「新增支付通道」從下拉選單選擇要接的通道。',
        '填入商戶編號與金鑰（系統會自動加密保存），並將畫面顯示的「通知網址」複製貼到該金流的商家後台。',
        '打開「在結帳頁啟用」開關即可生效（建議先勾選「測試模式」試刷成功，再切回正式環境）。',
      ],
      discountTitle: 'USDC 付款自動折扣（把刷卡手續費省下來）',
      discountDesc:
        '在後台填寫折扣比例（例如 5%），買家在結帳頁看到法幣維持原價，USDC 分頁則會自動顯示「Save 5%」徽章與折後金額，自然引導買家走 0 手續費通道。',
      webhookTitle: '全通道統一收款通知格式',
      webhookDesc:
        '不管買家最後用 LINE Pay、綠界、微信、Stripe 還是鏈上 USDC 付款，你的網站都只需要接收同一種簽章通知（事件名稱 checkout.completed），並透過 data.payment_method 欄位辨識付款來源。',
      x402Title: 'AI Agent 按次微支付（HTTP 402 / x402）',
      x402Desc:
        '內建標準 x402 端點 GET /api/v1/x402/resource：未付款時自動回傳 HTTP 402 與專屬 Base USDC 收款地址，AI Agent 完成鏈上付款並帶上 X-PAYMENT 標頭重送請求即可取得內容。',
      upgradeTitle: '一鍵更新與多店舖獨立易支付',
      upgradeDesc:
        '單執行檔部署可在終端機直接執行 ./mintrail upgrade 自動完成版本驗證與升級；Pro 多店舖支援為每個店舖獨立設定 Logo、店名、主題色、通知網址與專屬 /epay/{店舖代碼}/submit.php 接口。',
      mcpTitle: '內建雙 MCP Server（一鍵 AI 建站 ＋ 11 個日常營運工具）',
      mcpDesc:
        '全新主機提供 POST /api/setup/mcp，可讓 AI 幫你完成初次建站並在完成後自動上鎖；建站後任何 AI 助手只要帶上 API Key 連接 POST /mcp（或本地 ./mintrail mcp），即可全自動開單、管理連結、補單、重試通知、調整折扣與統計營收。',
    },
    'zh-CN': {
      title: '多通道法币收银、USDC 折扣与 AI 微支付（x402）',
      desc: '除了 0% 手续费的 USDC / USDT，你还可以在同一个结账页自由接入 9 大本地与国际付款方式。仅后台启用的通道才会展示给买家，未启用时保持纯加密货币界面。',
      copy: '复制',
      copied: '已复制',
      channelsHeading: '支持的直连支付通道',
      regions: [
        {
          label: '中国大陆',
          items: '微信支付（页内直接渲染扫码二维码）、支付宝（当面付扫码 / 电脑网站），以及原生易支付接口。',
        },
        {
          label: '台湾地区',
          items: 'LINE Pay 官方直连、绿界 ECPay、蓝新 NewebPay（美元订单自动按实时汇率换算台币整数）。',
        },
        {
          label: '国际通用',
          items: 'Stripe（信用卡 / Apple Pay）、Polar.sh、Creem、PayPal。',
        },
      ],
      stepsHeading: '3 步快速启用支付通道',
      steps: [
        '进入后台「系统设置 → 多通道收银与折扣」，点击右上角「新增支付通道」从下拉菜单选择渠道。',
        '填入商户号与密钥（系统自动加密保存），并将页面显示的「通知地址」复制填回对应支付平台的商户后台。',
        '打开「在结账页启用」开关即可上线（建议先用「测试模式」验证回调，再切回正式环境）。',
      ],
      discountTitle: 'USDC 付款自动折扣（省下刷卡手续费）',
      discountDesc:
        '在后台设置折扣比例（如 5%），法币维持原价，USDC 标签页自动显示「Save 5%」徽章与折后金额，引导海外买家使用零手续费通道。',
      webhookTitle: '全通道统一回调通知格式',
      webhookDesc:
        '无论买家通过微信、支付宝、Stripe 还是链上 USDC 完成支付，你的业务系统只需验签同一种 JSON 通知（event: "checkout.completed"），并通过 data.payment_method 区分实际通道。',
      x402Title: 'AI Agent 按次微支付（HTTP 402 / x402）',
      x402Desc:
        '内置标准 x402 接口 GET /api/v1/x402/resource：未付款请求自动返回 HTTP 402 与独立 Base USDC 地址，AI Agent 链上结算后携带 X-PAYMENT 头重试即可解锁内容。',
      upgradeTitle: '一键升级与多店铺独立易支付',
      upgradeDesc:
        '单文件部署可直接运行 ./mintrail upgrade 自动校验并升级；Pro 多店铺支持为每个店铺独立配置 Logo、店名、主题色、通知地址与专属 /epay/{店铺标识}/submit.php。',
      mcpTitle: '内置双 MCP Server（AI 首次建站 + 11 个日常运营工具）',
      mcpDesc:
        '全新主机提供 POST /api/setup/mcp 让 AI 协助完成首次建站并自动上锁；完成后任意 AI 助手携带 API Key 连接 POST /mcp（或本地 ./mintrail mcp）即可自动开单、管理链接、补单、重试通知与统计营收。',
    },
    ja: {
      title: 'マルチチャネル決済・USDC 割引・AI マイクロペイメント（x402）',
      desc: '手数料 0% の USDC / USDT に加え、LINE Pay・Stripe・PayPal・WeChat Pay など最大 9 つの決済手段を同じチェックアウト画面に統合できます（有効化したチャネルのみ表示）。',
      copy: 'コピー',
      copied: 'コピー済',
      channelsHeading: '対応ダイレクト決済チャネル',
      regions: [
        {
          label: '日本・台湾',
          items: 'LINE Pay 公式直結（v3）、ECPay、NewebPay（USD 注文は自動で TWD へ換算）。',
        },
        {
          label: 'グローバル',
          items: 'Stripe（カード・Apple Pay）、Polar.sh、Creem、PayPal。',
        },
        {
          label: '中国',
          items: 'WeChat Pay（ページ内 QR 表示）、Alipay、EPay 互換エンドポイント。',
        },
      ],
      stepsHeading: '3 ステップでチャネルを有効化',
      steps: [
        '管理画面の「設定 → 法定通貨チャネル」を開き、「チャネルを追加」から利用する決済を選択します。',
        'キーを入力して保存（自動で暗号化）し、表示された通知 URL を決済プロバイダー側へ設定します。',
        '「決済画面に表示」をオンにします（テストモードで動作確認してから本番切替がおすすめです）。',
      ],
      discountTitle: 'USDC 自動割引',
      discountDesc:
        '割引率（例：5%）を設定すると、通常決済は定価のまま USDC タブに「Save 5%」バッジと割引後金額が自動表示されます。',
      webhookTitle: 'すべてのチャネルを単一 Webhook で受信',
      webhookDesc:
        'どの決済手段で支払われても統一イベント（checkout.completed）と data.payment_method で安全に通知されます。',
      x402Title: 'AI エージェント向け HTTP 402（x402）',
      x402Desc:
        'GET /api/v1/x402/resource は未払い時に HTTP 402 と xPub 派生アドレスを返し、X-PAYMENT 検証後に自動でリソースを解放します。',
      upgradeTitle: 'ワンコマンド更新 & マルチストア EPay',
      upgradeDesc:
        './mintrail upgrade で安全に最新バイナリへ更新可能。Pro マルチストアでは店舗ごとにブランドや /epay/{store}/submit.php を分離できます。',
      mcpTitle: '内蔵 MCP サーバー（Claude Desktop / Cursor / AI エージェント対応）',
      mcpDesc:
        'AI アシスタントから直接注文作成・決済リンク発行・入金確認・売上集計を実行できます。リモート HTTP（POST /mcp）とローカル Stdio（./mintrail mcp）の両対応です。',
    },
    ko: {
      title: '멀티 채널 결제, USDC 자동 할인 및 AI 소액 결제 (x402)',
      desc: '수수료 0% USDC / USDT 외에도 Stripe, PayPal, LINE Pay, WeChat Pay 등 최대 9개 결제 수단을 한 화면에서 함께 제공할 수 있습니다 (활성화한 수단만 표시).',
      copy: '복사',
      copied: '복사됨',
      channelsHeading: '지원 결제 채널',
      regions: [
        {
          label: '글로벌',
          items: 'Stripe (카드 / Apple Pay), Polar.sh, Creem, PayPal.',
        },
        {
          label: '대만 / 아시아',
          items: 'LINE Pay 공식 (v3), ECPay, NewebPay (USD 주문 시 TWD 자동 환산).',
        },
        {
          label: '중국',
          items: 'WeChat Pay (페이지 내 QR 표시), Alipay, EPay 호환 엔드포인트.',
        },
      ],
      stepsHeading: '3단계로 결제 수단 활성화',
      steps: [
        '관리자 설정 → 법정화폐 결제 채널에서 "결제 수단 추가" 드롭다운을 눌러 원하는 수단을 선택합니다.',
        '키를 입력해 저장(자동 암호화)하고 표시된 알림 URL을 해당 결제사 대시보드에 등록합니다.',
        '"결제 페이지에 표시"를 켜면 즉시 적용됩니다 (테스트 모드로 먼저 확인 권장).',
      ],
      discountTitle: 'USDC 자동 할인',
      discountDesc:
        '할인율(예: 5%)을 설정하면 일반 결제는 정가를 유지하고 USDC 탭에 "Save 5%" 배지와 할인가가 자동 표시됩니다.',
      webhookTitle: '모든 채널을 하나의 통합 웹훅으로 처리',
      webhookDesc:
        '어떤 수단으로 결제되든 동일한 서명 이벤트(checkout.completed)가 전송되며 data.payment_method로 결제 수단을 구분합니다.',
      x402Title: 'AI 에이전트용 HTTP 402 (x402) 소액 결제',
      x402Desc:
        'GET /api/v1/x402/resource는 미결제 시 HTTP 402와 xPub 파생 주소를 반환하며, X-PAYMENT 증명 확인 후 즉시 리소스를 제공합니다.',
      upgradeTitle: '원커맨드 업그레이드 & 멀티 스토어 EPay',
      upgradeDesc:
        './mintrail upgrade 명령으로 안전하게 최신 버전으로 업데이트할 수 있으며, Pro 멀티 스토어에서는 상점별 브랜드와 /epay/{store}/submit.php를 독립 운영할 수 있습니다.',
      mcpTitle: '내장 MCP 서버 (Claude Desktop / Cursor / AI 에이전트 지원)',
      mcpDesc:
        'AI 어시스턴트가 직접 주문 생성, 결제 링크 발급, 입금 확인 및 매출 집계를 수행할 수 있습니다. 원격 HTTP(POST /mcp)와 로컬 Stdio(./mintrail mcp) 모두 지원합니다.',
    },
  });

  const upgradeCmd = './mintrail upgrade';
  const x402Cmd = 'curl -i https://pay.yourdomain.com/api/v1/x402/resource';

  return (
    <section id="multi-channel" className="scroll-mt-24 space-y-8 border-t border-zinc-200/70 pt-12 dark:border-zinc-800/70">
      <div className="space-y-2">
        <h2 className="text-[22px] font-semibold tracking-[-0.025em] text-zinc-950 dark:text-white">
          {c.title}
        </h2>
        <p className="text-[14.5px] leading-relaxed text-zinc-500 dark:text-zinc-400">{c.desc}</p>
      </div>

      {/* Supported Channels by Region (Clean Open Editorial Grid, Zero Nested Cards) */}
      <div className="space-y-6">
        <div>
          <h3 className="text-[14px] font-semibold text-zinc-950 dark:text-white">{c.channelsHeading}</h3>
          <div className="mt-4 grid gap-6 border-y border-zinc-200/70 py-5 sm:grid-cols-3 dark:border-zinc-800/70">
            {c.regions.map((r) => (
              <div key={r.label}>
                <div className="font-mono text-[12px] font-medium text-emerald-600 dark:text-emerald-400">
                  {r.label}
                </div>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                  {r.items}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div>
          <h4 className="text-[14px] font-semibold text-zinc-950 dark:text-white">{c.stepsHeading}</h4>
          <ol className="mt-2.5 list-decimal space-y-2 pl-5 text-[14px] leading-relaxed text-zinc-600 dark:text-zinc-400">
            {c.steps.map((st) => (
              <li key={st}>{st}</li>
            ))}
          </ol>
        </div>
      </div>

      {/* Discount, Webhook, x402 & Upgrade (Clean Hairline Rows) */}
      <div className="divide-y divide-zinc-200/70 border-y border-zinc-200/70 dark:divide-zinc-800/70 dark:border-zinc-800/70">
        <div className="grid gap-6 py-6 md:grid-cols-2">
          <div>
            <h3 className="text-[14.5px] font-semibold text-zinc-950 dark:text-white">{c.discountTitle}</h3>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-zinc-500 dark:text-zinc-400">{c.discountDesc}</p>
          </div>
          <div>
            <h3 className="text-[14.5px] font-semibold text-zinc-950 dark:text-white">{c.webhookTitle}</h3>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-zinc-500 dark:text-zinc-400">{c.webhookDesc}</p>
          </div>
        </div>

        <div className="grid gap-6 py-6 md:grid-cols-2">
          <div>
            <h3 className="text-[14.5px] font-semibold text-zinc-950 dark:text-white">{c.x402Title}</h3>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-zinc-500 dark:text-zinc-400">{c.x402Desc}</p>
            <div className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-zinc-50 px-3.5 py-2.5 font-mono text-[12px] text-zinc-800 dark:bg-zinc-900/70 dark:text-zinc-200">
              <code className="truncate">{x402Cmd}</code>
              <button
                type="button"
                onClick={() => onCopy('docs-x402', x402Cmd)}
                className="inline-flex shrink-0 items-center gap-1 text-[11px] text-zinc-400 transition-colors hover:text-zinc-950 dark:hover:text-white"
              >
                {copiedId === 'docs-x402' ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedId === 'docs-x402' ? c.copied : c.copy}
              </button>
            </div>
          </div>

          <div>
            <h3 className="text-[14.5px] font-semibold text-zinc-950 dark:text-white">{c.upgradeTitle}</h3>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-zinc-500 dark:text-zinc-400">{c.upgradeDesc}</p>
            <div className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-zinc-50 px-3.5 py-2.5 font-mono text-[12px] text-zinc-800 dark:bg-zinc-900/70 dark:text-zinc-200">
              <code className="truncate">{upgradeCmd}</code>
              <button
                type="button"
                onClick={() => onCopy('docs-upgrade', upgradeCmd)}
                className="inline-flex shrink-0 items-center gap-1 text-[11px] text-zinc-400 transition-colors hover:text-zinc-950 dark:hover:text-white"
              >
                {copiedId === 'docs-upgrade' ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedId === 'docs-upgrade' ? c.copied : c.copy}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Built-in MCP Server Configuration */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[14.5px] font-semibold text-zinc-950 dark:text-white">{c.mcpTitle}</h3>
          <button
            type="button"
            onClick={() =>
              onCopy(
                'docs-mcp-json',
                `{\n  "mcpServers": {\n    "mintrail": {\n      "url": "https://pay.yourdomain.com/mcp",\n      "headers": { "Authorization": "Bearer mtr_live_YOUR_API_KEY" }\n    }\n  }\n}`
              )
            }
            className="inline-flex shrink-0 items-center gap-1 text-[12px] text-zinc-400 transition-colors hover:text-zinc-950 dark:hover:text-white"
          >
            {copiedId === 'docs-mcp-json' ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
            {copiedId === 'docs-mcp-json' ? c.copied : c.copy}
          </button>
        </div>
        <p className="text-[13.5px] leading-relaxed text-zinc-500 dark:text-zinc-400">{c.mcpDesc}</p>
        <pre className="overflow-x-auto rounded-xl bg-zinc-950 p-4 font-mono text-[12px] leading-relaxed text-emerald-300 dark:border dark:border-zinc-800">{`{
  "mcpServers": {
    "mintrail": {
      "url": "https://pay.yourdomain.com/mcp",
      "headers": {
        "Authorization": "Bearer mtr_live_YOUR_API_KEY"
      }
    }
  }
}`}</pre>
      </div>
    </section>
  );
}
