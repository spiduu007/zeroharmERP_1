
-- Create the label tracker table
CREATE TABLE public.tbl_label_tracker (
  id BIGSERIAL PRIMARY KEY,
  login_id BIGINT,
  role TEXT,
  label TEXT,
  status SMALLINT DEFAULT 1,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
