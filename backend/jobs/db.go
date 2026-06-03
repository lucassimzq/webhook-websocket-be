package jobs

import "encore.dev/storage/sqldb"

var db = sqldb.NewDatabase("webhook_playground", sqldb.DatabaseConfig{
	Migrations: "./migrations",
})
