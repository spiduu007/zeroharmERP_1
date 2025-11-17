-- Add foreign key constraint between tbl_sales and tbl_customer
ALTER TABLE public.tbl_sales 
ADD CONSTRAINT fk_sales_customer 
FOREIGN KEY (customer_id) 
REFERENCES public.tbl_customer(id);