package domain

import (
	"context"
	"time"

	"github.com/google/uuid"
)

type Store struct {
	ID           uuid.UUID `json:"id"`
	StoreCode    string    `json:"store_code"`
	StoreName    string    `json:"store_name"`
	Address      string    `json:"address"`
	IsActive     bool      `json:"is_active"`
	Latitude     *float64  `json:"latitude"`
	Longitude    *float64  `json:"longitude"`
	RadiusMeters int       `json:"radius_meters"`
	CreatedAt    time.Time `json:"created_at"`
	UpdatedAt    time.Time `json:"updated_at"`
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
