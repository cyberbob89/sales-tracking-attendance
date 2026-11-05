package usecase

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/google/uuid"
	"github.com/salestracking/backend/internal/domain"
	"github.com/salestracking/backend/internal/repository/redis"
)

type AttendanceUseCase interface {
	CheckIn(ctx context.Context, userID uuid.UUID, status domain.AttendanceStatus, lat, long *float64, notes string) (*domain.Attendance, error)
	GetHistory(ctx context.Context, userID uuid.UUID, startDate, endDate string) (*domain.AttendanceHistoryResponse, error)
}

type attendanceUseCase struct {
	attRepo   domain.AttendanceRepository
	cacheRepo *redis.CacheRepository
}

func NewAttendanceUseCase(attRepo domain.AttendanceRepository, cacheRepo *redis.CacheRepository) AttendanceUseCase {
	return &attendanceUseCase{
		attRepo:   attRepo,
		cacheRepo: cacheRepo,
	}
}

func (uc *attendanceUseCase) CheckIn(ctx context.Context, userID uuid.UUID, status domain.AttendanceStatus, lat, long *float64, notes string) (*domain.Attendance, error) {
	if status == "" {
		status = domain.StatusHadir
	}
	if status != domain.StatusHadir && status != domain.StatusOff && status != domain.StatusTraining {
		return nil, errors.New("status absensi tidak valid (pilihan: hadir, off, training)")
	}

	today := time.Now().Format("2006-01-02")
	att := &domain.Attendance{
		ID:          uuid.New(),
		UserID:      userID,
		Date:        today,
		Status:      status,
		CheckInTime: time.Now(),
		Latitude:    lat,
		Longitude:   long,
		Notes:       notes,
	}

	if err := uc.attRepo.CheckIn(ctx, att); err != nil {
		return nil, fmt.Errorf("gagal memproses check-in: %w", err)
	}

	// Invalidate user cache
	uc.cacheRepo.InvalidateUserCache(ctx, userID)

	return att, nil
}

func (uc *attendanceUseCase) GetHistory(ctx context.Context, userID uuid.UUID, startDate, endDate string) (*domain.AttendanceHistoryResponse, error) {
	history, err := uc.attRepo.GetHistoryByUser(ctx, userID, startDate, endDate)
	if err != nil {
		return nil, err
	}

	now := time.Now()
	summary, err := uc.attRepo.GetSummaryByUser(ctx, userID, int(now.Month()), now.Year())
	if err != nil {
		summary = &domain.AttendanceSummary{}
	}

	return &domain.AttendanceHistoryResponse{
		Summary: *summary,
		History: history,
	}, nil
}
