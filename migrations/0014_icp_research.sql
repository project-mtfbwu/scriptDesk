-- Stability pipeline, phase 2: the ICP sheet researcher (spec stage 2). Add-only: two new columns, no row changes.
-- conflicts: evidence that disagrees with a sheet value, kept for the founder to resolve (never applied by itself).
-- research: the last research run (when, model, cost, searches, what is still hypothesis).
ALTER TABLE icp_sheets ADD COLUMN conflicts TEXT NOT NULL DEFAULT '[]';
ALTER TABLE icp_sheets ADD COLUMN research TEXT NOT NULL DEFAULT '{}';
