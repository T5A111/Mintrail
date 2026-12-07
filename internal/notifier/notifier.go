package notifier

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"log/slog"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/mintrail/mintrail/internal/chain"
	"github.com/mintrail/mintrail/internal/core/amount"
	"github.com/mintrail/mintrail/internal/core/bus"
	"github.com/mintrail/mintrail/internal/netutil"
	"github.com/mintrail/mintrail/internal/storage"
)

// Notifier pushes instant payment alerts to Telegram Bot and/or Discord Webhook on order.paid.
type Notifier struct {
	db     *storage.DB
	client *http.Client
	logger *slog.Logger
}

func New(db *storage.DB, logger *slog.Logger) *Notifier {
	if logger == nil {
		logger = slog.Default()
	}
	return &Notifier{
		db:     db,
		client: netutil.NewSafeHTTPClient(8 * time.Second),
		logger: logger,
	}
}

func (n *Notifier) Attach(b *bus.Bus) {
	if b == nil {
		return
	}
	b.OnOrderPaid(func(ctx context.Context, ev bus.Event) {
		p := ev.Payload
		amtStr := amount.FormatUnits(p.ReceivedUnits, amount.StablecoinDecimals)
		if p.ReceivedUnits == nil || p.ReceivedUnits.Sign() <= 0 {
			amtStr = amount.FormatUnits(p.AmountUnits, amount.StablecoinDecimals)
		}
		txLink := ""
		if spec, ok := chain.FindSpec(p.PaidChainID); ok && p.PaidTxHash != "" && spec.ExplorerTxURLTemplate != "" {
			txLink = fmt.Sprintf(spec.ExplorerTxURLTemplate, p.PaidTxHash)
		}

		var sb strings.Builder
		sb.WriteString(fmt.Sprintf("💰 Mintrail 新收款入帳！\n商品：%s\n金額：%s %s（%s）\n訂單：%s",
			p.Title, amtStr, p.PaidToken, p.PaidChainID, p.OrderID))
		if txLink != "" {
			sb.WriteString("\n交易連結：" + txLink)
		}
		n.broadcast(ctx, sb.String())
	})

	b.OnOrderUnderpaid(func(ctx context.Context, ev bus.Event) {
		p := ev.Payload
		expStr := amount.FormatUnits(p.AmountUnits, amount.StablecoinDecimals)
		recStr := amount.FormatUnits(p.ReceivedUnits, amount.StablecoinDecimals)
		txLink := ""
		if spec, ok := chain.FindSpec(p.PaidChainID); ok && p.PaidTxHash != "" && spec.ExplorerTxURLTemplate != "" {
			txLink = fmt.Sprintf(spec.ExplorerTxURLTemplate, p.PaidTxHash)
		}
		var sb strings.Builder
		sb.WriteString(fmt.Sprintf("⚠️ Mintrail 偵測到少付入帳（可能因交易所扣手續費）\n商品：%s\n訂單：%s\n應付：%s %s\n實收：%s %s（%s）\n請至後台確認是否手動補單放行。",
			p.Title, p.OrderID, expStr, p.PaidToken, recStr, p.PaidToken, p.PaidChainID))
		if txLink != "" {
			sb.WriteString("\n交易連結：" + txLink)
		}
		n.broadcast(ctx, sb.String())
	})
}

// SendTest dispatches a synchronous test message to any configured Telegram/Discord channel.
func (n *Notifier) SendTest(ctx context.Context) error {
	tgToken, _ := n.db.GetSettingOrDefault(ctx, storage.SettingTelegramBotToken, "")
	tgChat, _ := n.db.GetSettingOrDefault(ctx, storage.SettingTelegramChatID, "")
	discordURL, _ := n.db.GetSettingOrDefault(ctx, storage.SettingDiscordWebhookURL, "")

	sentAny := false
	var errs []string
	msg := "✅ Mintrail 測試推播成功！今後每筆收款入帳都會即時通知您。"

	if strings.TrimSpace(tgToken) != "" && strings.TrimSpace(tgChat) != "" {
		sentAny = true
		if err := n.sendTelegram(ctx, strings.TrimSpace(tgToken), strings.TrimSpace(tgChat), msg); err != nil {
			errs = append(errs, "Telegram: "+err.Error())
		}
	}
	if strings.TrimSpace(discordURL) != "" {
		sentAny = true
		if err := n.sendDiscord(ctx, strings.TrimSpace(discordURL), msg); err != nil {
			errs = append(errs, "Discord: "+err.Error())
		}
	}
	if !sentAny {
		return fmt.Errorf("請先填入並儲存 Telegram Bot 或 Discord Webhook 設定")
	}
	if len(errs) > 0 {
		return fmt.Errorf("%s", strings.Join(errs, "; "))
	}
	return nil
}

func (n *Notifier) broadcast(ctx context.Context, text string) {
	tgToken, _ := n.db.GetSettingOrDefault(ctx, storage.SettingTelegramBotToken, "")
	tgChat, _ := n.db.GetSettingOrDefault(ctx, storage.SettingTelegramChatID, "")
	discordURL, _ := n.db.GetSettingOrDefault(ctx, storage.SettingDiscordWebhookURL, "")

	if strings.TrimSpace(tgToken) != "" && strings.TrimSpace(tgChat) != "" {
		if err := n.sendTelegram(ctx, strings.TrimSpace(tgToken), strings.TrimSpace(tgChat), text); err != nil {
			n.logger.Warn("telegram notify failed", "error", err)
		}
	}
	if strings.TrimSpace(discordURL) != "" {
		if err := n.sendDiscord(ctx, strings.TrimSpace(discordURL), text); err != nil {
			n.logger.Warn("discord notify failed", "error", err)
		}
	}
}

func (n *Notifier) sendTelegram(ctx context.Context, token, chatID, text string) error {
	endpoint := fmt.Sprintf("https://api.telegram.org/bot%s/sendMessage", token)
	payload, _ := json.Marshal(map[string]any{
		"chat_id":                  chatID,
		"text":                     text,
		"disable_web_page_preview": true,
	})
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, bytes.NewReader(payload))
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", "application/json")
	resp, err := n.client.Do(req)
	if err != nil {
		return err
	}
	defer func() { _ = resp.Body.Close() }()
	if resp.StatusCode >= 300 {
		return fmt.Errorf("HTTP %d", resp.StatusCode)
	}
	return nil
}

func (n *Notifier) sendDiscord(ctx context.Context, webhookURL, text string) error {
	payload, _ := json.Marshal(map[string]any{
		"content": text,
	})
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, webhookURL, bytes.NewReader(payload))
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", "application/json")
	resp, err := n.client.Do(req)
	if err != nil {
		return err
	}
	defer func() { _ = resp.Body.Close() }()
	if resp.StatusCode >= 300 {
		return fmt.Errorf("HTTP %d", resp.StatusCode)
	}
	return nil
}

// RunTelegramBotLoop listens for authorized merchant commands (/today, /stats, /order <id>, /help)
// on the configured Telegram Bot and replies only to the configured telegram_chat_id.
func (n *Notifier) RunTelegramBotLoop(ctx context.Context) {
	pollClient := netutil.NewSafeHTTPClient(35 * time.Second)
	var offset int64
	for {
		select {
		case <-ctx.Done():
			return
		default:
		}

		tgToken, _ := n.db.GetSettingOrDefault(ctx, storage.SettingTelegramBotToken, "")
		tgChat, _ := n.db.GetSettingOrDefault(ctx, storage.SettingTelegramChatID, "")
		tgToken = strings.TrimSpace(tgToken)
		tgChat = strings.TrimSpace(tgChat)
		if tgToken == "" || tgChat == "" {
			select {
			case <-ctx.Done():
				return
			case <-time.After(15 * time.Second):
				continue
			}
		}

		endpoint := fmt.Sprintf("https://api.telegram.org/bot%s/getUpdates?timeout=20&offset=%d", tgToken, offset)
		req, err := http.NewRequestWithContext(ctx, http.MethodGet, endpoint, nil)
		if err != nil {
			select {
			case <-ctx.Done():
				return
			case <-time.After(10 * time.Second):
				continue
			}
		}
		resp, err := pollClient.Do(req)
		if err != nil {
			select {
			case <-ctx.Done():
				return
			case <-time.After(10 * time.Second):
				continue
			}
		}

		var upd struct {
			OK     bool `json:"ok"`
			Result []struct {
				UpdateID int64 `json:"update_id"`
				Message  *struct {
					Chat struct {
						ID int64 `json:"id"`
					} `json:"chat"`
					Text string `json:"text"`
				} `json:"message"`
			} `json:"result"`
		}
		_ = json.NewDecoder(resp.Body).Decode(&upd)
		_ = resp.Body.Close()

		if !upd.OK {
			select {
			case <-ctx.Done():
				return
			case <-time.After(15 * time.Second):
				continue
			}
		}

		for _, item := range upd.Result {
			if item.UpdateID >= offset {
				offset = item.UpdateID + 1
			}
			if item.Message == nil {
				continue
			}
			// Strictly authorize only the merchant's configured chat ID.
			if strconv.FormatInt(item.Message.Chat.ID, 10) != tgChat {
				continue
			}
			text := strings.TrimSpace(item.Message.Text)
			if !strings.HasPrefix(text, "/") {
				continue
			}
			reply := n.handleTelegramCommand(ctx, text)
			if reply != "" {
				_ = n.sendTelegram(ctx, tgToken, tgChat, reply)
			}
		}
	}
}

func (n *Notifier) handleTelegramCommand(ctx context.Context, text string) string {
	fields := strings.Fields(text)
	if len(fields) == 0 {
		return ""
	}
	cmd := strings.ToLower(strings.Split(fields[0], "@")[0])
	switch cmd {
	case "/today":
		stats, err := n.db.GetRevenueStats(ctx)
		if err != nil {
			return "❌ 查詢今日營收失敗：" + err.Error()
		}
		return fmt.Sprintf("📊 Mintrail 今日收款統計 (UTC)\n筆數：%d 筆\n金額：$%s",
			stats.TodayCount, amount.FormatUnits(stats.TodayUnits, amount.StablecoinDecimals))
	case "/stats":
		stats, err := n.db.GetRevenueStats(ctx)
		if err != nil {
			return "❌ 查詢統計失敗：" + err.Error()
		}
		return fmt.Sprintf("📈 Mintrail 營運報表\n今日：$%s（%d 筆）\n近 7 天：$%s（%d 筆）\n近 30 天：$%s（%d 筆）\n累計總計：$%s（%d 筆）",
			amount.FormatUnits(stats.TodayUnits, amount.StablecoinDecimals), stats.TodayCount,
			amount.FormatUnits(stats.Last7dUnits, amount.StablecoinDecimals), stats.Last7dCount,
			amount.FormatUnits(stats.Last30dUnits, amount.StablecoinDecimals), stats.Last30dCount,
			amount.FormatUnits(stats.TotalUnits, amount.StablecoinDecimals), stats.TotalPaidCount)
	case "/order":
		if len(fields) < 2 {
			return "用法：/order <訂單編號>"
		}
		ord, err := n.db.GetOrderByID(ctx, strings.TrimSpace(fields[1]))
		if err != nil {
			return "❌ 找不到訂單：" + fields[1]
		}
		amtUnits, _ := amount.ParseRawUnits(ord.AmountUnits)
		amtStr := amount.FormatUnits(amtUnits, amount.StablecoinDecimals)
		var sb strings.Builder
		sb.WriteString(fmt.Sprintf("🧾 訂單查詢：%s\n商品：%s\n狀態：%s\n金額：$%s", ord.ID, ord.Title, ord.Status, amtStr))
		if ord.PaidChainID != "" {
			sb.WriteString(fmt.Sprintf("\n付款網路：%s (%s)", ord.PaidChainID, ord.PaidToken))
		}
		if ord.PaidTxHash != "" {
			sb.WriteString("\nTxHash：" + ord.PaidTxHash)
		}
		return sb.String()
	case "/help", "/start":
		return "🤖 Mintrail 商家助理指令：\n/today — 查詢今日收款統計\n/stats — 查詢 7 天 / 30 天 / 累計營收\n/order <訂單號> — 查詢指定訂單狀態\n/help — 顯示指令說明"
	default:
		return ""
	}
}
