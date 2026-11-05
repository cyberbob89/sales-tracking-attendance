package usecase

import (
	"context"
	"time"

	"github.com/google/uuid"
	"github.com/salestracking/backend/internal/domain"
	"github.com/salestracking/backend/internal/repository/redis"
)

type AdminConfigUseCase interface {
	SetCutOff(ctx context.Context, req domain.SetCutOffRequest, adminID uuid.UUID) (*domain.PeriodCutOff, error)
	GetCutOff(ctx context.Context, year, month int) (*domain.PeriodCutOff, error)
	GetPublicConfigs(ctx context.Context) (map[string]interface{}, error)
	ListAllConfigs(ctx context.Context) ([]domain.AppConfiguration, error)
	UpsertConfig(ctx context.Context, key, description string, value map[string]interface{}, adminID uuid.UUID) error
}

type adminConfigUseCase struct {
	configRepo domain.ConfigRepository
	cacheRepo  *redis.CacheRepository
}

func NewAdminConfigUseCase(configRepo domain.ConfigRepository, cacheRepo *redis.CacheRepository) AdminConfigUseCase {
	return &adminConfigUseCase{
		configRepo: configRepo,
		cacheRepo:  cacheRepo,
	}
}

func (uc *adminConfigUseCase) SetCutOff(ctx context.Context, req domain.SetCutOffRequest, adminID uuid.UUID) (*domain.PeriodCutOff, error) {
	cutOff := &domain.PeriodCutOff{
		ID:         uuid.New(),
		Year:       req.Year,
		Month:      req.Month,
		CutOffDate: req.CutOffDate,
		IsClosed:   req.IsClosed,
	}

	if req.IsClosed {
		now := time.Now()
		cutOff.ClosedAt = &now
		cutOff.ClosedBy = &adminID
	}

	if err := uc.configRepo.UpsertCutOff(ctx, cutOff); err != nil {
		return nil, err
	}
	return cutOff, nil
}

func (uc *adminConfigUseCase) GetCutOff(ctx context.Context, year, month int) (*domain.PeriodCutOff, error) {
	return uc.configRepo.GetCutOff(ctx, year, month)
}

func (uc *adminConfigUseCase) GetPublicConfigs(ctx context.Context) (map[string]interface{}, error) {
	cacheKey := "config:public:all"
	var cached map[string]interface{}
	if uc.cacheRepo.GetJSON(ctx, cacheKey, &cached) {
		return cached, nil
	}

	configs, err := uc.configRepo.ListAllConfigs(ctx)
	if err != nil {
		return nil, err
	}

	result := make(map[string]interface{})
	for _, c := range configs {
		result[c.ConfigKey] = c.ConfigValue
	}

	uc.cacheRepo.SetJSON(ctx, cacheKey, result, 12*time.Hour)
	return result, nil
}

func (uc *adminConfigUseCase) ListAllConfigs(ctx context.Context) ([]domain.AppConfiguration, error) {
	return uc.configRepo.ListAllConfigs(ctx)
}

func (uc *adminConfigUseCase) UpsertConfig(ctx context.Context, key, description string, value map[string]interface{}, adminID uuid.UUID) error {
	cfg := &domain.AppConfiguration{
		ID:          uuid.New(),
		ConfigKey:   key,
		ConfigValue: value,
		Description: description,
		UpdatedBy:   &adminID,
	}
	err := uc.configRepo.UpsertConfig(ctx, cfg)
	if err == nil {
		uc.cacheRepo.InvalidateConfigCache(ctx)
	}
	return err
}
