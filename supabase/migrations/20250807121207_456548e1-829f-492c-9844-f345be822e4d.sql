-- Create function to update monthly performance and labels
CREATE OR REPLACE FUNCTION update_monthly_performance(target_month date DEFAULT CURRENT_DATE)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    start_date date;
    end_date date;
    bdm_record record;
    coach_record record;
    business_rule record;
    bdm_sales numeric;
    coach_sales numeric;
    new_label text;
    updated_count json;
    bdm_count integer := 0;
    coach_count integer := 0;
BEGIN
    -- Calculate month boundaries
    start_date := date_trunc('month', target_month)::date;
    end_date := (date_trunc('month', target_month) + interval '1 month' - interval '1 day')::date;
    
    -- Process BDMs
    FOR bdm_record IN 
        SELECT b.id, b.login_id, b.bdm_code, b.bdm_name, b.bdm_current_label
        FROM tbl_bdm_details b
        WHERE b.status = 1
    LOOP
        -- Calculate BDM sales (commission logic from BdmPerformanceReport)
        SELECT COALESCE(SUM(s.amount), 0) INTO bdm_sales
        FROM tbl_sales s
        JOIN tbl_customer c ON s.customer_id = c.id
        WHERE c.bdm_id = bdm_record.login_id
        AND s.status != 0
        AND s.created_at >= start_date
        AND s.created_at <= end_date + interval '23:59:59';
        
        -- Find appropriate label based on sales amount
        SELECT label INTO new_label
        FROM tbl_business_rule
        WHERE role = 'BDM' 
        AND status = 1
        AND (
            (end_amount != 'above' AND bdm_sales >= CAST(start_amount AS numeric) AND bdm_sales <= CAST(end_amount AS numeric))
            OR (end_amount = 'above' AND bdm_sales >= CAST(start_amount AS numeric))
        )
        ORDER BY CAST(start_amount AS numeric) DESC
        LIMIT 1;
        
        -- If new label found and different from current, update it
        IF new_label IS NOT NULL AND new_label != COALESCE(bdm_record.bdm_current_label, '') THEN
            -- Archive current label in tracker
            INSERT INTO tbl_label_tracker (login_id, role, label, created_at, status)
            VALUES (bdm_record.login_id, 'BDM', bdm_record.bdm_current_label, now(), 1);
            
            -- Update current label
            UPDATE tbl_bdm_details 
            SET bdm_current_label = new_label 
            WHERE login_id = bdm_record.login_id;
            
            bdm_count := bdm_count + 1;
        END IF;
    END LOOP;
    
    -- Process Coaches
    FOR coach_record IN 
        SELECT c.id, c.login_id, c.coach_code, c.coach_name, c.coach_current_label
        FROM tbl_coach_details c
        WHERE c.status = 1
    LOOP
        -- Calculate Coach sales (revenue logic from CoachPerformanceReport)
        SELECT COALESCE(SUM(s.amount), 0) INTO coach_sales
        FROM tbl_sales s
        JOIN tbl_customer cust ON s.customer_id = cust.id
        WHERE cust.coach_id = coach_record.login_id
        AND s.status != 0
        AND s.created_at >= start_date
        AND s.created_at <= end_date + interval '23:59:59';
        
        -- Find appropriate label based on sales amount
        SELECT label INTO new_label
        FROM tbl_business_rule
        WHERE role = 'Coach' 
        AND status = 1
        AND (
            (end_amount != 'above' AND coach_sales >= CAST(start_amount AS numeric) AND coach_sales <= CAST(end_amount AS numeric))
            OR (end_amount = 'above' AND coach_sales >= CAST(start_amount AS numeric))
        )
        ORDER BY CAST(start_amount AS numeric) DESC
        LIMIT 1;
        
        -- If new label found and different from current, update it
        IF new_label IS NOT NULL AND new_label != COALESCE(coach_record.coach_current_label, '') THEN
            -- Archive current label in tracker
            INSERT INTO tbl_label_tracker (login_id, role, label, created_at, status)
            VALUES (coach_record.login_id, 'Coach', coach_record.coach_current_label, now(), 1);
            
            -- Update current label
            UPDATE tbl_coach_details 
            SET coach_current_label = new_label 
            WHERE login_id = coach_record.login_id;
            
            coach_count := coach_count + 1;
        END IF;
    END LOOP;
    
    updated_count := json_build_object(
        'bdm_updated', bdm_count,
        'coach_updated', coach_count,
        'month_processed', start_date,
        'processing_date', now()
    );
    
    RETURN updated_count;
END;
$$;

-- Create function to initialize labels for new users
CREATE OR REPLACE FUNCTION initialize_user_label(user_login_id bigint, user_role text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    initial_label text;
    current_label text;
BEGIN
    -- Get the initial label (lowest tier) for the role
    SELECT label INTO initial_label
    FROM tbl_business_rule
    WHERE role = user_role
    AND status = 1
    ORDER BY CAST(start_amount AS numeric)
    LIMIT 1;
    
    IF initial_label IS NOT NULL THEN
        -- Check if user already has a label
        IF user_role = 'BDM' THEN
            SELECT bdm_current_label INTO current_label
            FROM tbl_bdm_details
            WHERE login_id = user_login_id;
            
            IF current_label IS NULL OR current_label = '' THEN
                UPDATE tbl_bdm_details 
                SET bdm_current_label = initial_label 
                WHERE login_id = user_login_id;
                
                -- Add to tracker
                INSERT INTO tbl_label_tracker (login_id, role, label, created_at, status)
                VALUES (user_login_id, 'BDM', initial_label, now(), 1);
            END IF;
        ELSIF user_role = 'Coach' THEN
            SELECT coach_current_label INTO current_label
            FROM tbl_coach_details
            WHERE login_id = user_login_id;
            
            IF current_label IS NULL OR current_label = '' THEN
                UPDATE tbl_coach_details 
                SET coach_current_label = initial_label 
                WHERE login_id = user_login_id;
                
                -- Add to tracker
                INSERT INTO tbl_label_tracker (login_id, role, label, created_at, status)
                VALUES (user_login_id, 'Coach', initial_label, now(), 1);
            END IF;
        END IF;
    END IF;
END;
$$;