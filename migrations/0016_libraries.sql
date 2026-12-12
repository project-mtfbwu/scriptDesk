-- Stability pipeline, phase 6: the reuse libraries (spec "Libraries (Cloudflare)") and the learning loop (spec stage 13).
-- Add-only: five new tables; no existing row changes.
-- Library rows are written only from founder-approved data (the kept evidence when the dossier is OK'd, the kept cases,
-- the pattern approved at "you1", the KPI blocks) and are de-duplicated per channel by source URL plus claim (`dedupe`).
-- Every row keeps where it came from: the source URL, the evidence type, proves / doesn't prove, the date it was
-- checked, the episode and the channel. `removed` is the founder's Remove on the Library screen: the row stays so a
-- later harvest can't bring it back, but no desk reads it.

CREATE TABLE IF NOT EXISTS evidence_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  channel TEXT NOT NULL REFERENCES channels(key),
  episode TEXT NOT NULL,                        -- the episode it came from
  eid TEXT NOT NULL DEFAULT '',                 -- its id in that episode's evidence register (E004)
  kind TEXT NOT NULL DEFAULT '',                -- register kind: problem, buyer, pain, facts, counter, mechanism
  url TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT '',              -- the host
  evidence_type TEXT NOT NULL DEFAULT '',       -- spec stage 0 label (observed behaviour, independent research …)
  claim TEXT NOT NULL,                          -- what the source says (the register's finding)
  excerpt TEXT NOT NULL DEFAULT '',             -- the words on the page, when the desk kept them verbatim (for re-checks)
  proves TEXT NOT NULL DEFAULT '',
  doesnt_prove TEXT NOT NULL DEFAULT '',
  grp TEXT NOT NULL DEFAULT '',                 -- owner / customer (OAS), when the desk said so
  sheet INTEGER,                                -- the ICP sheet the episode used
  subniche TEXT NOT NULL DEFAULT '',
  checked TEXT NOT NULL,                        -- YYYY-MM-DD: when the page was last read and the claim found on it
  dedupe TEXT NOT NULL,                         -- url key + claim signature
  removed INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (channel, dedupe)
);
CREATE INDEX IF NOT EXISTS evidence_items_channel ON evidence_items(channel, removed, id);

CREATE TABLE IF NOT EXISTS case_library (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  channel TEXT NOT NULL REFERENCES channels(key),
  episode TEXT NOT NULL,
  eid TEXT NOT NULL DEFAULT '',
  url TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT '',
  brand TEXT NOT NULL DEFAULT '',
  name TEXT NOT NULL DEFAULT '',                -- brand · who
  class TEXT NOT NULL DEFAULT 'implementation', -- implementation | reported result | tested result (set by the Case hunter's code)
  tier INTEGER NOT NULL DEFAULT 4,
  evidence_type TEXT NOT NULL DEFAULT '',
  changed TEXT NOT NULL DEFAULT '',
  tool TEXT NOT NULL DEFAULT '',
  result TEXT NOT NULL DEFAULT '',              -- as stated on the page
  other_changes TEXT NOT NULL DEFAULT '',
  quote TEXT NOT NULL DEFAULT '',               -- verbatim on the page when it was checked
  country TEXT NOT NULL DEFAULT '',
  proves TEXT NOT NULL DEFAULT '',
  doesnt_prove TEXT NOT NULL DEFAULT '',
  pattern TEXT NOT NULL DEFAULT '',             -- the candidate pattern it was found for
  sheet INTEGER,
  subniche TEXT NOT NULL DEFAULT '',
  checked TEXT NOT NULL,
  dedupe TEXT NOT NULL,
  removed INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (channel, dedupe)
);
CREATE INDEX IF NOT EXISTS case_library_channel ON case_library(channel, removed, id);

CREATE TABLE IF NOT EXISTS pattern_library (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  channel TEXT NOT NULL REFERENCES channels(key),
  episode TEXT NOT NULL,
  name TEXT NOT NULL,                           -- the pattern's name
  gap TEXT NOT NULL DEFAULT '',                 -- the knowledge gap it closes
  summary TEXT NOT NULL DEFAULT '',
  md TEXT NOT NULL,                             -- the approved parts, in the founder's words (approvedPatternMd)
  sources TEXT NOT NULL DEFAULT '[]',           -- [{eid, url, type}]: the kept evidence the steps cite
  url TEXT NOT NULL DEFAULT '',                 -- the first cited source, or '' (a pattern is our method, not a page)
  evidence_type TEXT NOT NULL DEFAULT 'our strategic conclusion',
  proves TEXT NOT NULL DEFAULT '',
  doesnt_prove TEXT NOT NULL DEFAULT '',
  sheet INTEGER,
  subniche TEXT NOT NULL DEFAULT '',
  checked TEXT NOT NULL,                        -- the day the founder approved it
  dedupe TEXT NOT NULL,                         -- one row per episode: a re-approval updates it
  removed INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (channel, dedupe)
);
CREATE INDEX IF NOT EXISTS pattern_library_channel ON pattern_library(channel, removed, id);

CREATE TABLE IF NOT EXISTS metric_library (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  channel TEXT NOT NULL REFERENCES channels(key),
  episode TEXT NOT NULL,
  eid TEXT NOT NULL DEFAULT '',
  platform TEXT NOT NULL DEFAULT '',
  item TEXT NOT NULL DEFAULT 'metric',          -- metric | experiment
  name TEXT NOT NULL,                           -- exactly as the platform's page writes it
  place TEXT NOT NULL DEFAULT '',               -- menu path or report
  tells TEXT NOT NULL DEFAULT '',
  step TEXT NOT NULL DEFAULT '',                -- seen | clicked | converted | kept the margin
  url TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT '',
  evidence_type TEXT NOT NULL DEFAULT 'platform documentation',
  proves TEXT NOT NULL DEFAULT '',
  doesnt_prove TEXT NOT NULL DEFAULT '',
  checked TEXT NOT NULL,
  dedupe TEXT NOT NULL,
  removed INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (channel, dedupe)
);
CREATE INDEX IF NOT EXISTS metric_library_channel ON metric_library(channel, removed, id);

-- The learning loop (spec stage 13): after an episode is approved, proposed changes to its ICP sheet. Nothing is
-- applied until the founder accepts it in the ICP Library.
CREATE TABLE IF NOT EXISTS icp_proposals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  channel TEXT NOT NULL REFERENCES channels(key),
  sheet INTEGER NOT NULL,
  episode TEXT NOT NULL,
  kind TEXT NOT NULL,                           -- language | gap | status | question
  field TEXT NOT NULL DEFAULT '',               -- the sheet field (status, gap)
  current TEXT NOT NULL DEFAULT '',             -- the sheet's value and status when proposed
  proposed TEXT NOT NULL DEFAULT '',            -- the phrase, the verdict, the new status, or the question
  status_to TEXT NOT NULL DEFAULT '',           -- for status: observed_once | observed_repeatedly (set by code)
  evidence TEXT NOT NULL DEFAULT '[]',          -- [{eid, quote, url, date, platform, who, group, kind}]
  why TEXT NOT NULL DEFAULT '',
  state TEXT NOT NULL DEFAULT 'open',           -- open | accepted | dismissed
  dedupe TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  decided_at TEXT,
  UNIQUE (channel, sheet, dedupe)
);
CREATE INDEX IF NOT EXISTS icp_proposals_sheet ON icp_proposals(channel, state, sheet, id);
