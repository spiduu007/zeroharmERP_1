-- Add new fields to tbl_bdm_details table for enhanced BDM registration
ALTER TABLE public.tbl_bdm_details 
ADD COLUMN IF NOT EXISTS bdm_dob_new date,
ADD COLUMN IF NOT EXISTS bdm_gender_new text,
ADD COLUMN IF NOT EXISTS bdm_mobile_number_2_new text,
ADD COLUMN IF NOT EXISTS bdm_marital_status_new text,
ADD COLUMN IF NOT EXISTS bdm_spouse_name_new text,
ADD COLUMN IF NOT EXISTS bdm_mother_name_new text,
ADD COLUMN IF NOT EXISTS bdm_spouse_mother_age text,
ADD COLUMN IF NOT EXISTS bdm_nominee_new text,
ADD COLUMN IF NOT EXISTS bdm_nominee_relationship text,
ADD COLUMN IF NOT EXISTS bdm_agree_conditions boolean DEFAULT false;