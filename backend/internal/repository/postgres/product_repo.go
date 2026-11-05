package postgres

import (
	"context"
	"errors"
	"fmt"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/salestracking/backend/internal/domain"
)

type productRepo struct {
	pool *pgxpool.Pool
}

func NewProductRepository(pool *pgxpool.Pool) domain.ProductRepository {
	return &productRepo{pool: pool}
}

func (r *productRepo) ListCategories(ctx context.Context) ([]domain.ProductCategory, error) {
	query := `SELECT id, category_name, created_at FROM product_categories ORDER BY category_name ASC`
	rows, err := r.pool.Query(ctx, query)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var categories []domain.ProductCategory
	for rows.Next() {
		var c domain.ProductCategory
		if err := rows.Scan(&c.ID, &c.CategoryName, &c.CreatedAt); err != nil {
			return nil, err
		}
		categories = append(categories, c)
	}
	return categories, nil
}

func (r *productRepo) CreateCategory(ctx context.Context, name string) (*domain.ProductCategory, error) {
	c := domain.ProductCategory{
		ID:           uuid.New(),
		CategoryName: name,
	}
	query := `INSERT INTO product_categories (id, category_name, created_at) VALUES ($1, $2, NOW()) RETURNING created_at`
	err := r.pool.QueryRow(ctx, query, c.ID, c.CategoryName).Scan(&c.CreatedAt)
	if err != nil {
		return nil, err
	}
	return &c, nil
}

func (r *productRepo) ListActiveProductsWithVariants(ctx context.Context) ([]domain.Product, error) {
	productQuery := `
		SELECT id, category_id, name, is_active, created_at, updated_at
		FROM products
		WHERE is_active = true
		ORDER BY name ASC
	`
	rows, err := r.pool.Query(ctx, productQuery)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	productsMap := make(map[uuid.UUID]*domain.Product)
	var orderedProducts []*domain.Product

	for rows.Next() {
		var p domain.Product
		if err := rows.Scan(&p.ID, &p.CategoryID, &p.Name, &p.IsActive, &p.CreatedAt, &p.UpdatedAt); err != nil {
			return nil, err
		}
		p.Variants = []domain.ProductVariant{}
		productsMap[p.ID] = &p
		orderedProducts = append(orderedProducts, &p)
	}

	if len(orderedProducts) == 0 {
		return []domain.Product{}, nil
	}

	// Fetch active variants
	variantQuery := `
		SELECT id, product_id, sku, variant_name, price, is_active, created_at, updated_at
		FROM product_variants
		WHERE is_active = true
		ORDER BY variant_name ASC
	`
	vRows, err := r.pool.Query(ctx, variantQuery)
	if err != nil {
		return nil, err
	}
	defer vRows.Close()

	for vRows.Next() {
		var v domain.ProductVariant
		if err := vRows.Scan(&v.ID, &v.ProductID, &v.SKU, &v.VariantName, &v.Price, &v.IsActive, &v.CreatedAt, &v.UpdatedAt); err != nil {
			return nil, err
		}
		if prod, exists := productsMap[v.ProductID]; exists {
			prod.Variants = append(prod.Variants, v)
		}
	}

	result := make([]domain.Product, len(orderedProducts))
	for i, p := range orderedProducts {
		result[i] = *p
	}
	return result, nil
}

func (r *productRepo) ListAllProducts(ctx context.Context) ([]domain.Product, error) {
	return r.ListActiveProductsWithVariants(ctx)
}

func (r *productRepo) GetVariantByID(ctx context.Context, variantID uuid.UUID) (*domain.ProductVariant, error) {
	query := `
		SELECT id, product_id, sku, variant_name, price, is_active, created_at, updated_at
		FROM product_variants
		WHERE id = $1
	`
	var v domain.ProductVariant
	err := r.pool.QueryRow(ctx, query, variantID).Scan(&v.ID, &v.ProductID, &v.SKU, &v.VariantName, &v.Price, &v.IsActive, &v.CreatedAt, &v.UpdatedAt)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, nil
		}
		return nil, err
	}
	return &v, nil
}

func (r *productRepo) GetVariantsByIDs(ctx context.Context, variantIDs []uuid.UUID) (map[uuid.UUID]*domain.ProductVariant, error) {
	if len(variantIDs) == 0 {
		return map[uuid.UUID]*domain.ProductVariant{}, nil
	}
	query := `
		SELECT id, product_id, sku, variant_name, price, is_active, created_at, updated_at
		FROM product_variants
		WHERE id = ANY($1)
	`
	rows, err := r.pool.Query(ctx, query, variantIDs)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	result := make(map[uuid.UUID]*domain.ProductVariant)
	for rows.Next() {
		var v domain.ProductVariant
		if err := rows.Scan(&v.ID, &v.ProductID, &v.SKU, &v.VariantName, &v.Price, &v.IsActive, &v.CreatedAt, &v.UpdatedAt); err != nil {
			return nil, err
		}
		result[v.ID] = &v
	}
	return result, nil
}

func (r *productRepo) CreateProduct(ctx context.Context, p *domain.Product, variants []domain.ProductVariant) error {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	if p.ID == uuid.Nil {
		p.ID = uuid.New()
	}
	prodQuery := `
		INSERT INTO products (id, category_id, name, is_active, created_at, updated_at)
		VALUES ($1, $2, $3, $4, NOW(), NOW())
	`
	if _, err := tx.Exec(ctx, prodQuery, p.ID, p.CategoryID, p.Name, p.IsActive); err != nil {
		return fmt.Errorf("failed to create product: %w", err)
	}

	variantQuery := `
		INSERT INTO product_variants (id, product_id, sku, variant_name, price, is_active, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())
	`
	for _, v := range variants {
		vID := v.ID
		if vID == uuid.Nil {
			vID = uuid.New()
		}
		if _, err := tx.Exec(ctx, variantQuery, vID, p.ID, v.SKU, v.VariantName, v.Price, v.IsActive); err != nil {
			return fmt.Errorf("failed to create variant %s: %w", v.SKU, err)
		}
	}

	return tx.Commit(ctx)
}

func (r *productRepo) UpdateProduct(ctx context.Context, p *domain.Product) error {
	query := `
		UPDATE products
		SET category_id = $1, name = $2, is_active = $3, updated_at = NOW()
		WHERE id = $4
	`
	_, err := r.pool.Exec(ctx, query, p.CategoryID, p.Name, p.IsActive, p.ID)
	return err
}

func (r *productRepo) UpsertVariant(ctx context.Context, v *domain.ProductVariant) error {
	if v.ID == uuid.Nil {
		v.ID = uuid.New()
	}
	query := `
		INSERT INTO product_variants (id, product_id, sku, variant_name, price, is_active, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())
		ON CONFLICT (id) DO UPDATE
		SET sku = EXCLUDED.sku, variant_name = EXCLUDED.variant_name, price = EXCLUDED.price, is_active = EXCLUDED.is_active, updated_at = NOW()
	`
	_, err := r.pool.Exec(ctx, query, v.ID, v.ProductID, v.SKU, v.VariantName, v.Price, v.IsActive)
	return err
}
