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
