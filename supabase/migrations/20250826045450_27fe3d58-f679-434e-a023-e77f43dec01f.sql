-- Create function to verify bcrypt password
CREATE OR REPLACE FUNCTION public.verify_user_password(user_email text, user_password text)
RETURNS TABLE (id bigint, username text, user_role text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    RETURN QUERY
    SELECT l.id, l.username, l.user_role
    FROM tbl_login l
    WHERE l.username = user_email
    AND l.status = 1
    AND (
        -- Check for bcrypt hashed password first
        (l.password ~ '^\$2[aby]\$' AND crypt(user_password, l.password) = l.password)
        OR
        -- Fallback to plain text password for backwards compatibility
        l.password = user_password
    );
END;
$$;