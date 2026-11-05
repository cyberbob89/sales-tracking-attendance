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

type userRepo struct {
	pool *pgxpool.Pool
}

func NewUserRepository(pool *pgxpool.Pool) domain.UserRepository {
	return &userRepo{pool: pool}
}

func (r *userRepo) GetByID(ctx context.Context, id uuid.UUID) (*domain.UserProfile, error) {
	query := `
		SELECT id, email, full_name, role, avatar_url, is_active, leave_balance, joined_at, created_at, updated_at, deleted_at
		FROM profiles
		WHERE id = $1 AND deleted_at IS NULL
	`
	row := r.pool.QueryRow(ctx, query, id)

	var u domain.UserProfile
	var roleStr string
	err := row.Scan(&u.ID, &u.Email, &u.FullName, &roleStr, &u.AvatarURL, &u.IsActive, &u.LeaveBalance, &u.JoinedAt, &u.CreatedAt, &u.UpdatedAt, &u.DeletedAt)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, nil
		}
		return nil, fmt.Errorf("failed to get user by id: %w", err)
	}
	u.Role = domain.UserRole(roleStr)
	return &u, nil
}

func (r *userRepo) GetByEmail(ctx context.Context, email string) (*domain.UserProfile, error) {
	query := `
		SELECT id, email, full_name, role, avatar_url, is_active, leave_balance, joined_at, created_at, updated_at, deleted_at
		FROM profiles
		WHERE email = $1 AND deleted_at IS NULL
	`
	row := r.pool.QueryRow(ctx, query, email)

	var u domain.UserProfile
	var roleStr string
	err := row.Scan(&u.ID, &u.Email, &u.FullName, &roleStr, &u.AvatarURL, &u.IsActive, &u.LeaveBalance, &u.JoinedAt, &u.CreatedAt, &u.UpdatedAt, &u.DeletedAt)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, nil
		}
		return nil, fmt.Errorf("failed to get user by email: %w", err)
	}
	u.Role = domain.UserRole(roleStr)
	return &u, nil
}

func (r *userRepo) List(ctx context.Context, role *domain.UserRole, isActive *bool) ([]domain.UserProfile, error) {
	query := `
		SELECT id, email, full_name, role, avatar_url, is_active, leave_balance, joined_at, created_at, updated_at, deleted_at
		FROM profiles
		WHERE deleted_at IS NULL
	`
	var args []interface{}
	idx := 1

	if role != nil {
		query += fmt.Sprintf(" AND role = $%d", idx)
		args = append(args, string(*role))
		idx++
	}
	if isActive != nil {
		query += fmt.Sprintf(" AND is_active = $%d", idx)
		args = append(args, *isActive)
		idx++
	}
	query += " ORDER BY full_name ASC"

	rows, err := r.pool.Query(ctx, query, args...)
	if err != nil {
		return nil, fmt.Errorf("failed to list profiles: %w", err)
	}
	defer rows.Close()

	var result []domain.UserProfile
	for rows.Next() {
		var u domain.UserProfile
		var roleStr string
		if err := rows.Scan(&u.ID, &u.Email, &u.FullName, &roleStr, &u.AvatarURL, &u.IsActive, &u.LeaveBalance, &u.JoinedAt, &u.CreatedAt, &u.UpdatedAt, &u.DeletedAt); err != nil {
			return nil, err
		}
		u.Role = domain.UserRole(roleStr)
		result = append(result, u)
	}
	return result, nil
}

func (r *userRepo) Create(ctx context.Context, user *domain.UserProfile) error {
	if user.ID == uuid.Nil {
		user.ID = uuid.New()
	}
	if user.LeaveBalance == 0 {
		user.LeaveBalance = 12
	}
	query := `
		INSERT INTO profiles (id, email, full_name, role, avatar_url, is_active, leave_balance, joined_at, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, COALESCE($8, CURRENT_DATE), NOW(), NOW())
	`
	_, err := r.pool.Exec(ctx, query, user.ID, user.Email, user.FullName, string(user.Role), user.AvatarURL, user.IsActive, user.LeaveBalance, user.JoinedAt)
	return err
}

func (r *userRepo) Update(ctx context.Context, user *domain.UserProfile) error {
	query := `
		UPDATE profiles
		SET email = $1, full_name = $2, role = $3, avatar_url = $4, is_active = $5, leave_balance = $6, updated_at = NOW()
		WHERE id = $7 AND deleted_at IS NULL
	`
	_, err := r.pool.Exec(ctx, query, user.Email, user.FullName, string(user.Role), user.AvatarURL, user.IsActive, user.LeaveBalance, user.ID)
	return err
}

func (r *userRepo) SoftDelete(ctx context.Context, id uuid.UUID) error {
	query := `
		UPDATE profiles
		SET is_active = false, deleted_at = NOW()
		WHERE id = $1
	`
	_, err := r.pool.Exec(ctx, query, id)
	return err
}
