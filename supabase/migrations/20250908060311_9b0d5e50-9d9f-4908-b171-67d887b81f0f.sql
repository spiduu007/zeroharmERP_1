-- Update function to set secure search path
CREATE OR REPLACE FUNCTION public.generate_next_bdm_code(state_code text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    next_seq bigint;
    bdm_code text;
BEGIN
    -- Get next sequence value in a race-safe way
    next_seq := nextval('bdm_code_seq');
    
    -- Format: [NUM_SEQ][STATE_CODE][SUFFIX]
    -- NUM_SEQ starts with 111 and increments: 1111, 1112, 1113, ..., 1119, 11110, 11111
    -- STATE_CODE is two uppercase letters
    -- SUFFIX is always '01'
    bdm_code := next_seq::text || UPPER(state_code) || '01';
    
    RETURN bdm_code;
END;
$$;