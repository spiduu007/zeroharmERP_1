-- Fix the get_latest_monthly_pb function with correct table and column names
CREATE OR REPLACE FUNCTION public.get_latest_monthly_pb()
 RETURNS numeric
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
    latest_pb DECIMAL;
BEGIN
    SELECT "PB" INTO latest_pb 
    FROM "tbl_monthly_PB" 
    ORDER BY created_at DESC 
    LIMIT 1;
    
    RETURN COALESCE(latest_pb, 100000);
END;
$function$