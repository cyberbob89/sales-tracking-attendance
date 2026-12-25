package config

import (
	"os"
	"strings"

	"github.com/joho/godotenv"
)

type Config struct {
	AppEnv              string
	AppPort             string
	AppName             string
	DatabaseURL         string
	RedisURL            string
	SupabaseURL         string
	SupabaseAnonKey     string
	SupabaseServiceKey  string
	SupabaseJWTSecret   string
	CORSAllowedOrigins  []string
	VoipServerHost      string
	VoipServerSipPort   string
	VoipServerAmiPort   string
	VoipServerHttpPort  string
	SMTPHost            string
	SMTPPort            string
	SMTPUser            string
	SMTPPassword        string
	SMTPFromEmail       string
	SMTPFromName        string
	GeminiAPIKey        string
}

func LoadConfig() (*Config, error) {
	// Load .env if it exists, otherwise fall back to environment variables
	_ = godotenv.Load("../.env")
	_ = godotenv.Load(".env")

	corsEnv := getEnv("CORS_ALLOWED_ORIGINS", "http://localhost:5173,http://localhost:3000,http://127.0.0.1:5173")
	corsOrigins := strings.Split(corsEnv, ",")
	for i := range corsOrigins {
		corsOrigins[i] = strings.TrimSpace(corsOrigins[i])
	}

	cfg := &Config{
		AppEnv:             getEnv("APP_ENV", "development"),
		AppPort:            getEnv("APP_PORT", "8080"),
		AppName:            getEnv("APP_NAME", "Sales Tracking & Attendance API"),
		DatabaseURL:        getEnv("DATABASE_URL", "postgres://postgres:postgres@localhost:5432/salestracking?sslmode=disable"),
		RedisURL:           getEnv("REDIS_URL", "redis://localhost:6379"),
		SupabaseURL:        getEnv("SUPABASE_URL", ""),
		SupabaseAnonKey:    getEnv("SUPABASE_ANON_KEY", ""),
		SupabaseServiceKey: getEnv("SUPABASE_SERVICE_ROLE_KEY", ""),
		SupabaseJWTSecret:  getEnv("SUPABASE_JWT_SECRET", "super-secret-jwt-token-key-for-local-development-only"),
		CORSAllowedOrigins: corsOrigins,
		VoipServerHost:     getEnv("VOIP_SERVER_HOST", "monicall.tpfx.co.id"),
		VoipServerSipPort:  getEnv("VOIP_SERVER_SIP_PORT", "5060"),
		VoipServerAmiPort:  getEnv("VOIP_SERVER_AMI_PORT", "5038"),
		VoipServerHttpPort: getEnv("VOIP_SERVER_HTTP_PORT", "8089"),
		SMTPHost:           getEnv("SMTP_HOST", "smtp.gmail.com"),
		SMTPPort:           getEnv("SMTP_PORT", "587"),
		SMTPUser:           getEnv("SMTP_USER", "bob.bobs8919@gmail.com"),
		SMTPPassword:       getEnv("SMTP_PASSWORD", "Sandi208906*"),
		SMTPFromEmail:      getEnv("SMTP_FROM_EMAIL", "bob.bobs8919@gmail.com"),
		SMTPFromName:       getEnv("SMTP_FROM_NAME", "Tim HRD & Rekrutmen"),
		GeminiAPIKey:       getEnv("GEMINI_API_KEY", ""),
	}

	return cfg, nil
}

func getEnv(key, defaultVal string) string {
	if val, exists := os.LookupEnv(key); exists && strings.TrimSpace(val) != "" {
		return val
	}
	return defaultVal
}
