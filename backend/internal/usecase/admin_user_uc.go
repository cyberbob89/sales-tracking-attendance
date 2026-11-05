package usecase

import (
	"context"
	"errors"

	"github.com/google/uuid"
	"github.com/salestracking/backend/internal/domain"
	"github.com/salestracking/backend/internal/repository/redis"
)

type AdminUserUseCase interface {
	ListUsers(ctx context.Context, role *domain.UserRole, isActive *bool) ([]domain.UserProfile, error)
	GetUserByID(ctx context.Context, id uuid.UUID) (*domain.UserWithStores, error)
	CreateUser(ctx context.Context, user *domain.UserProfile) error
	UpdateUser(ctx context.Context, user *domain.UserProfile) error
	SoftDeleteUser(ctx context.Context, id uuid.UUID) error
}

type adminUserUseCase struct {
	userRepo  domain.UserRepository
	storeRepo domain.StoreRepository
	cacheRepo *redis.CacheRepository
}

func NewAdminUserUseCase(userRepo domain.UserRepository, storeRepo domain.StoreRepository, cacheRepo *redis.CacheRepository) AdminUserUseCase {
	return &adminUserUseCase{
		userRepo:  userRepo,
		storeRepo: storeRepo,
		cacheRepo: cacheRepo,
	}
}

func (uc *adminUserUseCase) ListUsers(ctx context.Context, role *domain.UserRole, isActive *bool) ([]domain.UserProfile, error) {
	return uc.userRepo.List(ctx, role, isActive)
}

func (uc *adminUserUseCase) GetUserByID(ctx context.Context, id uuid.UUID) (*domain.UserWithStores, error) {
	profile, err := uc.userRepo.GetByID(ctx, id)
	if err != nil {
		return nil, err
	}
	if profile == nil {
		return nil, errors.New("pengguna tidak ditemukan")
	}

	stores, err := uc.storeRepo.GetStoresByUserID(ctx, id)
	if err != nil {
		stores = []domain.Store{}
	}

	return &domain.UserWithStores{
		UserProfile:    *profile,
		AssignedStores: stores,
	}, nil
}

func (uc *adminUserUseCase) CreateUser(ctx context.Context, user *domain.UserProfile) error {
	if user.Email == "" || user.FullName == "" {
		return errors.New("nama lengkap dan email wajib diisi")
	}
	existing, _ := uc.userRepo.GetByEmail(ctx, user.Email)
	if existing != nil {
		return errors.New("email sudah terdaftar dalam sistem")
	}
	return uc.userRepo.Create(ctx, user)
}

func (uc *adminUserUseCase) UpdateUser(ctx context.Context, user *domain.UserProfile) error {
	err := uc.userRepo.Update(ctx, user)
	if err == nil {
		uc.cacheRepo.InvalidateUserCache(ctx, user.ID)
	}
	return err
}

func (uc *adminUserUseCase) SoftDeleteUser(ctx context.Context, id uuid.UUID) error {
	err := uc.userRepo.SoftDelete(ctx, id)
	if err == nil {
		uc.cacheRepo.InvalidateUserCache(ctx, id)
	}
	return err
}
