package handler

import (
	"fmt"
	"net/http"
	"os"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/joho/godotenv"
	"github.com/salestracking/backend/internal/service"
)

type EmailHandler struct {
	emailService service.EmailService
}

func NewEmailHandler(emailService service.EmailService) *EmailHandler {
	return &EmailHandler{emailService: emailService}
}

// GetNetworkInfo returns the machine's current LAN IP and reachable app URL
func (h *EmailHandler) GetNetworkInfo(c *gin.Context) {
	_ = godotenv.Overload("../.env")
	_ = godotenv.Overload(".env")

	lanIP := service.GetActiveLANIP()
	publicAppURL := os.Getenv("APP_PUBLIC_URL")
	if publicAppURL == "" || strings.Contains(publicAppURL, "localhost") || strings.Contains(publicAppURL, "127.0.0.1") || strings.Contains(publicAppURL, "192.168.0.108") {
		publicAppURL = fmt.Sprintf("http://%s:5173", lanIP)
	}
	publicAppURL = strings.TrimSuffix(publicAppURL, "/")

	c.JSON(http.StatusOK, gin.H{
		"success":     true,
		"lan_ip":      lanIP,
		"app_url":     publicAppURL,
		"port":        5173,
		"backend_url": fmt.Sprintf("http://%s:8080/api/v1", lanIP),
	})
}

type SendInviteRequest struct {
	ToEmail       string `json:"to_email" binding:"required"`
	ApplicantName string `json:"applicant_name"`
	JobTitle      string `json:"job_title"`
	InviteLink    string `json:"invite_link" binding:"required"`
}

func (h *EmailHandler) SendApplicantInvite(c *gin.Context) {
	var req SendInviteRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"success": false,
			"error":   "Email penerima dan tautan formulir wajib diisi",
		})
		return
	}

	req.ToEmail = strings.TrimSpace(req.ToEmail)
	if req.ToEmail == "" {
		c.JSON(http.StatusBadRequest, gin.H{
			"success": false,
			"error":   "Alamat email penerima tidak valid",
		})
		return
	}

	err := h.emailService.SendApplicantInviteEmail(req.ToEmail, req.ApplicantName, req.JobTitle, req.InviteLink)
	if err != nil {
		errStr := err.Error()
		isAppPasswordRequired := strings.Contains(errStr, "GMAIL_APP_PASSWORD_REQUIRED")

		c.JSON(http.StatusInternalServerError, gin.H{
			"success":            false,
			"error":              errStr,
			"needs_app_password": isAppPasswordRequired,
			"help_url":           "https://myaccount.google.com/apppasswords",
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": "Email undangan formulir pelamar berhasil dikirim ke " + req.ToEmail,
		"to":      req.ToEmail,
	})
}

