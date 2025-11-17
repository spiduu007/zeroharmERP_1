-- Drop and recreate the generate_bdm_code function with fixed column references
DROP FUNCTION IF EXISTS public.generate_bdm_code(text);

CREATE OR REPLACE FUNCTION public.generate_bdm_code(branch_code text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    max_seq integer;
    next_seq integer;
    bdm_code text;
BEGIN
    -- Find the maximum sequence number for this branch code
    SELECT COALESCE(
        MAX(
            CASE 
                WHEN tbl_bdm_details.bdm_code ~ ('^' || branch_code || '\d+-\d+$')
                THEN (substring(tbl_bdm_details.bdm_code from (length(branch_code) + 1) for (position('-' in substring(tbl_bdm_details.bdm_code from (length(branch_code) + 1))) - 1)))::integer
                ELSE 0
            END
        ), 
        30000
    ) INTO max_seq
    FROM tbl_bdm_details
    WHERE tbl_bdm_details.bdm_code LIKE branch_code || '%' AND status != 0;
    
    -- Increment sequence
    next_seq := max_seq + 1;
    
    -- Format: [BRANCH_CODE][SEQUENCE]-01
    -- Example: B30001-01
    bdm_code := branch_code || next_seq::text || '-01';
    
    RETURN bdm_code;
END;
$function$;