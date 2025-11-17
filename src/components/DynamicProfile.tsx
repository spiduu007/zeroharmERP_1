import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ChangePassword } from "@/components/ChangePassword";
import { Badge } from "@/components/ui/badge";
import { Mail, User as UserIcon, Edit } from "lucide-react";
import { EditableProfile } from "@/components/EditableProfile";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface DynamicProfileProps {
  userName: string;
  userEmail: string;
  userRole: string;
  onClose: () => void;
  loginId?: number;
}

interface UserData {
  login_id: number;
  name: string;
  email: string;
  phone: string;
  role: string;
  id: string;
  joinDate: string;
  rank?: string;
  bdm?: string;
  status?: string;
  dateOfBirth?: string;
  gender?: string;
  maritalStatus?: string;
  motherName?: string;
  spouseName?: string;
  address?: string;
  pincode?: string;
  branch?: string;
  alternateMobile?: string;
  nomineeName?: string;
  nomineeAge?: string;
  nomineeRelationship?: string;
  bankAccount?: string;
  bankName?: string;
  ifscCode?: string;
  panNumber?: string;
}

export const DynamicProfile = ({ userName, userEmail, userRole, onClose, loginId }: DynamicProfileProps) => {
  const [isEditing, setIsEditing] = useState(false);
  const [userData, setUserData] = useState<UserData | null>(null);
  const [loading, setLoading] = useState(false);

  const fetchUserData = async () => {
    if (!loginId || (userRole !== "bdm" && userRole !== "coach")) return;

    setLoading(true);
    try {
      if (userRole === "bdm") {
        const { data, error } = await supabase
          .from("tbl_bdm_details")
          .select("*")
          .eq("login_id", loginId)
          .maybeSingle();

        if (error) throw error;

        if (data) {
          const bdmData = data as any;
          setUserData({
            login_id: loginId,
            name: data.bdm_name || userName,
            email: data.bdm_email_id || userEmail,
            phone: data.bdm_mobile_number || "",
            role: userRole,
            id: data.bdm_code || "",
            joinDate: data.created_at || "",
            status: data.status?.toString() || "active",
            alternateMobile: data.bdm_mobile_number_2_new || data.bdm_mobile_number_2 || "",
            address: data.bdm_address || "",
            pincode: bdmData.pincode || "",
            branch: data.bdm_branch || "",
            dateOfBirth: data.bdm_dob_new || data.bdm_dob || "",
            gender: data.bdm_gender_new || data.bdm_gender || "",
            maritalStatus: data.bdm_marital_status_new || data.bdm_marital_status || "",
            motherName: data.bdm_mother_name_new || data.bdm_mother_name || "",
            spouseName: data.bdm_spouse_name_new || "",
            nomineeName: data.bdm_nominee_new || data.bdm_nominee || "",
            nomineeAge: bdmData.bdm_nominee_age?.toString() || "",
            nomineeRelationship: data.bdm_nominee_relationship || "",
            bankAccount: data.bdm_bank_account || "",
            bankName: data.bdm_bank_name || "",
            ifscCode: data.bdm_ifsc_code || "",
            panNumber: data.bdm_pan || ""
          });
        }
      } else if (userRole === "coach") {
        const { data, error } = await supabase
          .from("tbl_coach_details")
          .select("*")
          .eq("login_id", loginId)
          .maybeSingle();

        if (error) throw error;

        if (data) {
          const coachData = data as any;
          setUserData({
            login_id: loginId,
            name: data.coach_name || userName,
            email: data.coach_email_id || userEmail,
            phone: data.coach_mobile_number || "",
            role: userRole,
            id: data.coach_code || "",
            joinDate: data.created_at || "",
            status: data.status?.toString() || "active",
            alternateMobile: data.coach_mobile_number_2 || "",
            address: data.coach_address || "",
            pincode: coachData.pincode || "",
            branch: data.coach_branch || "",
            dateOfBirth: data.coach_dob || "",
            gender: data.coach_gender || "",
            maritalStatus: data.coach_marital_status || "",
            motherName: data.coach_mother_name || "",
            spouseName: data.coach_spouse_name || "",
            nomineeName: data.coach_nominee || "",
            nomineeAge: coachData.nominee_age?.toString() || "",
            bankAccount: data.coach_bank_account || "",
            bankName: data.coach_bank_name || "",
            ifscCode: data.coach_ifsc_code || "",
            panNumber: data.coach_pan || ""
          });
        }
      }
    } catch (error) {
      console.error("Error fetching user data:", error);
      toast.error("Failed to load profile data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUserData();
  }, [loginId]);

  const handleEditClick = () => {
    setIsEditing(true);
  };

  const handleCloseEdit = () => {
    setIsEditing(false);
  };

  const handleUpdate = (updatedData: UserData) => {
    setUserData(updatedData);
    setIsEditing(false);
    toast.success("Profile updated successfully");
  };

  useEffect(() => {
    fetchUserData();
  }, []);

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between mb-2">
            <CardTitle>Profile</CardTitle>
            <div className="flex gap-2">
              {(userRole === "bdm" || userRole === "coach") && userData && (
                <Button onClick={handleEditClick} disabled={loading}>
                  <Edit className="w-4 h-4 mr-2" />
                  Edit Profile
                </Button>
              )}
              {loginId && <ChangePassword loginId={loginId} />}
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Account Information */}
          <div className="space-y-4">
            <h3 className="font-semibold text-lg">Account Information</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-muted-foreground">Full Name</p>
                <p className="font-medium">{userData?.name || userName}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Email</p>
                <p className="font-medium">{userData?.email || userEmail}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Mobile Number</p>
                <p className="font-medium">{userData?.phone || "N/A"}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Role</p>
                <Badge variant="secondary">{userRole}</Badge>
              </div>
            </div>
          </div>

          {/* Personal Details */}
          {userData && (
            <>
              <div className="space-y-4 border-t pt-4">
                <h3 className="font-semibold text-lg">Personal Details</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-muted-foreground">Date of Birth</p>
                    <p className="font-medium">{userData.dateOfBirth || "N/A"}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Gender</p>
                    <p className="font-medium">{userData.gender || "N/A"}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Marital Status</p>
                    <p className="font-medium">{userData.maritalStatus || "N/A"}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Mother's Name</p>
                    <p className="font-medium">{userData.motherName || "N/A"}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Spouse Name</p>
                    <p className="font-medium">{userData.spouseName || "N/A"}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Alternate Mobile</p>
                    <p className="font-medium">{userData.alternateMobile || "N/A"}</p>
                  </div>
                  <div className="md:col-span-2">
                    <p className="text-sm text-muted-foreground">Address</p>
                    <p className="font-medium">{userData.address || "N/A"}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Pincode</p>
                    <p className="font-medium">{userData.pincode || "N/A"}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Branch</p>
                    <p className="font-medium">{userData.branch || "N/A"}</p>
                  </div>
                </div>
              </div>

              {/* Nominee Details */}
              <div className="space-y-4 border-t pt-4">
                <h3 className="font-semibold text-lg">Nominee Details</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-muted-foreground">Nominee Name</p>
                    <p className="font-medium">{userData.nomineeName || "N/A"}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Nominee Age</p>
                    <p className="font-medium">{userData.nomineeAge || "N/A"}</p>
                  </div>
                  {userData.role === "bdm" && (
                    <div>
                      <p className="text-sm text-muted-foreground">Nominee Relationship</p>
                      <p className="font-medium">{userData.nomineeRelationship || "N/A"}</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Bank Details */}
              <div className="space-y-4 border-t pt-4">
                <h3 className="font-semibold text-lg">Bank Details</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-muted-foreground">Bank Name</p>
                    <p className="font-medium">{userData.bankName || "N/A"}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Account Number</p>
                    <p className="font-medium">{userData.bankAccount || "N/A"}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">IFSC Code</p>
                    <p className="font-medium">{userData.ifscCode || "N/A"}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">PAN Number</p>
                    <p className="font-medium">{userData.panNumber || "N/A"}</p>
                  </div>
                </div>
              </div>
            </>
          )}
          
          <Button onClick={onClose} variant="outline" className="w-full">
            Close
          </Button>
        </CardContent>
      </Card>

      {userData && (
        <EditableProfile
          userData={userData}
          open={isEditing}
          onOpenChange={setIsEditing}
          onUpdate={handleUpdate}
        />
      )}
    </>
  );
};
