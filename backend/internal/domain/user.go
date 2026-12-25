package domain

import (
	"context"
	"time"

	"github.com/google/uuid"
)

type UserRole string

const (
	RoleSuperAdmin UserRole = "super_admin"
	RoleAdmin      UserRole = "admin"
	RoleSales      UserRole = "sales"
)

type UserProfile struct {
	ID                       uuid.UUID  `json:"id"`
	Email                    string     `json:"email"`
	FullName                 string     `json:"full_name"`
	Role                     UserRole   `json:"role"`
	AvatarURL                string     `json:"avatar_url"`
	IsActive                 bool       `json:"is_active"`
	Phone                    *string    `json:"phone,omitempty"`
	LeaveBalance             int        `json:"leave_balance"`
	JoinedAt                 time.Time  `json:"joined_at"`
	CreatedAt                time.Time  `json:"created_at"`
	UpdatedAt                time.Time  `json:"updated_at"`
	DeletedAt                *time.Time `json:"deleted_at,omitempty"`
	NIK                      *string    `json:"nik,omitempty"`
	BirthPlace               *string    `json:"birth_place,omitempty"`
	BirthDate                *string    `json:"birth_date,omitempty"`
	Gender                   *string    `json:"gender,omitempty"`
	Religion                 *string    `json:"religion,omitempty"`
	MaritalStatus            *string    `json:"marital_status,omitempty"`
	BloodType                *string    `json:"blood_type,omitempty"`
	LastEducation            *string    `json:"last_education,omitempty"`
	Major                    *string    `json:"major,omitempty"`
	KtpAddress               *string    `json:"ktp_address,omitempty"`
	DomicileAddress          *string    `json:"domicile_address,omitempty"`
	PostalCode               *string    `json:"postal_code,omitempty"`
	EmergencyContactName     *string    `json:"emergency_contact_name,omitempty"`
	EmergencyContactPhone    *string    `json:"emergency_contact_phone,omitempty"`
	EmergencyContactRelation *string    `json:"emergency_contact_relation,omitempty"`
	NPWP                     *string    `json:"npwp,omitempty"`
	BpjsKetenagakerjaan      *string    `json:"bpjs_ketenagakerjaan,omitempty"`
	BpjsKesehatan            *string    `json:"bpjs_kesehatan,omitempty"`
	BankName                 *string    `json:"bank_name,omitempty"`
	BankAccountNumber        *string    `json:"bank_account_number,omitempty"`
	BankAccountHolder        *string    `json:"bank_account_holder,omitempty"`
	BaseFacePhotoURL         *string    `json:"base_face_photo_url,omitempty"`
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
