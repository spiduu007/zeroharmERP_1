import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { CheckCircle, XCircle, Clock, User } from "lucide-react";

interface EmailChangeRequest {
  id: number;
  login_id: number;
  user_role: string;
  current_email: string;
  requested_email: string;
  status: string;
  request_date: string;
  approved_by?: number;
  approved_date?: string;
  remarks?: string;
  user_name?: string;
}

export const EmailChangeRequests = () => {
  const [requests, setRequests] = useState<EmailChangeRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  const fetchRequests = async () => {
    try {
      setLoading(true);
      
      const { data: requestsData, error } = await supabase
        .from('tbl_email_change_requests')
        .select('*')
        .order('request_date', { ascending: false });

      if (error) {
        console.error('Error fetching email change requests:', error);
        return;
      }

      // Fetch user names based on role
      const requestsWithNames = await Promise.all(
        (requestsData || []).map(async (request) => {
          let userName = 'Unknown User';
          
          if (request.user_role === 'bdm') {
            const { data: bdmData } = await supabase
              .from('tbl_bdm_details')
              .select('bdm_name')
              .eq('login_id', request.login_id)
              .single();
            userName = bdmData?.bdm_name || 'Unknown BDM';
          } else if (request.user_role === 'coach') {
            const { data: coachData } = await supabase
              .from('tbl_coach_details')
              .select('coach_name')
              .eq('login_id', request.login_id)
              .single();
            userName = coachData?.coach_name || 'Unknown Coach';
          } else if (request.user_role === 'admin') {
            const { data: adminData } = await supabase
              .from('tbl_admin_details')
              .select('user_name')
              .eq('login_id', request.login_id)
              .single();
            userName = adminData?.user_name || 'Unknown Admin';
          }

          return {
            ...request,
            user_name: userName
          };
        })
      );

      setRequests(requestsWithNames);
    } catch (error) {
      console.error('Error in fetchRequests:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRequests();
  }, []);

  const handleApproval = async (requestId: number, action: 'approved' | 'rejected') => {
    try {
      // Get current admin login_id (assuming it's stored somewhere or passed as prop)
      const currentAdminId = 1; // This should be passed from parent component or context

      const { error } = await supabase
        .from('tbl_email_change_requests')
        .update({
          status: action,
          approved_by: currentAdminId,
          approved_date: new Date().toISOString(),
          remarks: action === 'approved' ? 'Email change approved by admin' : 'Email change rejected by admin'
        })
        .eq('id', requestId);

      if (error) {
        console.error('Error updating request:', error);
        toast({
          title: "Error",
          description: "Failed to update request status.",
          variant: "destructive"
        });
        return;
      }

      // If approved, update the actual email in both login table and respective table
      if (action === 'approved') {
        const request = requests.find(r => r.id === requestId);
        if (request) {
          // Update login table username
          const { error: loginUpdateError } = await supabase
            .from('tbl_login')
            .update({ username: request.requested_email })
            .eq('id', request.login_id);

          if (loginUpdateError) {
            console.error('Error updating login username:', loginUpdateError);
            toast({
              title: "Warning",
              description: "Request approved but failed to update login username. Please update manually.",
              variant: "destructive"
            });
          }

          // Update user's email in the respective table
          let updateError;
          
          if (request.user_role === 'bdm') {
            const { error: bdmError } = await supabase
              .from('tbl_bdm_details')
              .update({ bdm_email_id: request.requested_email })
              .eq('login_id', request.login_id);
            updateError = bdmError;
          } else if (request.user_role === 'coach') {
            const { error: coachError } = await supabase
              .from('tbl_coach_details')
              .update({ coach_email_id: request.requested_email })
              .eq('login_id', request.login_id);
            updateError = coachError;
          }

          if (updateError) {
            console.error('Error updating user email:', updateError);
            toast({
              title: "Warning",
              description: "Request approved but failed to update user email. Please update manually.",
              variant: "destructive"
            });
          }
        }
      }

      toast({
        title: action === 'approved' ? "Request Approved" : "Request Rejected",
        description: `Email change request has been ${action}.`,
      });

      // Refresh the list
      fetchRequests();
    } catch (error) {
      console.error('Error handling approval:', error);
      toast({
        title: "Error",
        description: "An unexpected error occurred.",
        variant: "destructive"
      });
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <Badge variant="outline" className="text-yellow-600"><Clock className="w-3 h-3 mr-1" />Pending</Badge>;
      case 'approved':
        return <Badge variant="outline" className="text-green-600"><CheckCircle className="w-3 h-3 mr-1" />Approved</Badge>;
      case 'rejected':
        return <Badge variant="outline" className="text-red-600"><XCircle className="w-3 h-3 mr-1" />Rejected</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Email Change Requests</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold">Email Change Requests</h2>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <User className="w-5 h-5 mr-2" />
            Email Change Requests
          </CardTitle>
          <CardDescription>
            Review and manage email change requests from users
          </CardDescription>
        </CardHeader>
        <CardContent>
          {requests.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No email change requests found.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Current Email</TableHead>
                  <TableHead>Requested Email</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Request Date</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {requests.map((request) => (
                  <TableRow key={request.id}>
                    <TableCell className="font-medium">{request.user_name}</TableCell>
                    <TableCell>
                      <Badge variant="secondary">{request.user_role.toUpperCase()}</Badge>
                    </TableCell>
                    <TableCell>{request.current_email}</TableCell>
                    <TableCell>{request.requested_email}</TableCell>
                    <TableCell>{getStatusBadge(request.status)}</TableCell>
                    <TableCell>{new Date(request.request_date).toLocaleDateString()}</TableCell>
                    <TableCell>
                      {request.status === 'pending' && (
                        <div className="flex space-x-2">
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-green-600 hover:text-green-700"
                            onClick={() => handleApproval(request.id, 'approved')}
                          >
                            <CheckCircle className="w-4 h-4 mr-1" />
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-red-600 hover:text-red-700"
                            onClick={() => handleApproval(request.id, 'rejected')}
                          >
                            <XCircle className="w-4 h-4 mr-1" />
                            Reject
                          </Button>
                        </div>
                      )}
                      {request.status !== 'pending' && (
                        <span className="text-sm text-muted-foreground">
                          {request.status === 'approved' ? 'Approved' : 'Rejected'} on{' '}
                          {request.approved_date && new Date(request.approved_date).toLocaleDateString()}
                        </span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
};