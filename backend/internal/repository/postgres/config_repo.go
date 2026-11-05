package postgres

import (
	"context"
	"encoding/json"
	"errors"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/salestracking/backend/internal/domain"
)

type configRepo struct {
	pool *pgxpool.Pool
}

func NewConfigRepository(pool *pgxpool.Pool) domain.ConfigRepository {
	return &configRepo{pool: pool}
}

func (r *configRepo) GetCutOff(ctx context.Context, year, month int) (*domain.PeriodCutOff, error) {
	query := `
		SELECT id, year, month, cut_off_date::text, is_closed, closed_at, closed_by
		FROM period_cutoffs
		WHERE year = $1 AND month = $2
	`
	var c domain.PeriodCutOff
	err := r.pool.QueryRow(ctx, query, year, month).Scan(
		&c.ID, &c.Year, &c.Month, &c.CutOffDate, &c.IsClosed, &c.ClosedAt, &c.ClosedBy,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, nil
		}
		return nil, err
	}
	return &c, nil
}

func (r *configRepo) UpsertCutOff(ctx context.Context, cutOff *domain.PeriodCutOff) error {
	if cutOff.ID == uuid.Nil {
		cutOff.ID = uuid.New()
	}
	query := `
		INSERT INTO period_cutoffs (id, year, month, cut_off_date, is_closed, closed_at, closed_by)
		VALUES ($1, $2, $3, $4::date, $5, $6, $7)
		ON CONFLICT (year, month) DO UPDATE
		SET cut_off_date = EXCLUDED.cut_off_date,
		    is_closed = EXCLUDED.is_closed,
		    closed_at = EXCLUDED.closed_at,
		    closed_by = EXCLUDED.closed_by
	`
	_, err := r.pool.Exec(ctx, query, cutOff.ID, cutOff.Year, cutOff.Month, cutOff.CutOffDate, cutOff.IsClosed, cutOff.ClosedAt, cutOff.ClosedBy)
	return err
}

func (r *configRepo) GetConfigByKey(ctx context.Context, key string) (*domain.AppConfiguration, error) {
	query := `
		SELECT id, config_key, config_value, description, updated_at, updated_by
		FROM app_configurations
		WHERE config_key = $1
	`
	var cfg domain.AppConfiguration
	var valBytes []byte
	err := r.pool.QueryRow(ctx, query, key).Scan(
		&cfg.ID, &cfg.ConfigKey, &valBytes, &cfg.Description, &cfg.UpdatedAt, &cfg.UpdatedBy,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, nil
		}
		return nil, err
	}
	if err := json.Unmarshal(valBytes, &cfg.ConfigValue); err != nil {
		return nil, err
	}
	return &cfg, nil
}

func (r *configRepo) ListAllConfigs(ctx context.Context) ([]domain.AppConfiguration, error) {
	query := `
		SELECT id, config_key, config_value, description, updated_at, updated_by
		FROM app_configurations
		ORDER BY config_key ASC
	`
	rows, err := r.pool.Query(ctx, query)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var result []domain.AppConfiguration
	for rows.Next() {
		var cfg domain.AppConfiguration
		var valBytes []byte
		if err := rows.Scan(&cfg.ID, &cfg.ConfigKey, &valBytes, &cfg.Description, &cfg.UpdatedAt, &cfg.UpdatedBy); err != nil {
			return nil, err
		}
		_ = json.Unmarshal(valBytes, &cfg.ConfigValue)
		result = append(result, cfg)
	}
	return result, nil
}

func (r *configRepo) UpsertConfig(ctx context.Context, cfg *domain.AppConfiguration) error {
	if cfg.ID == uuid.Nil {
		cfg.ID = uuid.New()
	}
	valBytes, err := json.Marshal(cfg.ConfigValue)
	if err != nil {
		return err
	}

	query := `
		INSERT INTO app_configurations (id, config_key, config_value, description, updated_at, updated_by)
		VALUES ($1, $2, $3, $4, NOW(), $5)
		ON CONFLICT (config_key) DO UPDATE
		SET config_value = EXCLUDED.config_value,
		    description = EXCLUDED.description,
		    updated_at = NOW(),
		    updated_by = EXCLUDED.updated_by
	`
	_, err = r.pool.Exec(ctx, query, cfg.ID, cfg.ConfigKey, valBytes, cfg.Description, cfg.UpdatedBy)
	return err
}
