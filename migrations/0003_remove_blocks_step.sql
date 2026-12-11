-- The Blocks step (desks "blocks" and "youblocks", positions 11 and 12) was removed on 2026-11-24.
-- Make script now sits in Story: anything past Blocks moves back two places; anything inside Blocks lands on the Writer.
UPDATE episodes SET progress = CASE WHEN progress >= 13 THEN progress - 2 WHEN progress IN (11, 12) THEN 11 ELSE progress END;
