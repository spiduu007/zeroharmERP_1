-- Fix RLS disabled issues by enabling RLS on all tables that need it
ALTER TABLE tbl_admin_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE tbl_bdm_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE tbl_branchs ENABLE ROW LEVEL SECURITY;
ALTER TABLE tbl_business_rule ENABLE ROW LEVEL SECURITY;
ALTER TABLE tbl_coach_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE tbl_customer ENABLE ROW LEVEL SECURITY;
ALTER TABLE tbl_label_tracker ENABLE ROW LEVEL SECURITY;
ALTER TABLE tbl_login ENABLE ROW LEVEL SECURITY;
ALTER TABLE tbl_monthly_PB ENABLE ROW LEVEL SECURITY;
ALTER TABLE tbl_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE tbl_sales ENABLE ROW LEVEL SECURITY;

-- Fix function search paths for security
CREATE OR REPLACE FUNCTION public.notify_admin_email_request()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
BEGIN
    -- Notify all admins when a new email change request is created
    IF TG_OP = 'INSERT' THEN
        INSERT INTO public.tbl_notifications (
            login_id,
            user_role,
            title,
            message,
            type,
            related_id
        )
        SELECT 
            a.login_id,
            'admin',
            'New Email Change Request',
            CONCAT('New email change request from ', NEW.user_role, ' (ID: ', NEW.login_id, ') to change email from ', NEW.current_email, ' to ', NEW.requested_email),
            'email_change_request',
            NEW.id
        FROM tbl_admin_details a
        WHERE a.status = 1;
    END IF;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.notify_bdm_creation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
    creator_name text;
BEGIN
    -- Get creator name
    SELECT bdm_name INTO creator_name
    FROM tbl_bdm_details
    WHERE login_id = NEW.added_by;
    
    -- Notify all admins when a new BDM is created
    INSERT INTO public.tbl_notifications (
        login_id,
        user_role,
        title,
        message,
        type,
        related_id
    )
    SELECT 
        a.login_id,
        'admin',
        'New BDM Added',
        CONCAT('New BDM "', NEW.bdm_name, '" (Code: ', NEW.bdm_code, ') has been added by ', COALESCE(creator_name, 'System')),
        'bdm_creation',
        NEW.id
    FROM tbl_admin_details a
    WHERE a.status = 1;
    
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.notify_customer_creation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
    bdm_name text;
    coach_name text;
    creator_name text;
    creator_role text;
BEGIN
    -- Get BDM and Coach names
    SELECT bd.bdm_name INTO bdm_name
    FROM tbl_bdm_details bd
    WHERE bd.login_id = NEW.bdm_id;
    
    SELECT cd.coach_name INTO coach_name
    FROM tbl_coach_details cd
    WHERE cd.login_id = NEW.coach_id;
    
    -- Determine creator
    SELECT l.user_role INTO creator_role
    FROM tbl_login l
    WHERE l.id = NEW.added_by;
    
    IF creator_role = 'bdm' THEN
        SELECT bd.bdm_name INTO creator_name
        FROM tbl_bdm_details bd
        WHERE bd.login_id = NEW.added_by;
    ELSIF creator_role = 'coach' THEN
        SELECT cd.coach_name INTO creator_name
        FROM tbl_coach_details cd
        WHERE cd.login_id = NEW.added_by;
    END IF;
    
    -- Notify all admins
    INSERT INTO public.tbl_notifications (
        login_id,
        user_role,
        title,
        message,
        type,
        related_id
    )
    SELECT 
        a.login_id,
        'admin',
        'New Customer Added',
        CONCAT('Customer "', NEW.customer_name, '" added by ', creator_role, ' ', COALESCE(creator_name, 'Unknown'), 
               CASE 
                   WHEN NEW.bdm_id IS NOT NULL THEN CONCAT(' assigned to BDM: ', COALESCE(bdm_name, 'Unknown'))
                   ELSE ''
               END,
               CASE 
                   WHEN NEW.coach_id IS NOT NULL THEN CONCAT(' assigned to Coach: ', COALESCE(coach_name, 'Unknown'))
                   ELSE ''
               END),
        'customer_creation',
        NEW.id
    FROM tbl_admin_details a
    WHERE a.status = 1;
    
    -- Notify assigned BDM if different from creator
    IF NEW.bdm_id IS NOT NULL AND NEW.bdm_id != NEW.added_by THEN
        INSERT INTO public.tbl_notifications (
            login_id,
            user_role,
            title,
            message,
            type,
            related_id
        ) VALUES (
            NEW.bdm_id,
            'bdm',
            'New Customer Assigned',
            CONCAT('Customer "', NEW.customer_name, '" has been assigned to you by ', creator_role, ' ', COALESCE(creator_name, 'Unknown')),
            'customer_assignment',
            NEW.id
        );
    END IF;
    
    -- Notify assigned Coach if different from creator
    IF NEW.coach_id IS NOT NULL AND NEW.coach_id != NEW.added_by THEN
        INSERT INTO public.tbl_notifications (
            login_id,
            user_role,
            title,
            message,
            type,
            related_id
        ) VALUES (
            NEW.coach_id,
            'coach',
            'New Customer Assigned',
            CONCAT('Customer "', NEW.customer_name, '" has been assigned to you by ', creator_role, ' ', COALESCE(creator_name, 'Unknown')),
            'customer_assignment',
            NEW.id
        );
    END IF;
    
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.create_email_change_notification()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
BEGIN
    -- Only create notification when status changes from pending
    IF OLD.status = 'pending' AND NEW.status IN ('approved', 'rejected') THEN
        INSERT INTO public.tbl_notifications (
            login_id,
            user_role,
            title,
            message,
            type,
            related_id
        ) VALUES (
            NEW.login_id,
            NEW.user_role,
            CASE 
                WHEN NEW.status = 'approved' THEN 'Email Change Approved'
                WHEN NEW.status = 'rejected' THEN 'Email Change Rejected'
            END,
            CASE 
                WHEN NEW.status = 'approved' THEN 'Your email change request has been approved and processed.'
                WHEN NEW.status = 'rejected' THEN CONCAT('Your email change request has been rejected. Reason: ', COALESCE(NEW.remarks, 'No reason provided.'))
            END,
            'email_change',
            NEW.id
        );
    END IF;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.create_label_change_notification()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
BEGIN
    -- Create notification when current label changes
    IF OLD.coach_current_label IS DISTINCT FROM NEW.coach_current_label AND NEW.coach_current_label IS NOT NULL THEN
        INSERT INTO public.tbl_notifications (
            login_id,
            user_role,
            title,
            message,
            type
        ) VALUES (
            NEW.login_id,
            'coach',
            'Label Updated',
            CONCAT('Your label has been updated to: ', NEW.coach_current_label),
            'label_change'
        );
    END IF;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.create_bdm_label_change_notification()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
BEGIN
    -- Create notification when current label changes
    IF OLD.bdm_current_label IS DISTINCT FROM NEW.bdm_current_label AND NEW.bdm_current_label IS NOT NULL THEN
        INSERT INTO public.tbl_notifications (
            login_id,
            user_role,
            title,
            message,
            type
        ) VALUES (
            NEW.login_id,
            'bdm',
            'Label Updated',
            CONCAT('Your label has been updated to: ', NEW.bdm_current_label),
            'label_change'
        );
    END IF;
    RETURN NEW;
END;
$function$;