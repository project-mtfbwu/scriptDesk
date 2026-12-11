-- Script dossier: Story → Newsroom → your dossier → Writer → your edit → Packaging → Assets lab. Check (Flow & gaps, QA, your answers) is gone.
-- Old: writer16 youedit17 gaps18 qa19 pack20 youcheck21 assets22 youassets23 you2 24 (approved 25).
-- New: news16 youdossier17 writer18 youedit19 pack20 assets21 youassets22 you2 23 (approved 24).
-- Episodes that already have a script keep it: writing → writer, editing or in Check → your edit.
UPDATE episodes SET progress = CASE WHEN progress >= 22 THEN progress - 1 WHEN progress >= 17 THEN 19 WHEN progress = 16 THEN 18 ELSE progress END;
