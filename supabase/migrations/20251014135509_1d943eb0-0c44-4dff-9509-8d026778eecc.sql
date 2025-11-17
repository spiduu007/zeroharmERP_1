-- Enable pgcrypto extension for password hashing
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Create trigger function to hash passwords before insert or update
CREATE OR REPLACE FUNCTION hash_password()
RETURNS TRIGGER AS $$
BEGIN
  -- Only hash if password is not already hashed (bcrypt hashes start with $2a$, $2b$, or $2y$)
  IF NEW.password IS NOT NULL AND NEW.password !~ '^\$2[aby]\$' THEN
    NEW.password := crypt(NEW.password, gen_salt('bf'));
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger on tbl_login
DROP TRIGGER IF EXISTS hash_password_trigger ON tbl_login;
CREATE TRIGGER hash_password_trigger
  BEFORE INSERT OR UPDATE OF password ON tbl_login
  FOR EACH ROW
  EXECUTE FUNCTION hash_password();