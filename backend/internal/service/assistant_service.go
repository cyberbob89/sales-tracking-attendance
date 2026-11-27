package service

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/salestracking/backend/config"
)

type ChatMessage struct {
	Role    string `json:"role"`    // "user" or "assistant"
	Content string `json:"content"`
}

type AssistantChatRequest struct {
	Message string        `json:"message"`
	History []ChatMessage `json:"history,omitempty"`
	UserID  string        `json:"user_id,omitempty"`
	Role    string        `json:"role,omitempty"`
	Name    string        `json:"name,omitempty"`
}

type AssistantChatResponse struct {
	Reply        string                 `json:"reply"`
	Source       string                 `json:"source"` // "database", "gemini_ai", "knowledge_base"
	Intent       string                 `json:"intent,omitempty"`
	SuggestedQns []string               `json:"suggested_questions,omitempty"`
	Metadata     map[string]interface{} `json:"metadata,omitempty"`
}

type AssistantStatusResponse struct {
	IsActive          bool     `json:"is_active"`
	HasGeminiKey      bool     `json:"has_gemini_key"`
	Capabilities      []string `json:"capabilities"`
	SuggestedPrompts  []string `json:"suggested_prompts"`
}

type AssistantService interface {
	Chat(ctx context.Context, req AssistantChatRequest) (*AssistantChatResponse, error)
	GetStatus(ctx context.Context) (*AssistantStatusResponse, error)
}

type assistantService struct {
	cfg        *config.Config
	pool       *pgxpool.Pool
	httpClient *http.Client
}

func NewAssistantService(cfg *config.Config, pool *pgxpool.Pool) AssistantService {
	return &assistantService{
		cfg:  cfg,
		pool: pool,
		httpClient: &http.Client{
			Timeout: 25 * time.Second,
		},
	}
}

func (s *assistantService) GetStatus(ctx context.Context) (*AssistantStatusResponse, error) {
	hasGemini := strings.TrimSpace(s.cfg.GeminiAPIKey) != ""
	return &AssistantStatusResponse{
		IsActive:     true,
		HasGeminiKey: hasGemini,
		Capabilities: []string{
			"Pencarian Omset & Performa Sales Perorangan (contoh: Berapa omset Isna, Budi, Agi, Imam, dll)",
			"Peringkat & Leaderboard Top Sales (sales dengan omset tertinggi)",
			"Pencarian Penempatan Toko & Sales (contoh: Grand Indonesia, GI, Watsons, Guardian, dll)",
			"Informasi Omset Toko Tertentu (contoh: Omset Sahid Sudirman Centre, Bassura Mall, dll)",
			"Informasi Channel Ritel & Team Leader (Century, Sociolla, Watsons, Guardian, General Trade)",
			"Monitoring Kehadiran & Absensi Hari Ini",
			"Informasi Target Penjualan & Omset Toko",
			"Program Produk Fokus & Ketentuan Maksimal Insentif",
			"Informasi Pengajuan Cuti & Saldo Cuti",
			"Konsultasi Tips & Strategi Penjualan Ritel / General AI",
		},
		SuggestedPrompts: []string{
			"Berapa omset Isna bulan ini?",
			"Siapa yang saat ini ditempatkan di Grand Indonesia?",
			"Siapa sales dengan omset tertinggi bulan ini?",
			"Berapa omset toko Sahid Sudirman Centre?",
			"Apa saja produk fokus dan ketentuan insentifnya?",
		},
	}, nil
}

func (s *assistantService) Chat(ctx context.Context, req AssistantChatRequest) (*AssistantChatResponse, error) {
	msg := strings.TrimSpace(req.Message)
	if msg == "" {
		return &AssistantChatResponse{
			Reply:  "Halo! Ada yang bisa saya bantu terkait omset sales, penempatan toko, absensi, target penjualan, atau tips ritel?",
			Source: "knowledge_base",
			SuggestedQns: []string{
				"Berapa omset Isna bulan ini?",
				"Siapa yang saat ini ditempatkan di Grand Indonesia?",
				"Siapa sales dengan omset tertinggi bulan ini?",
			},
		}, nil
	}

	lower := strings.ToLower(msg)

	// 1. Check Sales Ranking / Leaderboard Query (e.g. "top sales", "omset tertinggi", "peringkat sales")
	if isSalesRankingQuery(lower) {
		resp, handled, err := s.handleSalesRankingQuery(ctx)
		if err != nil {
			fmt.Printf("[assistant] handleSalesRankingQuery error: %v\n", err)
		}
		if err == nil && handled {
			return resp, nil
		}
	}

	// 2. Check Specific Sales Person Omset & Performance Query (e.g. "berapa omset isna", "omset budi", "penjualan agi")
	personName := extractSalesPersonName(lower)
	if personName != "" && isPersonPerformanceQuery(lower) {
		resp, handled, err := s.handleSalesPersonPerformanceQuery(ctx, personName, lower)
		if err != nil {
			fmt.Printf("[assistant] handleSalesPersonPerformanceQuery error: %v\n", err)
		}
		if err == nil && handled {
			return resp, nil
		}
	}

	// 3. Check Specific Sales Person Attendance Query (e.g. "apakah isna hadir", "isna sudah absen belum")
	if personName != "" && isAttendanceQuery(lower) {
		resp, handled, err := s.handlePersonAttendanceQuery(ctx, personName)
		if err != nil {
			fmt.Printf("[assistant] handlePersonAttendanceQuery error: %v\n", err)
		}
		if err == nil && handled {
			return resp, nil
		}
	}

	// 4. Check Store-Specific Omset Query (e.g. "omset toko sahid sudirman", "omset grand indonesia", "omset bassura")
	storeNameMatch := extractStoreNameMatch(lower)
	if storeNameMatch != "" && strings.Contains(lower, "omset") {
		resp, handled, err := s.handleStoreOmsetQuery(ctx, storeNameMatch)
		if err != nil {
			fmt.Printf("[assistant] handleStoreOmsetQuery error: %v\n", err)
		}
		if err == nil && handled {
			return resp, nil
		}
	}

	// 5. Check Focus Products & Incentives Queries (High Priority)
	if isFocusProductQuery(lower) {
		resp, handled, err := s.handleFocusProductQuery(ctx)
		if err != nil {
			fmt.Printf("[assistant] handleFocusProductQuery error: %v\n", err)
		}
		if err == nil && handled {
			return resp, nil
		}
	}

	// 6. Check General Attendance Queries (e.g., "absen hari ini", "kehadiran sales")
	if isAttendanceQuery(lower) {
		resp, handled, err := s.handleAttendanceQuery(ctx, lower)
		if err != nil {
			fmt.Printf("[assistant] handleAttendanceQuery error: %v\n", err)
		}
		if err == nil && handled {
			return resp, nil
		}
	}

	// 7. Check Store Placement Queries (e.g., "Sahid Sudirman", "Grand Indonesia", "siapa yang ditempatkan di...", "penempatan toko")
	if isStorePlacementQuery(lower) {
		resp, handled, err := s.handleStorePlacementQuery(ctx, lower, msg)
		if err != nil {
			fmt.Printf("[assistant] handleStorePlacementQuery error: %v\n", err)
		}
		if err == nil && handled {
			return resp, nil
		}
	}

	// 8. Check Retail Channels & Team Leaders Queries
	if isRetailChannelQuery(lower) {
		resp, handled, err := s.handleRetailChannelQuery(ctx)
		if err != nil {
			fmt.Printf("[assistant] handleRetailChannelQuery error: %v\n", err)
		}
		if err == nil && handled {
			return resp, nil
		}
	}

	// 9. Check General Sales Target Queries
	if isTargetQuery(lower) {
		resp, handled, err := s.handleTargetQuery(ctx, lower)
		if err == nil && handled {
			return resp, nil
		}
	}

	// 10. Check Leave / Cuti Queries
	if isLeaveQuery(lower) {
		resp, handled, err := s.handleLeaveQuery(ctx, req.UserID)
		if err == nil && handled {
			return resp, nil
		}
	}

	// 11. General Knowledge / External AI Query
	// If Gemini API Key is configured, query Gemini
	if strings.TrimSpace(s.cfg.GeminiAPIKey) != "" {
		geminiReply, err := s.queryGemini(ctx, req)
		if err == nil && strings.TrimSpace(geminiReply) != "" {
			return &AssistantChatResponse{
				Reply:  geminiReply,
				Source: "gemini_ai",
				SuggestedQns: []string{
					"Berapa omset Isna bulan ini?",
					"Siapa yang saat ini ditempatkan di Grand Indonesia?",
					"Siapa sales dengan omset tertinggi?",
					"Produk fokus dan insentif bulan ini apa saja?",
				},
			}, nil
		}
	}

	// Fallback: Built-in Sales & Retail Knowledge Engine
	fallbackReply := s.generateKnowledgeBaseResponse(lower, msg)
	return &AssistantChatResponse{
		Reply:  fallbackReply,
		Source: "knowledge_base",
		SuggestedQns: []string{
			"Berapa omset Isna bulan ini?",
			"Siapa yang saat ini ditempatkan di Grand Indonesia?",
			"Siapa sales dengan omset tertinggi?",
			"Tips cara closing penjualan di toko ritel",
		},
	}, nil
}

// Intent detectors
func isStorePlacementQuery(q string) bool {
	if strings.Contains(q, "penempatan") ||
		strings.Contains(q, "ditempatkan") ||
		strings.Contains(q, "tempatkan") ||
		strings.Contains(q, "jaga di") ||
		strings.Contains(q, "bertugas di") ||
		strings.Contains(q, "standby di") ||
		strings.Contains(q, "sales di") ||
		strings.Contains(q, "staf di") ||
		strings.Contains(q, "staff di") {
		return true
	}
	if strings.Contains(q, "siapa") && (strings.Contains(q, "di") || strings.Contains(q, "sales") || strings.Contains(q, "jaga") || strings.Contains(q, "toko") || strings.Contains(q, "cabang")) {
		return true
	}
	// If a specific store/location is mentioned in the query
	target := extractStorePlacementTarget(q)
	if target != "" {
		if strings.Contains(q, "siapa") ||
			strings.Contains(q, "ada") ||
			strings.Contains(q, "orang") ||
			strings.Contains(q, "sales") ||
			strings.Contains(q, "staf") ||
			strings.Contains(q, "staff") ||
			strings.Contains(q, "jaga") ||
			strings.Contains(q, "bertugas") ||
			strings.Contains(q, "toko") ||
			strings.Contains(q, "cabang") ||
			strings.Contains(q, "di ") {
			return true
		}
	}
	return false
}

func isAttendanceQuery(q string) bool {
	return strings.Contains(q, "absen") ||
		strings.Contains(q, "kehadiran") ||
		strings.Contains(q, "clock in") ||
		strings.Contains(q, "clock-in") ||
		strings.Contains(q, "hadir") ||
		strings.Contains(q, "masuk hari ini")
}

func isFocusProductQuery(q string) bool {
	return strings.Contains(q, "produk fokus") ||
		strings.Contains(q, "focus product") ||
		strings.Contains(q, "insentif") ||
		strings.Contains(q, "bonus produk") ||
		strings.Contains(q, "maksimum insentif") ||
		strings.Contains(q, "maksimal insentif")
}

func isRetailChannelQuery(q string) bool {
	return strings.Contains(q, "channel") ||
		strings.Contains(q, "retail channel") ||
		strings.Contains(q, "team leader") ||
		strings.Contains(q, "tl ") ||
		strings.Contains(q, "sociolla") ||
		strings.Contains(q, "century") ||
		strings.Contains(q, "watsons") ||
		strings.Contains(q, "guardian") ||
		strings.Contains(q, "general trade")
}

func isTargetQuery(q string) bool {
	return strings.Contains(q, "target") ||
		strings.Contains(q, "omset") ||
		strings.Contains(q, "pencapaian")
}

func isLeaveQuery(q string) bool {
	return strings.Contains(q, "cuti") ||
		strings.Contains(q, "izin") ||
		strings.Contains(q, "sisa cuti")
}

func isSalesRankingQuery(q string) bool {
	return strings.Contains(q, "omset tertinggi") ||
		strings.Contains(q, "penjualan tertinggi") ||
		strings.Contains(q, "top sales") ||
		strings.Contains(q, "peringkat") ||
		strings.Contains(q, "ranking") ||
		strings.Contains(q, "leaderboard") ||
		strings.Contains(q, "juara") ||
		strings.Contains(q, "sales terbaik") ||
		(strings.Contains(q, "siapa") && (strings.Contains(q, "paling banyak") || strings.Contains(q, "terlaris") || strings.Contains(q, "terbanyak")))
}

func extractSalesPersonName(q string) string {
	knownSales := []string{
		"budi pratama",
		"rian hidayat",
		"siti rahma",
		"isna",
		"budi",
		"agi",
		"imam",
		"bila",
		"rian",
		"sandi",
		"siti",
		"yoga",
		"zeline",
	}
	for _, name := range knownSales {
		if strings.Contains(q, name) {
			return name
		}
	}
	return ""
}

func isPersonPerformanceQuery(q string) bool {
	return strings.Contains(q, "omset") ||
		strings.Contains(q, "penjualan") ||
		strings.Contains(q, "jual") ||
		strings.Contains(q, "pencapaian") ||
		strings.Contains(q, "target") ||
		strings.Contains(q, "kontribusi") ||
		strings.Contains(q, "transaksi") ||
		strings.Contains(q, "performa") ||
		strings.Contains(q, "berapa")
}

func extractStorePlacementTarget(lower string) string {
	type locAlias struct {
		aliases []string
		term    string
	}

	locations := []locAlias{
		{aliases: []string{"sahid sudirman centre", "sahid sudirman center", "sahid sudirman", "sahid"}, term: "Sahid Sudirman"},
		{aliases: []string{"grand indonesia", "gi"}, term: "Grand Indonesia"},
		{aliases: []string{"bassura mall", "mall bassura", "bassura", "basurra"}, term: "Bassura"},
		{aliases: []string{"pondok indah mall", "pondok indah", "pim"}, term: "Pondok Indah"},
		{aliases: []string{"paris van java", "pvj"}, term: "Paris Van Java"},
		{aliases: []string{"central park mall", "central park", "cp"}, term: "Central Park"},
		{aliases: []string{"kota kasablanka", "kokas", "kasablanka"}, term: "Kota Kasablanka"},
		{aliases: []string{"mall kelapa gading", "kelapa gading", "mkg"}, term: "Kelapa Gading"},
		{aliases: []string{"plaza senayan", "senayan"}, term: "Plaza Senayan"},
		{aliases: []string{"city plaza jatinegara", "city plaza", "jatinegara"}, term: "City Plaza"},
		{aliases: []string{"graha cijantung", "cijantung"}, term: "Cijantung"},
		{aliases: []string{"mall buaran", "buaran"}, term: "Buaran"},
		{aliases: []string{"mall cipinang indah", "cipinang indah", "mall cipinang", "cipinang"}, term: "Cipinang"},
		{aliases: []string{"rumah 2", "rmh-002", "rmh"}, term: "Rumah"},
		{aliases: []string{"toko berkah abadi", "berkah abadi"}, term: "Berkah Abadi"},
		{aliases: []string{"toko makmur jaya", "makmur jaya"}, term: "Makmur Jaya"},
		{aliases: []string{"toko rejeki grosir", "rejeki grosir"}, term: "Rejeki Grosir"},
		{aliases: []string{"watsons"}, term: "Watsons"},
		{aliases: []string{"guardian"}, term: "Guardian"},
		{aliases: []string{"century"}, term: "Century"},
		{aliases: []string{"sociolla"}, term: "Sociolla"},
		{aliases: []string{"general trade"}, term: "General Trade"},
	}

	for _, loc := range locations {
		for _, alias := range loc.aliases {
			if strings.Contains(lower, alias) {
				return loc.term
			}
		}
	}

	// Dynamic extraction fallback if not in predefined list
	// e.g. "di <location> ada siapa saja penempatannya?"
	// e.g. "siapa yang ditempatkan di <location>?"
	cleaned := lower
	patterns := []string{
		"siapa yang ditempatkan di ",
		"siapa yang bertugas di ",
		"siapa yang jaga di ",
		"siapa saja yang di ",
		"siapa saja di ",
		"siapa yang di ",
		"penempatan di ",
		"penempatan toko ",
		"penempatan cabang ",
		"di toko ",
		"di cabang ",
		"di mall ",
		"di ",
	}

	for _, p := range patterns {
		if idx := strings.Index(cleaned, p); idx != -1 {
			sub := cleaned[idx+len(p):]
			stopWords := []string{
				" ada siapa saja penempatannya",
				" ada siapa saja",
				" ada siapa aja",
				" siapa saja penempatannya",
				" siapa aja penempatannya",
				" penempatannya",
				" penempatan",
				" saat ini",
				" sekarang",
				" hari ini",
				"?",
				"!",
				".",
			}
			for _, sw := range stopWords {
				if swIdx := strings.Index(sub, sw); swIdx != -1 {
					sub = sub[:swIdx]
				}
			}
			sub = strings.TrimSpace(sub)
			if len(sub) >= 3 && sub != "mana" && sub != "sini" && sub != "situ" && sub != "aplikasi" && sub != "luar" {
				return sub
			}
		}
	}

	return ""
}

func extractStoreNameMatch(q string) string {
	return extractStorePlacementTarget(q)
}

// Sales Ranking / Leaderboard Handler
func (s *assistantService) handleSalesRankingQuery(ctx context.Context) (*AssistantChatResponse, bool, error) {
	now := time.Now()
	query := `
		SELECT 
			p.id,
			p.full_name,
			COALESCE(p.email, ''),
			COALESCE(SUM(dt.total_omset) FILTER (
				WHERE EXTRACT(MONTH FROM dt.transaction_date) = $1 
				  AND EXTRACT(YEAR FROM dt.transaction_date) = $2
			), 0) as month_omset,
			COUNT(dt.id) FILTER (
				WHERE EXTRACT(MONTH FROM dt.transaction_date) = $1 
				  AND EXTRACT(YEAR FROM dt.transaction_date) = $2
			) as tx_count,
			COALESCE(string_agg(DISTINCT s.store_name, ', ') FILTER (
				WHERE EXTRACT(MONTH FROM dt.transaction_date) = $1 
				  AND EXTRACT(YEAR FROM dt.transaction_date) = $2
			), 'Belum Ada Transaksi') as active_stores
		FROM profiles p
		LEFT JOIN daily_transactions dt ON dt.user_id = p.id
		LEFT JOIN stores s ON dt.store_id = s.id
		WHERE p.role = 'sales'
		GROUP BY p.id, p.full_name, p.email
		ORDER BY month_omset DESC, p.full_name ASC
	`

	rows, err := s.pool.Query(ctx, query, int(now.Month()), now.Year())
	if err != nil {
		fmt.Printf("[assistant] ranking query error: %v\n", err)
		return nil, false, err
	}
	defer rows.Close()

	type RankItem struct {
		Name         string
		Email        string
		MonthOmset   float64
		TxCount      int
		ActiveStores string
	}

	var list []RankItem
	for rows.Next() {
		var id string
		var item RankItem
		if err := rows.Scan(&id, &item.Name, &item.Email, &item.MonthOmset, &item.TxCount, &item.ActiveStores); err == nil {
			list = append(list, item)
		}
	}

	var sb strings.Builder
	sb.WriteString(fmt.Sprintf("🏆 **Leaderboard & Peringkat Omset Sales (Bulan %d/%d)**\n\n", int(now.Month()), now.Year()))
	sb.WriteString("Berikut peringkat pencapaian penjualan seluruh tim sales berdasarkan transaksi riil yang masuk:\n\n")

	for i, r := range list {
		medal := fmt.Sprintf("%d.", i+1)
		if i == 0 {
			medal = "🥇 **1.**"
		} else if i == 1 {
			medal = "🥈 **2.**"
		} else if i == 2 {
			medal = "🥉 **3.**"
		}

		sb.WriteString(fmt.Sprintf("%s **%s**\n", medal, r.Name))
		sb.WriteString(fmt.Sprintf("   - **Total Omset Bulan Ini:** Rp %s\n", formatNumber(int64(r.MonthOmset))))
		sb.WriteString(fmt.Sprintf("   - **Frekuensi Transaksi:** %d transaksi\n", r.TxCount))
		if r.ActiveStores != "Belum Ada Transaksi" {
			sb.WriteString(fmt.Sprintf("   - **Toko Aktif:** %s\n", r.ActiveStores))
		}
		sb.WriteString("\n")
	}

	sb.WriteString("💡 *Data leaderboard terhubung langsung dengan tabel daily_transactions aplikasi.*")

	return &AssistantChatResponse{
		Reply:  sb.String(),
		Source: "database",
		Intent: "sales_ranking",
		SuggestedQns: []string{
			"Berapa omset Isna bulan ini?",
			"Siapa yang saat ini ditempatkan di Grand Indonesia?",
			"Apa saja produk fokus bulan ini?",
		},
	}, true, nil
}

// Sales Person Omset & Performance Query Handler (e.g. Isna, Budi, Agi, Imam)
func (s *assistantService) handleSalesPersonPerformanceQuery(ctx context.Context, personName, lower string) (*AssistantChatResponse, bool, error) {
	var pID, fullName, email, role, phone string
	profileQuery := `
		SELECT id, full_name, email, role, COALESCE(phone, '-') 
		FROM profiles 
		WHERE full_name ILIKE $1 OR email ILIKE $1
		ORDER BY CASE WHEN full_name ILIKE $2 THEN 0 ELSE 1 END
		LIMIT 1
	`
	err := s.pool.QueryRow(ctx, profileQuery, "%"+personName+"%", personName).Scan(&pID, &fullName, &email, &role, &phone)
	if err != nil {
		fmt.Printf("[assistant] profile query for '%s' error: %v\n", personName, err)
		return nil, false, err
	}

	now := time.Now()

	// Query Omset from daily_transactions
	var monthOmset, lifetimeOmset float64
	var monthTxCount, totalTxCount int
	omsetQuery := `
		SELECT 
			COALESCE(SUM(total_omset) FILTER (
				WHERE EXTRACT(MONTH FROM transaction_date) = $2 
				  AND EXTRACT(YEAR FROM transaction_date) = $3
			), 0),
			COALESCE(SUM(total_omset), 0),
			COUNT(id) FILTER (
				WHERE EXTRACT(MONTH FROM transaction_date) = $2 
				  AND EXTRACT(YEAR FROM transaction_date) = $3
			),
			COUNT(id)
		FROM daily_transactions
		WHERE user_id = $1
	`
	_ = s.pool.QueryRow(ctx, omsetQuery, pID, int(now.Month()), now.Year()).Scan(
		&monthOmset, &lifetimeOmset, &monthTxCount, &totalTxCount,
	)

	// Query transaction history
	type TxItem struct {
		StoreName   string
		ChannelName string
		DateStr     string
		Omset       float64
	}
	var recentTx []TxItem
	txListQuery := `
		SELECT 
			s.store_name,
			COALESCE(rc.channel_name, 'Retail'),
			to_char(dt.transaction_date, 'DD/MM/YYYY'),
			dt.total_omset
		FROM daily_transactions dt
		JOIN stores s ON dt.store_id = s.id
		LEFT JOIN retail_channels rc ON s.channel_id = rc.id
		WHERE dt.user_id = $1
		ORDER BY dt.transaction_date DESC
		LIMIT 8
	`
	rows, err := s.pool.Query(ctx, txListQuery, pID)
	if err == nil {
		for rows.Next() {
			var item TxItem
			if err := rows.Scan(&item.StoreName, &item.ChannelName, &item.DateStr, &item.Omset); err == nil {
				recentTx = append(recentTx, item)
			}
		}
		rows.Close()
	}

	// Query Assigned Stores and store achievements
	type AssignedStore struct {
		StoreName   string
		StoreCode   string
		ChannelName string
		TLName      string
		Target      float64
		StoreOmset  float64
	}
	var assignedStores []AssignedStore
	storeQuery := `
		SELECT 
			s.store_name,
			s.store_code,
			COALESCE(rc.channel_name, 'Retail'),
			COALESCE(tl.full_name, 'Belum Ditentukan'),
			COALESCE((
				SELECT st.target_nominal 
				FROM sales_targets st 
				WHERE st.store_id = s.id 
				  AND st.month = $2 
				  AND st.year = $3
				LIMIT 1
			), 0),
			COALESCE((
				SELECT SUM(dt2.total_omset) 
				FROM daily_transactions dt2 
				WHERE dt2.store_id = s.id 
				  AND EXTRACT(MONTH FROM dt2.transaction_date) = $2 
				  AND EXTRACT(YEAR FROM dt2.transaction_date) = $3
			), 0)
		FROM user_store_assignments usa
		JOIN stores s ON usa.store_id = s.id
		LEFT JOIN retail_channels rc ON s.channel_id = rc.id
		LEFT JOIN profiles tl ON s.team_leader_id = tl.id
		WHERE usa.user_id = $1 AND usa.is_active = true
		ORDER BY s.store_name ASC
	`
	sRows, err := s.pool.Query(ctx, storeQuery, pID, int(now.Month()), now.Year())
	if err == nil {
		for sRows.Next() {
			var as AssignedStore
			if err := sRows.Scan(&as.StoreName, &as.StoreCode, &as.ChannelName, &as.TLName, &as.Target, &as.StoreOmset); err == nil {
				assignedStores = append(assignedStores, as)
			}
		}
		sRows.Close()
	}

	var sb strings.Builder
	sb.WriteString(fmt.Sprintf("💰 **Data Pencapaian Omset Sales: %s**\n\n", fullName))
	sb.WriteString(fmt.Sprintf("Berikut adalah rincian data penjualan, transaksi, dan penempatan untuk **%s** (%s):\n\n", fullName, strings.ToUpper(role)))
	sb.WriteString(fmt.Sprintf("- **Total Omset Bulan Ini (%s %d):** Rp %s\n", now.Month().String(), now.Year(), formatNumber(int64(monthOmset))))
	sb.WriteString(fmt.Sprintf("- **Total Keseluruhan Omset:** Rp %s\n", formatNumber(int64(lifetimeOmset))))
	sb.WriteString(fmt.Sprintf("- **Jumlah Hari Transaksi Bulan Ini:** %d transaksi\n\n", monthTxCount))

	if len(recentTx) > 0 {
		sb.WriteString("📋 **Riwayat Transaksi Penjualan Terakhir:**\n")
		for i, tx := range recentTx {
			sb.WriteString(fmt.Sprintf("%d. **%s** - *%s* (%s): **Rp %s**\n", i+1, tx.DateStr, tx.StoreName, tx.ChannelName, formatNumber(int64(tx.Omset))))
		}
		sb.WriteString("\n")
	} else {
		sb.WriteString("📋 **Riwayat Transaksi:** Belum ada transaksi penjualan yang diinput oleh sales ini bulan ini.\n\n")
	}

	if len(assignedStores) > 0 {
		sb.WriteString("📍 **Penempatan Toko Aktif & Kontribusi Toko:**\n")
		for i, as := range assignedStores {
			sb.WriteString(fmt.Sprintf("%d. **%s** (`%s`)\n", i+1, as.StoreName, as.StoreCode))
			sb.WriteString(fmt.Sprintf("   - **Retail Channel:** %s\n", as.ChannelName))
			sb.WriteString(fmt.Sprintf("   - **Team Leader:** %s\n", as.TLName))
			if as.Target > 0 {
				pct := 0.0
				if as.Target > 0 {
					pct = (as.StoreOmset / as.Target) * 100.0
				}
				sb.WriteString(fmt.Sprintf("   - **Target Toko:** Rp %s (Realisasi Toko: Rp %s / %.1f%%)\n", formatNumber(int64(as.Target)), formatNumber(int64(as.StoreOmset)), pct))
			} else {
				sb.WriteString(fmt.Sprintf("   - **Realisasi Omset Toko:** Rp %s\n", formatNumber(int64(as.StoreOmset))))
			}
			sb.WriteString("\n")
		}
	}

	sb.WriteString("💡 *Data ini disajikan secara real-time langsung dari tabel daily_transactions dan user_store_assignments.*")

	return &AssistantChatResponse{
		Reply:  sb.String(),
		Source: "database",
		Intent: "sales_person_omset",
		SuggestedQns: []string{
			"Siapa sales dengan omset tertinggi bulan ini?",
			"Siapa yang saat ini ditempatkan di Grand Indonesia?",
			"Berapa omset toko Sahid Sudirman Centre?",
		},
	}, true, nil
}

// Store-Specific Omset Query Handler (e.g. "omset toko sahid sudirman", "omset bassura")
func (s *assistantService) handleStoreOmsetQuery(ctx context.Context, storeKeyword string) (*AssistantChatResponse, bool, error) {
	now := time.Now()
	query := `
		SELECT 
			s.id,
			s.store_code,
			s.store_name,
			COALESCE(s.mall_name, ''),
			COALESCE(rc.channel_name, 'Retail'),
			COALESCE(tl.full_name, 'Belum Ditentukan'),
			COALESCE((
				SELECT st.target_nominal 
				FROM sales_targets st 
				WHERE st.store_id = s.id 
				  AND st.month = $2 
				  AND st.year = $3 
				LIMIT 1
			), 0) as target_nominal,
			COALESCE(SUM(dt.total_omset) FILTER (
				WHERE EXTRACT(MONTH FROM dt.transaction_date) = $2 
				  AND EXTRACT(YEAR FROM dt.transaction_date) = $3
			), 0) as month_omset,
			COALESCE(string_agg(DISTINCT p.full_name || ' (Rp ' || dt.total_omset::text || ')', ', ' ORDER BY p.full_name || ' (Rp ' || dt.total_omset::text || ')') FILTER (
				WHERE EXTRACT(MONTH FROM dt.transaction_date) = $2 
				  AND EXTRACT(YEAR FROM dt.transaction_date) = $3
			), 'Belum Ada Transaksi') as contributors
		FROM stores s
		LEFT JOIN retail_channels rc ON s.channel_id = rc.id
		LEFT JOIN profiles tl ON s.team_leader_id = tl.id
		LEFT JOIN daily_transactions dt ON dt.store_id = s.id
		LEFT JOIN profiles p ON dt.user_id = p.id
		WHERE s.store_name ILIKE $1 OR s.mall_name ILIKE $1 OR s.address ILIKE $1
		GROUP BY s.id, s.store_code, s.store_name, s.mall_name, rc.channel_name, tl.full_name
		LIMIT 5
	`

	rows, err := s.pool.Query(ctx, query, "%"+storeKeyword+"%", int(now.Month()), now.Year())
	if err != nil {
		fmt.Printf("[assistant] store omset query error: %v\n", err)
		return nil, false, err
	}
	defer rows.Close()

	type StoreOmsetInfo struct {
		StoreCode    string
		StoreName    string
		MallName     string
		ChannelName  string
		TLName       string
		Target       float64
		MonthOmset   float64
		Contributors string
	}

	var list []StoreOmsetInfo
	for rows.Next() {
		var id string
		var item StoreOmsetInfo
		if err := rows.Scan(
			&id, &item.StoreCode, &item.StoreName, &item.MallName, &item.ChannelName, &item.TLName, &item.Target, &item.MonthOmset, &item.Contributors,
		); err == nil {
			list = append(list, item)
		}
	}

	if len(list) == 0 {
		return &AssistantChatResponse{
			Reply: fmt.Sprintf("Tidak ditemukan data omset toko untuk kata kunci: **%s**.\n\nCoba sebutkan nama mall atau cabang seperti *Sahid Sudirman*, *Bassura*, *Grand Indonesia*, dll.", storeKeyword),
			Source: "database",
			Intent: "store_omset_not_found",
		}, true, nil
	}

	var sb strings.Builder
	sb.WriteString(fmt.Sprintf("🏢 **Data Omset Toko: %s (Bulan %d/%d)**\n\n", strings.Title(storeKeyword), int(now.Month()), now.Year()))

	for i, st := range list {
		pct := 0.0
		if st.Target > 0 {
			pct = (st.MonthOmset / st.Target) * 100.0
		}
		sb.WriteString(fmt.Sprintf("%d. **%s** (`%s`)\n", i+1, st.StoreName, st.StoreCode))
		sb.WriteString(fmt.Sprintf("   - **Retail Channel:** %s\n", st.ChannelName))
		sb.WriteString(fmt.Sprintf("   - **Team Leader:** %s\n", st.TLName))
		sb.WriteString(fmt.Sprintf("   - **Total Omset Bulan Ini:** Rp %s\n", formatNumber(int64(st.MonthOmset))))
		if st.Target > 0 {
			sb.WriteString(fmt.Sprintf("   - **Target Toko:** Rp %s (Pencapaian: %.1f%%)\n", formatNumber(int64(st.Target)), pct))
		}
		sb.WriteString(fmt.Sprintf("   - **Rincian Kontribusi Transaksi:** %s\n\n", st.Contributors))
	}

	sb.WriteString("💡 *Data ini disajikan secara real-time langsung dari tabel daily_transactions.*")

	return &AssistantChatResponse{
		Reply:  sb.String(),
		Source: "database",
		Intent: "store_omset",
		SuggestedQns: []string{
			"Berapa omset Isna bulan ini?",
			"Siapa sales dengan omset tertinggi?",
			"Siapa yang saat ini ditempatkan di Grand Indonesia?",
		},
	}, true, nil
}

// Person Attendance Handler (e.g. "apakah isna hadir", "isna sudah absen belum")
func (s *assistantService) handlePersonAttendanceQuery(ctx context.Context, personName string) (*AssistantChatResponse, bool, error) {
	query := `
		SELECT 
			a.id,
			p.full_name,
			COALESCE(p.role, 'sales'),
			COALESCE(s.store_name, 'Toko Belum Ditentukan'),
			to_char(a.check_in_time AT TIME ZONE 'Asia/Jakarta', 'HH24:MI:SS'),
			a.status::text
		FROM profiles p
		LEFT JOIN attendances a ON a.user_id = p.id AND (a.date = CURRENT_DATE OR a.check_in_time::date = CURRENT_DATE)
		LEFT JOIN stores s ON a.store_id = s.id
		WHERE p.full_name ILIKE $1 OR p.email ILIKE $1
		ORDER BY a.check_in_time DESC
		LIMIT 1
	`

	var id, fullName, role, storeName, checkInTime, status *string
	err := s.pool.QueryRow(ctx, query, "%"+personName+"%").Scan(
		&id, &fullName, &role, &storeName, &checkInTime, &status,
	)
	if err != nil {
		return nil, false, err
	}

	nameStr := personName
	if fullName != nil {
		nameStr = *fullName
	}

	todayStr := time.Now().Format("02 January 2006")
	if id == nil || checkInTime == nil {
		return &AssistantChatResponse{
			Reply: fmt.Sprintf("🕒 **Status Presensi: %s (%s)**\n\nSaat ini **%s** belum tercatat melakukan check-in absensi untuk hari ini (%s).\n\nSilakan ingatkan sales yang bersangkutan untuk melakukan absensi melalui aplikasi mobile saat sudah tiba di radius toko penempatan.", nameStr, todayStr, nameStr, todayStr),
			Source: "database",
			Intent: "person_attendance_absent",
		}, true, nil
	}

	return &AssistantChatResponse{
		Reply: fmt.Sprintf("✅ **Status Presensi: %s (%s)**\n\n- **Nama:** %s (%s)\n- **Toko Check-in:** %s\n- **Waktu Masuk:** %s WIB\n- **Status:** %s\n\nPresensi telah tercatat secara valid di sistem.", nameStr, todayStr, nameStr, strings.ToUpper(*role), *storeName, *checkInTime, strings.Title(*status)),
		Source: "database",
		Intent: "person_attendance_present",
	}, true, nil
}

// Store Placement Query Handler
func (s *assistantService) handleStorePlacementQuery(ctx context.Context, lower, orig string) (*AssistantChatResponse, bool, error) {
	// Extract possible store/location keywords dynamically
	searchTerm := extractStorePlacementTarget(lower)

	query := `
		SELECT 
			s.id,
			s.store_code,
			s.store_name,
			COALESCE(s.mall_name, '') as mall_name,
			COALESCE(s.address, '') as address,
			s.is_active,
			COALESCE(rc.channel_name, 'Retail') as channel_name,
			COALESCE(rc.channel_code, '') as channel_code,
			COALESCE(tl.full_name, 'Belum Ditentukan') as tl_name,
			COALESCE(tl.phone, '') as tl_phone,
			COALESCE(string_agg(u.full_name, ', ' ORDER BY u.full_name) FILTER (WHERE u.full_name IS NOT NULL AND u.is_active = true), 'Belum Ada Penempatan') as assigned_staff,
			COUNT(u.id) FILTER (WHERE usa.is_active = true AND u.is_active = true) as staff_count
		FROM stores s
		LEFT JOIN retail_channels rc ON s.channel_id = rc.id
		LEFT JOIN profiles tl ON s.team_leader_id = tl.id
		LEFT JOIN user_store_assignments usa ON usa.store_id = s.id AND usa.is_active = true
		LEFT JOIN profiles u ON usa.user_id = u.id AND u.is_active = true
	`

	var args []interface{}
	if searchTerm != "" {
		query += `
			WHERE s.mall_name ILIKE $1 
			   OR s.store_name ILIKE $1 
			   OR s.address ILIKE $1
			   OR rc.channel_name ILIKE $1
		`
		args = append(args, "%"+searchTerm+"%")
	}

	query += `
		GROUP BY s.id, s.store_code, s.store_name, s.mall_name, s.address, s.is_active, rc.channel_name, rc.channel_code, tl.full_name, tl.phone
		ORDER BY s.store_name ASC
		LIMIT 15
	`

	rows, err := s.pool.Query(ctx, query, args...)
	if err != nil {
		return nil, false, err
	}
	defer rows.Close()

	type StoreInfo struct {
		ID            string
		StoreCode     string
		StoreName     string
		MallName      string
		Address       string
		IsActive      bool
		ChannelName   string
		ChannelCode   string
		TLName        string
		TLPhone       string
		AssignedStaff string
		StaffCount    int64
	}

	var stores []StoreInfo
	for rows.Next() {
		var st StoreInfo
		if err := rows.Scan(
			&st.ID,
			&st.StoreCode,
			&st.StoreName,
			&st.MallName,
			&st.Address,
			&st.IsActive,
			&st.ChannelName,
			&st.ChannelCode,
			&st.TLName,
			&st.TLPhone,
			&st.AssignedStaff,
			&st.StaffCount,
		); err != nil {
			return nil, false, err
		}
		stores = append(stores, st)
	}

	if len(stores) == 0 {
		return &AssistantChatResponse{
			Reply: fmt.Sprintf("Maaf, tidak ditemukan data penempatan toko untuk kata kunci: **%s**.\n\nCoba sebutkan nama mall, toko, atau cabang penempatan yang terdaftar di sistem seperti *Sahid Sudirman*, *Grand Indonesia*, *Bassura*, *Plaza Senayan*, atau *Cijantung*.", searchTerm),
			Source: "database",
			Intent: "store_placement_not_found",
			SuggestedQns: []string{
				"Di Sahid Sudirman ada siapa saja penempatannya?",
				"Siapa yang saat ini ditempatkan di Grand Indonesia?",
				"Daftar penempatan seluruh toko",
			},
		}, true, nil
	}

	var sb strings.Builder

	// If only 1 store matches, provide a direct, concise, and specific answer tailored to the question!
	if len(stores) == 1 {
		st := stores[0]
		statusText := "Aktif"
		if !st.IsActive {
			statusText = "Non-Aktif"
		}

		sb.WriteString(fmt.Sprintf("📍 **Data Penempatan Sales: %s**\n\n", st.StoreName))
		sb.WriteString(fmt.Sprintf("Berikut informasi personel sales yang bertugas di cabang **%s** (`%s`):\n\n", st.StoreName, st.StoreCode))
		if st.StaffCount > 0 {
			sb.WriteString(fmt.Sprintf("- **Personel Sales Bertugas (%d orang):** **%s**\n", st.StaffCount, st.AssignedStaff))
		} else {
			sb.WriteString("- **Personel Sales Bertugas:** *Belum Ada Penempatan (Tidak ada sales yang ditugaskan saat ini)*\n")
		}
		sb.WriteString(fmt.Sprintf("- **Retail Channel:** %s\n", st.ChannelName))
		sb.WriteString(fmt.Sprintf("- **Team Leader:** %s\n", st.TLName))
		if st.MallName != "" {
			sb.WriteString(fmt.Sprintf("- **Mall / Lokasi:** %s\n", st.MallName))
		}
		if st.Address != "" {
			sb.WriteString(fmt.Sprintf("- **Alamat:** %s\n", st.Address))
		}
		sb.WriteString(fmt.Sprintf("- **Status Toko:** %s\n\n", statusText))
		sb.WriteString("💡 *Data disajikan secara real-time langsung dari database penempatan toko.*")

		return &AssistantChatResponse{
			Reply:  sb.String(),
			Source: "database",
			Intent: "store_placement_single",
			SuggestedQns: []string{
				fmt.Sprintf("Berapa omset toko %s bulan ini?", st.StoreName),
				"Siapa yang saat ini ditempatkan di Grand Indonesia?",
				"Siapa sales dengan omset tertinggi?",
			},
		}, true, nil
	}

	titleLabel := searchTerm
	if titleLabel == "" {
		titleLabel = "Seluruh Toko"
	}
	sb.WriteString(fmt.Sprintf("📍 **Data Penempatan Sales Toko: %s**\n\n", titleLabel))
	if searchTerm != "" {
		sb.WriteString(fmt.Sprintf("Ditemukan **%d cabang** terkait lokasi **%s**. Berikut rincian Team Leader dan personel sales yang aktif ditempatkan:\n\n", len(stores), searchTerm))
	} else {
		sb.WriteString("Berikut adalah daftar cabang, channel ritel, Team Leader, dan personel sales yang saat ini aktif ditempatkan:\n\n")
	}

	for i, st := range stores {
		statusText := "Aktif"
		if !st.IsActive {
			statusText = "Non-Aktif"
		}

		sb.WriteString(fmt.Sprintf("%d. **%s** (`%s`)\n", i+1, st.StoreName, st.StoreCode))
		sb.WriteString(fmt.Sprintf("   - **Retail Channel:** %s\n", st.ChannelName))
		sb.WriteString(fmt.Sprintf("   - **Team Leader:** %s\n", st.TLName))
		if st.StaffCount > 0 {
			sb.WriteString(fmt.Sprintf("   - **Sales Staff (%d personel):** %s\n", st.StaffCount, st.AssignedStaff))
		} else {
			sb.WriteString(fmt.Sprintf("   - **Sales Staff:** *Belum Ada Penempatan*\n"))
		}
		sb.WriteString(fmt.Sprintf("   - **Status Toko:** %s\n", statusText))
		if st.MallName != "" {
			sb.WriteString(fmt.Sprintf("   - **Mall / Lokasi:** %s\n", st.MallName))
		}
		sb.WriteString("\n")
	}

	sb.WriteString("💡 *Data disajikan secara real-time langsung dari database penempatan toko.*")

	return &AssistantChatResponse{
		Reply:  sb.String(),
		Source: "database",
		Intent: "store_placement",
		SuggestedQns: []string{
			"Siapa saja sales yang sudah absen hari ini?",
			"Apa saja produk fokus dan ketentuan insentifnya?",
			"Siapa Team Leader untuk masing-masing retail channel?",
		},
	}, true, nil
}

// Attendance Query Handler
func (s *assistantService) handleAttendanceQuery(ctx context.Context, lower string) (*AssistantChatResponse, bool, error) {
	query := `
		SELECT 
			a.id,
			p.full_name,
			COALESCE(p.role, 'sales') as role,
			COALESCE(s.store_name, 'Toko Belum Ditentukan') as store_name,
			COALESCE(rc.channel_name, 'Retail') as channel_name,
			to_char(a.check_in_time AT TIME ZONE 'Asia/Jakarta', 'HH24:MI:SS') as clock_in_str,
			a.status::text
		FROM attendances a
		JOIN profiles p ON a.user_id = p.id
		LEFT JOIN stores s ON a.store_id = s.id
		LEFT JOIN retail_channels rc ON s.channel_id = rc.id
		WHERE a.date = CURRENT_DATE OR a.check_in_time::date = CURRENT_DATE
		ORDER BY a.check_in_time DESC
		LIMIT 20
	`

	rows, err := s.pool.Query(ctx, query)
	if err != nil {
		fmt.Printf("[assistant] attendance query error: %v\n", err)
		return nil, false, err
	}
	defer rows.Close()

	type AttRecord struct {
		FullName    string
		Role        string
		StoreName   string
		ChannelName string
		ClockInStr  string
		Status      string
	}

	var records []AttRecord
	for rows.Next() {
		var r AttRecord
		var id string
		if err := rows.Scan(&id, &r.FullName, &r.Role, &r.StoreName, &r.ChannelName, &r.ClockInStr, &r.Status); err != nil {
			fmt.Printf("[assistant] attendance scan error: %v\n", err)
		} else {
			records = append(records, r)
		}
	}

	var sb strings.Builder
	todayStr := time.Now().Format("02 January 2006")
	sb.WriteString(fmt.Sprintf("🕒 **Status Kehadiran & Absensi Hari Ini (%s)**\n\n", todayStr))

	if len(records) == 0 {
		sb.WriteString("Saat ini belum ada data check-in absensi yang tercatat untuk hari ini.\n\n")
		sb.WriteString("Pastikan sales staff melakukan check-in absensi melalui aplikasi mobile saat berada di radius toko penempatan.")
	} else {
		sb.WriteString(fmt.Sprintf("Total sudah ada **%d absensi** yang tercatat hari ini:\n\n", len(records)))
		for i, r := range records {
			sb.WriteString(fmt.Sprintf("%d. **%s** (%s)\n", i+1, r.FullName, strings.ToUpper(r.Role)))
			sb.WriteString(fmt.Sprintf("   - **Toko / Channel:** %s (%s)\n", r.StoreName, r.ChannelName))
			sb.WriteString(fmt.Sprintf("   - **Waktu Masuk:** %s WIB\n", r.ClockInStr))
			sb.WriteString(fmt.Sprintf("   - **Status:** %s\n\n", strings.Title(r.Status)))
		}
	}

	return &AssistantChatResponse{
		Reply:  sb.String(),
		Source: "database",
		Intent: "attendance_today",
		SuggestedQns: []string{
			"Siapa yang saat ini ditempatkan di Grand Indonesia?",
			"Apa saja produk fokus bulan ini?",
			"Tips memotivasi tim sales agar disiplin absen",
		},
	}, true, nil
}

// Focus Product & Incentive Query Handler
func (s *assistantService) handleFocusProductQuery(ctx context.Context) (*AssistantChatResponse, bool, error) {
	query := `
		SELECT 
			fps.id,
			p.name,
			COALESCE(pv.sku, '-') as sku,
			fps.program_name,
			fps.period_month,
			fps.period_year,
			fps.reward_amount,
			COALESCE(fps.max_reward_amount, 0) as max_reward_amount,
			fps.target_qty,
			fps.reward_type
		FROM focus_product_settings fps
		JOIN products p ON fps.product_id = p.id
		LEFT JOIN product_variants pv ON fps.variant_id = pv.id
		WHERE fps.is_active = true
		ORDER BY fps.period_year DESC, fps.period_month DESC, p.name ASC
		LIMIT 10
	`

	rows, err := s.pool.Query(ctx, query)
	if err != nil {
		fmt.Printf("[assistant] focus product query error: %v\n", err)
		return nil, false, err
	}
	defer rows.Close()

	type FPInfo struct {
		Name            string
		SKU             string
		ProgramName     string
		PeriodMonth     int
		PeriodYear      int
		RewardAmount    float64
		MaxRewardAmount float64
		TargetQty       int
		RewardType      string
	}

	var list []FPInfo
	for rows.Next() {
		var id string
		var item FPInfo
		if err := rows.Scan(
			&id,
			&item.Name,
			&item.SKU,
			&item.ProgramName,
			&item.PeriodMonth,
			&item.PeriodYear,
			&item.RewardAmount,
			&item.MaxRewardAmount,
			&item.TargetQty,
			&item.RewardType,
		); err == nil {
			list = append(list, item)
		}
	}

	var sb strings.Builder
	sb.WriteString("🎯 **Program Produk Fokus & Ketentuan Insentif**\n\n")

	if len(list) == 0 {
		sb.WriteString("Saat ini belum ada produk fokus yang diatur sebagai aktif untuk periode berjalan.\n\n")
		sb.WriteString("Admin dapat menambahkan produk fokus baru melalui menu **Pengaturan > Produk Fokus** di Web Admin.")
	} else {
		sb.WriteString("Berikut rincian produk fokus yang aktif beserta insentif per unit dan batas maksimal insentifnya:\n\n")
		for i, item := range list {
			maxText := "Tidak ada batas (Unlimited)"
			if item.MaxRewardAmount > 0 {
				maxText = fmt.Sprintf("Rp %s", formatNumber(int64(item.MaxRewardAmount)))
			}

			rewardLabel := "per unit"
			if item.RewardType == "fixed_bonus" {
				rewardLabel = "bonus flat"
			}

			sb.WriteString(fmt.Sprintf("%d. **%s** (`%s`)\n", i+1, item.Name, item.SKU))
			sb.WriteString(fmt.Sprintf("   - **Nama Program:** %s\n", item.ProgramName))
			sb.WriteString(fmt.Sprintf("   - **Periode:** Bulan %d/%d\n", item.PeriodMonth, item.PeriodYear))
			sb.WriteString(fmt.Sprintf("   - **Insentif:** Rp %s (%s)\n", formatNumber(int64(item.RewardAmount)), rewardLabel))
			sb.WriteString(fmt.Sprintf("   - **Maksimal Insentif (Cap):** %s\n", maxText))
			if item.TargetQty > 0 {
				sb.WriteString(fmt.Sprintf("   - **Target Penjualan Minimum:** %d unit\n", item.TargetQty))
			}
			sb.WriteString("\n")
		}
		sb.WriteString("💡 *Aturan Maksimum Insentif:* Misal insentif per unit Rp 10.000 dengan batas maksimal Rp 50.000, jika sales berhasil menjual 6 pcs maka insentif yang diperoleh tetap dikunci pada batas maksimal Rp 50.000 (bukan Rp 60.000).")
	}

	return &AssistantChatResponse{
		Reply:  sb.String(),
		Source: "database",
		Intent: "focus_products",
		SuggestedQns: []string{
			"Siapa yang saat ini ditempatkan di Grand Indonesia?",
			"Tips upselling produk fokus ke customer toko",
		},
	}, true, nil
}

// Retail Channel Query Handler
func (s *assistantService) handleRetailChannelQuery(ctx context.Context) (*AssistantChatResponse, bool, error) {
	query := `
		SELECT 
			rc.id,
			rc.channel_code,
			rc.channel_name,
			rc.is_active,
			COALESCE(tl.full_name, 'Belum Ditentukan') as tl_name,
			COALESCE(tl.phone, '-') as tl_phone,
			(SELECT COUNT(*) FROM stores s WHERE s.channel_id = rc.id AND s.is_active = true) as store_count
		FROM retail_channels rc
		LEFT JOIN profiles tl ON rc.default_team_leader_id = tl.id
		ORDER BY rc.channel_name ASC
	`

	rows, err := s.pool.Query(ctx, query)
	if err != nil {
		return nil, false, err
	}
	defer rows.Close()

	type RCInfo struct {
		ChannelCode string
		ChannelName string
		IsActive    bool
		TLName      string
		TLPhone     string
		StoreCount  int64
	}

	var list []RCInfo
	for rows.Next() {
		var id string
		var item RCInfo
		if err := rows.Scan(&id, &item.ChannelCode, &item.ChannelName, &item.IsActive, &item.TLName, &item.TLPhone, &item.StoreCount); err == nil {
			list = append(list, item)
		}
	}

	var sb strings.Builder
	sb.WriteString("🏢 **Daftar Retail Channel & Team Leader Penanggung Jawab**\n\n")

	for i, item := range list {
		status := "Aktif"
		if !item.IsActive {
			status = "Non-Aktif"
		}
		sb.WriteString(fmt.Sprintf("%d. **%s** (`%s`)\n", i+1, item.ChannelName, item.ChannelCode))
		sb.WriteString(fmt.Sprintf("   - **Default Team Leader:** %s\n", item.TLName))
		if item.TLPhone != "-" && item.TLPhone != "" {
			sb.WriteString(fmt.Sprintf("   - **Kontak TL:** %s\n", item.TLPhone))
		}
		sb.WriteString(fmt.Sprintf("   - **Jumlah Toko Aktif:** %d cabang\n", item.StoreCount))
		sb.WriteString(fmt.Sprintf("   - **Status:** %s\n\n", status))
	}

	sb.WriteString("💡 *Setiap retail channel memiliki pengaturan harga produk, penempatan sales, dan Team Leader mandiri.*")

	return &AssistantChatResponse{
		Reply:  sb.String(),
		Source: "database",
		Intent: "retail_channels",
		SuggestedQns: []string{
			"Siapa yang saat ini ditempatkan di Grand Indonesia?",
			"Apa saja produk fokus bulan ini?",
		},
	}, true, nil
}

// Target Query Handler
func (s *assistantService) handleTargetQuery(ctx context.Context, lower string) (*AssistantChatResponse, bool, error) {
	now := time.Now()
	query := `
		SELECT 
			st.id,
			s.store_name,
			st.target_nominal,
			st.month,
			st.year,
			COALESCE(SUM(dt.total_omset), 0) as current_omset
		FROM sales_targets st
		JOIN stores s ON st.store_id = s.id
		LEFT JOIN daily_transactions dt ON dt.store_id = s.id 
			AND EXTRACT(MONTH FROM dt.transaction_date) = st.month 
			AND EXTRACT(YEAR FROM dt.transaction_date) = st.year
		WHERE st.month = $1 AND st.year = $2
		GROUP BY st.id, s.store_name, st.target_nominal, st.month, st.year
		ORDER BY st.target_nominal DESC
		LIMIT 10
	`

	rows, err := s.pool.Query(ctx, query, int(now.Month()), now.Year())
	if err != nil {
		fmt.Printf("[assistant] target query error: %v\n", err)
		return nil, false, err
	}
	defer rows.Close()

	type TgtInfo struct {
		StoreName    string
		TargetAmount float64
		Omset        float64
	}

	var list []TgtInfo
	for rows.Next() {
		var id string
		var m, y int
		var item TgtInfo
		if err := rows.Scan(&id, &item.StoreName, &item.TargetAmount, &m, &y, &item.Omset); err == nil {
			list = append(list, item)
		}
	}

	var sb strings.Builder
	sb.WriteString(fmt.Sprintf("📊 **Target & Pencapaian Omset Penjualan (Bulan %d/%d)**\n\n", int(now.Month()), now.Year()))

	if len(list) == 0 {
		sb.WriteString("Belum ada target toko yang ditetapkan untuk bulan ini.\n")
	} else {
		for i, t := range list {
			pct := 0.0
			if t.TargetAmount > 0 {
				pct = (t.Omset / t.TargetAmount) * 100.0
			}
			sb.WriteString(fmt.Sprintf("%d. **%s**\n", i+1, t.StoreName))
			sb.WriteString(fmt.Sprintf("   - **Target:** Rp %s\n", formatNumber(int64(t.TargetAmount))))
			sb.WriteString(fmt.Sprintf("   - **Omset Realisasi:** Rp %s (%.1f%%)\n\n", formatNumber(int64(t.Omset)), pct))
		}
	}

	return &AssistantChatResponse{
		Reply:  sb.String(),
		Source: "database",
		Intent: "sales_targets",
		SuggestedQns: []string{
			"Siapa yang saat ini ditempatkan di Grand Indonesia?",
			"Tips strategi mencapai target penjualan toko",
		},
	}, true, nil
}

// Leave / Cuti Query Handler
func (s *assistantService) handleLeaveQuery(ctx context.Context, userID string) (*AssistantChatResponse, bool, error) {
	if userID == "" {
		return &AssistantChatResponse{
			Reply:  "Untuk melihat sisa cuti dan riwayat pengajuan cuti Anda, silakan buka menu **Cuti & Izin** di aplikasi mobile atau login ke akun Anda.",
			Source: "database",
			Intent: "leave_info",
		}, true, nil
	}

	query := `
		SELECT 
			COALESCE(remaining_leave, 12) as remaining,
			COALESCE(used_leave, 0) as used
		FROM annual_leave_balances
		WHERE user_id = $1 AND year = EXTRACT(YEAR FROM CURRENT_DATE)
		LIMIT 1
	`
	var remaining, used int
	err := s.pool.QueryRow(ctx, query, userID).Scan(&remaining, &used)
	if err != nil {
		remaining = 12
		used = 0
	}

	reply := fmt.Sprintf("🏖️ **Informasi Saldo Cuti Anda Tahun %d**\n\n- **Sisa Cuti Tersedia:** %d hari\n- **Cuti Terpakai:** %d hari\n\nAnda dapat mengajukan permohonan cuti baru secara praktis melalui menu **Cuti** di aplikasi.", time.Now().Year(), remaining, used)

	return &AssistantChatResponse{
		Reply:  reply,
		Source: "database",
		Intent: "user_leave",
	}, true, nil
}

// Query Google Gemini API
func (s *assistantService) queryGemini(ctx context.Context, req AssistantChatRequest) (string, error) {
	apiKey := strings.TrimSpace(s.cfg.GeminiAPIKey)
	if apiKey == "" {
		return "", fmt.Errorf("gemini api key not configured")
	}

	systemInstruction := `Anda adalah Asisten Virtual Cerdas untuk Aplikasi Sales Tracking & Attendance (Aplikasi Pelacakan Penjualan & Absensi Ritel).
Tugas Anda:
1. Membantu sales, supervisor, Team Leader, dan Admin dengan ramah, profesional, ringkas, dan jelas dalam bahasa Indonesia.
2. Memberikan jawaban yang tepat, terstruktur, berbasis praktik terbaik penjualan ritel, kosmetik, skincare, dan FMCG (misalnya di Watsons, Guardian, Century, Sociolla).
3. Memberikan tips penjualan (closing technique, upselling, cross-selling, pelayanan prima, mengatasi komplain customer).
4. Gunakan format markdown yang rapi (bullet points, bolding). Hindari tanda em-dash (—), gunakan tanda hubung biasa (-) atau titik dua (:).`

	type Part struct {
		Text string `json:"text"`
	}
	type Content struct {
		Role  string `json:"role"`
		Parts []Part `json:"parts"`
	}
	type GeminiRequest struct {
		SystemInstruction struct {
			Parts []Part `json:"parts"`
		} `json:"system_instruction"`
		Contents []Content `json:"contents"`
	}

	var contents []Content
	for _, h := range req.History {
		r := "user"
		if h.Role == "assistant" {
			r = "model"
		}
		contents = append(contents, Content{
			Role:  r,
			Parts: []Part{{Text: h.Content}},
		})
	}
	contents = append(contents, Content{
		Role:  "user",
		Parts: []Part{{Text: req.Message}},
	})

	gReq := GeminiRequest{}
	gReq.SystemInstruction.Parts = []Part{{Text: systemInstruction}}
	gReq.Contents = contents

	bodyBytes, err := json.Marshal(gReq)
	if err != nil {
		return "", err
	}

	endpoint := fmt.Sprintf("https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=%s", apiKey)
	httpReq, err := http.NewRequestWithContext(ctx, "POST", endpoint, bytes.NewBuffer(bodyBytes))
	if err != nil {
		return "", err
	}
	httpReq.Header.Set("Content-Type", "application/json")

	resp, err := s.httpClient.Do(httpReq)
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		respBytes, _ := io.ReadAll(resp.Body)
		return "", fmt.Errorf("gemini api error (status %d): %s", resp.StatusCode, string(respBytes))
	}

	var gResp struct {
		Candidates []struct {
			Content struct {
				Parts []struct {
					Text string `json:"text"`
				} `json:"parts"`
			} `json:"content"`
		} `json:"candidates"`
	}

	if err := json.NewDecoder(resp.Body).Decode(&gResp); err != nil {
		return "", err
	}

	if len(gResp.Candidates) > 0 && len(gResp.Candidates[0].Content.Parts) > 0 {
		return gResp.Candidates[0].Content.Parts[0].Text, nil
	}

	return "", fmt.Errorf("empty response from gemini")
}

// Built-in Knowledge Base Fallback for Sales Guidance & FAQs
func (s *assistantService) generateKnowledgeBaseResponse(lower, orig string) string {
	if strings.Contains(lower, "tips") || strings.Contains(lower, "closing") || strings.Contains(lower, "jual") || strings.Contains(lower, "tingkatkan penjualan") || strings.Contains(lower, "omset") {
		return `💡 **Tips Praktis Meningkatkan Penjualan & Closing di Ritel:**

1. **Sambutan Hangat dalam 5 Detik Pertama (Greeting)**
   - Sambut setiap pengunjung dengan senyuman ramah dan sapaan terbuka: *"Selamat siang, silakan kak, ada yang bisa dibantu atau ingin cari produk perawatan kulit tertentu?"*

2. **Gali Kebutuhan Customer (Active Listening)**
   - Ajukan pertanyaan terbuka mengenai jenis kulit, rutinitas penggunaan, atau masalah yang ingin diatasi sebelum langsung menawarkan produk.

3. **Tawarkan Solusi Bundling / Cross-Selling**
   - Jika customer membeli facial wash, rekomendasikan toner atau sunscreen dari paket produk fokus untuk hasil yang lebih optimal sekaligus meningkatkan nilai transaksi (basket size).

4. **Tekankan Keunggulan Produk Fokus (USP)**
   - Berikan informasi mengenai bahan aktif utama, izin BPOM, dan hasil nyata pengguna. Produk fokus juga memberikan insentif penjualan langsung bagi Anda!

5. **Closing dengan Pilihan Pasti (Alternative Closing)**
   - Hindari bertanya *"Mau beli atau tidak kak?"*, gunakan: *"Kakak lebih cocok ambil ukuran reguler atau langsung paket bundling hemat 2 produk ini?"*

Semangat mencapai target penjualan bulan ini!`
	}

	if strings.Contains(lower, "komplain") || strings.Contains(lower, "customer marah") || strings.Contains(lower, "kecewa") {
		return `🛡️ **Panduan Menangani Komplain Pelanggan di Toko:**

1. **Dengarkan dengan Tuntas (Listen Actively)**
   - Jangan menyela atau memotong pembicaraan customer saat mereka menyampaikan keluhan.

2. **Tunjukkan Empati & Minta Maaf secara Tulus (Empathize & Apologize)**
   - Sampaikan: *"Mohon maaf atas ketidaknyamanan yang kakak alami. Kami sangat memahami situasi ini."*

3. **Cari Fakta & Tawarkan Solusi Konkret**
   - Periksa struk pembelian atau kondisi fisik produk.
   - Jika ada ketidaksesuaian barang, segera komunikasikan dengan Team Leader toko untuk proses penggantian atau penanganan resmi.

4. **Tutup dengan Ucapan Terima Kasih**
   - Jadikan komplain sebagai masukan berharga demi kepuasan pelanggan di masa depan.`
	}

	return fmt.Sprintf(`Halo! Saya Asisten Virtual Sales Tracking & Attendance.

Saya dapat membantu Anda mencari informasi langsung dari sistem database aplikasi:
- 📍 **Penempatan Toko:** Tanyakan misalnya *"Siapa yang saat ini ditempatkan di Grand Indonesia?"*
- 🕒 **Absensi Hari Ini:** Tanyakan *"Siapa saja yang sudah absen hari ini?"*
- 🎯 **Produk Fokus & Insentif:** Tanyakan *"Apa saja produk fokus dan ketentuan insentifnya?"*
- 🏢 **Retail Channel & Team Leader:** Tanyakan *"Daftar retail channel dan TL penanggung jawab"*
- 📊 **Target Penjualan:** Tanyakan *"Berapa target omset bulan ini?"*
- 💼 **Tips Ritel:** Tanyakan tips penjualan, teknik closing, dan pelayanan pelanggan.

*(Pertanyaan Anda: "%s")*

Ada yang bisa saya bantu carikan datanya sekarang?`, orig)
}

func formatNumber(n int64) string {
	in := fmt.Sprintf("%d", n)
	if len(in) <= 3 {
		return in
	}
	var res []string
	rem := len(in) % 3
	if rem > 0 {
		res = append(res, in[:rem])
	}
	for i := rem; i < len(in); i += 3 {
		res = append(res, in[i:i+3])
	}
	return strings.Join(res, ".")
}
