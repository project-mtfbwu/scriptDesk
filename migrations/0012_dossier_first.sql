-- 2026-11-25: the dossier moved ahead of Angle, assets ahead of the script, and the Counterargument scout joined
-- Research 2. Episode positions (an index into the desk list) are mapped by desk id, once per episode.
UPDATE episodes SET progress = CASE progress WHEN 12 THEN 13 WHEN 13 THEN 14 WHEN 14 THEN 17 WHEN 15 THEN 18 WHEN 16 THEN 19 WHEN 17 THEN 20 WHEN 18 THEN 15 WHEN 19 THEN 16 WHEN 20 THEN 23 WHEN 21 THEN 24 WHEN 22 THEN 25 WHEN 23 THEN 21 WHEN 24 THEN 22 WHEN 25 THEN 26 WHEN 26 THEN 27 ELSE progress END,
  meta = json_set(meta, '$.order', 2)
WHERE json_extract(meta, '$.order') IS NULL;
