package domain

import (
	"context"
	"time"

	"github.com/google/uuid"
)

type AttendanceStatus string

const (
	StatusHadir    AttendanceStatus = "hadir"
	StatusOff      AttendanceStatus = "off"
	StatusTraining AttendanceStatus = "training"
)

type Attendance struct {
	ID           uuid.UUID        `json:"id"`
	UserID       uuid.UUID        `json:"user_id"`
	StoreID      *uuid.UUID       `json:"store_id,omitempty"`
	StoreName    string           `json:"store_name,omitempty"`
	StoreCode    string           `json:"store_code,omitempty"`
	Date         string           `json:"date"` // YYYY-MM-DD
	Status       AttendanceStatus `json:"status"`
	CheckInTime  time.Time        `json:"check_in_time"`
	CheckOutTime *time.Time       `json:"check_out_time,omitempty"`
	Latitude           *float64         `json:"latitude,omitempty"`
	Longitude          *float64         `json:"longitude,omitempty"`
	Notes              string           `json:"notes,omitempty"`
	PhotoURL           *string          `json:"photo_url,omitempty"`
	CheckOutPhotoURL   *string          `json:"check_out_photo_url,omitempty"`
	IsLivenessVerified bool             `json:"is_liveness_verified"`
	IsMockLocation     bool             `json:"is_mock_location"`
	CreatedAt          time.Time        `json:"created_at"`
}

type AttendanceSummary struct {
	TotalCheckIn  int `json:"total_check_in"`
	TotalOffDay   int `json:"total_off_day"`
	TotalTraining int `json:"total_training"`
}

type AttendanceHistoryResponse struct {
	Summary AttendanceSummary `json:"summary"`
	History []Attendance      `json:"history"`
}

type AttendanceRepository interface {
	CheckIn(ctx context.Context, att *Attendance) error
	CheckOut(ctx context.Context, userID uuid.UUID, storeID uuid.UUID, date string, checkOutTime time.Time, notes string) error
	GetByUserAndDate(ctx context.Context, userID uuid.UUID, date string) (*Attendance, error)
	GetHistoryByUser(ctx context.Context, userID uuid.UUID, startDate, endDate string) ([]Attendance, error)
	GetSummaryByUser(ctx context.Context, userID uuid.UUID, month, year int) (*AttendanceSummary, error)
}
