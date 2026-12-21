-- V3 newsroom, Tab 1 (the home tab). Add-only: two new tables; no existing row changes.
--
-- tab1_runs: one row per Tab 1 run of an episode. A re-apply (the founder changed an input) is a new version;
-- the board (North Star lock, PMF hypothesis H0–H6, KPI answers, filings, parallels, gaps) is kept whole in R2
-- (episodes/<key>/tab1/v<n>.json) and its summary here, so the page lists versions without opening R2.
--
-- kb_filings: the channel's own knowledge base. A filing is one fact, case, parallel, objection or owner quote that
-- a Tab 1 run found, with where it came from. It is written as 'pending' and becomes 'approved' only when the
-- founder approves the board, so nothing unchecked is reused. Each channel writes only its own rows (`channel`);
-- the other channels' stores (P24, brainstorm, Nilmek, think-bank, pgs-strategy) are read through Vectorize and never
-- written. `expires` is when a category figure goes stale (category intelligence ages in 6–12 months; psychology
-- and canon don't expire).

CREATE TABLE IF NOT EXISTS tab1_runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  episode TEXT NOT NULL,
  version INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'running',     -- running | ready | approved | failed | stopped
  note TEXT NOT NULL DEFAULT '',              -- live step or the failure
  inputs TEXT NOT NULL DEFAULT '{}',          -- the founder's inputs for this version (angle, message, CTA, pains, data, locks)
  turns INTEGER NOT NULL DEFAULT 0,
  usd REAL NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (episode, version)
);

CREATE TABLE IF NOT EXISTS kb_filings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  channel TEXT NOT NULL REFERENCES channels(key),
  episode TEXT NOT NULL,
  fid TEXT NOT NULL,                          -- its id on the board (F07)
  kind TEXT NOT NULL,                         -- fact | case | parallel | objection | owner_voice | customer_voice | canon
  layer TEXT NOT NULL DEFAULT 'category',     -- canon | category | case | episode
  category TEXT NOT NULL DEFAULT '',          -- e.g. furniture retail, India
  claim TEXT NOT NULL,
  excerpt TEXT NOT NULL DEFAULT '',           -- the words on the page, word for word, when verified
  url TEXT NOT NULL DEFAULT '',
  source_tier TEXT NOT NULL DEFAULT '',       -- primary | research | press | vendor | forum | llm | canon
  grade TEXT NOT NULL DEFAULT 'lead',         -- finding (2 independent sources or a verified primary) | lead
  verified INTEGER NOT NULL DEFAULT 0,        -- 1 when the excerpt was found on the page we read
  tags TEXT NOT NULL DEFAULT '[]',            -- reuse tags (JSON array): KPI ids, psychology, shift…
  expires TEXT,                               -- YYYY-MM-DD, NULL for canon / psychology
  status TEXT NOT NULL DEFAULT 'pending',     -- pending | approved | removed
  vector_id TEXT,                             -- its id in the REFS index (namespace = channel) once approved
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (channel, episode, fid)
);

CREATE INDEX IF NOT EXISTS kb_filings_channel ON kb_filings (channel, status, kind);
