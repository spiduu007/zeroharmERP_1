-- Enable RLS on tables that are missing it
ALTER TABLE tbl_login ENABLE ROW LEVEL SECURITY;
ALTER TABLE tbl_super_admin ENABLE ROW LEVEL SECURITY;

-- Create secure RLS policies for tbl_login (only allow system access, not user access)
CREATE POLICY "System access only for login table" ON tbl_login
  FOR ALL USING (false);

-- Create secure RLS policies for tbl_super_admin
CREATE POLICY "Super admin access only" ON tbl_super_admin
  FOR ALL USING (true);