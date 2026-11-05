package postgres

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/salestracking/backend/internal/domain"
)

type attendanceRepo struct {
	pool *pgxpool.Pool
}

func NewAttendanceRepository(pool *pgxpool.Pool) domain.AttendanceRepository {
	return &attendanceRepo{pool: pool}
}

func (r *attendanceRepo) CheckIn(ctx context.Context, att *domain.Attendance) error {
	if att.ID == uuid.Nil {
		att.ID = uuid.New()
	}
	if att.CheckInTime.IsZero() {
		att.CheckInTime = time.Now()
	}

	query := `
		INSERT INTO attendances (id, user_id, store_id, date, status, check_in_time, latitude, longitude, notes, created_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())
		ON CONFLICT (user_id, store_id, date) DO UPDATE
		SET status = EXCLUDED.status,
		    check_in_time = EXCLUDED.check_in_time,
		    latitude = EXCLUDED.latitude,
		    longitude = EXCLUDED.longitude,
		    notes = EXCLUDED.notes
	`
	_, err := r.pool.Exec(ctx, query, att.ID, att.UserID, att.StoreID, att.Date, string(att.Status), att.CheckInTime, att.Latitude, att.Longitude, att.Notes)
	return err
}

func (r *attendanceRepo) CheckOut(ctx context.Context, userID uuid.UUID, storeID uuid.UUID, date string, checkOutTime time.Time, notes string) error {
	query := `
		UPDATE attendances 
		SET check_out_time = $1,
		    notes = CASE WHEN $2 != '' THEN COALESCE(notes || ' | ', '') || $2 ELSE notes END
		WHERE user_id = $3 AND store_id = $4 AND date = $5::date
	`
	res, err := r.pool.Exec(ctx, query, checkOutTime, notes, userID, storeID, date)
	if err != nil {
		return err
	}
	if res.RowsAffected() == 0 {
		return errors.New("data absensi masuk belum tercatat untuk toko penempatan ini pada hari ini")
	}
	return nil
}

func (r *attendanceRepo) GetByUserAndDate(ctx context.Context, userID uuid.UUID, date string) (*domain.Attendance, error) {
	query := `
		SELECT a.id, a.user_id, a.store_id, COALESCE(s.store_name, ''), COALESCE(s.store_code, ''), 
		       a.date::text, a.status, a.check_in_time, a.check_out_time, a.latitude, a.longitude, a.notes, a.created_at
		FROM attendances a
		LEFT JOIN stores s ON s.id = a.store_id
		WHERE a.user_id = $1 AND a.date = $2::date
		ORDER BY a.check_in_time DESC
		LIMIT 1
	`
	var att domain.Attendance
	var statusStr string
	err := r.pool.QueryRow(ctx, query, userID, date).Scan(
		&att.ID, &att.UserID, &att.StoreID, &att.StoreName, &att.StoreCode,
		&att.Date, &statusStr, &att.CheckInTime, &att.CheckOutTime, &att.Latitude, &att.Longitude, &att.Notes, &att.CreatedAt,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, nil
		}
		return nil, err
	}
	att.Status = domain.AttendanceStatus(statusStr)
	return &att, nil
}

func (r *attendanceRepo) GetHistoryByUser(ctx context.Context, userID uuid.UUID, startDate, endDate string) ([]domain.Attendance, error) {
	query := `
		SELECT a.id, a.user_id, a.store_id, COALESCE(s.store_name, ''), COALESCE(s.store_code, ''),
		       a.date::text, a.status, a.check_in_time, a.check_out_time, a.latitude, a.longitude, a.notes, a.created_at
		FROM attendances a
		LEFT JOIN stores s ON s.id = a.store_id
		WHERE a.user_id = $1 AND a.date BETWEEN $2::date AND $3::date
		ORDER BY a.date DESC, a.check_in_time DESC
	`
	rows, err := r.pool.Query(ctx, query, userID, startDate, endDate)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var results []domain.Attendance
	for rows.Next() {
		var att domain.Attendance
		var statusStr string
		err := rows.Scan(
			&att.ID, &att.UserID, &att.StoreID, &att.StoreName, &att.StoreCode,
			&att.Date, &statusStr, &att.CheckInTime, &att.CheckOutTime, &att.Latitude, &att.Longitude, &att.Notes, &att.CreatedAt,
		)
		if err != nil {
			return nil, err
		}
		att.Status = domain.AttendanceStatus(statusStr)
		results = append(results, att)
	}
	return results, nil
}

func (r *attendanceRepo) GetSummaryByUser(ctx context.Context, userID uuid.UUID, month, year int) (*domain.AttendanceSummary, error) {
	query := `
		SELECT 
			COUNT(CASE WHEN status = 'hadir' THEN 1 END) as total_hadir,
			COUNT(CASE WHEN status = 'off' THEN 1 END) as total_off,
			COUNT(CASE WHEN status = 'training' THEN 1 END) as total_training
		FROM attendances
		WHERE user_id = $1 
		  AND EXTRACT(MONTH FROM date) = $2 
		  AND EXTRACT(YEAR FROM date) = $3
	`
	var summary domain.AttendanceSummary
	err := r.pool.QueryRow(ctx, query, userID, month, year).Scan(
		&summary.TotalCheckIn,
		&summary.TotalOffDay,
		&summary.TotalTraining,
	)
	if err != nil {
		return nil, fmt.Errorf("failed to aggregate attendance: %w", err)
	}
	return &summary, nil
}
