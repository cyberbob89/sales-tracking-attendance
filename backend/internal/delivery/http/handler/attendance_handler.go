package handler

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/salestracking/backend/internal/delivery/http/middleware"
	"github.com/salestracking/backend/internal/domain"
	"github.com/salestracking/backend/internal/usecase"
	"github.com/salestracking/backend/pkg/response"
)

type AttendanceHandler struct {
	attUC usecase.AttendanceUseCase
}

func NewAttendanceHandler(attUC usecase.AttendanceUseCase) *AttendanceHandler {
	return &AttendanceHandler{attUC: attUC}
}

type CheckInRequest struct {
	Status    domain.AttendanceStatus `json:"status"` // hadir, off, training
	Latitude  *float64                `json:"latitude"`
	Longitude *float64                `json:"longitude"`
	Notes     string                  `json:"notes"`
}

func (h *AttendanceHandler) CheckIn(c *gin.Context) {
	userID := c.MustGet(middleware.ContextUserID).(uuid.UUID)

	var req CheckInRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		// Default to status hadir if empty
		req.Status = domain.StatusHadir
	}

	att, err := h.attUC.CheckIn(c.Request.Context(), userID, req.Status, req.Latitude, req.Longitude, req.Notes)
	if err != nil {
		response.BadRequest(c, err.Error(), nil)
		return
	}

	response.Success(c, http.StatusOK, "Check-in harian berhasil disimpan", att)
}

func (h *AttendanceHandler) GetHistory(c *gin.Context) {
	userID := c.MustGet(middleware.ContextUserID).(uuid.UUID)
	startDate := c.Query("start_date")
	endDate := c.Query("end_date")

	history, err := h.attUC.GetHistory(c.Request.Context(), userID, startDate, endDate)
	if err != nil {
		response.InternalServerError(c, "Gagal memuat riwayat absensi", err.Error())
		return
	}

	response.Success(c, http.StatusOK, "Berhasil memuat riwayat dan statistik absensi", history)
}
