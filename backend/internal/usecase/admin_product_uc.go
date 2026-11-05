package usecase

import (
	"context"
	"errors"

	"github.com/google/uuid"
	"github.com/salestracking/backend/internal/domain"
	"github.com/salestracking/backend/internal/repository/redis"
)

type AdminProductUseCase interface {
	ListCategories(ctx context.Context) ([]domain.ProductCategory, error)
	CreateCategory(ctx context.Context, name string) (*domain.ProductCategory, error)
	ListProducts(ctx context.Context) ([]domain.Product, error)
	CreateProduct(ctx context.Context, p *domain.Product, variants []domain.ProductVariant) error
	UpdateProduct(ctx context.Context, p *domain.Product) error
	UpsertVariant(ctx context.Context, v *domain.ProductVariant) error
}

type adminProductUseCase struct {
	productRepo domain.ProductRepository
	cacheRepo   *redis.CacheRepository
}

func NewAdminProductUseCase(productRepo domain.ProductRepository, cacheRepo *redis.CacheRepository) AdminProductUseCase {
	return &adminProductUseCase{
		productRepo: productRepo,
		cacheRepo:   cacheRepo,
	}
}

func (uc *adminProductUseCase) ListCategories(ctx context.Context) ([]domain.ProductCategory, error) {
	return uc.productRepo.ListCategories(ctx)
}

func (uc *adminProductUseCase) CreateCategory(ctx context.Context, name string) (*domain.ProductCategory, error) {
	if name == "" {
		return nil, errors.New("nama kategori wajib diisi")
	}
	return uc.productRepo.CreateCategory(ctx, name)
}

func (uc *adminProductUseCase) ListProducts(ctx context.Context) ([]domain.Product, error) {
	return uc.productRepo.ListAllProducts(ctx)
}

func (uc *adminProductUseCase) CreateProduct(ctx context.Context, p *domain.Product, variants []domain.ProductVariant) error {
	if p.Name == "" {
		return errors.New("nama produk wajib diisi")
	}
	err := uc.productRepo.CreateProduct(ctx, p, variants)
	if err == nil {
		uc.cacheRepo.InvalidateProductsCache(ctx)
	}
	return err
}

func (uc *adminProductUseCase) UpdateProduct(ctx context.Context, p *domain.Product) error {
	err := uc.productRepo.UpdateProduct(ctx, p)
	if err == nil {
		uc.cacheRepo.InvalidateProductsCache(ctx)
	}
	return err
}

func (uc *adminProductUseCase) UpsertVariant(ctx context.Context, v *domain.ProductVariant) error {
	if v.SKU == "" || v.VariantName == "" || v.Price < 0 {
		return errors.New("data varian tidak valid (SKU, nama, dan harga non-negatif wajib diisi)")
	}
	if v.ID == uuid.Nil {
		v.ID = uuid.New()
	}
	err := uc.productRepo.UpsertVariant(ctx, v)
	if err == nil {
		uc.cacheRepo.InvalidateProductsCache(ctx)
	}
	return err
}
