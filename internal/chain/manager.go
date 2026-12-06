package chain

import (
	"context"
	"log/slog"
	"sync"
)

// WatcherManager supervises concurrent ChainWatcher goroutines (one per enabled chain),
// supporting hot reload when chain settings change and clean Graceful Shutdown.
type WatcherManager struct {
	handler TransferHandler
	logger  *slog.Logger

	mu     sync.Mutex
	cancel context.CancelFunc
	wg     sync.WaitGroup
}

// NewWatcherManager creates a new supervisor for multi-chain watchers.
func NewWatcherManager(handler TransferHandler, logger *slog.Logger) *WatcherManager {
	if logger == nil {
		logger = slog.Default()
	}
	return &WatcherManager{
		handler: handler,
		logger:  logger,
	}
}

// Replace stops any currently running watchers cleanly and launches the new set
// of watchers under parentCtx.
func (m *WatcherManager) Replace(parentCtx context.Context, watchers []ChainWatcher) {
	m.Stop()

	if len(watchers) == 0 {
		return
	}

	m.mu.Lock()
	runCtx, cancel := context.WithCancel(parentCtx)
	m.cancel = cancel
	for _, w := range watchers {
		watcher := w
		m.wg.Add(1)
		go func() {
			defer m.wg.Done()
			if err := watcher.Run(runCtx, m.handler); err != nil && runCtx.Err() == nil {
				m.logger.Error("chain watcher exited with error",
					"chain", watcher.ChainID(),
					"family", watcher.Family(),
					"error", err,
				)
			}
		}()
	}
	m.mu.Unlock()
}

// Stop cancels all active watcher goroutines and waits for them to flush checkpoints and exit.
func (m *WatcherManager) Stop() {
	m.mu.Lock()
	cancel := m.cancel
	m.cancel = nil
	m.mu.Unlock()

	if cancel != nil {
		cancel()
	}
	m.wg.Wait()
}
