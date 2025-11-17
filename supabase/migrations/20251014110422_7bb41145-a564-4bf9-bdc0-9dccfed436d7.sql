-- Drop and recreate verify_user_password to return all needed user data
DROP FUNCTION IF EXISTS public.verify_user_password(text, text);

CREATE FUNCTION public.verify_user_password(user_email text, user_password text)
RETURNS TABLE(id integer, username text, user_role text, status smallint, blocked_status smallint)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  RETURN QUERY
  SELECT l.id::integer, l.username, l.user_role, l.status, l.blocked_status
  FROM public.tbl_login l
  WHERE l.username = user_email
    AND l.password = extensions.crypt(user_password, l.password);
END;
$$;