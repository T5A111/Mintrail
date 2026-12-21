package bus

import (
	"context"
	"log/slog"
	"sync"
)

// Handler processes a published domain event.
type Handler func(ctx context.Context, event Event)

// Bus is a concurrency-safe in-process event bus that decouples core order logic
// from SSE broadcasting, webhook delivery, and Pro extension modules.
type Bus struct {
	mu       sync.RWMutex
	handlers map[EventType][]Handler
	wg       sync.WaitGroup
	logger   *slog.Logger
}

// New creates a new Event Bus instance.
func New(logger *slog.Logger) *Bus {
	if logger == nil {
		logger = slog.Default()
	}
	return &Bus{
		handlers: make(map[EventType][]Handler),
		logger:   logger,
	}
}

// Subscribe registers a handler for a specific EventType.
func (b *Bus) Subscribe(eventType EventType, h Handler) {
	if h == nil {
		return
	}
	b.mu.Lock()
	defer b.mu.Unlock()
	b.handlers[eventType] = append(b.handlers[eventType], h)
}

// OnOrderCreated is a typed helper for subscribing to order creation events.
func (b *Bus) OnOrderCreated(h Handler) { b.Subscribe(EventOrderCreated, h) }

// OnOrderConfirming is a typed helper for subscribing to confirming transfer events.
func (b *Bus) OnOrderConfirming(h Handler) { b.Subscribe(EventOrderConfirming, h) }

// OnOrderPaid is a typed helper for subscribing to completed payment events.
func (b *Bus) OnOrderPaid(h Handler) { b.Subscribe(EventOrderPaid, h) }

// OnOrderExpired is a typed helper for subscribing to order expiration events.
func (b *Bus) OnOrderExpired(h Handler) { b.Subscribe(EventOrderExpired, h) }

// OnOrderUnderpaid is a typed helper for subscribing to underpaid transfer alerts.
func (b *Bus) OnOrderUnderpaid(h Handler) { b.Subscribe(EventOrderUnderpaid, h) }

// Publish dispatches an event asynchronously to all registered handlers.
// Panics inside any handler are recovered and logged so one faulty subscriber
// cannot crash core payment processing.
func (b *Bus) Publish(ctx context.Context, event Event) {
	b.mu.RLock()
	subs := make([]Handler, len(b.handlers[event.Type]))
	copy(subs, b.handlers[event.Type])
	b.mu.RUnlock()

	for _, h := range subs {
		handler := h
		b.wg.Add(1)
		go func() {
			defer b.wg.Done()
			defer func() {
				if r := recover(); r != nil {
					b.logger.Error("event bus handler panicked",
						"event", event.Type,
						"order_id", event.Payload.OrderID,
						"panic", r,
					)
				}
			}()
			handler(ctx, event)
		}()
	}
}

// Wait blocks until all in-flight asynchronous event handlers complete.
// Call during graceful shutdown before closing storage connections.
func (b *Bus) Wait() {
	b.wg.Wait()
}
