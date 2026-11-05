package handler

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/salestracking/backend/internal/delivery/http/middleware"
	"github.com/salestracking/backend/internal/usecase"
	"github.com/salestracking/backend/pkg/response"
)

type DashboardHandler struct {
	targetUC usecase.TargetUseCase
}

func NewDashboardHandler(targetUC usecase.TargetUseCase) *DashboardHandler {
	return &DashboardHandler{targetUC: targetUC}
}

func (h *DashboardHandler) GetMetrics(c *gin.Context) {
	userID := c.MustGet(middleware.ContextUserID).(uuid.UUID)

	metrics, err := h.targetUC.GetDashboardMetrics(c.Request.Context(), userID)
	if err != nil {
		response.InternalServerError(c, "Gagal menghitung metrik pencapaian target", err.Error())
		return
	}

	response.Success(c, http.StatusOK, "Berhasil memuat metrik realisasi dan target bulanan", metrics)
}
