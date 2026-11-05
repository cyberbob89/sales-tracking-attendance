package scheduler

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"strings"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

// LeaveSchedulerConfig represents the dynamic configuration stored in app_configurations
type LeaveSchedulerConfig struct {
	ScheduledDate    string     `json:"scheduled_date"`
	ScheduledTime    string     `json:"scheduled_time"`
	MinTenureYears   int        `json:"min_tenure_years"`
	DefaultQuotaDays int        `json:"default_quota_days"`
	IsActive         bool       `json:"is_active"`
	LastRunAt        *time.Time `json:"last_run_at"`
}

// StartAnnualLeaveScheduler runs a dynamic background worker that checks app_configurations
// every 30 seconds and triggers leave quota renewal based on the date and time set by the admin.
func StartAnnualLeaveScheduler(ctx context.Context, pool *pgxpool.Pool) {
	go func() {
		ticker := time.NewTicker(30 * time.Second)
		defer ticker.Stop()

		loc, err := time.LoadLocation("Asia/Jakarta")
		if err != nil {
			loc = time.Local
		}

		var lastLoggedSchedule string

		// Execute initial check immediately upon startup
		checkAndExecuteScheduler(ctx, pool, loc, &lastLoggedSchedule)

		for {
			select {
			case <-ctx.Done():
				log.Println("🛑 [Leave Scheduler] Background scheduler worker stopped.")
				return
			case <-ticker.C:
				checkAndExecuteScheduler(ctx, pool, loc, &lastLoggedSchedule)
			}
		}
	}()
}

// checkAndExecuteScheduler inspects the database app_configurations row for annual_leave_scheduler
// and fires the renewal stored procedure if current time >= scheduled time.
func checkAndExecuteScheduler(ctx context.Context, pool *pgxpool.Pool, loc *time.Location, lastLoggedSchedule *string) {
	queryCtx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()

	var configJSON []byte
	err := pool.QueryRow(queryCtx, `
		SELECT config_value 
		FROM public.app_configurations 
		WHERE config_key = 'annual_leave_scheduler'
	`).Scan(&configJSON)

	if err != nil {
		// Table or config row might not be ready yet
		return
	}

	var cfg LeaveSchedulerConfig
	if err := json.Unmarshal(configJSON, &cfg); err != nil {
		log.Printf("⚠️ [Leave Scheduler] Failed to parse config JSON: %v", err)
		return
	}

	// Skip if admin disabled the scheduler
	if !cfg.IsActive {
		return
	}

	// Fallback defaults
	if cfg.MinTenureYears <= 0 {
		cfg.MinTenureYears = 1
	}
	if cfg.DefaultQuotaDays <= 0 {
		cfg.DefaultQuotaDays = 12
	}
	if strings.TrimSpace(cfg.ScheduledTime) == "" {
		cfg.ScheduledTime = "23:59:59"
	}
	if strings.TrimSpace(cfg.ScheduledDate) == "" {
		cfg.ScheduledDate = fmt.Sprintf("%d-12-31", time.Now().In(loc).Year())
	}

	// Format time string to HH:mm:ss if user supplied HH:mm
	timeParts := strings.Split(cfg.ScheduledTime, ":")
	if len(timeParts) == 2 {
		cfg.ScheduledTime = cfg.ScheduledTime + ":00"
	}

	scheduledTimeStr := cfg.ScheduledDate + " " + cfg.ScheduledTime
	scheduledTarget, err := time.ParseInLocation("2006-01-02 15:04:05", scheduledTimeStr, loc)
	if err != nil {
		log.Printf("⚠️ [Leave Scheduler] Invalid date/time format (%s): %v", scheduledTimeStr, err)
		return
	}

	now := time.Now().In(loc)

	// Log schedule info when changed or initially
	currentScheduleKey := fmt.Sprintf("%s|min:%d|quota:%d", scheduledTimeStr, cfg.MinTenureYears, cfg.DefaultQuotaDays)
	if *lastLoggedSchedule != currentScheduleKey {
		*lastLoggedSchedule = currentScheduleKey
		if now.Before(scheduledTarget) {
			log.Printf("📅 [Leave Scheduler] Dynamic schedule loaded from admin config: %s (in %v) [Min Tenure: %d yr, Quota: %d days]",
				scheduledTarget.Format("2006-01-02 15:04:05 MST"), time.Until(scheduledTarget).Round(time.Second), cfg.MinTenureYears, cfg.DefaultQuotaDays)
		} else {
			log.Printf("📅 [Leave Scheduler] Configured date/time %s is reached/past.", scheduledTarget.Format("2006-01-02 15:04:05 MST"))
		}
	}

	// Check if target time reached and has not yet run for this schedule
	if now.After(scheduledTarget) || now.Equal(scheduledTarget) {
		if cfg.LastRunAt == nil || cfg.LastRunAt.Before(scheduledTarget) {
			log.Printf("⏰ [Leave Scheduler] Target time reached (%s)! Executing leave quota renewal...", scheduledTarget.Format("2006-01-02 15:04:05"))

			renewCtx, renewCancel := context.WithTimeout(ctx, 30*time.Second)
			defer renewCancel()

			var affectedCount int
			err := pool.QueryRow(renewCtx, "SELECT affected_count FROM public.renew_annual_leave_balance($1, $2)", cfg.MinTenureYears, cfg.DefaultQuotaDays).Scan(&affectedCount)
			if err != nil {
				log.Printf("❌ [Leave Scheduler] Execution failed: %v", err)
				return
			}

			log.Printf("✅ [Leave Scheduler] Execution successful! Renewed leave balance to %d days for %d eligible employees (tenure >= %d year).",
				cfg.DefaultQuotaDays, affectedCount, cfg.MinTenureYears)

			// Update last_run_at and rollover scheduled_date to next year so it doesn't re-trigger and sets next year's schedule
			nowRun := now
			cfg.LastRunAt = &nowRun

			// Advance date to next year
			nextYearTarget := scheduledTarget.AddDate(1, 0, 0)
			cfg.ScheduledDate = nextYearTarget.Format("2006-01-02")

			updatedJSON, _ := json.Marshal(cfg)
			_, err = pool.Exec(ctx, `
				UPDATE public.app_configurations
				SET config_value = $1,
					updated_at = NOW()
				WHERE config_key = 'annual_leave_scheduler'
			`, updatedJSON)

			if err != nil {
				log.Printf("⚠️ [Leave Scheduler] Failed to save updated last_run_at to app_configurations: %v", err)
			} else {
				log.Printf("🔄 [Leave Scheduler] Rolled over next annual schedule to: %s %s", cfg.ScheduledDate, cfg.ScheduledTime)
			}
			*lastLoggedSchedule = "" // trigger re-log next tick
		}
	}
}
