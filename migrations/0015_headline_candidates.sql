-- Stability pipeline, phase 5: the Headline Intelligence Desk (spec section H, formula §9 and §13).
-- One row per candidate headline. The original Airtable record is never changed: its id and headline are kept here.
-- Add-only: a new table; no existing row changes.
CREATE TABLE IF NOT EXISTS headline_candidates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  channel TEXT NOT NULL REFERENCES channels(key),
  run TEXT NOT NULL DEFAULT '',                 -- the desk run that made it (its cost tag in ai_usage)
  mode TEXT NOT NULL,                           -- improve | discover | expand | investigate | season
  source_rec TEXT,                              -- the original Airtable record id (null for a pasted headline or an ICP idea)
  source_headline TEXT NOT NULL DEFAULT '',     -- the original headline, preserved word for word
  headline TEXT NOT NULL,                       -- the proposed headline (the founder may edit it)
  record TEXT NOT NULL DEFAULT '{}',            -- the full intelligence record (formula §9), JSON
  gate TEXT NOT NULL DEFAULT '{}',              -- the code checks of the quality gate (formula §12), JSON
  status TEXT NOT NULL DEFAULT 'discovered',    -- discovered → research_required → researched → founder_approved → script_production
  rejected INTEGER NOT NULL DEFAULT 0,
  reject_reason TEXT NOT NULL DEFAULT '',
  episode TEXT,                                 -- the episode key once "Develop this episode" made it
  airtable_rec TEXT,                            -- the new Airtable row, only after the founder's explicit write-back
  history TEXT NOT NULL DEFAULT '[]',           -- revision history: [{at, what, from, to}]
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS headline_candidates_channel ON headline_candidates(channel, status, id);
