package jobs

import (
	"context"
	"fmt"
	"time"

	"encore.dev/beta/errs"
	"github.com/google/uuid"
)

//encore:service
type Service struct{}

// CreateJobRequest is the payload for POST /jobs.
type CreateJobRequest struct {
	Sender   string  `json:"sender"`
	Receiver string  `json:"receiver"`
	Amount   float64 `json:"amount"`
}

// StepResponse represents a single pipeline step.
type StepResponse struct {
	ID          string     `json:"id"`
	JobID       string     `json:"jobId"`
	StepOrder   int        `json:"stepOrder"`
	Name        string     `json:"name"`
	Status      string     `json:"status"`
	Message     *string    `json:"message"`
	TriggeredAt *time.Time `json:"triggeredAt"`
	CompletedAt *time.Time `json:"completedAt"`
}

// JobResponse is returned by CreateJob and GetJob.
type JobResponse struct {
	JobID     string         `json:"jobId"`
	Title     string         `json:"title"`
	Amount    float64        `json:"amount"`
	Sender    string         `json:"sender"`
	Receiver  string         `json:"receiver"`
	Status    string         `json:"status"`
	CreatedAt time.Time      `json:"createdAt"`
	Steps     []StepResponse `json:"steps"`
}

// stepDefinitions defines the fixed pipeline for every job.
var stepDefinitions = []string{
	"Check Balance",
	"Check Daily Limit",
	"Verify Receiver Account",
	"Process Transfer",
	"Confirmation",
}

// CreateJob creates a new simulation job with all steps in idle state.
//
//encore:api public method=POST path=/jobs
func (s *Service) CreateJob(ctx context.Context, req *CreateJobRequest) (*JobResponse, error) {
	if req.Sender == "" || req.Receiver == "" || req.Amount <= 0 {
		return nil, &errs.Error{Code: errs.InvalidArgument, Message: "sender, receiver, and amount are required"}
	}

	jobID := uuid.New().String()
	title := fmt.Sprintf("Transfer: %s → %s", req.Sender, req.Receiver)

	_, err := db.Exec(ctx, `
		INSERT INTO jobs (id, title, amount, sender, receiver, status)
		VALUES ($1, $2, $3, $4, $5, 'pending')
	`, jobID, title, req.Amount, req.Sender, req.Receiver)
	if err != nil {
		return nil, errs.Wrap(err, "create job")
	}

	steps := make([]StepResponse, len(stepDefinitions))
	for i, name := range stepDefinitions {
		stepID := uuid.New().String()
		_, err := db.Exec(ctx, `
			INSERT INTO steps (id, job_id, step_order, name, status)
			VALUES ($1, $2, $3, $4, 'idle')
		`, stepID, jobID, i+1, name)
		if err != nil {
			return nil, errs.Wrap(err, "create step")
		}
		steps[i] = StepResponse{
			ID:        stepID,
			JobID:     jobID,
			StepOrder: i + 1,
			Name:      name,
			Status:    "idle",
		}
	}

	return &JobResponse{
		JobID:    jobID,
		Title:    title,
		Amount:   req.Amount,
		Sender:   req.Sender,
		Receiver: req.Receiver,
		Status:   "pending",
		Steps:    steps,
	}, nil
}

// GetJobParams holds the path param for GET /jobs/:id.
type GetJobParams struct {
	ID string `json:"id"`
}

// GetJob returns the full job with all steps and current state.
//
//encore:api public method=GET path=/jobs/:id
func (s *Service) GetJob(ctx context.Context, id string) (*JobResponse, error) {
	var job JobResponse
	var createdAt time.Time
	err := db.QueryRow(ctx, `
		SELECT id, title, amount, sender, receiver, status, created_at
		FROM jobs WHERE id = $1
	`, id).Scan(&job.JobID, &job.Title, &job.Amount, &job.Sender, &job.Receiver, &job.Status, &createdAt)
	if err != nil {
		return nil, &errs.Error{Code: errs.NotFound, Message: "job not found"}
	}
	job.CreatedAt = createdAt

	rows, err := db.Query(ctx, `
		SELECT id, job_id, step_order, name, status, message, triggered_at, completed_at
		FROM steps WHERE job_id = $1 ORDER BY step_order
	`, id)
	if err != nil {
		return nil, errs.Wrap(err, "query steps")
	}
	defer rows.Close()

	for rows.Next() {
		var step StepResponse
		err := rows.Scan(
			&step.ID, &step.JobID, &step.StepOrder, &step.Name,
			&step.Status, &step.Message, &step.TriggeredAt, &step.CompletedAt,
		)
		if err != nil {
			return nil, errs.Wrap(err, "scan step")
		}
		job.Steps = append(job.Steps, step)
	}

	return &job, nil
}
