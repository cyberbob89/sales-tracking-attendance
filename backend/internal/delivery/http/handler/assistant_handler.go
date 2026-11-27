package handler

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/salestracking/backend/internal/delivery/http/middleware"
	"github.com/salestracking/backend/internal/service"
	"github.com/salestracking/backend/pkg/response"
)

type AssistantHandler struct {
	svc service.AssistantService
}

func NewAssistantHandler(svc service.AssistantService) *AssistantHandler {
	return &AssistantHandler{svc: svc}
}

// HandleChat processes chat questions from Web Admin or Mobile App
func (h *AssistantHandler) HandleChat(c *gin.Context) {
	var req service.AssistantChatRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.BadRequest(c, "Format pesan tidak valid: "+err.Error(), nil)
		return
	}

	// Extract contextual user data if available from token
	if val, exists := c.Get(middleware.ContextUserID); exists {
		if uid, ok := val.(uuid.UUID); ok {
			req.UserID = uid.String()
		}
	}
	if val, exists := c.Get(middleware.ContextRole); exists {
		if r, ok := val.(string); ok {
			req.Role = r
		}
	}

	resp, err := h.svc.Chat(c.Request.Context(), req)
	if err != nil {
		response.InternalServerError(c, "Gagal memproses pesan asisten: "+err.Error(), nil)
		return
	}

	response.Success(c, http.StatusOK, "Pesan asisten berhasil diproses", resp)
}

// HandleStatus returns virtual assistant capabilities and operational status
func (h *AssistantHandler) HandleStatus(c *gin.Context) {
	status, err := h.svc.GetStatus(c.Request.Context())
	if err != nil {
		response.InternalServerError(c, "Gagal memeriksa status asisten", nil)
		return
	}

	response.Success(c, http.StatusOK, "Status asisten berhasil diperoleh", status)
}
