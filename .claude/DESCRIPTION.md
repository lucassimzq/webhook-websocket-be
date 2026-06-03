# DESCRIPTION.md — BE Webhook And Websocket

A webhook delivery visualizer simulating real-time financial transaction flows.
Built as a portfolio project to demonstrate WebSocket-driven event systems, Go concurrency, and state machine design.

---

## Project Overview

FlowSim lets users trigger and watch a multi-step financial transaction (e.g. "Transfer RM 500 from Lucas to Vivien") process in real time. Each step is manually triggered by the user. The backend processes the step, then fires a WebSocket event back to the frontend to animate the state change. Steps can succeed or fail randomly, and failed steps can be retried.

---

## Tech Stack

| Layer | Choice |
|---|---|
| Backend | Go (Gin framework) |
| Frontend | React (Vite) |
| Realtime | WebSocket (gorilla/websocket) |
| Database | SQLite (mattn/go-sqlite3) |
| Styling | Tailwind CSS |
| Deployment | Docker (backend) + Vercel or static (frontend) |

---

## Project Structure

```
flowsim/
├── backend/
│   ├── main.go
│   ├── db/
│   │   ├── sqlite.go          # DB init, migrations
│   │   └── schema.sql
│   ├── handlers/
│   │   ├── jobs.go            # POST /jobs, GET /jobs/:id
│   │   ├── steps.go           # POST /jobs/:id/steps/:stepId/trigger
│   │   └── ws.go              # GET /ws WebSocket handler
│   ├── models/
│   │   ├── job.go
│   │   └── step.go
│   ├── simulation/
│   │   └── engine.go          # Step processing logic, randomized outcomes
│   ├── cron/
│   │   └── cleanup.go         # Weekly SQLite cleanup goroutine
│   └── hub/
│       └── hub.go             # WebSocket connection hub, broadcast logic
├── frontend/
│   ├── src/
│   │   ├── App.jsx
│   │   ├── components/
│   │   │   ├── JobBoard.jsx       # Main pipeline view
│   │   │   ├── StepCard.jsx       # Individual step card with states
│   │   │   ├── StatusBadge.jsx    # idle | processing | success | failed
│   │   │   └── NewJobModal.jsx    # Create new simulation
│   │   ├── hooks/
│   │   │   └── useWebSocket.js    # WS connection + event handling
│   │   └── api/
│   │       └── client.js          # REST calls to backend
│   ├── index.html
│   └── vite.config.js
├── docker-compose.yml
└── CLAUDE.md
```

---

## Database Schema (SQLite)

```sql
CREATE TABLE IF NOT EXISTS jobs (
    id          TEXT PRIMARY KEY,
    title       TEXT NOT NULL,
    amount      REAL NOT NULL,
    sender      TEXT NOT NULL,
    receiver    TEXT NOT NULL,
    status      TEXT NOT NULL DEFAULT 'pending', -- pending | running | completed | failed
    created_at  DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS steps (
    id           TEXT PRIMARY KEY,
    job_id       TEXT NOT NULL REFERENCES jobs(id),
    step_order   INTEGER NOT NULL,
    name         TEXT NOT NULL,
    status       TEXT NOT NULL DEFAULT 'idle', -- idle | processing | success | failed
    message      TEXT,
    triggered_at DATETIME,
    completed_at DATETIME
);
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
  "steps": [ ...all steps with status: idle ]
}
```

---

### GET /jobs/:id
Returns full job with all steps and their current state.

---

### POST /jobs/:id/steps/:stepId/trigger
User manually triggers a step. Backend processes it asynchronously and fires WebSocket events.

Rules:
- Only the **current active step** can be triggered (enforce order)
- If previous step is not `success`, reject with 400
- If step is already `processing`, reject with 409

---

### GET /ws
WebSocket upgrade endpoint. Client connects once per job session.
All events for that job are broadcast to connected clients.

---

## WebSocket Events (Backend → Frontend)

All events follow this envelope:

```json
{
  "event": "step.processing | step.success | step.failed | job.completed",
  "jobId": "uuid",
  "stepId": "uuid",
  "message": "Human readable message"
}
```

### Event Types

| Event | Trigger | Frontend Action |
|---|---|---|
| `step.processing` | Step triggered, backend working | Show spinner on step card |
| `step.success` | Step passed | Green checkmark animation, unlock next step |
| `step.failed` | Step failed randomly | Red X animation, show RETRY button |
| `job.completed` | All steps succeeded | Full completion animation on job board |

---

## Simulation Engine (backend/simulation/engine.go)

Each step has a configurable failure probability. Outcomes are randomized per trigger.
Add a small artificial delay (800ms–1500ms) to simulate real processing time before firing the WebSocket event.

### Transfer Money Steps

| Order | Name | Success Message | Failure Message | Fail % |
|---|---|---|---|---|
| 1 | Check Balance | "Balance sufficient: RM 2,400.00" | "Insufficient funds" | 20% |
| 2 | Check Daily Limit | "Daily limit OK: RM 800 / RM 5,000 used" | "Daily limit exceeded" | 20% |
| 3 | Verify Receiver Account | "Account verified: Vivien ✓" | "Receiver account not found" | 10% |
| 4 | Process Transfer | "Transfer processing confirmed" | "Transaction timeout, please retry" | 10% |
| 5 | Confirmation | "RM 500.00 sent to Vivien successfully 🎉" | — | 0% |

Step 5 never fails.

Failed steps reset to `idle` after 2 seconds so the RETRY button can re-trigger them.

---

## WebSocket Hub (backend/hub/hub.go)

- Maintain a map of `jobId → []WebSocket connections`
- On trigger, register the connection under that jobId
- On broadcast, send to all connections for that jobId
- On disconnect, remove from map cleanly
- Use mutex for concurrent map access

```go
type Hub struct {
    mu      sync.RWMutex
    clients map[string][]*websocket.Conn
}
```

---

## Cron Cleanup (backend/cron/cleanup.go)

Run a goroutine on startup that ticks every Sunday at midnight (use `robfig/cron` or a simple time.Sleep loop).

```go
// Delete jobs older than 7 days
DELETE FROM steps WHERE job_id IN (
    SELECT id FROM jobs WHERE created_at < datetime('now', '-7 days')
);
DELETE FROM jobs WHERE created_at < datetime('now', '-7 days');
```

---

## Frontend UI Spec

### Overall Aesthetic
- Dark theme (matches lucascodes.dev)
- Monospace / terminal feel
- Each step card has a left border that changes color by state
- Smooth transitions on all state changes (300ms ease)

### Step Card States

```
IDLE (locked)
┌──────────────────────────────────┐
│ ○  Check Balance                 │
│    Waiting...                    │
└──────────────────────────────────┘

READY TO TRIGGER (current step, previous succeeded)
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

### useWebSocket Hook

```js
// Connects to ws://localhost:8080/ws?jobId=xxx
// On message, dispatches to local state by event type
// Auto-reconnect on disconnect
// Cleanup on component unmount
```

---

## CORS

Backend must allow:
- `http://localhost:5173` in development
- Production frontend domain

---

## Environment Variables

```env
# backend/.env
PORT=8080
SQLITE_PATH=./data/flowsim.db
FRONTEND_URL=http://localhost:5173

# frontend/.env
VITE_API_URL=http://localhost:8080
VITE_WS_URL=ws://localhost:8080
```

---

## Docker (docker-compose.yml)

```yaml
services:
  backend:
    build: ./backend
    ports:
      - "8080:8080"
    volumes:
      - ./data:/app/data   # SQLite persistence
    env_file:
      - ./backend/.env
```

---

## Implementation Notes for Claude Code

- Use `github.com/gin-gonic/gin` for HTTP routing
- Use `github.com/gorilla/websocket` for WebSocket
- Use `github.com/mattn/go-sqlite3` for SQLite (requires CGO)
- Use `github.com/google/uuid` for ID generation
- Process step simulation in a goroutine so the HTTP response returns immediately, WebSocket event fires after delay
- Never block the WebSocket hub — use channels or non-blocking sends
- Frontend WebSocket hook should handle the case where the connection drops mid-session and reconnect automatically
- Keep all simulation logic in `simulation/engine.go`, not in handlers — handlers just call the engine
- Step triggering must validate order: step N can only be triggered if step N-1 is `success`

---

## What This Project Demonstrates

- WebSocket implementation in Go with a proper connection hub
- Event-driven state machine with ordered step transitions
- Goroutine-based async processing with concurrency-safe broadcast
- Randomized failure simulation with retry mechanics
- End-to-end product: backend, realtime layer, and interactive UI
