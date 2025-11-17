-- Create a function to hash passwords using PostgreSQL's crypt
CREATE OR REPLACE FUNCTION public.hash_password_string(plain_password text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN crypt(plain_password, gen_salt('bf'));
END;
$$;