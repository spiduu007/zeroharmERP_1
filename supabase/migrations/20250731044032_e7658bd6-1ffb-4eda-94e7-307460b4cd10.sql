-- Insert admin user into tbl_login table
INSERT INTO tbl_login (username, password, user_role, status, created_at) 
VALUES ('admin@admin.com', 'admin', 'ADMIN', 1, now()) 
ON CONFLICT (username) DO UPDATE SET 
password = 'admin',
user_role = 'ADMIN',
status = 1;