-- Your Research 2 picks: the run stops after the Fact checker so the founder marks Use / Skip before the Angle desk reads Research 2.
-- Old: … fact12 angle13 …  New: … fact12 your2 13 angle14 … (every later step moves up by one).
UPDATE episodes SET progress = progress + 1 WHERE progress >= 13;
