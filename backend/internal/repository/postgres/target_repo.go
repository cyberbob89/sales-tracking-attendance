package postgres

import (
	"context"
	"errors"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/salestracking/backend/internal/domain"
)

type targetRepo struct {
	pool *pgxpool.Pool
}

func NewTargetRepository(pool *pgxpool.Pool) domain.TargetRepository {
	return &targetRepo{pool: pool}
}

func (r *targetRepo) SetTarget(ctx context.Context, target *domain.SalesTarget) error {
	if target.ID == uuid.Nil {
		target.ID = uuid.New()
	}
	query := `
		INSERT INTO sales_targets (id, target_type, user_id, store_id, month, year, target_nominal, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())
		ON CONFLICT (target_type, user_id, store_id, month, year) DO UPDATE
		SET target_nominal = EXCLUDED.target_nominal, updated_at = NOW()
	`
	_, err := r.pool.Exec(ctx, query, target.ID, string(target.TargetType), target.UserID, target.StoreID, target.Month, target.Year, target.TargetNominal)
	return err
}

func (r *targetRepo) GetTargetByUser(ctx context.Context, userID uuid.UUID, month, year int) (*domain.SalesTarget, error) {
	query := `
		SELECT id, target_type, user_id, store_id, month, year, target_nominal, created_at, updated_at
		FROM sales_targets
		WHERE target_type = 'user' AND user_id = $1 AND month = $2 AND year = $3
	`
	var t domain.SalesTarget
	var targetTypeStr string
	err := r.pool.QueryRow(ctx, query, userID, month, year).Scan(
		&t.ID, &targetTypeStr, &t.UserID, &t.StoreID, &t.Month, &t.Year, &t.TargetNominal, &t.CreatedAt, &t.UpdatedAt,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, nil
		}
		return nil, err
	}
	t.TargetType = domain.TargetType(targetTypeStr)
	return &t, nil
}

func (r *targetRepo) GetTargetByStore(ctx context.Context, storeID uuid.UUID, month, year int) (*domain.SalesTarget, error) {
	query := `
		SELECT id, target_type, user_id, store_id, month, year, target_nominal, created_at, updated_at
		FROM sales_targets
		WHERE target_type = 'store' AND store_id = $1 AND month = $2 AND year = $3
	`
	var t domain.SalesTarget
	var targetTypeStr string
	err := r.pool.QueryRow(ctx, query, storeID, month, year).Scan(
		&t.ID, &targetTypeStr, &t.UserID, &t.StoreID, &t.Month, &t.Year, &t.TargetNominal, &t.CreatedAt, &t.UpdatedAt,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, nil
		}
		return nil, err
	}
	t.TargetType = domain.TargetType(targetTypeStr)
	return &t, nil
}

func (r *targetRepo) GetRealizedOmsetByUser(ctx context.Context, userID uuid.UUID, month, year int) (float64, error) {
	query := `
		SELECT COALESCE(SUM(total_omset), 0)
		FROM daily_transactions
		WHERE user_id = $1
		  AND EXTRACT(MONTH FROM transaction_date) = $2
		  AND EXTRACT(YEAR FROM transaction_date) = $3
	`
	var omset float64
	err := r.pool.QueryRow(ctx, query, userID, month, year).Scan(&omset)
	return omset, err
}

func (r *targetRepo) GetRealizedOmsetByStore(ctx context.Context, storeID uuid.UUID, month, year int) (float64, error) {
	query := `
		SELECT COALESCE(SUM(total_omset), 0)
		FROM daily_transactions
		WHERE store_id = $1
		  AND EXTRACT(MONTH FROM transaction_date) = $2
		  AND EXTRACT(YEAR FROM transaction_date) = $3
	`
	var omset float64
	err := r.pool.QueryRow(ctx, query, storeID, month, year).Scan(&omset)
	return omset, err
}

func (r *targetRepo) ListTargets(ctx context.Context, month, year int) ([]domain.SalesTarget, error) {
	query := `
		SELECT id, target_type, user_id, store_id, month, year, target_nominal, created_at, updated_at
		FROM sales_targets
		WHERE month = $1 AND year = $2
		ORDER BY created_at DESC
	`
	rows, err := r.pool.Query(ctx, query, month, year)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var targets []domain.SalesTarget
	for rows.Next() {
		var t domain.SalesTarget
		var typeStr string
		if err := rows.Scan(&t.ID, &typeStr, &t.UserID, &t.StoreID, &t.Month, &t.Year, &t.TargetNominal, &t.CreatedAt, &t.UpdatedAt); err != nil {
			return nil, err
		}
		t.TargetType = domain.TargetType(typeStr)
		targets = append(targets, t)
	}
	return targets, nil
}
