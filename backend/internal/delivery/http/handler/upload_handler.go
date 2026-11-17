package handler

import (
	"fmt"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/salestracking/backend/internal/service"
)

type UploadHandler struct {
	uploadService service.UploadService
}

func NewUploadHandler(uploadService service.UploadService) *UploadHandler {
	return &UploadHandler{uploadService: uploadService}
}

type UploadApplicantDocumentsRequest struct {
	ApplicantName string                   `json:"applicant_name" binding:"required"`
	Phone         string                   `json:"phone" binding:"required"`
	Files         []service.FileUploadItem `json:"files"`
}

func (h *UploadHandler) UploadApplicantDocuments(c *gin.Context) {
	var req UploadApplicantDocumentsRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"success": false,
			"error":   "Nama pelamar, nomor telepon, dan data berkas diperlukan: " + err.Error(),
		})
		return
	}

	req.ApplicantName = strings.TrimSpace(req.ApplicantName)
	req.Phone = strings.TrimSpace(req.Phone)

	if req.ApplicantName == "" {
		c.JSON(http.StatusBadRequest, gin.H{
			"success": false,
			"error":   "Nama pelamar tidak boleh kosong",
		})
		return
	}

	// Determine host dynamically from request (works on LAN IP, localhost, or domain)
	scheme := "http"
	if c.Request.TLS != nil || c.GetHeader("X-Forwarded-Proto") == "https" {
		scheme = "https"
	}
	publicBaseURL := fmt.Sprintf("%s://%s", scheme, c.Request.Host)

	result, err := h.uploadService.SaveApplicantDocuments(req.ApplicantName, req.Phone, req.Files, publicBaseURL)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"success": false,
			"error":   "Gagal memproses berkas pelamar: " + err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, result)
}

