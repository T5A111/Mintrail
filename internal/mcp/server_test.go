package mcp_test

import (
	"context"
	"encoding/json"
	"path/filepath"
	"testing"

	"github.com/mintrail/mintrail/internal/core/bus"
	"github.com/mintrail/mintrail/internal/core/order"
	"github.com/mintrail/mintrail/internal/mcp"
	"github.com/mintrail/mintrail/internal/storage"
)

func TestMCPInitializeListAndToolsCall(t *testing.T) {
	ctx := context.Background()
	db, err := storage.Open(ctx, filepath.Join(t.TempDir(), "mcp.db"))
	if err != nil {
		t.Fatalf("open db: %v", err)
	}
	defer func() { _ = db.Close() }()

	if err := db.SetSettings(ctx, map[string]string{
		storage.SettingReceiveMode:   storage.ReceiveModeAddress,
		storage.SettingStaticAddress: "0x742d35Cc6634C0532925a3b844Bc454e4438f44e",
	}); err != nil {
		t.Fatalf("seed settings: %v", err)
	}

	evBus := bus.New(nil)
	orderSvc := order.NewService(db, evBus, nil)
	srv := &mcp.Server{
		DB:      db,
		Orders:  orderSvc,
		BaseURL: "https://mintrail.test",
	}

	// 1. initialize
	initResp, isNotif := srv.HandleJSON(ctx, []byte(`{"jsonrpc":"2.0","id":1,"method":"initialize","params":{}}`))
	if isNotif || initResp.Error != nil {
		t.Fatalf("initialize failed: %+v", initResp)
	}

	// 2. tools/list
	listResp, _ := srv.HandleJSON(ctx, []byte(`{"jsonrpc":"2.0","id":2,"method":"tools/list"}`))
	if listResp.Error != nil {
		t.Fatalf("tools/list error: %+v", listResp.Error)
	}
	listBytes, _ := json.Marshal(listResp.Result)
	if !containsAll(string(listBytes), "create_order", "get_order", "list_orders", "create_payment_link", "get_revenue_summary") {
		t.Fatalf("missing expected tools in tools/list: %s", string(listBytes))
	}

	// 3. tools/call create_order
	createResp, _ := srv.HandleJSON(ctx, []byte(`{
		"jsonrpc":"2.0",
		"id":3,
		"method":"tools/call",
		"params":{
			"name":"create_order",
			"arguments":{"title":"MCP Pro Plan","amount_usd":"29.00","usdc_discount_percent":5}
		}
	}`))
	if createResp.Error != nil {
		t.Fatalf("create_order rpc error: %+v", createResp.Error)
	}
	resMap := createResp.Result.(map[string]any)
	if resMap["isError"] == true {
		t.Fatalf("create_order returned tool error: %+v", resMap)
	}

	// 4. tools/call create_payment_link & list_payment_links
	linkResp, _ := srv.HandleJSON(ctx, []byte(`{
		"jsonrpc":"2.0",
		"id":4,
		"method":"tools/call",
		"params":{
			"name":"create_payment_link",
			"arguments":{"slug":"mcp-demo","title":"MCP Demo","amount_usd":"9.99"}
		}
	}`))
	if linkResp.Error != nil || linkResp.Result.(map[string]any)["isError"] == true {
		t.Fatalf("create_payment_link failed: %+v", linkResp)
	}

	// 5. tools/call get_revenue_summary
	revResp, _ := srv.HandleJSON(ctx, []byte(`{
		"jsonrpc":"2.0",
		"id":5,
		"method":"tools/call",
		"params":{"name":"get_revenue_summary","arguments":{"days":7}}
	}`))
	if revResp.Error != nil || revResp.Result.(map[string]any)["isError"] == true {
		t.Fatalf("get_revenue_summary failed: %+v", revResp)
	}

	// 6. toggle_payment_link & update_usdc_discount & list_webhook_deliveries
	toggleResp, _ := srv.HandleJSON(ctx, []byte(`{
		"jsonrpc":"2.0",
		"id":6,
		"method":"tools/call",
		"params":{"name":"toggle_payment_link","arguments":{"slug":"mcp-demo","active":false}}
	}`))
	if toggleResp.Error != nil || toggleResp.Result.(map[string]any)["isError"] == true {
		t.Fatalf("toggle_payment_link failed: %+v", toggleResp)
	}

	discResp, _ := srv.HandleJSON(ctx, []byte(`{
		"jsonrpc":"2.0",
		"id":7,
		"method":"tools/call",
		"params":{"name":"update_usdc_discount","arguments":{"discount_percent":7.5}}
	}`))
	if discResp.Error != nil || discResp.Result.(map[string]any)["isError"] == true {
		t.Fatalf("update_usdc_discount failed: %+v", discResp)
	}
}

func TestSetupMCPSelfLocking(t *testing.T) {
	ctx := context.Background()
	db, err := storage.Open(ctx, filepath.Join(t.TempDir(), "setup_mcp.db"))
	if err != nil {
		t.Fatalf("open db: %v", err)
	}
	defer func() { _ = db.Close() }()

	setupSrv := &mcp.SetupServer{DB: db, BaseURL: "https://fresh.mintrail.test"}

	// 1. generate_deploy_checklist works before setup
	chkResp, _ := setupSrv.HandleJSON(ctx, []byte(`{
		"jsonrpc":"2.0",
		"id":1,
		"method":"tools/call",
		"params":{"name":"generate_deploy_checklist","arguments":{"domain":"pay.demo.test"}}
	}`))
	if chkResp.Error != nil || chkResp.Result.(map[string]any)["isError"] == true {
		t.Fatalf("generate_deploy_checklist failed: %+v", chkResp)
	}

	// 2. complete_setup initializes instance & returns api_key
	doneResp, _ := setupSrv.HandleJSON(ctx, []byte(`{
		"jsonrpc":"2.0",
		"id":2,
		"method":"tools/call",
		"params":{
			"name":"complete_setup",
			"arguments":{
				"admin_password":"supersecurepassword",
				"brand_name":"Demo Store",
				"receive_mode":"address",
				"static_address":"0x742d35Cc6634C0532925a3b844Bc454e4438f44e",
				"enabled_chains":["base","polygon"],
				"usdc_discount_percent":5
			}
		}
	}`))
	if doneResp.Error != nil || doneResp.Result.(map[string]any)["isError"] == true {
		t.Fatalf("complete_setup failed: %+v", doneResp)
	}

	// 3. Second complete_setup MUST be rejected (self-locked!)
	lockedResp, _ := setupSrv.HandleJSON(ctx, []byte(`{
		"jsonrpc":"2.0",
		"id":3,
		"method":"tools/call",
		"params":{
			"name":"complete_setup",
			"arguments":{
				"admin_password":"attackerpassword",
				"brand_name":"Hacked",
				"receive_mode":"address",
				"static_address":"0x742d35Cc6634C0532925a3b844Bc454e4438f44e"
			}
		}
	}`))
	if lockedResp.Result.(map[string]any)["isError"] != true {
		t.Fatalf("expected second complete_setup to be rejected after lock, got: %+v", lockedResp)
	}
}

func containsAll(s string, subs ...string) bool {
	for _, sub := range subs {
		found := false
		for i := 0; i+len(sub) <= len(s); i++ {
			if s[i:i+len(sub)] == sub {
				found = true
				break
			}
		}
		if !found {
			return false
		}
	}
	return true
}
