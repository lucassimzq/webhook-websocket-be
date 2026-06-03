package steps

import (
	"context"
	"fmt"
	"math/rand"
	"time"

	"encore.app/hub"
	"encore.dev/storage/sqldb"
)

var db = sqldb.Named("webhook_playground")

type stepSpec struct {
	successMsg func(sender, receiver string, amount float64) string
	failMsg    string
	failPct    int // 0–100
}

var specs = []stepSpec{
	{
		successMsg: func(_, _ string, _ float64) string {
			return "Balance sufficient: RM 2,400.00"
		},
		failMsg: "Insufficient funds",
		failPct: 20,
	},
	{
		successMsg: func(_, _ string, _ float64) string {
			return "Daily limit OK: RM 800 / RM 5,000 used"
		},
		failMsg: "Daily limit exceeded",
		failPct: 20,
	},
	{
		successMsg: func(_, receiver string, _ float64) string {
			return fmt.Sprintf("Account verified: %s ✓", receiver)
		},
		failMsg: "Receiver account not found",
		failPct: 10,
	},
	{
		successMsg: func(_, _ string, _ float64) string {
			return "Transfer processing confirmed"
		},
		failMsg: "Transaction timeout, please retry",
		failPct: 10,
	},
	{
		successMsg: func(_, receiver string, amount float64) string {
			return fmt.Sprintf("RM %.2f sent to %s successfully 🎉", amount, receiver)
		},
		failMsg: "",
		failPct: 0,
	},
}

// processStep runs in a goroutine: simulates work, persists result, broadcasts WS events.
func processStep(jobID, stepID string, stepOrder int, sender, receiver string, amount float64) {
	ctx := context.Background()

	delay := time.Duration(800+rand.Intn(700)) * time.Millisecond
	time.Sleep(delay)

	spec := specs[stepOrder-1]
	failed := spec.failPct > 0 && rand.Intn(100) < spec.failPct

	if failed {
		msg := spec.failMsg
		_, _ = db.Exec(ctx, `
			UPDATE steps SET status='failed', message=$1, completed_at=NOW()
			WHERE id=$2
		`, msg, stepID)

		hub.Global.Broadcast(jobID, hub.WSEvent{
			Event:   "step.failed",
			JobID:   jobID,
			StepID:  stepID,
			Message: msg,
		})

		// Reset to idle after 2s so RETRY can re-trigger.
		time.Sleep(2 * time.Second)
		_, _ = db.Exec(ctx, `UPDATE steps SET status='idle', message=NULL WHERE id=$1`, stepID)
		return
	}

	msg := spec.successMsg(sender, receiver, amount)
	_, _ = db.Exec(ctx, `
		UPDATE steps SET status='success', message=$1, completed_at=NOW()
		WHERE id=$2
	`, msg, stepID)

	hub.Global.Broadcast(jobID, hub.WSEvent{
		Event:   "step.success",
		JobID:   jobID,
		StepID:  stepID,
		Message: msg,
	})

	// Check if all steps succeeded → mark job completed.
	var remaining int
	_ = db.QueryRow(ctx, `
		SELECT COUNT(*) FROM steps WHERE job_id=$1 AND status != 'success'
	`, jobID).Scan(&remaining)

	if remaining == 0 {
		_, _ = db.Exec(ctx, `UPDATE jobs SET status='completed' WHERE id=$1`, jobID)
		hub.Global.Broadcast(jobID, hub.WSEvent{
			Event:   "job.completed",
			JobID:   jobID,
			Message: "All steps completed successfully",
		})
	}
}
