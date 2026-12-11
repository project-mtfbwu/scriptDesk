-- 2026-11-24: two new steps. The Pain scout ("pain") sits after the Buyer scout (new position 4), and
-- Anjay input ("youinput", your turn) sits between the Fact checker and the Angle desk (new position 8).
-- Old 4–6 move up one. An episode waiting on the Angle desk (old 7) lands on Anjay input, so you can add
-- your input before angles are written. Old 8 and later move up two.
UPDATE episodes SET progress = CASE WHEN progress >= 8 THEN progress + 2 WHEN progress = 7 THEN 8 WHEN progress >= 4 THEN progress + 1 ELSE progress END;
