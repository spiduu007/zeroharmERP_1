-- Add triggers for admin notifications on email change requests
CREATE OR REPLACE FUNCTION public.notify_admin_email_request()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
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

-- Add trigger for email change requests
DROP TRIGGER IF EXISTS notify_admin_on_email_request ON tbl_email_change_requests;
CREATE TRIGGER notify_admin_on_email_request
    AFTER INSERT ON tbl_email_change_requests
    FOR EACH ROW
    EXECUTE FUNCTION notify_admin_email_request();

-- Add triggers for BDM creation notifications
CREATE OR REPLACE FUNCTION public.notify_bdm_creation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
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

-- Add trigger for BDM creation
DROP TRIGGER IF EXISTS notify_on_bdm_creation ON tbl_bdm_details;
CREATE TRIGGER notify_on_bdm_creation
    AFTER INSERT ON tbl_bdm_details
    FOR EACH ROW
    EXECUTE FUNCTION notify_bdm_creation();

-- Add triggers for customer creation notifications
CREATE OR REPLACE FUNCTION public.notify_customer_creation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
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

-- Add trigger for customer creation
DROP TRIGGER IF EXISTS notify_on_customer_creation ON tbl_customer;
CREATE TRIGGER notify_on_customer_creation
    AFTER INSERT ON tbl_customer
    FOR EACH ROW
    EXECUTE FUNCTION notify_customer_creation();

-- Enable realtime for notifications table
ALTER TABLE tbl_notifications REPLICA IDENTITY FULL;
ALTER PUBLICATION supabase_realtime ADD TABLE tbl_notifications;