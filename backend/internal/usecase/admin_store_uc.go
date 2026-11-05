package usecase

import (
	"context"
	"errors"

	"github.com/google/uuid"
	"github.com/salestracking/backend/internal/domain"
	"github.com/salestracking/backend/internal/repository/redis"
)

type AdminStoreUseCase interface {
	ListStores(ctx context.Context, isActive *bool) ([]domain.Store, error)
	CreateStore(ctx context.Context, store *domain.Store) error
	UpdateStore(ctx context.Context, store *domain.Store) error
	AssignStoresToUser(ctx context.Context, userID uuid.UUID, storeIDs []uuid.UUID) error
}

type adminStoreUseCase struct {
	storeRepo domain.StoreRepository
	cacheRepo *redis.CacheRepository
}

func NewAdminStoreUseCase(storeRepo domain.StoreRepository, cacheRepo *redis.CacheRepository) AdminStoreUseCase {
	return &adminStoreUseCase{
		storeRepo: storeRepo,
		cacheRepo: cacheRepo,
	}
}

func (uc *adminStoreUseCase) ListStores(ctx context.Context, isActive *bool) ([]domain.Store, error) {
	return uc.storeRepo.List(ctx, isActive)
}

func (uc *adminStoreUseCase) CreateStore(ctx context.Context, store *domain.Store) error {
	if store.StoreCode == "" || store.StoreName == "" {
		return errors.New("kode toko dan nama toko wajib diisi")
	}
	return uc.storeRepo.Create(ctx, store)
}

func (uc *adminStoreUseCase) UpdateStore(ctx context.Context, store *domain.Store) error {
	return uc.storeRepo.Update(ctx, store)
}

func (uc *adminStoreUseCase) AssignStoresToUser(ctx context.Context, userID uuid.UUID, storeIDs []uuid.UUID) error {
	err := uc.storeRepo.AssignStoresToUser(ctx, userID, storeIDs)
	if err == nil {
		uc.cacheRepo.InvalidateUserCache(ctx, userID)
	}
	return err
}
