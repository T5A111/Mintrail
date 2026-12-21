package bus

import (
	"math/big"
	"time"
)

// EventType identifies a domain event emitted by Mintrail core.
type EventType string

const (
	EventOrderCreated    EventType = "order.created"
	EventOrderConfirming EventType = "order.confirming"
	EventOrderPaid       EventType = "order.paid"
	EventOrderExpired    EventType = "order.expired"
	EventOrderUnderpaid  EventType = "order.underpaid"
)

// OrderEventPayload carries immutable snapshot data for order lifecycle events.
// Amount fields strictly use *big.Int (base units) to avoid float64 precision loss.
type OrderEventPayload struct {
	OrderID             string
	ExternalID          string
	PaymentLinkID       string
	Title               string
	Status              string
	AmountUnits         *big.Int
	ReceivedUnits       *big.Int
	FiatAmount          string
	FiatCurrency        string
	USDCDiscountPercent float64
	PaymentMethod       string
	ReceiveAddress      string
	PaidChainID         string
	PaidToken           string
	PaidTxHash          string
	Confirmations       uint64
	MetadataJSON        string
	OccurredAt          time.Time
}

// Event is the envelope dispatched across the internal Event Bus.
type Event struct {
	Type    EventType
	Payload OrderEventPayload
}
