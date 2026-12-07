import {
  ArrowDown,
  ArrowRight,
  CheckCircle2,
  Database,
  Eye,
  Globe,
  KeyRound,
  Lock,
  Server,
  ShieldCheck,
  Smartphone,
  User,
  Wallet,
  XCircle,
} from 'lucide-react';
import { pickLocale, useI18n } from '../lib/i18n';

export function FundFlowDiagram({ compact = false }: { compact?: boolean } = {}) {
  const { locale } = useI18n();
  const c = pickLocale(locale, {
    en: {
      tradLabel: 'Custodial Payment Gateways',
      tradBadge: 'Third party holds funds',
      buyerPay: 'Buyer Pays',
      middleTitle: 'Platform Escrow',
      middleSub: 'Fees, review, freeze risk',
      withdraw: 'Request Payout',
      tradDesc:
        'Funds sit in a third-party account first. Merchants wait for settlement, pay percentage fees, and risk account freezes.',
      mtLabel: 'Mintrail Self-Hosted Architecture',
      mtBadge: 'Direct to wallet · Zero keys',
      buyerWallet: 'Buyer Wallet',
      directArrow: 'Direct transfer',
      yourWallet: 'Your Wallet / Exchange',
      yourWalletSub: 'Only you hold private keys',
      monitorTitle: 'Mintrail Server (Read-only)',
      monitorBody:
        'Only reads public blockchain transfers and notifies your site when paid. ',
      monitorBold: 'Zero private keys or seed phrases are stored on the server.',
      summaryLead: 'What this means: ',
      summaryBody:
        'Even if your server is compromised, loses its disk, or you stop using Mintrail, your received funds remain safely in your own wallet and cannot be moved from the server.',
    },
    'zh-TW': {
      tradLabel: '一般第三方金流 / 託管平台',
      tradBadge: '資金需經手他人',
      buyerPay: '買家付款',
      middleTitle: '第三方平台暫存',
      middleSub: '抽成、審核、可能凍結',
      withdraw: '申請提領',
      tradDesc:
        '買家的款項會先進入平台帳戶，商家必須等待結算並負擔手續費；若平台發生異常或風控，資金可能遭到扣留。',
      mtLabel: 'Mintrail 自架收款架構',
      mtBadge: '不經手資金・無私鑰',
      buyerWallet: '買家錢包',
      directArrow: '款項直接入帳',
      yourWallet: '你的個人錢包 / 交易所',
      yourWalletSub: '只有你掌握私鑰與提款權',
      monitorTitle: 'Mintrail 伺服器（僅作對帳用）',
      monitorBody:
        '只讀取公開的區塊鏈入帳紀錄，確認到帳後自動通知你的網站發貨或寄送收據。伺服器內',
      monitorBold: '不存放任何私鑰或助記詞。',
      summaryLead: '這代表什麼？',
      summaryBody:
        '就算未來你的伺服器主機遭到入侵、硬碟損毀，或你決定停止使用 Mintrail，已經收到的款項都在你自己的錢包裡，不會因此遺失，也沒有人能透過伺服器把錢轉走。',
    },
    'zh-CN': {
      tradLabel: '一般第三方支付 / 托管平台',
      tradBadge: '资金需经手他人',
      buyerPay: '买家付款',
      middleTitle: '第三方平台暂存',
      middleSub: '抽成、审核、可能冻结',
      withdraw: '申请提现',
      tradDesc:
        '买家的款项会先进入平台账户，商家必须等待结算并承担手续费；若平台发生异常或风控，资金可能遭到扣留。',
      mtLabel: 'Mintrail 自建收款架构',
      mtBadge: '不经手资金・无私钥',
      buyerWallet: '买家钱包',
      directArrow: '款项直接入账',
      yourWallet: '你的个人钱包 / 交易所',
      yourWalletSub: '只有你掌握私钥与提现权',
      monitorTitle: 'Mintrail 服务器（仅作对账用）',
      monitorBody:
        '只读取公开的区块链入账记录，确认到账后自动通知你的网站发货或发送收据。服务器内',
      monitorBold: '不存放任何私钥或助记词。',
      summaryLead: '这代表什么？',
      summaryBody:
        '就算未来你的服务器主机遭到入侵、硬盘损坏，或你决定停止使用 Mintrail，已经收到的款项都在你自己的钱包里，不会因此遗失，也没有人能通过服务器把钱转走。',
    },
    ja: {
      tradLabel: '一般的な第三者決済・カストディ型',
      tradBadge: '第三者が資金を預かる',
      buyerPay: '購入者の送金',
      middleTitle: '第三者プラットフォーム保管',
      middleSub: '手数料・審査・凍結リスク',
      withdraw: '出金申請',
      tradDesc:
        '売上は一度プラットフォーム側の口座に入り、手数料や出金待ちが発生します。アカウント凍結のリスクもあります。',
      mtLabel: 'Mintrail セルフホスト構成',
      mtBadge: '資金非経由・秘密鍵ゼロ',
      buyerWallet: '購入者ウォレット',
      directArrow: '直接着金',
      yourWallet: 'あなたのウォレット / 取引所',
      yourWalletSub: '秘密鍵はあなただけが管理',
      monitorTitle: 'Mintrail サーバー（参照専用）',
      monitorBody:
        '公開ブロックチェーンの着金履歴だけを確認し、入金後にあなたのサイトへ通知します。サーバー内に',
      monitorBold: '秘密鍵やシードフレーズは一切保存されません。',
      summaryLead: 'つまり：',
      summaryBody:
        '万が一サーバーが侵害されたり障害が起きても、売上はすでにあなた自身のウォレットにあるため、サーバー経由で資金を抜き取られることはありません。',
    },
    ko: {
      tradLabel: '일반 제3자 수탁형 결제사',
      tradBadge: '제3자가 자금 보관',
      buyerPay: '구매자 결제',
      middleTitle: '플랫폼 임시 보관',
      middleSub: '수수료, 심사, 동결 위험',
      withdraw: '출금 신청',
      tradDesc:
        '결제 대금이 플랫폼 계정에 먼저 묶이며 정산 대기, 수수료 부담 및 계정 동결 위험이 존재합니다.',
      mtLabel: 'Mintrail 자체 호스팅 구조',
      mtBadge: '자금 미경유 · 개인키 없음',
      buyerWallet: '구매자 지갑',
      directArrow: '직접 입금',
      yourWallet: '본인 지갑 / 거래소',
      yourWalletSub: '개인키는 본인만 보유',
      monitorTitle: 'Mintrail 서버 (조회 전용)',
      monitorBody:
        '공개 블록체인 입금 내역만 확인하여 사이트에 알림을 보냅니다. 서버에는 ',
      monitorBold: '어떠한 개인키나 니모닉도 저장되지 않습니다.',
      summaryLead: '이것이 의미하는 바: ',
      summaryBody:
        '서버가 해킹되거나 장애가 발생해도 이미 입금된 자금은 본인 지갑에 안전하게 보관되어 있으며 서버를 통해 출금될 수 없습니다.',
    },
  });

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/60">
          <div className="mb-4 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{c.tradLabel}</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-medium text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
              <XCircle className="h-3 w-3" /> {c.tradBadge}
            </span>
          </div>

          <div className="flex flex-col items-center gap-2 sm:flex-row sm:justify-between">
            <div className="flex w-full flex-col items-center rounded-xl border border-slate-200 bg-slate-50 p-3 text-center sm:w-28 dark:border-slate-800 dark:bg-slate-950">
              <User className="mb-1.5 h-5 w-5 text-slate-500" />
              <div className="text-xs font-medium">{c.buyerPay}</div>
            </div>
            <ArrowRight className="hidden h-4 w-4 shrink-0 text-slate-400 sm:block" />
            <ArrowDown className="h-4 w-4 shrink-0 text-slate-400 sm:hidden" />
            <div className="flex w-full flex-col items-center rounded-xl border border-rose-200 bg-rose-50/60 p-3 text-center sm:w-36 dark:border-rose-500/20 dark:bg-rose-500/10">
              <Server className="mb-1.5 h-5 w-5 text-rose-600 dark:text-rose-400" />
              <div className="text-xs font-semibold text-rose-900 dark:text-rose-200">{c.middleTitle}</div>
              <div className="mt-0.5 text-[10px] text-rose-700/80 dark:text-rose-300/80">{c.middleSub}</div>
            </div>
            <ArrowRight className="hidden h-4 w-4 shrink-0 text-slate-400 sm:block" />
            <ArrowDown className="h-4 w-4 shrink-0 text-slate-400 sm:hidden" />
            <div className="flex w-full flex-col items-center rounded-xl border border-slate-200 bg-slate-50 p-3 text-center sm:w-28 dark:border-slate-800 dark:bg-slate-950">
              <Wallet className="mb-1.5 h-5 w-5 text-slate-500" />
              <div className="text-xs font-medium">{c.withdraw}</div>
            </div>
          </div>

          <p className="mt-4 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{c.tradDesc}</p>
        </div>

        <div className="rounded-2xl border border-emerald-500/40 bg-emerald-50/30 p-5 dark:border-emerald-500/30 dark:bg-emerald-500/[0.04]">
          <div className="mb-4 flex items-center justify-between">
            <span className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">{c.mtLabel}</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
              <ShieldCheck className="h-3 w-3" /> {c.mtBadge}
            </span>
          </div>

          <div className="flex flex-col items-center gap-2 sm:flex-row sm:justify-between">
            <div className="flex w-full flex-col items-center rounded-xl border border-slate-200 bg-white p-3 text-center sm:w-28 dark:border-slate-800 dark:bg-slate-950">
              <User className="mb-1.5 h-5 w-5 text-slate-700 dark:text-slate-300" />
              <div className="text-xs font-medium">{c.buyerWallet}</div>
            </div>

            <div className="flex flex-col items-center gap-0.5 text-emerald-600 dark:text-emerald-400">
              <span className="text-[10px] font-semibold">{c.directArrow}</span>
              <ArrowRight className="hidden h-4 w-4 sm:block" />
              <ArrowDown className="h-4 w-4 sm:hidden" />
            </div>

            <div className="flex w-full flex-col items-center rounded-xl border border-emerald-500/40 bg-white p-3 text-center sm:w-44 dark:border-emerald-500/30 dark:bg-slate-950">
              <Wallet className="mb-1.5 h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              <div className="text-xs font-semibold text-slate-900 dark:text-white">{c.yourWallet}</div>
              <div className="mt-0.5 text-[10px] text-emerald-700 dark:text-emerald-400">{c.yourWalletSub}</div>
            </div>
          </div>

          <div className="mt-4 flex items-center gap-3 rounded-xl border border-dashed border-emerald-300/80 bg-white/90 px-3.5 py-2.5 dark:border-emerald-500/30 dark:bg-slate-950/70">
            <Eye className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <div className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              <strong className="text-slate-900 dark:text-white">{c.monitorTitle}</strong>：{c.monitorBody}
              <strong className="text-emerald-700 dark:text-emerald-400">{c.monitorBold}</strong>
            </div>
          </div>
        </div>
      </div>

      {!compact && (
        <div className="rounded-xl border border-slate-200 bg-slate-100/70 px-4 py-3 text-xs leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
          <strong className="text-slate-900 dark:text-white">{c.summaryLead}</strong>
          {c.summaryBody}
        </div>
      )}
    </div>
  );
}

export function AntiFraudDiagram() {
  const { locale } = useI18n();
  const c = pickLocale(locale, {
    en: {
      prefix: 'Check',
      items: [
        { step: '01', title: 'Official Token Contracts Only', desc: 'Only hardcoded official USDC and USDT contracts are accepted. Fake tokens with the same symbol are ignored.' },
        { step: '02', title: 'Server-Locked Amounts', desc: 'The required amount is locked in the database on the server. Editing the checkout page in a browser has no effect.' },
        { step: '03', title: 'Single-Use Transaction Hash', desc: 'Each on-chain transaction hash can credit at most one order, preventing replay across multiple orders.' },
        { step: '04', title: 'Signed Delivery Callbacks', desc: 'Webhook and EPay notifications carry cryptographic signatures so your site can verify they came from Mintrail.' },
        { step: '05', title: 'Admin Account Protection', desc: 'Optional Google Authenticator 2FA and automatic session invalidation on password change protect your settings.' },
      ],
    },
    'zh-TW': {
      prefix: '檢查',
      items: [
        { step: '01', title: '只認官方穩定幣合約', desc: '系統內建各條區塊鏈官方 USDC 與 USDT 的合約地址。若有人自製同名假幣轉入，系統會直接忽略，不會誤判為已付款。' },
        { step: '02', title: '金額由伺服器端鎖定', desc: '結帳畫面顯示的金額僅供查看，實際核對標準寫在伺服器資料庫中。即使買家在瀏覽器修改網頁數字，仍無法以較低金額通過核銷。' },
        { step: '03', title: '每筆交易序號只能用一次', desc: '每筆區塊鏈轉帳都有唯一的交易雜湊（TxHash）。一旦某筆交易已用於核銷訂單，系統會封鎖該序號，防止被重複拿來抵扣新訂單。' },
        { step: '04', title: '通知訊息附帶數位簽章', desc: '系統通知你的網站發貨時，會附上專屬密鑰計算的驗證簽章。你的網站只要核對簽章，就能確定通知確實來自 Mintrail，而非他人偽造。' },
        { step: '05', title: '後台帳號多重防護', desc: '管理後台支援 Google Authenticator 兩步驟驗證（2FA），且修改密碼時會立即登出其他裝置，防止他人未經授權修改收款地址。' },
      ],
    },
    'zh-CN': {
      prefix: '检查',
      items: [
        { step: '01', title: '只认官方稳定币合约', desc: '系统内置各条区块链官方 USDC 与 USDT 的合约地址。若有人自制同名假币转入，系统会直接忽略，不会误判为已付款。' },
        { step: '02', title: '金额由服务器端锁定', desc: '结账画面显示的金额仅供查看，实际核对标准写在服务器数据库中。即使买家在浏览器修改网页数字，仍无法以较低金额通过核销。' },
        { step: '03', title: '每笔交易序号只能用一次', desc: '每笔区块链转账都有唯一的交易哈希（TxHash）。一旦某笔交易已用于核销订单，系统会封锁该序号，防止被重复拿来抵扣新订单。' },
        { step: '04', title: '通知消息附带数字签名', desc: '系统通知你的网站发货时，会附上专属密钥计算的验证签名。你的网站只要核对签名，就能确定通知确实来自 Mintrail，而非他人伪造。' },
        { step: '05', title: '后台账号多重防护', desc: '管理后台支持 Google Authenticator 两步验证（2FA），且修改密码时会立即登出其他设备，防止他人未经授权修改收款地址。' },
      ],
    },
    ja: {
      prefix: '検証',
      items: [
        { step: '01', title: '公式コントラクトのみ認識', desc: '各チェーンの公式 USDC / USDT コントラクトのみを監視するため、偽トークン送金は無視されます。' },
        { step: '02', title: 'サーバー側で金額を固定', desc: '請求金額はデータベース側で固定されており、ブラウザ上で表示金額を改ざんしても決済は成立しません。' },
        { step: '03', title: 'トランザクションの再利用防止', desc: '一度注文に紐づいた TxHash は再使用できないため、過去の送金を使った重複決済を防ぎます。' },
        { step: '04', title: '署名付きコールバック通知', desc: 'Webhook や EPay 通知には署名が付与され、第三者によるなりすまし通知を防止します。' },
        { step: '05', title: '管理画面の多層保護', desc: 'Google Authenticator 2FA やパスワード変更時の既存セッション無効化により設定改ざんを防ぎます。' },
      ],
    },
    ko: {
      prefix: '검증',
      items: [
        { step: '01', title: '공식 스테이블코인 컨트랙트만 인식', desc: '각 체인의 공식 USDC/USDT 컨트랙트만 허용하여 이름만 같은 가짜 토큰 입금을 차단합니다.' },
        { step: '02', title: '서버 측 금액 고정', desc: '결제 금액은 서버 데이터베이스에 고정되어 있어 브라우저에서 금액을 변조해도 승인되지 않습니다.' },
        { step: '03', title: '거래 해시 1회 사용 제한', desc: '이미 사용된 트랜잭션 해시(TxHash)는 다른 주문에 재사용할 수 없도록 차단됩니다.' },
        { step: '04', title: '서명된 결제 알림', desc: 'Webhook 및 EPay 콜백에 디지털 서명이 포함되어 위조된 결제 완료 알림을 방지합니다.' },
        { step: '05', title: '관리자 계정 다중 보호', desc: 'Google Authenticator 2FA 및 비밀번호 변경 시 기존 세션 만료로 입금 주소 변조를 막습니다.' },
      ],
    },
  });

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      {c.items.map((item) => (
        <div
          key={item.step}
          className="flex flex-col rounded-2xl border border-slate-200/90 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/60"
        >
          <div className="mb-2.5 flex items-center justify-between">
            <span className="font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              {c.prefix} {item.step}
            </span>
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </div>
          <h3 className="text-xs font-semibold text-slate-900 dark:text-white">{item.title}</h3>
          <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">{item.desc}</p>
        </div>
      ))}
    </div>
  );
}

export function DeployFlowDiagram() {
  const { locale } = useI18n();
  const c = pickLocale(locale, {
    en: {
      heading: 'Standard Server Deployment Layout (docker-compose.yml)',
      nodes: [
        { icon: Globe, title: 'Buyer Browser', sub: 'Opens your payment domain over encrypted HTTPS' },
        { icon: Lock, title: 'Caddy Gateway', sub: 'Issues and renews free SSL certificates automatically' },
        { icon: Server, title: 'Mintrail App', sub: 'Serves checkout, monitors blockchains, sends notifications' },
        { icon: Database, title: 'Data Volume (/data)', sub: 'Stores orders and settings safely across upgrades' },
      ],
    },
    'zh-TW': {
      heading: '標準伺服器部署結構（docker-compose.yml）',
      nodes: [
        { icon: Globe, title: '買家瀏覽器', sub: '透過 HTTPS 加密連線開啟你的收款網域' },
        { icon: Lock, title: 'Caddy 閘道', sub: '自動申請並更新免費 SSL 憑證，不需手動設定憑證' },
        { icon: Server, title: 'Mintrail 主程式', sub: '顯示結帳頁、監看鏈上入帳、發送通知與管理後台' },
        { icon: Database, title: '獨立資料區 (/data)', sub: '保存訂單與設定，更新程式或重開機時資料不會遺失' },
      ],
    },
    'zh-CN': {
      heading: '标准服务器部署结构（docker-compose.yml）',
      nodes: [
        { icon: Globe, title: '买家浏览器', sub: '通过 HTTPS 加密连接打开你的收款域名' },
        { icon: Lock, title: 'Caddy 网关', sub: '自动申请并续期免费 SSL 证书，无需手动配置证书' },
        { icon: Server, title: 'Mintrail 主程序', sub: '显示结账页、监听链上入账、发送通知与管理后台' },
        { icon: Database, title: '独立数据区 (/data)', sub: '保存订单与设置，更新程序或重启时数据不会丢失' },
      ],
    },
    ja: {
      heading: '標準サーバー構成（docker-compose.yml）',
      nodes: [
        { icon: Globe, title: '購入者ブラウザ', sub: 'HTTPS 暗号化通信で決済ドメインへアクセス' },
        { icon: Lock, title: 'Caddy ゲートウェイ', sub: '無料 SSL 証明書を自動で取得・更新' },
        { icon: Server, title: 'Mintrail 本体', sub: '決済画面の表示・着金監視・通知・管理画面を提供' },
        { icon: Database, title: 'データ領域 (/data)', sub: '注文履歴と設定を永続化しアップデート時も保持' },
      ],
    },
    ko: {
      heading: '표준 서버 배포 구조 (docker-compose.yml)',
      nodes: [
        { icon: Globe, title: '구매자 브라우저', sub: 'HTTPS 암호화 연결로 결제 도메인 접속' },
        { icon: Lock, title: 'Caddy 게이트웨이', sub: '무료 SSL 인증서 자동 발급 및 갱신' },
        { icon: Server, title: 'Mintrail 앱', sub: '결제 페이지 제공, 입금 감지, 알림 및 관리자 화면' },
        { icon: Database, title: '데이터 볼륨 (/data)', sub: '업데이트나 재시작 시에도 주문 및 설정 보존' },
      ],
    },
  });

  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/60">
      <div className="mb-3 text-xs font-semibold text-slate-700 dark:text-slate-300">{c.heading}</div>
      <div className="flex flex-col items-center gap-2.5 md:flex-row md:justify-between">
        {c.nodes.map((n, idx) => {
          const Icon = n.icon;
          return (
            <div key={n.title} className="flex w-full flex-col items-center gap-2 md:flex-row">
              <div className="flex w-full flex-col items-center rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-center dark:border-slate-800 dark:bg-slate-950">
                <Icon className="mb-2 h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                <div className="text-xs font-semibold text-slate-900 dark:text-white">{n.title}</div>
                <div className="mt-1 text-[11px] leading-snug text-slate-500 dark:text-slate-400">{n.sub}</div>
              </div>
              {idx < c.nodes.length - 1 && (
                <>
                  <ArrowRight className="hidden h-4 w-4 shrink-0 text-slate-400 md:block" />
                  <ArrowDown className="h-4 w-4 shrink-0 text-slate-400 md:hidden" />
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function ReceiveModeDiagram() {
  const { locale } = useI18n();
  const c = pickLocale(locale, {
    en: {
      aTitle: 'Mode 1: Single Receiving Address (Recommended for most)',
      aBadge: 'No Sweep Needed',
      aDesc: 'Paste your regular wallet or exchange deposit address. Mintrail adds a tiny unique decimal offset ($10.0001, $10.0002) to distinguish concurrent orders.',
      aPoints: [
        'Simplest setup — paste one 0x address to start receiving',
        'Funds arrive directly in one wallet with zero extra consolidation',
        'Optionally add TRON and Solana addresses for more networks',
      ],
      bTitle: 'Mode 2: Unique Address per Order (xPub Privacy Mode)',
      bBadge: 'Built-in Local Sweep',
      bDesc: 'Provide a read-only extended public key (xPub) on the server so every order gets its own isolated address.',
      bPoints: [
        'Open the built-in Local Sweep tool in Admin Settings when withdrawing',
        'Your seed phrase signs transactions strictly inside your browser memory',
        'Consolidates per chain (Base / Arbitrum / Polygon / BSC) to your main wallet or exchange',
      ],
    },
    'zh-TW': {
      aTitle: '模式一：單一收款地址（建議多數商家）',
      aBadge: '免歸集',
      aDesc: '只需貼上你平常用的收款地址（如 MetaMask、Trust Wallet 或交易所充值地址）。系統會自動在每筆訂單加上極小的尾數（例如 $10.0001、$10.0002）來區分不同買家。',
      aPoints: [
        '設定最簡單，貼上 0x 地址即可收款',
        '款項直接集中於同一個錢包，不需要額外轉帳歸集',
        '可另外填入 TRON 與 Solana 地址，同時支援更多網路',
      ],
      bTitle: '模式二：每筆訂單獨立地址（高隱私）',
      bBadge: '含本機歸集工具',
      bDesc: '在伺服器填入只讀的延伸公鑰（xPub），系統會為每筆訂單產生專屬地址，外界無法從單一地址反推你的總營收。',
      bPoints: [
        '需要提款時，可在後台開啟「本機一鍵歸集」工具',
        '助記詞僅在你自己的瀏覽器記憶體內簽署，絕不傳送至伺服器',
        '支援依各條鏈（Base / Arbitrum / Polygon / BSC）分別轉回主錢包或交易所',
      ],
    },
    'zh-CN': {
      aTitle: '模式一：单一收款地址（建议多数商家）',
      aBadge: '免归集',
      aDesc: '只需贴上你平常用的收款地址（如 MetaMask、Trust Wallet 或交易所充值地址）。系统会自动在每笔订单加上极小的尾数（例如 $10.0001、$10.0002）来区分不同买家。',
      aPoints: [
        '设置最简单，贴上 0x 地址即可收款',
        '款项直接集中于同一个钱包，不需要额外转账归集',
        '可另外填入 TRON 与 Solana 地址，同时支持更多网络',
      ],
      bTitle: '模式二：每笔订单独立地址（高隐私）',
      bBadge: '含本机归集工具',
      bDesc: '在服务器填入只读的扩展公钥（xPub），系统会为每笔订单生成专属地址，外界无法从单一地址反推你的总营收。',
      bPoints: [
        '需要提现时，可在后台打开「本机一键归集」工具',
        '助记词仅在你自己的浏览器内存内签名，绝不传送至服务器',
        '支持按各条链（Base / Arbitrum / Polygon / BSC）分别转回主钱包或交易所',
      ],
    },
    ja: {
      aTitle: 'モード1：単一アドレス受取（多くのショップに推奨）',
      aBadge: '資金集約不要',
      aDesc: '普段お使いのウォレットや取引所の入金アドレスを貼り付けるだけ。少額の端数（$10.0001 など）で各注文を自動判別します。',
      aPoints: [
        '最も簡単な設定で 0x アドレスを貼るだけですぐ開始',
        '売上が1つのウォレットに直接集まるため集約作業が不要',
        'TRON や Solana のアドレスも追加して複数ネットワークに対応',
      ],
      bTitle: 'モード2：注文ごとの独立アドレス（xPub 高プライバシー）',
      bBadge: 'ローカル集約ツール付き',
      bDesc: '参照専用の拡張公開鍵（xPub）を登録し、注文ごとに別々の受取アドレスを発行して売上総額の追跡を防ぎます。',
      bPoints: [
        '出金時は管理画面の「ローカル一括集約」ツールを利用可能',
        'シードフレーズはブラウザ内メモリのみで署名されサーバーへ送信されません',
        '各チェーン（Base / Arbitrum / Polygon / BSC）ごとにメインウォレットや取引所へ集約',
      ],
    },
    ko: {
      aTitle: '모드 1: 단일 입금 주소 (대부분의 상점에 권장)',
      aBadge: '집금 불필요',
      aDesc: '평소 사용하는 지갑이나 거래소 입금 주소를 붙여넣기만 하면 됩니다. 미세한 소수점 금액($10.0001 등)으로 각 주문을 자동 구분합니다.',
      aPoints: [
        '0x 주소 하나만 입력하면 즉시 수금 시작',
        '대금이 한 지갑으로 바로 모여 별도 집금이 필요 없음',
        'TRON 및 Solana 주소를 추가해 더 많은 네트워크 지원 가능',
      ],
      bTitle: '모드 2: 주문별 독립 주소 (xPub 프라이버시 모드)',
      bBadge: '로컬 집금 도구 포함',
      bDesc: '읽기 전용 확장 공개키(xPub)를 등록해 주문마다 새 주소를 발급하여 전체 매출 추적을 방지합니다.',
      bPoints: [
        '출금 시 관리자 설정의 로컬 일괄 집금 도구 사용 가능',
        '니모닉은 브라우저 메모리 내에서만 서명되며 서버로 전송되지 않음',
        '각 체인(Base / Arbitrum / Polygon / BSC)별로 메인 지갑이나 거래소로 전송',
      ],
    },
  });

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/60">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{c.aTitle}</h3>
          <span className="shrink-0 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
            {c.aBadge}
          </span>
        </div>
        <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">{c.aDesc}</p>
        <div className="mt-4 space-y-2 rounded-xl bg-slate-50 p-3.5 text-xs dark:bg-slate-950">
          {c.aPoints.map((pt) => (
            <div key={pt} className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
              <span>{pt}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 dark:border-slate-800 dark:bg-slate-900/60">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{c.bTitle}</h3>
          <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            {c.bBadge}
          </span>
        </div>
        <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">{c.bDesc}</p>
        <div className="mt-4 space-y-2 rounded-xl bg-slate-50 p-3.5 text-xs dark:bg-slate-950">
          <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
            <KeyRound className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
            <span>{c.bPoints[0]}</span>
          </div>
          <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
            <Smartphone className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
            <span>{c.bPoints[1]}</span>
          </div>
          <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
            <Wallet className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
            <span>{c.bPoints[2]}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
