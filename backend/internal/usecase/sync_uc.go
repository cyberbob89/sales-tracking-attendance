package usecase

import (
	"context"

	"github.com/google/uuid"
	"github.com/salestracking/backend/internal/domain"
)

type SyncUseCase interface {
	ProcessBatchSync(ctx context.Context, userID uuid.UUID, req domain.BatchSyncRequest) (*domain.BatchSyncResponse, error)
}

type syncUseCase struct {
	txUC TransactionUseCase
}

func NewSyncUseCase(txUC TransactionUseCase) SyncUseCase {
	return &syncUseCase{txUC: txUC}
}

func (uc *syncUseCase) ProcessBatchSync(ctx context.Context, userID uuid.UUID, req domain.BatchSyncRequest) (*domain.BatchSyncResponse, error) {
	results := make([]domain.OutboxSyncResult, 0, len(req.Transactions))
	processedCount := 0

	for _, item := range req.Transactions {
		idemKey := item.IdempotencyKey

		sellOutReq := domain.SellOutRequest{
			StoreID:        item.StoreID,
			AttendanceDate: item.AttendanceDate,
			Items:          item.Items,
		}

		txRecord, err := uc.txUC.SubmitSellOut(ctx, userID, sellOutReq, &idemKey)
		if err != nil {
			// Mark rejected item specifically without rolling back other valid items
			results = append(results, domain.OutboxSyncResult{
				OutboxID: item.OutboxID,
				Status:   "REJECTED",
				Message:  err.Error(),
			})
		} else {
			processedCount++
			results = append(results, domain.OutboxSyncResult{
				OutboxID: item.OutboxID,
				Status:   "SUCCESS",
				Message:  "Transaksi berhasil disinkronkan",
				Omset:    txRecord.TotalOmset,
			})
		}
	}

	return &domain.BatchSyncResponse{
		Processed: processedCount,
		Results:   results,
	}, nil
}
