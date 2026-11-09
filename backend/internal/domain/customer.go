package domain

import (
	"time"

	"github.com/google/uuid"
)

type CustomerStatus string

const (
	CustomerStatusProspect CustomerStatus = "prospect"
	CustomerStatusFollowUp CustomerStatus = "follow_up"
	CustomerStatusDeal     CustomerStatus = "deal"
	CustomerStatusRegular  CustomerStatus = "regular"
	CustomerStatusVIP      CustomerStatus = "vip"
)

type Customer struct {
	ID              uuid.UUID      `json:"id"`
	Name            string         `json:"name"`
	Phone           string         `json:"phone"`
	Address         string         `json:"address"`
	BirthPlace      *string        `json:"birth_place,omitempty"`
	BirthDate       *string        `json:"birth_date,omitempty"`
	Email           *string        `json:"email,omitempty"`
	Status          CustomerStatus `json:"status"`
	Notes           *string        `json:"notes,omitempty"`
	AssignedSalesID *uuid.UUID     `json:"assigned_sales_id,omitempty"`
	CreatedBy       *uuid.UUID     `json:"created_by,omitempty"`
	StoreID         *uuid.UUID     `json:"store_id,omitempty"`
	CreatedAt       time.Time      `json:"created_at"`
	UpdatedAt       time.Time      `json:"updated_at"`

	// Relational fields
	AssignedSales *UserProfile `json:"assigned_sales,omitempty"`
	Store         *Store       `json:"store,omitempty"`
}

type CustomerExperience struct {
	ID                uuid.UUID  `json:"id"`
	CustomerID        *uuid.UUID `json:"customer_id,omitempty"`
	CustomerName      string     `json:"customer_name"`
	SalesID           uuid.UUID  `json:"sales_id"`
	StoreID           *uuid.UUID `json:"store_id,omitempty"`
	ActivityDate      string     `json:"activity_date"`
	ExperienceType    string     `json:"experience_type"`
	Description       string     `json:"description"`
	CustomerResponse  *string    `json:"customer_response,omitempty"`
	SatisfactionLevel string     `json:"satisfaction_level"`
	PhotoURL          *string    `json:"photo_url,omitempty"`
	CreatedAt         time.Time  `json:"created_at"`
	UpdatedAt         time.Time  `json:"updated_at"`

	// Relational fields
	Customer *Customer    `json:"customer,omitempty"`
	Sales    *UserProfile `json:"sales,omitempty"`
	Store    *Store       `json:"store,omitempty"`
}

