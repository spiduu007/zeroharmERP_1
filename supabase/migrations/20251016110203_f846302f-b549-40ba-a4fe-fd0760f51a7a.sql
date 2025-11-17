-- Drop any duplicate password hashing triggers
DROP TRIGGER IF EXISTS hash_user_password_trigger ON tbl_login;
DROP TRIGGER IF EXISTS trigger_hash_password ON tbl_login;
DROP TRIGGER IF EXISTS auto_hash_password ON tbl_login;

-- Drop the old hash_user_password function
DROP FUNCTION IF EXISTS public.hash_user_password() CASCADE;

-- Ensure only the correct trigger exists
DROP TRIGGER IF EXISTS hash_password_trigger ON tbl_login;

-- Recreate the hash_password function with proper logic
CREATE OR REPLACE FUNCTION public.hash_password()
RETURNS TRIGGER AS $$
BEGIN
  -- Only hash if password is not already hashed (bcrypt hashes start with $2a$, $2b$, or $2y$)
  IF NEW.password IS NOT NULL AND NEW.password !~ '^\$2[aby]\$' THEN
    NEW.password := crypt(NEW.password, gen_salt('bf'));
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create the trigger to hash passwords BEFORE insert or update
CREATE TRIGGER hash_password_trigger
  BEFORE INSERT OR UPDATE OF password ON tbl_login
  FOR EACH ROW
  EXECUTE FUNCTION hash_password();