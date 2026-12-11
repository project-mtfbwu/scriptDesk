-- Research split: Research 1 (data, buyer) → Anjay input → Input planner → Research 2 (pain, official, case, culture, fact) → Angle.
-- Old: brief0 premise1 data2 buyer3 pain4 case5 culture6 fact7 youinput8 angle9 … ; New adds plan and official and moves youinput to 4.
-- Episodes mid old Research 2 go back to Anjay input so the planner can aim the new scouts.
UPDATE episodes SET progress = CASE WHEN progress >= 9 THEN progress + 2 WHEN progress >= 4 THEN 4 ELSE progress END;
