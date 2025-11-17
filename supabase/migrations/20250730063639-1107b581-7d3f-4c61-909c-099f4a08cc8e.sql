-- Add foreign key constraint between tbl_coach_details and tbl_bdm_details
ALTER TABLE public.tbl_coach_details 
ADD CONSTRAINT fk_coach_bdm_ref 
FOREIGN KEY (reff_bdm_id) 
REFERENCES public.tbl_bdm_details(id) 
ON DELETE SET NULL;