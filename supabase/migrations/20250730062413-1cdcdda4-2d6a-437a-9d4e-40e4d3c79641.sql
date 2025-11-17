-- Enable realtime for coach table
ALTER TABLE public.tbl_coach_details REPLICA IDENTITY FULL;
ALTER PUBLICATION supabase_realtime ADD TABLE public.tbl_coach_details;