package domain

import (
	"context"
	"time"

	"github.com/google/uuid"
)

type UserRole string

const (
	RoleAdmin UserRole = "admin"
	RoleSales UserRole = "sales"
)

type UserProfile struct {
	ID           uuid.UUID  `json:"id"`
	Email        string     `json:"email"`
	FullName     string     `json:"full_name"`
	Role         UserRole   `json:"role"`
	AvatarURL    string     `json:"avatar_url"`
	IsActive     bool       `json:"is_active"`
	LeaveBalance int        `json:"leave_balance"`
	JoinedAt     time.Time  `json:"joined_at"`
	CreatedAt    time.Time  `json:"created_at"`
	UpdatedAt    time.Time  `json:"updated_at"`
	DeletedAt    *time.Time `json:"deleted_at,omitempty"`
}

type UserWithStores struct {
	UserProfile
	AssignedStores []Store `json:"assigned_stores"`
}

type UserRepository interface {
	GetByID(ctx context.Context, id uuid.UUID) (*UserProfile, error)
	GetByEmail(ctx context.Context, email string) (*UserProfile, error)
	List(ctx context.Context, role *UserRole, isActive *bool) ([]UserProfile, error)
	Create(ctx context.Context, user *UserProfile) error
	Update(ctx context.Context, user *UserProfile) error
	SoftDelete(ctx context.Context, id uuid.UUID) error
}
