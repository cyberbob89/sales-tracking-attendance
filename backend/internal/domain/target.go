package domain

import (
	"context"
	"time"

	"github.com/google/uuid"
)

type TargetType string

const (
	TargetUser  TargetType = "user"
	TargetStore TargetType = "store"
)

type SalesTarget struct {
	ID            uuid.UUID  `json:"id"`
	TargetType    TargetType `json:"target_type"`
	UserID        *uuid.UUID `json:"user_id,omitempty"`
	StoreID       *uuid.UUID `json:"store_id,omitempty"`
	Month         int        `json:"month"`
	Year          int        `json:"year"`
	TargetNominal float64    `json:"target_nominal"`
	CreatedAt     time.Time  `json:"created_at"`
	UpdatedAt     time.Time  `json:"updated_at"`
}

type DashboardMetrics struct {
	Month           int     `json:"month"`
	Year            int     `json:"year"`
	TargetNominal   float64 `json:"target_nominal"`
	RealizedOmset   float64 `json:"realized_omset"`
	AchievementPct  float64 `json:"achievement_percentage"`
	RemainingTarget float64 `json:"remaining_target"`
}

type SetTargetRequest struct {
	TargetType    TargetType `json:"target_type" binding:"required"`
	UserID        *uuid.UUID `json:"user_id,omitempty"`
	StoreID       *uuid.UUID `json:"store_id,omitempty"`
	Month         int        `json:"month" binding:"required,min=1,max=12"`
	Year          int        `json:"year" binding:"required,min=2026"`
	TargetNominal float64    `json:"target_nominal" binding:"required,min=0"`
}

type TargetRepository interface {
	SetTarget(ctx context.Context, target *SalesTarget) error
	GetTargetByUser(ctx context.Context, userID uuid.UUID, month, year int) (*SalesTarget, error)
	GetTargetByStore(ctx context.Context, storeID uuid.UUID, month, year int) (*SalesTarget, error)
	GetRealizedOmsetByUser(ctx context.Context, userID uuid.UUID, month, year int) (float64, error)
	GetRealizedOmsetByStore(ctx context.Context, storeID uuid.UUID, month, year int) (float64, error)
	ListTargets(ctx context.Context, month, year int) ([]SalesTarget, error)
}
