-- Align function signature, set stable search_path, and ensure pgcrypto usage is qualified
CREATE OR REPLACE FUNCTION public.verify_user_password(user_email text, user_password text)
RETURNS TABLE(id integer, username text, user_role text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  RETURN QUERY
  SELECT l.id::integer, l.username, l.user_role
  FROM public.tbl_login l
  WHERE l.username = user_email
    AND l.password = extensions.crypt(user_password, l.password);
END;
$$;

-- Force PostgREST to refresh schema cache so arg names are recognized immediately
NOTIFY pgrst, 'reload schema';