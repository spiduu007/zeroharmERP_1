-- Remove all password hashing triggers and functions to avoid automatic re-hashing
DROP TRIGGER IF EXISTS hash_password_trigger ON public.tbl_login;
DROP TRIGGER IF EXISTS hash_user_password_trigger ON public.tbl_login;
DROP TRIGGER IF EXISTS trigger_hash_password ON public.tbl_login;
DROP TRIGGER IF EXISTS auto_hash_password ON public.tbl_login;

-- Drop hashing functions (safe if not present)
DROP FUNCTION IF EXISTS public.hash_password() CASCADE;
DROP FUNCTION IF EXISTS public.hash_user_password() CASCADE;
