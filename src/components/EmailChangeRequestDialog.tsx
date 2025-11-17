import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface EmailChangeRequestDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentEmail: string;
  loginId: number;
  userRole: string;
}

export const EmailChangeRequestDialog = ({ 
  open, 
  onOpenChange, 
  currentEmail, 
  loginId, 
  userRole 
}: EmailChangeRequestDialogProps) => {
  const [newEmail, setNewEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!newEmail || newEmail === currentEmail) {
      toast({
        title: "Invalid Email",
        description: "Please enter a different email address.",
        variant: "destructive"
      });
      return;
    }

    setLoading(true);
    try {
      // Check if email already exists in login table
      const { data: existingLogin } = await supabase
        .from('tbl_login')
        .select('*')
        .eq('username', newEmail)
        .neq('status', 0)
        .single();

      if (existingLogin) {
        toast({
          title: "Email Already Exists",
          description: "This email is already registered in the system. Please use a different email.",
          variant: "destructive"
        });
        setLoading(false);
        return;
      }

      // Check if user already has a pending request
      const { data: existingRequest } = await supabase
        .from('tbl_email_change_requests')
        .select('*')
        .eq('login_id', loginId)
        .eq('status', 'pending')
        .single();

      if (existingRequest) {
        toast({
          title: "Request Already Exists",
          description: "You already have a pending email change request. Please wait for admin approval.",
          variant: "destructive"
        });
        setLoading(false);
        return;
      }

      // Create new email change request
      const { error } = await supabase
        .from('tbl_email_change_requests')
        .insert({
          login_id: loginId,
          user_role: userRole,
          current_email: currentEmail,
          requested_email: newEmail,
          status: 'pending'
        });

      if (error) {
        console.error('Error creating email change request:', error);
        toast({
          title: "Error",
          description: "Failed to submit email change request. Please try again.",
          variant: "destructive"
        });
        return;
      }

      toast({
        title: "Request Submitted",
        description: "Your email change request has been submitted for admin approval.",
      });

      setNewEmail("");
      onOpenChange(false);
    } catch (error) {
      console.error('Error submitting email change request:', error);
      toast({
        title: "Error",
        description: "An unexpected error occurred. Please try again.",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Request Email Change</DialogTitle>
          <DialogDescription>
            Submit a request to change your email address. An admin will review and approve or reject your request.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="current-email">Current Email</Label>
            <Input
              id="current-email"
              value={currentEmail}
              disabled
              className="bg-muted"
            />
          </div>
          <div>
            <Label htmlFor="new-email">New Email Address</Label>
            <Input
              id="new-email"
              type="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="Enter new email address"
              required
            />
          </div>
          <div className="flex justify-end space-x-2">
            <Button 
              type="button" 
              variant="outline" 
              onClick={() => onOpenChange(false)}
              disabled={loading}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? "Submitting..." : "Submit Request"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};