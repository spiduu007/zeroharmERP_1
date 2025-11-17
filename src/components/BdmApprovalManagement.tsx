import { useState, useEffect, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Check, X, Eye } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

interface BdmApprovalManagementProps {
  userRole?: string;
  currentLoginId?: number;
}

interface PendingBdm {
  login_id: number;
  name: string;
  email: string;
  phone: string;
  code: string;
  created_at: string;
  referred_by_name?: string;
  referred_by_code?: string;
  branch?: string;
  pan?: string;
  account_number?: string;
  bank_name?: string;
  ifsc?: string;
  full_address?: string;
}

export const BdmApprovalManagement = ({ userRole, currentLoginId }: BdmApprovalManagementProps) => {
  const [pendingBdms, setPendingBdms] = useState<PendingBdm[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedBdm, setSelectedBdm] = useState<PendingBdm | null>(null);
  const [actionConfirmation, setActionConfirmation] = useState<{
    bdm: PendingBdm;
    action: 'approve' | 'reject';
  } | null>(null);
  const [viewDetailsDialog, setViewDetailsDialog] = useState(false);

  const fetchPendingBdms = useCallback(async () => {
    setLoading(true);
    try {
      // Fetch BDMs with pending approval_status
      const { data: bdmDetails, error: bdmError } = await supabase
        .from('tbl_bdm_details')
        .select('*')
        .ilike('approval_status', 'pending%')
        .order('created_at', { ascending: false });

      if (bdmError) {
        console.error('Error fetching pending BDMs:', bdmError);
        toast.error('Failed to fetch pending BDMs');
        return;
      }

      // Fetch login data for these BDMs
      const loginIds = bdmDetails?.map(bdm => bdm.login_id).filter(Boolean) || [];
      const { data: loginDetails, error: loginError } = await supabase
        .from('tbl_login')
        .select('id, username')
        .in('id', loginIds);

      if (loginError) {
        console.error('Error fetching login details:', loginError);
      }

      // Fetch referrer details
      const referrerIds = bdmDetails?.map(bdm => parseInt(bdm.bdm_reff_id || '0')).filter(id => id > 0) || [];
      const { data: referrerDetails, error: referrerError } = await supabase
        .from('tbl_bdm_details')
        .select('login_id, bdm_name, bdm_code')
        .in('login_id', referrerIds);

      if (referrerError) {
        console.error('Error fetching referrer details:', referrerError);
      }

      // Combine data
      const transformedData = bdmDetails?.map(bdm => {
        const loginInfo = loginDetails?.find(login => login.id === bdm.login_id);
        const referrerInfo = referrerDetails?.find(ref => ref.login_id === parseInt(bdm.bdm_reff_id || '0'));
        
        return {
          login_id: bdm.login_id,
          name: bdm.bdm_name || '',
          email: loginInfo?.username || bdm.bdm_email_id || '',
          phone: bdm.bdm_mobile_number || '',
          code: bdm.bdm_code || '',
          created_at: bdm.created_at || '',
          referred_by_name: referrerInfo?.bdm_name,
          referred_by_code: referrerInfo?.bdm_code,
          branch: bdm.bdm_branch,
          pan: bdm.bdm_pan,
          account_number: bdm.bdm_bank_account,
          bank_name: bdm.bdm_bank_name,
          ifsc: bdm.bdm_ifsc_code,
          full_address: bdm.bdm_address,
        };
      }) || [];

      setPendingBdms(transformedData);
    } catch (error) {
      console.error('Error in fetchPendingBdms:', error);
      toast.error('Failed to fetch pending BDMs');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPendingBdms();
  }, [fetchPendingBdms]);

  const handleApprove = async (bdm: PendingBdm) => {
    try {
      // Update approval_status to 'approved'
      const { error } = await supabase
        .from('tbl_bdm_details')
        .update({ approval_status: 'approved' })
        .eq('login_id', bdm.login_id);

      if (error) {
        console.error('Error approving BDM:', error);
        toast.error('Failed to approve BDM');
        return;
      }

      toast.success(`BDM ${bdm.name} has been approved successfully`);
      await fetchPendingBdms();
    } catch (error) {
      console.error('Error in handleApprove:', error);
      toast.error('Failed to approve BDM');
    }
  };

  const handleReject = async (bdm: PendingBdm) => {
    try {
      // Update approval_status to 'rejected'
      const { error } = await supabase
        .from('tbl_bdm_details')
        .update({ approval_status: 'rejected' })
        .eq('login_id', bdm.login_id);

      if (error) {
        console.error('Error rejecting BDM:', error);
        toast.error('Failed to reject BDM');
        return;
      }

      toast.success(`BDM ${bdm.name} has been rejected`);
      await fetchPendingBdms();
    } catch (error) {
      console.error('Error in handleReject:', error);
      toast.error('Failed to reject BDM');
    }
  };

  const handleViewDetails = (bdm: PendingBdm) => {
    setSelectedBdm(bdm);
    setViewDetailsDialog(true);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>BDM Approval Management</CardTitle>
        <p className="text-sm text-muted-foreground">
          Review and approve BDM applications pending admin approval
        </p>
      </CardHeader>
      <CardContent>
        {loading ? (
          <p className="text-center py-8 text-muted-foreground">Loading pending BDMs...</p>
        ) : pendingBdms.length === 0 ? (
          <p className="text-center py-8 text-muted-foreground">No pending BDM approvals</p>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>BDM Code</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Referred By</TableHead>
                  <TableHead>Created Date</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pendingBdms.map((bdm) => (
                  <TableRow key={bdm.login_id}>
                    <TableCell className="font-medium">{bdm.code}</TableCell>
                    <TableCell>{bdm.name}</TableCell>
                    <TableCell>{bdm.email}</TableCell>
                    <TableCell>{bdm.phone}</TableCell>
                    <TableCell>
                      {bdm.referred_by_name ? (
                        <div>
                          <p className="font-medium">{bdm.referred_by_name}</p>
                          <p className="text-xs text-muted-foreground">{bdm.referred_by_code}</p>
                        </div>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {bdm.created_at ? new Date(bdm.created_at).toLocaleDateString() : 'N/A'}
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">Pending</Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleViewDetails(bdm)}
                        >
                          <Eye className="w-4 h-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="default"
                          onClick={() => setActionConfirmation({ bdm, action: 'approve' })}
                        >
                          <Check className="w-4 h-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => setActionConfirmation({ bdm, action: 'reject' })}
                        >
                          <X className="w-4 h-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        {/* Confirmation Dialog */}
        <AlertDialog
          open={!!actionConfirmation}
          onOpenChange={() => setActionConfirmation(null)}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {actionConfirmation?.action === 'approve' ? 'Approve BDM' : 'Reject BDM'}
              </AlertDialogTitle>
              <AlertDialogDescription>
                Are you sure you want to {actionConfirmation?.action} BDM{' '}
                <strong>{actionConfirmation?.bdm.name}</strong>?
                {actionConfirmation?.action === 'approve' && (
                  <span className="block mt-2">
                    This will allow them to access the system and login.
                  </span>
                )}
                {actionConfirmation?.action === 'reject' && (
                  <span className="block mt-2 text-red-600">
                    This will prevent them from accessing the system.
                  </span>
                )}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  if (actionConfirmation?.action === 'approve') {
                    handleApprove(actionConfirmation.bdm);
                  } else {
                    handleReject(actionConfirmation.bdm);
                  }
                  setActionConfirmation(null);
                }}
              >
                Confirm
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* View Details Dialog */}
        <Dialog open={viewDetailsDialog} onOpenChange={setViewDetailsDialog}>
          <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>BDM Details</DialogTitle>
            </DialogHeader>
            {selectedBdm && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label className="text-sm font-medium text-muted-foreground">BDM Code</Label>
                    <p className="text-sm">{selectedBdm.code}</p>
                  </div>
                  <div>
                    <Label className="text-sm font-medium text-muted-foreground">Name</Label>
                    <p className="text-sm">{selectedBdm.name}</p>
                  </div>
                  <div>
                    <Label className="text-sm font-medium text-muted-foreground">Email</Label>
                    <p className="text-sm">{selectedBdm.email}</p>
                  </div>
                  <div>
                    <Label className="text-sm font-medium text-muted-foreground">Phone</Label>
                    <p className="text-sm">{selectedBdm.phone}</p>
                  </div>
                  <div>
                    <Label className="text-sm font-medium text-muted-foreground">Branch</Label>
                    <p className="text-sm">{selectedBdm.branch || 'N/A'}</p>
                  </div>
                  <div>
                    <Label className="text-sm font-medium text-muted-foreground">PAN</Label>
                    <p className="text-sm">{selectedBdm.pan || 'N/A'}</p>
                  </div>
                  <div>
                    <Label className="text-sm font-medium text-muted-foreground">Bank Account</Label>
                    <p className="text-sm">{selectedBdm.account_number || 'N/A'}</p>
                  </div>
                  <div>
                    <Label className="text-sm font-medium text-muted-foreground">Bank Name</Label>
                    <p className="text-sm">{selectedBdm.bank_name || 'N/A'}</p>
                  </div>
                  <div>
                    <Label className="text-sm font-medium text-muted-foreground">IFSC Code</Label>
                    <p className="text-sm">{selectedBdm.ifsc || 'N/A'}</p>
                  </div>
                  <div>
                    <Label className="text-sm font-medium text-muted-foreground">Referred By</Label>
                    <p className="text-sm">
                      {selectedBdm.referred_by_name ? (
                        <>
                          {selectedBdm.referred_by_name} ({selectedBdm.referred_by_code})
                        </>
                      ) : (
                        'N/A'
                      )}
                    </p>
                  </div>
                </div>
                <div>
                  <Label className="text-sm font-medium text-muted-foreground">Address</Label>
                  <p className="text-sm">{selectedBdm.full_address || 'N/A'}</p>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
};

function Label({ children, className }: { children: React.ReactNode; className?: string }) {
  return <label className={className}>{children}</label>;
}
