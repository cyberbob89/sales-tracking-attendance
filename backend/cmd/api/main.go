package main

import (
	"context"
	"fmt"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/salestracking/backend/config"
	delivery "github.com/salestracking/backend/internal/delivery/http"
	"github.com/salestracking/backend/internal/delivery/http/handler"
	"github.com/salestracking/backend/internal/delivery/http/middleware"
	"github.com/salestracking/backend/internal/repository/postgres"
	"github.com/salestracking/backend/internal/repository/redis"
	"github.com/salestracking/backend/internal/scheduler"
	"github.com/salestracking/backend/internal/service"
	"github.com/salestracking/backend/internal/usecase"
)

func main() {
	// 1. Load Configurations
	cfg, err := config.LoadConfig()
	if err != nil {
		log.Fatalf("Failed to load configuration: %v", err)
	}

	ctx := context.Background()

	// 2. Initialize Database & Cache Layers
	pgPool, err := postgres.NewPostgresPool(ctx, cfg.DatabaseURL)
	if err != nil {
		log.Fatalf("Failed to initialize PostgreSQL pool: %v", err)
	}
	defer pgPool.Close()

	// Launch Annual Leave Renewal Scheduler (Every Dec 31 at 23:59:59)
	scheduler.StartAnnualLeaveScheduler(ctx, pgPool)

	redisClient, err := redis.NewRedisClient(ctx, cfg.RedisURL)
	if err != nil {
		log.Printf("Redis warning: %v", err)
	}

	// 3. Initialize Repositories
	cacheRepo := redis.NewCacheRepository(redisClient)
	idemRepo := redis.NewIdempotencyRepository(redisClient)

	userRepo := postgres.NewUserRepository(pgPool)
	storeRepo := postgres.NewStoreRepository(pgPool)
	productRepo := postgres.NewProductRepository(pgPool)
	attendanceRepo := postgres.NewAttendanceRepository(pgPool)
	transactionRepo := postgres.NewTransactionRepository(pgPool)
	targetRepo := postgres.NewTargetRepository(pgPool)
	configRepo := postgres.NewConfigRepository(pgPool)

	// 4. Initialize Use Cases
	attUC := usecase.NewAttendanceUseCase(attendanceRepo, cacheRepo)
	txUC := usecase.NewTransactionUseCase(transactionRepo, storeRepo, productRepo, configRepo, cacheRepo, idemRepo)
	syncUC := usecase.NewSyncUseCase(txUC)
	targetUC := usecase.NewTargetUseCase(targetRepo, cacheRepo)

	adminUserUC := usecase.NewAdminUserUseCase(userRepo, storeRepo, cacheRepo)
	adminStoreUC := usecase.NewAdminStoreUseCase(storeRepo, cacheRepo)
	adminProductUC := usecase.NewAdminProductUseCase(productRepo, cacheRepo)
	adminTargetUC := usecase.NewAdminTargetUseCase(targetRepo, transactionRepo, cacheRepo)
	adminConfigUC := usecase.NewAdminConfigUseCase(configRepo, cacheRepo)

	// 5. Initialize Handlers & Middlewares
	authMiddleware := middleware.NewAuthMiddleware(cfg.SupabaseJWTSecret, userRepo)
	authHandler := handler.NewAuthHandler(adminUserUC)
	attHandler := handler.NewAttendanceHandler(attUC)
	txHandler := handler.NewTransactionHandler(txUC, syncUC)
	dashHandler := handler.NewDashboardHandler(targetUC)
	adminHandler := handler.NewAdminHandler(adminUserUC, adminStoreUC, adminProductUC, adminTargetUC, adminConfigUC)
	voipHandler := handler.NewVoipHandler(cfg)
	emailService := service.NewEmailService(cfg)
	emailHandler := handler.NewEmailHandler(emailService)
	uploadService := service.NewUploadService(cfg)
	uploadHandler := handler.NewUploadHandler(uploadService)
	assistantService := service.NewAssistantService(cfg, pgPool)
	assistantHandler := handler.NewAssistantHandler(assistantService)

	// 6. Setup Router
	router := delivery.SetupRouter(delivery.RouterParams{
		Config:           cfg,
		AuthMiddleware:   authMiddleware,
		AuthHandler:      authHandler,
		AttHandler:       attHandler,
		TxHandler:        txHandler,
		DashHandler:      dashHandler,
		AdminHandler:     adminHandler,
		VoipHandler:      voipHandler,
		EmailHandler:     emailHandler,
		UploadHandler:    uploadHandler,
		AssistantHandler: assistantHandler,
	})

	server := &http.Server{
		Addr:         ":" + cfg.AppPort,
		Handler:      router,
		ReadTimeout:  15 * time.Second,
		WriteTimeout: 15 * time.Second,
		IdleTimeout:  60 * time.Second,
	}

	// Graceful shutdown channel
	go func() {
		fmt.Printf("🚀 %s running on port %s (%s)\n", cfg.AppName, cfg.AppPort, cfg.AppEnv)
		if err := server.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Fatalf("Server startup failed: %v", err)
		}
	}()

	quit := make(chan os.Signal, 1)
	signal.Notify(quit, syscall.SIGINT, syscall.SIGTERM)
	<-quit

	log.Println("Shutting down server gracefully...")
	shutdownCtx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	if err := server.Shutdown(shutdownCtx); err != nil {
		log.Fatalf("Server forced to shutdown: %v", err)
	}

	log.Println("Server exiting successfully.")
}
