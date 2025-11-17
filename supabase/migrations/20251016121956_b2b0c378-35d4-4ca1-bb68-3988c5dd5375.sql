-- Ensure pgcrypto is installed in the standard Supabase schema
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

-- Fix password hashing function to reference the extension-qualified functions
CREATE OR REPLACE FUNCTION public.hash_password_string(plain_password text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
AS $function$
BEGIN
  RETURN extensions.crypt(plain_password, extensions.gen_salt('bf'));
END;
$function$;