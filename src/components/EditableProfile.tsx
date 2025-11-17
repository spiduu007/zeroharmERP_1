import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";

interface UserData {
  login_id: number;
  role: string;
  name: string;
  id: string;
  email: string;
  phone: string;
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

interface EditableProfileProps {
  userData: UserData;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUpdate: (updatedData: UserData) => void;
}

export const EditableProfile = ({ userData, open, onOpenChange, onUpdate }: EditableProfileProps) => {
  const [loading, setLoading] = useState(false);
  const [editData, setEditData] = useState({
    name: userData.name,
    phone: userData.phone,
    alternateMobile: userData.alternateMobile || '',
    address: userData.address || '',
    pincode: userData.pincode || '',
    branch: userData.branch || '',
    dateOfBirth: userData.dateOfBirth || '',
    gender: userData.gender || '',
    maritalStatus: userData.maritalStatus || '',
    motherName: userData.motherName || '',
    spouseName: userData.spouseName || '',
    nomineeName: userData.nomineeName || '',
    nomineeAge: userData.nomineeAge || '',
    nomineeRelationship: userData.nomineeRelationship || '',
    bankAccount: userData.bankAccount || '',
    bankName: userData.bankName || '',
    ifscCode: userData.ifscCode || '',
    panNumber: userData.panNumber || ''
  });

  // Fetch additional profile data when modal opens
  useEffect(() => {
    const fetchProfileData = async () => {
      if (!open) return;
      
      try {
        let profileData;
        
        if (userData.role === 'coach') {
          const { data } = await supabase
            .from('tbl_coach_details')
            .select('*')
            .eq('login_id', userData.login_id)
            .maybeSingle();
          profileData = data as any;
          
          if (profileData) {
            // Normalize gender and marital status values to match radio button options
            const normalizeGender = (value: string) => {
              if (!value) return '';
              const lower = value.toLowerCase();
              if (lower === 'male') return 'Male';
              if (lower === 'female') return 'Female';
              return value;
            };
            
            const normalizeMaritalStatus = (value: string) => {
              if (!value) return '';
              const lower = value.toLowerCase();
              if (lower === 'married') return 'Married';
              if (lower === 'unmarried' || lower === 'single') return 'Unmarried';
              return value;
            };
            
            setEditData(prev => ({
              ...prev,
              alternateMobile: profileData.coach_mobile_number_2 || '',
              address: profileData.coach_address || '',
              pincode: profileData.pincode || '',
              branch: profileData.coach_branch || '',
              dateOfBirth: profileData.coach_dob || '',
              gender: normalizeGender(profileData.coach_gender || ''),
              maritalStatus: normalizeMaritalStatus(profileData.coach_marital_status || ''),
              motherName: profileData.coach_mother_name || '',
              spouseName: profileData.coach_spouse_name || '',
              nomineeName: profileData.coach_nominee || '',
              nomineeAge: profileData.nominee_age?.toString() || '',
              bankAccount: profileData.coach_bank_account || '',
              bankName: profileData.coach_bank_name || '',
              ifscCode: profileData.coach_ifsc_code || '',
              panNumber: profileData.coach_pan || ''
            }));
          }
        } else if (userData.role === 'bdm') {
          const { data } = await supabase
            .from('tbl_bdm_details')
            .select('*')
            .eq('login_id', userData.login_id)
            .maybeSingle();
          profileData = data as any;
          
          if (profileData) {
            // Normalize gender and marital status values to match radio button options
            const normalizeGender = (value: string) => {
              if (!value) return '';
              const lower = value.toLowerCase();
              if (lower === 'male') return 'Male';
              if (lower === 'female') return 'Female';
              return value;
            };
            
            const normalizeMaritalStatus = (value: string) => {
              if (!value) return '';
              const lower = value.toLowerCase();
              if (lower === 'married') return 'Married';
              if (lower === 'unmarried' || lower === 'single') return 'Unmarried';
              return value;
            };
            
            setEditData(prev => ({
              ...prev,
              alternateMobile: profileData.bdm_mobile_number_2_new || profileData.bdm_mobile_number_2 || '',
              address: profileData.bdm_address || '',
              pincode: profileData.pincode || '',
              branch: profileData.bdm_branch || '',
              dateOfBirth: profileData.bdm_dob_new || profileData.bdm_dob || '',
              gender: normalizeGender(profileData.bdm_gender_new || profileData.bdm_gender || ''),
              maritalStatus: normalizeMaritalStatus(profileData.bdm_marital_status_new || profileData.bdm_marital_status || ''),
              motherName: profileData.bdm_mother_name_new || profileData.bdm_mother_name || '',
              spouseName: profileData.bdm_spouse_name_new || '',
              nomineeName: profileData.bdm_nominee_new || profileData.bdm_nominee || '',
              nomineeAge: profileData.bdm_nominee_age?.toString() || '',
              nomineeRelationship: profileData.bdm_nominee_relationship || '',
              bankAccount: profileData.bdm_bank_account || '',
              bankName: profileData.bdm_bank_name || '',
              ifscCode: profileData.bdm_ifsc_code || '',
              panNumber: profileData.bdm_pan || ''
            }));
          }
        }
      } catch (error) {
        console.error('Error fetching profile data:', error);
      }
    };

    fetchProfileData();
  }, [open, userData.login_id, userData.role]);

  const handleSave = async () => {
    setLoading(true);
    try {
      let updateData;
      let tableName;

      if (userData.role === 'coach') {
        tableName = 'tbl_coach_details';
        updateData = {
          coach_name: editData.name,
          coach_mobile_number: editData.phone,
          coach_mobile_number_2: editData.alternateMobile || null,
          coach_address: editData.address || null,
          pincode: editData.pincode || null,
          coach_branch: editData.branch || null,
          coach_dob: editData.dateOfBirth || null,
          coach_gender: editData.gender || null,
          coach_marital_status: editData.maritalStatus || null,
          coach_mother_name: editData.motherName || null,
          coach_spouse_name: editData.spouseName || null,
          coach_nominee: editData.nomineeName || null,
          nominee_age: editData.nomineeAge ? parseInt(editData.nomineeAge) : null,
          coach_bank_account: editData.bankAccount || null,
          coach_bank_name: editData.bankName || null,
          coach_ifsc_code: editData.ifscCode || null,
          coach_pan: editData.panNumber || null
        };
      } else if (userData.role === 'bdm') {
        tableName = 'tbl_bdm_details';
        updateData = {
          bdm_name: editData.name,
          bdm_mobile_number: editData.phone,
          bdm_mobile_number_2_new: editData.alternateMobile || null,
          bdm_address: editData.address || null,
          pincode: editData.pincode || null,
          bdm_branch: editData.branch || null,
          bdm_dob_new: editData.dateOfBirth || null,
          bdm_gender_new: editData.gender || null,
          bdm_marital_status_new: editData.maritalStatus || null,
          bdm_mother_name_new: editData.motherName || null,
          bdm_spouse_name_new: editData.spouseName || null,
          bdm_nominee_new: editData.nomineeName || null,
          bdm_nominee_age: editData.nomineeAge ? parseInt(editData.nomineeAge) : null,
          bdm_nominee_relationship: editData.nomineeRelationship || null,
          bdm_bank_account: editData.bankAccount || null,
          bdm_bank_name: editData.bankName || null,
          bdm_ifsc_code: editData.ifscCode || null,
          bdm_pan: editData.panNumber || null
        };
      }

      const { error } = await supabase
        .from(tableName!)
        .update(updateData)
        .eq('login_id', userData.login_id);

      if (error) {
        console.error('Error updating profile:', error);
        toast.error("Failed to update profile. Please try again.");
        return;
      }

      toast.success("Profile updated successfully");

      const updatedUserData = {
        ...userData,
        name: editData.name,
        phone: editData.phone,
        alternateMobile: editData.alternateMobile,
        address: editData.address,
        pincode: editData.pincode,
        branch: editData.branch,
        dateOfBirth: editData.dateOfBirth,
        gender: editData.gender,
        maritalStatus: editData.maritalStatus,
        motherName: editData.motherName,
        spouseName: editData.spouseName,
        nomineeName: editData.nomineeName,
        nomineeAge: editData.nomineeAge,
        nomineeRelationship: editData.nomineeRelationship,
        bankAccount: editData.bankAccount,
        bankName: editData.bankName,
        ifscCode: editData.ifscCode,
        panNumber: editData.panNumber
      };

      onUpdate(updatedUserData);
      onOpenChange(false);
    } catch (error) {
      console.error('Error saving profile:', error);
      toast.error("An unexpected error occurred.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Profile</DialogTitle>
          <DialogDescription>
            Update your profile information. Account information is read-only.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* Account Information - Read Only */}
          <div className="space-y-4 p-4 bg-muted/50 rounded-lg">
            <h3 className="font-semibold text-sm">Account Information (Read-Only)</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label>Full Name</Label>
                <Input value={userData.name} disabled className="mt-1" />
              </div>
              <div>
                <Label>Email Address</Label>
                <Input value={userData.email} disabled className="mt-1" />
              </div>
              <div>
                <Label>Mobile Number</Label>
                <Input value={userData.phone} disabled className="mt-1" />
              </div>
              <div>
                <Label>Role</Label>
                <Input value={userData.role.toUpperCase()} disabled className="mt-1" />
              </div>
            </div>
          </div>

          {/* Personal Details - Editable */}
          <div className="space-y-4">
            <h3 className="font-semibold text-sm">Personal Details</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="alternateMobile">Alternate Mobile</Label>
                <Input
                  id="alternateMobile"
                  value={editData.alternateMobile}
                  onChange={(e) => setEditData(prev => ({ ...prev, alternateMobile: e.target.value }))}
                  className="mt-1"
                />
              </div>
              <div>
                <Label htmlFor="dateOfBirth">Date of Birth</Label>
                <Input
                  id="dateOfBirth"
                  type="date"
                  value={editData.dateOfBirth}
                  onChange={(e) => setEditData(prev => ({ ...prev, dateOfBirth: e.target.value }))}
                  className="mt-1"
                />
              </div>
              <div>
                <Label>Gender</Label>
                <RadioGroup
                  value={editData.gender}
                  onValueChange={(value) => setEditData(prev => ({ ...prev, gender: value }))}
                  className="flex gap-4 mt-2"
                >
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="Male" id="male" />
                    <Label htmlFor="male" className="font-normal cursor-pointer">Male</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="Female" id="female" />
                    <Label htmlFor="female" className="font-normal cursor-pointer">Female</Label>
                  </div>
                </RadioGroup>
              </div>
              <div>
                <Label>Marital Status</Label>
                <RadioGroup
                  value={editData.maritalStatus}
                  onValueChange={(value) => setEditData(prev => ({ ...prev, maritalStatus: value }))}
                  className="flex gap-4 mt-2"
                >
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="Married" id="married" />
                    <Label htmlFor="married" className="font-normal cursor-pointer">Married</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="Unmarried" id="unmarried" />
                    <Label htmlFor="unmarried" className="font-normal cursor-pointer">Unmarried</Label>
                  </div>
                </RadioGroup>
              </div>
              <div>
                <Label htmlFor="motherName">Mother's Name</Label>
                <Input
                  id="motherName"
                  value={editData.motherName}
                  onChange={(e) => setEditData(prev => ({ ...prev, motherName: e.target.value }))}
                  className="mt-1"
                />
              </div>
              <div>
                <Label htmlFor="spouseName">Spouse Name</Label>
                <Input
                  id="spouseName"
                  value={editData.spouseName}
                  onChange={(e) => setEditData(prev => ({ ...prev, spouseName: e.target.value }))}
                  className="mt-1"
                />
              </div>
              <div className="md:col-span-2">
                <Label htmlFor="address">Address</Label>
                <Input
                  id="address"
                  value={editData.address}
                  onChange={(e) => setEditData(prev => ({ ...prev, address: e.target.value }))}
                  className="mt-1"
                />
              </div>
              <div>
                <Label htmlFor="pincode">Pincode</Label>
                <Input
                  id="pincode"
                  value={editData.pincode}
                  onChange={(e) => setEditData(prev => ({ ...prev, pincode: e.target.value }))}
                  className="mt-1"
                />
              </div>
              <div>
                <Label htmlFor="branch">Branch</Label>
                <Input
                  id="branch"
                  value={editData.branch}
                  onChange={(e) => setEditData(prev => ({ ...prev, branch: e.target.value }))}
                  className="mt-1"
                />
              </div>
            </div>
          </div>

          {/* Nominee Details - Editable */}
          <div className="space-y-4">
            <h3 className="font-semibold text-sm">Nominee Details</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="nomineeName">Nominee Name</Label>
                <Input
                  id="nomineeName"
                  value={editData.nomineeName}
                  onChange={(e) => setEditData(prev => ({ ...prev, nomineeName: e.target.value }))}
                  className="mt-1"
                />
              </div>
              <div>
                <Label htmlFor="nomineeAge">Nominee Age</Label>
                <Input
                  id="nomineeAge"
                  type="number"
                  value={editData.nomineeAge}
                  onChange={(e) => setEditData(prev => ({ ...prev, nomineeAge: e.target.value }))}
                  className="mt-1"
                />
              </div>
              {userData.role === "bdm" && (
                <div>
                  <Label htmlFor="nomineeRelationship">Nominee Relationship</Label>
                  <Input
                    id="nomineeRelationship"
                    value={editData.nomineeRelationship}
                    onChange={(e) => setEditData(prev => ({ ...prev, nomineeRelationship: e.target.value }))}
                    className="mt-1"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Bank Details - Editable */}
          <div className="space-y-4">
            <h3 className="font-semibold text-sm">Bank Details</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="bankName">Bank Name</Label>
                <Input
                  id="bankName"
                  value={editData.bankName}
                  onChange={(e) => setEditData(prev => ({ ...prev, bankName: e.target.value }))}
                  className="mt-1"
                />
              </div>
              <div>
                <Label htmlFor="bankAccount">Account Number</Label>
                <Input
                  id="bankAccount"
                  value={editData.bankAccount}
                  onChange={(e) => setEditData(prev => ({ ...prev, bankAccount: e.target.value }))}
                  className="mt-1"
                />
              </div>
              <div>
                <Label htmlFor="ifscCode">IFSC Code</Label>
                <Input
                  id="ifscCode"
                  value={editData.ifscCode}
                  onChange={(e) => setEditData(prev => ({ ...prev, ifscCode: e.target.value }))}
                  className="mt-1"
                />
              </div>
              <div>
                <Label htmlFor="panNumber">PAN Number</Label>
                <Input
                  id="panNumber"
                  value={editData.panNumber}
                  onChange={(e) => setEditData(prev => ({ ...prev, panNumber: e.target.value }))}
                  className="mt-1"
                />
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex justify-end gap-2 pt-4">
            <Button variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={loading}>
              {loading ? "Updating..." : "Update Profile"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
