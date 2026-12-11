-- Parallel finder joins Research 2 after the Reference scout (index 10). Fact checker and everything after move one step.
UPDATE episodes SET progress = progress + 1 WHERE progress >= 10;
