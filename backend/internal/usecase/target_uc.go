package usecase

import (
	"context"
	"fmt"
	"time"

	"github.com/google/uuid"
	"github.com/salestracking/backend/internal/domain"
	"github.com/salestracking/backend/internal/repository/redis"
)

type TargetUseCase interface {
	GetDashboardMetrics(ctx context.Context, userID uuid.UUID) (*domain.DashboardMetrics, error)
}

type targetUseCase struct {
	targetRepo domain.TargetRepository
	cacheRepo  *redis.CacheRepository
}

func NewTargetUseCase(targetRepo domain.TargetRepository, cacheRepo *redis.CacheRepository) TargetUseCase {
	return &targetUseCase{
		targetRepo: targetRepo,
		cacheRepo:  cacheRepo,
	}
}

func (uc *targetUseCase) GetDashboardMetrics(ctx context.Context, userID uuid.UUID) (*domain.DashboardMetrics, error) {
	now := time.Now()
	month := int(now.Month())
	year := now.Year()

	cacheKey := fmt.Sprintf("metrics:user:%s:%d:%d", userID, month, year)
	var cachedMetrics domain.DashboardMetrics
	if uc.cacheRepo.GetJSON(ctx, cacheKey, &cachedMetrics) {
		return &cachedMetrics, nil
	}

	// 1. Fetch Target
	target, err := uc.targetRepo.GetTargetByUser(ctx, userID, month, year)
	var targetNominal float64
	if err == nil && target != nil {
		targetNominal = target.TargetNominal
	}

	// 2. Fetch Realized Omset
	realizedOmset, err := uc.targetRepo.GetRealizedOmsetByUser(ctx, userID, month, year)
	if err != nil {
		realizedOmset = 0
	}

	// 3. Compute Metrics
	var achievementPct float64
	if targetNominal > 0 {
		achievementPct = (realizedOmset / targetNominal) * 100.0
	}

	remainingTarget := targetNominal - realizedOmset
	if remainingTarget < 0 {
		remainingTarget = 0
	}

	metrics := &domain.DashboardMetrics{
		Month:           month,
		Year:            year,
		TargetNominal:   targetNominal,
		RealizedOmset:   realizedOmset,
		AchievementPct:  achievementPct,
		RemainingTarget: remainingTarget,
	}

	// Cache for 15 minutes
	uc.cacheRepo.SetJSON(ctx, cacheKey, metrics, 15*time.Minute)

	return metrics, nil
}
