-- The Board: each episode's Airtable record id (the record the pull and the status write-back use).
ALTER TABLE episodes ADD COLUMN at_rec TEXT;
