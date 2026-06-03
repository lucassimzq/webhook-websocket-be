package cleanup

import (
	"context"

	"encore.dev/cron"
	"encore.dev/storage/sqldb"
)

var db = sqldb.Named("webhook_playground")

var _ = cron.NewJob("weekly-cleanup", cron.JobConfig{
	Title:    "Clean up old jobs",
	Schedule: "0 0 * * 0",
	Endpoint: CleanupJobs,
})

// CleanupJobs deletes jobs and steps older than 7 days.
//
//encore:api private
func CleanupJobs(ctx context.Context) error {
	_, err := db.Exec(ctx, `
		DELETE FROM steps WHERE job_id IN (
			SELECT id FROM jobs WHERE created_at < NOW() - INTERVAL '7 days'
		)
	`)
	if err != nil {
		return err
	}
	_, err = db.Exec(ctx, `DELETE FROM jobs WHERE created_at < NOW() - INTERVAL '7 days'`)
	return err
}
