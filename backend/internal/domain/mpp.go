package domain

import (
	"time"

	"github.com/google/uuid"
)

// JobOpening represents a job opening / vacancy in Man Power Planning (MPP)
type JobOpening struct {
	ID             uuid.UUID `json:"id" db:"id"`
	JobTitle       string    `json:"job_title" db:"job_title"`
	HierarchyLevel string    `json:"hierarchy_level" db:"hierarchy_level"`
	Quota          int       `json:"quota" db:"quota"`
	StartDate      string    `json:"start_date" db:"start_date"`
	EndDate        string    `json:"end_date" db:"end_date"`
	Status         string    `json:"status" db:"status"` // 'open', 'closed', 'draft'
	Department     string    `json:"department" db:"department"`
	Description    *string   `json:"description,omitempty" db:"description"`
	Requirements   *string   `json:"requirements,omitempty" db:"requirements"`
	ApplicantCount int       `json:"applicant_count,omitempty"`
	AcceptedCount  int       `json:"accepted_count,omitempty"`
	CreatedAt      time.Time `json:"created_at" db:"created_at"`
	UpdatedAt      time.Time `json:"updated_at" db:"updated_at"`
}

// Applicant represents a candidate applying to a company vacancy
type Applicant struct {
	ID               uuid.UUID  `json:"id" db:"id"`
	JobID            *uuid.UUID `json:"job_id,omitempty" db:"job_id"`
	JobTitle         *string    `json:"job_title,omitempty"`
	HierarchyLevel   *string    `json:"hierarchy_level,omitempty"`
	FullName         string     `json:"full_name" db:"full_name"`
	Email            string     `json:"email" db:"email"`
	Phone            string     `json:"phone" db:"phone"`
	InvitationToken  *string    `json:"invitation_token,omitempty" db:"invitation_token"`
	InvitationStatus string     `json:"invitation_status" db:"invitation_status"` // 'not_invited', 'invited', 'submitted'
	InvitationSentAt *time.Time `json:"invitation_sent_at,omitempty" db:"invitation_sent_at"`
	Status           string     `json:"status" db:"status"` // 'invited', 'submitted', 'screening', 'interview', 'accepted', 'rejected'
	Notes            *string    `json:"notes,omitempty" db:"notes"`

	// 21 Personal Information Fields (identical to UserProfile)
	Nik                      *string `json:"nik,omitempty" db:"nik"`
	BirthPlace               *string `json:"birth_place,omitempty" db:"birth_place"`
	BirthDate                *string `json:"birth_date,omitempty" db:"birth_date"`
	Gender                   *string `json:"gender,omitempty" db:"gender"`
	Religion                 *string `json:"religion,omitempty" db:"religion"`
	MaritalStatus            *string `json:"marital_status,omitempty" db:"marital_status"`
	BloodType                *string `json:"blood_type,omitempty" db:"blood_type"`
	LastEducation            *string `json:"last_education,omitempty" db:"last_education"`
	Major                    *string `json:"major,omitempty" db:"major"`
	KtpAddress               *string `json:"ktp_address,omitempty" db:"ktp_address"`
	DomicileAddress          *string `json:"domicile_address,omitempty" db:"domicile_address"`
	PostalCode               *string `json:"postal_code,omitempty" db:"postal_code"`
	EmergencyContactName     *string `json:"emergency_contact_name,omitempty" db:"emergency_contact_name"`
	EmergencyContactPhone    *string `json:"emergency_contact_phone,omitempty" db:"emergency_contact_phone"`
	EmergencyContactRelation *string `json:"emergency_contact_relation,omitempty" db:"emergency_contact_relation"`
	Npwp                     *string `json:"npwp,omitempty" db:"npwp"`
	BpjsKetenagakerjaan      *string `json:"bpjs_ketenagakerjaan,omitempty" db:"bpjs_ketenagakerjaan"`
	BpjsKesehatan            *string `json:"bpjs_kesehatan,omitempty" db:"bpjs_kesehatan"`
	BankName                 *string `json:"bank_name,omitempty" db:"bank_name"`
	BankAccountNumber        *string `json:"bank_account_number,omitempty" db:"bank_account_number"`
	BankAccountHolder        *string `json:"bank_account_holder,omitempty" db:"bank_account_holder"`

	// Transition to User Profile
	HiredUserID *uuid.UUID `json:"hired_user_id,omitempty" db:"hired_user_id"`
	HiredAt     *time.Time `json:"hired_at,omitempty" db:"hired_at"`
	HiredRole   *string    `json:"hired_role,omitempty" db:"hired_role"`

	CreatedAt time.Time `json:"created_at" db:"created_at"`
	UpdatedAt time.Time `json:"updated_at" db:"updated_at"`
}

// HireApplicantRequest represents the payload to transition an applicant into an active employee user
type HireApplicantRequest struct {
	ApplicantID uuid.UUID `json:"applicant_id" binding:"required"`
	Role        string    `json:"role" binding:"required"` // 'sales', 'team_leader', 'admin'
	StoreIDs    []string  `json:"store_ids"`
	Password    string    `json:"password"`
}

// InviteApplicantRequest represents the payload to invite a candidate to fill out their biodata
type InviteApplicantRequest struct {
	JobID    uuid.UUID `json:"job_id" binding:"required"`
	FullName string    `json:"full_name" binding:"required"`
	Email    string    `json:"email" binding:"required,email"`
	Phone    string    `json:"phone"`
}

