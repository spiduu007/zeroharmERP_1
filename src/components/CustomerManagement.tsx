import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { UserPlus, Plus, Edit, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";

interface CustomerData {
  name: string;
  id: string;
  coach: string;
  joinDate: string;
  status: string;
  transactions: number;
  totalValue: string;
  email: string;
  phone: string;
}

interface CoachData {
  name: string;
  id: string;
  bdm: string;
  customers: number;
  earnings: string;
  rank: string;
  email: string;
  phone: string;
  joinDate: string;
  totalReferrals: number;
  activeCustomers: number;
  login_id: number;
  reff_bdm_id: number;
}

interface CustomerManagementProps {
  customerData: CustomerData[];
  coachData: CoachData[];
  onDataUpdate?: () => void;
  userRole?: "admin" | "bdm" | "coach" | "superAdmin";
  currentUserCode?: string;
  currentLoginId?: number;
}

interface CustomerFormData {
  fullName: string;
  age: string;
  address: string;
  mobileNumber: string;
  targetedSupport: string;
  assignmentType: "BDM" | "Coach";
  selectedBdmId: string;
  selectedCoachId: string;
}

interface FormErrors {
  [key: string]: string;
}

interface BdmOption {
  id: number;
  login_id: number;
  name: string;
  code: string;
}

interface CoachOption {
  id: number;
  login_id: number;
  name: string;
  code: string;
  bdm_name: string;
  bdm_code: string;
  reff_bdm_id: number;
}

export const CustomerManagement = ({ customerData, coachData, onDataUpdate, userRole = "admin", currentUserCode = "", currentLoginId }: CustomerManagementProps) => {
  const [isAddCustomerDialogOpen, setIsAddCustomerDialogOpen] = useState(false);
  const [isEditCustomerDialogOpen, setIsEditCustomerDialogOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<any>(null);
  const [customers, setCustomers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [bdmOptions, setBdmOptions] = useState<BdmOption[]>([]);
  const [coachOptions, setCoachOptions] = useState<CoachOption[]>([]);
  const [newCustomerData, setNewCustomerData] = useState<CustomerFormData>({
    fullName: "",
    age: "",
    address: "",
    mobileNumber: "",
    targetedSupport: "",
    assignmentType: "Coach",
    selectedBdmId: "",
    selectedCoachId: ""
  });
  const [formErrors, setFormErrors] = useState<FormErrors>({});
  const [mobileCheckLoading, setMobileCheckLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const { toast } = useToast();

  // Helper function to get coach codes for a BDM
  const getCoachCodesForBdm = async () => {
    if (userRole !== 'bdm' || !currentUserCode) return '';
    
    try {
      const { data: coaches, error } = await supabase
        .from('tbl_coach_details')
        .select('coach_code')
        .eq('bdm_reff_code', currentUserCode)
        .eq('status', 1);

      if (error || !coaches) return '';
      
      return coaches.map(coach => coach.coach_code).join(',');
    } catch (error) {
      console.error('Error fetching coach codes:', error);
      return '';
    }
  };

  useEffect(() => {
    const initialize = async () => {
      await fetchBdmOptions();
      await fetchCoachOptions();
      fetchCustomers();
    };
    
    initialize();

    // Set up real-time subscription
    const customerChannel = supabase
      .channel('customer-management-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'tbl_customer'
        },
        () => {
          console.log('Customer data changed, refetching...');
          fetchCustomers();
          if (onDataUpdate) onDataUpdate();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(customerChannel);
    };
  }, [onDataUpdate]);

  // Auto-select BDM when bdmOptions is populated for BDM role
  useEffect(() => {
    if (userRole === 'bdm' && bdmOptions.length > 0 && currentLoginId) {
      const currentBdm = bdmOptions.find(bdm => bdm.login_id === currentLoginId);
      if (currentBdm) {
        console.log('Auto-selecting current BDM for customer assignment:', currentBdm);
        // Default to BDM assignment for BDM users
        setNewCustomerData(prev => ({
          ...prev,
          assignmentType: "BDM",
          selectedBdmId: currentBdm.id.toString()
        }));
      }
    }
  }, [bdmOptions, userRole, currentLoginId]);

  // Refetch coach options when role or identity changes (ensures BDM sees their coaches)
  useEffect(() => {
    if ((userRole === 'bdm' || userRole === 'coach') && (currentLoginId || currentUserCode)) {
      fetchCoachOptions();
    }
  }, [userRole, currentLoginId, currentUserCode]);

  const fetchCustomers = async () => {
    try {
      console.log('Fetching customers with role:', userRole, 'loginId:', currentLoginId);
      
      // Filter customers based on user role
      let query = supabase
        .from('tbl_customer')
        .select('*')
        .eq('status', 1);
      
      // If user is BDM, only show customers under them and their coaches
      if (userRole === 'bdm' && currentLoginId) {
        // Get BDM's ID from tbl_bdm_details
        const { data: bdmData } = await supabase
          .from('tbl_bdm_details')
          .select('id')
          .eq('login_id', currentLoginId)
          .eq('status', 1)
          .single();
        
        if (bdmData) {
          // Get all coach IDs under this BDM
          const { data: coachesData } = await supabase
            .from('tbl_coach_details')
            .select('id')
            .eq('reff_bdm_id', bdmData.id)
            .eq('status', 1);
          
          const coachIds = coachesData?.map(c => c.id) || [];
          
          // Filter customers where reff_bdm_id = BDM's ID OR reff_coach_id IN (coach IDs)
          if (coachIds.length > 0) {
            query = query.or(`reff_bdm_id.eq.${bdmData.id},reff_coach_id.in.(${coachIds.join(',')})`);
          } else {
            query = query.eq('reff_bdm_id', bdmData.id);
          }
          
          console.log('BDM filter applied - BDM ID:', bdmData.id, 'Coach IDs:', coachIds);
        }
      }
      
      // If user is coach, only show customers under that coach
      if (userRole === 'coach' && currentLoginId) {
        // Get coach's ID from tbl_coach_details
        const { data: coachData } = await supabase
          .from('tbl_coach_details')
          .select('id')
          .eq('login_id', currentLoginId)
          .eq('status', 1)
          .single();
        
        if (coachData) {
          query = query.eq('reff_coach_id', coachData.id);
          console.log('Coach filter applied - Coach ID:', coachData.id);
        }
      }
      
      const { data: customers, error } = await query.order('created_at', { ascending: false });

      if (error) {
        console.error('Error fetching customers:', error);
        return;
      }

      if (!customers) {
        console.log('No customers found');
        return;
      }

      console.log('Fetched customers:', customers);

      // Fetch coach names for each customer
      const customerList = await Promise.all(
        customers.map(async (customer: any) => {
          let coach_name = 'Direct to BDM';
          
          if (customer.reff_coach_id > 0) {
            const { data: coach } = await supabase
              .from('tbl_coach_details')
              .select('coach_name')
              .eq('id', customer.reff_coach_id)
              .single();
            
            coach_name = coach?.coach_name || 'Unknown Coach';
          }

          return {
            id: customer.id,
            name: customer.customer_name || 'Unknown Customer',
            code: customer.customer_code || 'N/A',
            coach_name,
            joinDate: new Date(customer.created_at).toLocaleDateString('en-GB', {
              day: '2-digit',
              month: '2-digit',
              year: 'numeric'
            }).replace(/\//g, '-'),
            reff_coach_id: customer.reff_coach_id || 0,
            reff_bdm_id: customer.reff_bdm_id || 0,
            age: customer.customer_age,
            mobile: customer.customer_mobile_number,
            address: customer.customer_address,
            targetedSupport: customer.customer_targetted_wellness_support
          };
        })
      );

      setCustomers(customerList);
    } catch (error) {
      console.error('Error in fetchCustomers:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchBdmOptions = async () => {
    try {
      // Filter BDM options based on user role
      let query = supabase
        .from('tbl_bdm_details')
        .select('id, login_id, bdm_name, bdm_code')
        .eq('status', 1);
      
      // If user is BDM, only show themselves
      if (userRole === 'bdm') {
        query = query.eq('bdm_code', currentUserCode);
      }
      
      const { data: bdms, error } = await query.order('bdm_name');

      if (error) {
        console.error('Error fetching BDM options:', error);
        return;
      }

      const bdmList = bdms?.map((bdm: any) => ({
        id: bdm.id,
        login_id: bdm.login_id,
        name: bdm.bdm_name || 'Unknown BDM',
        code: bdm.bdm_code || 'N/A'
      })) || [];

      setBdmOptions(bdmList);
    } catch (error) {
      console.error('Error in fetchBdmOptions:', error);
    }
  };

  const fetchCoachOptions = async () => {
    try {
      // Filter Coach options based on user role
      let query = supabase
        .from('tbl_coach_details')
        .select(`
          id, 
          login_id, 
          coach_name, 
          coach_code, 
          reff_bdm_id,
          bdm_reff_code
        `)
        .eq('status', 1);
      
      if (userRole === 'bdm') {
        // Fetch current BDM's id to support both linking patterns
        let bdmId: number | null = null;
        if (currentLoginId) {
          const { data: bdm } = await supabase
            .from('tbl_bdm_details')
            .select('id, bdm_code')
            .eq('login_id', currentLoginId)
            .eq('status', 1)
            .single();
          bdmId = bdm?.id ?? null;
          console.log('BDM context for coach filter:', { currentUserCode, bdmId });
        }

        const ors: string[] = [];
        if (currentUserCode) ors.push(`bdm_reff_code.eq.${currentUserCode}`);
        if (bdmId) ors.push(`reff_bdm_id.eq.${bdmId}`);

        if (ors.length > 0) {
          query = query.or(ors.join(','));
        }
      }
      
      // If user is coach, only show the current coach
      if (userRole === 'coach' && currentLoginId) {
        query = query.eq('login_id', currentLoginId);
      }
      
      const { data: coaches, error } = await query.order('coach_name');

      if (error) {
        console.error('Error fetching Coach options:', error);
        return;
      }

      if (!coaches) return;

      // Fetch BDM details for each coach
      const coachList = await Promise.all(
        coaches.map(async (coach: any) => {
          let bdm_name = 'Unknown BDM';
          let bdm_code = 'N/A';

          if (coach.reff_bdm_id) {
            const { data: bdm } = await supabase
              .from('tbl_bdm_details')
              .select('bdm_name, bdm_code')
              .eq('id', coach.reff_bdm_id)
              .single();

            if (bdm) {
              bdm_name = bdm.bdm_name || 'Unknown BDM';
              bdm_code = bdm.bdm_code || 'N/A';
            }
          }

          return {
            id: coach.id,
            login_id: coach.login_id,
            name: coach.coach_name || 'Unknown Coach',
            code: coach.coach_code || 'N/A',
            bdm_name,
            bdm_code,
            reff_bdm_id: coach.reff_bdm_id
          };
        })
      );

      setCoachOptions(coachList);
      console.log('Coach options loaded:', coachList.length, 'coaches');
      
      // Auto-select for coach role
      if (userRole === 'coach' && currentLoginId && coachList.length > 0) {
        const currentCoach = coachList.find(coach => coach.login_id === currentLoginId);
        if (currentCoach) {
          console.log('Auto-selecting current coach:', currentCoach);
          setNewCustomerData(prev => ({
            ...prev,
            assignmentType: "Coach",
            selectedCoachId: currentCoach.id.toString()
          }));
        }
      }
      
    } catch (error) {
      console.error('Error in fetchCoachOptions:', error);
    }
  };

  const generateCustomerCode = async () => {
    try {
      const { data: customers, error } = await supabase
        .from('tbl_customer')
        .select('customer_code')
        .like('customer_code', 'CUST%')
        .order('customer_code', { ascending: false })
        .limit(1);

      if (error) {
        console.error('Error fetching customer codes:', error);
        return 'CUST001';
      }

      if (!customers || customers.length === 0) {
        return 'CUST001';
      }

      const lastCode = customers[0].customer_code;
      if (!lastCode) return 'CUST001';

      const lastNumber = parseInt(lastCode.replace('CUST', ''));
      const nextNumber = lastNumber + 1;
      return `CUST${nextNumber.toString().padStart(3, '0')}`;
    } catch (error) {
      console.error('Error generating customer code:', error);
      return 'CUST001';
    }
  };

  const validateMobileNumber = (number: string) => {
    const cleanNumber = number.replace(/\D/g, '');
    return cleanNumber.length === 10 || cleanNumber.length === 12;
  };

  const checkMobileExists = async (mobile: string, excludeId?: number) => {
    try {
      setMobileCheckLoading(true);
      let query = supabase
        .from('tbl_customer')
        .select('id')
        .eq('customer_mobile_number', mobile)
        .eq('status', 1);

      if (excludeId) {
        query = query.neq('id', excludeId);
      }

      const { data, error } = await query;
      
      if (error) {
        console.error('Error checking mobile:', error);
        return false;
      }
      
      return data && data.length > 0;
    } finally {
      setMobileCheckLoading(false);
    }
  };

  const handleInputChange = (field: string, value: string) => {
    setNewCustomerData({ ...newCustomerData, [field]: value });
    if (formErrors[field]) {
      setFormErrors({ ...formErrors, [field]: "" });
    }
  };

  const handleMobileNumberChange = async (value: string, isEdit = false) => {
    const field = 'mobileNumber';
    const updatedData = { ...newCustomerData, [field]: value };
    setNewCustomerData(updatedData);
    
    // Clear previous mobile error
    if (formErrors[field]) {
      setFormErrors({ ...formErrors, [field]: "" });
    }

    // Validate format first
    if (value && !validateMobileNumber(value)) {
      setFormErrors({ ...formErrors, [field]: "Mobile number must be 10 or 12 digits" });
      return;
    }

    // Check if mobile exists (with debounce effect)
    if (value && validateMobileNumber(value)) {
      setTimeout(async () => {
        const excludeId = isEdit && editingCustomer ? editingCustomer.id : undefined;
        const exists = await checkMobileExists(value, excludeId);
        if (exists) {
          setFormErrors(prev => ({ ...prev, [field]: "Mobile number already exists in the system" }));
        }
      }, 500);
    }
  };

  const handleEditCustomer = (customer: any) => {
    setEditingCustomer(customer);
    setNewCustomerData({
      fullName: customer.name || "",
      age: customer.age?.toString() || "",
      address: customer.address || "",
      mobileNumber: customer.mobile || "",
      targetedSupport: customer.targetedSupport || "",
      assignmentType: customer.reff_coach_id > 0 ? "Coach" : "BDM",
      selectedBdmId: customer.reff_bdm_id?.toString() || "",
      selectedCoachId: customer.reff_coach_id?.toString() || ""
    });
    setFormErrors({});
    setIsEditCustomerDialogOpen(true);
  };

  const handleDeleteCustomer = async (customerId: number) => {
    try {
      const { error } = await supabase
        .from('tbl_customer')
        .update({ status: 0 })
        .eq('id', customerId);

      if (error) throw error;

      toast({
        title: "Customer Deleted",
        description: "Customer has been successfully removed.",
      });

      fetchCustomers();
      if (onDataUpdate) onDataUpdate();
    } catch (error) {
      console.error('Error deleting customer:', error);
      toast({
        title: "Error",
        description: "Failed to delete customer. Please try again.",
        variant: "destructive"
      });
    }
  };

  const validateForm = async (isEdit = false) => {
    const errors: FormErrors = {};

    if (!newCustomerData.fullName.trim()) {
      errors.fullName = "Full name is required";
    }

    if (!newCustomerData.age.trim()) {
      errors.age = "Age is required";
    } else if (isNaN(Number(newCustomerData.age)) || Number(newCustomerData.age) <= 0) {
      errors.age = "Please enter a valid age";
    }

    if (!newCustomerData.address.trim()) {
      errors.address = "Address is required";
    }

    if (!newCustomerData.mobileNumber.trim()) {
      errors.mobileNumber = "Mobile number is required";
    } else if (!validateMobileNumber(newCustomerData.mobileNumber)) {
      errors.mobileNumber = "Mobile number must be 10 or 12 digits";
    } else {
      const excludeId = isEdit && editingCustomer ? editingCustomer.id : undefined;
      const exists = await checkMobileExists(newCustomerData.mobileNumber, excludeId);
      if (exists) {
        errors.mobileNumber = "Mobile number already exists in the system";
      }
    }

    if (newCustomerData.assignmentType === "BDM" && !newCustomerData.selectedBdmId) {
      errors.selectedBdmId = "Please select a BDM";
    }

    if (newCustomerData.assignmentType === "Coach" && !newCustomerData.selectedCoachId) {
      errors.selectedCoachId = "Please select a coach";
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const resetForm = () => {
    // Re-auto-select based on user role when resetting
    let initialData = {
      fullName: "",
      age: "",
      address: "",
      mobileNumber: "",
      targetedSupport: "",
      assignmentType: "Coach" as "BDM" | "Coach",
      selectedBdmId: "",
      selectedCoachId: ""
    };
    
    // Auto-select for coach role
    if (userRole === 'coach' && coachOptions.length > 0) {
      const currentCoach = coachOptions.find(coach => coach.login_id === currentLoginId);
      if (currentCoach) {
        initialData.selectedCoachId = currentCoach.id.toString();
      }
    }
    
    // Auto-select for BDM role
    if (userRole === 'bdm' && bdmOptions.length > 0) {
      const currentBdm = bdmOptions.find(bdm => bdm.login_id === currentLoginId);
      if (currentBdm) {
        initialData.selectedBdmId = currentBdm.id.toString();
      }
    }
    
    setNewCustomerData(initialData);
    setFormErrors({});
    setEditingCustomer(null);
  };

  const handleAddCustomer = async () => {
    if (!await validateForm()) return;

    try {
      const customerCode = await generateCustomerCode();
      const selectedOption = getSelectedOption();
      
      if (!selectedOption) {
        toast({
          title: "Error",
          description: "Please select a valid BDM or Coach",
          variant: "destructive"
        });
        return;
      }

      const customerData = {
        customer_name: newCustomerData.fullName,
        customer_age: parseInt(newCustomerData.age),
        customer_address: newCustomerData.address,
        customer_mobile_number: newCustomerData.mobileNumber,
        customer_targetted_wellness_support: newCustomerData.targetedSupport,
        customer_code: customerCode,
        status: 1,
        ...(newCustomerData.assignmentType === "BDM" ? {
          bdm_id: selectedOption.login_id,
          reff_bdm_id: selectedOption.id,
          coach_id: 0,
          reff_coach_id: 0,
          bdm_code: selectedOption.code,
          coach_code: null
        } : {
          bdm_id: (selectedOption as CoachOption).reff_bdm_id,
          reff_bdm_id: (selectedOption as CoachOption).reff_bdm_id,
          coach_id: selectedOption.login_id,
          reff_coach_id: selectedOption.id,
          bdm_code: (selectedOption as CoachOption).bdm_code,
          coach_code: selectedOption.code
        })
      };

      const { error } = await supabase
        .from('tbl_customer')
        .insert([customerData]);

      if (error) throw error;

      toast({
        title: "Customer Added",
        description: "Customer has been successfully added to the system.",
      });

      setIsAddCustomerDialogOpen(false);
      resetForm();
      fetchCustomers();
      if (onDataUpdate) onDataUpdate();
    } catch (error) {
      console.error('Error adding customer:', error);
      toast({
        title: "Error",
        description: "Failed to add customer. Please try again.",
        variant: "destructive"
      });
    }
  };

  const handleUpdateCustomer = async () => {
    if (!await validateForm(true) || !editingCustomer) return;

    try {
      const selectedOption = getSelectedOption();
      
      if (!selectedOption) {
        toast({
          title: "Error",
          description: "Please select a valid BDM or Coach",
          variant: "destructive"
        });
        return;
      }

      const updateData = {
        customer_name: newCustomerData.fullName,
        customer_age: parseInt(newCustomerData.age),
        customer_address: newCustomerData.address,
        customer_mobile_number: newCustomerData.mobileNumber,
        customer_targetted_wellness_support: newCustomerData.targetedSupport,
        ...(newCustomerData.assignmentType === "BDM" ? {
          bdm_id: selectedOption.login_id,
          reff_bdm_id: selectedOption.id,
          coach_id: 0,
          reff_coach_id: 0,
          bdm_code: selectedOption.code,
          coach_code: null
        } : {
          bdm_id: (selectedOption as CoachOption).reff_bdm_id,
          reff_bdm_id: (selectedOption as CoachOption).reff_bdm_id,
          coach_id: selectedOption.login_id,
          reff_coach_id: selectedOption.id,
          bdm_code: (selectedOption as CoachOption).bdm_code,
          coach_code: selectedOption.code
        })
      };

      const { error } = await supabase
        .from('tbl_customer')
        .update(updateData)
        .eq('id', editingCustomer.id);

      if (error) throw error;

      toast({
        title: "Customer Updated",
        description: "Customer information has been successfully updated.",
      });

      setIsEditCustomerDialogOpen(false);
      resetForm();
      fetchCustomers();
      if (onDataUpdate) onDataUpdate();
    } catch (error) {
      console.error('Error updating customer:', error);
      toast({
        title: "Error",
        description: "Failed to update customer. Please try again.",
        variant: "destructive"
      });
    }
  };

  const getSelectedOption = () => {
    if (newCustomerData.assignmentType === "BDM") {
      return bdmOptions.find(bdm => bdm.id.toString() === newCustomerData.selectedBdmId);
    } else {
      return coachOptions.find(coach => coach.id.toString() === newCustomerData.selectedCoachId);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <h2 className="text-2xl font-bold">Customer Management</h2>
        </div>
        <Card>
          <CardHeader>
            <CardTitle>Loading...</CardTitle>
            <CardDescription>Fetching customer data...</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="animate-pulse space-y-4">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="h-4 bg-gray-200 rounded w-3/4"></div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <>
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold">Customer Management</h2>
        <Button 
          onClick={() => setIsAddCustomerDialogOpen(true)}
          className="bg-green-600 hover:bg-green-700"
        >
          <Plus className="w-4 h-4 mr-2" />
          Add New Customer
        </Button>
      </div>
      
      {/* Search Field */}
      <div className="mb-4">
        <Input
          placeholder="Search customers by name, code, coach, or mobile..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="max-w-md"
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Customer List</CardTitle>
          <CardDescription>
            Manage customer information and assignments
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {customers.length === 0 ? (
              <div className="text-center py-8">
                <UserPlus className="mx-auto h-12 w-12 text-gray-400" />
                <h3 className="mt-2 text-sm font-semibold text-gray-900">No customers found</h3>
                <p className="mt-1 text-sm text-gray-500">Get started by adding a new customer.</p>
              </div>
            ) : (
              customers
                .filter(customer => 
                  customer.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                  customer.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
                  customer.coach_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                  customer.mobile?.toLowerCase().includes(searchTerm.toLowerCase())
                )
                .map((customer, index) => (
                  <div key={customer.id} className="border rounded-lg p-4 hover:shadow-md transition-shadow">
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <div className="flex items-center space-x-4 mb-2">
                          <div>
                            <h3 className="font-semibold text-lg">{customer.name}</h3>
                            <p className="text-sm text-gray-600">ID: {customer.code}</p>
                          </div>
                          <div className="text-right">
                            <p className="text-sm text-gray-600">Coach: {customer.coach_name}</p>
                            <p className="text-sm text-gray-600">Joined: {customer.joinDate}</p>
                          </div>
                        </div>
                        {customer.mobile && (
                          <p className="text-sm text-gray-600 mb-2">Mobile: {customer.mobile}</p>
                        )}
                        {customer.address && (
                          <p className="text-sm text-gray-600 mb-2">Address: {customer.address}</p>
                        )}
                        {customer.targetedSupport && (
                          <p className="text-sm text-gray-600">Support: {customer.targetedSupport}</p>
                        )}
                      </div>
                      <div className="flex space-x-2 ml-4">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleEditCustomer(customer)}
                        >
                          <Edit className="w-4 h-4 mr-1" />
                          Edit
                        </Button>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button variant="destructive" size="sm">
                              <Trash2 className="w-4 h-4 mr-1" />
                              Delete
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Delete Customer</AlertDialogTitle>
                              <AlertDialogDescription>
                                Are you sure you want to delete {customer.name}? This action cannot be undone.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction onClick={() => handleDeleteCustomer(customer.id)}>
                                Delete
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </div>
                  </div>
                ))
            )}
          </div>
        </CardContent>
      </Card>

      {/* Add Customer Dialog */}
      <Dialog open={isAddCustomerDialogOpen} onOpenChange={setIsAddCustomerDialogOpen}>
        <DialogContent className="sm:max-w-[600px] max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Add New Customer</DialogTitle>
            <DialogDescription>
              Enter the details for the new customer and assign them to a BDM or Coach.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="fullName">Full Name *</Label>
                <Input
                  id="fullName"
                  value={newCustomerData.fullName}
                  onChange={(e) => handleInputChange('fullName', e.target.value)}
                  placeholder="Enter full name"
                  className={formErrors.fullName ? "border-red-500" : ""}
                />
                {formErrors.fullName && <span className="text-red-500 text-sm">{formErrors.fullName}</span>}
              </div>
              <div className="grid gap-2">
                <Label htmlFor="age">Age *</Label>
                <Input
                  id="age"
                  type="number"
                  value={newCustomerData.age}
                  onChange={(e) => handleInputChange('age', e.target.value)}
                  placeholder="Enter age"
                  className={formErrors.age ? "border-red-500" : ""}
                />
                {formErrors.age && <span className="text-red-500 text-sm">{formErrors.age}</span>}
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="address">Address *</Label>
              <Textarea
                id="address"
                value={newCustomerData.address}
                onChange={(e) => handleInputChange('address', e.target.value)}
                placeholder="Enter address"
                className={formErrors.address ? "border-red-500" : ""}
              />
              {formErrors.address && <span className="text-red-500 text-sm">{formErrors.address}</span>}
            </div>
            <div className="grid gap-2">
              <Label htmlFor="mobileNumber">Mobile Number *</Label>
              <Input
                id="mobileNumber"
                value={newCustomerData.mobileNumber}
                onChange={(e) => handleMobileNumberChange(e.target.value)}
                placeholder="Enter mobile number"
                className={formErrors.mobileNumber ? "border-red-500" : ""}
              />
              {formErrors.mobileNumber && <span className="text-red-500 text-sm">{formErrors.mobileNumber}</span>}
              {mobileCheckLoading && <span className="text-blue-500 text-sm">Checking mobile number...</span>}
            </div>
            <div className="grid gap-2">
              <Label htmlFor="targetedSupport">Targeted Wellness Support</Label>
              <Textarea
                id="targetedSupport"
                value={newCustomerData.targetedSupport}
                onChange={(e) => handleInputChange('targetedSupport', e.target.value)}
                placeholder="Describe targeted wellness support"
              />
            </div>
            {/* Only show Assignment Type for admin and BDM roles */}
            {(userRole === 'admin' || userRole === 'bdm') && (
              <div className="grid gap-2">
                <Label>Assignment Type *</Label>
                <RadioGroup
                  value={newCustomerData.assignmentType}
                  onValueChange={(value: "BDM" | "Coach") => handleInputChange('assignmentType', value)}
                  className="flex flex-row space-x-6"
                >
                  {userRole === 'bdm' && (
                    <>
                      <div className="flex items-center space-x-2">
                        <RadioGroupItem value="BDM" id="bdm" />
                        <Label htmlFor="bdm">Direct to Me (BDM)</Label>
                      </div>
                      {coachOptions.length > 0 && (
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="Coach" id="coach" />
                          <Label htmlFor="coach">Assign to My Coach</Label>
                        </div>
                      )}
                    </>
                  )}
                  {userRole === 'admin' && (
                    <>
                      <div className="flex items-center space-x-2">
                        <RadioGroupItem value="BDM" id="bdm" />
                        <Label htmlFor="bdm">Assign to BDM</Label>
                      </div>
                      <div className="flex items-center space-x-2">
                        <RadioGroupItem value="Coach" id="coach" />
                        <Label htmlFor="coach">Assign to Coach</Label>
                      </div>
                    </>
                  )}
                </RadioGroup>
              </div>
            )}
            {/* Show BDM selection for admin and BDM roles when BDM assignment type is selected */}
            {((userRole === 'admin') || (userRole === 'bdm')) && newCustomerData.assignmentType === "BDM" && (
              <div className="grid gap-2">
                <Label htmlFor="selectedBdmId">Select BDM *</Label>
                <Select 
                  value={newCustomerData.selectedBdmId} 
                  onValueChange={(value) => handleInputChange('selectedBdmId', value)}
                  disabled={userRole === 'bdm'}
                >
                  <SelectTrigger className={`${formErrors.selectedBdmId ? "border-red-500" : ""} ${userRole === 'bdm' ? "bg-muted" : ""}`}>
                    <SelectValue placeholder="Choose a BDM" />
                  </SelectTrigger>
                  <SelectContent>
                    {bdmOptions.map((bdm) => (
                      <SelectItem key={bdm.id} value={bdm.id.toString()}>
                        {bdm.name} ({bdm.code})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {formErrors.selectedBdmId && <span className="text-red-500 text-sm">{formErrors.selectedBdmId}</span>}
              </div>
            )}
            {/* Show Coach selection for admin and BDM roles */}
            {(userRole === 'admin' || userRole === 'bdm') && newCustomerData.assignmentType === "Coach" && (
              <div className="grid gap-2">
                <Label htmlFor="selectedCoachId">Select Coach *</Label>
                <Select value={newCustomerData.selectedCoachId} onValueChange={(value) => handleInputChange('selectedCoachId', value)}>
                  <SelectTrigger className={formErrors.selectedCoachId ? "border-red-500" : ""}>
                    <SelectValue placeholder="Choose a coach" />
                  </SelectTrigger>
                  <SelectContent>
                    {coachOptions.map((coach) => (
                      <SelectItem key={coach.id} value={coach.id.toString()}>
                        {coach.name} ({coach.code}) - BDM: {coach.bdm_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {formErrors.selectedCoachId && <span className="text-red-500 text-sm">{formErrors.selectedCoachId}</span>}
              </div>
            )}
          </div>
          <DialogFooter>
            <Button type="submit" onClick={handleAddCustomer}>Add Customer</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Customer Dialog */}
      <Dialog open={isEditCustomerDialogOpen} onOpenChange={setIsEditCustomerDialogOpen}>
        <DialogContent className="sm:max-w-[600px] max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Customer</DialogTitle>
            <DialogDescription>
              Update the customer details below.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="edit-fullName">Full Name *</Label>
                <Input
                  id="edit-fullName"
                  value={newCustomerData.fullName}
                  onChange={(e) => handleInputChange('fullName', e.target.value)}
                  placeholder="Enter full name"
                  className={formErrors.fullName ? "border-red-500" : ""}
                />
                {formErrors.fullName && <span className="text-red-500 text-sm">{formErrors.fullName}</span>}
              </div>
              <div className="grid gap-2">
                <Label htmlFor="edit-age">Age *</Label>
                <Input
                  id="edit-age"
                  type="number"
                  value={newCustomerData.age}
                  onChange={(e) => handleInputChange('age', e.target.value)}
                  placeholder="Enter age"
                  className={formErrors.age ? "border-red-500" : ""}
                />
                {formErrors.age && <span className="text-red-500 text-sm">{formErrors.age}</span>}
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="edit-address">Address *</Label>
              <Textarea
                id="edit-address"
                value={newCustomerData.address}
                onChange={(e) => handleInputChange('address', e.target.value)}
                placeholder="Enter address"
                className={formErrors.address ? "border-red-500" : ""}
              />
              {formErrors.address && <span className="text-red-500 text-sm">{formErrors.address}</span>}
            </div>
            <div className="grid gap-2">
              <Label htmlFor="edit-mobileNumber">Mobile Number *</Label>
              <Input
                id="edit-mobileNumber"
                value={newCustomerData.mobileNumber}
                onChange={(e) => handleMobileNumberChange(e.target.value, true)}
                placeholder="Enter mobile number"
                className={formErrors.mobileNumber ? "border-red-500" : ""}
              />
              {formErrors.mobileNumber && <span className="text-red-500 text-sm">{formErrors.mobileNumber}</span>}
              {mobileCheckLoading && <span className="text-blue-500 text-sm">Checking mobile number...</span>}
            </div>
            <div className="grid gap-2">
              <Label htmlFor="edit-targetedSupport">Targeted Wellness Support</Label>
              <Textarea
                id="edit-targetedSupport"
                value={newCustomerData.targetedSupport}
                onChange={(e) => handleInputChange('targetedSupport', e.target.value)}
                placeholder="Describe targeted wellness support"
              />
            </div>
            <div className="grid gap-2">
              <Label>Assignment Type *</Label>
              <RadioGroup
                value={newCustomerData.assignmentType}
                onValueChange={(value: "BDM" | "Coach") => handleInputChange('assignmentType', value)}
                className="flex flex-row space-x-6"
              >
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="BDM" id="edit-bdm" />
                  <Label htmlFor="edit-bdm">Assign to BDM</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="Coach" id="edit-coach" />
                  <Label htmlFor="edit-coach">Assign to Coach</Label>
                </div>
              </RadioGroup>
            </div>
            {newCustomerData.assignmentType === "BDM" && (
              <div className="grid gap-2">
                <Label htmlFor="edit-selectedBdmId">Select BDM *</Label>
                <Select value={newCustomerData.selectedBdmId} onValueChange={(value) => handleInputChange('selectedBdmId', value)}>
                  <SelectTrigger className={formErrors.selectedBdmId ? "border-red-500" : ""}>
                    <SelectValue placeholder="Choose a BDM" />
                  </SelectTrigger>
                  <SelectContent>
                    {bdmOptions.map((bdm) => (
                      <SelectItem key={bdm.id} value={bdm.id.toString()}>
                        {bdm.name} ({bdm.code})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {formErrors.selectedBdmId && <span className="text-red-500 text-sm">{formErrors.selectedBdmId}</span>}
              </div>
            )}
            {newCustomerData.assignmentType === "Coach" && (
              <div className="grid gap-2">
                <Label htmlFor="edit-selectedCoachId">Select Coach *</Label>
                <Select value={newCustomerData.selectedCoachId} onValueChange={(value) => handleInputChange('selectedCoachId', value)}>
                  <SelectTrigger className={formErrors.selectedCoachId ? "border-red-500" : ""}>
                    <SelectValue placeholder="Choose a coach" />
                  </SelectTrigger>
                  <SelectContent>
                    {coachOptions.map((coach) => (
                      <SelectItem key={coach.id} value={coach.id.toString()}>
                        {coach.name} ({coach.code}) - BDM: {coach.bdm_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {formErrors.selectedCoachId && <span className="text-red-500 text-sm">{formErrors.selectedCoachId}</span>}
              </div>
            )}
          </div>
          <DialogFooter>
            <Button type="submit" onClick={handleUpdateCustomer}>Update Customer</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};