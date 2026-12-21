import { pickLocale, type Locale } from './i18n';

export function getFiatPanelStrings(locale: Locale) {
  return pickLocale(locale, {
    en: {
      loading: 'Loading payment channels...',
      loadErr: 'Failed to load payment channels',
      discountTitle: 'USDC Auto-Discount',
      discountDesc:
        'Offer a discount when buyers pay with USDC while keeping card & local payments at full price.',
      saveDiscount: 'Save',
      discountSaved: 'USDC discount updated',
      discountErr: 'Failed to save discount',
      securityNotice: 'All payment keys are encrypted before saving and masked when displayed.',
      channelsTitle: 'Payment Channels',
      addChannel: 'Add Channel',
      groupLocal: 'Recommended for your region',
      groupOther: 'Other regions',
      addedTag: 'Added',
      emptyTitle: 'No fiat payment channels added yet',
      emptyDesc:
        'Click "Add Channel" above to connect LINE Pay, Stripe, WeChat Pay, Alipay, or local gateways. Only enabled channels appear on checkout.',
      statusActive: 'Active',
      statusInactive: 'Paused',
      testModeBadge: 'Test Mode',
      editBtn: 'Configure',
      collapseBtn: 'Close',
      notifyUrlLabel: 'Notify URL',
      configured: 'Saved',
      sandbox: 'Test Mode',
      enableChannel: 'Enable on Checkout',
      copy: 'Copy',
      copied: 'Copied',
      encryptedBadge: 'Encrypted',
      secretPlaceholder: 'Leave blank to keep existing key',
      saveBtn: (name: string) => `Save ${name}`,
      savedToast: (name: string) => `Saved ${name} settings`,
      saveErr: 'Failed to save settings',
      filterLocal: 'Region Recommended',
      filterAll: 'All Regions',
    },
    'zh-TW': {
      loading: '載入支付通道中…',
      loadErr: '載入支付通道失敗',
      discountTitle: 'USDC 付款折扣',
      discountDesc: '買家用 USDC 付款時自動享折扣，法幣與刷卡維持原價，幫你省下手續費。',
      saveDiscount: '儲存',
      discountSaved: '已更新 USDC 付款折扣',
      discountErr: '儲存折扣失敗',
      securityNotice: '所有金鑰都會自動加密保存，再次查看時會自動隱藏。',
      channelsTitle: '已新增的支付通道',
      addChannel: '新增支付通道',
      groupLocal: '本區常用',
      groupOther: '其他地區',
      addedTag: '已新增',
      emptyTitle: '尚未新增任何法幣支付通道',
      emptyDesc:
        '點擊右上角「新增支付通道」即可設定 LINE Pay、綠界、藍新、Stripe、微信或支付寶。只有啟用的通道才會出現在結帳頁。',
      statusActive: '啟用中',
      statusInactive: '已停用',
      testModeBadge: '測試模式',
      editBtn: '設定',
      collapseBtn: '收起',
      notifyUrlLabel: '通知網址',
      configured: '已填寫',
      sandbox: '測試模式',
      enableChannel: '在結帳頁啟用',
      copy: '複製',
      copied: '已複製',
      encryptedBadge: '已加密',
      secretPlaceholder: '留空則維持原本已存的金鑰',
      saveBtn: (name: string) => `儲存 ${name}`,
      savedToast: (name: string) => `已儲存 ${name} 設定`,
      saveErr: '儲存失敗',
      filterLocal: '本區常用通道',
      filterAll: '全部地區',
    },
    'zh-CN': {
      loading: '正在加载支付通道…',
      loadErr: '加载支付通道失败',
      discountTitle: 'USDC 付款折扣',
      discountDesc: '买家使用 USDC 付款时自动享折扣，法币与刷卡维持原价，帮你省下手续费。',
      saveDiscount: '保存',
      discountSaved: '已更新 USDC 付款折扣',
      discountErr: '保存折扣失败',
      securityNotice: '所有密钥都会自动加密保存，再次查看时会自动隐藏。',
      channelsTitle: '已添加的支付通道',
      addChannel: '新增支付通道',
      groupLocal: '本区常用',
      groupOther: '其他地区',
      addedTag: '已添加',
      emptyTitle: '尚未添加任何法币支付通道',
      emptyDesc:
        '点击右上角「新增支付通道」即可配置微信支付、支付宝、Stripe、LINE Pay 等。只有启用的通道才会出现在结账页。',
      statusActive: '已启用',
      statusInactive: '已停用',
      testModeBadge: '测试模式',
      editBtn: '设置',
      collapseBtn: '收起',
      notifyUrlLabel: '通知地址',
      configured: '已填写',
      sandbox: '测试模式',
      enableChannel: '在结账页启用',
      copy: '复制',
      copied: '已复制',
      encryptedBadge: '已加密',
      secretPlaceholder: '留空则保留原有密钥',
      saveBtn: (name: string) => `保存 ${name}`,
      savedToast: (name: string) => `已保存 ${name} 设置`,
      saveErr: '保存失败',
      filterLocal: '本区常用通道',
      filterAll: '全部地区',
    },
    ja: {
      loading: '決済チャネルを読み込み中…',
      loadErr: '決済チャネルの読み込みに失敗しました',
      discountTitle: 'USDC 決済割引',
      discountDesc: 'USDC で支払う購入者に自動割引を適用し、カード等の通常決済は定価を維持します。',
      saveDiscount: '保存',
      discountSaved: 'USDC 割引を更新しました',
      discountErr: '割引の保存に失敗しました',
      securityNotice: 'すべてのキーは暗号化して安全に保存され、表示時は自動で隠されます。',
      channelsTitle: '追加済みの決済チャネル',
      addChannel: 'チャネルを追加',
      groupLocal: 'この地域のおすすめ',
      groupOther: 'その他の地域',
      addedTag: '追加済み',
      emptyTitle: '法定通貨チャネルはまだ追加されていません',
      emptyDesc:
        '右上の「チャネルを追加」から LINE Pay、Stripe、PayPal などを設定できます。有効にしたチャネルのみ決済画面に表示されます。',
      statusActive: '有効',
      statusInactive: '停止中',
      testModeBadge: 'テストモード',
      editBtn: '設定',
      collapseBtn: '閉じる',
      notifyUrlLabel: '通知 URL',
      configured: '設定済み',
      sandbox: 'テストモード',
      enableChannel: '決済画面に表示',
      copy: 'コピー',
      copied: 'コピー済み',
      encryptedBadge: '暗号化',
      secretPlaceholder: '空欄にすると既存のキーを維持します',
      saveBtn: (name: string) => `${name} を保存`,
      savedToast: (name: string) => `${name} の設定を保存しました`,
      saveErr: '保存に失敗しました',
      filterLocal: 'この地域のおすすめ',
      filterAll: 'すべての地域',
    },
    ko: {
      loading: '결제 수단을 불러오는 중…',
      loadErr: '결제 수단을 불러오지 못했습니다',
      discountTitle: 'USDC 결제 할인',
      discountDesc: 'USDC 결제 시 자동 할인을 제공하고, 카드 및 현지 결제는 정가를 유지합니다.',
      saveDiscount: '저장',
      discountSaved: 'USDC 할인이 저장되었습니다',
      discountErr: '할인 저장 실패',
      securityNotice: '모든 키는 안전하게 암호화되어 저장되며 다시 볼 때 자동으로 가려집니다.',
      channelsTitle: '추가된 결제 수단',
      addChannel: '결제 수단 추가',
      groupLocal: '지역 추천',
      groupOther: '기타 지역',
      addedTag: '추가됨',
      emptyTitle: '추가된 결제 수단이 없습니다',
      emptyDesc:
        '오른쪽 상단의 "결제 수단 추가"를 눌러 Stripe, PayPal, LINE Pay 등을 연결하세요. 활성화된 수단만 결제 페이지에 표시됩니다.',
      statusActive: '활성화됨',
      statusInactive: '중지됨',
      testModeBadge: '테스트 모드',
      editBtn: '설정',
      collapseBtn: '접기',
      notifyUrlLabel: '알림 URL',
      configured: '저장됨',
      sandbox: '테스트 모드',
      enableChannel: '결제 페이지에 표시',
      copy: '복사',
      copied: '복사됨',
      encryptedBadge: '암호화됨',
      secretPlaceholder: '비워두면 기존 키가 유지됩니다',
      saveBtn: (name: string) => `${name} 저장`,
      savedToast: (name: string) => `${name} 설정이 저장되었습니다`,
      saveErr: '저장 실패',
      filterLocal: '지역 추천 채널',
      filterAll: '전체 지역',
    },
  });
}

const PROVIDER_META_I18N: Record<
  string,
  Record<Locale, { name: string; description: string }>
> = {
  wechat: {
    en: {
      name: 'WeChat Pay (API v3 Native)',
      description: 'Official API v3 Native QR checkout with in-page QR rendering and AES-256-GCM callback decryption.',
    },
    'zh-TW': {
      name: '微信支付 WeChat Pay (API v3 Native)',
      description: '官方 API v3 Native 掃碼支付，頁內直接渲染二維碼並自動解密回調。',
    },
    'zh-CN': {
      name: '微信支付 WeChat Pay (API v3 Native)',
      description: '官方 API v3 Native 扫码支付，页内直接渲染二维码并自动解密回调。',
    },
    ja: {
      name: 'WeChat Pay (API v3 Native)',
      description: '公式 API v3 Native QR 決済。ページ内 QR 表示とコールバック自動復号に対応。',
    },
    ko: {
      name: 'WeChat Pay (API v3 Native)',
      description: '공식 API v3 Native QR 결제. 페이지 내 QR 렌더링 및 콜백 자동 복호화 지원.',
    },
  },
  alipay: {
    en: {
      name: 'Alipay (Open Platform RSA2)',
      description: 'Supports Face-to-Face QR (precreate) and PC Web Pay (page_pay) with RSA2 verification.',
    },
    'zh-TW': {
      name: '支付寶 Alipay (Open Platform RSA2)',
      description: '支援當面付掃碼 (precreate) 與電腦網站支付 (page_pay)，RSA2 驗簽。',
    },
    'zh-CN': {
      name: '支付宝 Alipay (Open Platform RSA2)',
      description: '支持当面付扫码 (precreate) 与电脑网站支付 (page_pay)，RSA2 验签。',
    },
    ja: {
      name: 'Alipay (Open Platform RSA2)',
      description: '対面 QR 決済 (precreate) と PC ウェブ決済 (page_pay)、RSA2 署名検証に対応。',
    },
    ko: {
      name: 'Alipay (Open Platform RSA2)',
      description: '대면 QR 결제(precreate) 및 PC 웹 결제(page_pay), RSA2 서명 검증 지원.',
    },
  },
  linepay: {
    en: {
      name: 'LINE Pay Direct (Online API v3)',
      description: 'Direct LINE Pay API v3 integration with HMAC-SHA256 signing and automatic capture confirm.',
    },
    'zh-TW': {
      name: 'LINE Pay 官方直連 (Online API v3)',
      description: '台灣 / 日本 / 泰國官方直連，HMAC-SHA256 簽章與自動 Confirm 請款。',
    },
    'zh-CN': {
      name: 'LINE Pay 官方直连 (Online API v3)',
      description: '台湾 / 日本 / 泰国官方直连，HMAC-SHA256 签名与自动 Confirm 请款。',
    },
    ja: {
      name: 'LINE Pay 公式直結 (Online API v3)',
      description: 'HMAC-SHA256 署名と自動 Confirm 決済確定に対応した公式 API v3 連携。',
    },
    ko: {
      name: 'LINE Pay 공식 직연동 (Online API v3)',
      description: 'HMAC-SHA256 서명 및 자동 Confirm 승인 처리를 지원하는 공식 API v3 연동.',
    },
  },
  ecpay: {
    en: {
      name: 'ECPay (Taiwan Aggregator)',
      description: 'Supports Taiwan Credit Cards & LINE Pay with SHA-256 CheckMacValue callback verification.',
    },
    'zh-TW': {
      name: '綠界科技 ECPay (台灣聚合)',
      description: '預設支援信用卡與 LINE Pay，SHA-256 CheckMacValue 回調驗簽。',
    },
    'zh-CN': {
      name: '绿界科技 ECPay (台湾聚合)',
      description: '默认支持信用卡与 LINE Pay，SHA-256 CheckMacValue 回调验签。',
    },
    ja: {
      name: 'ECPay 緑界科技 (台湾アグリゲーター)',
      description: 'クレジットカードと LINE Pay に対応。SHA-256 CheckMacValue コールバック検証付き。',
    },
    ko: {
      name: 'ECPay (대만 통합 결제)',
      description: '대만 신용카드 및 LINE Pay 지원, SHA-256 CheckMacValue 콜백 검증.',
    },
  },
  newebpay: {
    en: {
      name: 'NewebPay (Taiwan Aggregator)',
      description: 'Supports Taiwan Credit Cards & LINE Pay with AES-256-CBC TradeInfo + SHA-256 verification.',
    },
    'zh-TW': {
      name: '藍新金流 NewebPay (台灣聚合)',
      description: '預設開啟信用卡與 LINE Pay，AES-256-CBC TradeInfo + SHA-256 驗簽。',
    },
    'zh-CN': {
      name: '蓝新金流 NewebPay (台湾聚合)',
      description: '默认开启信用卡与 LINE Pay，AES-256-CBC TradeInfo + SHA-256 验签。',
    },
    ja: {
      name: 'NewebPay 藍新金流 (台湾アグリゲーター)',
      description: 'クレジットカードと LINE Pay に対応。AES-256-CBC TradeInfo + SHA-256 検証付き。',
    },
    ko: {
      name: 'NewebPay (대만 통합 결제)',
      description: '대만 신용카드 및 LINE Pay 지원, AES-256-CBC TradeInfo + SHA-256 검증.',
    },
  },
  stripe: {
    en: {
      name: 'Stripe (Apple Pay / Credit Card)',
      description: 'Global credit cards, Apple Pay / Google Pay hosted checkout with webhook signature verification.',
    },
    'zh-TW': {
      name: 'Stripe (Apple Pay / 信用卡)',
      description: '全球信用卡、Apple Pay / Google Pay 託管結帳與 Webhook 簽章驗證。',
    },
    'zh-CN': {
      name: 'Stripe (Apple Pay / 信用卡)',
      description: '全球信用卡、Apple Pay / Google Pay 托管结账与 Webhook 签名验证。',
    },
    ja: {
      name: 'Stripe (Apple Pay / クレジットカード)',
      description: '世界中のクレジットカード、Apple Pay / Google Pay 決済と Webhook 署名検証に対応。',
    },
    ko: {
      name: 'Stripe (Apple Pay / 신용카드)',
      description: '글로벌 신용카드, Apple Pay / Google Pay 호스팅 체크아웃 및 웹훅 서명 검증.',
    },
  },
  polar: {
    en: {
      name: 'Polar.sh (Merchant of Record)',
      description: 'Developer-first global SaaS checkout with standard webhook signature verification.',
    },
    'zh-TW': {
      name: 'Polar.sh (Merchant of Record)',
      description: '開發者與 SaaS 專用全球收款通道，支援標準 Webhook 驗證。',
    },
    'zh-CN': {
      name: 'Polar.sh (Merchant of Record)',
      description: '开发者与 SaaS 专用全球收款通道，支持标准 Webhook 验证。',
    },
    ja: {
      name: 'Polar.sh (Merchant of Record)',
      description: '開発者・SaaS 向けグローバル決済チャネル。標準 Webhook 検証に対応。',
    },
    ko: {
      name: 'Polar.sh (Merchant of Record)',
      description: '개발자 및 SaaS 전용 글로벌 결제 채널, 표준 웹훅 서명 검증 지원.',
    },
  },
  creem: {
    en: {
      name: 'Creem (Global SaaS Payments)',
      description: 'Global credit card and SaaS checkout with HMAC-SHA256 webhook verification.',
    },
    'zh-TW': {
      name: 'Creem (Global SaaS Payments)',
      description: '支援全球信用卡與訂閱結帳，HMAC-SHA256 Webhook 驗簽。',
    },
    'zh-CN': {
      name: 'Creem (Global SaaS Payments)',
      description: '支持全球信用卡与订阅结账，HMAC-SHA256 Webhook 验签。',
    },
    ja: {
      name: 'Creem (Global SaaS Payments)',
      description: 'グローバルクレジットカード・SaaS 決済と HMAC-SHA256 Webhook 検証に対応。',
    },
    ko: {
      name: 'Creem (Global SaaS Payments)',
      description: '글로벌 신용카드 및 SaaS 결제, HMAC-SHA256 웹훅 서명 검증 지원.',
    },
  },
  paypal: {
    en: {
      name: 'PayPal (Orders v2)',
      description: 'Global PayPal balance and card checkout via Orders v2 API.',
    },
    'zh-TW': {
      name: 'PayPal (Orders v2)',
      description: '全球買家 PayPal 餘額與信用卡結帳。',
    },
    'zh-CN': {
      name: 'PayPal (Orders v2)',
      description: '全球买家 PayPal 余额与信用卡结账。',
    },
    ja: {
      name: 'PayPal (Orders v2)',
      description: '世界中のバイヤー向け PayPal 残高・カード決済 (Orders v2 API)。',
    },
    ko: {
      name: 'PayPal (Orders v2)',
      description: '글로벌 구매자를 위한 PayPal 잔액 및 카드 결제 (Orders v2 API).',
    },
  },
};

const FIELD_LABEL_I18N: Record<string, Record<Locale, string>> = {
  app_id: { en: 'AppID', 'zh-TW': 'AppID', 'zh-CN': 'AppID', ja: 'AppID', ko: 'AppID' },
  mch_id: {
    en: 'Merchant ID (MchID)',
    'zh-TW': '商戶號 (MchID)',
    'zh-CN': '商户号 (MchID)',
    ja: '加盟店 ID (MchID)',
    ko: '가맹점 ID (MchID)',
  },
  cert_serial_no: {
    en: 'Certificate Serial No',
    'zh-TW': '商戶憑證序號 (Serial No)',
    'zh-CN': '商户证书序列号 (Serial No)',
    ja: '証明書シリアル番号',
    ko: '인증서 일련번호 (Serial No)',
  },
  apiv3_key: {
    en: 'API v3 Key (32 bytes)',
    'zh-TW': 'API v3 密鑰 (32 bytes)',
    'zh-CN': 'API v3 密钥 (32 bytes)',
    ja: 'API v3 キー (32 bytes)',
    ko: 'API v3 키 (32 bytes)',
  },
  private_key_pem: {
    en: 'Merchant API Private Key (PEM)',
    'zh-TW': '商戶 API 私鑰 (PEM)',
    'zh-CN': '商户 API 私钥 (PEM)',
    ja: '加盟店 API 秘密鍵 (PEM)',
    ko: '가맹점 API 개인 키 (PEM)',
  },
  platform_public_key_pem: {
    en: 'WeChat Platform Public Key (PEM, Optional)',
    'zh-TW': '微信支付平台公鑰 (PEM，選填強化驗簽)',
    'zh-CN': '微信支付平台公钥 (PEM，选填强化验签)',
    ja: 'WeChat プラットフォーム公開鍵 (PEM・任意)',
    ko: 'WeChat 플랫폼 공개 키 (PEM, 선택)',
  },
  product_mode: {
    en: 'Product Mode',
    'zh-TW': '產品模式',
    'zh-CN': '产品模式',
    ja: '決済モード',
    ko: '결제 모드',
  },
  app_private_key: {
    en: 'App Private Key (RSA2 PEM)',
    'zh-TW': '應用私鑰 (RSA2 PEM)',
    'zh-CN': '应用私钥 (RSA2 PEM)',
    ja: 'アプリ秘密鍵 (RSA2 PEM)',
    ko: '앱 개인 키 (RSA2 PEM)',
  },
  alipay_public_key: {
    en: 'Alipay Public Key (PEM)',
    'zh-TW': '支付寶公鑰 (PEM)',
    'zh-CN': '支付宝公钥 (PEM)',
    ja: 'Alipay 公開鍵 (PEM)',
    ko: 'Alipay 공개 키 (PEM)',
  },
  channel_id: {
    en: 'Channel ID',
    'zh-TW': 'Channel ID',
    'zh-CN': 'Channel ID',
    ja: 'Channel ID',
    ko: 'Channel ID',
  },
  channel_secret: {
    en: 'Channel Secret',
    'zh-TW': 'Channel Secret',
    'zh-CN': 'Channel Secret',
    ja: 'Channel Secret',
    ko: 'Channel Secret',
  },
  currency: {
    en: 'Settlement Currency',
    'zh-TW': '結算幣別',
    'zh-CN': '结算币别',
    ja: '決済通貨',
    ko: '정산 통화',
  },
  merchant_id: {
    en: 'Merchant ID',
    'zh-TW': '特店編號 / 商店代號 (MerchantID)',
    'zh-CN': '商户编号 / 商店代号 (MerchantID)',
    ja: 'マーチャント ID (MerchantID)',
    ko: '가맹점 ID (MerchantID)',
  },
  hash_key: {
    en: 'HashKey',
    'zh-TW': 'HashKey',
    'zh-CN': 'HashKey',
    ja: 'HashKey',
    ko: 'HashKey',
  },
  hash_iv: {
    en: 'HashIV',
    'zh-TW': 'HashIV',
    'zh-CN': 'HashIV',
    ja: 'HashIV',
    ko: 'HashIV',
  },
  choose_payment: {
    en: 'Default Payment Method',
    'zh-TW': '預設付款方式',
    'zh-CN': '默认付款方式',
    ja: 'デフォルト決済方法',
    ko: '기본 결제 수단',
  },
  secret_key: {
    en: 'Secret Key (sk_live_ / sk_test_)',
    'zh-TW': 'Secret Key (sk_live_ / sk_test_)',
    'zh-CN': 'Secret Key (sk_live_ / sk_test_)',
    ja: 'Secret Key (sk_live_ / sk_test_)',
    ko: 'Secret Key (sk_live_ / sk_test_)',
  },
  webhook_secret: {
    en: 'Webhook Signing Secret',
    'zh-TW': 'Webhook 簽章密鑰 (Signing Secret)',
    'zh-CN': 'Webhook 签名密钥 (Signing Secret)',
    ja: 'Webhook 署名シークレット',
    ko: 'Webhook 서명 시크릿',
  },
  access_token: {
    en: 'Access Token',
    'zh-TW': 'Access Token',
    'zh-CN': 'Access Token',
    ja: 'Access Token',
    ko: 'Access Token',
  },
  product_id: {
    en: 'Product ID',
    'zh-TW': 'Product ID',
    'zh-CN': 'Product ID',
    ja: 'Product ID',
    ko: 'Product ID',
  },
  api_key: {
    en: 'API Key',
    'zh-TW': 'API Key',
    'zh-CN': 'API Key',
    ja: 'API Key',
    ko: 'API Key',
  },
  client_id: {
    en: 'Client ID',
    'zh-TW': 'Client ID',
    'zh-CN': 'Client ID',
    ja: 'Client ID',
    ko: 'Client ID',
  },
  client_secret: {
    en: 'Client Secret',
    'zh-TW': 'Client Secret',
    'zh-CN': 'Client Secret',
    ja: 'Client Secret',
    ko: 'Client Secret',
  },
  webhook_id: {
    en: 'Webhook ID (Required for Verification)',
    'zh-TW': 'Webhook ID（必填驗簽）',
    'zh-CN': 'Webhook ID（必填验签）',
    ja: 'Webhook ID（署名検証に必須）',
    ko: 'Webhook ID (서명 검증 필수)',
  },
};

export function localizeProviderMeta(
  id: string,
  locale: Locale,
  fallbackName: string,
  fallbackDesc: string
): { name: string; description: string } {
  const entry = PROVIDER_META_I18N[id];
  if (!entry) return { name: fallbackName, description: fallbackDesc };
  return pickLocale(locale, entry);
}

export function localizeFieldLabel(key: string, locale: Locale, fallback: string): string {
  const entry = FIELD_LABEL_I18N[key];
  if (!entry) return fallback;
  return pickLocale(locale, entry);
}

export function getDualCheckoutStrings(locale: Locale) {
  return pickLocale(locale, {
    en: {
      loading: 'Loading checkout...',
      notFoundTitle: 'Order Unavailable',
      notFoundDesc: 'Unable to find this order.',
      loadErr: 'Failed to load order details',
      fiatErr: 'Failed to initiate fiat checkout',
      paidTitle: 'Payment Completed',
      paidDesc: 'Your payment has been confirmed and your order status is synced.',
      orderIdLabel: 'Order ID',
      methodLabel: 'Payment Method',
      txRefLabel: 'Transaction Ref',
      returnStore: 'Return to Merchant',
      expiredTitle: 'Order Expired',
      expiredDesc: 'Please return to the merchant site to start a new checkout.',
      tabFiat: 'Fiat Payment',
      tabUSDC: 'Pay with USDC',
      fiatDue: 'Amount Due (Regular Price)',
      recommended: 'Recommended for your region',
      officialDirect: 'Direct',
      scanPrompt: (name: string) =>
        `Scan the QR code above with ${name} to complete payment. Status updates automatically.`,
      creatingFiat: 'Creating checkout session...',
      payWith: (name: string) => `Continue with ${name}`,
      otherMethods: (n: number) => `Other payment methods (${n})`,
      usdcUpsell: (pct: string) => `Switch to USDC & save ${pct} instantly`,
      usdcDiscountTitle: (pct: string) => `USDC Exclusive Discount (Save ${pct})`,
      usdcRegularTitle: 'USDC Amount Due',
      origPrice: 'Was',
      copyAmount: 'Copy Amount',
      copied: 'Copied',
      copy: 'Copy',
      selectNetwork: 'Select Network',
      depositAddr: (net: string) => `Dedicated Deposit Address (${net})`,
      listening: 'Listening on-chain...',
      securityFooter: 'Zero-Private-Key xPub Direct • AES-256-GCM Protected',
    },
    'zh-TW': {
      loading: '正在載入收銀台…',
      notFoundTitle: '訂單無法開啟',
      notFoundDesc: '找不到該筆訂單',
      loadErr: '無法載入訂單資訊',
      fiatErr: '建立法幣結帳失敗',
      paidTitle: '付款已完成',
      paidDesc: '已收到款項，系統正自動同步您的訂單狀態。',
      orderIdLabel: '訂單編號',
      methodLabel: '付款通道',
      txRefLabel: '交易憑證',
      returnStore: '返回商店',
      expiredTitle: '訂單已過期',
      expiredDesc: '請回到商家頁面重新發起結帳。',
      tabFiat: '法幣付款',
      tabUSDC: 'USDC 支付',
      fiatDue: '應付金額（原價）',
      recommended: '推薦付款方式（依地區自動優化）',
      officialDirect: '官方直連',
      scanPrompt: (name: string) =>
        `請使用 ${name} 掃描上方二維碼完成付款，系統將自動入帳。`,
      creatingFiat: '正在建立付款通道…',
      payWith: (name: string) => `前往 ${name} 付款`,
      otherMethods: (n: number) => `其他付款方式（共 ${n} 種）`,
      usdcUpsell: (pct: string) => `改用 USDC 支付立即享 ${pct} 專屬折扣`,
      usdcDiscountTitle: (pct: string) => `USDC 專屬優惠（現省 ${pct}）`,
      usdcRegularTitle: 'USDC 應付金額',
      origPrice: '原價',
      copyAmount: '複製金額',
      copied: '已複製',
      copy: '複製',
      selectNetwork: '選擇收款網路',
      depositAddr: (net: string) => `專屬收款地址（${net}）`,
      listening: '自動偵測入帳中…',
      securityFooter: '零私鑰 xPub 直收・AES-256-GCM 憑證保護',
    },
    'zh-CN': {
      loading: '正在加载收银台…',
      notFoundTitle: '订单无法打开',
      notFoundDesc: '找不到该笔订单',
      loadErr: '无法加载订单信息',
      fiatErr: '创建法币结账失败',
      paidTitle: '付款已完成',
      paidDesc: '已收到款项，系统正自动同步您的订单状态。',
      orderIdLabel: '订单编号',
      methodLabel: '付款通道',
      txRefLabel: '交易凭证',
      returnStore: '返回商店',
      expiredTitle: '订单已过期',
      expiredDesc: '请回到商家页面重新发起结账。',
      tabFiat: '法币付款',
      tabUSDC: 'USDC 支付',
      fiatDue: '应付金额（原价）',
      recommended: '推荐付款方式（按地区自动优化）',
      officialDirect: '官方直连',
      scanPrompt: (name: string) =>
        `请使用 ${name} 扫描上方二维码完成付款，系统将自动入账。`,
      creatingFiat: '正在创建付款通道…',
      payWith: (name: string) => `前往 ${name} 付款`,
      otherMethods: (n: number) => `其他付款方式（共 ${n} 种）`,
      usdcUpsell: (pct: string) => `改用 USDC 支付立享 ${pct} 专属折扣`,
      usdcDiscountTitle: (pct: string) => `USDC 专属优惠（立省 ${pct}）`,
      usdcRegularTitle: 'USDC 应付金额',
      origPrice: '原价',
      copyAmount: '复制金额',
      copied: '已复制',
      copy: '复制',
      selectNetwork: '选择收款网络',
      depositAddr: (net: string) => `专属收款地址（${net}）`,
      listening: '自动监听入账中…',
      securityFooter: '零私钥 xPub 直收・AES-256-GCM 凭证保护',
    },
    ja: {
      loading: 'チェックアウトを読み込み中…',
      notFoundTitle: '注文を開けません',
      notFoundDesc: 'この注文は見つかりませんでした。',
      loadErr: '注文情報の読み込みに失敗しました',
      fiatErr: '法定通貨決済の作成に失敗しました',
      paidTitle: 'お支払いが完了しました',
      paidDesc: '入金が確認され、注文ステータスが自動同期されました。',
      orderIdLabel: '注文番号',
      methodLabel: '決済方法',
      txRefLabel: '取引参照番号',
      returnStore: 'ショップへ戻る',
      expiredTitle: '注文の有効期限切れ',
      expiredDesc: 'ショップに戻って再度チェックアウトを開始してください。',
      tabFiat: '法定通貨で支払う',
      tabUSDC: 'USDC で支払う',
      fiatDue: 'お支払い金額（定価）',
      recommended: 'お住まいの地域におすすめ',
      officialDirect: '公式直結',
      scanPrompt: (name: string) =>
        `${name} で上の QR コードをスキャンしてお支払いください。自動的に入金確認されます。`,
      creatingFiat: '決済セッションを作成中…',
      payWith: (name: string) => `${name} で支払う`,
      otherMethods: (n: number) => `その他のお支払い方法（${n} 件）`,
      usdcUpsell: (pct: string) => `USDC 払いに切り替えると今すぐ ${pct} OFF`,
      usdcDiscountTitle: (pct: string) => `USDC 限定割引（${pct} OFF）`,
      usdcRegularTitle: 'USDC お支払い金額',
      origPrice: '定価',
      copyAmount: '金額をコピー',
      copied: 'コピー済み',
      copy: 'コピー',
      selectNetwork: 'ネットワークを選択',
      depositAddr: (net: string) => `専用入金アドレス（${net}）`,
      listening: 'オンチェーン監視中…',
      securityFooter: 'ゼロ秘密鍵 xPub 直接受取・AES-256-GCM 保護',
    },
    ko: {
      loading: '결제 페이지를 불러오는 중…',
      notFoundTitle: '주문을 열 수 없습니다',
      notFoundDesc: '해당 주문을 찾을 수 없습니다.',
      loadErr: '주문 정보를 불러오지 못했습니다',
      fiatErr: '법정화폐 결제 생성에 실패했습니다',
      paidTitle: '결제가 완료되었습니다',
      paidDesc: '입금이 확인되어 주문 상태가 자동으로 동기화되었습니다.',
      orderIdLabel: '주문 번호',
      methodLabel: '결제 수단',
      txRefLabel: '거래 참조 번호',
      returnStore: '상점으로 돌아가기',
      expiredTitle: '주문이 만료되었습니다',
      expiredDesc: '상점 페이지로 돌아가 결제를 다시 시도해 주세요.',
      tabFiat: '법정화폐 결제',
      tabUSDC: 'USDC 결제',
      fiatDue: '결제 금액 (정가)',
      recommended: '지역 맞춤 추천 결제 수단',
      officialDirect: '공식 직연동',
      scanPrompt: (name: string) =>
        `${name} 앱으로 위 QR 코드를 스캔하여 결제를 완료하세요. 자동으로 입금이 확인됩니다.`,
      creatingFiat: '결제 세션 생성 중…',
      payWith: (name: string) => `${name}(으)로 결제하기`,
      otherMethods: (n: number) => `다른 결제 수단 (${n}개)`,
      usdcUpsell: (pct: string) => `USDC로 결제하고 즉시 ${pct} 할인 받기`,
      usdcDiscountTitle: (pct: string) => `USDC 전용 할인 (${pct} 절약)`,
      usdcRegularTitle: 'USDC 결제 금액',
      origPrice: '정가',
      copyAmount: '금액 복사',
      copied: '복사됨',
      copy: '복사',
      selectNetwork: '네트워크 선택',
      depositAddr: (net: string) => `전용 입금 주소 (${net})`,
      listening: '온체인 입금 감지 중…',
      securityFooter: '제로 개인키 xPub 직접 수취 • AES-256-GCM 보호',
    },
  });
}

export function providerShortLabelLocalized(id: string, locale: Locale): string {
  switch (id) {
    case 'wechat':
      return pickLocale(locale, {
        en: 'WeChat Pay',
        'zh-TW': '微信支付 WeChat Pay',
        'zh-CN': '微信支付 WeChat Pay',
        ja: 'WeChat Pay',
        ko: 'WeChat Pay',
      });
    case 'alipay':
      return pickLocale(locale, {
        en: 'Alipay',
        'zh-TW': '支付寶 Alipay',
        'zh-CN': '支付宝 Alipay',
        ja: 'Alipay',
        ko: 'Alipay',
      });
    case 'linepay':
      return 'LINE Pay';
    case 'ecpay':
      return pickLocale(locale, {
        en: 'ECPay (LINE Pay / Card)',
        'zh-TW': '綠界 ECPay (LINE Pay / 信用卡)',
        'zh-CN': '绿界 ECPay (LINE Pay / 信用卡)',
        ja: 'ECPay (LINE Pay / カード)',
        ko: 'ECPay (LINE Pay / 카드)',
      });
    case 'newebpay':
      return pickLocale(locale, {
        en: 'NewebPay (LINE Pay / Card)',
        'zh-TW': '藍新 NewebPay (LINE Pay / 信用卡)',
        'zh-CN': '蓝新 NewebPay (LINE Pay / 信用卡)',
        ja: 'NewebPay (LINE Pay / カード)',
        ko: 'NewebPay (LINE Pay / 카드)',
      });
    case 'stripe':
      return pickLocale(locale, {
        en: 'Card / Apple Pay (Stripe)',
        'zh-TW': '信用卡 / Apple Pay (Stripe)',
        'zh-CN': '信用卡 / Apple Pay (Stripe)',
        ja: 'カード / Apple Pay (Stripe)',
        ko: '카드 / Apple Pay (Stripe)',
      });
    case 'polar':
      return 'Polar.sh';
    case 'creem':
      return 'Creem';
    case 'paypal':
      return 'PayPal';
    default:
      return id.toUpperCase();
  }
}

// Locale-to-country preferred provider order (local channels first, then global channels).
const LOCALE_PROVIDER_PRIORITY: Record<Locale, string[]> = {
  'zh-TW': ['linepay', 'ecpay', 'newebpay', 'stripe', 'paypal', 'polar', 'creem'],
  'zh-CN': ['wechat', 'alipay', 'stripe', 'paypal', 'polar', 'creem'],
  ja: ['linepay', 'stripe', 'paypal', 'polar', 'creem'],
  ko: ['stripe', 'paypal', 'polar', 'creem'],
  en: ['stripe', 'paypal', 'polar', 'creem'],
};

/**
 * Returns true if the provider is native or commonly supported in the user's selected locale/country.
 */
export function isProviderRelevantForLocale(providerId: string, locale: Locale): boolean {
  const list = LOCALE_PROVIDER_PRIORITY[locale] ?? LOCALE_PROVIDER_PRIORITY.en;
  return list.includes(providerId.toLowerCase());
}

/**
 * Sorts a list of providers according to the selected locale/country priority.
 */
export function sortProvidersForLocale<T extends { id: string }>(
  providers: T[],
  locale: Locale
): T[] {
  const order = LOCALE_PROVIDER_PRIORITY[locale] ?? LOCALE_PROVIDER_PRIORITY.en;
  const rank = (id: string) => {
    const idx = order.indexOf(id.toLowerCase());
    return idx === -1 ? 999 : idx;
  };
  return [...providers].sort((a, b) => rank(a.id) - rank(b.id));
}

