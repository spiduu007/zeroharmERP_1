-- Create notifications table
CREATE TABLE public.tbl_notifications (
    id BIGINT PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    login_id BIGINT NOT NULL,
    user_role TEXT NOT NULL,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    type TEXT NOT NULL, -- 'email_change', 'label_change', 'general'
    is_read BOOLEAN NOT NULL DEFAULT false,
    related_id BIGINT, -- For referencing email change requests or other related records
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.tbl_notifications ENABLE ROW LEVEL SECURITY;

-- Create policies for notifications
CREATE POLICY "Users can view their own notifications" 
ON public.tbl_notifications 
FOR SELECT 
USING (login_id = ( SELECT tbl_login.id FROM tbl_login WHERE tbl_login.username = CURRENT_USER));

CREATE POLICY "Users can update their own notifications" 
ON public.tbl_notifications 
FOR UPDATE 
USING (login_id = ( SELECT tbl_login.id FROM tbl_login WHERE tbl_login.username = CURRENT_USER));

-- Admins can create notifications
CREATE POLICY "Admins can create notifications" 
ON public.tbl_notifications 
FOR INSERT 
WITH CHECK (EXISTS ( SELECT 1 FROM tbl_login WHERE tbl_login.username = CURRENT_USER AND tbl_login.user_role = 'admin'));

-- Function to create notification for email change request status
CREATE OR REPLACE FUNCTION public.create_email_change_notification()
RETURNS TRIGGER AS $$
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
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger for email change notifications
CREATE TRIGGER trigger_email_change_notification
    AFTER UPDATE ON public.tbl_email_change_requests
    FOR EACH ROW
    EXECUTE FUNCTION public.create_email_change_notification();

-- Function to create notification for label changes
CREATE OR REPLACE FUNCTION public.create_label_change_notification()
RETURNS TRIGGER AS $$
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
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger for coach label changes
CREATE TRIGGER trigger_coach_label_change_notification
    AFTER UPDATE ON public.tbl_coach_details
    FOR EACH ROW
    EXECUTE FUNCTION public.create_label_change_notification();

-- Function for BDM label changes
CREATE OR REPLACE FUNCTION public.create_bdm_label_change_notification()
RETURNS TRIGGER AS $$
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
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger for BDM label changes
CREATE TRIGGER trigger_bdm_label_change_notification
    AFTER UPDATE ON public.tbl_bdm_details
    FOR EACH ROW
    EXECUTE FUNCTION public.create_bdm_label_change_notification();