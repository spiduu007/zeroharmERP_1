import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Plus, Trash2, Shield, Users, UserPlus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import bcrypt from 'bcryptjs';


// Define interfaces for type safety
interface Admin {
  id: number;
  login_id: number;
  user_name: string;
  user_phone: string;
  username: string;
  status: number;
  created_at: string;
}

interface SuperAdmin {
  id: number;
  login_id: number;
  name: string;
  username: string;
  status: number;
  created_at: string;
}

interface NewAdminData {
  username: string;
  password: string;
  user_name: string;
  user_phone: string;
}

interface NewSuperAdminData {
  username: string;
  password: string;
  name: string;
}

const SuperAdminManagement = () => {
  const [admins, setAdmins] = useState<Admin[]>([]);
  const [superAdmins, setSuperAdmins] = useState<SuperAdmin[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddAdminDialog, setShowAddAdminDialog] = useState(false);
  const [showAddSuperAdminDialog, setShowAddSuperAdminDialog] = useState(false);
  const [newAdminData, setNewAdminData] = useState<NewAdminData>({
    username: "",
    password: "",
    user_name: "",
    user_phone: ""
  });
  const [newSuperAdminData, setNewSuperAdminData] = useState<NewSuperAdminData>({
    username: "",
    password: "",
    name: ""
  });
  const { toast } = useToast();

  const fetchAdmins = async () => {
    try {
      const { data: adminDetails, error: adminError } = await supabase
        .from('tbl_admin_details')
        .select(`
          id,
          login_id,
          user_name,
          user_phone,
          status,
          created_at
        `)
        .eq('status', 1);

      if (adminError) {
        console.error('Error fetching admin details:', adminError);
        return;
      }

      if (!adminDetails || adminDetails.length === 0) {
        setAdmins([]);
        return;
      }

      // Get login information for each admin
      const adminLoginIds = adminDetails.map(admin => admin.login_id);
      const { data: loginData, error: loginError } = await supabase
        .from('tbl_login')
        .select('id, username')
        .in('id', adminLoginIds)
        .eq('user_role', 'admin')
        .eq('status', 1);

      if (loginError) {
        console.error('Error fetching admin login data:', loginError);
        return;
      }

      // Merge admin details with login data
      const adminsWithLogin = adminDetails.map(admin => {
        const loginInfo = loginData?.find(login => login.id === admin.login_id);
        return {
          ...admin,
          username: loginInfo?.username || 'N/A'
        };
      });

      setAdmins(adminsWithLogin);
    } catch (error) {
      console.error('Error in fetchAdmins:', error);
    }
  };

  const fetchSuperAdmins = async () => {
    try {
      const { data: superAdminDetails, error: superAdminError } = await supabase
        .from('tbl_super_admin')
        .select(`
          id,
          login_id,
          name,
          status,
          created_at
        `)
        .eq('status', 1);

      if (superAdminError) {
        console.error('Error fetching super admin details:', superAdminError);
        return;
      }

      if (!superAdminDetails || superAdminDetails.length === 0) {
        setSuperAdmins([]);
        return;
      }

      // Get login information for each super admin
      const superAdminLoginIds = superAdminDetails.map(admin => admin.login_id);
      const { data: loginData, error: loginError } = await supabase
        .from('tbl_login')
        .select('id, username')
        .in('id', superAdminLoginIds)
        .eq('user_role', 'superAdmin')
        .eq('status', 1);

      if (loginError) {
        console.error('Error fetching super admin login data:', loginError);
        return;
      }

      // Merge super admin details with login data
      const superAdminsWithLogin = superAdminDetails.map(admin => {
        const loginInfo = loginData?.find(login => login.id === admin.login_id);
        return {
          ...admin,
          username: loginInfo?.username || 'N/A'
        };
      });

      setSuperAdmins(superAdminsWithLogin);
    } catch (error) {
      console.error('Error in fetchSuperAdmins:', error);
    }
  };

  const handleAddAdmin = async () => {
    try {
      // Validate inputs
      if (!newAdminData.username || !newAdminData.password || !newAdminData.user_name) {
        toast({
          title: "Validation Error",
          description: "Please fill in all required fields.",
          variant: "destructive",
        });
        return;
      }

      // Check if username already exists
      const { data: existingUser, error: checkError } = await supabase
        .from('tbl_login')
        .select('id')
        .eq('username', newAdminData.username)
        .single();

      if (existingUser) {
        toast({
          title: "Username Exists",
          description: "This username is already taken.",
          variant: "destructive",
        });
        return;
      }

      // Hash password before storing
      const hashedPassword = await bcrypt.hash(newAdminData.password, 10);
      
      // Insert into tbl_login
      const { data: loginData, error: loginError } = await supabase
        .from('tbl_login')
        .insert({
          username: newAdminData.username,
          password: hashedPassword,
          user_role: 'admin',
          status: 1
        })
        .select()
        .single();

      if (loginError) {
        console.error('Error creating login:', loginError);
        toast({
          title: "Error",
          description: "Failed to create admin login.",
          variant: "destructive",
        });
        return;
      }

      // Insert into tbl_admin_details
      const { error: adminError } = await supabase
        .from('tbl_admin_details')
        .insert({
          login_id: loginData.id,
          user_name: newAdminData.user_name,
          user_phone: newAdminData.user_phone,
          status: 1
        });

      if (adminError) {
        console.error('Error creating admin details:', adminError);
        // Cleanup: delete the login record if admin details creation failed
        await supabase.from('tbl_login').delete().eq('id', loginData.id);
        toast({
          title: "Error",
          description: "Failed to create admin details.",
          variant: "destructive",
        });
        return;
      }

      toast({
        title: "Success",
        description: "Admin created successfully.",
      });

      // Reset form and close dialog
      setNewAdminData({ username: "", password: "", user_name: "", user_phone: "" });
      setShowAddAdminDialog(false);
      fetchAdmins();
    } catch (error) {
      console.error('Error in handleAddAdmin:', error);
      toast({
        title: "Error",
        description: "An unexpected error occurred.",
        variant: "destructive",
      });
    }
  };

  const handleAddSuperAdmin = async () => {
    try {
      // Validate inputs
      if (!newSuperAdminData.username || !newSuperAdminData.password || !newSuperAdminData.name) {
        toast({
          title: "Validation Error",
          description: "Please fill in all required fields.",
          variant: "destructive",
        });
        return;
      }

      // Check if username already exists
      const { data: existingUser, error: checkError } = await supabase
        .from('tbl_login')
        .select('id')
        .eq('username', newSuperAdminData.username)
        .single();

      if (existingUser) {
        toast({
          title: "Username Exists",
          description: "This username is already taken.",
          variant: "destructive",
        });
        return;
      }

      // Hash password before storing
      const hashedPassword = await bcrypt.hash(newSuperAdminData.password, 10);
      
      // Insert into tbl_login
      const { data: loginData, error: loginError } = await supabase
        .from('tbl_login')
        .insert({
          username: newSuperAdminData.username,
          password: hashedPassword,
          user_role: 'superAdmin',
          status: 1
        })
        .select()
        .single();

      if (loginError) {
        console.error('Error creating login:', loginError);
        toast({
          title: "Error",
          description: "Failed to create super admin login.",
          variant: "destructive",
        });
        return;
      }

      // Insert into tbl_super_admin
      const { error: superAdminError } = await supabase
        .from('tbl_super_admin')
        .insert({
          login_id: loginData.id,
          name: newSuperAdminData.name,
          status: 1
        });

      if (superAdminError) {
        console.error('Error creating super admin details:', superAdminError);
        // Cleanup: delete the login record if super admin details creation failed
        await supabase.from('tbl_login').delete().eq('id', loginData.id);
        toast({
          title: "Error",
          description: "Failed to create super admin details.",
          variant: "destructive",
        });
        return;
      }

      toast({
        title: "Success",
        description: "Super Admin created successfully.",
      });

      // Reset form and close dialog
      setNewSuperAdminData({ username: "", password: "", name: "" });
      setShowAddSuperAdminDialog(false);
      fetchSuperAdmins();
    } catch (error) {
      console.error('Error in handleAddSuperAdmin:', error);
      toast({
        title: "Error",
        description: "An unexpected error occurred.",
        variant: "destructive",
      });
    }
  };

  const handleDeleteAdmin = async (adminId: number, loginId: number) => {
    try {
      // Delete admin details (soft delete by setting status to 0)
      const { error: adminError } = await supabase
        .from('tbl_admin_details')
        .update({ status: 0 })
        .eq('id', adminId);

      if (adminError) {
        console.error('Error deleting admin details:', adminError);
        toast({
          title: "Error",
          description: "Failed to delete admin details.",
          variant: "destructive",
        });
        return;
      }

      // Delete login record (soft delete by setting status to 0)
      const { error: loginError } = await supabase
        .from('tbl_login')
        .update({ status: 0 })
        .eq('id', loginId);

      if (loginError) {
        console.error('Error deleting login:', loginError);
        toast({
          title: "Error",
          description: "Failed to delete admin login.",
          variant: "destructive",
        });
        return;
      }

      toast({
        title: "Success",
        description: "Admin deleted successfully.",
      });

      fetchAdmins();
    } catch (error) {
      console.error('Error in handleDeleteAdmin:', error);
      toast({
        title: "Error",
        description: "An unexpected error occurred.",
        variant: "destructive",
      });
    }
  };

  const handleDeleteSuperAdmin = async (superAdminId: number, loginId: number) => {
    try {
      // Delete super admin details (soft delete by setting status to 0)
      const { error: superAdminError } = await supabase
        .from('tbl_super_admin')
        .update({ status: 0 })
        .eq('id', superAdminId);

      if (superAdminError) {
        console.error('Error deleting super admin details:', superAdminError);
        toast({
          title: "Error",
          description: "Failed to delete super admin details.",
          variant: "destructive",
        });
        return;
      }

      // Delete login record (soft delete by setting status to 0)
      const { error: loginError } = await supabase
        .from('tbl_login')
        .update({ status: 0 })
        .eq('id', loginId);

      if (loginError) {
        console.error('Error deleting login:', loginError);
        toast({
          title: "Error",
          description: "Failed to delete super admin login.",
          variant: "destructive",
        });
        return;
      }

      toast({
        title: "Success",
        description: "Super Admin deleted successfully.",
      });

      fetchSuperAdmins();
    } catch (error) {
      console.error('Error in handleDeleteSuperAdmin:', error);
      toast({
        title: "Error",
        description: "An unexpected error occurred.",
        variant: "destructive",
      });
    }
  };

  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      await Promise.all([fetchAdmins(), fetchSuperAdmins()]);
      setLoading(false);
    };

    loadData();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-gray-600">Loading administrator data...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Super Admin Management Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Shield className="w-5 h-5 text-purple-600" />
            <span>Super Administrator Management</span>
          </CardTitle>
          <CardDescription>
            Manage super administrator accounts with full system access
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex justify-between items-center">
            <div className="text-sm text-gray-600">
              Total Super Admins: {superAdmins.length}
            </div>
            <Dialog open={showAddSuperAdminDialog} onOpenChange={setShowAddSuperAdminDialog}>
              <DialogTrigger asChild>
                <Button className="flex items-center space-x-2">
                  <UserPlus className="w-4 h-4" />
                  <span>Add Super Admin</span>
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Add New Super Administrator</DialogTitle>
                  <DialogDescription>
                    Create a new super administrator account with full system privileges.
                  </DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                  <div className="grid gap-2">
                    <Label htmlFor="super-username">Email/Username *</Label>
                    <Input
                      id="super-username"
                      type="email"
                      value={newSuperAdminData.username}
                      onChange={(e) => setNewSuperAdminData({ ...newSuperAdminData, username: e.target.value })}
                      placeholder="Enter email address"
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="super-password">Password *</Label>
                    <Input
                      id="super-password"
                      type="password"
                      value={newSuperAdminData.password}
                      onChange={(e) => setNewSuperAdminData({ ...newSuperAdminData, password: e.target.value })}
                      placeholder="Enter password"
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="super-name">Full Name *</Label>
                    <Input
                      id="super-name"
                      value={newSuperAdminData.name}
                      onChange={(e) => setNewSuperAdminData({ ...newSuperAdminData, name: e.target.value })}
                      placeholder="Enter full name"
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setShowAddSuperAdminDialog(false)}>
                    Cancel
                  </Button>
                  <Button onClick={handleAddSuperAdmin}>Create Super Admin</Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>

          <div className="border rounded-lg">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email/Username</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Created Date</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {superAdmins.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-8 text-gray-500">
                      No super administrators found
                    </TableCell>
                  </TableRow>
                ) : (
                  superAdmins.map((superAdmin) => (
                    <TableRow key={superAdmin.id}>
                      <TableCell className="font-medium">{superAdmin.name}</TableCell>
                      <TableCell>{superAdmin.username}</TableCell>
                      <TableCell>
                        <Badge className="bg-purple-100 text-purple-800">
                          Active
                        </Badge>
                      </TableCell>
                      <TableCell>{new Date(superAdmin.created_at).toLocaleDateString()}</TableCell>
                      <TableCell>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button variant="destructive" size="sm">
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Delete Super Administrator</AlertDialogTitle>
                              <AlertDialogDescription>
                                Are you sure you want to delete this super administrator? This action cannot be undone.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction
                                onClick={() => handleDeleteSuperAdmin(superAdmin.id, superAdmin.login_id)}
                                className="bg-red-600 hover:bg-red-700"
                              >
                                Delete
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Admin Management Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Users className="w-5 h-5 text-blue-600" />
            <span>Administrator Management</span>
          </CardTitle>
          <CardDescription>
            Manage regular administrator accounts with limited system access
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex justify-between items-center">
            <div className="text-sm text-gray-600">
              Total Admins: {admins.length}
            </div>
            <Dialog open={showAddAdminDialog} onOpenChange={setShowAddAdminDialog}>
              <DialogTrigger asChild>
                <Button variant="outline" className="flex items-center space-x-2">
                  <Plus className="w-4 h-4" />
                  <span>Add Admin</span>
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Add New Administrator</DialogTitle>
                  <DialogDescription>
                    Create a new administrator account with limited system privileges.
                  </DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                  <div className="grid gap-2">
                    <Label htmlFor="admin-username">Email/Username *</Label>
                    <Input
                      id="admin-username"
                      type="email"
                      value={newAdminData.username}
                      onChange={(e) => setNewAdminData({ ...newAdminData, username: e.target.value })}
                      placeholder="Enter email address"
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="admin-password">Password *</Label>
                    <Input
                      id="admin-password"
                      type="password"
                      value={newAdminData.password}
                      onChange={(e) => setNewAdminData({ ...newAdminData, password: e.target.value })}
                      placeholder="Enter password"
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="admin-name">Full Name *</Label>
                    <Input
                      id="admin-name"
                      value={newAdminData.user_name}
                      onChange={(e) => setNewAdminData({ ...newAdminData, user_name: e.target.value })}
                      placeholder="Enter full name"
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="admin-phone">Phone Number</Label>
                    <Input
                      id="admin-phone"
                      value={newAdminData.user_phone}
                      onChange={(e) => setNewAdminData({ ...newAdminData, user_phone: e.target.value })}
                      placeholder="Enter phone number"
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setShowAddAdminDialog(false)}>
                    Cancel
                  </Button>
                  <Button onClick={handleAddAdmin}>Create Admin</Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>

          <div className="border rounded-lg">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email/Username</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Created Date</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {admins.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-gray-500">
                      No administrators found
                    </TableCell>
                  </TableRow>
                ) : (
                  admins.map((admin) => (
                    <TableRow key={admin.id}>
                      <TableCell className="font-medium">{admin.user_name}</TableCell>
                      <TableCell>{admin.username}</TableCell>
                      <TableCell>{admin.user_phone || 'N/A'}</TableCell>
                      <TableCell>
                        <Badge className="bg-blue-100 text-blue-800">
                          Active
                        </Badge>
                      </TableCell>
                      <TableCell>{new Date(admin.created_at).toLocaleDateString()}</TableCell>
                      <TableCell>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button variant="destructive" size="sm">
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Delete Administrator</AlertDialogTitle>
                              <AlertDialogDescription>
                                Are you sure you want to delete this administrator? This action cannot be undone.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction
                                onClick={() => handleDeleteAdmin(admin.id, admin.login_id)}
                                className="bg-red-600 hover:bg-red-700"
                              >
                                Delete
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default SuperAdminManagement;