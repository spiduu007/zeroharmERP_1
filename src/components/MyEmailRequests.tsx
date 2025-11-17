import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { CheckCircle, XCircle, Clock, Mail, Plus } from "lucide-react";
import { EmailChangeRequestDialog } from "@/components/EmailChangeRequestDialog";

interface EmailChangeRequest {
  id: number;
  current_email: string;
  requested_email: string;
  status: string;
  request_date: string;
  approved_date?: string;
  remarks?: string;
}

interface MyEmailRequestsProps {
  userData: any;
}

export const MyEmailRequests = ({ userData }: MyEmailRequestsProps) => {
  const [requests, setRequests] = useState<EmailChangeRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [emailRequestDialogOpen, setEmailRequestDialogOpen] = useState(false);
  const { toast } = useToast();

  const fetchMyRequests = async () => {
    try {
      setLoading(true);
      
      const { data: requestsData, error } = await supabase
        .from('tbl_email_change_requests')
        .select('*')
        .eq('login_id', userData.login_id)
        .order('request_date', { ascending: false });

      if (error) {
        console.error('Error fetching my email change requests:', error);
        toast({
          title: "Error",
          description: "Failed to fetch your email change requests.",
          variant: "destructive"
        });
        return;
      }

      setRequests(requestsData || []);
    } catch (error) {
      console.error('Error in fetchMyRequests:', error);
      toast({
        title: "Error",
        description: "An unexpected error occurred.",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMyRequests();
  }, [userData.login_id]);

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

  // Check if there's a pending request
  const hasPendingRequest = requests.some(request => request.status === 'pending');

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>My Email Change Requests</CardTitle>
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
        <h2 className="text-2xl font-bold">My Email Change Requests</h2>
        <Button 
          onClick={() => setEmailRequestDialogOpen(true)}
          disabled={hasPendingRequest}
          className="flex items-center"
        >
          <Plus className="w-4 h-4 mr-2" />
          Request Email Change
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <Mail className="w-5 h-5 mr-2" />
            My Email Change Requests
          </CardTitle>
          <CardDescription>
            View the status of your email change requests
            {hasPendingRequest && (
              <span className="block text-amber-600 text-sm mt-1">
                You have a pending request. Please wait for approval before submitting a new one.
              </span>
            )}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {requests.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              You haven't submitted any email change requests yet.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Current Email</TableHead>
                  <TableHead>Requested Email</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Request Date</TableHead>
                  <TableHead>Response Date</TableHead>
                  <TableHead>Remarks</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {requests.map((request) => (
                  <TableRow key={request.id}>
                    <TableCell>{request.current_email}</TableCell>
                    <TableCell className="font-medium">{request.requested_email}</TableCell>
                    <TableCell>{getStatusBadge(request.status)}</TableCell>
                    <TableCell>{new Date(request.request_date).toLocaleDateString()}</TableCell>
                    <TableCell>
                      {request.approved_date 
                        ? new Date(request.approved_date).toLocaleDateString()
                        : '-'
                      }
                    </TableCell>
                    <TableCell>
                      <span className="text-sm text-muted-foreground">
                        {request.remarks || '-'}
                      </span>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <EmailChangeRequestDialog
        open={emailRequestDialogOpen}
        onOpenChange={(open) => {
          setEmailRequestDialogOpen(open);
          if (!open) {
            // Refresh the requests list when dialog closes
            fetchMyRequests();
          }
        }}
        currentEmail={userData.email || ""}
        loginId={userData.login_id}
        userRole={userData.role}
      />
    </div>
  );
};