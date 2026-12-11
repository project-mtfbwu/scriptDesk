-- OAS Script Desk · stage 1
CREATE TABLE channels (
  key TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  profile TEXT NOT NULL DEFAULT '{}',        -- North Star, message, ICP, voice, CTAs, formulas, automation switches
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE episodes (
  key TEXT PRIMARY KEY,                       -- OAS-108
  channel TEXT NOT NULL REFERENCES channels(key),
  title TEXT NOT NULL,                        -- the headline
  context TEXT NOT NULL DEFAULT '',           -- free text: what to search for, ideas, brainstorm
  meta TEXT NOT NULL DEFAULT '{}',            -- show, slot, date, job, aware, stage, gate, full, part
  progress INTEGER NOT NULL DEFAULT 0,        -- index of the desk the episode is at (same order as the page's DESKS)
  run_id TEXT,                                -- current Workflow instance
  run_status TEXT NOT NULL DEFAULT 'idle',    -- idle | running | paused | stopped | waiting | done | failed
  run_note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
-- Each desk's latest output. The same JSON is also written to R2 as the episode folder file.
CREATE TABLE desk_outputs (
  episode TEXT NOT NULL REFERENCES episodes(key),
  desk TEXT NOT NULL,
  data TEXT NOT NULL,
  file TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (episode, desk)
);
CREATE TABLE run_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  episode TEXT NOT NULL,
  desk TEXT NOT NULL,
  what TEXT NOT NULL,                         -- started | done | failed | skipped
  note TEXT NOT NULL DEFAULT '',
  at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX run_events_ep ON run_events(episode, id);
CREATE TABLE ai_usage (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  day TEXT NOT NULL,
  episode TEXT,
  model TEXT NOT NULL,
  what TEXT NOT NULL,
  input_tokens INTEGER NOT NULL DEFAULT 0,
  output_tokens INTEGER NOT NULL DEFAULT 0,
  usd REAL NOT NULL DEFAULT 0
);
CREATE INDEX ai_usage_ep ON ai_usage(episode);
