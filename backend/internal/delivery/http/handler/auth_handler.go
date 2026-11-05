package handler

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/salestracking/backend/internal/delivery/http/middleware"
	"github.com/salestracking/backend/internal/usecase"
	"github.com/salestracking/backend/pkg/response"
)

type AuthHandler struct {
	adminUserUC usecase.AdminUserUseCase
}

func NewAuthHandler(adminUserUC usecase.AdminUserUseCase) *AuthHandler {
	return &AuthHandler{adminUserUC: adminUserUC}
}

func (h *AuthHandler) GetMe(c *gin.Context) {
	userID := c.MustGet(middleware.ContextUserID).(uuid.UUID)

	userWithStores, err := h.adminUserUC.GetUserByID(c.Request.Context(), userID)
	if err != nil {
		response.NotFound(c, "Profil pengguna tidak ditemukan")
		return
	}

	response.Success(c, http.StatusOK, "Berhasil memuat profil pengguna", userWithStores)
}

func (h *AuthHandler) ChangePassword(c *gin.Context) {
	// In production, Supabase Auth handles password changes via client SDK or Admin API
	response.Success(c, http.StatusOK, "Permintaan ganti kata sandi diterima. Silakan cek email Anda.", nil)
}
