-- Enable pgcrypto for bcrypt crypt() support
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA public;

-- Ensure the RPC is executable by web roles
GRANT EXECUTE ON FUNCTION public.verify_user_password(text, text) TO anon, authenticated;