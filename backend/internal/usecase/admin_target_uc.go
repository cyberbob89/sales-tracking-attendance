package usecase

import (
	"context"
	"errors"

	"github.com/google/uuid"
	"github.com/salestracking/backend/internal/domain"
	"github.com/salestracking/backend/internal/repository/redis"
)

type AdminTargetUseCase interface {
	SetTarget(ctx context.Context, req domain.SetTargetRequest) error
	ListTargets(ctx context.Context, month, year int) ([]domain.SalesTarget, error)
	GetConsolidatedReport(ctx context.Context, month, year int, storeID *uuid.UUID) ([]map[string]interface{}, error)
}

type adminTargetUseCase struct {
	targetRepo domain.TargetRepository
	txRepo     domain.TransactionRepository
	cacheRepo  *redis.CacheRepository
}

func NewAdminTargetUseCase(targetRepo domain.TargetRepository, txRepo domain.TransactionRepository, cacheRepo *redis.CacheRepository) AdminTargetUseCase {
	return &adminTargetUseCase{
		targetRepo: targetRepo,
		txRepo:     txRepo,
		cacheRepo:  cacheRepo,
	}
}

func (uc *adminTargetUseCase) SetTarget(ctx context.Context, req domain.SetTargetRequest) error {
	if req.TargetNominal < 0 {
		return errors.New("target nominal tidak boleh bernilai negatif")
	}

	target := &domain.SalesTarget{
		ID:            uuid.New(),
		TargetType:    req.TargetType,
		UserID:        req.UserID,
		StoreID:       req.StoreID,
		Month:         req.Month,
		Year:          req.Year,
		TargetNominal: req.TargetNominal,
	}

	if req.TargetType == domain.TargetUser && req.UserID == nil {
		return errors.New("user_id wajib disertakan untuk target tipe 'user'")
	}
	if req.TargetType == domain.TargetStore && req.StoreID == nil {
		return errors.New("store_id wajib disertakan untuk target tipe 'store'")
	}

	err := uc.targetRepo.SetTarget(ctx, target)
	if err == nil {
		uc.cacheRepo.InvalidateTargetCache(ctx, req.Month, req.Year)
	}
	return err
}

func (uc *adminTargetUseCase) ListTargets(ctx context.Context, month, year int) ([]domain.SalesTarget, error) {
	return uc.targetRepo.ListTargets(ctx, month, year)
}

func (uc *adminTargetUseCase) GetConsolidatedReport(ctx context.Context, month, year int, storeID *uuid.UUID) ([]map[string]interface{}, error) {
	return uc.txRepo.GetConsolidatedReport(ctx, month, year, storeID)
}
