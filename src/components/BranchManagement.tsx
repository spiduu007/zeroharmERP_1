import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Plus, Edit, Trash2, Building } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

interface Branch {
  id: number;
  branch_name: string;
  code: string;
  status: number;
  created_at: string;
}

export function BranchManagement() {
  const [branches, setBranches] = useState<Branch[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingBranch, setEditingBranch] = useState<Branch | null>(null);
  const [branchName, setBranchName] = useState("");
  const [branchCode, setBranchCode] = useState("");
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [branchToDelete, setBranchToDelete] = useState<Branch | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    fetchBranches();
  }, []);

  const fetchBranches = async () => {
    try {
      setIsLoading(true);
      const { data, error } = await supabase
        .from('tbl_branchs' as any)
        .select('*')
        .neq('status', 0)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setBranches((data as unknown as Branch[]) || []);
    } catch (error) {
      console.error('Error fetching branches:', error);
      toast({
        title: "Error",
        description: "Failed to fetch branches",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const validateBranchCode = (code: string) => {
    const pattern = /^[A-Z]{1,2}$/;
    return pattern.test(code);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!branchName.trim()) {
      toast({
        title: "Error",
        description: "State name is required",
        variant: "destructive",
      });
      return;
    }

    if (!branchCode.trim()) {
      toast({
        title: "Error",
        description: "State code is required",
        variant: "destructive",
      });
      return;
    }

    const upperCaseCode = branchCode.trim().toUpperCase();

    try {
      if (editingBranch) {
        // Update existing branch
        const { error } = await supabase
          .from('tbl_branchs' as any)
          .update({ 
            branch_name: branchName.trim(),
            code: upperCaseCode
          })
          .eq('id', editingBranch.id);

        if (error) throw error;
        
        // Update local state
        setBranches(prev => prev.map(b => 
          b.id === editingBranch.id ? { ...b, branch_name: branchName.trim(), code: upperCaseCode } : b
        ));
        
        toast({
          title: "Success",
          description: "State updated successfully",
        });
      } else {
        // Create new state
        const { data, error } = await supabase
          .from('tbl_branchs' as any)
          .insert({ 
            branch_name: branchName.trim(),
            code: upperCaseCode,
            status: 1
          })
          .select();

        if (error) throw error;
        
        if (data && data[0]) {
          setBranches(prev => [data[0] as unknown as Branch, ...prev]);
        }
        
        toast({
          title: "Success",
          description: "State created successfully",
        });
      }

      resetForm();
      setIsDialogOpen(false);
    } catch (error) {
      console.error('Error saving state:', error);
      toast({
        title: "Error",
        description: `Failed to ${editingBranch ? 'update' : 'create'} state`,
        variant: "destructive",
      });
    }
  };

  const handleEdit = (branch: Branch) => {
    setEditingBranch(branch);
    setBranchName(branch.branch_name);
    setBranchCode(branch.code || "");
    setIsDialogOpen(true);
  };

  const handleDelete = (branch: Branch) => {
    setBranchToDelete(branch);
    setDeleteDialogOpen(true);
  };

  const confirmDelete = async () => {
    if (!branchToDelete) return;

    try {
      // Update status to 0 instead of actually deleting
      const { error } = await supabase
        .from('tbl_branchs' as any)
        .update({ status: 0 })
        .eq('id', branchToDelete.id);

      if (error) throw error;

      // Remove from local state since we filter by status != 0
      setBranches(prev => prev.filter(b => b.id !== branchToDelete.id));
      
      toast({
        title: "Success",
        description: "Branch deleted successfully",
      });
    } catch (error) {
      console.error('Error deleting branch:', error);
      toast({
        title: "Error",
        description: "Failed to delete branch",
        variant: "destructive",
      });
    } finally {
      setDeleteDialogOpen(false);
      setBranchToDelete(null);
    }
  };

  const resetForm = () => {
    setEditingBranch(null);
    setBranchName("");
    setBranchCode("");
  };

  const getStatusBadge = (status: number) => {
    return status === 1 ? (
      <Badge variant="default" className="bg-green-100 text-green-800">Active</Badge>
    ) : (
      <Badge variant="secondary" className="bg-red-100 text-red-800">Inactive</Badge>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <Building className="h-6 w-6" />
          <h1 className="text-2xl font-bold">State Management</h1>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button 
              onClick={resetForm} 
              className="flex items-center space-x-2"
              title="Create a new state location for BDM assignment"
            >
              <Plus className="h-4 w-4" />
              <span>Add State</span>
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {editingBranch ? 'Edit State' : 'Add New State'}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="branchName" className="block text-sm font-medium mb-2">
                  State Name
                </label>
                <Input
                  id="branchName"
                  value={branchName}
                  onChange={(e) => setBranchName(e.target.value)}
                  placeholder="Enter state name"
                  required
                />
              </div>
              <div>
                <label htmlFor="branchCode" className="block text-sm font-medium mb-2">
                  State Code
                </label>
                <Input
                  id="branchCode"
                  value={branchCode}
                  onChange={(e) => setBranchCode(e.target.value.toUpperCase())}
                  placeholder="Enter state code"
                  required
                />
              </div>
              <div className="flex justify-end space-x-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsDialogOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit">
                  {editingBranch ? 'Update' : 'Create'} State
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All States</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex justify-center items-center h-32">
              <div className="text-muted-foreground">Loading states...</div>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>State Name</TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Created Date</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {branches.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center text-muted-foreground">
                      No states found
                    </TableCell>
                  </TableRow>
                ) : (
                  branches.map((branch) => (
                    <TableRow key={branch.id}>
                      <TableCell className="font-medium">{branch.branch_name}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="font-mono">
                          {branch.code || 'N/A'}
                        </Badge>
                      </TableCell>
                      <TableCell>{getStatusBadge(branch.status)}</TableCell>
                      <TableCell>
                        {new Date(branch.created_at).toLocaleDateString()}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end space-x-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleEdit(branch)}
                            className="flex items-center space-x-1"
                          >
                            <Edit className="h-3 w-3" />
                            <span>Edit</span>
                          </Button>
                          {branch.status === 1 && (
                            <Button
                              variant="destructive"
                              size="sm"
                              onClick={() => handleDelete(branch)}
                              className="flex items-center space-x-1"
                            >
                              <Trash2 className="h-3 w-3" />
                              <span>Delete</span>
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete State</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{branchToDelete?.branch_name}"?
              <br /><br />
              <strong>Note:</strong> BDM and Coach profiles connected to this state will not be deleted from their profiles.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}