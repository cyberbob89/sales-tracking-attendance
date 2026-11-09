package domain

import (
	"time"

	"github.com/google/uuid"
)

type PeriodType string

const (
	PeriodMonthly  PeriodType = "monthly"
	PeriodYearly   PeriodType = "yearly"
	PeriodPerClaim PeriodType = "per_claim"
	PeriodOnce     PeriodType = "once"
)

type ReimbursementStatus string

const (
	ReimbursementPending  ReimbursementStatus = "pending"
	ReimbursementApproved ReimbursementStatus = "approved"
	ReimbursementRejected ReimbursementStatus = "rejected"
)

type BenefitType struct {
	ID             uuid.UUID  `json:"id"`
	Code           string     `json:"code"`
	Name           string     `json:"name"`
	Description    string     `json:"description"`
	MaxAmount      float64    `json:"max_amount"`
	PeriodType     PeriodType `json:"period_type"`
	AllowedRoles   []string   `json:"allowed_roles"`
	IsActive          bool       `json:"is_active"`
	MinTenureYears    int        `json:"min_tenure_years"`
	MaxClaimsPerUser  int        `json:"max_claims_per_user"`
	IsRecurringTenure bool       `json:"is_recurring_tenure"`
	CreatedAt         time.Time  `json:"created_at"`
	UpdatedAt      time.Time  `json:"updated_at"`
}

type Reimbursement struct {
	ID                   uuid.UUID           `json:"id"`
	UserID               uuid.UUID           `json:"user_id"`
	BenefitTypeID        uuid.UUID           `json:"benefit_type_id"`
	ClaimDate            string              `json:"claim_date"`
	Amount               float64             `json:"amount"`
	Description          string              `json:"description"`
	ReceiptURL           *string             `json:"receipt_url,omitempty"`
	Status               ReimbursementStatus `json:"status"`
	DesignatedApproverID *uuid.UUID          `json:"designated_approver_id,omitempty"`
	ApprovedBy           *uuid.UUID          `json:"approved_by,omitempty"`
	ApprovedAt           *time.Time          `json:"approved_at,omitempty"`
	RejectionReason      *string             `json:"rejection_reason,omitempty"`
	CreatedAt            time.Time           `json:"created_at"`
	UpdatedAt            time.Time           `json:"updated_at"`

	// Relations
	User        *UserProfile `json:"user,omitempty"`
	BenefitType *BenefitType `json:"benefit_type,omitempty"`
	Approver    *UserProfile `json:"approver,omitempty"`
}
