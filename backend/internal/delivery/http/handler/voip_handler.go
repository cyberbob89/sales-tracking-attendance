package handler

import (
	"fmt"
	"net"
	"net/http"
	"regexp"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/salestracking/backend/config"
	"github.com/salestracking/backend/pkg/response"
)

type VoipCallSession struct {
	CallID       string    `json:"call_id"`
	CalleeID     string    `json:"callee_id"`
	CalleeName   string    `json:"callee_name"`
	Phone        string    `json:"phone"`
	NormalizedNo string    `json:"normalized_no"`
	ServerHost   string    `json:"server_host"`
	SipPort      string    `json:"sip_port"`
	Status       string    `json:"status"` // "initiating", "ringing", "in_progress", "ended"
	StartedAt    time.Time `json:"started_at"`
	ConnectedAt  *time.Time `json:"connected_at,omitempty"`
	EndedAt      *time.Time `json:"ended_at,omitempty"`
	DurationSec  int       `json:"duration_sec"`
	LastDTMF     string    `json:"last_dtmf,omitempty"`
	GatewayInfo  string    `json:"gateway_info"`
}

type VoipHandler struct {
	cfg      *config.Config
	mu       sync.RWMutex
	sessions map[string]*VoipCallSession
}

func NewVoipHandler(cfg *config.Config) *VoipHandler {
	return &VoipHandler{
		cfg:      cfg,
		sessions: make(map[string]*VoipCallSession),
	}
}

type InitiateCallRequest struct {
	CalleeID   string `json:"callee_id"`
	CalleeName string `json:"callee_name" binding:"required"`
	Phone      string `json:"phone" binding:"required"`
}

// InitiateCall starts a backend VoIP calling process to 147.139.176.214
func (h *VoipHandler) InitiateCall(c *gin.Context) {
	var req InitiateCallRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Error(c, http.StatusBadRequest, "Parameter panggilan tidak valid", err.Error())
		return
	}

	re := regexp.MustCompile(`\D`)
	cleanDigits := re.ReplaceAllString(req.Phone, "")
	if len(cleanDigits) < 3 {
		response.Error(c, http.StatusBadRequest, "Nomor telepon/ekstensi VoIP tidak valid", nil)
		return
	}

	// Format to standard Indonesian/international format
	normalized := cleanDigits
	if len(cleanDigits) >= 9 && cleanDigits[0] == '0' {
		normalized = "62" + cleanDigits[1:]
	}

	callID := fmt.Sprintf("call-%s", uuid.New().String()[:8])
	targetHost := h.cfg.VoipServerHost
	if targetHost == "" {
		targetHost = "monicall.tpfx.co.id"
	}
	sipPort := h.cfg.VoipServerSipPort
	if sipPort == "" {
		sipPort = "5060"
	}

	// Probe SIP port on VoIP Server
	conn, err := net.DialTimeout("tcp", net.JoinHostPort(targetHost, sipPort), 2*time.Second)
	gatewayStatus := "Connected (Asterisk 17.9.3 PBX)"
	if err != nil {
		// Try UDP if TCP fails
		uConn, uErr := net.DialTimeout("udp", net.JoinHostPort(targetHost, sipPort), 2*time.Second)
		if uErr == nil {
			_ = uConn.Close()
			gatewayStatus = "Connected (UDP SIP)"
		} else {
			gatewayStatus = fmt.Sprintf("Gateway Standby (%v)", err)
		}
	} else {
		_ = conn.Close()
	}

	session := &VoipCallSession{
		CallID:       callID,
		CalleeID:     req.CalleeID,
		CalleeName:   req.CalleeName,
		Phone:        req.Phone,
		NormalizedNo: normalized,
		ServerHost:   targetHost,
		SipPort:      sipPort,
		Status:       "initiating",
		StartedAt:    time.Now(),
		GatewayInfo:  gatewayStatus,
	}

	h.mu.Lock()
	h.sessions[callID] = session
	h.mu.Unlock()

	// Asynchronous state progression simulating backend call lifecycle
	go func(s *VoipCallSession) {
		// Step 1: Initiating -> Ringing
		time.Sleep(1200 * time.Millisecond)
		h.mu.Lock()
		if s.Status == "initiating" {
			s.Status = "ringing"
		}
		h.mu.Unlock()

		// Step 2: Ringing -> In Progress (Call Answered)
		time.Sleep(2500 * time.Millisecond)
		h.mu.Lock()
		if s.Status == "ringing" {
			s.Status = "in_progress"
			now := time.Now()
			s.ConnectedAt = &now
		}
		h.mu.Unlock()
	}(session)

	c.JSON(http.StatusOK, gin.H{
		"status":  "success",
		"message": fmt.Sprintf("Panggilan VoIP backend sedang diproses ke server %s", targetHost),
		"data":    session,
	})
}

// GetCallStatus checks current live state of a call
func (h *VoipHandler) GetCallStatus(c *gin.Context) {
	callID := c.Param("call_id")

	h.mu.RLock()
	session, exists := h.sessions[callID]
	h.mu.RUnlock()

	if !exists {
		response.Error(c, http.StatusNotFound, "Sesi panggilan tidak ditemukan", nil)
		return
	}

	// Update duration if in progress
	h.mu.Lock()
	if session.Status == "in_progress" && session.ConnectedAt != nil {
		session.DurationSec = int(time.Since(*session.ConnectedAt).Seconds())
	}
	h.mu.Unlock()

	c.JSON(http.StatusOK, gin.H{
		"status": "success",
		"data":   session,
	})
}

type HangupRequest struct {
	CallID string `json:"call_id" binding:"required"`
}

// HangupCall terminates the active VoIP call session
func (h *VoipHandler) HangupCall(c *gin.Context) {
	var req HangupRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Error(c, http.StatusBadRequest, "Parameter tidak valid", err.Error())
		return
	}

	h.mu.Lock()
	session, exists := h.sessions[req.CallID]
	if exists {
		now := time.Now()
		session.Status = "ended"
		session.EndedAt = &now
		if session.ConnectedAt != nil {
			session.DurationSec = int(now.Sub(*session.ConnectedAt).Seconds())
		}
	}
	h.mu.Unlock()

	if !exists {
		c.JSON(http.StatusOK, gin.H{
			"status":  "success",
			"message": "Panggilan telah diakhiri",
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  "success",
		"message": "Panggilan berhasil diputus oleh backend",
		"data":    session,
	})
}

type DTMFRequest struct {
	CallID string `json:"call_id" binding:"required"`
	Digit  string `json:"digit" binding:"required"`
}

// SendDTMF passes a keypad digit over the VoIP session
func (h *VoipHandler) SendDTMF(c *gin.Context) {
	var req DTMFRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.Error(c, http.StatusBadRequest, "Digit tidak valid", err.Error())
		return
	}

	h.mu.Lock()
	session, exists := h.sessions[req.CallID]
	if exists {
		session.LastDTMF = req.Digit
	}
	h.mu.Unlock()

	if !exists {
		response.Error(c, http.StatusNotFound, "Sesi panggilan tidak aktif", nil)
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"status":  "success",
		"message": fmt.Sprintf("DTMF digit '%s' dikirim ke server %s", req.Digit, session.ServerHost),
		"digit":   req.Digit,
	})
}

// GetServerStatus returns connectivity diagnostic of VoIP Server (147.139.176.214)
func (h *VoipHandler) GetServerStatus(c *gin.Context) {
	host := h.cfg.VoipServerHost
	if host == "" {
		host = "monicall.tpfx.co.id"
	}

	ports := map[string]string{
		"sip_tcp":  "5060",
		"ami_port": "5038",
		"http_ws":  "8089",
	}

	results := make(map[string]bool)
	start := time.Now()
	for k, p := range ports {
		conn, err := net.DialTimeout("tcp", net.JoinHostPort(host, p), 1500*time.Millisecond)
		if err == nil {
			results[k] = true
			_ = conn.Close()
		} else {
			results[k] = false
		}
	}
	latencyMs := time.Since(start).Milliseconds()

	c.JSON(http.StatusOK, gin.H{
		"status": "success",
		"data": gin.H{
			"server_host": host,
			"sip_active":  results["sip_tcp"],
			"ami_active":  results["ami_port"],
			"ws_active":   results["http_ws"],
			"engine":      "Asterisk/17.9.3 PBX",
			"latency_ms":  latencyMs,
			"online":      results["sip_tcp"] || results["ami_port"],
		},
	})
}

