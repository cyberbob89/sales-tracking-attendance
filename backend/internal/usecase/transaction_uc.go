package usecase

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/google/uuid"
	"github.com/salestracking/backend/internal/domain"
	"github.com/salestracking/backend/internal/repository/redis"
)

type TransactionUseCase interface {
	SubmitSellOut(ctx context.Context, userID uuid.UUID, req domain.SellOutRequest, idempotencyKey *string) (*domain.DailyTransaction, error)
	GetActiveProducts(ctx context.Context) ([]domain.Product, error)
}

type transactionUseCase struct {
	txRepo      domain.TransactionRepository
	storeRepo   domain.StoreRepository
	productRepo domain.ProductRepository
	configRepo  domain.ConfigRepository
	cacheRepo   *redis.CacheRepository
	idemRepo    *redis.IdempotencyRepository
}

func NewTransactionUseCase(
	txRepo domain.TransactionRepository,
	storeRepo domain.StoreRepository,
	productRepo domain.ProductRepository,
	configRepo domain.ConfigRepository,
	cacheRepo *redis.CacheRepository,
	idemRepo *redis.IdempotencyRepository,
) TransactionUseCase {
	return &transactionUseCase{
		txRepo:      txRepo,
		storeRepo:   storeRepo,
		productRepo: productRepo,
		configRepo:  configRepo,
		cacheRepo:   cacheRepo,
		idemRepo:    idemRepo,
	}
}

func (uc *transactionUseCase) SubmitSellOut(ctx context.Context, userID uuid.UUID, req domain.SellOutRequest, idempotencyKey *string) (*domain.DailyTransaction, error) {
	// 1. Idempotency Check
	if idempotencyKey != nil && *idempotencyKey != "" {
		existingTx, err := uc.txRepo.GetByIdempotencyKey(ctx, *idempotencyKey)
		if err == nil && existingTx != nil {
			return existingTx, nil
		}
	}

	// 2. Business Rule BR-02: User must be officially assigned to the store
	isAssigned, err := uc.storeRepo.IsUserAssignedToStore(ctx, userID, req.StoreID)
	if err != nil {
		return nil, fmt.Errorf("gagal memverifikasi alokasi toko: %w", err)
	}
	if !isAssigned {
		return nil, errors.New("akses ditolak: Anda tidak memiliki penugasan resmi pada toko ini (BR-02)")
	}

	// 3. Business Rule BR-03: Period Cut-off Check
	txDate, err := time.Parse("2006-01-02", req.AttendanceDate)
	if err != nil {
		return nil, errors.New("format tanggal penjualan tidak valid (gunakan YYYY-MM-DD)")
	}

	cutOff, err := uc.configRepo.GetCutOff(ctx, txDate.Year(), int(txDate.Month()))
	if err == nil && cutOff != nil && cutOff.IsClosed {
		return nil, errors.New("transaksi ditolak: Periode buku untuk tanggal tersebut telah ditutup (cut-off) oleh Admin (BR-03)")
	}

	// 4. Anti-Tampering: Fetch Variant Master Prices directly from Database
	variantIDs := make([]uuid.UUID, 0, len(req.Items))
	for _, itm := range req.Items {
		variantIDs = append(variantIDs, itm.VariantID)
	}

	variantsMap, err := uc.productRepo.GetVariantsByIDs(ctx, variantIDs)
	if err != nil {
		return nil, fmt.Errorf("gagal mengambil data master harga varian: %w", err)
	}

	// 5. Server-Side Omset Recalculation
	var totalOmset float64
	var validItems []domain.DailyTransactionItem
	hasAtLeastOnePositiveQty := false

	for _, inputItm := range req.Items {
		masterVariant, exists := variantsMap[inputItm.VariantID]
		if !exists || !masterVariant.IsActive {
			return nil, fmt.Errorf("varian produk ID '%s' tidak ditemukan atau sudah dinonaktifkan", inputItm.VariantID)
		}

		if inputItm.Quantity > 0 {
			hasAtLeastOnePositiveQty = true
			subtotal := float64(inputItm.Quantity) * masterVariant.Price
			totalOmset += subtotal

			validItems = append(validItems, domain.DailyTransactionItem{
				ID:        uuid.New(),
				VariantID: inputItm.VariantID,
				Quantity:  inputItm.Quantity,
				UnitPrice: masterVariant.Price, // Locked to DB master price!
				Subtotal:  subtotal,
			})
		}
	}

	if !hasAtLeastOnePositiveQty {
		return nil, errors.New("setidaknya salah satu produk harus memiliki kuantitas terjual > 0")
	}

	// 6. Save in ACID Transaction
	txRecord := &domain.DailyTransaction{
		ID:              uuid.New(),
		UserID:          userID,
		StoreID:         req.StoreID,
		TransactionDate: req.AttendanceDate,
		TotalOmset:      totalOmset,
		IsLocked:        false,
		IdempotencyKey:  idempotencyKey,
	}

	if err := uc.txRepo.SaveTransactionWithItems(ctx, txRecord, validItems); err != nil {
		return nil, fmt.Errorf("gagal membukukan transaksi penjualan: %w", err)
	}

	// 7. Invalidate Target & Metrics Caches
	uc.cacheRepo.InvalidateUserCache(ctx, userID)
	uc.cacheRepo.InvalidateTargetCache(ctx, int(txDate.Month()), txDate.Year())

	txRecord.Items = validItems
	return txRecord, nil
}

func (uc *transactionUseCase) GetActiveProducts(ctx context.Context) ([]domain.Product, error) {
	// Try Redis cache first
	cacheKey := "products:active:all"
	var cachedProducts []domain.Product
	if uc.cacheRepo.GetJSON(ctx, cacheKey, &cachedProducts) {
		return cachedProducts, nil
	}

	products, err := uc.productRepo.ListActiveProductsWithVariants(ctx)
	if err != nil {
		return nil, err
	}

	// Cache for 24 hours
	uc.cacheRepo.SetJSON(ctx, cacheKey, products, 24*time.Hour)
	return products, nil
}
