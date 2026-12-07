package bus_test

import (
	"context"
	"math/big"
	"sync/atomic"
	"testing"
	"time"

	"github.com/mintrail/mintrail/internal/core/bus"
)

func TestBusPublishAndPanicIsolation(t *testing.T) {
	b := bus.New(nil)
	var received atomic.Int32

	// Panicking handler must not prevent other handlers from running.
	b.OnOrderPaid(func(ctx context.Context, e bus.Event) {
		panic("simulated subscriber crash")
	})

	b.OnOrderPaid(func(ctx context.Context, e bus.Event) {
		if e.Payload.OrderID == "ord_123" && e.Payload.AmountUnits.Cmp(big.NewInt(15_000_000)) == 0 {
			received.Add(1)
		}
	})

	b.Publish(context.Background(), bus.Event{
		Type: bus.EventOrderPaid,
		Payload: bus.OrderEventPayload{
			OrderID:     "ord_123",
			AmountUnits: big.NewInt(15_000_000),
			OccurredAt:  time.Now().UTC(),
		},
	})

	b.Wait()

	if got := received.Load(); got != 1 {
		t.Fatalf("expected 1 delivered event, got %d", got)
	}
}

func TestBusConcurrentSubscribeAndPublish(t *testing.T) {
	b := bus.New(nil)
	var count atomic.Int64

	done := make(chan struct{})
	go func() {
		defer close(done)
		for i := 0; i < 50; i++ {
			b.OnOrderCreated(func(ctx context.Context, e bus.Event) {
				count.Add(1)
			})
		}
	}()

	for i := 0; i < 50; i++ {
		b.Publish(context.Background(), bus.Event{
			Type: bus.EventOrderCreated,
			Payload: bus.OrderEventPayload{
				OrderID:     "ord_race",
				AmountUnits: big.NewInt(1_000_000),
				OccurredAt:  time.Now().UTC(),
			},
		})
	}

	<-done
	b.Wait()

	if count.Load() == 0 {
		t.Log("published concurrently without data race")
	}
}
