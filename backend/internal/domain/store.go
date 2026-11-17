package domain

import (
	"context"
	"time"

	"github.com/google/uuid"
)

type Store struct {
	ID           uuid.UUID      `json:"id"`
	StoreCode    string         `json:"store_code"`
	StoreName    string         `json:"store_name"`
	Address      string         `json:"address"`
	IsActive     bool           `json:"is_active"`
	Latitude     *float64       `json:"latitude"`
	Longitude    *float64       `json:"longitude"`
	RadiusMeters int            `json:"radius_meters"`
	ChannelID    *uuid.UUID     `json:"channel_id,omitempty"`
	MallName     *string        `json:"mall_name,omitempty"`
	TeamLeaderID *uuid.UUID     `json:"team_leader_id,omitempty"`
	Channel      *RetailChannel `json:"channel,omitempty"`
	CreatedAt    time.Time      `json:"created_at"`
	UpdatedAt    time.Time      `json:"updated_at"`
}

type RetailChannel struct {
	ID                  uuid.UUID  `json:"id"`
	ChannelCode         string     `json:"channel_code"`
	ChannelName         string     `json:"channel_name"`
	DefaultTeamLeaderID *uuid.UUID `json:"default_team_leader_id,omitempty"`
	Description         *string    `json:"description,omitempty"`
	IsActive            bool       `json:"is_active"`
	CreatedAt           time.Time  `json:"created_at"`
	UpdatedAt           time.Time  `json:"updated_at"`
}

type ChannelProductPrice struct {
	ID        uuid.UUID `json:"id"`
	ChannelID uuid.UUID `json:"channel_id"`
	VariantID uuid.UUID `json:"variant_id"`
	Price     float64   `json:"price"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

type StoreProductPrice struct {
	ID        uuid.UUID `json:"id"`
	StoreID   uuid.UUID `json:"store_id"`
	VariantID uuid.UUID `json:"variant_id"`
	Price     float64   `json:"price"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

type StoreVariantPriceResolved struct {
	VariantID   uuid.UUID `json:"variant_id"`
	ProductID   uuid.UUID `json:"product_id"`
	ProductName string    `json:"product_name"`
	Brand       string    `json:"brand"`
	SKU         string    `json:"sku"`
	VariantName string    `json:"variant_name"`
	MasterPrice float64   `json:"master_price"`
	FinalPrice  float64   `json:"final_price"`
	PriceSource string    `json:"price_source"` // 'store_override', 'channel_custom', 'master_default'
}

type UserStoreAssignment struct {
	UserID     uuid.UUID `json:"user_id"`
	StoreID    uuid.UUID `json:"store_id"`
	AssignedAt time.Time `json:"assigned_at"`
	IsActive   bool      `json:"is_active"`
}

type StoreRepository interface {
	GetByID(ctx context.Context, id uuid.UUID) (*Store, error)
	List(ctx context.Context, isActive *bool) ([]Store, error)
	Create(ctx context.Context, store *Store) error
	Update(ctx context.Context, store *Store) error
	GetStoresByUserID(ctx context.Context, userID uuid.UUID) ([]Store, error)
	AssignStoresToUser(ctx context.Context, userID uuid.UUID, storeIDs []uuid.UUID) error
	IsUserAssignedToStore(ctx context.Context, userID, storeID uuid.UUID) (bool, error)
}
