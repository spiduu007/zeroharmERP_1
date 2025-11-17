-- Add blocked status field to tbl_login table
ALTER TABLE tbl_login ADD COLUMN blocked_status smallint DEFAULT 0;