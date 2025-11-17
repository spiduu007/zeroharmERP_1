-- Drop the existing function
DROP FUNCTION IF EXISTS public.verify_user_password(text, text);

-- Recreate with correct parameter names to match TypeScript types
CREATE OR REPLACE FUNCTION public.verify_user_password(user_email text, user_password text)
RETURNS TABLE(id integer, username text, user_role text)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT tbl_login.id::integer, tbl_login.username, tbl_login.user_role
  FROM public.tbl_login
  WHERE tbl_login.username = user_email
    AND tbl_login.password = crypt(user_password, tbl_login.password);
END;
$$;