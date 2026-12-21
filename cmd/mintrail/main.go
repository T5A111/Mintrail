package main

import (
	"context"
	"errors"
	"flag"
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"runtime"
	"strings"
	"sync"
	"syscall"
	"time"

	"github.com/mintrail/mintrail"
	"github.com/mintrail/mintrail/internal/api"
	"github.com/mintrail/mintrail/internal/chain"
	"github.com/mintrail/mintrail/internal/chain/evm"
	"github.com/mintrail/mintrail/internal/chain/solana"
	"github.com/mintrail/mintrail/internal/chain/tron"
	"github.com/mintrail/mintrail/internal/config"
	"github.com/mintrail/mintrail/internal/core/auth"
	"github.com/mintrail/mintrail/internal/core/bus"
	"github.com/mintrail/mintrail/internal/core/order"
	"github.com/mintrail/mintrail/internal/core/sse"
	"github.com/mintrail/mintrail/internal/mcp"
	"github.com/mintrail/mintrail/internal/notifier"
	"github.com/mintrail/mintrail/internal/pro"
	"github.com/mintrail/mintrail/internal/provider"
	"github.com/mintrail/mintrail/internal/storage"
	"github.com/mintrail/mintrail/internal/updater"
	"github.com/mintrail/mintrail/internal/version"
	"github.com/mintrail/mintrail/internal/webhook"
)

func main() {
	if len(os.Args) > 1 {
		switch os.Args[1] {
		case "version", "--version", "-v":
			edition := pro.New().Flags().Edition
			fmt.Printf("Mintrail %s (%s, %s/%s)\n", version.Version, edition, runtime.GOOS, runtime.GOARCH)
			return
		case "upgrade":
			upFS := flag.NewFlagSet("upgrade", flag.ExitOnError)
			force := upFS.Bool("force", false, "Reinstall even if already on the latest version")
			_ = upFS.Parse(os.Args[2:])
			edition := pro.New().Flags().Edition
			checker := updater.NewChecker()
			checker.Disabled = false
			if err := checker.Upgrade(context.Background(), updater.UpgradeOptions{
				Edition: edition,
				Force:   *force,
			}); err != nil {
				fmt.Fprintf(os.Stderr, "upgrade failed: %v\n", err)
				os.Exit(1)
			}
			return
		case "mcp":
			mcpFS := flag.NewFlagSet("mcp", flag.ExitOnError)
			baseURL := mcpFS.String("url", os.Getenv("MINTRAIL_BASE_URL"), "Mintrail server base URL (e.g. https://pay.yourdomain.com)")
			apiKey := mcpFS.String("api-key", os.Getenv("MINTRAIL_API_KEY"), "Mintrail Bearer API key")
			_ = mcpFS.Parse(os.Args[2:])
			if strings.TrimSpace(*baseURL) == "" {
				fmt.Fprintln(os.Stderr, "MINTRAIL_BASE_URL (or --url) is required for `mintrail mcp`")
				os.Exit(1)
			}
			if err := mcp.RunStdioBridge(context.Background(), *baseURL, *apiKey, os.Stdin, os.Stdout); err != nil {
				fmt.Fprintf(os.Stderr, "mintrail mcp error: %v\n", err)
				os.Exit(1)
			}
			return
		}
	}

	resetPassword := flag.String("reset-password", "", "Reset admin password (min 8 chars) and exit")
	flag.Parse()

	logger := slog.New(slog.NewTextHandler(os.Stdout, &slog.HandlerOptions{Level: slog.LevelInfo}))
	cfg := config.Load()

	rootCtx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	db, err := storage.Open(rootCtx, cfg.DBPath)
	if err != nil {
		logger.Error("failed to initialize sqlite storage", "error", err)
		os.Exit(1)
	}
	defer func() {
		if closeErr := db.Close(); closeErr != nil {
			logger.Error("failed to close sqlite storage", "error", closeErr)
		}
	}()

	if *resetPassword != "" {
		hash, err := auth.HashPassword(*resetPassword)
		if err != nil {
			fmt.Fprintf(os.Stderr, "reset-password error: %v\n", err)
			os.Exit(1)
		}
		if err := db.SetSetting(rootCtx, storage.SettingAdminPasswordHash, hash); err != nil {
			fmt.Fprintf(os.Stderr, "failed to save password: %v\n", err)
			os.Exit(1)
		}
		fmt.Println("Admin password has been reset successfully.")
		return
	}

	eventBus := bus.New(logger)
	sseBroker := sse.NewBroker(eventBus)
	orderSvc := order.NewService(db, eventBus, logger)
	webhookDisp := webhook.NewDispatcher(db, logger)
	webhookDisp.Attach(eventBus)
	pushNotifier := notifier.New(db, logger)
	pushNotifier.Attach(eventBus)
	api.AttachEPayCallbacks(eventBus, db)

	proExt := pro.New()
	if err := proExt.RegisterEvents(eventBus); err != nil {
		logger.Error("failed to register pro event hooks", "error", err)
		os.Exit(1)
	}

	onTransfer := func(ctx context.Context, tr chain.IncomingTransfer) error {
		if tr.ChainID == "tron" || tr.ChainID == "solana" {
			return orderSvc.HandleIncomingNonEVMTransfer(ctx, tr)
		}
		return orderSvc.HandleIncomingTransfer(ctx, tr)
	}
	watcherMgr := chain.NewWatcherManager(onTransfer, logger)

	reloadWatchers := func(ctx context.Context) error {
		enabledChains, err := db.ListChainConfigs(ctx, true)
		if err != nil {
			return err
		}
		var watchers []chain.ChainWatcher
		for _, c := range enabledChains {
			if c.Family != chain.FamilyEVM {
				continue
			}
			spec, ok := chain.FindSpec(c.ChainID)
			if !ok {
				continue
			}
			w, err := evm.NewWatcher(evm.WatcherConfig{
				Spec:                  spec,
				RPCURLs:               c.RPCURLs,
				RequiredConfirmations: c.RequiredConfirmations,
			}, db, db, logger)
			if err != nil {
				logger.Warn("skipping invalid EVM watcher config", "chain", c.ChainID, "error", err)
				continue
			}
			watchers = append(watchers, w)
		}
		if tronAddr, err := db.GetSettingOrDefault(ctx, storage.SettingTronAddress, ""); err == nil && strings.TrimSpace(tronAddr) != "" {
			watchers = append(watchers, tron.NewWatcher(tronAddr, logger))
		}
		if solAddr, err := db.GetSettingOrDefault(ctx, storage.SettingSolanaAddress, ""); err == nil && strings.TrimSpace(solAddr) != "" {
			watchers = append(watchers, solana.NewWatcher(solAddr, logger))
		}
		watchers = append(watchers, proExt.ExtraWatchers()...)
		watcherMgr.Replace(rootCtx, watchers)
		logger.Info("chain watchers synchronized", "active_count", len(watchers))
		return nil
	}

	if err := reloadWatchers(rootCtx); err != nil {
		logger.Warn("initial watcher load failed", "error", err)
	}

	var bgWG sync.WaitGroup
	bgWG.Add(3)
	go func() {
		defer bgWG.Done()
		orderSvc.RunExpirationLoop(rootCtx, 15*time.Second)
	}()
	go func() {
		defer bgWG.Done()
		webhookDisp.Run(rootCtx)
	}()
	go func() {
		defer bgWG.Done()
		pushNotifier.RunTelegramBotLoop(rootCtx)
	}()

	webFS, err := mintrail.WebDistFS()
	if err != nil {
		logger.Warn("embedded frontend dist unavailable", "error", err)
	}

	vendorProSlug := ""
	if cfg.VendorPrivKeyHex != "" && cfg.VendorProSlug != "" {
		vendorProSlug = cfg.VendorProSlug
	}

	apiSrv := &api.Server{
		DB:             db,
		Orders:         orderSvc,
		SSE:            sseBroker,
		Webhooks:       webhookDisp,
		Notifier:       pushNotifier,
		Pro:             proExt,
		Providers:       provider.NewDefaultRegistry(),
		Updater:         updater.NewChecker(),
		BaseURL:         cfg.BaseURL,
		MasterKey:       cfg.MasterKey,
		X402Enabled:     cfg.X402Enabled,
		X402PriceUSD:    cfg.X402PriceUSD,
		ShowLanding:     cfg.ShowLanding,
		ProCheckoutURL:  cfg.ProCheckoutURL,
		VendorProSlug:   vendorProSlug,
		GSCVerification: cfg.GSCVerification,
		WebFS:           webFS,
		ReloadWatchers: reloadWatchers,
		Logger:         logger,
	}

	if err := proExt.Init(rootCtx, pro.Deps{
		DB:           db,
		Orders:       orderSvc,
		BaseURL:      cfg.BaseURL,
		RequireAdmin: apiSrv.RequireAdmin,
		Logger:       logger,
	}); err != nil {
		logger.Error("failed to initialize pro extension", "error", err)
		os.Exit(1)
	}

	srv := &http.Server{
		Addr:              cfg.ListenAddr,
		Handler:           apiSrv.Router(),
		ReadHeaderTimeout: 10 * time.Second,
	}

	go func() {
		logger.Info("Mintrail server starting",
			"addr", cfg.ListenAddr,
			"edition", proExt.Flags().Edition,
			"db", cfg.DBPath,
		)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			logger.Error("http server error", "error", err)
			stop()
		}
	}()

	<-rootCtx.Done()
	logger.Info("shutdown signal received, draining server, watchers, and checkpoints...")

	shutdownCtx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()

	if err := srv.Shutdown(shutdownCtx); err != nil {
		logger.Error("http server graceful shutdown failed", "error", err)
	}

	watcherMgr.Stop()
	bgWG.Wait()
	eventBus.Wait()
	logger.Info("Mintrail exited cleanly")
}
