-- Block engine (docs/build/MASTER-FORMULA.md): one row per block run, and the Ask Anjay cards. Add-only.
-- Founder answers are not stored here: they go to kb_filings as kind 'founder_insight' (approved, embedded).

CREATE TABLE IF NOT EXISTS block_runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  episode TEXT NOT NULL,
  stage TEXT NOT NULL,
  block TEXT NOT NULL,
  version INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'running',     -- running | passed | asked | failed | skipped
  step TEXT NOT NULL DEFAULT '',              -- the step it is on, or the one that failed
  tries INTEGER NOT NULL DEFAULT 0,
  usd REAL NOT NULL DEFAULT 0,
  chain TEXT NOT NULL DEFAULT '{}',           -- the chain record (JSON)
  output TEXT NOT NULL DEFAULT '{}',          -- the block's output (JSON)
  "check" TEXT NOT NULL DEFAULT '{}',         -- the last QC result (JSON)
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (episode, stage, block, version)
);

CREATE TABLE IF NOT EXISTS asks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  episode TEXT NOT NULL,
  stage TEXT NOT NULL,
  block TEXT NOT NULL,
  version INTEGER NOT NULL,
  step TEXT NOT NULL DEFAULT '',
  card TEXT NOT NULL DEFAULT '{}',            -- the Ask Anjay card (JSON)
  status TEXT NOT NULL DEFAULT 'open',        -- open | answered | skipped
  answer TEXT NOT NULL DEFAULT '',
  action TEXT NOT NULL DEFAULT '',            -- approve | add | research | skip
  answered_by TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  answered_at TEXT
);

CREATE INDEX IF NOT EXISTS asks_open ON asks (episode, status);
