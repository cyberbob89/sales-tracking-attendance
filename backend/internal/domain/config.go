package domain

import (
	"context"
	"time"

	"github.com/google/uuid"
)

type PeriodCutOff struct {
	ID         uuid.UUID  `json:"id"`
	Year       int        `json:"year"`
	Month      int        `json:"month"`
	CutOffDate string     `json:"cut_off_date"` // YYYY-MM-DD
	IsClosed   bool       `json:"is_closed"`
	ClosedAt   *time.Time `json:"closed_at,omitempty"`
	ClosedBy   *uuid.UUID `json:"closed_by,omitempty"`
}

type AppConfiguration struct {
	ID          uuid.UUID              `json:"id"`
	ConfigKey   string                 `json:"config_key"`
	ConfigValue map[string]interface{} `json:"config_value"`
	Description string                 `json:"description"`
	UpdatedAt   time.Time              `json:"updated_at"`
	UpdatedBy   *uuid.UUID             `json:"updated_by,omitempty"`
}

type SetCutOffRequest struct {
	Year       int    `json:"year" binding:"required,min=2026"`
	Month      int    `json:"month" binding:"required,min=1,max=12"`
	CutOffDate string `json:"cut_off_date" binding:"required"`
	IsClosed   bool   `json:"is_closed"`
}

type ConfigRepository interface {
	GetCutOff(ctx context.Context, year, month int) (*PeriodCutOff, error)
	UpsertCutOff(ctx context.Context, cutOff *PeriodCutOff) error
	GetConfigByKey(ctx context.Context, key string) (*AppConfiguration, error)
	ListAllConfigs(ctx context.Context) ([]AppConfiguration, error)
	UpsertConfig(ctx context.Context, cfg *AppConfiguration) error
}
