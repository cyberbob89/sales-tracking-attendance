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

type storeRepo struct {
	pool *pgxpool.Pool
}

func NewStoreRepository(pool *pgxpool.Pool) domain.StoreRepository {
	return &storeRepo{pool: pool}
}

func (r *storeRepo) GetByID(ctx context.Context, id uuid.UUID) (*domain.Store, error) {
	query := `
		SELECT id, store_code, store_name, address, is_active, latitude, longitude, radius_meters, created_at, updated_at
		FROM stores
		WHERE id = $1
	`
	var s domain.Store
	err := r.pool.QueryRow(ctx, query, id).Scan(
		&s.ID, &s.StoreCode, &s.StoreName, &s.Address, &s.IsActive, 
		&s.Latitude, &s.Longitude, &s.RadiusMeters, &s.CreatedAt, &s.UpdatedAt,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, nil
		}
		return nil, fmt.Errorf("failed to get store by id: %w", err)
	}
	return &s, nil
}

func (r *storeRepo) List(ctx context.Context, isActive *bool) ([]domain.Store, error) {
	query := `SELECT id, store_code, store_name, address, is_active, latitude, longitude, radius_meters, created_at, updated_at FROM stores`
	var args []interface{}
	if isActive != nil {
		query += " WHERE is_active = $1"
		args = append(args, *isActive)
	}
	query += " ORDER BY store_name ASC"

	rows, err := r.pool.Query(ctx, query, args...)
	if err != nil {
		return nil, fmt.Errorf("failed to list stores: %w", err)
	}
	defer rows.Close()

	var result []domain.Store
	for rows.Next() {
		var s domain.Store
		if err := rows.Scan(
			&s.ID, &s.StoreCode, &s.StoreName, &s.Address, &s.IsActive,
			&s.Latitude, &s.Longitude, &s.RadiusMeters, &s.CreatedAt, &s.UpdatedAt,
		); err != nil {
			return nil, err
		}
		result = append(result, s)
	}
	return result, nil
}

func (r *storeRepo) Create(ctx context.Context, store *domain.Store) error {
	if store.ID == uuid.Nil {
		store.ID = uuid.New()
	}
	if store.RadiusMeters <= 0 {
		store.RadiusMeters = 100
	}
	query := `
		INSERT INTO stores (id, store_code, store_name, address, is_active, latitude, longitude, radius_meters, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), NOW())
	`
	_, err := r.pool.Exec(ctx, query, store.ID, store.StoreCode, store.StoreName, store.Address, store.IsActive, store.Latitude, store.Longitude, store.RadiusMeters)
	return err
}

func (r *storeRepo) Update(ctx context.Context, store *domain.Store) error {
	if store.RadiusMeters <= 0 {
		store.RadiusMeters = 100
	}
	query := `
		UPDATE stores
		SET store_code = $1, store_name = $2, address = $3, is_active = $4, latitude = $5, longitude = $6, radius_meters = $7, updated_at = NOW()
		WHERE id = $8
	`
	_, err := r.pool.Exec(ctx, query, store.StoreCode, store.StoreName, store.Address, store.IsActive, store.Latitude, store.Longitude, store.RadiusMeters, store.ID)
	return err
}

func (r *storeRepo) GetStoresByUserID(ctx context.Context, userID uuid.UUID) ([]domain.Store, error) {
	query := `
		SELECT s.id, s.store_code, s.store_name, s.address, s.is_active, s.latitude, s.longitude, s.radius_meters, s.created_at, s.updated_at
		FROM stores s
		INNER JOIN user_store_assignments usa ON usa.store_id = s.id
		WHERE usa.user_id = $1 AND usa.is_active = true AND s.is_active = true
		ORDER BY s.store_name ASC
	`
	rows, err := r.pool.Query(ctx, query, userID)
	if err != nil {
		return nil, fmt.Errorf("failed to query stores for user: %w", err)
	}
	defer rows.Close()

	var stores []domain.Store
	for rows.Next() {
		var s domain.Store
		if err := rows.Scan(
			&s.ID, &s.StoreCode, &s.StoreName, &s.Address, &s.IsActive,
			&s.Latitude, &s.Longitude, &s.RadiusMeters, &s.CreatedAt, &s.UpdatedAt,
		); err != nil {
			return nil, err
		}
		stores = append(stores, s)
	}
	return stores, nil
}

func (r *storeRepo) AssignStoresToUser(ctx context.Context, userID uuid.UUID, storeIDs []uuid.UUID) error {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	// Deactivate existing assignments
	_, err = tx.Exec(ctx, "DELETE FROM user_store_assignments WHERE user_id = $1", userID)
	if err != nil {
		return fmt.Errorf("failed to clear old assignments: %w", err)
	}

	// Insert new assignments
	insertQuery := `
		INSERT INTO user_store_assignments (user_id, store_id, is_active, assigned_at)
		VALUES ($1, $2, true, NOW())
	`
	for _, sID := range storeIDs {
		if _, err := tx.Exec(ctx, insertQuery, userID, sID); err != nil {
			return fmt.Errorf("failed to insert assignment for store %s: %w", sID, err)
		}
	}

	return tx.Commit(ctx)
}

func (r *storeRepo) IsUserAssignedToStore(ctx context.Context, userID, storeID uuid.UUID) (bool, error) {
	query := `
		SELECT EXISTS (
			SELECT 1 FROM user_store_assignments
			WHERE user_id = $1 AND store_id = $2 AND is_active = true
		)
	`
	var exists bool
	err := r.pool.QueryRow(ctx, query, userID, storeID).Scan(&exists)
	return exists, err
}
