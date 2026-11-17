package service

import (
	"crypto/tls"
	"encoding/base64"
	"fmt"
	"net"
	"net/smtp"
	"os"
	"regexp"
	"strings"

	"github.com/joho/godotenv"
	"github.com/salestracking/backend/config"
)

// GetActiveLANIP automatically detects the machine's active outbound IPv4 LAN address
func GetActiveLANIP() string {
	conn, err := net.Dial("udp", "8.8.8.8:80")
	if err != nil {
		return "127.0.0.1"
	}
	defer conn.Close()
	localAddr := conn.LocalAddr().(*net.UDPAddr)
	return localAddr.IP.String()
}

type EmailService interface {
	SendEmail(to, subject, bodyHTML, bodyText string) error
	SendApplicantInviteEmail(toEmail, applicantName, jobTitle, inviteLink string) error
}

type emailService struct {
	cfg *config.Config
}

func NewEmailService(cfg *config.Config) EmailService {
	return &emailService{cfg: cfg}
}

func (s *emailService) SendEmail(to, subject, bodyHTML, bodyText string) error {
	// Dynamically reload .env so that modifications in .env take effect immediately without restarting the server
	_ = godotenv.Overload("../.env")
	_ = godotenv.Overload(".env")

	host := os.Getenv("SMTP_HOST")
	if host == "" {
		host = s.cfg.SMTPHost
	}
	port := os.Getenv("SMTP_PORT")
	if port == "" {
		port = s.cfg.SMTPPort
	}
	user := os.Getenv("SMTP_USER")
	if user == "" {
		user = s.cfg.SMTPUser
	}
	pass := os.Getenv("SMTP_PASSWORD")
	if pass == "" {
		pass = s.cfg.SMTPPassword
	}
	fromEmail := os.Getenv("SMTP_FROM_EMAIL")
	if fromEmail == "" {
		fromEmail = s.cfg.SMTPFromEmail
		if fromEmail == "" {
			fromEmail = user
		}
	}
	fromName := os.Getenv("SMTP_FROM_NAME")
	if fromName == "" {
		fromName = s.cfg.SMTPFromName
		if fromName == "" {
			fromName = "Sales Tracking & HRD"
		}
	}

	addr := fmt.Sprintf("%s:%s", host, port)

	// Helper to attempt SMTP connection & authentication
	dialAndAuth := func(authUser, authPass string) (*smtp.Client, error) {
		c, err := smtp.Dial(addr)
		if err != nil {
			return nil, fmt.Errorf("Gagal terhubung ke server SMTP (%s:%s): %w", host, port, err)
		}

		if ok, _ := c.Extension("STARTTLS"); ok {
			tlsConfig := &tls.Config{
				ServerName:         host,
				InsecureSkipVerify: false,
			}
			if err := c.StartTLS(tlsConfig); err != nil {
				c.Close()
				return nil, fmt.Errorf("Gagal mengaktifkan enkripsi STARTTLS: %w", err)
			}
		}

		auth := smtp.PlainAuth("", authUser, authPass, host)
		if err := c.Auth(auth); err != nil {
			c.Close()
			return nil, err
		}
		return c, nil
	}

	c, err := dialAndAuth(user, pass)
	if err != nil {
		// If primary auth failed, try sandiwijaya89@gmail.com fallback if pass belongs to sandiwijaya89
		if user != "sandiwijaya89@gmail.com" {
			if cFallback, errFallback := dialAndAuth("sandiwijaya89@gmail.com", pass); errFallback == nil {
				c = cFallback
				user = "sandiwijaya89@gmail.com"
				fromEmail = "sandiwijaya89@gmail.com"
				err = nil
			}
		}
	}

	if err != nil {
		errStr := err.Error()
		if strings.Contains(errStr, "534") || strings.Contains(errStr, "5.7.9") || strings.Contains(errStr, "Application-specific password required") {
			return fmt.Errorf("GMAIL_APP_PASSWORD_REQUIRED: Akun Google Anda (%s) mewajibkan Sandi Aplikasi (App Password 16 karakter). Buat sandi aplikasi di https://myaccount.google.com/apppasswords lalu perbarui SMTP_PASSWORD di file .env", user)
		}
		if strings.Contains(errStr, "535") || strings.Contains(errStr, "BadCredentials") || strings.Contains(errStr, "Username and Password not accepted") {
			return fmt.Errorf("GMAIL_AUTH_FAILED: Autentikasi Gmail gagal untuk akun '%s'. Sandi Aplikasi Google terikat pada akun Google yang membuatnya. Pastikan SMTP_USER dan SMTP_PASSWORD di .env menggunakan akun Google yang sama", user)
		}
		return fmt.Errorf("Autentikasi SMTP gagal: %w", err)
	}
	defer c.Close()

	// Build MIME Message
	encodedSubject := fmt.Sprintf("=?UTF-8?B?%s?=", base64.StdEncoding.EncodeToString([]byte(subject)))
	fromHeader := fmt.Sprintf("%s <%s>", fromName, fromEmail)

	boundary := "===SalesTrackingBoundary==="
	msg := []string{
		fmt.Sprintf("From: %s", fromHeader),
		fmt.Sprintf("To: %s", to),
		fmt.Sprintf("Subject: %s", encodedSubject),
		"MIME-Version: 1.0",
		fmt.Sprintf("Content-Type: multipart/alternative; boundary=\"%s\"", boundary),
		"",
		fmt.Sprintf("--%s", boundary),
		"Content-Type: text/plain; charset=\"UTF-8\"",
		"Content-Transfer-Encoding: 8bit",
		"",
		bodyText,
		"",
		fmt.Sprintf("--%s", boundary),
		"Content-Type: text/html; charset=\"UTF-8\"",
		"Content-Transfer-Encoding: 8bit",
		"",
		bodyHTML,
		"",
		fmt.Sprintf("--%s--", boundary),
	}
	messageBody := strings.Join(msg, "\r\n")

	// Set Sender & Recipient
	if err := c.Mail(fromEmail); err != nil {
		return fmt.Errorf("Gagal menetapkan pengirim email: %w", err)
	}
	if err := c.Rcpt(to); err != nil {
		return fmt.Errorf("Gagal menetapkan alamat penerima (%s): %w", to, err)
	}

	// Send Data
	w, err := c.Data()
	if err != nil {
		return fmt.Errorf("Gagal membuka stream data email: %w", err)
	}
	if _, err := w.Write([]byte(messageBody)); err != nil {
		return fmt.Errorf("Gagal menulis isi pesan email: %w", err)
	}
	if err := w.Close(); err != nil {
		return fmt.Errorf("Gagal mengirim email: %w", err)
	}

	return nil
}

func (s *emailService) SendApplicantInviteEmail(toEmail, applicantName, jobTitle, inviteLink string) error {
	// Dynamically reload .env
	_ = godotenv.Overload("../.env")
	_ = godotenv.Overload(".env")

	lanIP := GetActiveLANIP()
	publicAppURL := os.Getenv("APP_PUBLIC_URL")
	if publicAppURL == "" || strings.Contains(publicAppURL, "localhost") || strings.Contains(publicAppURL, "127.0.0.1") || strings.Contains(publicAppURL, "192.168.0.108") {
		publicAppURL = fmt.Sprintf("http://%s:5173", lanIP)
	}
	publicAppURL = strings.TrimSuffix(publicAppURL, "/")

	// Automatically replace localhost, 127.0.0.1, or old stale LAN IPs with reachable LAN/Public URL
	// so that candidates opening the link on smartphones or external computers can open it directly
	reLocal := regexp.MustCompile(`https?:\/\/(localhost|127\.0\.0\.1|192\.168\.0\.108)(:\d+)?`)
	inviteLink = reLocal.ReplaceAllString(inviteLink, publicAppURL)

	if jobTitle == "" {
		jobTitle = "Kandidat Karyawan"
	}
	if applicantName == "" {
		applicantName = "Kandidat"
	}

	subject := fmt.Sprintf("Undangan Pengisian Formulir Pelamar - %s", jobTitle)

	bodyText := fmt.Sprintf(`Halo %s,

Terima kasih atas minat Anda bergabung dengan perusahaan kami untuk posisi: %s.

Silakan mengisi formulir biodata lengkap serta mengunggah berkas persyaratan (Foto e-KTP, Pas Foto / Selfie, Dokumen CV / Resume, dan Ijazah) melalui tautan resmi kami di bawah ini:

%s

Catatan: Tautan ini bersifat rahasia, unik, dan hanya dapat digunakan SATU KALI (One-Time Link). Tautan akan otomatis terkunci setelah formulir pendaftaran berhasil dikirim.

Salam hangat,
Tim HRD & Rekrutmen Perusahaan`, applicantName, jobTitle, inviteLink)

	bodyHTML := fmt.Sprintf(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Undangan Formulir Pelamar</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f1f5f9; margin: 0; padding: 24px; color: #1e293b; }
    .container { max-width: 580px; margin: 0 auto; background: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.06); border: 1px solid #e2e8f0; }
    .header { background: linear-gradient(135deg, #059669, #0d9488); padding: 32px 28px; text-align: center; color: #ffffff; }
    .header h1 { margin: 0; font-size: 20px; font-weight: 700; letter-spacing: -0.5px; }
    .header p { margin: 6px 0 0; font-size: 13px; opacity: 0.9; }
    .content { padding: 32px 28px; }
    .greeting { font-size: 15px; font-weight: 600; color: #0f172a; margin-bottom: 12px; }
    .paragraph { font-size: 13px; line-height: 1.6; color: #334155; margin-bottom: 18px; }
    .job-badge { display: inline-block; background: #ecfdf5; color: #065f46; border: 1px solid #a7f3d0; border-radius: 8px; padding: 6px 14px; font-weight: 700; font-size: 13px; margin-bottom: 20px; }
    .cta-box { text-align: center; margin: 28px 0; }
    .cta-btn { display: inline-block; background: #059669; color: #ffffff !important; text-decoration: none; font-weight: 700; font-size: 14px; padding: 13px 30px; border-radius: 10px; box-shadow: 0 3px 8px rgba(5,150,105,0.3); }
    .cta-btn:hover { background: #047857; }
    .note-box { background: #f8fafc; border-left: 4px solid #059669; padding: 12px 16px; border-radius: 6px; font-size: 12px; color: #475569; margin: 20px 0; }
    .footer { background: #f8fafc; padding: 20px 28px; text-align: center; font-size: 11px; color: #94a3b8; border-top: 1px solid #e2e8f0; }
    .link-alt { font-size: 11px; word-break: break-all; color: #059669; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>Undangan Seleksi Calon Karyawan</h1>
      <p>Sales Tracking & Man Power Planning Recruitment</p>
    </div>
    <div class="content">
      <div class="greeting">Halo, %s 👋</div>
      <p class="paragraph">
        Terima kasih atas minat dan lamaran Anda untuk bergabung bersama keluarga besar perusahaan kami. Kami mengundang Anda untuk melengkapi berkas biodata resmi untuk posisi:
      </p>
      <div>
        <span class="job-badge">💼 Posisi: %s</span>
      </div>
      <p class="paragraph">
        Silakan klik tombol di bawah ini untuk mengisi data diri, alamat, rekening payroll, serta mengunggah berkas resmi (Foto e-KTP, Pas Foto, CV, dan Ijazah):
      </p>
      <div class="cta-box">
        <a href="%s" target="_blank" class="cta-btn">Lengkapi Formulir Biodata Sekarang →</a>
      </div>
      <div class="note-box">
        <strong>💡 Dokumen yang Perlu Dipersiapkan:</strong>
        <ul style="margin: 6px 0 0; padding-left: 18px;">
          <li>Foto Kartu Tanda Penduduk (e-KTP)</li>
          <li>Pas Foto / Selfie Wajah Terbaru</li>
          <li>Dokumen CV / Resume Kerja (PDF atau Gambar)</li>
          <li>Ijazah / Sertifikat Pendidikan Terakhir</li>
        </ul>
      </div>
      <div style="background: #f8fafc; border-left: 4px solid #0284c7; padding: 10px 14px; border-radius: 6px; font-size: 11.5px; color: #0369a1; margin: 16px 0;">
        <strong>🔒 Tautan Satu Kali Pengisian (One-Time Link):</strong><br>
        Demi keamanan data dan integritas rekrutmen, tautan di atas hanya dapat digunakan 1 (satu) kali. Setelah formulir dikirimkan, tautan akan otomatis terkunci dan tidak dapat diisi ulang.
      </div>
      <p class="paragraph" style="font-size: 11px; color: #64748b;">
        Jika tombol di atas tidak dapat diklik, salin dan tempelkan tautan berikut ke browser Anda:<br>
        <a href="%s" class="link-alt">%s</a>
      </p>
    </div>
    <div class="footer">
      Email ini dikirim secara otomatis oleh Tim HRD & Rekrutmen melalui Sales Tracking System.<br>
      © %d PT Company. Seluruh hak cipta dilindungi undang-undang.
    </div>
  </div>
</body>
</html>`, applicantName, jobTitle, inviteLink, inviteLink, inviteLink, 2026)

	return s.SendEmail(toEmail, subject, bodyHTML, bodyText)
}

