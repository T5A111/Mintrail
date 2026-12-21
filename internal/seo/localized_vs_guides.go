package seo

import "strings"

type localizedOverlay struct {
	Title          string
	Description    string
	Badge          string
	Headline       string
	Subtitle       string
	ComparisonRows []ComparisonRow
	Sections       []Section
	FAQs           []FAQItem
}

func expandLocalizedVSAndGuides(base []Page) []Page {
	overlays := vsAndGuidesOverlays()
	var out []Page

	for _, p := range base {
		if p.Category != "vs" && p.Category != "guides" {
			out = append(out, p)
			continue
		}

		// Build full 5-language hreflang alternates for this /vs/* or /guides/* page
		var alts []AlternateLink
		for _, lang := range SupportedLangs {
			alts = append(alts, AlternateLink{
				Lang:     lang.Code,
				Hreflang: lang.Hreflang,
				Label:    lang.Label,
				Path:     lang.URLPrefix + p.Path,
			})
		}
		alts = append(alts, AlternateLink{
			Lang:     "x-default",
			Hreflang: "x-default",
			Label:    "Default",
			Path:     p.Path,
		})

		enPage := p
		enPage.Lang = "en"
		enPage.Hreflang = "en"
		enPage.Alternates = alts
		out = append(out, enPage)

		langMap := overlays[p.Path]
		for _, lang := range SupportedLangs {
			if lang.Code == "en" {
				continue
			}
			ov, ok := langMap[lang.Code]
			if !ok {
				continue
			}
			lp := enPage
			lp.Path = lang.URLPrefix + p.Path
			lp.Lang = lang.Code
			lp.Hreflang = lang.Hreflang
			lp.Title = ov.Title
			lp.Description = ov.Description
			lp.Badge = ov.Badge
			lp.Headline = ov.Headline
			lp.Subtitle = ov.Subtitle
			if len(ov.ComparisonRows) > 0 {
				lp.ComparisonRows = ov.ComparisonRows
			}
			if len(ov.Sections) > 0 {
				lp.Sections = ov.Sections
			}
			if len(ov.FAQs) > 0 {
				lp.FAQs = ov.FAQs
			}
			out = append(out, lp)
		}
	}
	return out
}

func isLocalizedSEOPrefix(path string) bool {
	for _, lang := range SupportedLangs {
		if lang.URLPrefix == "" {
			continue
		}
		for _, section := range []string{"/blog", "/vs", "/guides"} {
			p := lang.URLPrefix + section
			if path == p || strings.HasPrefix(path, p+"/") {
				return true
			}
		}
	}
	return false
}

func vsAndGuidesOverlays() map[string]map[string]localizedOverlay {
	return map[string]map[string]localizedOverlay{
		"/vs/btcpay-server": {
			"zh-TW": {
				Title:       "Mintrail vs BTCPay Server — 17MB 輕量 Go 穩定幣收款閘道完整對比",
				Description: "比較 Mintrail 與 BTCPay Server：17MB 單一 Go 執行檔 + 內建 SQLite 對比 .NET + PostgreSQL + 區塊鏈全節點，看哪一套更適合收 USDC / USDT。",
				Badge:       "競品對比 · 自架收款閘道",
				Headline:    "Mintrail vs BTCPay Server：哪一套自架收款閘道更適合你的技術棧？",
				Subtitle:    "兩者皆開源、非託管、0% 交易抽成，但在主機資源佔用與穩定幣結帳流程上截然不同。",
				ComparisonRows: []ComparisonRow{
					{Feature: "執行環境與記憶體", Mintrail: "單一 17MB Go 執行檔（約 30MB RAM）", Other: ".NET + PostgreSQL + NBXplorer + 節點（需 2GB+ RAM）"},
					{Feature: "核心收款幣種", Mintrail: "原生 USDC & USDT（Base / Arbitrum / Polygon / BSC / TRON / Solana）", Other: "以比特幣與閃電網路為主，其他幣需外掛"},
					{Feature: "私鑰託管模式", Mintrail: "伺服器零私鑰（唯讀 xPub 派生）", Other: "伺服器零私鑰（xPub / 觀察錢包）"},
					{Feature: "資料庫依賴", Mintrail: "內建純 Go SQLite（WAL 模式）", Other: "需額外架設 PostgreSQL"},
					{Feature: "部署時間", Mintrail: "1C1G 小主機 2 分鐘上線", Other: "15～60 分鐘＋同步區塊節點"},
					{Feature: "易支付 / NewAPI 相容", Mintrail: "原生內建（/epay/submit.php & mapi.php）", Other: "未內建"},
				},
				Sections: []Section{
					{
						Heading: "架構與資源佔用差異",
						Paragraphs: []string{
							"BTCPay Server 是自架比特幣與閃電網路收款的業界標竿，但整套 Docker 服務包含 PostgreSQL、NBXplorer 與節點同步，通常需要 2GB～4GB 記憶體。",
							"Mintrail 專為需要美元穩定幣（USDC / USDT）收款的獨立開發者與 SaaS 打造，整套服務編譯為單一 17MB Go 執行檔與內嵌 SQLite，在最便宜的 1C1G VPS 即可流暢運行。",
						},
					},
					{
						Heading: "該如何選擇？",
						Paragraphs: []string{
							"如果你的業務核心是比特幣與閃電網路實體收款，BTCPay Server 非常合適；如果你需要免波動美元穩定幣、秒級 L2 到帳、相容易支付（NewAPI / OneAPI）且不想維護外部資料庫，Mintrail 會輕量許多。",
						},
						CodeTitle: "2 分鐘 Docker 一鍵部署 Mintrail",
						Code:      "git clone https://github.com/T5A111/Mintrail.git && cd Mintrail && docker compose up -d",
					},
				},
				FAQs: []FAQItem{
					{Question: "Mintrail 會在伺服器存放私鑰嗎？", Answer: "不會。與 BTCPay Server 一樣，Mintrail 只保存唯讀擴展公鑰（xPub），伺服器遭入侵也無法動用資金。"},
					{Question: "可以跟現有網站跑在同一台小主機嗎？", Answer: "可以。單一執行檔記憶體佔用極低，可透過 Caddy 或 Nginx 反向代理共機部署。"},
				},
			},
			"zh-CN": {
				Title:       "Mintrail vs BTCPay Server — 17MB 轻量 Go 稳定币收款网关完整对比",
				Description: "对比 Mintrail 与 BTCPay Server：17MB 单一 Go 文件 + 内置 SQLite 对比 .NET + PostgreSQL + 全节点，看哪套更适合收 USDC / USDT。",
				Badge:       "竞品对比 · 自托管网关",
				Headline:    "Mintrail vs BTCPay Server：哪一套自托管收款网关更适合你的技术栈？",
				Subtitle:    "两者均开源、非托管、0% 交易抽成，但在服务器资源占用与稳定币结账体验上差异明显。",
				ComparisonRows: []ComparisonRow{
					{Feature: "运行环境与内存", Mintrail: "单一 17MB Go 文件（约 30MB 内存）", Other: ".NET + PostgreSQL + NBXplorer + 节点（需 2GB+ 内存）"},
					{Feature: "核心收款币种", Mintrail: "原生 USDC & USDT（Base / Arbitrum / Polygon / BSC / TRON / Solana）", Other: "以比特币和闪电网络为主"},
					{Feature: "私钥托管模式", Mintrail: "服务器零私钥（只读 xPub 派生）", Other: "服务器零私钥（xPub / 观察钱包）"},
					{Feature: "数据库依赖", Mintrail: "内置纯 Go SQLite（WAL 模式）", Other: "需额外安装 PostgreSQL"},
					{Feature: "部署耗时", Mintrail: "1C1G 小鸡 2 分钟上线", Other: "15～60 分钟 + 同步节点"},
					{Feature: "易支付 / NewAPI 兼容", Mintrail: "原生内置（/epay/submit.php & mapi.php）", Other: "未内置"},
				},
				Sections: []Section{
					{
						Heading: "架构与资源占用对比",
						Paragraphs: []string{
							"BTCPay Server 是自建比特币收款的行业标杆，但完整部署需要 PostgreSQL、NBXplorer 和节点存储，通常需要 2GB～4GB 内存。",
							"Mintrail 专为需要 USDC / USDT 稳定币收款的独立开发者与 SaaS 团队设计，整套服务打包成单一 17MB Go 可执行文件，1C1G 低配小鸡即可轻松运行。",
						},
						CodeTitle: "2 分钟 Docker 一键部署 Mintrail",
						Code:      "git clone https://github.com/T5A111/Mintrail.git && cd Mintrail && docker compose up -d",
					},
				},
			},
			"ja": {
				Title:       "Mintrail vs BTCPay Server — 17MB 軽量 Go ステーブルコイン決済比較",
				Description: "Mintrail（17MB 単一 Go バイナリ + SQLite）と BTCPay Server（.NET + PostgreSQL + ノード）の構成・メモリ・USDC/USDT 対応を比較。",
				Badge:       "比較 · セルフホスト決済",
				Headline:    "Mintrail vs BTCPay Server：どちらのセルフホスト決済ゲートウェイを選ぶべきか？",
				Subtitle:    "どちらも非カストディアル・手数料 0% ですが、必要リソースとステーブルコイン体験が大きく異なります。",
				ComparisonRows: []ComparisonRow{
					{Feature: "実行環境・メモリ", Mintrail: "17MB 単一 Go バイナリ（約 30MB RAM）", Other: ".NET + PostgreSQL + ノード（2GB+ RAM）"},
					{Feature: "対応通貨", Mintrail: "USDC / USDT ネイティブ（Base・Arbitrum・Polygon・BSC・TRON・Solana）", Other: "Bitcoin / Lightning 中心"},
					{Feature: "秘密鍵管理", Mintrail: "秘密鍵ゼロ（読み取り専用 xPub）", Other: "秘密鍵ゼロ（xPub）"},
					{Feature: "データベース", Mintrail: "組み込み SQLite（WAL）", Other: "外部 PostgreSQL 必須"},
				},
				Sections: []Section{
					{
						Heading: "軽量さと L2 ステーブルコイン特化",
						Paragraphs: []string{
							"Bitcoin/Lightning 決済なら BTCPay Server が最適ですが、価格変動のない USDC/USDT を安価な 1C1G VPS で即導入したい場合は Mintrail が圧倒的に軽量です。",
						},
					},
				},
			},
			"ko": {
				Title:       "Mintrail vs BTCPay Server — 17MB 초경량 Go 스테이블코인 결제 비교",
				Description: "17MB 단일 Go 바이너리 + 내장 SQLite 기반 Mintrail과 .NET + PostgreSQL 기반 BTCPay Server의 리소스·USDC/USDT 결제 경험 비교.",
				Badge:       "비교 · 셀프호스팅 게이트웨이",
				Headline:    "Mintrail vs BTCPay Server: 어떤 셀프호스팅 결제 게이트웨이가 적합할까요?",
				Subtitle:    "둘 다 비수탁형·수수료 0%이지만 서버 리소스 요구 사항과 스테이블코인 지원 방식이 다릅니다.",
				ComparisonRows: []ComparisonRow{
					{Feature: "실행 환경 및 메모리", Mintrail: "단일 17MB Go 바이너리 (~30MB RAM)", Other: ".NET + PostgreSQL + 노드 (2GB+ RAM)"},
					{Feature: "핵심 지원 자산", Mintrail: "USDC / USDT 네이티브 (Base·Arbitrum·Polygon·BSC·TRON·Solana)", Other: "비트코인·라이트닝 중심"},
					{Feature: "프라이빗 키 보관", Mintrail: "서버 제로-프라이빗키 (읽기 전용 xPub)", Other: "서버 제로-프라이빗키 (xPub)"},
					{Feature: "데이터베이스", Mintrail: "내장 순수 Go SQLite (WAL)", Other: "외부 PostgreSQL 필수"},
				},
				Sections: []Section{
					{
						Heading: "언제 Mintrail을 선택할까요?",
						Paragraphs: []string{
							"1C1G 저사양 VPS에서 외부 DB 없이 2분 만에 USDC/USDT 결제를 띄우고 싶다면 Mintrail이 훨씬 가볍고 빠릅니다.",
						},
					},
				},
			},
		},
		"/vs/nowpayments": {
			"zh-TW": {
				Title:       "Mintrail vs NOWPayments — 0% 抽成自架 vs 託管式加密金流 API",
				Description: "比較 Mintrail 與 NOWPayments：0% 手續費免審核自架、資金直達個人錢包 vs 0.5%～1% 託管抽成與帳號風控。",
				Badge:       "競品對比 · 非託管 vs 託管 SaaS",
				Headline:    "Mintrail vs NOWPayments：別再為穩定幣營收永遠付 0.5%～1% 抽成",
				Subtitle:    "為什麼自架 xPub 無私鑰收款閘道在手續費、隱私與資金主權上全面勝出。",
				ComparisonRows: []ComparisonRow{
					{Feature: "交易手續費", Mintrail: "永久 0%", Other: "0.5% – 1.0% + 兌換價差"},
					{Feature: "KYB / 帳號審核", Mintrail: "免申請、免審核", Other: "需註冊帳號與合規審查"},
					{Feature: "資金託管方式", Mintrail: "買家點對點直達你自己的錢包", Other: "經第三方中轉託管轉發"},
					{Feature: "伺服器私鑰", Mintrail: "零私鑰（唯讀 xPub）", Other: "依賴外部 API 供應商"},
				},
				Sections: []Section{
					{
						Heading: "拿回 100% 營收與資金主權",
						Paragraphs: []string{
							"如果你的客戶 95% 都是用 USDC 或 USDT 付款，把錢交給託管式 API 平台並永久支付 0.5%～1% 抽成非常不划算。透過 Mintrail，每筆訂單由唯讀 xPub 派生獨立地址，款項直接進入你的錢包，零中介風險。",
						},
					},
				},
			},
			"zh-CN": {
				Title:       "Mintrail vs NOWPayments — 0% 抽成自建 vs 托管式加密支付 API",
				Description: "对比 Mintrail 与 NOWPayments：0% 手续费免审核自建、资金直达个人钱包 vs 0.5%～1% 托管抽成与账号风控。",
				Badge:       "竞品对比 · 非托管 vs 托管 SaaS",
				Headline:    "Mintrail vs NOWPayments：别再为稳定币营收永久支付 0.5%～1% 抽成",
				Subtitle:    "为什么自建 xPub 零私钥网关在费率、隐私与资金主权上更具优势。",
				ComparisonRows: []ComparisonRow{
					{Feature: "交易手续费", Mintrail: "永久 0%", Other: "0.5% – 1.0% + 兑换点差"},
					{Feature: "KYB / 账号审核", Mintrail: "免申请、免审核", Other: "需注册账号与合规审查"},
					{Feature: "资金流向", Mintrail: "买家点对点直达你自己的钱包", Other: "经第三方中转转发"},
				},
				Sections: []Section{
					{
						Heading: "消除中间商抽成与对手方风险",
						Paragraphs: []string{
							"如果大部分买家使用 USDC 或 USDT 结算，自建 Mintrail 让你保留 100% 营收，并享有原生 SSE 结账页、HMAC-SHA256 Webhook 与 /llms.txt AI 一键对接。",
						},
					},
				},
			},
			"ja": {
				Title:       "Mintrail vs NOWPayments — 手数料 0% セルフホスト vs カストディアル決済 API",
				Description: "手数料 0%・KYC 不要でウォレットへ直接着金する Mintrail と、0.5%〜1% 手数料のかかる NOWPayments を比較。",
				Badge:       "比較 · 非カストディアル vs SaaS",
				Headline:    "Mintrail vs NOWPayments：ステーブルコイン売上に 0.5%〜1% を払い続ける必要はありません",
				Subtitle:    "読み取り専用 xPub を使ったセルフホスト型ゲートウェイで手数料と仲介リスクをゼロに。",
				ComparisonRows: []ComparisonRow{
					{Feature: "手数料", Mintrail: "永久 0%", Other: "0.5% – 1.0%"},
					{Feature: "審査・KYC", Mintrail: "不要", Other: "アカウント登録・審査あり"},
					{Feature: "資金の着金先", Mintrail: "自分のウォレットへ直接着金", Other: "第三者経由で転送"},
				},
				Sections: []Section{
					{
						Heading: "100% の売上とデータ所有権を手元に",
						Paragraphs: []string{
							"USDC / USDT 決済が中心の SaaS や開発ツールなら、Mintrail をセルフホストすることで毎回の決済手数料とプラットフォーム依存を完全に排除できます。",
						},
					},
				},
			},
			"ko": {
				Title:       "Mintrail vs NOWPayments — 수수료 0% 셀프호스팅 vs 수탁형 크립토 API",
				Description: "수수료 0%·KYC 없이 지갑으로 직접 정산되는 Mintrail과 0.5%~1% 수수료를 받는 NOWPayments 비교.",
				Badge:       "비교 · 비수탁 vs SaaS",
				Headline:    "Mintrail vs NOWPayments: 스테이블코인 매출에 0.5%~1% 수수료를 계속 낼 필요가 없습니다",
				Subtitle:    "읽기 전용 xPub 기반 셀프호스팅 게이트웨이로 수수료와 중개 리스크를 없애세요.",
				ComparisonRows: []ComparisonRow{
					{Feature: "거래 수수료", Mintrail: "영구 0%", Other: "0.5% – 1.0%"},
					{Feature: "KYB / 계정 심사", Mintrail: "없음 (무허가 셀프호스팅)", Other: "계정 등록 및 심사 필요"},
					{Feature: "자금 보관", Mintrail: "내 지갑으로 직접 P2P 정산", Other: "제3자 중개 경유"},
				},
				Sections: []Section{
					{
						Heading: "중개 리스크와 수수료 완전 제거",
						Paragraphs: []string{
							"USDC/USDT 결제가 주력이라면 Mintrail을 직접 호스팅해 100% 매출을 지키고 SQLite에 모든 주문 데이터를 직접 소유할 수 있습니다.",
						},
					},
				},
			},
		},
		"/vs/stripe": {
			"zh-TW": {
				Title:       "Mintrail vs Stripe — 免海外公司與 2.9% 抽成的全球 USDC / USDT 收款方案",
				Description: "比較 Mintrail 與 Stripe：0% 手續費、零拒付、免美國 LLC 也能收全球款項的自架穩定幣結帳方案。",
				Badge:       "競品對比 · 全球獨立開發者",
				Headline:    "Mintrail vs Stripe：免 2.9% 抽成與拒付風險的全球無國界收款",
				Subtitle:    "在 Stripe 未開放地區，獨立開發者如何用 17MB 自架閘道直接收全球 USDC / USDT。",
				ComparisonRows: []ComparisonRow{
					{Feature: "平台抽成", Mintrail: "0%（買家僅付約 $0.01 L2 Gas）", Other: "2.9% + $0.30（跨境卡更高）"},
					{Feature: "地區與公司門檻", Mintrail: "全球皆可用，免海外公司", Other: "受限於開放國家或需設美國 LLC"},
					{Feature: "拒付風險（Chargeback）", Mintrail: "零拒付（鏈上最終結算）", Other: "高額爭議手續費與退款損失"},
					{Feature: "撥款速度", Mintrail: "1.8～5 秒直達錢包", Other: "2～7 個工作日結算期"},
				},
				Sections: []Section{
					{
						Heading: "為全球獨立開發者而生",
						Paragraphs: []string{
							"Mintrail 提供近似 Stripe 的託管結帳頁（/checkout/{id}）、收款連結（/p/{slug}）、PDF 商業收據與簽名 Webhook，同時免去海外公司與高額抽成。",
						},
					},
				},
			},
			"zh-CN": {
				Title:       "Mintrail vs Stripe — 免海外公司与 2.9% 抽成的全球 USDC / USDT 收款方案",
				Description: "对比 Mintrail 与 Stripe：0% 手续费、零拒付、免美国 LLC 也能收全球款项的自托管稳定币结账方案。",
				Badge:       "竞品对比 · 全球独立开发者",
				Headline:    "Mintrail vs Stripe：免 2.9% 抽成与拒付风险的全球无国界收款",
				Subtitle:    "在 Stripe 未直接支持的地区，独立开发者如何用 17MB 自建网关直接收全球 USDC / USDT。",
				ComparisonRows: []ComparisonRow{
					{Feature: "平台抽成", Mintrail: "0%（买家仅付约 $0.01 L2 Gas）", Other: "2.9% + $0.30（跨境卡更高）"},
					{Feature: "地区与主体门槛", Mintrail: "全球可用，免海外公司", Other: "受限于支持国家或需注册美国 LLC"},
					{Feature: "拒付风险", Mintrail: "零拒付（链上最终结算）", Other: "争议费与拒付损失"},
					{Feature: "到账速度", Mintrail: "1.8～5 秒直达钱包", Other: "2～7 个工作日结算期"},
				},
				Sections: []Section{
					{
						Heading: "为出海独立开发者打造",
						Paragraphs: []string{
							"Mintrail 提供媲美 Stripe 的结账页、收款链接、PDF 收据与 HMAC-SHA256 Webhook，同时彻底免除海外主体审核与提现账期。",
						},
					},
				},
			},
			"ja": {
				Title:       "Mintrail vs Stripe — 手数料 0%・チャージバックゼロのグローバル USDC 決済",
				Description: "Mintrail と Stripe を比較：2.9% 手数料やチャージバック・地域制限なしでグローバル決済を受け付けるセルフホスト型ゲートウェイ。",
				Badge:       "比較 · グローバル SaaS",
				Headline:    "Mintrail vs Stripe：2.9% 手数料とチャージバックのないボーダーレス決済",
				Subtitle:    "17MB のセルフホストゲートウェイで世界中のユーザーから USDC / USDT を数秒で受け取れます。",
				ComparisonRows: []ComparisonRow{
					{Feature: "手数料", Mintrail: "0%（L2 ガス代のみ）", Other: "2.9% + $0.30〜"},
					{Feature: "チャージバック", Mintrail: "ゼロ（オンチェーン確定）", Other: "チャージバック損失・手数料あり"},
					{Feature: "着金速度", Mintrail: "1.8〜5 秒で即時着金", Other: "数営業日の入金サイクル"},
				},
				Sections: []Section{
					{
						Heading: "個人開発者に最適なチェックアウト体験",
						Paragraphs: []string{
							"決済リンク（/p/{slug}）、PDF 領収書、署名付き Webhook を備え、法人設立や審査なしで即座にグローバル販売を開始できます。",
						},
					},
				},
			},
			"ko": {
				Title:       "Mintrail vs Stripe — 해외 법인·2.9% 수수료 없는 글로벌 USDC / USDT 결제",
				Description: "Mintrail과 Stripe 비교: 수수료 0%, 차지백 제로, 해외 법인 없이 전 세계 고객에게 결제받는 셀프호스팅 스테이블코인 게이트웨이.",
				Badge:       "비교 · 글로벌 인디 SaaS",
				Headline:    "Mintrail vs Stripe: 2.9% 수수료와 차지백 없는 글로벌 결제",
				Subtitle:    "Stripe 미지원 국가에서도 17MB 셀프호스팅 게이트웨이로 몇 초 만에 USDC / USDT 정산을 받으세요.",
				ComparisonRows: []ComparisonRow{
					{Feature: "플랫폼 수수료", Mintrail: "0% (L2 가스비 약 $0.01)", Other: "2.9% + $0.30 이상"},
					{Feature: "국가·법인 제한", Mintrail: "전 세계 제한 없음", Other: "지원 국가 제한 / 미국 LLC 필요"},
					{Feature: "차지백 위험", Mintrail: "제로 (온체인 최종 정산)", Other: "분쟁 수수료 및 환불 손실"},
				},
				Sections: []Section{
					{
						Heading: "글로벌 인디 개발자를 위한 대안",
						Paragraphs: []string{
							"Stripe와 유사한 결제 링크, 호스팅 체크아웃, PDF 영수증, 서명된 웹훅을 수수료 0%로 직접 운영할 수 있습니다.",
						},
					},
				},
			},
		},
		"/vs/epay": {
			"zh-TW": {
				Title:       "Mintrail vs 傳統易支付 / EPUSDT — 無私鑰、支援多分店的 Go 單執行檔替代方案",
				Description: "比較 Mintrail 與傳統彩虹易支付／EPUSDT：原生相容 /epay/submit.php 與 mapi.php，支援 NewAPI、OneAPI、獨角數卡，並升級為零私鑰 xPub 與 6 條鏈。",
				Badge:       "競品對比 · 易支付無縫相容",
				Headline:    "Mintrail vs 傳統易支付 / EPUSDT：無縫相容、零私鑰且支援多店舖獨立品牌",
				Subtitle:    "完全保留你現有的 NewAPI、OneAPI 或獨角數卡外掛，3 分鐘升級為 17MB Go 單執行檔與 6 條鏈收款。",
				ComparisonRows: []ComparisonRow{
					{Feature: "易支付協議相容", Mintrail: "原生內建 /epay/{store}/submit.php 與 mapi.php", Other: "原生易支付"},
					{Feature: "支援網路", Mintrail: "Base / Arbitrum / Polygon / BSC / TRON / Solana", Other: "多數僅支援 TRON TRC-20"},
					{Feature: "地址分配安全", Mintrail: "xPub 每單獨立地址（零金額碰撞）", Other: "靜態地址 + 隨機小數點偏移"},
					{Feature: "系統依賴", Mintrail: "單一 17MB 執行檔（內建 SQLite）", Other: "PHP/Go + MySQL + Redis"},
					{Feature: "交易抽成", Mintrail: "自架永久 0%", Other: "第三方易支付常抽 1%～5%"},
				},
				Sections: []Section{
					{
						Heading: "3 分鐘從傳統易支付無痛遷移",
						Paragraphs: []string{
							"只要在 Mintrail 後台「店舖管理」建立你的網站（例如 routex），複製專屬接口網址與獨立商戶密鑰貼進 NewAPI / OneAPI 即可上線，結帳頁還會自動顯示你自己的 Logo 與主題色。",
						},
					},
				},
			},
			"zh-CN": {
				Title:       "Mintrail vs 传统易支付 / EPUSDT — 零私钥、支持多分店的 Go 单文件替代方案",
				Description: "对比 Mintrail 与传统彩虹易支付 / EPUSDT：原生兼容 /epay/submit.php 与 mapi.php，支持 NewAPI、OneAPI、独角数卡，升级为零私钥 xPub 与 6 条链。",
				Badge:       "竞品对比 · 易支付无缝兼容",
				Headline:    "Mintrail vs 传统易支付 / EPUSDT：无缝兼容、零私钥且支持多店铺独立品牌",
				Subtitle:    "保留现有 NewAPI、OneAPI 或独角数卡插件，3 分钟升级为 17MB Go 单文件与 6 条链收款。",
				ComparisonRows: []ComparisonRow{
					{Feature: "易支付协议兼容", Mintrail: "原生内置 /epay/{store}/submit.php 与 mapi.php", Other: "原生易支付"},
					{Feature: "支持网络", Mintrail: "Base / Arbitrum / Polygon / BSC / TRON / Solana", Other: "多数仅支持 TRON TRC-20"},
					{Feature: "地址分配安全", Mintrail: "xPub 每单独立地址（无金额碰撞）", Other: "静态地址 + 随机小数偏移"},
					{Feature: "系统依赖", Mintrail: "单一 17MB 文件（内置 SQLite）", Other: "PHP/Go + MySQL + Redis"},
				},
				Sections: []Section{
					{
						Heading: "3 分钟从传统易支付无痛迁移",
						Paragraphs: []string{
							"在 Mintrail 后台「店铺管理」创建分店，复制专属接口地址与独立密钥填入 NewAPI / OneAPI 即可生效，结账页自动展示你自己的 Logo 与主题色。",
						},
					},
				},
			},
			"ja": {
				Title:       "Mintrail vs 従来の EPay / EPUSDT — 秘密鍵ゼロ・マルチストア対応の Go 単一バイナリ",
				Description: "NewAPI・OneAPI 向けの EPay 互換プロトコルをそのまま活かしつつ、xPub 秘密鍵ゼロ設計と 6 チェーン対応へアップグレード。",
				Badge:       "比較 · EPay 互換",
				Headline:    "Mintrail vs 従来の EPay / EPUSDT：ドロップイン互換かつ秘密鍵ゼロ",
				Subtitle:    "既存の EPay プラグインを変えずに 17MB Go 単一バイナリとマルチチェーン決済へ移行できます。",
				ComparisonRows: []ComparisonRow{
					{Feature: "EPay 互換性", Mintrail: "/epay/{store}/submit.php & mapi.php 標準搭載", Other: "EPay 標準"},
					{Feature: "対応チェーン", Mintrail: "Base / Arbitrum / Polygon / BSC / TRON / Solana", Other: "主に TRON のみ"},
					{Feature: "外部依存", Mintrail: "なし（17MB 単一バイナリ + SQLite）", Other: "MySQL + Redis 必須"},
				},
				Sections: []Section{
					{
						Heading: "3 分で移行完了",
						Paragraphs: []string{
							"Mintrail 管理画面でストアを作成するだけで専用エンドポイントと個別キーが発行され、NewAPI / OneAPI に貼り付けるだけですぐに稼働します。",
						},
					},
				},
			},
			"ko": {
				Title:       "Mintrail vs 기존 EPay / EPUSDT — 제로-프라이빗키·멀티스토어 Go 단일 바이너리 대안",
				Description: "NewAPI·OneAPI의 기존 EPay 플러그인을 그대로 유지하면서 xPub 보안과 6개 체인 지원으로 업그레이드하는 방법.",
				Badge:       "비교 · EPay 완벽 호환",
				Headline:    "Mintrail vs 기존 EPay / EPUSDT: 그대로 호환되는 제로-프라이빗키 대안",
				Subtitle:    "기존 플러그인 수정 없이 17MB Go 단일 바이너리와 6개 체인 자동 정산으로 전환하세요.",
				ComparisonRows: []ComparisonRow{
					{Feature: "EPay 프로토콜 호환", Mintrail: "/epay/{store}/submit.php & mapi.php 기본 내장", Other: "EPay 표준"},
					{Feature: "지원 네트워크", Mintrail: "Base / Arbitrum / Polygon / BSC / TRON / Solana", Other: "주로 TRON 단독"},
					{Feature: "외부 의존성", Mintrail: "없음 (17MB 단일 바이너리 + SQLite)", Other: "MySQL + Redis 필요"},
				},
				Sections: []Section{
					{
						Heading: "3분 만에 무중단 전환",
						Paragraphs: []string{
							"Mintrail 스토어 관리에서 전용 EPay URL과 독립 키를 복사해 NewAPI/OneAPI에 붙여넣으면 바로 결제 페이지에 브랜드 로고와 색상이 적용됩니다.",
						},
					},
				},
			},
		},
		"/guides/self-hosted-usdc-payment-gateway": {
			"zh-TW": {
				Title:       "2 分鐘自架 USDC / USDT 穩定幣收款閘道完整教學 | Mintrail",
				Description: "手把手教你用 Docker Compose + Caddy 自動 HTTPS 在 1C1G VPS 部署 Mintrail，完成 xPub 錢包設定與多鏈收款。",
				Badge:       "開發指南 · 自架部署",
				Headline:    "如何 2 分鐘部署一套自架 USDC / USDT 穩定幣收款閘道",
				Subtitle:    "免 MySQL、免 Redis，一條 Docker 指令在任意 Linux VPS 自動配好 HTTPS 憑證。",
				Sections: []Section{
					{
						Heading:    "1. 下載並透過 Docker Compose 啟動",
						Paragraphs: []string{"Mintrail 內建 Caddy 自動簽發 Let's Encrypt HTTPS 憑證，並打包 17MB Go 後端與 SQLite WAL 資料庫。"},
						CodeTitle:  "一鍵部署（含自動 HTTPS）",
						Code:       "git clone https://github.com/T5A111/Mintrail.git\ncd Mintrail\necho \"MINTRAIL_DOMAIN=pay.yourdomain.com\" > .env\ndocker compose up -d",
					},
					{
						Heading:    "2. 完成 60 秒初始化精靈",
						Paragraphs: []string{"打開 https://pay.yourdomain.com/setup 設定管理員密碼並貼上唯讀 xPub 公鑰，系統立刻開始監聽 Base、Arbitrum、Polygon 與 BSC。"},
					},
					{
						Heading:    "3. 使用 SHA-256 校驗一鍵安全升級",
						Paragraphs: []string{"單執行檔部署內建自我更新指令，會自動驗證 checksums-sha256.txt 後再替換執行檔。"},
						CodeTitle:  "查看版本與一鍵升級",
						Code:       "./mintrail version\n./mintrail upgrade",
					},
				},
			},
			"zh-CN": {
				Title:       "2 分钟自建 USDC / USDT 稳定币收款网关完整教程 | Mintrail",
				Description: "手把手教你用 Docker Compose + Caddy 自动 HTTPS 在 1C1G 小鸡部署 Mintrail，完成 xPub 钱包配置与多链收款。",
				Badge:       "开发指南 · 自建部署",
				Headline:    "如何 2 分钟部署一套自托管 USDC / USDT 稳定币收款网关",
				Subtitle:    "免 MySQL、免 Redis，一条 Docker 命令在任意 Linux VPS 自动配好 HTTPS 证书。",
				Sections: []Section{
					{
						Heading:    "1. 克隆并通过 Docker Compose 启动",
						Paragraphs: []string{"Mintrail 内置 Caddy 自动申请 Let's Encrypt HTTPS 证书，搭配 17MB Go 后端与 SQLite WAL 数据库。"},
						CodeTitle:  "一键部署（含自动 HTTPS）",
						Code:       "git clone https://github.com/T5A111/Mintrail.git\ncd Mintrail\necho \"MINTRAIL_DOMAIN=pay.yourdomain.com\" > .env\ndocker compose up -d",
					},
					{
						Heading:    "2. 完成 60 秒初始化向导",
						Paragraphs: []string{"访问 https://pay.yourdomain.com/setup 设置管理员密码并填入只读 xPub 公钥，即可开始监听多链入账。"},
					},
				},
			},
			"ja": {
				Title:       "2 分でセルフホスト USDC / USDT 決済ゲートウェイを構築する手順 | Mintrail",
				Description: "Docker Compose と Caddy 自動 HTTPS を使って 1C1G VPS に Mintrail をデプロイする手順ガイド。",
				Badge:       "ガイド · セルフホスト",
				Headline:    "2 分でセルフホスト USDC / USDT 決済ゲートウェイをデプロイする方法",
				Subtitle:    "MySQL も Redis も不要。Docker コマンド 1 つで自動 HTTPS 付き決済サーバーが起動します。",
				Sections: []Section{
					{
						Heading:    "1. Docker Compose で起動",
						Paragraphs: []string{"Mintrail は Caddy による自動 TLS と 17MB Go バイナリ・組み込み SQLite を同梱しています。"},
						CodeTitle:  "自動 HTTPS デプロイ",
						Code:       "git clone https://github.com/T5A111/Mintrail.git\ncd Mintrail\necho \"MINTRAIL_DOMAIN=pay.yourdomain.com\" > .env\ndocker compose up -d",
					},
				},
			},
			"ko": {
				Title:       "2분 만에 셀프호스팅 USDC / USDT 결제 게이트웨이 배포하기 | Mintrail",
				Description: "Docker Compose와 Caddy 자동 HTTPS로 1C1G VPS에 Mintrail을 2분 만에 구축하는 단계별 가이드.",
				Badge:       "가이드 · 셀프호스팅",
				Headline:    "2분 만에 셀프호스팅 USDC / USDT 결제 게이트웨이 배포하는 방법",
				Subtitle:    "MySQL·Redis 없이 Docker 명령 한 줄로 자동 HTTPS 결제 서버를 띄울 수 있습니다.",
				Sections: []Section{
					{
						Heading:    "1. Docker Compose로 바로 시작하기",
						Paragraphs: []string{"Mintrail은 Caddy 자동 TLS와 17MB Go 백엔드, 내장 SQLite WAL을 한 번에 실행합니다."},
						CodeTitle:  "자동 HTTPS 배포",
						Code:       "git clone https://github.com/T5A111/Mintrail.git\ncd Mintrail\necho \"MINTRAIL_DOMAIN=pay.yourdomain.com\" > .env\ndocker compose up -d",
					},
				},
			},
		},
		"/guides/zero-private-key-xpub-payments": {
			"zh-TW": {
				Title:       "零私鑰加密收款原理：BIP-32 xPub 地址派生如何保護你的伺服器",
				Description: "深入解析 Mintrail 如何用 BIP-32 擴展公鑰（xPub）與 SQLite 原子交易為每筆訂單分配獨立地址，伺服器完全不存私鑰。",
				Badge:       "開發指南 · 安全架構",
				Headline:    "零私鑰加密收款：BIP-32 xPub 地址派生如何徹底保護你的資金",
				Subtitle:    "為什麼收款伺服器絕不該存放熱錢包私鑰，以及確定性地址派生如何從根本消除風險。",
				Sections: []Section{
					{
						Heading: "xPub 地址派生運作原理",
						Paragraphs: []string{
							"在 BIP-32 / BIP-44 分層確定性錢包中，擴展公鑰（xPub）可以沿著 m/44'/60'/0'/0/{index} 無限推導子收款地址，但在數學上完全無法反推出任何私鑰。",
							"每建立一筆新訂單，Mintrail 在 SQLite IMMEDIATE 交易中原子遞增索引並綁定專屬地址，確保零碰撞、零私鑰外洩。",
						},
						Bullets: []string{
							"磁碟與記憶體零私鑰：就算伺服器被取得 root 權限也轉不走任何一毛錢。",
							"一單一獨立地址：徹底杜絕同金額訂單混淆。",
							"math/big.Int 原子單位比對：絕不使用 float64，避免浮點誤差。",
						},
					},
				},
			},
			"zh-CN": {
				Title:       "零私钥加密收款原理：BIP-32 xPub 地址派生如何保护你的服务器",
				Description: "深入解析 Mintrail 如何用 BIP-32 扩展公钥（xPub）与 SQLite 原子事务为每笔订单分配独立地址，服务器完全不存私钥。",
				Badge:       "开发指南 · 安全架构",
				Headline:    "零私钥加密收款：BIP-32 xPub 地址派生如何彻底保护你的资金",
				Subtitle:    "为什么收款服务器绝不该存放热钱包私钥，以及确定性地址派生如何从根本消除风险。",
				Sections: []Section{
					{
						Heading: "xPub 地址派生运作原理",
						Paragraphs: []string{
							"在 BIP-32 / BIP-44 钱包标准中，扩展公钥（xPub）可沿 m/44'/60'/0'/0/{index} 无限派生子收款地址，却在数学上无法反推任何私钥。",
							"Mintrail 在 SQLite 事务内原子递增索引并绑定专属地址，确保高并发下零地址冲突、服务器零私钥暴露。",
						},
					},
				},
			},
			"ja": {
				Title:       "秘密鍵ゼロ決済の仕組み：BIP-32 xPub アドレス派生でサーバーを守る",
				Description: "Mintrail が BIP-32 拡張公開鍵（xPub）と SQLite 原子トランザクションで注文ごとに専用アドレスを発行する安全設計を解説。",
				Badge:       "ガイド · セキュリティ設計",
				Headline:    "秘密鍵ゼロ暗号資産決済：BIP-32 xPub 派生の仕組み",
				Subtitle:    "ホットウォレットの秘密鍵をサーバーに置かずに正確なオンチェーン照合を実現する方法。",
				Sections: []Section{
					{
						Heading: "xPub 派生の仕組み",
						Paragraphs: []string{
							"xPub から m/44'/60'/0'/0/{index} の受取アドレスは無限に生成できますが、秘密鍵は一切導出できません。万一サーバーが侵害されても資金は安全です。",
						},
					},
				},
			},
			"ko": {
				Title:       "제로-프라이빗키 결제 원리: BIP-32 xPub 주소 파생으로 서버 보호하기",
				Description: "Mintrail이 BIP-32 확장 공개키(xPub)와 SQLite 원자 트랜잭션으로 주문당 고유 입금 주소를 할당하는 보안 아키텍처 해설.",
				Badge:       "가이드 · 보안 아키텍처",
				Headline:    "제로-프라이빗키 암호화폐 결제: BIP-32 xPub 파생 아키텍처",
				Subtitle:    "서버에 핫월렛 프라이빗 키를 저장하지 않고도 정확한 주문 매칭을 구현하는 원리.",
				Sections: []Section{
					{
						Heading: "xPub 파생 동작 방식",
						Paragraphs: []string{
							"확장 공개키(xPub)는 m/44'/60'/0'/0/{index} 경로로 입금 주소를 무한 생성할 수 있지만 프라이빗 키는 수학적으로 역산할 수 없어 서버가 침해되어도 자금이 안전합니다.",
						},
					},
				},
			},
		},
		"/guides/newapi-oneapi-usdt-payment": {
			"zh-TW": {
				Title:       "NewAPI / OneAPI / 獨角數卡 3 分鐘串接 USDC / USDT 教學（易支付模式）",
				Description: "使用 Mintrail 內建的 /epay/{store}/submit.php 分店易支付接口，3 分鐘讓 NewAPI、OneAPI 與獨角數卡零抽成自動加值。",
				Badge:       "開發指南 · AI 中轉站與發卡網",
				Headline:    "NewAPI / OneAPI / 獨角數卡 0% 抽成串接 USDC & USDT 收款教學",
				Subtitle:    "直接替換原本的易支付網址與密鑰，無需改一行程式碼即可支援 6 條鏈自動到帳。",
				Sections: []Section{
					{
						Heading:    "在 NewAPI / OneAPI 填入分店專屬易支付參數",
						Paragraphs: []string{"進入 Mintrail 後台「店舖管理」建立你的中轉站店舖（例如 routex），複製專屬接口、商戶號與獨立密鑰貼到 NewAPI 系統設定 → 支付設定即可。"},
						CodeTitle:  "易支付設定參數範例",
						Code:       "支付接口地址：https://pay.yourdomain.com/epay/routex/submit.php\nAPI 地址：https://pay.yourdomain.com/epay/routex/mapi.php\n商戶 ID (PID)：routex\n商戶密鑰 (Key)：<後台分店產生的獨立密鑰>",
					},
				},
			},
			"zh-CN": {
				Title:       "NewAPI / OneAPI / 独角数卡 3 分钟对接 USDC / USDT 教程（易支付模式）",
				Description: "使用 Mintrail 内置的 /epay/{store}/submit.php 分店易支付接口，3 分钟让 NewAPI、OneAPI 与独角数卡零抽成自动充值。",
				Badge:       "开发指南 · AI 中转站与发卡网",
				Headline:    "NewAPI / OneAPI / 独角数卡 0% 抽成对接 USDC & USDT 收款教程",
				Subtitle:    "直接替换原有的易支付地址与密钥，无需修改一行代码即可支持 6 条链自动到账。",
				Sections: []Section{
					{
						Heading:    "在 NewAPI / OneAPI 填入分店专属易支付参数",
						Paragraphs: []string{"进入 Mintrail 后台「店铺管理」创建你的中转站店铺（如 routex），复制专属接口、商户号与独立密钥填到 NewAPI 系统设置 → 支付设置即可。"},
						CodeTitle:  "易支付配置参数示例",
						Code:       "支付接口地址：https://pay.yourdomain.com/epay/routex/submit.php\nAPI 地址：https://pay.yourdomain.com/epay/routex/mapi.php\n商户 ID (PID)：routex\n商户密钥 (Key)：<后台分店生成的独立密钥>",
					},
				},
			},
			"ja": {
				Title:       "NewAPI / OneAPI で USDC・USDT 決済を 3 分で導入する手順（EPay 互換）",
				Description: "Mintrail の /epay/{store}/submit.php エンドポイントを使って NewAPI・OneAPI に手数料 0% の自動チャージを導入するガイド。",
				Badge:       "ガイド · AI API リレー",
				Headline:    "NewAPI / OneAPI で手数料 0% の USDC・USDT 自動チャージを導入",
				Subtitle:    "既存の EPay 設定画面に URL とキーを貼り付けるだけで 6 チェーン決済に対応できます。",
				Sections: []Section{
					{
						Heading:    "EPay エンドポイント設定",
						Paragraphs: []string{"Mintrail 管理画面のストア設定から専用 URL・PID・個別キーをコピーして NewAPI / OneAPI に設定します。"},
						CodeTitle:  "EPay 設定例",
						Code:       "Pay Address: https://pay.yourdomain.com/epay/routex/submit.php\nAPI Address: https://pay.yourdomain.com/epay/routex/mapi.php\nMerchant ID: routex\nMerchant Key: <store-epay-secret>",
					},
				},
			},
			"ko": {
				Title:       "NewAPI / OneAPI에 3분 만에 USDC·USDT 결제 연동하기 (EPay 호환)",
				Description: "Mintrail의 /epay/{store}/submit.php 엔드포인트로 NewAPI·OneAPI에 수수료 0% 자동 충전을 연결하는 가이드.",
				Badge:       "가이드 · AI API 릴레이",
				Headline:    "NewAPI / OneAPI에 수수료 0% USDC·USDT 자동 충전 연동하기",
				Subtitle:    "기존 EPay 설정에 URL과 키만 붙여넣으면 6개 체인 자동 입금을 지원합니다.",
				Sections: []Section{
					{
						Heading:    "EPay 엔드포인트 설정",
						Paragraphs: []string{"Mintrail 관리자 콘솔의 스토어 관리에서 전용 URL, PID, 독립 키를 복사해 NewAPI / OneAPI 결제 설정에 입력하세요."},
						CodeTitle:  "EPay 설정 예시",
						Code:       "Pay Address: https://pay.yourdomain.com/epay/routex/submit.php\nAPI Address: https://pay.yourdomain.com/epay/routex/mapi.php\nMerchant ID: routex\nMerchant Key: <store-epay-secret>",
					},
				},
			},
		},
		"/guides/nextjs-ai-agent-crypto-checkout": {
			"zh-TW": {
				Title:       "在 Next.js 與 AI 寫程式代理中串接穩定幣結帳（/llms.txt + Webhook 驗簽）",
				Description: "教你如何在 Next.js App Router 驗證 Mintrail 的 HMAC-SHA256 Webhook，或直接把 https://mintrail.app/llms.txt 丟給 Cursor / Claude 一句話完成串接。",
				Badge:       "開發指南 · Next.js & AI 代理",
				Headline:    "在 Next.js 與 AI 開發代理中透過 /llms.txt 快速串接穩定幣結帳",
				Subtitle:    "把機器可讀的 /llms.txt 規格交給 Cursor、Claude Code 或 Antigravity，幾分鐘產出完整建單與驗簽程式碼。",
				Sections: []Section{
					{
						Heading:    "1. 透過 /llms.txt 讓 AI 一鍵完成串接",
						Paragraphs: []string{"Mintrail 內建 /llms.txt 規格端點，只要把 https://mintrail.app/llms.txt 提供給你的 AI 寫程式助手，就能自動生成型別安全的建單與 Webhook 處理程式。"},
					},
					{
						Heading:    "2. 在 Next.js App Router 驗證 Webhook 簽名",
						Paragraphs: []string{"每筆 Webhook 皆帶 X-Mintrail-Timestamp 與 X-Mintrail-Signature（對 timestamp + '.' + rawBody 做 HMAC-SHA256）。"},
						CodeTitle:  "app/api/webhooks/mintrail/route.ts",
						Code: `import crypto from 'node:crypto';
import { NextResponse } from 'next/server';

export async function POST(req: Request) {
  const rawBody = await req.text();
  const ts = req.headers.get('x-mintrail-timestamp') ?? '';
  const sig = req.headers.get('x-mintrail-signature') ?? '';
  const expected = crypto
    .createHmac('sha256', process.env.MINTRAIL_WEBHOOK_SECRET!)
    .update(ts + '.' + rawBody)
    .digest('hex');

  if (!sig || sig !== expected) {
    return NextResponse.json({ error: 'invalid signature' }, { status: 401 });
  }
  return NextResponse.json({ received: true });
}`,
					},
				},
			},
			"zh-CN": {
				Title:       "在 Next.js 与 AI 编程代理中接入稳定币结账（/llms.txt + Webhook 验签）",
				Description: "教你如何在 Next.js App Router 验证 Mintrail 的 HMAC-SHA256 Webhook，或直接把 https://mintrail.app/llms.txt 交给 Cursor / Claude 一句话完成对接。",
				Badge:       "开发指南 · Next.js & AI 代理",
				Headline:    "在 Next.js 与 AI 开发代理中通过 /llms.txt 快速接入稳定币结账",
				Subtitle:    "将机器可读的 /llms.txt 规格交给 Cursor、Claude Code 或 Antigravity，几分钟生成建单与验签代码。",
				Sections: []Section{
					{
						Heading:    "1. 通过 /llms.txt 让 AI 一键对接",
						Paragraphs: []string{"Mintrail 内置 /llms.txt 规格端点，将 https://mintrail.app/llms.txt 交给你的 AI 助手即可自动生成 API 客户端与 Webhook 处理代码。"},
					},
				},
			},
			"ja": {
				Title:       "Next.js・AI コーディングエージェントでのステーブルコイン決済連携（/llms.txt）",
				Description: "Next.js App Router での HMAC-SHA256 Webhook 検証と、Cursor / Claude 向け /llms.txt ワンプロンプト連携ガイド。",
				Badge:       "ガイド · Next.js & AI",
				Headline:    "Next.js と AI エージェントに /llms.txt で USDC 決済を組み込む",
				Subtitle:    "https://mintrail.app/llms.txt を Cursor や Claude に渡すだけで型安全な連携コードを自動生成できます。",
				Sections: []Section{
					{
						Heading:    "/llms.txt によるワンプロンプト連携",
						Paragraphs: []string{"Mintrail は AI エージェント向けの技術仕様を /llms.txt で公開しており、注文 API と HMAC-SHA256 Webhook 検証コードを即座に生成できます。"},
					},
				},
			},
			"ko": {
				Title:       "Next.js 및 AI 코딩 에이전트에서 스테이블코인 결제 연동하기 (/llms.txt)",
				Description: "Next.js App Router에서 HMAC-SHA256 웹훅을 검증하고 Cursor·Claude에 https://mintrail.app/llms.txt를 전달해 한 번에 연동하는 가이드.",
				Badge:       "가이드 · Next.js & AI",
				Headline:    "Next.js와 AI 에이전트에 /llms.txt로 스테이블코인 결제 연동하기",
				Subtitle:    "Cursor, Claude Code에 /llms.txt 스펙을 전달해 몇 분 만에 주문 생성 및 웹훅 검증 코드를 작성하세요.",
				Sections: []Section{
					{
						Heading:    "/llms.txt로 원-프롬프트 연동",
						Paragraphs: []string{"Mintrail은 /llms.txt 엔드포인트를 통해 AI 코딩 도구가 바로 읽을 수 있는 API·웹훅 명세를 제공합니다."},
					},
				},
			},
		},
	}
}
