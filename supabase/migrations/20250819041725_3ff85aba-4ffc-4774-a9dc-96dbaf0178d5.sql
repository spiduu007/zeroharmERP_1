-- Create email change request table
CREATE TABLE public.tbl_email_change_requests (
  id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  login_id bigint NOT NULL,
  user_role text NOT NULL,
  current_email text NOT NULL,
  requested_email text NOT NULL,
  status text NOT NULL DEFAULT 'pending', -- pending, approved, rejected
  request_date timestamp with time zone NOT NULL DEFAULT now(),
  approved_by bigint,
  approved_date timestamp with time zone,
  remarks text
);

-- Enable RLS
ALTER TABLE public.tbl_email_change_requests ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Users can view their own email change requests" 
ON public.tbl_email_change_requests 
FOR SELECT 
USING (login_id = (SELECT id FROM tbl_login WHERE username = current_user));

CREATE POLICY "Users can create their own email change requests" 
ON public.tbl_email_change_requests 
FOR INSERT 
WITH CHECK (login_id = (SELECT id FROM tbl_login WHERE username = current_user));

CREATE POLICY "Admins can view all email change requests" 
ON public.tbl_email_change_requests 
FOR SELECT 
USING (
  EXISTS (
    SELECT 1 FROM tbl_login 
    WHERE username = current_user 
    AND user_role = 'admin'
  )
);

CREATE POLICY "Admins can update email change requests" 
ON public.tbl_email_change_requests 
FOR UPDATE 
USING (
  EXISTS (
    SELECT 1 FROM tbl_login 
    WHERE username = current_user 
    AND user_role = 'admin'
  )
);