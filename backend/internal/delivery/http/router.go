package http

import (
	"time"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
	"github.com/salestracking/backend/config"
	"github.com/salestracking/backend/internal/delivery/http/handler"
	"github.com/salestracking/backend/internal/delivery/http/middleware"
	"github.com/salestracking/backend/internal/domain"
)

type RouterParams struct {
	Config          *config.Config
	AuthMiddleware  *middleware.AuthMiddleware
	AuthHandler     *handler.AuthHandler
	AttHandler      *handler.AttendanceHandler
	TxHandler       *handler.TransactionHandler
	DashHandler     *handler.DashboardHandler
	AdminHandler    *handler.AdminHandler
	VoipHandler     *handler.VoipHandler
	EmailHandler    *handler.EmailHandler
	UploadHandler   *handler.UploadHandler
	AssistantHandler *handler.AssistantHandler
}

func SetupRouter(p RouterParams) *gin.Engine {
	if p.Config.AppEnv == "production" {
		gin.SetMode(gin.ReleaseMode)
	}

	r := gin.New()
	r.Use(gin.Recovery())
	r.Use(gin.Logger())

	// Configure CORS (Permissive for local development & Android devices/emulators)
	corsConfig := cors.Config{
		AllowOriginFunc: func(origin string) bool {
			return true
		},
		AllowMethods:     []string{"GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"},
		AllowHeaders:     []string{"Origin", "Content-Type", "Accept", "Authorization", "X-Idempotency-Key"},
		ExposeHeaders:    []string{"Content-Length", "X-Idempotency-Key"},
		AllowCredentials: true,
		MaxAge:           12 * time.Hour,
	}
	r.Use(cors.New(corsConfig))

	// Serve Static Uploads (Applicant documents, CVs, photos)
	r.Static("/uploads", "./uploads")

	// Health check endpoint
	r.GET("/health", func(c *gin.Context) {
		c.JSON(200, gin.H{
			"status":    "healthy",
			"app":       p.Config.AppName,
			"timestamp": time.Now().Format(time.RFC3339),
		})
	})

	api := r.Group("/api/v1")
	{
		// Public Configurations (IT helpdesk contacts, holidays)
		api.GET("/config/public", p.AdminHandler.GetPublicConfigs)

		// Email & MPP Invitation Endpoints (Direct Automated Email via Gmail SMTP)
		if p.EmailHandler != nil {
			api.GET("/mpp/network-info", p.EmailHandler.GetNetworkInfo)
			api.POST("/mpp/send-invite-email", p.EmailHandler.SendApplicantInvite)
			api.POST("/email/send-invite", p.EmailHandler.SendApplicantInvite)
		}

		// Candidate Documents Upload & Google Drive Integration
		if p.UploadHandler != nil {
			api.POST("/mpp/upload-applicant-documents", p.UploadHandler.UploadApplicantDocuments)
		}

		// VoIP Calling Endpoints (Direct Backend Calling Process to 147.139.176.214)
		if p.VoipHandler != nil {
			voipGroup := api.Group("/voip")
			{
				voipGroup.GET("/server-status", p.VoipHandler.GetServerStatus)
				voipGroup.POST("/call", p.VoipHandler.InitiateCall)
				voipGroup.GET("/call/:call_id", p.VoipHandler.GetCallStatus)
				voipGroup.POST("/hangup", p.VoipHandler.HangupCall)
				voipGroup.POST("/dtmf", p.VoipHandler.SendDTMF)
			}
		}

		// Virtual Assistant Endpoints (Interactive AI & Database Context Analyzer)
		if p.AssistantHandler != nil {
			assistantGroup := api.Group("/assistant")
			{
				assistantGroup.GET("/status", p.AssistantHandler.HandleStatus)
				assistantGroup.POST("/chat", p.AssistantHandler.HandleChat)
			}
		}

		// Authenticated Routes
		authGroup := api.Group("")
		authGroup.Use(p.AuthMiddleware.Authenticate())
		{
			// Auth Profile & Utilities
			authGroup.GET("/auth/me", p.AuthHandler.GetMe)
			authGroup.PUT("/auth/change-password", p.AuthHandler.ChangePassword)

			// Catalog
			authGroup.GET("/products/active", p.TxHandler.GetActiveProducts)

			// Attendance Module (Sales)
			attendanceGroup := authGroup.Group("/attendance")
			{
				attendanceGroup.POST("/check-in", p.AttHandler.CheckIn)
				attendanceGroup.GET("/history", p.AttHandler.GetHistory)
			}

			// Transaction Module (Sales)
			txGroup := authGroup.Group("")
			txGroup.Use(middleware.IdempotencyMiddleware())
			{
				txGroup.POST("/transactions/sell-out", p.TxHandler.SubmitSellOut)
				txGroup.POST("/sync/outbox", p.TxHandler.BatchSync)
			}

			// Dashboard Metrics
			authGroup.GET("/dashboard/metrics", p.DashHandler.GetMetrics)

			// Web Admin Only Routes (Role-Based Access Control)
			adminGroup := authGroup.Group("/admin")
			adminGroup.Use(p.AuthMiddleware.RequireRole(domain.RoleSuperAdmin, domain.RoleAdmin))
			{
				// User Management
				adminGroup.GET("/users", p.AdminHandler.ListUsers)
				adminGroup.POST("/users", p.AdminHandler.CreateUser)
				adminGroup.PUT("/users/:id", p.AdminHandler.UpdateUser)
				adminGroup.DELETE("/users/:id", p.AdminHandler.SoftDeleteUser)

				// Store Management & Assignment
				adminGroup.GET("/stores", p.AdminHandler.ListStores)
				adminGroup.POST("/stores", p.AdminHandler.CreateStore)
				adminGroup.POST("/assign-stores", p.AdminHandler.AssignStores)

				// Product & Variant Catalog
				adminGroup.GET("/categories", p.AdminHandler.ListCategories)
				adminGroup.POST("/categories", p.AdminHandler.CreateCategory)
				adminGroup.POST("/products", p.AdminHandler.CreateProduct)
				adminGroup.POST("/variants", p.AdminHandler.UpsertVariant)

				// Target Management & Reports
				adminGroup.POST("/targets", p.AdminHandler.SetTarget)
				adminGroup.GET("/reports/consolidated", p.AdminHandler.GetConsolidatedReport)

				// Global App Configurations & Cut-Off
				adminGroup.GET("/configs", p.AdminHandler.ListAllConfigs)
				adminGroup.PUT("/configs", p.AdminHandler.UpsertConfig)
				adminGroup.POST("/cut-offs", p.AdminHandler.SetCutOff)
			}
		}
	}

	return r
}
