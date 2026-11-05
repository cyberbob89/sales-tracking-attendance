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

type transactionRepo struct {
	pool *pgxpool.Pool
}

func NewTransactionRepository(pool *pgxpool.Pool) domain.TransactionRepository {
	return &transactionRepo{pool: pool}
}

func (r *transactionRepo) SaveTransactionWithItems(ctx context.Context, txRecord *domain.DailyTransaction, items []domain.DailyTransactionItem) error {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return fmt.Errorf("failed to begin transaction: %w", err)
	}
	defer tx.Rollback(ctx)

	if txRecord.ID == uuid.Nil {
		txRecord.ID = uuid.New()
	}

	// 1. Insert or update daily_transactions
	txQuery := `
		INSERT INTO daily_transactions (id, user_id, store_id, transaction_date, total_omset, is_locked, idempotency_key, created_at, updated_at)
		VALUES ($1, $2, $3, $4::date, $5, $6, $7, NOW(), NOW())
		ON CONFLICT (user_id, store_id, transaction_date) DO UPDATE
		SET total_omset = EXCLUDED.total_omset,
		    idempotency_key = COALESCE(EXCLUDED.idempotency_key, daily_transactions.idempotency_key),
		    updated_at = NOW()
		WHERE daily_transactions.is_locked = false
		RETURNING id
	`
	err = tx.QueryRow(ctx, txQuery,
		txRecord.ID, txRecord.UserID, txRecord.StoreID, txRecord.TransactionDate, txRecord.TotalOmset, txRecord.IsLocked, txRecord.IdempotencyKey,
	).Scan(&txRecord.ID)
	if err != nil {
		return fmt.Errorf("failed to save daily transaction header: %w", err)
	}

	// 2. Delete existing items for this transaction to allow clean replacement
	deleteItemsQuery := `DELETE FROM daily_transaction_items WHERE transaction_id = $1`
	if _, err := tx.Exec(ctx, deleteItemsQuery, txRecord.ID); err != nil {
		return fmt.Errorf("failed to clear previous items: %w", err)
	}

	// 3. Insert items
	insertItemQuery := `
		INSERT INTO daily_transaction_items (id, transaction_id, variant_id, quantity, unit_price)
		VALUES ($1, $2, $3, $4, $5)
	`
	for _, itm := range items {
		itemID := itm.ID
		if itemID == uuid.Nil {
			itemID = uuid.New()
		}
		if itm.Quantity > 0 {
			if _, err := tx.Exec(ctx, insertItemQuery, itemID, txRecord.ID, itm.VariantID, itm.Quantity, itm.UnitPrice); err != nil {
				return fmt.Errorf("failed to insert transaction item: %w", err)
			}
		}
	}

	return tx.Commit(ctx)
}

func (r *transactionRepo) GetByUserStoreDate(ctx context.Context, userID, storeID uuid.UUID, date string) (*domain.DailyTransaction, error) {
	query := `
		SELECT id, user_id, store_id, transaction_date::text, total_omset, is_locked, idempotency_key, created_at, updated_at
		FROM daily_transactions
		WHERE user_id = $1 AND store_id = $2 AND transaction_date = $3::date
	`
	var t domain.DailyTransaction
	err := r.pool.QueryRow(ctx, query, userID, storeID, date).Scan(
		&t.ID, &t.UserID, &t.StoreID, &t.TransactionDate, &t.TotalOmset, &t.IsLocked, &t.IdempotencyKey, &t.CreatedAt, &t.UpdatedAt,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, nil
		}
		return nil, err
	}
	return &t, nil
}

func (r *transactionRepo) GetByIdempotencyKey(ctx context.Context, key string) (*domain.DailyTransaction, error) {
	query := `
		SELECT id, user_id, store_id, transaction_date::text, total_omset, is_locked, idempotency_key, created_at, updated_at
		FROM daily_transactions
		WHERE idempotency_key = $1
	`
	var t domain.DailyTransaction
	err := r.pool.QueryRow(ctx, query, key).Scan(
		&t.ID, &t.UserID, &t.StoreID, &t.TransactionDate, &t.TotalOmset, &t.IsLocked, &t.IdempotencyKey, &t.CreatedAt, &t.UpdatedAt,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, nil
		}
		return nil, err
	}
	return &t, nil
}

func (r *transactionRepo) GetConsolidatedReport(ctx context.Context, month, year int, storeID *uuid.UUID) ([]map[string]interface{}, error) {
	query := `
		SELECT 
			s.store_code,
			s.store_name,
			p.full_name AS sales_name,
			dt.transaction_date::text,
			dt.total_omset
		FROM daily_transactions dt
		JOIN stores s ON s.id = dt.store_id
		JOIN profiles p ON p.id = dt.user_id
		WHERE EXTRACT(MONTH FROM dt.transaction_date) = $1
		  AND EXTRACT(YEAR FROM dt.transaction_date) = $2
	`
	var args []interface{}
	args = append(args, month, year)

	if storeID != nil {
		query += " AND dt.store_id = $3"
		args = append(args, *storeID)
	}
	query += " ORDER BY dt.transaction_date DESC, s.store_name ASC"

	rows, err := r.pool.Query(ctx, query, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var report []map[string]interface{}
	for rows.Next() {
		var storeCode, storeName, salesName, txDate string
		var omset float64
		if err := rows.Scan(&storeCode, &storeName, &salesName, &txDate, &omset); err != nil {
			return nil, err
		}
		report = append(report, map[string]interface{}{
			"store_code":       storeCode,
			"store_name":       storeName,
			"sales_name":       salesName,
			"transaction_date": txDate,
			"total_omset":      omset,
		})
	}
	return report, nil
}
