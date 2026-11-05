package handler

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/salestracking/backend/internal/delivery/http/middleware"
	"github.com/salestracking/backend/internal/domain"
	"github.com/salestracking/backend/internal/usecase"
	"github.com/salestracking/backend/pkg/response"
)

type TransactionHandler struct {
	txUC   usecase.TransactionUseCase
	syncUC usecase.SyncUseCase
}

func NewTransactionHandler(txUC usecase.TransactionUseCase, syncUC usecase.SyncUseCase) *TransactionHandler {
	return &TransactionHandler{
		txUC:   txUC,
		syncUC: syncUC,
	}
}

func (h *TransactionHandler) GetActiveProducts(c *gin.Context) {
	products, err := h.txUC.GetActiveProducts(c.Request.Context())
	if err != nil {
		response.InternalServerError(c, "Gagal memuat katalog produk aktif", err.Error())
		return
	}
	response.Success(c, http.StatusOK, "Berhasil memuat katalog produk dan varian aktif", products)
}

func (h *TransactionHandler) SubmitSellOut(c *gin.Context) {
	userID := c.MustGet(middleware.ContextUserID).(uuid.UUID)

	var req domain.SellOutRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.BadRequest(c, "Payload input penjualan tidak valid", err.Error())
		return
	}

	var idempotencyKey *string
	if val, exists := c.Get(middleware.ContextIdempotencyKey); exists {
		keyStr := val.(string)
		idempotencyKey = &keyStr
	}

	txRecord, err := h.txUC.SubmitSellOut(c.Request.Context(), userID, req, idempotencyKey)
	if err != nil {
		response.UnprocessableEntity(c, err.Error(), nil)
		return
	}

	response.Success(c, http.StatusCreated, "Transaksi penjualan berhasil disimpan dan omset telah diperbarui", txRecord)
}

func (h *TransactionHandler) BatchSync(c *gin.Context) {
	userID := c.MustGet(middleware.ContextUserID).(uuid.UUID)

	var req domain.BatchSyncRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		response.BadRequest(c, "Payload batch sync outbox tidak valid", err.Error())
		return
	}

	syncResp, err := h.syncUC.ProcessBatchSync(c.Request.Context(), userID, req)
	if err != nil {
		response.InternalServerError(c, "Gagal memproses sinkronisasi batch antrean outbox", err.Error())
		return
	}

	response.Success(c, http.StatusOK, "Proses sinkronisasi batch antrean outbox selesai", syncResp)
}
