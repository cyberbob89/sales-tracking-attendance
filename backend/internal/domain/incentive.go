package domain

import (
	"time"

	"github.com/google/uuid"
)

type IncentiveScheme struct {
	ID                uuid.UUID `json:"id"`
	TierName          string    `json:"tier_name"`
	MinAchievementPct float64   `json:"min_achievement_pct"`
	MaxAchievementPct *float64  `json:"max_achievement_pct,omitempty"`
	RewardAmount      float64   `json:"reward_amount"`
	Description       *string   `json:"description,omitempty"`
	IsActive          bool      `json:"is_active"`
	CreatedAt         time.Time `json:"created_at"`
	UpdatedAt         time.Time `json:"updated_at"`
}

type SalesIncentiveSummary struct {
	UserID         uuid.UUID `json:"user_id"`
	SalesName      string    `json:"sales_name"`
	TargetNominal  float64   `json:"target_nominal"`
	TotalOmset     float64   `json:"total_omset"`
	AchievementPct float64   `json:"achievement_pct"`
	TierName       string    `json:"tier_name"`
	RewardAmount   float64   `json:"reward_amount"`
	IsCutoffClosed bool      `json:"is_cutoff_closed"`
}

