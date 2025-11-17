-- Create function to securely check user status without exposing tbl_login table
CREATE OR REPLACE FUNCTION public.check_user_status(user_email text)
RETURNS TABLE(status smallint, user_role text, login_id bigint)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT l.status, l.user_role, l.id as login_id
  FROM public.tbl_login l
  WHERE l.username = user_email;
END;
$$;