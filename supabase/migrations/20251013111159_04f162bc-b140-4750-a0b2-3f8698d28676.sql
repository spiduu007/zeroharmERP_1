-- Drop old sequence and function
DROP FUNCTION IF EXISTS public.generate_next_bdm_code(text);
DROP SEQUENCE IF EXISTS public.bdm_code_seq;

-- Create new sequence starting from 30000
CREATE SEQUENCE IF NOT EXISTS public.bdm_base_code_seq START WITH 30000;

-- Function to generate BDM code with branch code
CREATE OR REPLACE FUNCTION public.generate_bdm_code(branch_code text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
    next_seq bigint;
    bdm_code text;
BEGIN
    -- Get next sequence value
    next_seq := nextval('bdm_base_code_seq');
    
    -- Format: [BRANCH_CODE][SEQUENCE]-01
    -- Example: B30000-01
    bdm_code := branch_code || next_seq::text || '-01';
    
    RETURN bdm_code;
END;
$$;

-- Function to generate Coach code based on BDM code
CREATE OR REPLACE FUNCTION public.generate_coach_code(bdm_code_param text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
    base_code text;
    max_suffix integer;
    new_suffix text;
    coach_code text;
BEGIN
    -- Extract base code (everything before the last dash)
    -- Example: B30000-01 -> B30000
    base_code := substring(bdm_code_param from '^(.+)-\d+$');
    
    IF base_code IS NULL THEN
        RAISE EXCEPTION 'Invalid BDM code format: %', bdm_code_param;
    END IF;
    
    -- Find the maximum suffix under this BDM (checking both BDM and coaches)
    SELECT COALESCE(MAX(
        CASE 
            WHEN coach_code ~ ('^' || base_code || '-\d+$') 
            THEN (substring(coach_code from '-(\d+)$'))::integer
            ELSE 0
        END
    ), 1) INTO max_suffix
    FROM tbl_coach_details
    WHERE coach_code LIKE base_code || '-%' AND status != 0;
    
    -- Also check if BDM code itself exists
    IF EXISTS (
        SELECT 1 FROM tbl_bdm_details 
        WHERE bdm_code LIKE base_code || '-%' AND status != 0
    ) THEN
        max_suffix := GREATEST(max_suffix, 1);
    END IF;
    
    -- Increment suffix
    new_suffix := LPAD((max_suffix + 1)::text, 2, '0');
    
    -- Format: [BASE_CODE]-[SUFFIX]
    -- Example: B30000-02, B30000-03
    coach_code := base_code || '-' || new_suffix;
    
    RETURN coach_code;
END;
$$;