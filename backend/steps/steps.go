package steps

import (
	"context"
	"time"

	"encore.app/hub"
	"encore.dev/beta/errs"
)

//encore:service
type Service struct{}

// TriggerParams holds path params for the trigger endpoint.
type TriggerParams struct {
	ID     string `json:"id"`
	StepID string `json:"stepId"`
}

// TriggerResponse is returned immediately with 202.
type TriggerResponse struct {
	Accepted bool `json:"accepted"`
}

// TriggerStep manually triggers a pipeline step.
// Returns 202 immediately; state updates arrive via WebSocket.
//
//encore:api public method=POST path=/jobs/:id/steps/:stepId/trigger
func (s *Service) TriggerStep(ctx context.Context, id string, stepId string) (*TriggerResponse, error) {
	// Load current step.
	var stepStatus string
	var stepOrder int
	err := db.QueryRow(ctx, `
		SELECT status, step_order FROM steps WHERE id=$1 AND job_id=$2
	`, stepId, id).Scan(&stepStatus, &stepOrder)
	if err != nil {
		return nil, &errs.Error{Code: errs.NotFound, Message: "step not found"}
	}

	if stepStatus == "processing" {
		return nil, &errs.Error{Code: errs.Aborted, Message: "step is already processing"}
	}
	if stepStatus == "success" {
		return nil, &errs.Error{Code: errs.FailedPrecondition, Message: "step already succeeded"}
	}

	// Enforce ordering: previous step must be success (if not the first step).
	if stepOrder > 1 {
		var prevStatus string
		err = db.QueryRow(ctx, `
			SELECT status FROM steps WHERE job_id=$1 AND step_order=$2
		`, id, stepOrder-1).Scan(&prevStatus)
		if err != nil || prevStatus != "success" {
			return nil, &errs.Error{Code: errs.FailedPrecondition, Message: "previous step must complete first"}
		}
	}

	// Mark step as processing.
	now := time.Now()
	_, err = db.Exec(ctx, `
		UPDATE steps SET status='processing', triggered_at=$1, message=NULL WHERE id=$2
	`, now, stepId)
	if err != nil {
		return nil, errs.Wrap(err, "update step")
	}

	// Mark job as running on first trigger.
	_, _ = db.Exec(ctx, `UPDATE jobs SET status='running' WHERE id=$1 AND status='pending'`, id)

	// Broadcast processing event.
	hub.Global.Broadcast(id, hub.WSEvent{
		Event:   "step.processing",
		JobID:   id,
		StepID:  stepId,
		Message: "Processing...",
	})

	// Load job metadata for the engine.
	var sender, receiver string
	var amount float64
	_ = db.QueryRow(ctx, `SELECT sender, receiver, amount FROM jobs WHERE id=$1`, id).
		Scan(&sender, &receiver, &amount)

	go processStep(id, stepId, stepOrder, sender, receiver, amount)

	return &TriggerResponse{Accepted: true}, nil
}
