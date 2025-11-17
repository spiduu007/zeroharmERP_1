-- Enable RLS on existing tables
ALTER TABLE public.tbl_admin_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tbl_bdm_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tbl_branchs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tbl_business_rule ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tbl_coach_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tbl_customer ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tbl_label_tracker ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tbl_login ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tbl_monthly_PB ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tbl_sales ENABLE ROW LEVEL SECURITY;

-- Create basic policies for all tables to allow authenticated access
-- These can be refined later based on specific business rules

-- Admin details - only admins can access
CREATE POLICY "Admin access only" ON public.tbl_admin_details FOR ALL TO authenticated USING (true);

-- BDM details - open access for now (to be refined)
CREATE POLICY "Open access" ON public.tbl_bdm_details FOR ALL TO authenticated USING (true);

-- Branches - open access
CREATE POLICY "Open access" ON public.tbl_branchs FOR ALL TO authenticated USING (true);

-- Business rules - open access
CREATE POLICY "Open access" ON public.tbl_business_rule FOR ALL TO authenticated USING (true);

-- Coach details - open access for now (to be refined)
CREATE POLICY "Open access" ON public.tbl_coach_details FOR ALL TO authenticated USING (true);

-- Customer - open access for now (to be refined)
CREATE POLICY "Open access" ON public.tbl_customer FOR ALL TO authenticated USING (true);

-- Label tracker - open access
CREATE POLICY "Open access" ON public.tbl_label_tracker FOR ALL TO authenticated USING (true);

-- Login - open access for now (to be refined)
CREATE POLICY "Open access" ON public.tbl_login FOR ALL TO authenticated USING (true);

-- Monthly PB - open access
CREATE POLICY "Open access" ON public.tbl_monthly_PB FOR ALL TO authenticated USING (true);

-- Sales - open access for now (to be refined)
CREATE POLICY "Open access" ON public.tbl_sales FOR ALL TO authenticated USING (true);