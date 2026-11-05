.PHONY: help start mobile-start tunnel mobile-tunnel lan mobile-lan build-apk mobile-build-apk install clean

# ANSI Colors
CYAN   = \033[0;36m
GREEN  = \033[0;32m
YELLOW = \033[1;33m
MAGENTA= \033[0;35m
RESET  = \033[0m

# Local IP Mac Host
LOCAL_IP ?= 192.168.0.108

## help: Menampilkan daftar perintah yang tersedia di folder mobile
help:
	@printf "\n"
	@printf "$(CYAN)================================================================$(RESET)\n"
	@printf "$(GREEN)  SALES TRACKING MOBILE APP (EXPO REACT NATIVE) - MAKEFILE$(RESET)\n"
	@printf "$(CYAN)================================================================$(RESET)\n\n"
	@printf "$(YELLOW)Perintah Menjalankan Expo Dev Server:$(RESET)\n"
	@printf "  $(GREEN)make start$(RESET) / $(GREEN)make mobile-start$(RESET)   $(MAGENTA)[1]$(RESET) Jalankan Expo Go via LAN Wi-Fi (IP: $(LOCAL_IP))\n"
	@printf "  $(GREEN)make tunnel$(RESET) / $(GREEN)make mobile-tunnel$(RESET) $(MAGENTA)[2]$(RESET) Jalankan Expo Go via Tunnel Ngrok (Bebas Login)\n"
	@printf "  $(GREEN)make lan$(RESET) / $(GREEN)make mobile-lan$(RESET)       $(MAGENTA)[3]$(RESET) Sama dengan make start (Mode LAN)\n\n"
	@printf "$(YELLOW)Perintah Build & Setup:$(RESET)\n"
	@printf "  $(GREEN)make build-apk$(RESET) / $(GREEN)make mobile-build-apk$(RESET) Build file APK mandiri (Standalone) via EAS\n"
	@printf "  $(GREEN)make install$(RESET)                   Instalasi seluruh dependensi mobile\n"
	@printf "  $(GREEN)make clean$(RESET)                     Bersihkan cache bundler Expo\n\n"

## start / mobile-start: Jalankan Expo server mode LAN dengan IP Wi-Fi Mac
start:
	@printf "$(CYAN)==> Menjalankan Expo Go Mobile App (LAN Mode: $(LOCAL_IP):8081)...$(RESET)\n"
	REACT_NATIVE_PACKAGER_HOSTNAME=$(LOCAL_IP) npx expo start --lan -c

mobile-start: start

lan: start

mobile-lan: start

## tunnel / mobile-tunnel: Jalankan Expo server mode tunnel ngrok (bebas login akun Expo)
tunnel:
	@printf "$(CYAN)==> Menjalankan Expo Go Mobile App (Tunnel Ngrok Mode)...$(RESET)\n"
	npx expo start --tunnel ngrok -c

mobile-tunnel: tunnel

## build-apk / mobile-build-apk: Build standalone installer APK
build-apk:
	@printf "$(CYAN)==> Memulai build APK mandiri via EAS Build...$(RESET)\n"
	eas build -p android --profile preview

mobile-build-apk: build-apk

## install: Install dependencies
install:
	@printf "$(CYAN)==> Menginstall dependensi mobile...$(RESET)\n"
	npm install

## clean: Bersihkan cache Expo
clean:
	@printf "$(CYAN)==> Membersihkan cache Expo...$(RESET)\n"
	rm -rf .expo
	@printf "$(GREEN)✓ Cache Expo dibersihkan.$(RESET)\n"

