-- Update the superadmin password to use bcrypt hashing
-- The plain text password "123456" will be hashed using bcrypt
UPDATE tbl_login 
SET password = crypt('123456', gen_salt('bf'))
WHERE id = 31;