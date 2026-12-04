.PHONY: help setup dev dev-andro dev-ios dev-all all docker-up docker-down docker-logs db-migrate db-seed db-rollback db-reset backend-run backend-build backend-test frontend-dev frontend-build android-open ios-open clean

# Variables
DB_USER ?= postgres
DB_PASSWORD ?= postgres
DB_NAME ?= salestracking
DB_PORT ?= 5432
DB_CONTAINER ?= salestracking_postgres
BACKEND_DIR = backend
FRONTEND_DIR = frontend
ANDROID_DIR = android
IOS_DIR = ios

# Path to ADB (fallback to default macOS SDK location if not in PATH)
ADB := $(shell which adb 2>/dev/null || echo "$$HOME/Library/Android/sdk/platform-tools/adb")

# ANSI Colors
CYAN   = \033[0;36m
GREEN  = \033[0;32m
YELLOW = \033[1;33m
MAGENTA= \033[0;35m
RESET  = \033[0m

## help: Menampilkan daftar perintah yang tersedia
help:
	@printf "\n"
	@printf "$(CYAN)================================================================$(RESET)\n"
	@printf "$(GREEN)  SALES TRACKING & ATTENDANCE SYSTEM - MAKEFILE WORKFLOW$(RESET)\n"
	@printf "$(CYAN)================================================================$(RESET)\n\n"
	@printf "$(YELLOW)Perintah Multi-Service Development (Dev Runners):$(RESET)\n"
	@printf "  $(GREEN)make dev$(RESET)              $(MAGENTA)[1]$(RESET) Jalankan Backend Go (8080) & Web Admin React (5173) bersamaan\n"
	@printf "  $(GREEN)make dev-andro$(RESET)        $(MAGENTA)[2]$(RESET) Jalankan Backend Go + Reverse Port ADB Android (localhost:8080)\n"
	@printf "  $(GREEN)make dev-ios$(RESET)          $(MAGENTA)[3]$(RESET) Jalankan Backend Go + Buka Proyek iOS di Xcode\n"
	@printf "  $(GREEN)make dev-all$(RESET)          $(MAGENTA)[4]$(RESET) Jalankan Backend Go, Web Admin, Expo Mobile, dan Android ADB Bridge\n\n"
	@printf "$(YELLOW)Perintah Setup & Lingkungan:$(RESET)\n"
	@printf "  $(GREEN)make setup$(RESET)            Inisialisasi file .env dan unduh seluruh dependensi\n"
	@printf "  $(GREEN)make docker-up$(RESET)        Menjalankan kontainer PostgreSQL & Redis\n"
	@printf "  $(GREEN)make docker-down$(RESET)      Menghentikan seluruh kontainer Docker\n"
	@printf "  $(GREEN)make docker-logs$(RESET)      Melihat streaming log dari kontainer Docker\n\n"
	@printf "$(YELLOW)Manajemen Database & Migrasi:$(RESET)\n"
	@printf "  $(GREEN)make db-migrate$(RESET)       Mengeksekusi migrasi DDL skema database (up)\n"
	@printf "  $(GREEN)make db-seed$(RESET)          Mengisi data awal master (seed data)\n"
	@printf "  $(GREEN)make db-rollback$(RESET)      Membatalkan seluruh skema database (down)\n"
	@printf "  $(GREEN)make db-reset$(RESET)         Reset database (rollback + migrate + seed)\n\n"
	@printf "$(YELLOW)Layanan Mandiri (Standalone Services):$(RESET)\n"
	@printf "  $(GREEN)make backend-run$(RESET)      Menjalankan server backend Go (port 8080)\n"
	@printf "  $(GREEN)make backend-build$(RESET)    Kompilasi binary backend ke backend/bin/api\n"
	@printf "  $(GREEN)make frontend-dev$(RESET)     Menjalankan server dev Web Admin (port 5173)\n"
	@printf "  $(GREEN)make android-open$(RESET)    Buka proyek Android di Android Studio\n"
	@printf "  $(GREEN)make ios-open$(RESET)        Buka proyek iOS di Xcode\n\n"
	@printf "$(YELLOW)Pembersihan:$(RESET)\n"
	@printf "  $(GREEN)make clean$(RESET)            Membersihkan file build & cache sementara\n\n"

# ==============================================================================
# MULTI-SERVICE DEV COMMANDS
# ==============================================================================

## dev: Menjalankan Backend Go (port 8080) dan Web Admin React (port 5173) secara bersamaan
dev:
	@printf "$(CYAN)================================================================$(RESET)\n"
	@printf "$(GREEN)  Starting Backend Go (Port 8080) & Web Admin React (Port 5173)$(RESET)\n"
	@printf "$(CYAN)================================================================$(RESET)\n"
	@printf "$(YELLOW)Tekan Ctrl+C untuk menghentikan kedua layanan sekaligus.$(RESET)\n\n"
	@trap 'kill 0' INT TERM EXIT; \
	(cd $(BACKEND_DIR) && go run cmd/api/main.go) & \
	(cd $(FRONTEND_DIR) && npm run dev) & \
	wait

## dev-andro: Menjalankan Backend Go dan menghubungkan port forwarding Android via ADB
dev-andro:
	@printf "$(CYAN)================================================================$(RESET)\n"
	@printf "$(GREEN)  Starting Backend Go & Android Mobile Development Environment$(RESET)\n"
	@printf "$(CYAN)================================================================$(RESET)\n"
	@if [ -x "$(ADB)" ]; then \
		printf "$(CYAN)==> Menghubungkan port forwarding ADB (localhost:8080)...$(RESET)\n"; \
		"$(ADB)" reverse tcp:8080 tcp:8080 2>/dev/null && printf "$(GREEN)✓ Port 8080 berhasil di-forward ke Android Emulator/Device!$(RESET)\n" || printf "$(YELLOW)! Tidak ada perangkat Android aktif terdeteksi lewat ADB. Server tetap berjalan.$(RESET)\n"; \
	fi
	@if [ -d "/Applications/Android Studio.app" ]; then \
		printf "$(CYAN)==> Membuka proyek di Android Studio...$(RESET)\n"; \
		open -a "Android Studio" $(ANDROID_DIR); \
	fi
	@printf "\n$(YELLOW)Menjalankan Backend Go API... Tekan Ctrl+C untuk berhenti.$(RESET)\n\n"
	cd $(BACKEND_DIR) && go run cmd/api/main.go

## dev-ios: Menjalankan Backend Go dan membuka proyek iOS di Xcode
dev-ios:
	@printf "$(CYAN)================================================================$(RESET)\n"
	@printf "$(GREEN)  Starting Backend Go & iOS Mobile Development Environment$(RESET)\n"
	@printf "$(CYAN)================================================================$(RESET)\n"
	@if [ -d "/Applications/Xcode.app" ]; then \
		printf "$(CYAN)==> Membuka folder proyek iOS di Xcode...$(RESET)\n"; \
		open -a Xcode $(IOS_DIR) 2>/dev/null || open $(IOS_DIR); \
	fi
	@printf "\n$(YELLOW)Menjalankan Backend Go API... Tekan Ctrl+C untuk berhenti.$(RESET)\n\n"
	cd $(BACKEND_DIR) && go run cmd/api/main.go

## dev-all: Menjalankan Backend Go, Web Admin React, Expo Mobile, dan ADB Port Forwarding sekaligus
all: dev-all
dev-all:
	@printf "$(CYAN)================================================================$(RESET)\n"
	@printf "$(GREEN)  Starting FULL STACK: Backend Go + Web Admin React + Expo Mobile$(RESET)\n"
	@printf "$(CYAN)================================================================$(RESET)\n"
	@if [ -x "$(ADB)" ]; then \
		"$(ADB)" reverse tcp:8080 tcp:8080 2>/dev/null && printf "$(GREEN)✓ Android ADB port 8080 reversed$(RESET)\n" || true; \
	fi
	@LAN_IP=$$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || echo "127.0.0.1"); \
	printf "$(GREEN)✓ Expo menggunakan LAN IP: $$LAN_IP$(RESET)\n"; \
	printf "$(YELLOW)Tekan Ctrl+C untuk menghentikan seluruh layanan.$(RESET)\n\n"; \
	trap 'kill 0' INT TERM EXIT; \
	(cd $(BACKEND_DIR) && go run cmd/api/main.go) & \
	(cd $(FRONTEND_DIR) && npm run dev) & \
	(cd mobile && REACT_NATIVE_PACKAGER_HOSTNAME=$$LAN_IP npx expo start --lan -c)

# ==============================================================================
# INDIVIDUAL SERVICE RUNNERS
# ==============================================================================

## backend-run: Jalankan server Go backend mandiri
backend-run:
	@printf "$(CYAN)==> Menjalankan Backend Go API Server...$(RESET)\n"
	cd $(BACKEND_DIR) && go run cmd/api/main.go

## backend-build: Kompilasi binary Go backend
backend-build:
	@printf "$(CYAN)==> Mengompilasi binary Backend Go...$(RESET)\n"
	mkdir -p $(BACKEND_DIR)/bin
	cd $(BACKEND_DIR) && go build -o bin/api cmd/api/main.go
	@printf "$(GREEN)✓ Binary berhasil dikompilasi ke $(BACKEND_DIR)/bin/api$(RESET)\n"

## backend-test: Jalankan pengujian backend
backend-test:
	@printf "$(CYAN)==> Menjalankan test Backend Go...$(RESET)\n"
	cd $(BACKEND_DIR) && go test -v ./...

## frontend-dev: Jalankan dev server React Vite mandiri
frontend-dev:
	@printf "$(CYAN)==> Menjalankan Frontend Web Admin dev server...$(RESET)\n"
	cd $(FRONTEND_DIR) && npm run dev

## frontend-build: Kompilasi bundle produksi frontend
frontend-build:
	@printf "$(CYAN)==> Membangun bundle produksi Frontend Web Admin...$(RESET)\n"
	cd $(FRONTEND_DIR) && npm run build
	@printf "$(GREEN)✓ Bundle produksi siap di $(FRONTEND_DIR)/dist/$(RESET)\n"

## ai-run: Menjalankan Python AI Intelligence Microservice (port 8000)
ai-run:
	@printf "$(CYAN)==> Menjalankan Python FastAPI AI Microservice (Port 8000)...$(RESET)\n"
	cd ai-service && ./venv/bin/python run.py

## ai-test: Menjalankan benchmark dan pengujian 500 skenario AI
ai-test:
	@printf "$(CYAN)==> Menjalankan Pengujian 500 Skenario AI Intelligence...$(RESET)\n"
	./ai-service/venv/bin/python ai-service/benchmark_500.py

## android-open: Buka proyek Android di Android Studio
android-open:
	@printf "$(CYAN)==> Membuka proyek di Android Studio...$(RESET)\n"
	open -a "Android Studio" $(ANDROID_DIR)

## ios-open: Buka proyek iOS di Xcode
ios-open:
	@printf "$(CYAN)==> Membuka proyek di Xcode...$(RESET)\n"
	open -a Xcode $(IOS_DIR) 2>/dev/null || open $(IOS_DIR)

## mobile-start: Jalankan Expo development server untuk Android/iOS
mobile-start:
	@printf "$(CYAN)==> Menjalankan Expo Go Mobile App dev server (LAN)...$(RESET)\n"
	@LAN_IP=$$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || echo "127.0.0.1"); \
	printf "$(GREEN)✓ Menggunakan LAN IP: $$LAN_IP$(RESET)\n"; \
	cd mobile && REACT_NATIVE_PACKAGER_HOSTNAME=$$LAN_IP npx expo start --lan -c

## mobile-tunnel: Jalankan Expo server dengan mode tunnel ngrok (tanpa perlu akun login)
mobile-tunnel:
	@printf "$(CYAN)==> Menjalankan Expo Go dengan tunnel ngrok...$(RESET)\n"
	cd mobile && npx expo start --tunnel ngrok -c

## mobile-build-apk: Build standalone installer APK via EAS Build
mobile-build-apk:
	@printf "$(CYAN)==> Memulai build APK mandiri via EAS...$(RESET)\n"
	cd mobile && eas build -p android --profile preview

# ==============================================================================
# SETUP & INFRASTRUCTURE
# ==============================================================================

## setup: Inisialisasi konfigurasi .env dan download dependencies
setup:
	@printf "$(CYAN)==> Menyiapkan file konfigurasi environment...$(RESET)\n"
	@if [ ! -f .env ]; then cp .env.example .env && printf "$(GREEN)✓ File .env dibuat dari .env.example$(RESET)\n"; else printf "$(YELLOW)! File .env sudah ada, dilewati.$(RESET)\n"; fi
	@printf "$(CYAN)==> Mengunduh dependensi Go backend...$(RESET)\n"
	cd $(BACKEND_DIR) && go mod download && go mod tidy
	@printf "$(CYAN)==> Mengunduh dependensi Frontend Web Admin...$(RESET)\n"
	cd $(FRONTEND_DIR) && npm install
	@printf "$(GREEN)✓ Setup dependensi selesai!$(RESET)\n"

## docker-up: Jalankan Postgres & Redis
docker-up:
	@printf "$(CYAN)==> Menjalankan kontainer database PostgreSQL & Redis...$(RESET)\n"
	docker compose up -d
	@printf "$(GREEN)✓ Kontainer aktif. PostgreSQL di port $(DB_PORT), Redis di port 6379.$(RESET)\n"

## docker-down: Hentikan kontainer
docker-down:
	@printf "$(CYAN)==> Menghentikan kontainer Docker...$(RESET)\n"
	docker compose down
	@printf "$(GREEN)✓ Kontainer dihentikan.$(RESET)\n"

## docker-logs: Lihat log kontainer
docker-logs:
	docker compose logs -f

# ==============================================================================
# DATABASE MIGRATIONS
# ==============================================================================

## db-migrate: Eksekusi skema database DDL awal
db-migrate:
	@printf "$(CYAN)==> Menerapkan migrasi DDL initial schema...$(RESET)\n"
	@docker exec -i $(DB_CONTAINER) psql -U $(DB_USER) -d $(DB_NAME) < $(BACKEND_DIR)/migrations/000001_initial_schema.up.sql || \
	psql -U $(DB_USER) -d $(DB_NAME) -h localhost -p $(DB_PORT) -f $(BACKEND_DIR)/migrations/000001_initial_schema.up.sql
	@printf "$(GREEN)✓ Migrasi skema database berhasil diterapkan!$(RESET)\n"

## db-seed: Injeksi data master awal
db-seed:
	@printf "$(CYAN)==> Menerapkan data awal (seed data)...$(RESET)\n"
	@docker exec -i $(DB_CONTAINER) psql -U $(DB_USER) -d $(DB_NAME) < $(BACKEND_DIR)/migrations/000002_seed_data.up.sql || \
	psql -U $(DB_USER) -d $(DB_NAME) -h localhost -p $(DB_PORT) -f $(BACKEND_DIR)/migrations/000002_seed_data.up.sql
	@printf "$(GREEN)✓ Data awal (Admin, Sales, Toko, Produk & Target) berhasil diinjeksi!$(RESET)\n"

## db-rollback: Rollback database
db-rollback:
	@printf "$(YELLOW)==> Membatalkan seluruh tabel skema database...$(RESET)\n"
	@docker exec -i $(DB_CONTAINER) psql -U $(DB_USER) -d $(DB_NAME) < $(BACKEND_DIR)/migrations/000001_initial_schema.down.sql || \
	psql -U $(DB_USER) -d $(DB_NAME) -h localhost -p $(DB_PORT) -f $(BACKEND_DIR)/migrations/000001_initial_schema.down.sql
	@printf "$(YELLOW)✓ Rollback database selesai.$(RESET)\n"

## db-reset: Reset dan seed ulang database
db-reset: db-rollback db-migrate db-seed
	@printf "$(GREEN)✓ Database berhasil di-reset dan diisi ulang data awal!$(RESET)\n"

## clean: Hapus binary dan artifact build
clean:
	@printf "$(CYAN)==> Membersihkan file build dan binary...$(RESET)\n"
	rm -rf $(BACKEND_DIR)/bin
	rm -rf $(FRONTEND_DIR)/dist
	@printf "$(GREEN)✓ Pembersihan selesai.$(RESET)\n"
