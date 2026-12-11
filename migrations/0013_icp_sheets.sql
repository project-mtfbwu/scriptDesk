-- Stability pipeline, phase 1: the ICP Library. One row per channel × sub-niche (the founder's "ICP Reality Sheet",
-- Stability formula §3). Add-only: a new table; no existing row changes.
CREATE TABLE IF NOT EXISTS icp_sheets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  channel TEXT NOT NULL REFERENCES channels(key),
  name TEXT NOT NULL,                          -- the sub-niche, in the founder's words ("Furniture showroom owner")
  fields TEXT NOT NULL DEFAULT '{}',           -- {field: {value, status, evidence?: [{quote, url, date, platform, who, group}]}}
  language TEXT NOT NULL DEFAULT '[]',         -- exact phrases this audience uses (the ICP researcher fills it in phase 2)
  questions TEXT NOT NULL DEFAULT '[]',        -- what research should check, from the drafter
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS icp_sheets_channel ON icp_sheets(channel, id);
