-- Your brief: the run stops after Premise check so the founder fixes the brief before Research 1.
-- Old: brief0 premise1 data2 …  New: brief0 premise1 youbrief2 data3 … (every later step moves up by one).
-- Episodes already past Premise keep their place; only new episodes stop at the new step.
UPDATE episodes SET progress = progress + 1 WHERE progress >= 2;
