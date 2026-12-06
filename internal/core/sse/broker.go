package sse

import (
	"context"
	"encoding/json"
	"sync"

	"github.com/mintrail/mintrail/internal/core/amount"
	"github.com/mintrail/mintrail/internal/core/bus"
)

// StatusMessage is pushed over SSE to checkout clients watching an order.
type StatusMessage struct {
	Event         string `json:"event"`
	OrderID       string `json:"order_id"`
	Status        string `json:"status"`
	AmountUSD     string `json:"amount_usd"`
	ReceivedUSD   string `json:"received_usd"`
	PaidChainID   string `json:"paid_chain_id,omitempty"`
	PaidToken     string `json:"paid_token,omitempty"`
	PaidTxHash    string `json:"paid_tx_hash,omitempty"`
	Confirmations uint64 `json:"confirmations,omitempty"`
}

// Broker manages per-order SSE subscriber channels safely across goroutines.
type Broker struct {
	mu   sync.RWMutex
	subs map[string]map[chan []byte]struct{}
}

// NewBroker initializes an SSE Broker and attaches it to the Event Bus.
func NewBroker(b *bus.Bus) *Broker {
	brk := &Broker{
		subs: make(map[string]map[chan []byte]struct{}),
	}
	if b != nil {
		handler := func(_ context.Context, ev bus.Event) {
			brk.Publish(ev)
		}
		b.OnOrderCreated(handler)
		b.OnOrderConfirming(handler)
		b.OnOrderPaid(handler)
		b.OnOrderExpired(handler)
	}
	return brk
}

// Subscribe registers a buffered channel for updates to a specific orderID.
// The returned unsubscribe function MUST be called when the HTTP client disconnects.
func (b *Broker) Subscribe(orderID string) (<-chan []byte, func()) {
	ch := make(chan []byte, 16)

	b.mu.Lock()
	if b.subs[orderID] == nil {
		b.subs[orderID] = make(map[chan []byte]struct{})
	}
	b.subs[orderID][ch] = struct{}{}
	b.mu.Unlock()

	unsub := func() {
		b.mu.Lock()
		if m, ok := b.subs[orderID]; ok {
			delete(m, ch)
			if len(m) == 0 {
				delete(b.subs, orderID)
			}
		}
		b.mu.Unlock()
	}

	return ch, unsub
}

// Publish serializes a bus.Event and broadcasts it non-blockingly to order subscribers.
func (b *Broker) Publish(ev bus.Event) {
	msg := StatusMessage{
		Event:         string(ev.Type),
		OrderID:       ev.Payload.OrderID,
		Status:        ev.Payload.Status,
		AmountUSD:     amount.FormatUnits(ev.Payload.AmountUnits, amount.StablecoinDecimals),
		ReceivedUSD:   amount.FormatUnits(ev.Payload.ReceivedUnits, amount.StablecoinDecimals),
		PaidChainID:   ev.Payload.PaidChainID,
		PaidToken:     ev.Payload.PaidToken,
		PaidTxHash:    ev.Payload.PaidTxHash,
		Confirmations: ev.Payload.Confirmations,
	}
	data, err := json.Marshal(msg)
	if err != nil {
		return
	}

	b.mu.RLock()
	clients := b.subs[ev.Payload.OrderID]
	for ch := range clients {
		select {
		case ch <- data:
		default:
			// Drop if slow client buffer is full; never block Event Bus.
		}
	}
	b.mu.RUnlock()
}
