import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ChangePassword } from "@/components/ChangePassword";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { Shield, Users, Building, UserCheck, Calendar, Mail, Phone, User } from "lucide-react";

interface SuperAdminData {
  name: string;
  id: string;
  email: string;
  phone?: string;
  joinDate: string;
  status: string;
  login_id: number;
  superadmin_db_id: number;
  totalBdms: number;
  totalCoaches: number;
  totalBranches: number;
  activeUsers: number;
}

interface SuperAdminProfileProps {
  superadmin: SuperAdminData;
  onClose: () => void;
}

export const SuperAdminProfile = ({ superadmin, onClose }: SuperAdminProfileProps) => {
  const [isEditing, setIsEditing] = useState(false);
  const [editedData, setEditedData] = useState(superadmin);
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const handleSave = async () => {
    try {
      setLoading(true);

      // Update super admin details
      const { error: updateError } = await supabase
        .from('tbl_super_admin')
        .update({
          name: editedData.name,
        })
        .eq('id', superadmin.superadmin_db_id);

      if (updateError) {
        throw updateError;
      }

      toast({
        title: "Success",
        description: "Profile updated successfully",
      });

      setIsEditing(false);
    } catch (error: any) {
      console.error('Error updating profile:', error);
      toast({
        title: "Error",
        description: "Failed to update profile",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    setEditedData(superadmin);
    setIsEditing(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div className="flex items-center gap-3">
          <Shield className="h-8 w-8 text-red-600" />
          <h2 className="text-2xl font-bold">Super Admin Profile</h2>
        </div>
        <Button variant="outline" onClick={onClose}>
          Back to Dashboard
        </Button>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Personal Information Card */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <User className="h-5 w-5" />
                Personal Information
              </CardTitle>
              {superadmin.login_id && <ChangePassword loginId={superadmin.login_id} />}
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {isEditing ? (
              <>
                <div className="space-y-2">
                  <Label htmlFor="name">Name</Label>
                  <Input
                    id="name"
                    value={editedData.name}
                    onChange={(e) => setEditedData({ ...editedData, name: e.target.value })}
                  />
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">Name:</span>
                  <span className="text-sm">{superadmin.name}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">ID:</span>
                  <span className="text-sm font-mono">{superadmin.id}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">Email:</span>
                  <span className="text-sm">{superadmin.email}</span>
                </div>
                {superadmin.phone && (
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">Phone:</span>
                    <span className="text-sm">{superadmin.phone}</span>
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">Join Date:</span>
                  <span className="text-sm">{superadmin.joinDate}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">Status:</span>
                  <Badge variant={superadmin.status === "Active" ? "default" : "secondary"}>
                    {superadmin.status}
                  </Badge>
                </div>
              </>
            )}

            <Separator />

            <div className="flex gap-2">
              {isEditing ? (
                <>
                  <Button onClick={handleSave} disabled={loading} size="sm">
                    {loading ? "Saving..." : "Save Changes"}
                  </Button>
                  <Button variant="outline" onClick={handleCancel} size="sm">
                    Cancel
                  </Button>
                </>
              ) : (
                <Button onClick={() => setIsEditing(true)} size="sm">
                  Edit Profile
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {/* System Statistics Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserCheck className="h-5 w-5" />
              System Overview
            </CardTitle>
            <CardDescription>
              Current system statistics
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="text-center p-4 bg-blue-50 rounded-lg">
                <Users className="h-6 w-6 mx-auto mb-2 text-blue-600" />
                <div className="text-2xl font-bold text-blue-600">{superadmin.totalBdms}</div>
                <div className="text-sm text-gray-600">Total BDMs</div>
              </div>
              
              <div className="text-center p-4 bg-green-50 rounded-lg">
                <Users className="h-6 w-6 mx-auto mb-2 text-green-600" />
                <div className="text-2xl font-bold text-green-600">{superadmin.totalCoaches}</div>
                <div className="text-sm text-gray-600">Total Coaches</div>
              </div>

              <div className="text-center p-4 bg-purple-50 rounded-lg">
                <Building className="h-6 w-6 mx-auto mb-2 text-purple-600" />
                <div className="text-2xl font-bold text-purple-600">{superadmin.totalBranches}</div>
                <div className="text-sm text-gray-600">Total Branches</div>
              </div>

              <div className="text-center p-4 bg-orange-50 rounded-lg">
                <UserCheck className="h-6 w-6 mx-auto mb-2 text-orange-600" />
                <div className="text-2xl font-bold text-orange-600">{superadmin.activeUsers}</div>
                <div className="text-sm text-gray-600">Active Users</div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

    </div>
  );
};