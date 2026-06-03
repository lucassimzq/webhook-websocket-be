# CLAUDE.md — webhook-playground

A webhook + WebSocket visualizer that simulates real-time financial transaction flows.
Built as a portfolio project to demonstrate event-driven systems, Go concurrency, WebSocket state machines, and Encore's native PostgreSQL integration.

---

## Project Overview

webhook-playground lets users trigger and watch a multi-step financial transaction (e.g. "Transfer RM 500 from Lucas to Vivien") process in real time. Each step is manually triggered by the user. The backend processes the step asynchronously, then fires a WebSocket event back to the frontend to animate the state change. Steps can succeed or fail randomly, and failed steps can be retried.

---

## Tech Stack

| Layer | Choice |
|---|---|
| Backend | Go + Encore framework |
| Frontend | Next.js (App Router) |
| Realtime | WebSocket via Encore raw endpoints |
| Database | PostgreSQL (natively managed by Encore) |
| Styling | Tailwind CSS |
| Backend Deployment | Render (Docker image via `encore build docker`) |
| Frontend Deployment | Vercel |

---

## Project Structure

```
webhook-playground/
├── backend/                        ← Encore Go app
│   ├── encore.app                  ← Encore app config
│   ├── jobs/
│   │   ├── jobs.go                 ← POST /jobs, GET /jobs/:id
│   │   ├── db.go                   ← Encore SQLDatabase declaration
│   │   └── migrations/
│   │       └── 1_create_tables.up.sql
│   ├── steps/
│   │   ├── steps.go                ← POST /jobs/:id/steps/:stepId/trigger
│   │   └── engine.go               ← Simulation logic, randomized outcomes
│   ├── ws/
│   │   ├── ws.go                   ← Raw WebSocket endpoint
│   │   └── hub.go                  ← Connection hub, broadcast logic
│   └── cron/
│       └── cleanup.go              ← Weekly cleanup cron job
├── frontend/                       ← Next.js app
│   ├── app/
│   │   ├── page.tsx                ← Home, create new job
│   │   └── jobs/[id]/page.tsx      ← Live pipeline view
│   ├── components/
│   │   ├── JobBoard.tsx
│   │   ├── StepCard.tsx
│   │   └── NewJobForm.tsx
│   ├── hooks/
│   │   └── useWebSocket.ts
│   └── lib/
│       └── api.ts                  ← REST client
├── CLAUDE.md
└── README.md
```

---

## Encore-Specific Patterns

### Declaring the PostgreSQL database

Encore manages the database automatically — no connection strings needed in code.

```go
// jobs/db.go
package jobs

import "encore.dev/storage/sqldb"

var db = sqldb.NewDatabase("webhook_playground", sqldb.DatabaseConfig{
    Migrations: "./migrations",
})
```

Encore provisions a real PostgreSQL instance locally on `encore run` and in production on deploy.

### Defining services and APIs

```go
// jobs/jobs.go
package jobs

// encore:service
type Service struct{}

// encore:api public method=POST path=/jobs
func (s *Service) CreateJob(ctx context.Context, req *CreateJobRequest) (*JobResponse, error) {
    // ...
}

// encore:api public method=GET path=/jobs/:id
func (s *Service) GetJob(ctx context.Context, id string) (*JobResponse, error) {
    // ...
}
```

### WebSocket via Raw Endpoint

Encore does not natively abstract WebSockets — use a raw endpoint:

```go
// ws/ws.go
package ws

import "net/http"

// encore:api public raw method=GET path=/ws
func WebSocketHandler(w http.ResponseWriter, req *http.Request) {
    // Upgrade to WebSocket using gorilla/websocket
    // Register connection in hub by jobId (from query param)
}
```

### Cron Job for Cleanup

```go
// cron/cleanup.go
package cron

import "encore.dev/cron"

// Runs every Sunday at midnight
var _ = cron.NewJob("weekly-cleanup", cron.JobConfig{
    Title:    "Clean up old jobs",
    Schedule: "0 0 * * 0",
    Endpoint: CleanupJobs,
})

// encore:api private
func CleanupJobs(ctx context.Context) error {
    // DELETE FROM steps WHERE job_id IN (SELECT id FROM jobs WHERE created_at < NOW() - INTERVAL '7 days')
    // DELETE FROM jobs WHERE created_at < NOW() - INTERVAL '7 days'
}
```

---

## Database Schema

```sql
-- jobs/migrations/1_create_tables.up.sql

CREATE TABLE IF NOT EXISTS jobs (
    id          TEXT PRIMARY KEY,
    title       TEXT NOT NULL,
    amount      NUMERIC(10,2) NOT NULL,
    sender      TEXT NOT NULL,
    receiver    TEXT NOT NULL,
    status      TEXT NOT NULL DEFAULT 'pending',
    created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- status: pending | running | completed | failed

CREATE TABLE IF NOT EXISTS steps (
    id           TEXT PRIMARY KEY,
    job_id       TEXT NOT NULL REFERENCES jobs(id),
    step_order   INTEGER NOT NULL,
    name         TEXT NOT NULL,
    status       TEXT NOT NULL DEFAULT 'idle',
    message      TEXT,
    triggered_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ
);

-- status: idle | processing | success | failed
```

---

## API Endpoints

### POST /jobs
Create a new simulation job. Initializes all steps in `idle` state.

**Request:**
```json
{
  "sender": "Lucas",
  "receiver": "Vivien",
  "amount": 500.00
}
```

**Response:**
```json
{
  "jobId": "uuid",
  "title": "Transfer: Lucas → Vivien",
  "status": "pending",
  "steps": [ ...all 5 steps with status: idle ]
}
```

---

### GET /jobs/:id
Returns full job with all steps and current state.

---

### POST /jobs/:id/steps/:stepId/trigger
User manually triggers a step. Backend processes asynchronously in a goroutine, fires WebSocket events on completion.

**Validation rules:**
- Only trigger the current active step (enforce order — step N requires step N-1 to be `success`)
- If step is already `processing`, return 409
- If previous step is not `success`, return 400

**Response:** returns immediately with 202 Accepted. State updates arrive via WebSocket.

---

### GET /ws?jobId=xxx
Raw WebSocket endpoint. Client connects once per job session and receives all events for that job.

---

## WebSocket Events (Backend → Frontend)

All events use this envelope:

```json
{
  "event": "step.processing | step.success | step.failed | job.completed",
  "jobId": "uuid",
  "stepId": "uuid",
  "message": "Human readable result message"
}
```

| Event | When | Frontend Action |
|---|---|---|
| `step.processing` | Step triggered, goroutine started | Show spinner, amber border |
| `step.success` | Step passed | Green checkmark animation, unlock next step |
| `step.failed` | Step failed randomly | Red X animation, show RETRY button |
| `job.completed` | All steps succeeded | Full success animation |

---

## Simulation Engine (steps/engine.go)

Process each step in a goroutine. Add an artificial delay of 800ms–1500ms before firing the WebSocket event to simulate real processing time.

### Transfer Money Steps

| Order | Name | Success Message | Failure Message | Fail % |
|---|---|---|---|---|
| 1 | Check Balance | "Balance sufficient: RM 2,400.00" | "Insufficient funds" | 20% |
| 2 | Check Daily Limit | "Daily limit OK: RM 800 / RM 5,000 used" | "Daily limit exceeded" | 20% |
| 3 | Verify Receiver Account | "Account verified: Vivien ✓" | "Receiver account not found" | 10% |
| 4 | Process Transfer | "Transfer processing confirmed" | "Transaction timeout, please retry" | 10% |
| 5 | Confirmation | "RM 500.00 sent to Vivien successfully 🎉" | — | 0% |

Step 5 never fails. Failed steps reset status to `idle` after 2 seconds so RETRY can re-trigger.

---

## WebSocket Hub (ws/hub.go)

```go
type Hub struct {
    mu      sync.RWMutex
    clients map[string][]*websocket.Conn  // jobId → connections
}

func (h *Hub) Register(jobId string, conn *websocket.Conn)
func (h *Hub) Unregister(jobId string, conn *websocket.Conn)
func (h *Hub) Broadcast(jobId string, event WSEvent)
```

- Use a single hub instance (package-level var)
- Mutex on all map reads/writes
- Non-blocking sends — if a write fails (client disconnected), remove the connection silently
- Hub is shared between the `ws` package and `steps` package via a shared package or dependency injection

---

## Frontend UI Spec

### Step Card States

```
IDLE (locked)
┌──────────────────────────────────┐
│ ○  Check Balance                 │  ← grey border
│    Waiting...                    │
└──────────────────────────────────┘

READY TO TRIGGER
┌──────────────────────────────────┐  ← pulsing blue border
│ ◉  Check Balance          [▶ RUN]│
│    Ready                         │
└──────────────────────────────────┘

PROCESSING
┌──────────────────────────────────┐  ← amber border
│ ⟳  Check Balance                 │  ← spinning icon
│    Processing...                 │
└──────────────────────────────────┘

SUCCESS
┌──────────────────────────────────┐  ← green border
│ ✓  Check Balance                 │
│    Balance sufficient: RM 2,400  │
└──────────────────────────────────┘

FAILED
┌──────────────────────────────────┐  ← red border
│ ✗  Check Balance       [↺ RETRY] │
│    Insufficient funds            │
└──────────────────────────────────┘
```

### useWebSocket Hook (hooks/useWebSocket.ts)

```ts
// Connects to wss://<backend>/ws?jobId=xxx
// Dispatches incoming events to update local step state
// Auto-reconnects on disconnect with exponential backoff
// Cleans up on component unmount
```

---

## CORS

Configure CORS in Encore via `encore.app` or middleware to allow:
- `http://localhost:3000` in development
- Production Vercel domain in production

---

## Environment Variables

```env
# frontend/.env.local
NEXT_PUBLIC_API_URL=http://localhost:4000
NEXT_PUBLIC_WS_URL=ws://localhost:4000
```

Backend environment is managed by Encore — no `.env` needed for DB credentials locally.
In production, set `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_WS_URL` to the Render service URL in Vercel's environment settings.

---

## Deployment

### Backend → Render

Encore builds a self-contained Docker image:

```bash
encore build docker webhook-playground:latest --arch=amd64
```

Push to Docker Hub or GitHub Container Registry, then point Render to that image.

Render will need these environment variables set (from Encore's infra config for self-hosting):
- `ENCORE_RUNTIME_CONFIG` — generated by `encore build` for self-host
- PostgreSQL connection details — provision a Render PostgreSQL instance and wire it in

Refer to Encore self-hosting docs: https://encore.dev/docs/go/self-host/configure-infra

### Frontend → Vercel

- Connect GitHub repo, set root directory to `frontend/`
- Set `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_WS_URL` to the Render backend URL
- Vercel handles the rest automatically

### Subdomain
- `webhook-playground.lucascodes.dev` → Vercel (frontend)
- `api.webhook-playground.lucascodes.dev` → Render (backend) ← optional, or use Render's default URL

---

## Implementation Notes for Claude Code

- Install Encore CLI first: `brew install encoredev/tap/encore` (Mac) or see encore.dev/docs/go/install
- Init the backend with: `encore app create backend --example=empty`
- WebSocket hub must be a package-level singleton — instantiate once, share via import
- Step triggering returns 202 immediately; all state changes arrive via WebSocket only
- Never block inside the hub's Broadcast — use a select with a default case to drop slow clients
- Keep simulation logic in `steps/engine.go`, not in the handler
- Frontend should poll GET /jobs/:id once on mount to hydrate initial state, then switch to WebSocket for live updates
- Use `gorilla/websocket` for the raw WebSocket endpoint — Encore does not include a WS library
- Encore's cron jobs require the function to be an `encore:api` — mark cleanup as `private` so it's not publicly accessible

---

## What This Project Demonstrates

- WebSocket implementation in Go with a concurrency-safe connection hub
- Event-driven state machine with ordered, validated step transitions
- Encore framework: native PostgreSQL, automatic API docs, built-in observability
- Goroutine-based async processing decoupled from HTTP response cycle
- Randomized failure simulation with retry mechanics
- Full-stack product ownership: backend, realtime layer, animated UI, deployment
