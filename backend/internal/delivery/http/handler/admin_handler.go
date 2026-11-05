package handler

import (
	"net/http"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/salestracking/backend/internal/delivery/http/middleware"
	"github.com/salestracking/backend/internal/domain"
	"github.com/salestracking/backend/internal/usecase"
	"github.com/salestracking/backend/pkg/response"
)

type AdminHandler struct {
	adminUserUC    usecase.AdminUserUseCase
	adminStoreUC   usecase.AdminStoreUseCase
	adminProductUC usecase.AdminProductUseCase
	adminTargetUC  usecase.AdminTargetUseCase
	adminConfigUC  usecase.AdminConfigUseCase
}

func NewAdminHandler(
	adminUserUC usecase.AdminUserUseCase,
	adminStoreUC usecase.AdminStoreUseCase,
	adminProductUC usecase.AdminProductUseCase,
	adminTargetUC usecase.AdminTargetUseCase,
	adminConfigUC usecase.AdminConfigUseCase,
) *AdminHandler {
	return &AdminHandler{
		adminUserUC:    adminUserUC,
		adminStoreUC:   adminStoreUC,
		adminProductUC: adminProductUC,
		adminTargetUC:  adminTargetUC,
		adminConfigUC:  adminConfigUC,
	}
}

// --- Users ---
func (h *AdminHandler) ListUsers(c *gin.Context) {
	users, err := h.adminUserUC.ListUsers(c.Request.Context(), nil, nil)
	if err != nil {
		response.InternalServerError(c, "Gagal memuat daftar pengguna", err.Error())
		return
	}
	response.Success(c, http.StatusOK, "Berhasil memuat daftar pengguna", users)
}

func (h *AdminHandler) CreateUser(c *gin.Context) {
	var user domain.UserProfile
	if err := c.ShouldBindJSON(&user); err != nil {
		response.BadRequest(c, "Payload pengguna tidak valid", err.Error())
		return
	}
	if err := h.adminUserUC.CreateUser(c.Request.Context(), &user); err != nil {
		response.BadRequest(c, err.Error(), nil)
		return
	}
	response.Success(c, http.StatusCreated, "Akun pengguna berhasil dibuat", user)
}

func (h *AdminHandler) UpdateUser(c *gin.Context) {
	idParam := c.Param("id")
	userID, err := uuid.Parse(idParam)
	if err != nil {
		response.BadRequest(c, "ID pengguna tidak valid", nil)
		return
	}

	var user domain.UserProfile
	if err := c.ShouldBindJSON(&user); err != nil {
		response.BadRequest(c, "Payload update tidak valid", err.Error())
		return
	}
	user.ID = userID

	if err := h.adminUserUC.UpdateUser(c.Request.Context(), &user); err != nil {
		response.BadRequest(c, err.Error(), nil)
		return
	}
	response.Success(c, http.StatusOK, "Akun pengguna berhasil diperbarui", user)
}

func (h *AdminHandler) SoftDeleteUser(c *gin.Context) {
	idParam := c.Param("id")
	userID, err := uuid.Parse(idParam)
	if err != nil {
		response.BadRequest(c, "ID pengguna tidak valid", nil)
		return
	}
	if err := h.adminUserUC.SoftDeleteUser(c.Request.Context(), userID); err != nil {
		response.InternalServerError(c, "Gagal menonaktifkan pengguna", err.Error())
		return
	}
	response.Success(c, http.StatusOK, "Akun pengguna berhasil dinonaktifkan", nil)
}

// --- Stores ---
func (h *AdminHandler) ListStores(c *gin.Context) {
	stores, err := h.adminStoreUC.ListStores(c.Request.Context(), nil)
	if err != nil {
		response.InternalServerError(c, "Gagal memuat data master toko", err.Error())
		return
	}
	response.Success(c, http.StatusOK, "Berhasil memuat daftar toko", stores)
}

func (h *AdminHandler) CreateStore(c *gin.Context) {
	var store domain.Store
	if err := c.ShouldBindJSON(&store); err != nil {
		response.BadRequest(c, "Payload toko tidak valid", err.Error())
		return
	}
	if err := h.adminStoreUC.CreateStore(c.Request.Context(), &store); err != nil {
		response.BadRequest(c, err.Error(), nil)
		return
	}
	response.Success(c, http.StatusCreated, "Toko berhasil ditambahkan", store)
}

type AssignStoresPayload struct {
	UserID   uuid.UUID   `json:"user_id" binding:"required"`
	StoreIDs []uuid.UUID `json:"store_ids" binding:"required"`
}

func (h *AdminHandler) AssignStores(c *gin.Context) {
	var req AssignStoresPayload
	if err := c.ShouldBindJSON(&req); err != nil {
		response.BadRequest(c, "Payload penugasan toko tidak valid", err.Error())
		return
	}
	if err := h.adminStoreUC.AssignStoresToUser(c.Request.Context(), req.UserID, req.StoreIDs); err != nil {
		response.InternalServerError(c, "Gagal memperbarui alokasi penempatan toko", err.Error())
		return
	}
	response.Success(c, http.StatusOK, "Alokasi toko sales berhasil diperbarui", nil)
}

// --- Products & Categories ---
type CreateProductPayload struct {
	Name       string                  `json:"name" binding:"required"`
	CategoryID *uuid.UUID              `json:"category_id"`
	IsActive   bool                    `json:"is_active"`
	Variants   []domain.ProductVariant `json:"variants" binding:"required,min=1"`
}

func (h *AdminHandler) CreateProduct(c *gin.Context) {
	var req CreateProductPayload
	if err := c.ShouldBindJSON(&req); err != nil {
		response.BadRequest(c, "Payload produk tidak valid", err.Error())
		return
	}

	p := &domain.Product{
		Name:       req.Name,
		CategoryID: req.CategoryID,
		IsActive:   req.IsActive,
	}

	if err := h.adminProductUC.CreateProduct(c.Request.Context(), p, req.Variants); err != nil {
		response.BadRequest(c, err.Error(), nil)
		return
	}
	response.Success(c, http.StatusCreated, "Master produk dan varian berhasil dibuat", p)
}

func (h *AdminHandler) UpsertVariant(c *gin.Context) {
	var v domain.ProductVariant
	if err := c.ShouldBindJSON(&v); err != nil {
		response.BadRequest(c, "Payload varian tidak valid", err.Error())
		return
	}
	if err := h.adminProductUC.UpsertVariant(c.Request.Context(), &v); err != nil {
		response.BadRequest(c, err.Error(), nil)
		return
	}
	response.Success(c, http.StatusOK, "Varian produk berhasil disimpan", v)
}

func (h *AdminHandler) ListCategories(c *gin.Context) {
	cats, err := h.adminProductUC.ListCategories(c.Request.Context())
	if err != nil {
		response.InternalServerError(c, "Gagal memuat kategori produk", err.Error())
		return
	}
	response.Success(c, http.StatusOK, "Berhasil memuat kategori produk", cats)
}

type CreateCategoryPayload struct {
	CategoryName string `json:"category_name" binding:"required"`
}

func (h *AdminHandler) CreateCategory(c *gin.Context) {
	var req CreateCategoryPayload
	if err := c.ShouldBindJSON(&req); err != nil {
		response.BadRequest(c, "Nama kategori wajib diisi", err.Error())
		return
	}
	cat, err := h.adminProductUC.CreateCategory(c.Request.Context(), req.CategoryName)
	if err != nil {
		response.BadRequest(c, err.Error(), nil)
		return
	}
	response.Success(c, http.StatusCreated, "Kategori produk berhasil ditambahkan", cat)
}

// --- Targets & Reports ---
func (h *AdminHandler) SetTarget(c *gin.Context) {
	var req domain.SetTargetRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.BadRequest(c, "Payload target tidak valid", err.Error())
		return
	}
	if err := h.adminTargetUC.SetTarget(c.Request.Context(), req); err != nil {
		response.BadRequest(c, err.Error(), nil)
		return
	}
	response.Success(c, http.StatusOK, "Target penjualan bulanan berhasil disimpan", req)
}

func (h *AdminHandler) GetConsolidatedReport(c *gin.Context) {
	now := time.Now()
	month, _ := strconv.Atoi(c.DefaultQuery("month", strconv.Itoa(int(now.Month()))))
	year, _ := strconv.Atoi(c.DefaultQuery("year", strconv.Itoa(now.Year())))

	var storeID *uuid.UUID
	if storeParam := c.Query("store_id"); storeParam != "" {
		if sID, err := uuid.Parse(storeParam); err == nil {
			storeID = &sID
		}
	}

	report, err := h.adminTargetUC.GetConsolidatedReport(c.Request.Context(), month, year, storeID)
	if err != nil {
		response.InternalServerError(c, "Gagal memuat rekapitulasi laporan omset", err.Error())
		return
	}
	response.Success(c, http.StatusOK, "Berhasil memuat laporan omset konsolidasi", report)
}

// --- Config & Cut-offs ---
func (h *AdminHandler) GetPublicConfigs(c *gin.Context) {
	cfg, err := h.adminConfigUC.GetPublicConfigs(c.Request.Context())
	if err != nil {
		response.InternalServerError(c, "Gagal memuat parameter konfigurasi publik", err.Error())
		return
	}
	response.Success(c, http.StatusOK, "Berhasil memuat parameter konfigurasi publik", cfg)
}

func (h *AdminHandler) ListAllConfigs(c *gin.Context) {
	configs, err := h.adminConfigUC.ListAllConfigs(c.Request.Context())
	if err != nil {
		response.InternalServerError(c, "Gagal memuat master konfigurasi sistem", err.Error())
		return
	}
	response.Success(c, http.StatusOK, "Berhasil memuat master konfigurasi aplikasi", configs)
}

type UpsertConfigPayload struct {
	ConfigKey   string                 `json:"config_key" binding:"required"`
	Description string                 `json:"description"`
	ConfigValue map[string]interface{} `json:"config_value" binding:"required"`
}

func (h *AdminHandler) UpsertConfig(c *gin.Context) {
	adminID := c.MustGet(middleware.ContextUserID).(uuid.UUID)

	var req UpsertConfigPayload
	if err := c.ShouldBindJSON(&req); err != nil {
		response.BadRequest(c, "Payload konfigurasi tidak valid", err.Error())
		return
	}
	if err := h.adminConfigUC.UpsertConfig(c.Request.Context(), req.ConfigKey, req.Description, req.ConfigValue, adminID); err != nil {
		response.BadRequest(c, err.Error(), nil)
		return
	}
	response.Success(c, http.StatusOK, "Konfigurasi sistem berhasil disimpan", req)
}

func (h *AdminHandler) SetCutOff(c *gin.Context) {
	adminID := c.MustGet(middleware.ContextUserID).(uuid.UUID)

	var req domain.SetCutOffRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.BadRequest(c, "Payload pengaturan cut-off tidak valid", err.Error())
		return
	}

	cutOff, err := h.adminConfigUC.SetCutOff(c.Request.Context(), req, adminID)
	if err != nil {
		response.BadRequest(c, err.Error(), nil)
		return
	}
	response.Success(c, http.StatusOK, "Pengaturan cut-off periode buku berhasil diperbarui", cutOff)
}
