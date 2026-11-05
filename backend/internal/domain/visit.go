package domain

import (
	"time"

	"github.com/google/uuid"
)

type StoreVisitPlan struct {
	ID          uuid.UUID  `json:"id"`
	UserID      uuid.UUID  `json:"user_id"`
	StoreID     uuid.UUID  `json:"store_id"`
	PlanDate    string     `json:"plan_date"`
	Purpose     string     `json:"purpose"`
	Status      string     `json:"status"` // scheduled, completed, missed
	CheckInTime *time.Time `json:"check_in_time,omitempty"`
	Latitude    *float64   `json:"latitude,omitempty"`
	Longitude   *float64   `json:"longitude,omitempty"`
	VisitNotes  *string    `json:"visit_notes,omitempty"`
	CreatedAt   time.Time  `json:"created_at"`
	UpdatedAt   time.Time  `json:"updated_at"`
}

