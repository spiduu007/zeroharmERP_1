-- Create function to get the latest monthly PB value
CREATE OR REPLACE FUNCTION get_latest_monthly_pb()
RETURNS DECIMAL
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    latest_pb DECIMAL;
BEGIN
    SELECT PB INTO latest_pb 
    FROM tbl_monthly_PB 
    ORDER BY created_at DESC 
    LIMIT 1;
    
    RETURN COALESCE(latest_pb, 100000);
END;
$$;