package domain

import (
	"context"
	"time"

	"github.com/google/uuid"
)

type DailyTransaction struct {
	ID              uuid.UUID              `json:"id"`
	UserID          uuid.UUID              `json:"user_id"`
	StoreID         uuid.UUID              `json:"store_id"`
	TransactionDate string                 `json:"transaction_date"` // YYYY-MM-DD
	TotalOmset      float64                `json:"total_omset"`
	IsLocked        bool                   `json:"is_locked"`
	IdempotencyKey  *string                `json:"idempotency_key,omitempty"`
	CreatedAt       time.Time              `json:"created_at"`
	UpdatedAt       time.Time              `json:"updated_at"`
	Items           []DailyTransactionItem `json:"items,omitempty"`
}

type DailyTransactionItem struct {
	ID            uuid.UUID `json:"id"`
	TransactionID uuid.UUID `json:"transaction_id"`
	VariantID     uuid.UUID `json:"variant_id"`
	Quantity      int       `json:"quantity"`
	UnitPrice     float64   `json:"unit_price"`
	Subtotal      float64   `json:"subtotal"`
}

// Request payloads from client
type SellOutItemInput struct {
	VariantID uuid.UUID `json:"variant_id" binding:"required"`
	Quantity  int       `json:"quantity" binding:"min=0"`
}

type SellOutRequest struct {
	StoreID        uuid.UUID          `json:"store_id" binding:"required"`
	AttendanceDate string             `json:"attendance_date" binding:"required"` // YYYY-MM-DD
	Items          []SellOutItemInput `json:"items" binding:"required,min=1"`
}

// Batch sync outbox item
type OutboxTransactionItem struct {
	OutboxID       string             `json:"outbox_id" binding:"required"`
	StoreID        uuid.UUID          `json:"store_id" binding:"required"`
	AttendanceDate string             `json:"attendance_date" binding:"required"`
	IdempotencyKey string             `json:"idempotency_key" binding:"required"`
	Items          []SellOutItemInput `json:"items" binding:"required,min=1"`
}

type BatchSyncRequest struct {
	Transactions []OutboxTransactionItem `json:"transactions" binding:"required,min=1"`
}

type OutboxSyncResult struct {
	OutboxID string  `json:"outbox_id"`
	Status   string  `json:"status"` // SUCCESS, REJECTED, DUPLICATE
	Message  string  `json:"message"`
	Omset    float64 `json:"omset,omitempty"`
}

type BatchSyncResponse struct {
	Processed int                `json:"processed"`
	Results   []OutboxSyncResult `json:"results"`
}

type TransactionRepository interface {
	SaveTransactionWithItems(ctx context.Context, tx *DailyTransaction, items []DailyTransactionItem) error
	GetByUserStoreDate(ctx context.Context, userID, storeID uuid.UUID, date string) (*DailyTransaction, error)
	GetByIdempotencyKey(ctx context.Context, key string) (*DailyTransaction, error)
	GetConsolidatedReport(ctx context.Context, month, year int, storeID *uuid.UUID) ([]map[string]interface{}, error)
}
