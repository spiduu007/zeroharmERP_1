import { useState, useEffect } from "react";
import { CodeWithCopy } from "@/components/ui/copy-button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Target, Plus, Edit, Trash2, ChevronLeft, ChevronRight, Download, Check, ChevronsUpDown } from "lucide-react";
import * as XLSX from 'xlsx';
import { CoachProfile } from "./CoachProfile";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import bcrypt from 'bcryptjs';
import { AdminPasswordField } from './AdminPasswordField';

interface CoachData {
  name: string;
  id: string;
  bdm: string;
  customers: number;
  earnings: string;
  growthRate: string;
  rank: string;
  email: string;
  phone: string;
  joinDate: string;
  totalReferrals: number;
  activeCustomers: number;
  login_id: number;
  reff_bdm_id: number;
  coach_db_id: number;
  current_label: string;
}

interface CoachManagementProps {
  coachData: CoachData[];
  bdmData: Array<{ name: string; id: string; bdm_db_id: number }>;
  userRole?: "admin" | "bdm" | "coach" | "superAdmin";
  currentUserCode?: string;
  currentLoginId?: number;
}

interface CoachFormData {
  fullName: string;
  email: string;
  type: string;
  dob: string;
  gender: string;
  maritalStatus: string;
  spouseName: string;
  motherName: string;
  address: string;
  pincode: string;
  mobileNumber: string;
  mobileNumber2: string;
  nominee: string;
  nomineeAge: string;
  pan: string;
  bankAccount: string;
  bankName: string;
  branch: string;
  ifsc: string;
  code: string;
  selectedBdmId: string;
  selectedBdmCode: string;
  currentLabel: string;
  agreeToConditions?: boolean;
}

interface FormErrors {
  [key: string]: string;
}

interface BdmDetails {
  id: number;
  bdm_name: string;
  bdm_code: string;
  login_id: number;
}

// Dynamic branches will be fetched from database

const labels = [
  "COACH",
  "Elite Coach",
  "Star Coach",
  "Super Star Coach"
];

const ITEMS_PER_PAGE = 10;

const initialFormData: CoachFormData = {
  fullName: "",
  email: "",
  type: "COACH",
  dob: "",
  gender: "",
  maritalStatus: "",
  spouseName: "",
  motherName: "",
  address: "",
  pincode: "",
  mobileNumber: "",
  mobileNumber2: "",
  nominee: "",
  nomineeAge: "",
  pan: "",
  bankAccount: "",
  bankName: "",
  branch: "",
  ifsc: "",
  code: "",
  selectedBdmId: "",
  selectedBdmCode: "",
  currentLabel: "COACH",
  agreeToConditions: false
};

export const CoachManagement = ({ coachData: initialCoachData, bdmData, userRole = "admin", currentUserCode = "", currentLoginId }: CoachManagementProps) => {
  const [selectedCoachProfile, setSelectedCoachProfile] = useState<CoachData | null>(null);
  const [isAddCoachDialogOpen, setIsAddCoachDialogOpen] = useState(false);
  const [isEditCoachDialogOpen, setIsEditCoachDialogOpen] = useState(false);
  const [editingCoach, setEditingCoach] = useState<CoachData | null>(null);
  const [coachData, setCoachData] = useState<CoachData[]>(initialCoachData);
  const [bdmList, setBdmList] = useState<BdmDetails[]>([]);
  const [newCoachData, setNewCoachData] = useState<CoachFormData>(initialFormData);
  const [formErrors, setFormErrors] = useState<FormErrors>({});
  const [isCodeChecking, setIsCodeChecking] = useState(false);
  const [branches, setBranches] = useState<{ id: number; branch_name: string }[]>([]);
  const [adminPassword, setAdminPassword] = useState('');
  const [deleteConfirmation, setDeleteConfirmation] = useState<{
    coach: CoachData;
    customerCount: number;
  } | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [searchTerm, setSearchTerm] = useState("");
  const [openBdmSelect, setOpenBdmSelect] = useState(false);
  const { toast } = useToast();

  // Set up real-time subscription for Coach data
  useEffect(() => {
    console.log('Setting up real-time subscription for coach data...');
    
    const channel = supabase
      .channel('coach-realtime-updates')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'tbl_coach_details'
        },
        (payload) => {
          console.log('Coach data changed:', payload);
          // Add a small delay to ensure database transaction is complete
          setTimeout(() => {
            fetchCoachData();
          }, 500);
        }
      )
      .subscribe((status) => {
        console.log('Realtime subscription status:', status);
      });

    return () => {
      console.log('Cleaning up real-time subscription...');
      supabase.removeChannel(channel);
    };
  }, [userRole, currentUserCode]);

  // Fetch branches from database
  const fetchBranches = async () => {
    try {
      const { data, error } = await supabase
        .from('tbl_branchs' as any)
        .select('id, branch_name')
        .neq('status', 0)
        .order('branch_name', { ascending: true });

      if (error) {
        console.error('Error fetching branches:', error);
        return;
      }

      setBranches((data as unknown as { id: number; branch_name: string }[]) || []);
    } catch (error) {
      console.error('Error in fetchBranches:', error);
    }
  };

  useEffect(() => {
    fetchBdmList();
    fetchCoachData(); // Initial fetch
    fetchBranches();
  }, []);

  // Auto-generate coach code when BDM is selected and dialog is open
  useEffect(() => {
    const autoGenerateCode = async () => {
      if (isAddCoachDialogOpen && newCoachData.selectedBdmCode && !newCoachData.code) {
        setIsCodeChecking(true);
        const coachCode = await generateCoachCode(newCoachData.selectedBdmCode);
        setNewCoachData(prev => ({
          ...prev,
          code: coachCode
        }));
        setIsCodeChecking(false);
      }
    };

    autoGenerateCode();
  }, [isAddCoachDialogOpen, newCoachData.selectedBdmCode]);

  // Reset form when dialogs close
  useEffect(() => {
    if (!isAddCoachDialogOpen && !isEditCoachDialogOpen) {
      console.log('Dialogs closed, resetting form...');
      resetForm();
      setEditingCoach(null);
    }
  }, [isAddCoachDialogOpen, isEditCoachDialogOpen]);

  const fetchCoachData = async () => {
    try {
      console.log('Fetching Coach data...');
      let query = supabase
        .from('tbl_coach_details')
        .select(`
          *,
          tbl_bdm_details!inner(bdm_name)
        `)
        .eq('status', 1);

      // Apply role-based filtering
      if (userRole === 'bdm' && currentUserCode) {
        query = query.eq('bdm_reff_code', currentUserCode);
      }

      const { data: coaches, error } = await query.order('created_at', { ascending: false });

      if (error) {
        console.error('Error fetching Coach data:', error);
        return;
      }

      if (!coaches) return;

      // Fetch customer counts and earnings for each coach
      const coachList = await Promise.all(coaches.map(async (coach: any) => {
        // Get customer count for this coach
        const { data: customerData, error: customerError } = await supabase
          .from('tbl_customer')
          .select('id', { count: 'exact' })
          .eq('coach_id', coach.login_id)
          .eq('status', 1);

        // Get current term dates
        const getCurrentTermDates = () => {
          const now = new Date();
          const currentMonth = now.getMonth() + 1; // getMonth() returns 0-11
          
          let termStart, termEnd;
          if (currentMonth >= 1 && currentMonth <= 3) {
            // Term 1: Jan-Mar
            termStart = new Date(now.getFullYear(), 0, 1);
            termEnd = new Date(now.getFullYear(), 2, 31, 23, 59, 59);
          } else if (currentMonth >= 4 && currentMonth <= 6) {
            // Term 2: Apr-Jun
            termStart = new Date(now.getFullYear(), 3, 1);
            termEnd = new Date(now.getFullYear(), 5, 30, 23, 59, 59);
          } else if (currentMonth >= 7 && currentMonth <= 9) {
            // Term 3: Jul-Sep
            termStart = new Date(now.getFullYear(), 6, 1);
            termEnd = new Date(now.getFullYear(), 8, 30, 23, 59, 59);
          } else {
            // Term 4: Oct-Dec
            termStart = new Date(now.getFullYear(), 9, 1);
            termEnd = new Date(now.getFullYear(), 11, 31, 23, 59, 59);
          }
          
          return { termStart, termEnd };
        };

        // Get earnings for this coach (current and previous term)
        const customerIds = customerData?.map(c => c.id) || [];
        let salesData = null;
        let prevSalesData = null;
        
        if (customerIds.length > 0) {
          const { termStart, termEnd } = getCurrentTermDates();
          
          // Current term sales
          const { data, error: salesError } = await supabase
            .from('tbl_sales')
            .select('amount')
            .in('customer_id', customerIds)
            .gte('created_at', termStart.toISOString())
            .lte('created_at', termEnd.toISOString())
            .neq('status', 0);
          salesData = data;

          // Previous term sales
          const getPreviousTermDates = () => {
            const now = new Date();
            const currentMonth = now.getMonth() + 1;
            
            let prevTermStart, prevTermEnd;
            if (currentMonth >= 1 && currentMonth <= 3) {
              // Previous term: Oct-Dec of last year
              prevTermStart = new Date(now.getFullYear() - 1, 9, 1);
              prevTermEnd = new Date(now.getFullYear() - 1, 11, 31, 23, 59, 59);
            } else if (currentMonth >= 4 && currentMonth <= 6) {
              // Previous term: Jan-Mar
              prevTermStart = new Date(now.getFullYear(), 0, 1);
              prevTermEnd = new Date(now.getFullYear(), 2, 31, 23, 59, 59);
            } else if (currentMonth >= 7 && currentMonth <= 9) {
              // Previous term: Apr-Jun
              prevTermStart = new Date(now.getFullYear(), 3, 1);
              prevTermEnd = new Date(now.getFullYear(), 5, 30, 23, 59, 59);
            } else {
              // Previous term: Jul-Sep
              prevTermStart = new Date(now.getFullYear(), 6, 1);
              prevTermEnd = new Date(now.getFullYear(), 8, 30, 23, 59, 59);
            }
            
            return { prevTermStart, prevTermEnd };
          };

          const { prevTermStart, prevTermEnd } = getPreviousTermDates();
          const { data: prevData } = await supabase
            .from('tbl_sales')
            .select('amount')
            .in('customer_id', customerIds)
            .gte('created_at', prevTermStart.toISOString())
            .lte('created_at', prevTermEnd.toISOString())
            .neq('status', 0);
          prevSalesData = prevData;
        }

        const customerCount = customerData?.length || 0;
        const totalEarnings = salesData?.reduce((sum, sale) => sum + (parseFloat(sale.amount) || 0), 0) || 0;
        const prevTotalEarnings = prevSalesData?.reduce((sum, sale) => sum + (parseFloat(sale.amount) || 0), 0) || 0;
        
        // Calculate growth rate
        const growthRate = prevTotalEarnings > 0 
          ? ((totalEarnings - prevTotalEarnings) / prevTotalEarnings) * 100 
          : totalEarnings > 0 ? 100 : 0;

        return {
          name: coach.coach_name || 'Unknown',
          id: coach.coach_code || 'N/A',
          bdm: coach.tbl_bdm_details?.bdm_name || 'Unknown BDM',
          customers: customerCount,
          earnings: `₹${totalEarnings.toLocaleString()}`,
          growthRate: `${growthRate >= 0 ? '+' : ''}${growthRate.toFixed(1)}%`,
          rank: coach.coach_current_label || 'COACH',
          email: coach.coach_email_id || '',
          phone: coach.coach_mobile_number || '',
          joinDate: new Date(coach.created_at).toLocaleDateString(),
          totalReferrals: customerCount,
          activeCustomers: customerCount,
          login_id: coach.login_id || 0,
          reff_bdm_id: coach.reff_bdm_id || 0,
          coach_db_id: coach.id,
          current_label: coach.coach_current_label || 'COACH'
        };
      }));

      console.log('Fetched coaches with customer data:', coachList);
      setCoachData(coachList);
    } catch (error) {
      console.error('Error in fetchCoachData:', error);
    }
  };

  const fetchBdmList = async () => {
    try {
      console.log('Fetching BDM list for CoachManagement...');
      console.log('User Role:', userRole, 'Current Login ID:', currentLoginId);

      // Build filter conditions
      const filters: any = { status: 1 };
      
      let query = supabase
        .from('tbl_bdm_details')
        .select('id, bdm_name, bdm_code, login_id')
        .match(filters);

      // If BDM user, include current BDM + BDMs they referred
      if (userRole === 'bdm' && currentLoginId) {
        query = query.or(`login_id.eq.${currentLoginId},bdm_reff_id.eq.${currentLoginId}`);
      }

      const { data, error } = await query.order('bdm_name', { ascending: true });

      if (error) {
        console.error('Error fetching BDM list:', error);
        return;
      }

      console.log('Fetched BDM list:', data);
      setBdmList(data || []);
      
      // Auto-select current BDM if they are logged in as BDM role
      if (userRole === 'bdm' && currentLoginId && data) {
        const currentBdm = data.find(bdm => bdm.login_id === currentLoginId);
        if (currentBdm && !newCoachData.selectedBdmId) {
          console.log('Auto-selecting current BDM:', currentBdm);
          setNewCoachData(prev => ({
            ...prev,
            selectedBdmId: currentBdm.id.toString(),
            selectedBdmCode: currentBdm.bdm_code
          }));
        }
      }
    } catch (error) {
      console.error('Error fetching BDM list:', error);
    }
  };

  const generateCoachCode = async (bdmCode: string, excludeCoachId?: number) => {
    if (!bdmCode) return "";
    
    try {
      // Call the database function to generate coach code
      const { data, error } = await supabase.rpc('generate_coach_code', {
        bdm_code_param: bdmCode
      });

      if (error) {
        console.error('Error generating coach code:', error);
        toast({
          title: "Error",
          description: "Failed to generate coach code",
          variant: "destructive"
        });
        return "";
      }

      return data || "";
    } catch (error) {
      console.error('Error generating coach code:', error);
      toast({
        title: "Error",
        description: "Failed to generate coach code",
        variant: "destructive"
      });
      return "";
    }
  };

  const validateEmail = (email: string) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  };

  const validateMobileNumber = (number: string) => {
    const cleanNumber = number.replace(/\D/g, '');
    return cleanNumber.length === 10 || cleanNumber.length === 12;
  };

  const checkEmailExists = async (email: string, excludeCoachId?: number) => {
    let query = supabase
      .from('tbl_coach_details')
      .select('id')
      .eq('coach_email_id', email)
      .neq('status', 0);
    
    if (excludeCoachId) {
      query = query.neq('id', excludeCoachId);
    }
    
    const { data, error } = await query;
    
    if (error) {
      console.error('Error checking email:', error);
      return false;
    }
    
    return data && data.length > 0;
  };

  const checkPhoneExists = async (phone: string, excludeCoachId?: number) => {
    let query = supabase
      .from('tbl_coach_details')
      .select('id')
      .eq('coach_mobile_number', phone)
      .neq('status', 0);
    
    if (excludeCoachId) {
      query = query.neq('id', excludeCoachId);
    }
    
    const { data, error } = await query;
    
    if (error) {
      console.error('Error checking phone:', error);
      return false;
    }
    
    return data && data.length > 0;
  };

  const validateForm = async (isEdit = false) => {
    const errors: FormErrors = {};
    const excludeId = isEdit && editingCoach ? editingCoach.coach_db_id : undefined;

    if (!newCoachData.fullName.trim()) {
      errors.fullName = "Full name is required";
    }

    if (!newCoachData.email.trim()) {
      errors.email = "Email is required";
    } else if (!validateEmail(newCoachData.email)) {
      errors.email = "Please enter a valid email address";
    } else {
      const emailExists = await checkEmailExists(newCoachData.email, excludeId);
      if (emailExists) {
        errors.email = "Email already exists in the system";
      }
    }

    if (!newCoachData.dob) {
      errors.dob = "Date of birth is required";
    }

    if (!newCoachData.gender) {
      errors.gender = "Gender is required";
    }

    if (!newCoachData.maritalStatus) {
      errors.maritalStatus = "Marital status is required";
    }

    if (!newCoachData.mobileNumber.trim()) {
      errors.mobileNumber = "Mobile number is required";
    } else if (!validateMobileNumber(newCoachData.mobileNumber)) {
      errors.mobileNumber = "Mobile number must be 10 or 12 digits";
    } else {
      const phoneExists = await checkPhoneExists(newCoachData.mobileNumber, excludeId);
      if (phoneExists) {
        errors.mobileNumber = "Mobile number already exists in the system";
      }
    }

    if (newCoachData.mobileNumber2 && !validateMobileNumber(newCoachData.mobileNumber2)) {
      errors.mobileNumber2 = "Mobile number 2 must be 10 or 12 digits";
    }

    if (!newCoachData.branch.trim()) {
      errors.branch = "Branch is required";
    }

    if (!newCoachData.selectedBdmId) {
      errors.selectedBdmId = "BDM selection is required";
    }

    if (!newCoachData.code) {
      errors.code = "Coach code generation failed. Please try different BDM selection.";
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleInputChange = (field: keyof CoachFormData, value: string | boolean) => {
    const updatedData = { ...newCoachData, [field]: value };
    setNewCoachData(updatedData);
    
    if (formErrors[field]) {
      setFormErrors({ ...formErrors, [field]: "" });
    }
  };

  const handleBdmSelection = async (bdmId: string) => {
    const selectedBdm = bdmList.find(bdm => bdm.id.toString() === bdmId);
    if (selectedBdm) {
      setIsCodeChecking(true);
      const excludeId = isEditCoachDialogOpen && editingCoach ? editingCoach.coach_db_id : undefined;
      const coachCode = await generateCoachCode(selectedBdm.bdm_code, excludeId);
      setNewCoachData({
        ...newCoachData,
        selectedBdmId: bdmId,
        selectedBdmCode: selectedBdm.bdm_code,
        code: coachCode
      });
      setIsCodeChecking(false);
    }
  };

  const generateRandomPassword = (fullName: string) => {
    // Generate password: 4 letters from name + 99
    const nameLetters = fullName.replace(/[^A-Za-z]/g, '').slice(0, 4).toUpperCase().padEnd(4, 'X');
    return nameLetters + '99';
  };

  const [isAddingCoach, setIsAddingCoach] = useState(false);

  const handleAddCoach = async () => {
    const isValid = await validateForm();
    if (!isValid) {
      toast({
        title: "Validation Error",
        description: "Please fix all errors before submitting",
        variant: "destructive"
      });
      return;
    }

    setIsAddingCoach(true);
    try {
      console.log('Adding new coach...');
      const randomPassword = generateRandomPassword(newCoachData.fullName);
      const hashedPassword = await bcrypt.hash(randomPassword, 10);
      
      const { data: loginData, error: loginError } = await supabase
        .from('tbl_login')
        .insert({
          username: newCoachData.email,
          password: hashedPassword,
          user_role: newCoachData.type,
          status: 1
        })
        .select()
        .single();

      if (loginError) {
        throw new Error(`Failed to create login: ${loginError.message}`);
      }

      const coachDetailsData = {
        login_id: loginData.id,
        coach_name: newCoachData.fullName,
        coach_type: newCoachData.type,
        coach_dob: newCoachData.dob,
        coach_gender: newCoachData.gender,
        coach_marital_status: newCoachData.maritalStatus,
        coach_spouse_name: newCoachData.spouseName || null,
        coach_mother_name: newCoachData.motherName || null,
        coach_address: newCoachData.address || null,
        pincode: newCoachData.pincode || null,
        coach_mobile_number: newCoachData.mobileNumber,
        coach_mobile_number_2: newCoachData.mobileNumber2 || null,
        coach_email_id: newCoachData.email,
        coach_nominee: newCoachData.nominee || null,
        nominee_age: newCoachData.nomineeAge ? parseInt(newCoachData.nomineeAge) : null,
        coach_pan: newCoachData.pan || null,
        coach_bank_account: newCoachData.bankAccount || null,
        coach_bank_name: newCoachData.bankName || null,
        coach_branch: newCoachData.branch,
        coach_ifsc_code: newCoachData.ifsc || null,
        coach_code: newCoachData.code,
        bdm_reff_code: newCoachData.selectedBdmCode,
        reff_bdm_id: parseInt(newCoachData.selectedBdmId),
        coach_current_label: newCoachData.currentLabel,
        status: 1
      };

      const { error: coachError } = await supabase
        .from('tbl_coach_details')
        .insert(coachDetailsData);

      if (coachError) {
        throw new Error(`Failed to create Coach details: ${coachError.message}`);
      }

      // Update tbl_login.uniqueCode with the coach_code
      const { error: updateError } = await supabase
        .from('tbl_login')
        .update({ uniqueCode: newCoachData.code })
        .eq('id', loginData.id);
      
      if (updateError) {
        console.error('Error updating uniqueCode:', updateError);
      }

      // Send welcome email
      try {
        const { error: emailError } = await supabase.functions.invoke('send-welcome-email', {
          body: {
            email: newCoachData.email,
            username: newCoachData.email,
            password: randomPassword,
            role: 'Coach',
            code: newCoachData.code,
            phone: newCoachData.mobileNumber,
            name: newCoachData.fullName
          }
        });

        if (emailError) {
          console.error('Error sending welcome email:', emailError);
          toast({
            title: "Coach Added Successfully",
            description: `Coach created with code: ${newCoachData.code} (Email notification failed)`,
          });
        } else {
          toast({
            title: "Coach Added Successfully",
            description: `Coach created with code: ${newCoachData.code}. Welcome email sent!`,
          });
        }
      } catch (emailErr) {
        console.error('Email send error:', emailErr);
        toast({
          title: "Coach Added Successfully",
          description: `Coach created with code: ${newCoachData.code} (Email notification failed)`,
        });
      }

      setIsAddCoachDialogOpen(false);
      resetForm(); // Reset form after successful addition
      setOpenBdmSelect(false); // Reset BDM dropdown state
      // Refresh data immediately
      await fetchCoachData();

    } catch (error) {
      console.error('Error adding Coach:', error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to add Coach. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsAddingCoach(false);
    }
  };

  const handleEditCoach = async () => {
    if (!editingCoach) return;
    
    const isValid = await validateForm(true);
    if (!isValid) {
      toast({
        title: "Validation Error",
        description: "Please fix all errors before submitting",
        variant: "destructive"
      });
      return;
    }

    try {
      console.log('Updating coach...');
      const coachDetailsData = {
        coach_name: newCoachData.fullName,
        coach_type: newCoachData.type,
        coach_dob: newCoachData.dob,
        coach_gender: newCoachData.gender,
        coach_marital_status: newCoachData.maritalStatus,
        coach_spouse_name: newCoachData.spouseName || null,
        coach_mother_name: newCoachData.motherName || null,
        coach_address: newCoachData.address || null,
        pincode: newCoachData.pincode || null,
        coach_mobile_number: newCoachData.mobileNumber,
        coach_mobile_number_2: newCoachData.mobileNumber2 || null,
        coach_email_id: newCoachData.email,
        coach_nominee: newCoachData.nominee || null,
        nominee_age: newCoachData.nomineeAge ? parseInt(newCoachData.nomineeAge) : null,
        coach_pan: newCoachData.pan || null,
        coach_bank_account: newCoachData.bankAccount || null,
        coach_bank_name: newCoachData.bankName || null,
        coach_branch: newCoachData.branch,
        coach_ifsc_code: newCoachData.ifsc || null,
        coach_code: newCoachData.code,
        bdm_reff_code: newCoachData.selectedBdmCode,
        reff_bdm_id: parseInt(newCoachData.selectedBdmId),
        coach_current_label: newCoachData.currentLabel
      };

      const { error: coachError } = await supabase
        .from('tbl_coach_details')
        .update(coachDetailsData)
        .eq('id', editingCoach.coach_db_id);

      if (coachError) {
        throw new Error(`Failed to update Coach details: ${coachError.message}`);
      }

      // Update password if provided
      if (adminPassword && adminPassword.length >= 6) {
        const { data: hashedPassword, error: hashError } = await supabase.rpc(
          'hash_password_string',
          { plain_password: adminPassword }
        );

        if (hashError) {
          throw new Error(`Failed to hash password: ${hashError.message}`);
        }

        const { error: loginError } = await supabase
          .from('tbl_login')
          .update({ password: hashedPassword })
          .eq('id', editingCoach.login_id);

        if (loginError) {
          throw new Error(`Failed to update password: ${loginError.message}`);
        }
      }

      toast({
        title: "Coach Updated Successfully",
        description: `Coach updated with code: ${newCoachData.code}`,
      });

      setIsEditCoachDialogOpen(false);
      setAdminPassword('');
      resetForm(); // Reset form after successful edit
      setOpenBdmSelect(false); // Reset BDM dropdown state
      // Refresh data immediately
      await fetchCoachData();

    } catch (error) {
      console.error('Error updating Coach:', error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to update Coach. Please try again.",
        variant: "destructive"
      });
    }
  };

  const handleDeleteCoach = async (coach: CoachData) => {
    try {
      // Get customer count connected to this coach
      const { data: customers, error: customerError } = await supabase
        .from('tbl_customer')
        .select('id')
        .eq('reff_coach_id', coach.coach_db_id)
        .eq('status', 1);

      if (customerError) {
        console.error('Error fetching customers:', customerError);
        return;
      }

      setDeleteConfirmation({
        coach,
        customerCount: customers ? customers.length : 0
      });

    } catch (error) {
      console.error('Error preparing delete confirmation:', error);
    }
  };

  const confirmDeleteCoach = async () => {
    if (!deleteConfirmation) return;

    try {
      console.log('Deleting coach...');
      const { coach } = deleteConfirmation;

      // Update Coach status to 0
      const { error: coachError } = await supabase
        .from('tbl_coach_details')
        .update({ status: 0 })
        .eq('id', coach.coach_db_id);

      if (coachError) {
        throw new Error(`Failed to delete Coach: ${coachError.message}`);
      }

      // Update all connected customers status to 0
      const { error: customerError } = await supabase
        .from('tbl_customer')
        .update({ status: 0 })
        .eq('reff_coach_id', coach.coach_db_id);

      if (customerError) {
        console.error('Error updating customers status:', customerError);
      }

      toast({
        title: "Coach Deleted Successfully",
        description: `Coach and all connected customers have been removed.`,
      });

      setDeleteConfirmation(null);
      // Real-time subscription will handle the data refresh

    } catch (error) {
      console.error('Error deleting Coach:', error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to delete Coach. Please try again.",
        variant: "destructive"
      });
    }
  };

  const openEditDialog = async (coach: CoachData) => {
    try {
      console.log('Opening edit dialog for coach:', coach.coach_db_id);
      // Fetch full coach details from database
      const { data: coachDetails, error } = await supabase
        .from('tbl_coach_details')
        .select('*')
        .eq('id', coach.coach_db_id)
        .single();

      if (error) {
        console.error('Error fetching coach details:', error);
        return;
      }

      setEditingCoach(coach);
      setNewCoachData({
        fullName: coachDetails.coach_name || '',
        email: coachDetails.coach_email_id || '',
        type: coachDetails.coach_type || 'COACH',
        dob: coachDetails.coach_dob || '',
        gender: coachDetails.coach_gender || '',
        maritalStatus: coachDetails.coach_marital_status || '',
        spouseName: coachDetails.coach_spouse_name || '',
        motherName: coachDetails.coach_mother_name || '',
        address: coachDetails.coach_address || '',
        pincode: (coachDetails as any).pincode || '',
        mobileNumber: coachDetails.coach_mobile_number || '',
        mobileNumber2: coachDetails.coach_mobile_number_2 || '',
        nominee: coachDetails.coach_nominee || '',
        nomineeAge: (coachDetails as any).nominee_age ? (coachDetails as any).nominee_age.toString() : '',
        pan: coachDetails.coach_pan || '',
        bankAccount: coachDetails.coach_bank_account || '',
        bankName: coachDetails.coach_bank_name || '',
        branch: coachDetails.coach_branch || '',
        ifsc: coachDetails.coach_ifsc_code || '',
        code: coachDetails.coach_code || '',
        selectedBdmId: coachDetails.reff_bdm_id?.toString() || '',
        selectedBdmCode: coachDetails.bdm_reff_code || '',
        currentLabel: coachDetails.coach_current_label || 'COACH'
      });
      setAdminPassword('');
      setIsEditCoachDialogOpen(true);
    } catch (error) {
      console.error('Error opening edit dialog:', error);
    }
  };

  const resetForm = () => {
    console.log('Resetting form to initial state...');
    setNewCoachData({ ...initialFormData });
    setFormErrors({});
  };

  const handleViewCoachProfile = (coach: CoachData) => {
    setSelectedCoachProfile(coach);
  };

  const handleBackToList = () => {
    setSelectedCoachProfile(null);
  };

  // Pagination logic - Filter data based on search term
  const filteredCoachData = coachData.filter(coach =>
    coach.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    coach.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
    coach.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
    coach.bdm.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const totalPages = Math.ceil(filteredCoachData.length / ITEMS_PER_PAGE);
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const endIndex = startIndex + ITEMS_PER_PAGE;
  const currentCoaches = filteredCoachData.slice(startIndex, endIndex);

  const goToNextPage = () => {
    if (currentPage < totalPages) {
      setCurrentPage(currentPage + 1);
    }
  };

  const goToPreviousPage = () => {
    if (currentPage > 1) {
      setCurrentPage(currentPage - 1);
    }
  };

  const exportToExcel = async () => {
    if (coachData.length === 0) {
      alert('No coach data found to export');
      return;
    }

    try {
      const worksheetData = coachData.map((coach, index) => ({
        'S.No': index + 1,
        'Coach Name': coach.name,
        'Coach ID': coach.id,
        'BDM': coach.bdm,
        'Email': coach.email,
        'Phone': coach.phone,
        'Join Date': coach.joinDate,
        'Current Label': coach.current_label,
        'Customers': coach.customers,
        'Active Customers': coach.activeCustomers,
        'Total Referrals': coach.totalReferrals,
        'Earnings': coach.earnings,
        'Growth Rate': coach.growthRate,
        'Rank': coach.rank
      }));

      const worksheet = XLSX.utils.json_to_sheet(worksheetData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Coach List');
      
      const fileName = `Coach_Management_${new Date().toISOString().split('T')[0]}.xlsx`;
      XLSX.writeFile(workbook, fileName);
    } catch (error) {
      console.error('Error exporting to Excel:', error);
      alert('Failed to export data to Excel');
    }
  };

  if (selectedCoachProfile) {
    return (
      <CoachProfile 
        coach={selectedCoachProfile} 
        onClose={handleBackToList} 
      />
    );
  }

  return (
    <>
      <div className="space-y-4">
        <div className="flex justify-between items-center">
          <h2 className="text-2xl font-bold">Coach Management</h2>
        </div>
        
        {/* Search Field */}
        <div className="mb-4">
          <Input
            placeholder="Search coaches by name, ID, BDM, or email..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="max-w-md"
          />
        </div>
        
        <div className="flex justify-end items-center gap-2">
          <Button
            onClick={exportToExcel}
            variant="outline"
            className="flex items-center gap-2"
          >
            <Download className="h-4 w-4" />
            Export to Excel
          </Button>
          <Dialog open={isAddCoachDialogOpen} onOpenChange={async (open) => {
            setIsAddCoachDialogOpen(open);
            if (open) {
              resetForm(); // Reset form when opening dialog
              setOpenBdmSelect(false); // Reset BDM dropdown state
              
              // Auto-populate BDM selection and coach code for BDM users
              if (userRole === 'bdm' && currentLoginId) {
                const currentBdm = bdmList.find(bdm => bdm.login_id === currentLoginId);
                if (currentBdm) {
                  console.log('Auto-selecting current BDM on dialog open:', currentBdm);
                  setNewCoachData(prev => ({
                    ...prev,
                    selectedBdmId: currentBdm.id.toString(),
                    selectedBdmCode: currentBdm.bdm_code
                  }));
                  
                  // Auto-generate coach code
                  setIsCodeChecking(true);
                  const coachCode = await generateCoachCode(currentBdm.bdm_code);
                  setNewCoachData(prev => ({
                    ...prev,
                    selectedBdmId: currentBdm.id.toString(),
                    selectedBdmCode: currentBdm.bdm_code,
                    code: coachCode
                  }));
                  setIsCodeChecking(false);
                }
              }
            }
          }}>
            <DialogTrigger asChild>
              <Button className="bg-blue-600 hover:bg-blue-700">
                <Plus className="w-4 h-4 mr-2" />
                Add New Coach
              </Button>
            </DialogTrigger>
          <DialogContent className="sm:max-w-[600px] max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Add New Coach</DialogTitle>
              <DialogDescription>
                Enter the details for the new Coach.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-6 py-4">
              
              {/* Personal Details Section */}
              <div className="space-y-4 animate-fade-in">
                <div className="bg-gradient-to-r from-primary/20 via-primary/10 to-transparent rounded-lg p-3 border-l-4 border-primary">
                  <h3 className="text-lg font-bold text-primary">Personal Details</h3>
                </div>
                <div className="bg-muted/30 rounded-lg p-4 space-y-4 border border-border/50">
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="fullName">Full Name *</Label>
                  <Input
                    id="fullName"
                    value={newCoachData.fullName}
                    onChange={(e) => handleInputChange('fullName', e.target.value)}
                    placeholder="Enter full name"
                    className={formErrors.fullName ? "border-red-500" : ""}
                  />
                  {formErrors.fullName && <span className="text-red-500 text-sm">{formErrors.fullName}</span>}
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="email">Email *</Label>
                  <Input
                    id="email"
                    type="email"
                    value={newCoachData.email}
                    onChange={(e) => handleInputChange('email', e.target.value)}
                    placeholder="Enter email address"
                    className={formErrors.email ? "border-red-500" : ""}
                  />
                  {formErrors.email && <span className="text-red-500 text-sm">{formErrors.email}</span>}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="type">Type</Label>
                  <Input
                    id="type"
                    value={newCoachData.type}
                    disabled
                    className="bg-gray-100"
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="dob">Date of Birth *</Label>
                  <Input
                    id="dob"
                    type="date"
                    value={newCoachData.dob}
                    onChange={(e) => handleInputChange('dob', e.target.value)}
                    className={formErrors.dob ? "border-red-500" : ""}
                  />
                  {formErrors.dob && <span className="text-red-500 text-sm">{formErrors.dob}</span>}
                </div>
              </div>

              <div className="grid gap-2">
                <Label>Gender *</Label>
                <RadioGroup 
                  value={newCoachData.gender} 
                  onValueChange={(value) => handleInputChange('gender', value)}
                  className="flex flex-row space-x-4"
                >
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="Male" id="male" />
                    <Label htmlFor="male">Male</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="Female" id="female" />
                    <Label htmlFor="female">Female</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="Other" id="other" />
                    <Label htmlFor="other">Other</Label>
                  </div>
                </RadioGroup>
                {formErrors.gender && <span className="text-red-500 text-sm">{formErrors.gender}</span>}
              </div>

              <div className="grid gap-2">
                <Label>Marital Status *</Label>
                <RadioGroup 
                  value={newCoachData.maritalStatus} 
                  onValueChange={(value) => handleInputChange('maritalStatus', value)}
                  className="flex flex-row space-x-4"
                >
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="Yes" id="married" />
                    <Label htmlFor="married">Yes</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="No" id="single" />
                    <Label htmlFor="single">No</Label>
                  </div>
                </RadioGroup>
                {formErrors.maritalStatus && <span className="text-red-500 text-sm">{formErrors.maritalStatus}</span>}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="spouseName">Spouse's Name</Label>
                  <Input
                    id="spouseName"
                    value={newCoachData.spouseName}
                    onChange={(e) => handleInputChange('spouseName', e.target.value)}
                    placeholder="Enter spouse's name"
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="motherName">Mother's Name</Label>
                  <Input
                    id="motherName"
                    value={newCoachData.motherName}
                    onChange={(e) => handleInputChange('motherName', e.target.value)}
                    placeholder="Enter mother's name"
                  />
                </div>
              </div>

              <div className="grid gap-2">
                <Label htmlFor="address">Address</Label>
                <Textarea
                  id="address"
                  value={newCoachData.address}
                  onChange={(e) => handleInputChange('address', e.target.value)}
                  placeholder="Enter address"
                />
              </div>

              {/* Pincode */}
              <div className="grid gap-2">
                <Label htmlFor="pincode">Pincode</Label>
                <Input
                  id="pincode"
                  value={newCoachData.pincode}
                  onChange={(e) => handleInputChange('pincode', e.target.value)}
                  placeholder="Enter pincode"
                />
              </div>

              {/* State */}
              <div className="grid gap-2">
                <Label htmlFor="branch">State *</Label>
                <Select value={newCoachData.branch} onValueChange={(value) => handleInputChange('branch', value)}>
                  <SelectTrigger className={formErrors.branch ? "border-red-500" : ""}>
                    <SelectValue placeholder="Select state" />
                  </SelectTrigger>
                  <SelectContent>
                    {branches.map((branch) => (
                      <SelectItem key={branch.id} value={branch.branch_name}>
                        {branch.branch_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {formErrors.branch && <span className="text-red-500 text-sm">{formErrors.branch}</span>}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="mobileNumber">Mobile Number *</Label>
                  <Input
                    id="mobileNumber"
                    type="tel"
                    value={newCoachData.mobileNumber}
                    onChange={(e) => handleInputChange('mobileNumber', e.target.value)}
                    placeholder="Enter mobile number"
                    className={formErrors.mobileNumber ? "border-red-500" : ""}
                  />
                  {formErrors.mobileNumber && <span className="text-red-500 text-sm">{formErrors.mobileNumber}</span>}
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="mobileNumber2">Mobile Number 2</Label>
                  <Input
                    id="mobileNumber2"
                    type="tel"
                    value={newCoachData.mobileNumber2}
                    onChange={(e) => handleInputChange('mobileNumber2', e.target.value)}
                    placeholder="Enter second mobile number"
                    className={formErrors.mobileNumber2 ? "border-red-500" : ""}
                  />
                  {formErrors.mobileNumber2 && <span className="text-red-500 text-sm">{formErrors.mobileNumber2}</span>}
                </div>
              </div>
              </div>
              </div>

              {/* Nominee Details Section */}
              <div className="space-y-4 animate-fade-in">
                <div className="bg-gradient-to-r from-violet-500/20 via-violet-500/10 to-transparent rounded-lg p-3 border-l-4 border-violet-500">
                  <h3 className="text-lg font-bold text-violet-600 dark:text-violet-400">Nominee Details</h3>
                </div>
                <div className="bg-muted/30 rounded-lg p-4 space-y-4 border border-border/50">

              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="nominee">Nominee</Label>
                  <Input
                    id="nominee"
                    value={newCoachData.nominee}
                    onChange={(e) => handleInputChange('nominee', e.target.value)}
                    placeholder="Enter nominee name"
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="nomineeAge">Nominee Age</Label>
                  <Input
                    id="nomineeAge"
                    type="number"
                    value={newCoachData.nomineeAge}
                    onChange={(e) => handleInputChange('nomineeAge', e.target.value)}
                  placeholder="Enter nominee age"
                />
              </div>
            </div>
            </div>
            </div>

            {/* Bank Details Section */}
            <div className="space-y-4 animate-fade-in">
              <div className="bg-gradient-to-r from-emerald-500/20 via-emerald-500/10 to-transparent rounded-lg p-3 border-l-4 border-emerald-500">
                <h3 className="text-lg font-bold text-emerald-600 dark:text-emerald-400">Bank Details</h3>
              </div>
              <div className="bg-muted/30 rounded-lg p-4 space-y-4 border border-border/50">

            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="bankAccount">Bank Account</Label>
                <Input
                  id="bankAccount"
                  value={newCoachData.bankAccount}
                  onChange={(e) => handleInputChange('bankAccount', e.target.value)}
                  placeholder="Enter bank account number"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="bankName">Bank Name</Label>
                <Input
                  id="bankName"
                  value={newCoachData.bankName}
                  onChange={(e) => handleInputChange('bankName', e.target.value)}
                  placeholder="Enter bank name"
                />
              </div>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="ifsc">IFSC Code</Label>
              <Input
                id="ifsc"
                value={newCoachData.ifsc}
                onChange={(e) => handleInputChange('ifsc', e.target.value)}
                placeholder="Enter IFSC code"
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="pan">PAN</Label>
              <Input
                id="pan"
                value={newCoachData.pan}
                onChange={(e) => handleInputChange('pan', e.target.value)}
                placeholder="Enter PAN number"
              />
            </div>
            </div>
            </div>

            {/* Additional Information Section */}
            <div className="space-y-4 animate-fade-in">
              <div className="bg-gradient-to-r from-blue-500/20 via-blue-500/10 to-transparent rounded-lg p-3 border-l-4 border-blue-500">
                <h3 className="text-lg font-bold text-blue-600 dark:text-blue-400">Additional Information</h3>
              </div>
              <div className="bg-muted/30 rounded-lg p-4 space-y-4 border border-border/50">

              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="bdmSelection">Select BDM *</Label>
                  <Popover open={openBdmSelect} onOpenChange={setOpenBdmSelect}>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        role="combobox"
                        aria-expanded={openBdmSelect}
                        className={cn(
                          "w-full justify-between",
                          formErrors.selectedBdmId && "border-red-500"
                        )}
                      >
                        {newCoachData.selectedBdmId
                          ? bdmList.find((bdm) => bdm.id.toString() === newCoachData.selectedBdmId)?.bdm_name +
                            (bdmList.find((bdm) => bdm.id.toString() === newCoachData.selectedBdmId)?.login_id === currentLoginId ? " (You)" : "")
                          : "Select BDM"}
                        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-full p-0">
                      <Command>
                        <CommandInput placeholder="Search BDM..." />
                        <CommandList>
                          <CommandEmpty>No BDM found.</CommandEmpty>
                          <CommandGroup>
                            {bdmList.map((bdm) => (
                              <CommandItem
                                key={bdm.id}
                                value={bdm.bdm_name}
                                onSelect={() => {
                                  handleBdmSelection(bdm.id.toString());
                                  setOpenBdmSelect(false);
                                }}
                              >
                                <Check
                                  className={cn(
                                    "mr-2 h-4 w-4",
                                    newCoachData.selectedBdmId === bdm.id.toString() ? "opacity-100" : "opacity-0"
                                  )}
                                />
                                {bdm.bdm_name} {bdm.login_id === currentLoginId ? "(You)" : ""}
                              </CommandItem>
                            ))}
                          </CommandGroup>
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>
                  {formErrors.selectedBdmId && <span className="text-red-500 text-sm">{formErrors.selectedBdmId}</span>}
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="bdmCode">BDM Code</Label>
                  <Input
                    id="bdmCode"
                    value={newCoachData.selectedBdmCode}
                    disabled
                    className="bg-gray-100"
                    placeholder="BDM code will appear here"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="currentLabel">Current Label</Label>
                  <Select 
                    value={newCoachData.currentLabel} 
                    onValueChange={(value) => handleInputChange('currentLabel', value)}
                    disabled={userRole === 'bdm'}
                  >
                    <SelectTrigger disabled={userRole === 'bdm'}>
                      <SelectValue placeholder="Select current label" />
                    </SelectTrigger>
                    <SelectContent>
                      {labels.map((label) => (
                        <SelectItem key={label} value={label}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="code">Coach Code</Label>
                  <Input
                    id="code"
                    value={isCodeChecking ? 'Generating...' : newCoachData.code}
                    disabled
                    className="bg-gray-100"
                    placeholder="Auto-generated code"
                  />
                  {formErrors.code && <span className="text-red-500 text-sm">{formErrors.code}</span>}
                </div>
              </div>
              </div>
              </div>

              {/* Terms & Conditions Section */}
              <div className="space-y-4 animate-fade-in">
                <div className="bg-gradient-to-r from-amber-500/20 via-amber-500/10 to-transparent rounded-lg p-3 border-l-4 border-amber-500">
                  <h3 className="text-lg font-bold text-amber-600 dark:text-amber-400">Terms & Conditions</h3>
                </div>
                <div className="bg-muted/30 rounded-lg p-4 space-y-4 border border-border/50">

              {/* Agree to Conditions */}
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="agreeToConditions"
                  checked={newCoachData.agreeToConditions || false}
                  onCheckedChange={(checked) => handleInputChange('agreeToConditions', checked === true)}
                />
                <Label htmlFor="agreeToConditions" className="text-sm">
                  I agree to the terms and conditions
                </Label>
              </div>
              </div>
              </div>
            </div>
            <DialogFooter>
              <Button 
                type="submit" 
                onClick={handleAddCoach}
                disabled={isCodeChecking || !newCoachData.code || isAddingCoach}
              >
                {isAddingCoach ? "Adding Coach..." : "Add Coach"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Edit Coach Dialog */}
        <Dialog open={isEditCoachDialogOpen} onOpenChange={setIsEditCoachDialogOpen}>
          <DialogContent className="sm:max-w-[600px] max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Edit Coach</DialogTitle>
              <DialogDescription>
                Update the details for the Coach.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-6 py-4">
              
              {/* Personal Details Section */}
              <div className="space-y-4 animate-fade-in">
                <div className="bg-gradient-to-r from-primary/20 via-primary/10 to-transparent rounded-lg p-3 border-l-4 border-primary">
                  <h3 className="text-lg font-bold text-primary">Personal Details</h3>
                </div>
                <div className="bg-muted/30 rounded-lg p-4 space-y-4 border border-border/50">
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="edit-fullName">Full Name *</Label>
                  <Input
                    id="edit-fullName"
                    value={newCoachData.fullName}
                    onChange={(e) => handleInputChange('fullName', e.target.value)}
                    placeholder="Enter full name"
                    className={formErrors.fullName ? "border-red-500" : ""}
                  />
                  {formErrors.fullName && <span className="text-red-500 text-sm">{formErrors.fullName}</span>}
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="edit-email">Email *</Label>
                  <Input
                    id="edit-email"
                    type="email"
                    value={newCoachData.email}
                    onChange={(e) => handleInputChange('email', e.target.value)}
                    placeholder="Enter email address"
                    className={formErrors.email ? "border-red-500" : ""}
                  />
                  {formErrors.email && <span className="text-red-500 text-sm">{formErrors.email}</span>}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="edit-type">Type</Label>
                  <Input
                    id="edit-type"
                    value={newCoachData.type}
                    disabled
                    className="bg-gray-100"
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="edit-dob">Date of Birth *</Label>
                  <Input
                    id="edit-dob"
                    type="date"
                    value={newCoachData.dob}
                    onChange={(e) => handleInputChange('dob', e.target.value)}
                    className={formErrors.dob ? "border-red-500" : ""}
                  />
                  {formErrors.dob && <span className="text-red-500 text-sm">{formErrors.dob}</span>}
                </div>
              </div>

              <div className="grid gap-2">
                <Label>Gender *</Label>
                <RadioGroup 
                  value={newCoachData.gender} 
                  onValueChange={(value) => handleInputChange('gender', value)}
                  className="flex flex-row space-x-4"
                >
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="Male" id="edit-male" />
                    <Label htmlFor="edit-male">Male</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="Female" id="edit-female" />
                    <Label htmlFor="edit-female">Female</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="Other" id="edit-other" />
                    <Label htmlFor="edit-other">Other</Label>
                  </div>
                </RadioGroup>
                {formErrors.gender && <span className="text-red-500 text-sm">{formErrors.gender}</span>}
              </div>

              <div className="grid gap-2">
                <Label>Marital Status *</Label>
                <RadioGroup 
                  value={newCoachData.maritalStatus} 
                  onValueChange={(value) => handleInputChange('maritalStatus', value)}
                  className="flex flex-row space-x-4"
                >
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="Yes" id="edit-married" />
                    <Label htmlFor="edit-married">Yes</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="No" id="edit-single" />
                    <Label htmlFor="edit-single">No</Label>
                  </div>
                </RadioGroup>
                {formErrors.maritalStatus && <span className="text-red-500 text-sm">{formErrors.maritalStatus}</span>}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="edit-spouseName">Spouse's Name</Label>
                  <Input
                    id="edit-spouseName"
                    value={newCoachData.spouseName}
                    onChange={(e) => handleInputChange('spouseName', e.target.value)}
                    placeholder="Enter spouse's name"
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="edit-motherName">Mother's Name</Label>
                  <Input
                    id="edit-motherName"
                    value={newCoachData.motherName}
                    onChange={(e) => handleInputChange('motherName', e.target.value)}
                    placeholder="Enter mother's name"
                  />
                </div>
              </div>

              <div className="grid gap-2">
                <Label htmlFor="edit-address">Address</Label>
                <Textarea
                  id="edit-address"
                  value={newCoachData.address}
                  onChange={(e) => handleInputChange('address', e.target.value)}
                  placeholder="Enter address"
                />
              </div>

              {/* Pincode */}
              <div className="grid gap-2">
                <Label htmlFor="edit-pincode">Pincode</Label>
                <Input
                  id="edit-pincode"
                  value={newCoachData.pincode}
                  onChange={(e) => handleInputChange('pincode', e.target.value)}
                  placeholder="Enter pincode"
                />
              </div>

              {/* State */}
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="edit-branch">State *</Label>
                  <Select value={newCoachData.branch} onValueChange={(value) => handleInputChange('branch', value)}>
                    <SelectTrigger className={formErrors.branch ? "border-red-500" : ""}>
                      <SelectValue placeholder="Select state" />
                    </SelectTrigger>
                    <SelectContent>
                      {branches.map((branch) => (
                        <SelectItem key={branch.id} value={branch.branch_name}>
                          {branch.branch_name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {formErrors.branch && <span className="text-red-500 text-sm">{formErrors.branch}</span>}
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="edit-ifsc">IFSC</Label>
                  <Input
                    id="edit-ifsc"
                    value={newCoachData.ifsc}
                    onChange={(e) => handleInputChange('ifsc', e.target.value)}
                    placeholder="Enter IFSC code"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="edit-mobileNumber">Mobile Number *</Label>
                  <Input
                    id="edit-mobileNumber"
                    type="tel"
                    value={newCoachData.mobileNumber}
                    onChange={(e) => handleInputChange('mobileNumber', e.target.value)}
                    placeholder="Enter mobile number"
                    className={formErrors.mobileNumber ? "border-red-500" : ""}
                  />
                  {formErrors.mobileNumber && <span className="text-red-500 text-sm">{formErrors.mobileNumber}</span>}
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="edit-mobileNumber2">Mobile Number 2</Label>
                  <Input
                    id="edit-mobileNumber2"
                    type="tel"
                    value={newCoachData.mobileNumber2}
                    onChange={(e) => handleInputChange('mobileNumber2', e.target.value)}
                    placeholder="Enter second mobile number"
                    className={formErrors.mobileNumber2 ? "border-red-500" : ""}
                  />
                  {formErrors.mobileNumber2 && <span className="text-red-500 text-sm">{formErrors.mobileNumber2}</span>}
                </div>
              </div>
              </div>
              </div>

              {/* Nominee Details Section */}
              <div className="space-y-4 animate-fade-in">
                <div className="bg-gradient-to-r from-violet-500/20 via-violet-500/10 to-transparent rounded-lg p-3 border-l-4 border-violet-500">
                  <h3 className="text-lg font-bold text-violet-600 dark:text-violet-400">Nominee Details</h3>
                </div>
                <div className="bg-muted/30 rounded-lg p-4 space-y-4 border border-border/50">

              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="edit-nominee">Nominee</Label>
                  <Input
                    id="edit-nominee"
                    value={newCoachData.nominee}
                    onChange={(e) => handleInputChange('nominee', e.target.value)}
                    placeholder="Enter nominee name"
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="edit-nomineeAge">Nominee Age</Label>
                  <Input
                    id="edit-nomineeAge"
                    type="number"
                    value={newCoachData.nomineeAge}
                    onChange={(e) => handleInputChange('nomineeAge', e.target.value)}
                  placeholder="Enter nominee age"
                />
              </div>
            </div>
            </div>
            </div>

            {/* Bank Details Section */}
            <div className="space-y-4 animate-fade-in">
              <div className="bg-gradient-to-r from-emerald-500/20 via-emerald-500/10 to-transparent rounded-lg p-3 border-l-4 border-emerald-500">
                <h3 className="text-lg font-bold text-emerald-600 dark:text-emerald-400">Bank Details</h3>
              </div>
              <div className="bg-muted/30 rounded-lg p-4 space-y-4 border border-border/50">

            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="edit-bankAccount">Bank Account</Label>
                <Input
                  id="edit-bankAccount"
                  value={newCoachData.bankAccount}
                  onChange={(e) => handleInputChange('bankAccount', e.target.value)}
                  placeholder="Enter bank account number"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="edit-bankName">Bank Name</Label>
                <Input
                  id="edit-bankName"
                  value={newCoachData.bankName}
                  onChange={(e) => handleInputChange('bankName', e.target.value)}
                  placeholder="Enter bank name"
                />
              </div>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="edit-ifsc">IFSC Code</Label>
              <Input
                id="edit-ifsc"
                value={newCoachData.ifsc}
                onChange={(e) => handleInputChange('ifsc', e.target.value)}
                placeholder="Enter IFSC code"
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="edit-pan">PAN</Label>
              <Input
                id="edit-pan"
                value={newCoachData.pan}
                onChange={(e) => handleInputChange('pan', e.target.value)}
                placeholder="Enter PAN number"
              />
            </div>
            </div>
            </div>

            {/* Additional Information Section */}
            <div className="space-y-4 animate-fade-in">
              <div className="bg-gradient-to-r from-blue-500/20 via-blue-500/10 to-transparent rounded-lg p-3 border-l-4 border-blue-500">
                <h3 className="text-lg font-bold text-blue-600 dark:text-blue-400">Additional Information</h3>
              </div>
              <div className="bg-muted/30 rounded-lg p-4 space-y-4 border border-border/50">

              {/* State */}
              <div className="grid gap-2">
                <Label htmlFor="edit-branch">State *</Label>
                <Select value={newCoachData.branch} onValueChange={(value) => handleInputChange('branch', value)}>
                  <SelectTrigger className={formErrors.branch ? "border-red-500" : ""}>
                    <SelectValue placeholder="Select state" />
                  </SelectTrigger>
                  <SelectContent>
                    {branches.map((branch) => (
                      <SelectItem key={branch.id} value={branch.branch_name}>
                        {branch.branch_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {formErrors.branch && <span className="text-red-500 text-sm">{formErrors.branch}</span>}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="edit-bdmSelection">Select BDM *</Label>
                  <Popover open={openBdmSelect} onOpenChange={setOpenBdmSelect}>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        role="combobox"
                        aria-expanded={openBdmSelect}
                        className={cn(
                          "w-full justify-between",
                          formErrors.selectedBdmId && "border-red-500"
                        )}
                      >
                        {newCoachData.selectedBdmId
                          ? bdmList.find((bdm) => bdm.id.toString() === newCoachData.selectedBdmId)?.bdm_name +
                            (bdmList.find((bdm) => bdm.id.toString() === newCoachData.selectedBdmId)?.login_id === currentLoginId ? " (You)" : "")
                          : "Select BDM"}
                        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-full p-0">
                      <Command>
                        <CommandInput placeholder="Search BDM..." />
                        <CommandList>
                          <CommandEmpty>No BDM found.</CommandEmpty>
                          <CommandGroup>
                            {bdmList.map((bdm) => (
                              <CommandItem
                                key={bdm.id}
                                value={bdm.bdm_name}
                                onSelect={() => {
                                  handleBdmSelection(bdm.id.toString());
                                  setOpenBdmSelect(false);
                                }}
                              >
                                <Check
                                  className={cn(
                                    "mr-2 h-4 w-4",
                                    newCoachData.selectedBdmId === bdm.id.toString() ? "opacity-100" : "opacity-0"
                                  )}
                                />
                                {bdm.bdm_name} {bdm.login_id === currentLoginId ? "(You)" : ""}
                              </CommandItem>
                            ))}
                          </CommandGroup>
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>
                  {formErrors.selectedBdmId && <span className="text-red-500 text-sm">{formErrors.selectedBdmId}</span>}
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="edit-bdmCode">BDM Code</Label>
                  <Input
                    id="edit-bdmCode"
                    value={newCoachData.selectedBdmCode}
                    disabled
                    className="bg-gray-100"
                    placeholder="BDM code will appear here"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="edit-currentLabel">Current Label</Label>
                  <Select 
                    value={newCoachData.currentLabel} 
                    onValueChange={(value) => handleInputChange('currentLabel', value)}
                    disabled={userRole === 'bdm'}
                  >
                    <SelectTrigger disabled={userRole === 'bdm'}>
                      <SelectValue placeholder="Select current label" />
                    </SelectTrigger>
                    <SelectContent>
                      {labels.map((label) => (
                        <SelectItem key={label} value={label}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="edit-code">Coach Code</Label>
                  <Input
                    id="edit-code"
                    value={isCodeChecking ? 'Generating...' : newCoachData.code}
                    disabled
                    className="bg-gray-100"
                    placeholder="Auto-generated code"
                  />
                  {formErrors.code && <span className="text-red-500 text-sm">{formErrors.code}</span>}
                </div>
              </div>

              {/* Admin Password Update - Only for Admin */}
              {(userRole === 'admin' || userRole === 'superAdmin') && (
                <AdminPasswordField 
                  value={adminPassword}
                  onChange={setAdminPassword}
                />
              )}
              </div>
              </div>

              {/* Terms & Conditions Section */}
              <div className="space-y-4 animate-fade-in">
                <div className="bg-gradient-to-r from-amber-500/20 via-amber-500/10 to-transparent rounded-lg p-3 border-l-4 border-amber-500">
                  <h3 className="text-lg font-bold text-amber-600 dark:text-amber-400">Terms & Conditions</h3>
                </div>
                <div className="bg-muted/30 rounded-lg p-4 space-y-4 border border-border/50">

              {/* Agree to Conditions */}
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="edit-agreeToConditions"
                  checked={newCoachData.agreeToConditions || false}
                  onCheckedChange={(checked) => handleInputChange('agreeToConditions', checked === true)}
                />
                <Label htmlFor="edit-agreeToConditions" className="text-sm">
                  I agree to the terms and conditions
                </Label>
              </div>
              </div>
              </div>
            </div>
            <DialogFooter>
              <Button 
                type="submit" 
                onClick={handleEditCoach}
                disabled={isCodeChecking || !newCoachData.code}
              >
                Update Coach
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Delete Confirmation Dialog */}
        <AlertDialog open={!!deleteConfirmation} onOpenChange={() => setDeleteConfirmation(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Are you sure you want to delete this Coach?</AlertDialogTitle>
              <AlertDialogDescription>
                This action cannot be undone. This will permanently delete the Coach and all associated data.
                <br /><br />
                <strong>Warning:</strong>
                <ul className="list-disc list-inside mt-2">
                  <li>{deleteConfirmation?.customerCount || 0} customer(s) connected to this Coach will be removed</li>
                </ul>
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={confirmDeleteCoach} className="bg-red-600 hover:bg-red-700">
                Delete Coach
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Active Coaches</CardTitle>
          <CardDescription>Monitor coach performance and customer management</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {currentCoaches.map((coach, index) => (
              <div key={index} className="flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50 transition-colors">
                <div className="flex items-center space-x-4">
                  <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center">
                    <Target className="w-5 h-5 text-green-600" />
                  </div>
                  <div>
                    <h3 className="font-semibold">{coach.name}</h3>
                    <div className="flex items-center gap-2 text-sm text-gray-600">
                      <span>ID:</span>
                      <CodeWithCopy code={coach.id} />
                      <span>• {coach.current_label}</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center space-x-6">
                  <div className="text-center">
                    <p className="text-sm font-medium">{coach.customers}</p>
                    <p className="text-xs text-gray-600">Customers</p>
                  </div>
                  <div className="text-center">
                    <p className="text-sm font-medium">{coach.earnings}</p>
                    <p className="text-xs text-gray-600">Earnings</p>
                  </div>
                  <div className="text-center">
                    <p className={`text-sm font-medium ${coach.growthRate.startsWith('+') ? 'text-green-600' : coach.growthRate.startsWith('-') ? 'text-red-600' : 'text-gray-600'}`}>
                      {coach.growthRate}
                    </p>
                    <p className="text-xs text-gray-600">Growth Rate</p>
                  </div>
                  <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-200">
                    Active
                  </Badge>
                  <div className="flex space-x-2">
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={() => handleViewCoachProfile(coach)}
                    >
                      View Profile
                    </Button>
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={() => openEditDialog(coach)}
                    >
                      <Edit className="w-4 h-4" />
                    </Button>
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={() => handleDeleteCoach(coach)}
                      className="text-red-600 hover:text-red-700"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between mt-6">
              <p className="text-sm text-gray-600">
                Showing {startIndex + 1} to {Math.min(endIndex, filteredCoachData.length)} of {filteredCoachData.length} coaches
              </p>
              <div className="flex items-center space-x-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={goToPreviousPage}
                  disabled={currentPage === 1}
                >
                  <ChevronLeft className="w-4 h-4" />
                  Previous
                </Button>
                <span className="text-sm">
                  Page {currentPage} of {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={goToNextPage}
                  disabled={currentPage === totalPages}
                >
                  Next
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
      </div>
    </>
  );
};
