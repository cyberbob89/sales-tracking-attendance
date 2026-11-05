package domain

import (
	"time"

	"github.com/google/uuid"
)

type LeaveRequest struct {
	ID              uuid.UUID  `json:"id"`
	UserID          uuid.UUID  `json:"user_id"`
	LeaveType       string     `json:"leave_type"` // cuti_tahunan, izin_sakit, izin_khusus, dinas_luar
	StartDate       string     `json:"start_date"`
	EndDate         string     `json:"end_date"`
	TotalDays       int        `json:"total_days"`
	Reason          string     `json:"reason"`
	AttachmentURL   *string    `json:"attachment_url,omitempty"`
	Status          string     `json:"status"` // pending, approved, rejected
	ApprovedBy      *uuid.UUID `json:"approved_by,omitempty"`
	ApprovedAt      *time.Time `json:"approved_at,omitempty"`
	RejectionReason *string    `json:"rejection_reason,omitempty"`
	CreatedAt       time.Time  `json:"created_at"`
	UpdatedAt       time.Time  `json:"updated_at"`
}

