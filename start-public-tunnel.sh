#!/bin/bash
# Sales Tracking & Attendance - Public Cloudflare Tunnel Launcher
# This script creates a free, secure public HTTPS tunnel to port 5173
# so applicant invitations can be opened on smartphones from anywhere in the world (4G/5G).

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BIN_PATH="$SCRIPT_DIR/bin/cloudflared"

if [ ! -f "$BIN_PATH" ]; then
  echo "Mengunduh binary cloudflared..."
  mkdir -p "$SCRIPT_DIR/bin"
  curl -L -s -o /tmp/cf.tgz https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-darwin-arm64.tgz
  tar -xzf /tmp/cf.tgz -C "$SCRIPT_DIR/bin/"
  chmod +x "$BIN_PATH"
fi

echo "=========================================================="
echo "🚀 Membuka Terowongan Publik Cloudflare (Port 5173)..."
echo "Tautan publik HTTPS (contoh: https://xxxx.trycloudflare.com) akan muncul di bawah."
echo "Salin tautan tersebut ke menu 'Domain Tautan' di formulir MPP Web Admin."
echo "=========================================================="

"$BIN_PATH" tunnel --url http://localhost:5173

