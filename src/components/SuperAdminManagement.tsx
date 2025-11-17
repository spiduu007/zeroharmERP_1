import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Trash2, UserPlus } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from '@/integrations/supabase/client';
import { useToast } from "@/components/ui/use-toast";
// Passwords are passed as plaintext and hashed by database trigger

interface Admin {
  id: number;
  login_id: number;
  user_name: string;
  user_phone: string;
  status: number;
  created_at: string;
  username: string;
}

interface SuperAdmin {
  id: number;
  login_id: number;
  name: string;
  status: number;
  created_at: string;
  username: string;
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
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isAddSuperAdminDialogOpen, setIsAddSuperAdminDialogOpen] = useState(false);
  const [newAdminData, setNewAdminData] = useState<NewAdminData>({
    username: '',
    password: '',
    user_name: '',
    user_phone: ''
  });
  const [newSuperAdminData, setNewSuperAdminData] = useState<NewSuperAdminData>({
    username: '',
    password: '',
    name: ''
  });
  const { toast } = useToast();

  useEffect(() => {
    fetchAdmins();
    fetchSuperAdmins();
  }, []);

  const fetchAdmins = async () => {
    try {
      setLoading(true);
      
      // Get admin details with login information
      const { data: adminData, error } = await supabase
        .from('tbl_admin_details')
        .select(`
          *,
          tbl_login!inner(id, username, user_role, status)
        `)
        .eq('tbl_login.user_role', 'admin')
        .eq('status', 1);

      if (error) {
        console.error('Error fetching admins:', error);
        toast({
          title: "Error",
          description: "Failed to fetch admin data",
          variant: "destructive",
        });
        return;
      }

      const formattedAdmins = adminData?.map((admin: any) => ({
        id: admin.id,
        login_id: admin.login_id,
        user_name: admin.user_name,
        user_phone: admin.user_phone,
        status: admin.status,
        created_at: admin.created_at,
        username: admin.tbl_login.username
      })) || [];

      setAdmins(formattedAdmins);
    } catch (error) {
      console.error('Error in fetchAdmins:', error);
      toast({
        title: "Error",
        description: "Failed to load admin data",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchSuperAdmins = async () => {
    try {
      // Get super admin details first
      const { data: superAdminData, error } = await supabase
        .from('tbl_super_admin')
        .select('*')
        .eq('status', 1);

      if (error) {
        console.error('Error fetching super admins:', error);
        toast({
          title: "Error",
          description: "Failed to fetch super admin data",
          variant: "destructive",
        });
        return;
      }

      if (!superAdminData || superAdminData.length === 0) {
        setSuperAdmins([]);
        return;
      }

      // Get login information for each super admin
      const loginIds = superAdminData.map(sa => sa.login_id);
      const { data: loginData, error: loginError } = await supabase
        .from('tbl_login')
        .select('id, username, user_role, status')
        .in('id', loginIds)
        .eq('user_role', 'superadmin')
        .eq('status', 1);

      if (loginError) {
        console.error('Error fetching login data:', loginError);
        toast({
          title: "Error",
          description: "Failed to fetch login data",
          variant: "destructive",
        });
        return;
      }

      // Combine the data manually
      const formattedSuperAdmins = superAdminData
        .map((superAdmin: any) => {
          const loginInfo = loginData?.find(login => login.id === superAdmin.login_id);
          if (!loginInfo) return null;
          
          return {
            id: superAdmin.id,
            login_id: superAdmin.login_id,
            name: superAdmin.name,
            status: superAdmin.status,
            created_at: superAdmin.created_at,
            username: loginInfo.username
          };
        })
        .filter(Boolean) as SuperAdmin[];

      setSuperAdmins(formattedSuperAdmins);
    } catch (error) {
      console.error('Error in fetchSuperAdmins:', error);
      toast({
        title: "Error",
        description: "Failed to load super admin data",
        variant: "destructive",
      });
    }
  };

  const handleAddAdmin = async () => {
    try {
      if (!newAdminData.username || !newAdminData.password || !newAdminData.user_name) {
        toast({
          title: "Error",
          description: "Please fill in all required fields",
          variant: "destructive",
        });
        return;
      }

      // Check if username already exists
      const { data: existingUser } = await supabase
        .from('tbl_login')
        .select('id')
        .eq('username', newAdminData.username)
        .single();

      if (existingUser) {
        toast({
          title: "Error",
          description: "Username already exists",
          variant: "destructive",
        });
        return;
      }

      // Password will be hashed by database trigger
      // Create login entry
      const { data: loginData, error: loginError } = await supabase
        .from('tbl_login')
        .insert({
          username: newAdminData.username,
          password: newAdminData.password,
          user_role: 'admin',
          status: 1
        })
        .select()
        .single();

      if (loginError) {
        console.error('Error creating login:', loginError);
        toast({
          title: "Error",
          description: "Failed to create admin login",
          variant: "destructive",
        });
        return;
      }

      // Create admin details entry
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
        
        // Cleanup: Delete the login entry if admin details creation failed
        await supabase
          .from('tbl_login')
          .delete()
          .eq('id', loginData.id);

        toast({
          title: "Error",
          description: "Failed to create admin details",
          variant: "destructive",
        });
        return;
      }

      toast({
        title: "Success",
        description: "Admin created successfully",
      });

      // Reset form and close dialog
      setNewAdminData({
        username: '',
        password: '',
        user_name: '',
        user_phone: ''
      });
      setIsAddDialogOpen(false);
      fetchAdmins();

    } catch (error) {
      console.error('Error in handleAddAdmin:', error);
      toast({
        title: "Error",
        description: "Failed to create admin",
        variant: "destructive",
      });
    }
  };

  const handleAddSuperAdmin = async () => {
    try {
      if (!newSuperAdminData.username || !newSuperAdminData.password || !newSuperAdminData.name) {
        toast({
          title: "Error",
          description: "Please fill in all required fields",
          variant: "destructive",
        });
        return;
      }

      // Check if username already exists
      const { data: existingUser, error: checkError } = await supabase
        .from('tbl_login')
        .select('id')
        .eq('username', newSuperAdminData.username)
        .maybeSingle();

      if (existingUser) {
        toast({
          title: "Error",
          description: "Username already exists",
          variant: "destructive",
        });
        return;
      }

      // Password will be hashed by database trigger
      // First, save to tbl_login
      const { data: loginData, error: loginError } = await supabase
        .from('tbl_login')
        .insert({
          username: newSuperAdminData.username,
          password: newSuperAdminData.password,
          user_role: 'superadmin',
          status: 1
        })
        .select()
        .single();

      if (loginError) {
        console.error('Error creating login:', loginError);
        toast({
          title: "Error",
          description: "Failed to create super admin login",
          variant: "destructive",
        });
        return;
      }

      // Then, insert to tbl_super_admin with the generated login_id
      const { error: superAdminError } = await supabase
        .from('tbl_super_admin')
        .insert({
          login_id: loginData.id,
          name: newSuperAdminData.name,
          status: 1
        });

      if (superAdminError) {
        console.error('Error creating super admin details:', superAdminError);
        
        // Cleanup: Delete the login entry if super admin details creation failed
        await supabase
          .from('tbl_login')
          .delete()
          .eq('id', loginData.id);

        toast({
          title: "Error",
          description: "Failed to create super admin details",
          variant: "destructive",
        });
        return;
      }

      toast({
        title: "Success",
        description: "Super Admin created successfully",
      });

      // Reset form and close dialog
      setNewSuperAdminData({
        username: '',
        password: '',
        name: ''
      });
      setIsAddSuperAdminDialogOpen(false);
      fetchSuperAdmins();

    } catch (error) {
      console.error('Error in handleAddSuperAdmin:', error);
      toast({
        title: "Error",
        description: "Failed to create super admin",
        variant: "destructive",
      });
    }
  };

  const handleDeleteAdmin = async (loginId: number) => {
    if (!confirm('Are you sure you want to delete this admin?')) {
      return;
    }

    try {
      // Delete admin details first
      const { error: adminError } = await supabase
        .from('tbl_admin_details')
        .delete()
        .eq('login_id', loginId);

      if (adminError) {
        console.error('Error deleting admin details:', adminError);
        toast({
          title: "Error",
          description: "Failed to delete admin details",
          variant: "destructive",
        });
        return;
      }

      // Delete login entry
      const { error: loginError } = await supabase
        .from('tbl_login')
        .delete()
        .eq('id', loginId);

      if (loginError) {
        console.error('Error deleting login:', loginError);
        toast({
          title: "Error",
          description: "Failed to delete admin login",
          variant: "destructive",
        });
        return;
      }

      toast({
        title: "Success",
        description: "Admin deleted successfully",
      });

      fetchAdmins();
    } catch (error) {
      console.error('Error in handleDeleteAdmin:', error);
      toast({
        title: "Error",
        description: "Failed to delete admin",
        variant: "destructive",
      });
    }
  };

  const handleDeleteSuperAdmin = async (loginId: number) => {
    if (!confirm('Are you sure you want to delete this super admin?')) {
      return;
    }

    try {
      // Delete super admin details first
      const { error: superAdminError } = await supabase
        .from('tbl_super_admin')
        .delete()
        .eq('login_id', loginId);

      if (superAdminError) {
        console.error('Error deleting super admin details:', superAdminError);
        toast({
          title: "Error",
          description: "Failed to delete super admin details",
          variant: "destructive",
        });
        return;
      }

      // Delete login entry
      const { error: loginError } = await supabase
        .from('tbl_login')
        .delete()
        .eq('id', loginId);

      if (loginError) {
        console.error('Error deleting login:', loginError);
        toast({
          title: "Error",
          description: "Failed to delete super admin login",
          variant: "destructive",
        });
        return;
      }

      toast({
        title: "Success",
        description: "Super Admin deleted successfully",
      });

      fetchSuperAdmins();
    } catch (error) {
      console.error('Error in handleDeleteSuperAdmin:', error);
      toast({
        title: "Error",
        description: "Failed to delete super admin",
        variant: "destructive",
      });
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Super Admin Management */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Super Admin Management</CardTitle>
              <CardDescription>
                Manage super administrators
              </CardDescription>
            </div>
            <Dialog open={isAddSuperAdminDialogOpen} onOpenChange={setIsAddSuperAdminDialogOpen}>
              <DialogTrigger asChild>
                <Button>
                  <UserPlus className="mr-2 h-4 w-4" />
                  Add Super Admin
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                  <DialogTitle>Add New Super Admin</DialogTitle>
                  <DialogDescription>
                    Create a new super administrator account
                  </DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                  <div className="grid gap-2">
                    <Label htmlFor="super_username">Email/Username *</Label>
                    <Input
                      id="super_username"
                      type="email"
                      value={newSuperAdminData.username}
                      onChange={(e) => setNewSuperAdminData(prev => ({ ...prev, username: e.target.value }))}
                      placeholder="superadmin@example.com"
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="super_password">Password *</Label>
                    <Input
                      id="super_password"
                      type="password"
                      value={newSuperAdminData.password}
                      onChange={(e) => setNewSuperAdminData(prev => ({ ...prev, password: e.target.value }))}
                      placeholder="Enter password"
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="super_name">Name *</Label>
                    <Input
                      id="super_name"
                      value={newSuperAdminData.name}
                      onChange={(e) => setNewSuperAdminData(prev => ({ ...prev, name: e.target.value }))}
                      placeholder="Enter full name"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <Button variant="outline" onClick={() => setIsAddSuperAdminDialogOpen(false)}>
                    Cancel
                  </Button>
                  <Button onClick={handleAddSuperAdmin}>
                    Create Super Admin
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
        <CardContent>
          {superAdmins.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No super admins found
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Username</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Created At</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {superAdmins.map((superAdmin) => (
                  <TableRow key={superAdmin.id}>
                    <TableCell className="font-medium">{superAdmin.username}</TableCell>
                    <TableCell>{superAdmin.name}</TableCell>
                    <TableCell>
                      <Badge variant={superAdmin.status === 1 ? "default" : "secondary"}>
                        {superAdmin.status === 1 ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {new Date(superAdmin.created_at).toLocaleDateString()}
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleDeleteSuperAdmin(superAdmin.login_id)}
                        className="text-destructive hover:text-destructive"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Regular Admin Management */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Admin Management</CardTitle>
              <CardDescription>
                Manage system administrators
              </CardDescription>
            </div>
            <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
              <DialogTrigger asChild>
                <Button>
                  <UserPlus className="mr-2 h-4 w-4" />
                  Add Admin
                </Button>
              </DialogTrigger>
            <DialogContent className="sm:max-w-[425px]">
              <DialogHeader>
                <DialogTitle>Add New Admin</DialogTitle>
                <DialogDescription>
                  Create a new administrator account
                </DialogDescription>
              </DialogHeader>
              <div className="grid gap-4 py-4">
                <div className="grid gap-2">
                  <Label htmlFor="username">Email/Username *</Label>
                  <Input
                    id="username"
                    type="email"
                    value={newAdminData.username}
                    onChange={(e) => setNewAdminData(prev => ({ ...prev, username: e.target.value }))}
                    placeholder="admin@example.com"
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="password">Password *</Label>
                  <Input
                    id="password"
                    type="password"
                    value={newAdminData.password}
                    onChange={(e) => setNewAdminData(prev => ({ ...prev, password: e.target.value }))}
                    placeholder="Enter password"
                  />
                  <p className="text-xs text-muted-foreground">
                    Note: Passwords are stored in plain text in the current system
                  </p>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="user_name">Full Name *</Label>
                  <Input
                    id="user_name"
                    value={newAdminData.user_name}
                    onChange={(e) => setNewAdminData(prev => ({ ...prev, user_name: e.target.value }))}
                    placeholder="Enter full name"
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="user_phone">Phone Number</Label>
                  <Input
                    id="user_phone"
                    value={newAdminData.user_phone}
                    onChange={(e) => setNewAdminData(prev => ({ ...prev, user_phone: e.target.value }))}
                    placeholder="Enter phone number"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setIsAddDialogOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={handleAddAdmin}>
                  Create Admin
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </CardHeader>
      <CardContent>
        {admins.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            No admins found
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Username</TableHead>
                <TableHead>Full Name</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Created At</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {admins.map((admin) => (
                <TableRow key={admin.id}>
                  <TableCell className="font-medium">{admin.username}</TableCell>
                  <TableCell>{admin.user_name}</TableCell>
                  <TableCell>{admin.user_phone || '-'}</TableCell>
                  <TableCell>
                    <Badge variant={admin.status === 1 ? "default" : "secondary"}>
                      {admin.status === 1 ? "Active" : "Inactive"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {new Date(admin.created_at).toLocaleDateString()}
                  </TableCell>
                  <TableCell>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleDeleteAdmin(admin.login_id)}
                      className="text-destructive hover:text-destructive"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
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

export default SuperAdminManagement;