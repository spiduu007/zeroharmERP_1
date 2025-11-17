-- Add approval status to BDM details table
ALTER TABLE tbl_bdm_details ADD COLUMN IF NOT EXISTS approval_status text DEFAULT 'pending';

-- Update existing BDMs to approved status
UPDATE tbl_bdm_details SET approval_status = 'approved' WHERE approval_status IS NULL OR approval_status = '';

-- Create trigger to notify admin when new BDM requests approval
CREATE OR REPLACE FUNCTION public.notify_admin_bdm_approval_request()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $function$
DECLARE
    creator_name text;
BEGIN
    -- Only trigger for new BDMs with pending status
    IF TG_OP = 'INSERT' AND NEW.approval_status = 'pending' THEN
        -- Get creator name
        SELECT bdm_name INTO creator_name
        FROM tbl_bdm_details
        WHERE login_id = NEW.added_by;
        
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
            'New BDM Approval Request',
            CONCAT('New BDM "', NEW.bdm_name, '" (Code: ', NEW.bdm_code, ') has been added by ', COALESCE(creator_name, 'System'), ' and requires approval'),
            'bdm_approval_request',
            NEW.id
        FROM tbl_admin_details a
        WHERE a.status = 1;
    END IF;
    
    RETURN NEW;
END;
$function$;

-- Create trigger for BDM approval notifications
DROP TRIGGER IF EXISTS on_bdm_approval_request ON tbl_bdm_details;
CREATE TRIGGER on_bdm_approval_request
    AFTER INSERT ON tbl_bdm_details
    FOR EACH ROW
    EXECUTE FUNCTION public.notify_admin_bdm_approval_request();

-- Create trigger to notify BDM when approval status changes
CREATE OR REPLACE FUNCTION public.notify_bdm_approval_decision()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $function$
BEGIN
    -- Only trigger when approval status changes from pending
    IF OLD.approval_status = 'pending' AND NEW.approval_status IN ('approved', 'rejected') THEN
        INSERT INTO public.tbl_notifications (
            login_id,
            user_role,
            title,
            message,
            type,
            related_id
        ) VALUES (
            NEW.login_id,
            'bdm',
            CASE 
                WHEN NEW.approval_status = 'approved' THEN 'BDM Application Approved'
                WHEN NEW.approval_status = 'rejected' THEN 'BDM Application Rejected'
            END,
            CASE 
                WHEN NEW.approval_status = 'approved' THEN 'Congratulations! Your BDM application has been approved. You can now login and access all features.'
                WHEN NEW.approval_status = 'rejected' THEN 'Your BDM application has been rejected. You can request approval again from your profile.'
            END,
            'bdm_approval_decision',
            NEW.id
        );
    END IF;
    RETURN NEW;
END;
$function$;

-- Create trigger for BDM approval decision notifications
DROP TRIGGER IF EXISTS on_bdm_approval_decision ON tbl_bdm_details;
CREATE TRIGGER on_bdm_approval_decision
    AFTER UPDATE ON tbl_bdm_details
    FOR EACH ROW
    EXECUTE FUNCTION public.notify_bdm_approval_decision();