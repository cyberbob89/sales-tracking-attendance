package domain

import (
	"context"
	"time"

	"github.com/google/uuid"
)

type Brand struct {
	ID          uuid.UUID `json:"id"`
	Name        string    `json:"name"`
	Code        *string   `json:"code,omitempty"`
	Description *string   `json:"description,omitempty"`
	IsActive    bool      `json:"is_active"`
	CreatedAt   time.Time `json:"created_at"`
	UpdatedAt   time.Time `json:"updated_at"`
}

type ProductCategory struct {
	ID           uuid.UUID `json:"id"`
	CategoryName string    `json:"category_name"`
	CreatedAt    time.Time `json:"created_at"`
}

type Product struct {
	ID         uuid.UUID        `json:"id"`
	CategoryID *uuid.UUID       `json:"category_id,omitempty"`
	Name       string           `json:"name"`
	Brand      string           `json:"brand"`
	IsActive   bool             `json:"is_active"`
	CreatedAt  time.Time        `json:"created_at"`
	UpdatedAt  time.Time        `json:"updated_at"`
	Variants   []ProductVariant `json:"variants,omitempty"`
}

type ProductVariant struct {
	ID          uuid.UUID `json:"id"`
	ProductID   uuid.UUID `json:"product_id"`
	SKU         string    `json:"sku"`
	VariantName string    `json:"variant_name"`
	Price       float64   `json:"price"`
	IsActive    bool      `json:"is_active"`
	CreatedAt   time.Time `json:"created_at"`
	UpdatedAt   time.Time `json:"updated_at"`
}

type ProductRepository interface {
	ListCategories(ctx context.Context) ([]ProductCategory, error)
	CreateCategory(ctx context.Context, name string) (*ProductCategory, error)
	ListActiveProductsWithVariants(ctx context.Context) ([]Product, error)
	ListAllProducts(ctx context.Context) ([]Product, error)
	GetVariantByID(ctx context.Context, variantID uuid.UUID) (*ProductVariant, error)
	GetVariantsByIDs(ctx context.Context, variantIDs []uuid.UUID) (map[uuid.UUID]*ProductVariant, error)
	CreateProduct(ctx context.Context, p *Product, variants []ProductVariant) error
	UpdateProduct(ctx context.Context, p *Product) error
	UpsertVariant(ctx context.Context, v *ProductVariant) error
}
