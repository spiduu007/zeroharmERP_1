import React, { useState, useEffect, useCallback } from 'react';
import { CodeWithCopy } from '@/components/ui/copy-button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { 
  Dialog, 
  DialogContent, 
  DialogDescription, 
  DialogHeader, 
  DialogTitle, 
  DialogTrigger, 
  DialogFooter 
} from '@/components/ui/dialog';
import { 
  AlertDialog, 
  AlertDialogAction, 
  AlertDialogCancel, 
  AlertDialogContent, 
  AlertDialogDescription, 
  AlertDialogFooter, 
  AlertDialogHeader, 
  AlertDialogTitle 
} from '@/components/ui/alert-dialog';
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from '@/components/ui/select';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { CalendarIcon, Plus, Edit, Trash2, Eye, EyeOff, Users, Download, UserCheck, UserX, Search, Check, ChevronsUpDown } from 'lucide-react';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import { Pagination, PaginationContent, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious } from '@/components/ui/pagination';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import * as XLSX from 'xlsx';
import { BdmProfile } from './BdmProfile';
import { AdminPasswordField } from './AdminPasswordField';

interface BdmData {
  login_id: number;
  name: string;
  email: string;
  phone: string;
  code: string;
  currentLabel: string;
  totalDirectCoaches: number;
  totalTeamCoaches: number;
  totalDirectCustomers: number;
  totalTeamCustomers: number;
  lastLogin?: string;
  totalUploadCount: number;
  totalEarnings: number;
  monthlySales: number;
  bdmStatus: 'active' | 'blocked' | 'pending';
  approval_status?: string;
  referred_by?: number;
  created_at?: string;
  account_number?: string;
  bank_name?: string;
  branch?: string;
  ifsc?: string;
  pan?: string;
  aadhar?: string;
  full_address?: string;
  pin_code?: string;
  city?: string;
  state?: string;
}

interface BdmFormData {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  code: string;
  currentLabel: string;
  referredBy?: string;
  accountNumber?: string;
  bankName?: string;
  branch?: string;
  ifsc?: string;
  pan?: string;
  aadhar?: string;
  fullAddress?: string;
  pinCode?: string;
  city?: string;
  state?: string;
  dateOfBirth?: Date;
  gender?: string;
  alternateMobile?: string;
  maritalStatus?: string;
  motherName?: string;
  spouseName?: string;
  nomineeName?: string;
  nomineeRelationship?: string;
  nomineeAge?: string;
  agreeToConditions?: boolean;
}

const initialBdmData: BdmFormData = {
  fullName: '',
  email: '',
  phone: '',
  password: '',
  code: '',
  currentLabel: 'bdm',
  referredBy: '',
  accountNumber: '',
  bankName: '',
  branch: '',
  ifsc: '',
  pan: '',
  aadhar: '',
  fullAddress: '',
  pinCode: '',
  city: '',
  state: '',
  dateOfBirth: undefined,
  gender: '',
  alternateMobile: '',
  maritalStatus: '',
  motherName: '',
  spouseName: '',
  nomineeName: '',
  nomineeRelationship: '',
  nomineeAge: '',
  agreeToConditions: false
};

const labels = ['bdm', 'elite bdm', 'star bdm', 'super star bdm'];

interface FormErrors {
  [key: string]: string;
}

interface BlockConfirmation {
  bdm: BdmData;
  action: 'block' | 'unblock';
}

interface CodeChangeConfirmation {
  bdm: BdmData;
  oldCode: string;
  newCode: string;
}

interface BdmManagementProps {
  bdmData?: any[];
  userRole?: 'bdm' | 'admin' | 'superAdmin' | string;
  currentLoginId?: number;
  onDataUpdate?: () => void | Promise<void>;
  onViewBdmPerformance?: () => void;
}

const BdmManagement: React.FC<BdmManagementProps> = (props) => {
  const [bdmData, setBdmData] = useState<BdmData[]>([]);
  const [existingBdms, setExistingBdms] = useState<{ login_id: number; name: string; code?: string; }[]>([]);
  const [branches, setBranches] = useState<{ id: number; branch_name: string; code?: string; }[]>([]);
  const [isAddBdmDialogOpen, setIsAddBdmDialogOpen] = useState(false);
  const [isEditBdmDialogOpen, setIsEditBdmDialogOpen] = useState(false);
  const [newBdmData, setNewBdmData] = useState<BdmFormData>(initialBdmData);
  const [formErrors, setFormErrors] = useState<FormErrors>({});
  const [editingBdm, setEditingBdm] = useState<BdmData | null>(null);
  const [isCodeChecking, setIsCodeChecking] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [adminPassword, setAdminPassword] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [sortOrder, setSortOrder] = useState<'alphabetic' | 'recent'>('alphabetic');
  
  // Reset current page when search term changes
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm]);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(15);
  const [selectedBdmProfile, setSelectedBdmProfile] = useState<BdmData | null>(null);
  const [showDeleteConfirmation, setShowDeleteConfirmation] = useState<BdmData | null>(null);
  const [blockConfirmation, setBlockConfirmation] = useState<BlockConfirmation | null>(null);
  const [codeChangeConfirmation, setCodeChangeConfirmation] = useState<CodeChangeConfirmation | null>(null);
  const [userRole, setUserRole] = useState<string>('');
  const [currentBdmInfo, setCurrentBdmInfo] = useState<{ login_id: number; name: string; code?: string } | null>(null);
  const [activeTab, setActiveTab] = useState<'active' | 'blocked' | 'pending'>('active');
  const [openReferringBdm, setOpenReferringBdm] = useState(false);
  const [filteredBdms, setFilteredBdms] = useState<{ login_id: number; name: string; code?: string; }[]>([]);
  const [bdmSearchTerm, setBdmSearchTerm] = useState('');

  const fetchBdmData = useCallback(async () => {
    try {
      // Support both Supabase Auth and custom localStorage auth
      const { data: { user } } = await supabase.auth.getUser();
      console.log('[BDM] Supabase auth user email:', user?.email);
      let loginId: number | null = null;
      let role: string | null = null;
      let email: string | null = null;

      // Prefer Supabase session if present
      if (user?.email) {
        email = user.email;
        const { data: loginData } = await supabase
          .from('tbl_login')
          .select('id, user_role')
          .eq('username', email)
          .maybeSingle();
        console.log('[BDM] tbl_login lookup by email result:', loginData);
        if (loginData) {
          loginId = loginData.id;
          role = loginData.user_role;
        }
      }

      // Fallback to custom auth stored in localStorage
      if (!loginId || !role) {
        const customRaw = localStorage.getItem('custom_auth_user');
        console.log('[BDM] Checking custom_auth_user in localStorage:', customRaw);
        if (customRaw) {
          try {
            const custom = JSON.parse(customRaw);
            loginId = custom?.id ?? loginId;
            role = custom?.user_metadata?.role ?? role;
            email = custom?.email ?? email;
            console.log('[BDM] Resolved from custom auth:', { loginId, role, email });
          } catch (e) {
            console.warn('[BDM] Failed parsing custom_auth_user:', e);
          }
        }
      }

      if (!loginId || !role) {
        console.warn('[BDM] Could not resolve logged-in identity', { loginId, role, email });
        return;
      }

      console.log('[BDM] Final resolved identity:', { loginId, role, email });
      const normalizedRole = (role || '').toString().trim().toLowerCase();
      setUserRole(normalizedRole);

      // For BDM users, store their info for referral purposes and filtering
      if (normalizedRole === 'bdm') {
        console.log('[BDM] Fetching current BDM info for login_id:', loginId);
        const { data: currentBdmData, error: currentBdmErr } = await supabase
          .from('tbl_bdm_details')
          .select('bdm_name, bdm_code')
          .eq('login_id', loginId)
          .single();
        if (currentBdmErr) {
          console.error('[BDM] Error fetching current BDM info:', currentBdmErr);
        }
        
        console.log('[BDM] Current BDM record:', currentBdmData);
        if (currentBdmData) {
          setCurrentBdmInfo({
            login_id: loginId,
            name: currentBdmData.bdm_name,
            code: currentBdmData.bdm_code || undefined,
          });
        }
      }

      // Fetch all BDM details (include active and blocked); filter by referrer for BDM users
      let bdmQuery = supabase
        .from('tbl_bdm_details')
        .select('*');

      // If logged in as BDM, only show BDMs they have referred
      if (normalizedRole === 'bdm') {
        bdmQuery = bdmQuery.eq('bdm_reff_id', loginId!.toString());
      }

      const { data: bdmDetails, error: bdmError } = await bdmQuery;

      if (bdmError) {
        console.error('Error fetching BDM details:', bdmError);
        toast.error('Failed to fetch BDM data');
        return;
      }

      // Fetch login data for BDMs
      const loginIds = bdmDetails?.map(bdm => bdm.login_id).filter(Boolean) || [];
      const { data: loginDetails, error: loginError } = await supabase
        .from('tbl_login')
        .select('id, username, user_role, status, blocked_status')
        .in('id', loginIds);

      if (loginError) {
        console.error('Error fetching login details:', loginError);
      }

      // Combine BDM and login data
      const combinedData = bdmDetails?.map(bdm => {
        const loginInfo = loginDetails?.find(login => login.id === bdm.login_id);
        return { ...bdm, loginInfo };
      }) || [];

      // Transform data to match expected format
      const transformedData = combinedData?.map(bdm => {
        // Determine status based on approval_status first, then account status
        const approval = (bdm.approval_status || '').toString().trim().toLowerCase();
        let status: 'active' | 'blocked' | 'pending';
        if (approval.startsWith('pending')) {
          status = 'pending';
        } else if ((bdm.status === 0) || (bdm.loginInfo?.blocked_status === 1)) {
          status = 'blocked';
        } else {
          status = 'active';
        }
        
        return {
          login_id: bdm.login_id,
          name: bdm.bdm_name || '',
          email: bdm.bdm_email_id || '',
          phone: bdm.bdm_mobile_number || '',
          code: bdm.bdm_code || '',
          currentLabel: bdm.bdm_current_label || '',
          totalDirectCoaches: 0, // Will be calculated separately if needed
          totalTeamCoaches: 0,
          totalDirectCustomers: 0,
          totalTeamCustomers: 0,
          totalUploadCount: 0,
          totalEarnings: 0,
          monthlySales: 0,
          bdmStatus: status,
          approval_status: bdm.approval_status,
          created_at: bdm.created_at,
          account_number: bdm.bdm_bank_account,
          bank_name: bdm.bdm_bank_name,
          branch: bdm.bdm_branch,
          ifsc: bdm.bdm_ifsc_code,
          pan: bdm.bdm_pan,
          full_address: bdm.bdm_address,
        };
      }) || [];

      // Fetch monthly sales for each BDM
      const currentDate = new Date();
      const currentMonth = currentDate.getMonth() + 1;
      const currentYear = currentDate.getFullYear();
      
      const bdmDataWithSales = await Promise.all(transformedData.map(async (bdm) => {
        try {
          // Get all coaches under this BDM
          const { data: coaches } = await supabase
            .from('tbl_coach_details')
            .select('coach_code')
            .eq('bdm_reff_code', bdm.code);
          
          const coachCodes = coaches?.map(c => c.coach_code) || [];
          
          // Calculate BDM direct sales (where Coach is NULL)
          const { data: bdmDirectSales } = await supabase
            .from('tbl_sales')
            .select('amount')
            .eq('BDM', bdm.code)
            .is('Coach', null)
            .gte('created_at', `${currentYear}-${String(currentMonth).padStart(2, '0')}-01`)
            .lt('created_at', currentMonth === 12 
              ? `${currentYear + 1}-01-01` 
              : `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-01`);
          
          const bdmSalesTotal = bdmDirectSales?.reduce((sum, sale) => sum + (sale.amount || 0), 0) || 0;
          
          // Calculate coaches' sales
          let coachesSalesTotal = 0;
          if (coachCodes.length > 0) {
            const { data: coachSales } = await supabase
              .from('tbl_sales')
              .select('amount')
              .in('Coach', coachCodes)
              .gte('created_at', `${currentYear}-${String(currentMonth).padStart(2, '0')}-01`)
              .lt('created_at', currentMonth === 12 
                ? `${currentYear + 1}-01-01` 
                : `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-01`);
            
            coachesSalesTotal = coachSales?.reduce((sum, sale) => sum + (sale.amount || 0), 0) || 0;
          }
          
          return {
            ...bdm,
            monthlySales: bdmSalesTotal + coachesSalesTotal
          };
        } catch (error) {
          console.error(`Error calculating monthly sales for BDM ${bdm.code}:`, error);
          return bdm;
        }
      }));

      setBdmData(bdmDataWithSales);
    } catch (error) {
      console.error('Error in fetchBdmData:', error);
      toast.error('Failed to fetch BDM data');
    }
  }, []);

  const fetchExistingBdms = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('tbl_bdm_details')
        .select('login_id, bdm_name, bdm_code')
        .eq('status', 1);

      if (error) {
        console.error('Error fetching existing BDMs:', error);
        return;
      }

      const mappedData = data?.map(bdm => ({
        login_id: bdm.login_id,
        name: bdm.bdm_name,
        code: bdm.bdm_code
      })) || [];
      setExistingBdms(mappedData);
      setFilteredBdms(mappedData);
    } catch (error) {
      console.error('Error in fetchExistingBdms:', error);
    }
  }, []);

  const fetchBranches = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('tbl_branchs')
        .select('id, branch_name, code')
        .eq('status', 1)
        .order('branch_name');

      if (error) {
        console.error('Error fetching branches:', error);
        return;
      }

      setBranches(data || []);
    } catch (error) {
      console.error('Error in fetchBranches:', error);
    }
  }, []);

  useEffect(() => {
    fetchBdmData();
    fetchExistingBdms();
    fetchBranches();
  }, [fetchBdmData, fetchExistingBdms, fetchBranches]);

  // Note: BDMs can now select any referring BDM, not auto-locked to themselves
  // Set default current label to 'bdm' for BDM users
  useEffect(() => {
    if (userRole === 'bdm') {
      setNewBdmData(prev => ({ ...prev, currentLabel: 'bdm' }));
    }
  }, [userRole]);

  const handleInputChange = (field: keyof BdmFormData, value: string | Date | boolean) => {
    setNewBdmData(prev => ({ ...prev, [field]: value }));
    
    if (formErrors[field]) {
      setFormErrors(prev => ({ ...prev, [field]: '' }));
    }
  };

  const generateBdmCode = async (branchCode: string): Promise<string | null> => {
    try {
      // Call the database function to generate BDM code
      const { data, error } = await supabase.rpc('generate_bdm_code', {
        branch_code: branchCode
      });

      if (error) {
        console.error('Error generating BDM code:', error);
        toast.error('Failed to generate BDM code');
        return null;
      }

      return data;
    } catch (error) {
      console.error('Error generating BDM code:', error);
      toast.error('Failed to generate BDM code');
      return null;
    }
  };

  const validateForm = (): boolean => {
    const errors: FormErrors = {};

    if (!newBdmData.fullName.trim()) {
      errors.fullName = 'Full name is required';
    }

    if (!newBdmData.email.trim()) {
      errors.email = 'Email is required';
    } else if (!/\S+@\S+\.\S+/.test(newBdmData.email)) {
      errors.email = 'Please enter a valid email address';
    }

    if (!newBdmData.phone.trim()) {
      errors.phone = 'Phone number is required';
    } else if (!/^\d{10}$/.test(newBdmData.phone.replace(/\D/g, ''))) {
      errors.phone = 'Please enter a valid 10-digit phone number';
    }

    if (!newBdmData.dateOfBirth) {
      errors.dateOfBirth = 'Date of birth is required';
    } else {
      const today = new Date();
      const birthDate = new Date(newBdmData.dateOfBirth);
      const age = today.getFullYear() - birthDate.getFullYear();
      if (age < 18) {
        errors.dateOfBirth = 'Must be 18 years or older';
      }
    }

    if (!newBdmData.gender) {
      errors.gender = 'Gender is required';
    }

    if (!newBdmData.pan?.trim()) {
      errors.pan = 'PAN is required';
    }

    if (!newBdmData.maritalStatus) {
      errors.maritalStatus = 'Marital status is required';
    }

    if (!newBdmData.motherName?.trim()) {
      errors.motherName = 'Mother name is required';
    }

    if (!newBdmData.nomineeName?.trim()) {
      errors.nomineeName = 'Nominee name is required';
    }

    if (!newBdmData.nomineeRelationship?.trim()) {
      errors.nomineeRelationship = 'Nominee relationship is required';
    }

    if (!newBdmData.branch.trim()) {
      errors.branch = 'State is required';
    }

    if (!newBdmData.agreeToConditions) {
      errors.agreeToConditions = 'You must agree to the conditions';
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleAddBdm = async () => {
    if (!validateForm()) return;

    // Prevent duplicate submissions
    if (isSubmitting) {
      console.log('Form already submitting, ignoring duplicate request');
      return;
    }

    setIsSubmitting(true);

    try {
      // Get branch code for BDM creation
      const selectedBranchData = branches.find(b => b.branch_name === newBdmData.branch);
      if (!selectedBranchData?.code) {
        toast.error('Branch code not found');
        setIsSubmitting(false);
        return;
      }

      // Quick pre-check: avoid calling Edge Function if email already exists
      try {
        const { data: existingLogin } = await supabase
          .from('tbl_login')
          .select('id')
          .eq('username', newBdmData.email)
          .maybeSingle();
        if (existingLogin) {
          toast.error('Email already exists. Please use a different email.');
          setIsSubmitting(false);
          return;
        }
      } catch (e) {
        console.warn('Email existence pre-check failed, proceeding anyway:', e);
      }

      // Generate password: 4 letters from name + 99
      const nameLetters = newBdmData.fullName.replace(/[^A-Za-z]/g, '').slice(0, 4).toUpperCase().padEnd(4, 'X');
      const randomPassword = nameLetters + '99';
      
      // Use the selected referring BDM from the form
      const referredByValue = newBdmData.referredBy && newBdmData.referredBy !== '0' 
        ? parseInt(newBdmData.referredBy) 
        : null;
      console.log('[BDM] handleAddBdm -> resolved referredByValue', { userRole, selectedReferredBy: newBdmData.referredBy, resolved: referredByValue });

      const bdmPayload = {
        name: newBdmData.fullName,
        email: newBdmData.email,
        phone: newBdmData.phone,
        password: randomPassword,
        branch_code: selectedBranchData.code,
        currentLabel: newBdmData.currentLabel,
        bdmStatus: 'active' as const,
        referred_by: referredByValue,
        account_number: newBdmData.accountNumber || null,
        bank_name: newBdmData.bankName || null,
        branch: newBdmData.branch || null,
        ifsc: newBdmData.ifsc || null,
        pan: newBdmData.pan || null,
        aadhar: newBdmData.aadhar || null,
        full_address: newBdmData.fullAddress || null,
        pin_code: newBdmData.pinCode || null,
        city: newBdmData.city || null,
        state: newBdmData.state || null,
        dateOfBirth: newBdmData.dateOfBirth?.toISOString().split('T')[0] || null,
        gender: newBdmData.gender || null,
        alternateMobile: newBdmData.alternateMobile || null,
        maritalStatus: newBdmData.maritalStatus || null,
        motherName: newBdmData.motherName || null,
        spouseName: newBdmData.spouseName || null,
        nomineeName: newBdmData.nomineeName || null,
        nomineeRelationship: newBdmData.nomineeRelationship || null,
        nomineeAge: newBdmData.nomineeAge || null,
        agreeToConditions: newBdmData.agreeToConditions || false,
      };

      // Normalize creator role to avoid case/whitespace issues
      const creatorRole = (userRole || 'admin').toString().trim().toLowerCase();
      console.log('[BDM] create-user payload role:', { userRole, creatorRole });

      const { data, error } = await supabase.functions.invoke('create-user', {
        body: {
          ...bdmPayload,
          userType: 'bdm',
          created_by_role: creatorRole
        }
      });

      if (error) {
        console.error('Error creating BDM:', error);
        const ctx = (error as any)?.context;
        const serverMsg = typeof ctx === 'object' ? (ctx?.error || ctx?.message) : null;
        toast.error(serverMsg || error.message || 'Failed to create BDM');
        return;
      }

      // Update tbl_login.uniqueCode with the generated bdm_code
      if (data && data.login_id && data.bdm_code) {
        const { error: updateError } = await supabase
          .from('tbl_login')
          .update({ uniqueCode: data.bdm_code })
          .eq('id', data.login_id);
        
        if (updateError) {
          console.error('Error updating uniqueCode:', updateError);
        }
      }

      // Send welcome email
      try {
        const { error: emailError } = await supabase.functions.invoke('send-welcome-email', {
          body: {
            email: newBdmData.email,
            username: newBdmData.email,
            password: randomPassword,
            role: 'BDM',
            code: data?.bdm_code || '',
            phone: newBdmData.phone,
            name: newBdmData.fullName
          }
        });

        if (emailError) {
          console.error('Error sending welcome email:', emailError);
          toast.error('BDM created but failed to send welcome email');
        } else {
          toast.success('BDM created successfully! Welcome email sent.');
        }
      } catch (emailErr) {
        console.error('Email send error:', emailErr);
        toast.success('BDM created successfully but email notification failed');
      }

      setIsAddBdmDialogOpen(false);
      setNewBdmData(initialBdmData);
      setFormErrors({});
      setOpenReferringBdm(false); // Reset referring BDM dropdown state
      await fetchBdmData();
      await fetchExistingBdms();

    } catch (error: any) {
      console.error('Error in handleAddBdm:', error);
      toast.error(error.message || 'Failed to create BDM');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEditBdm = async (bdm: BdmData) => {
    // Fetch complete BDM details from database
    const { data: bdmDetails, error } = await supabase
      .from('tbl_bdm_details')
      .select('*')
      .eq('login_id', bdm.login_id)
      .single();

    if (error) {
      console.error('Error fetching BDM details for edit:', error);
      toast.error('Failed to load BDM details');
      return;
    }

    setEditingBdm(bdm);
    setNewBdmData({
      fullName: bdm.name,
      email: bdm.email,
      phone: bdm.phone,
      password: '',
      code: bdm.code,
      currentLabel: bdm.currentLabel,
      referredBy: bdm.referred_by?.toString() || '',
      accountNumber: bdmDetails.bdm_bank_account || '',
      bankName: bdmDetails.bdm_bank_name || '',
      branch: bdmDetails.bdm_branch || '',
      ifsc: bdmDetails.bdm_ifsc_code || '',
      pan: bdmDetails.bdm_pan || '',
      aadhar: (bdmDetails as any).bdm_aadhar || '',
      fullAddress: bdmDetails.bdm_address || '',
      pinCode: (bdmDetails as any).pincode || '',
      city: (bdmDetails as any).city || '',
      state: (bdmDetails as any).state || '',
      dateOfBirth: bdmDetails.bdm_dob_new ? new Date(bdmDetails.bdm_dob_new) : undefined,
      gender: bdmDetails.bdm_gender_new || bdmDetails.bdm_gender || '',
      alternateMobile: bdmDetails.bdm_mobile_number_2_new || bdmDetails.bdm_mobile_number_2 || '',
      maritalStatus: bdmDetails.bdm_marital_status_new || bdmDetails.bdm_marital_status || '',
      motherName: bdmDetails.bdm_mother_name_new || bdmDetails.bdm_mother_name || '',
      spouseName: bdmDetails.bdm_spouse_name_new || '',
      nomineeName: bdmDetails.bdm_nominee_new || bdmDetails.bdm_nominee || '',
      nomineeRelationship: bdmDetails.bdm_nominee_relationship || '',
      nomineeAge: (bdmDetails as any).bdm_nominee_age?.toString() || '',
      agreeToConditions: true // Already agreed when created
    });
    setIsEditBdmDialogOpen(true);
  };

  const handleUpdateBdm = async () => {
    if (!validateForm() || !editingBdm) return;

    setIsSubmitting(true);

    const hasCodeChanged = editingBdm.code !== newBdmData.code;

    if (hasCodeChanged) {
      setCodeChangeConfirmation({
        bdm: editingBdm,
        oldCode: editingBdm.code,
        newCode: newBdmData.code
      });
      setIsSubmitting(false);
      return;
    }

    await performBdmUpdate();
  };

  const performBdmUpdate = async () => {
    if (!editingBdm) return;

    if (!isSubmitting) setIsSubmitting(true);

    try {
      const referredByValue = userRole === 'bdm' && currentBdmInfo 
        ? currentBdmInfo.login_id 
        : (newBdmData.referredBy && newBdmData.referredBy !== '0' ? parseInt(newBdmData.referredBy) : null);

      // Update tbl_bdm_details
      const bdmUpdateData = {
        bdm_name: newBdmData.fullName,
        bdm_email_id: newBdmData.email,
        bdm_mobile_number: newBdmData.phone,
        bdm_code: newBdmData.code,
        bdm_current_label: newBdmData.currentLabel,
        bdm_reff_id: referredByValue?.toString() || null,
        bdm_bank_account: newBdmData.accountNumber || null,
        bdm_bank_name: newBdmData.bankName || null,
        bdm_branch: newBdmData.branch || null,
        bdm_ifsc_code: newBdmData.ifsc || null,
        bdm_pan: newBdmData.pan || null,
        bdm_address: newBdmData.fullAddress || null,
        pincode: newBdmData.pinCode || null,
        bdm_dob_new: newBdmData.dateOfBirth ? newBdmData.dateOfBirth.toISOString().split('T')[0] : null,
        bdm_gender_new: newBdmData.gender || null,
        bdm_mobile_number_2_new: newBdmData.alternateMobile || null,
        bdm_marital_status_new: newBdmData.maritalStatus || null,
        bdm_mother_name_new: newBdmData.motherName || null,
        bdm_spouse_name_new: newBdmData.spouseName || null,
        bdm_nominee_new: newBdmData.nomineeName || null,
        bdm_nominee_relationship: newBdmData.nomineeRelationship || null,
        bdm_nominee_age: newBdmData.nomineeAge ? parseInt(newBdmData.nomineeAge) : null,
      };

      const { error: bdmError } = await supabase
        .from('tbl_bdm_details')
        .update(bdmUpdateData)
        .eq('login_id', editingBdm.login_id);

      if (bdmError) {
        console.error('Error updating BDM details:', bdmError);
        toast.error('Failed to update BDM details');
        setIsSubmitting(false);
        return;
      }

      // Update tbl_login (including password if provided)
      const loginUpdateData: any = { username: newBdmData.email };
      
      if (adminPassword && adminPassword.length >= 6) {
        const { data: hashedPassword, error: hashError } = await supabase.rpc(
          'hash_password_string',
          { plain_password: adminPassword }
        );

        if (hashError) {
          console.error('Error hashing password:', hashError);
          toast.error('Failed to hash password');
          setIsSubmitting(false);
          return;
        }

        loginUpdateData.password = hashedPassword;
      }

      const { error: loginError } = await supabase
        .from('tbl_login')
        .update(loginUpdateData)
        .eq('id', editingBdm.login_id);

      if (loginError) {
        console.error('Error updating login email:', loginError);
        toast.error('Failed to update login email');
        setIsSubmitting(false);
        return;
      }

      if (editingBdm.code !== newBdmData.code) {
        await updateRelatedData(editingBdm.code, newBdmData.code);
      }

      toast.success('BDM updated successfully!');
      setIsEditBdmDialogOpen(false);
      setEditingBdm(null);
      setNewBdmData(initialBdmData);
      setFormErrors({});
      setAdminPassword('');
      setCodeChangeConfirmation(null);
      await fetchBdmData();
      await fetchExistingBdms();

    } catch (error: any) {
      console.error('Error in performBdmUpdate:', error);
      toast.error(error.message || 'Failed to update BDM');
    } finally {
      setIsSubmitting(false);
    }
  };

  const updateRelatedData = async (oldCode: string, newCode: string) => {
    try {
      const { error: coachError } = await supabase
        .from('tbl_coach_details')
        .update({ bdm_reff_code: newCode })
        .eq('bdm_reff_code', oldCode);

      if (coachError) {
        console.error('Error updating coaches:', coachError);
      }

      const { error: customerError } = await supabase
        .from('tbl_customer')
        .update({ bdm_code: newCode })
        .eq('bdm_code', oldCode);

      if (customerError) {
        console.error('Error updating customers:', customerError);
      }

      console.log(`Updated related data from ${oldCode} to ${newCode}`);
    } catch (error) {
      console.error('Error updating related data:', error);
    }
  };

  const handleDeleteBdm = async () => {
    if (!showDeleteConfirmation) return;

    try {
      const { error } = await (supabase as any)
        .from('bdm_data')
        .delete()
        .eq('login_id', showDeleteConfirmation.login_id);

      if (error) {
        console.error('Error deleting BDM:', error);
        toast.error('Failed to delete BDM');
        return;
      }

      toast.success('BDM deleted successfully!');
      setShowDeleteConfirmation(null);
      await fetchBdmData();
      await fetchExistingBdms();

    } catch (error: any) {
      console.error('Error in handleDeleteBdm:', error);
      toast.error(error.message || 'Failed to delete BDM');
    }
  };

  const handleBlockUnblockBdm = (bdm: BdmData, action: 'block' | 'unblock') => {
    setBlockConfirmation({ bdm, action });
  };

  const confirmBlockUnblockBdm = async () => {
    if (!blockConfirmation) return;

    try {
      const newStatus = blockConfirmation.action === 'block' ? 0 : 1;

      // Update status in tbl_login table
      const { error: loginError } = await supabase
        .from('tbl_login')
        .update({ blocked_status: newStatus === 0 ? 1 : 0 })
        .eq('id', blockConfirmation.bdm.login_id);

      if (loginError) {
        console.error('Error updating login status:', loginError);
        toast.error(`Failed to ${blockConfirmation.action} BDM`);
        return;
      }

      // Update status in tbl_bdm_details table
      const { error: bdmError } = await supabase
        .from('tbl_bdm_details')
        .update({ status: newStatus })
        .eq('login_id', blockConfirmation.bdm.login_id);

      if (bdmError) {
        console.error('Error updating BDM details status:', bdmError);
        toast.error(`Failed to ${blockConfirmation.action} BDM`);
        return;
      }

      toast.success(`BDM ${blockConfirmation.action}ed successfully!`);
      setBlockConfirmation(null);
      await fetchBdmData();

    } catch (error: any) {
      console.error('Error in confirmBlockUnblockBdm:', error);
      toast.error(error.message || `Failed to ${blockConfirmation?.action} BDM`);
    }
  };

  const handleAddBdmDialogChange = (open: boolean) => {
    setIsAddBdmDialogOpen(open);
    if (open) {
      // Reset form and dropdown state when opening
      setNewBdmData(initialBdmData);
      setFormErrors({});
      setOpenReferringBdm(false);
      
      // Prefill referring BDM for BDM users and disable selection in UI
      if (userRole === 'bdm' && currentBdmInfo) {
        console.log('[BDM] Opening Add dialog. Prefilling referredBy with:', currentBdmInfo);
        setNewBdmData(prev => ({ ...prev, referredBy: currentBdmInfo.login_id.toString() }));
      } else {
        console.log('[BDM] Opening Add dialog. No currentBdmInfo or role not bdm.', { userRole, currentBdmInfo });
      }
    } else {
      setNewBdmData(initialBdmData);
      setFormErrors({});
      setOpenReferringBdm(false);
    }
  };

  const handleEditBdmDialogChange = (open: boolean) => {
    setIsEditBdmDialogOpen(open);
    if (!open) {
      setEditingBdm(null);
      setNewBdmData(initialBdmData);
      setFormErrors({});
      setAdminPassword('');
    }
  };

  const exportToExcel = () => {
    try {
      const exportData = bdmData.map(bdm => ({
        'BDM Code': bdm.code,
        'Name': bdm.name,
        'Email': bdm.email,
        'Phone': bdm.phone,
        'Current Label': bdm.currentLabel,
        'Monthly Sales': `₹${bdm.monthlySales.toLocaleString()}`,
        'Direct Coaches': bdm.totalDirectCoaches,
        'Team Coaches': bdm.totalTeamCoaches,
        'Direct Customers': bdm.totalDirectCustomers,
        'Team Customers': bdm.totalTeamCustomers,
        'Total Uploads': bdm.totalUploadCount,
        'Total Earnings': `₹${bdm.totalEarnings.toLocaleString()}`,
        'Status': bdm.bdmStatus,
        'Last Login': bdm.lastLogin || 'Never',
        'Created Date': bdm.created_at ? new Date(bdm.created_at).toLocaleDateString() : 'N/A',
        'Account Number': bdm.account_number || 'N/A',
        'Bank Name': bdm.bank_name || 'N/A',
        'Branch': bdm.branch || 'N/A',
        'IFSC': bdm.ifsc || 'N/A',
        'PAN': bdm.pan || 'N/A',
        'Aadhar': bdm.aadhar || 'N/A',
        'Address': bdm.full_address || 'N/A',
        'Pin Code': bdm.pin_code || 'N/A',
        'City': bdm.city || 'N/A',
        'State': bdm.state || 'N/A'
      }));

      const ws = XLSX.utils.json_to_sheet(exportData);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "BDM Data");
      XLSX.writeFile(wb, `bdm-data-${new Date().toISOString().split('T')[0]}.xlsx`);
      
      toast.success('BDM data exported successfully!');
    } catch (error) {
      console.error('Error exporting data:', error);
      toast.error('Failed to export data');
    }
  };

  const openProfile = (bdm: BdmData) => {
    setSelectedBdmProfile(bdm);
  };

  const handleBackToList = () => {
    setSelectedBdmProfile(null);
  };

  const openEditDialog = (bdm: BdmData) => {
    setSelectedBdmProfile(null);
    handleEditBdm(bdm);
  };

  const filteredBdmData = bdmData.filter(bdm =>
    bdm.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    bdm.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
    bdm.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
    bdm.phone.includes(searchTerm)
  );

  // Filter based on active tab
  const tabFilteredData = filteredBdmData.filter(bdm => {
    if (activeTab === 'active') {
      return bdm.bdmStatus === 'active';
    } else if (activeTab === 'blocked') {
      return bdm.bdmStatus === 'blocked';
    } else if (activeTab === 'pending') {
      return bdm.bdmStatus === 'pending';
    }
    return true;
  });

  // Sort the filtered data
  const sortedBdmData = [...tabFilteredData].sort((a, b) => {
    if (sortOrder === 'recent') {
      return new Date(b.created_at || '').getTime() - new Date(a.created_at || '').getTime();
    } else {
      return a.name.localeCompare(b.name);
    }
  });

  const totalPages = Math.ceil(sortedBdmData.length / itemsPerPage);
  const getPaginatedData = () => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return sortedBdmData.slice(startIndex, startIndex + itemsPerPage);
  };

  if (selectedBdmProfile) {
    return (
      <BdmProfile 
        bdm={{
          name: selectedBdmProfile.name,
          id: selectedBdmProfile.code,
          coaches: selectedBdmProfile.totalDirectCoaches ?? 0,
          revenue: `${selectedBdmProfile.totalEarnings ?? 0}`,
          status: selectedBdmProfile.bdmStatus === 'active' ? 'Active' : 'Blocked',
          email: selectedBdmProfile.email,
          phone: selectedBdmProfile.phone,
          joinDate: selectedBdmProfile.created_at ?? '',
          totalCustomers: selectedBdmProfile.totalDirectCustomers ?? 0,
          rank: selectedBdmProfile.currentLabel ?? 'Bronze',
          login_id: selectedBdmProfile.login_id,
        } as any}
        onClose={handleBackToList}
      />
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between space-y-4 sm:space-y-0">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-gray-900">
            {userRole === 'bdm' ? 'BDM Management (Referred by You)' : 'BDM Management'}
          </h2>
          <p className="text-sm sm:text-base text-gray-600 mt-1">
            {userRole === 'bdm' 
              ? 'Manage BDMs that you have referred to the system' 
              : 'Monitor BDM performance and team management'
            }
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="flex gap-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
              <Input
                placeholder="Search BDMs..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 w-64"
              />
            </div>
            <Select value={sortOrder} onValueChange={(value: 'alphabetic' | 'recent') => setSortOrder(value)}>
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="alphabetic">A-Z</SelectItem>
                <SelectItem value="recent">Recent</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex gap-2">
            <Button 
              onClick={() => setIsAddBdmDialogOpen(true)} 
              variant="default"
              title="Add a new Business Development Manager to the system"
            >
              <Plus className="w-4 h-4 mr-2" />
              Add New BDM
            </Button>
            <Button 
              onClick={exportToExcel} 
              variant="outline"
              title="Export BDM data to Excel spreadsheet"
            >
              <Download className="w-4 h-4 mr-2" />
              Export
            </Button>
          </div>
        </div>
      </div>

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center space-x-2">
              <Users className="h-8 w-8 text-blue-500" />
              <div>
                <p className="text-sm font-medium text-gray-600">Total BDMs</p>
                <p className="text-2xl font-bold">{bdmData.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center space-x-2">
              <UserCheck className="h-8 w-8 text-green-500" />
              <div>
                <p className="text-sm font-medium text-gray-600">Active BDMs</p>
                <p className="text-2xl font-bold">{bdmData.filter(bdm => bdm.bdmStatus === 'active').length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center space-x-2">
              <UserX className="h-8 w-8 text-red-500" />
              <div>
                <p className="text-sm font-medium text-gray-600">Blocked BDMs</p>
                <p className="text-2xl font-bold">{bdmData.filter(bdm => bdm.bdmStatus === 'blocked').length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabbed Table View */}
      <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as 'active' | 'blocked' | 'pending')}>
        <TabsList className="grid w-full max-w-2xl grid-cols-3">
          <TabsTrigger value="active">
            Active BDMs ({bdmData.filter(b => b.bdmStatus === 'active').length})
          </TabsTrigger>
          <TabsTrigger value="pending">
            Pending BDMs ({bdmData.filter(b => b.bdmStatus === 'pending').length})
          </TabsTrigger>
          <TabsTrigger value="blocked">
            Blocked BDMs ({bdmData.filter(b => b.bdmStatus === 'blocked').length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="active">
          <Card>
            <CardHeader>
              <CardTitle>Active BDMs</CardTitle>
              <CardDescription>
                {userRole === 'bdm' 
                  ? 'Active BDMs you have referred to the system'
                  : 'All active BDMs in the system'
                }
              </CardDescription>
            </CardHeader>
            <CardContent>
              {tabFilteredData.length === 0 ? (
            <div className="text-center py-8">
              <Users className="w-16 h-16 text-gray-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">
                {userRole === 'bdm' ? 'No BDMs referred yet' : 'No BDMs found'}
              </h3>
              <p className="text-gray-500 mb-4">
                {userRole === 'bdm' 
                  ? 'You haven\'t referred any BDMs to the system yet. Click "Add New BDM" to get started.' 
                  : 'No BDM data available at the moment.'
                }
              </p>
              {searchTerm && filteredBdmData.length === 0 && bdmData.length > 0 && (
                <p className="text-gray-500 text-sm mt-2">
                  No BDMs found matching "{searchTerm}"
                </p>
              )}
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Code</TableHead>
                    <TableHead>Monthly Sales</TableHead>
                    <TableHead>Label</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {getPaginatedData().map((bdm) => (
                    <TableRow key={bdm.login_id}>
                      <TableCell className="font-medium">{bdm.name}</TableCell>
                      <TableCell>{bdm.email}</TableCell>
                      <TableCell>{bdm.phone}</TableCell>
                      <TableCell>
                        <CodeWithCopy code={bdm.code} />
                      </TableCell>
                      <TableCell className="font-semibold">
                        ₹{bdm.monthlySales.toLocaleString('en-IN')}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-xs">
                          {bdm.currentLabel}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={
                          bdm.bdmStatus === 'active' ? 'default' : 
                          bdm.bdmStatus === 'pending' ? 'secondary' : 
                          'destructive'
                        }>
                          {bdm.bdmStatus}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setSelectedBdmProfile(bdm)}
                          >
                            <Eye className="w-4 h-4" />
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleEditBdm(bdm)}
                          >
                            <Edit className="w-4 h-4" />
                          </Button>
                          {userRole !== 'bdm' && (
                            <Button
                              size="sm"
                              variant={bdm.bdmStatus === 'active' ? 'destructive' : 'default'}
                              onClick={() => setBlockConfirmation({ bdm, action: bdm.bdmStatus === 'active' ? 'block' : 'unblock' })}
                            >
                              {bdm.bdmStatus === 'active' ? <UserX className="w-4 h-4" /> : <UserCheck className="w-4 h-4" />}
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex justify-center mt-6">
                  <Pagination>
                    <PaginationContent>
                      {currentPage > 1 && (
                        <PaginationItem>
                          <PaginationPrevious 
                            onClick={() => setCurrentPage(currentPage - 1)}
                            className="cursor-pointer"
                          />
                        </PaginationItem>
                      )}
                      
                      {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                        <PaginationItem key={page}>
                          <PaginationLink
                            onClick={() => setCurrentPage(page)}
                            isActive={currentPage === page}
                            className="cursor-pointer"
                          >
                            {page}
                          </PaginationLink>
                        </PaginationItem>
                      ))}
                      
                      {currentPage < totalPages && (
                        <PaginationItem>
                          <PaginationNext 
                            onClick={() => setCurrentPage(currentPage + 1)}
                            className="cursor-pointer"
                          />
                        </PaginationItem>
                      )}
                    </PaginationContent>
                  </Pagination>
                </div>
              )}
            </>
          )}
        </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="pending">
          <Card>
            <CardHeader>
              <CardTitle>Pending BDMs</CardTitle>
              <CardDescription>
                BDMs awaiting approval. Status column is hidden in this view.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {tabFilteredData.length === 0 ? (
                <div className="text-center py-8">
                  <Users className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                  <h3 className="text-lg font-medium text-gray-900 mb-2">No Pending BDMs</h3>
                  <p className="text-gray-500">There are no BDMs with approval_status = pending.</p>
                </div>
              ) : (
                <>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Email</TableHead>
                        <TableHead>Phone</TableHead>
                        <TableHead>Code</TableHead>
                        <TableHead>Monthly Sales</TableHead>
                        <TableHead>Label</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {getPaginatedData().map((bdm) => (
                        <TableRow key={bdm.login_id}>
                          <TableCell className="font-medium">{bdm.name}</TableCell>
                          <TableCell>{bdm.email}</TableCell>
                          <TableCell>{bdm.phone}</TableCell>
                          <TableCell>
                            <CodeWithCopy code={bdm.code} />
                          </TableCell>
                          <TableCell className="font-semibold">
                            ₹{bdm.monthlySales.toLocaleString('en-IN')}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className="text-xs">
                              {bdm.currentLabel}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <div className="flex gap-1">
                              <Button size="sm" variant="outline" onClick={() => setSelectedBdmProfile(bdm)}>
                                <Eye className="w-4 h-4" />
                              </Button>
                              <Button size="sm" variant="outline" onClick={() => handleEditBdm(bdm)}>
                                <Edit className="w-4 h-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>

                  {/* Pagination */}
                  {totalPages > 1 && (
                    <div className="flex justify-center mt-6">
                      <Pagination>
                        <PaginationContent>
                          {currentPage > 1 && (
                            <PaginationItem>
                              <PaginationPrevious onClick={() => setCurrentPage(currentPage - 1)} className="cursor-pointer" />
                            </PaginationItem>
                          )}

                          {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                            <PaginationItem key={page}>
                              <PaginationLink onClick={() => setCurrentPage(page)} isActive={currentPage === page} className="cursor-pointer">
                                {page}
                              </PaginationLink>
                            </PaginationItem>
                          ))}

                          {currentPage < totalPages && (
                            <PaginationItem>
                              <PaginationNext onClick={() => setCurrentPage(currentPage + 1)} className="cursor-pointer" />
                            </PaginationItem>
                          )}
                        </PaginationContent>
                      </Pagination>
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="blocked">
          <Card>
            <CardHeader>
              <CardTitle>Blocked BDMs</CardTitle>
              <CardDescription>
                BDMs that have been blocked from the system
              </CardDescription>
            </CardHeader>
            <CardContent>
              {tabFilteredData.length === 0 ? (
                <div className="text-center py-8">
                  <UserX className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                  <h3 className="text-lg font-medium text-gray-900 mb-2">No Blocked BDMs</h3>
                  <p className="text-gray-500">There are no blocked BDMs at the moment.</p>
                </div>
              ) : (
                <>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Email</TableHead>
                        <TableHead>Phone</TableHead>
                        <TableHead>Code</TableHead>
                        <TableHead>Monthly Sales</TableHead>
                        <TableHead>Label</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {getPaginatedData().map((bdm) => (
                        <TableRow key={bdm.login_id}>
                          <TableCell className="font-medium">{bdm.name}</TableCell>
                          <TableCell>{bdm.email}</TableCell>
                          <TableCell>{bdm.phone}</TableCell>
                          <TableCell>
                            <CodeWithCopy code={bdm.code} />
                          </TableCell>
                          <TableCell className="font-semibold">
                            ₹{bdm.monthlySales.toLocaleString('en-IN')}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className="text-xs">
                              {bdm.currentLabel}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <div className="flex gap-1">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setSelectedBdmProfile(bdm)}
                              >
                                <Eye className="w-4 h-4" />
                              </Button>
                              {userRole !== 'bdm' && (
                                <Button
                                  size="sm"
                                  variant="default"
                                  onClick={() => setBlockConfirmation({ bdm, action: 'unblock' })}
                                  title="Unblock this BDM"
                                >
                                  <UserCheck className="w-4 h-4 mr-1" />
                                  Unblock
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>

                  {/* Pagination */}
                  {totalPages > 1 && (
                    <div className="flex justify-center mt-6">
                      <Pagination>
                        <PaginationContent>
                          {currentPage > 1 && (
                            <PaginationItem>
                              <PaginationPrevious 
                                onClick={() => setCurrentPage(currentPage - 1)}
                                className="cursor-pointer"
                              />
                            </PaginationItem>
                          )}
                          
                          {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                            <PaginationItem key={page}>
                              <PaginationLink
                                onClick={() => setCurrentPage(page)}
                                isActive={currentPage === page}
                                className="cursor-pointer"
                              >
                                {page}
                              </PaginationLink>
                            </PaginationItem>
                          ))}
                          
                          {currentPage < totalPages && (
                            <PaginationItem>
                              <PaginationNext 
                                onClick={() => setCurrentPage(currentPage + 1)}
                                className="cursor-pointer"
                              />
                            </PaginationItem>
                          )}
                        </PaginationContent>
                      </Pagination>
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Add BDM Dialog */}
      <Dialog open={isAddBdmDialogOpen} onOpenChange={handleAddBdmDialogChange}>
        <DialogContent className="sm:max-w-[600px] max-h-[80vh] overflow-y-auto w-[95vw] max-w-[95vw] sm:w-full sm:max-w-[600px]">
          <DialogHeader>
            <DialogTitle>Add New BDM</DialogTitle>
            <DialogDescription>
              Enter the details for the new BDM. Please fill all required fields marked with *.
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
                  value={newBdmData.fullName}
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
                  value={newBdmData.email}
                  onChange={(e) => handleInputChange('email', e.target.value)}
                  placeholder="Enter email address"
                  className={formErrors.email ? "border-red-500" : ""}
                />
                {formErrors.email && <span className="text-red-500 text-sm">{formErrors.email}</span>}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="phone">Phone Number *</Label>
                <Input
                  id="phone"
                  value={newBdmData.phone}
                  onChange={(e) => handleInputChange('phone', e.target.value)}
                  placeholder="Enter phone number"
                  className={formErrors.phone ? "border-red-500" : ""}
                />
                {formErrors.phone && <span className="text-red-500 text-sm">{formErrors.phone}</span>}
              </div>
              <div className="grid gap-2">
                <Label htmlFor="alternateMobile">Alternate Mobile</Label>
                <Input
                  id="alternateMobile"
                  value={newBdmData.alternateMobile}
                  onChange={(e) => handleInputChange('alternateMobile', e.target.value)}
                  placeholder="Enter alternate mobile"
                />
              </div>
            </div>

            {/* Address */}
            <div className="grid gap-2">
              <Label htmlFor="fullAddress">Address</Label>
              <Textarea
                id="fullAddress"
                value={newBdmData.fullAddress}
                onChange={(e) => handleInputChange('fullAddress', e.target.value)}
                placeholder="Enter full address"
                rows={3}
              />
            </div>

            {/* Pincode */}
            <div className="grid gap-2">
              <Label htmlFor="pinCode">Pincode</Label>
              <Input
                id="pinCode"
                value={newBdmData.pinCode}
                onChange={(e) => handleInputChange('pinCode', e.target.value)}
                placeholder="Enter pincode"
              />
            </div>

            {/* State */}
            <div className="grid gap-2">
              <Label htmlFor="branch">State *</Label>
              <Select value={newBdmData.branch} onValueChange={(value) => handleInputChange('branch', value)}>
                <SelectTrigger className={formErrors.branch ? "border-red-500" : ""}>
                  <SelectValue placeholder="Select state" />
                </SelectTrigger>
                <SelectContent className="bg-background border shadow-lg">
                  {branches.map((branch) => (
                    <SelectItem key={branch.id} value={branch.branch_name}>
                      {branch.branch_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {formErrors.branch && <span className="text-red-500 text-sm">{formErrors.branch}</span>}
            </div>

            {/* Date of Birth */}
            <div className="grid gap-2">
              <Label htmlFor="dateOfBirth">Date of Birth * (YYYY-MM-DD)</Label>
              <Input
                id="dateOfBirth"
                type="text"
                placeholder="YYYY-MM-DD (e.g., 1990-01-15)"
                value={newBdmData.dateOfBirth ? newBdmData.dateOfBirth.toISOString().split('T')[0] : ''}
                onChange={(e) => handleInputChange('dateOfBirth', e.target.value ? new Date(e.target.value) : undefined)}
                className={formErrors.dateOfBirth ? "border-red-500" : ""}
                pattern="\d{4}-\d{2}-\d{2}"
              />
              {formErrors.dateOfBirth && <span className="text-red-500 text-sm">{formErrors.dateOfBirth}</span>}
            </div>

            {/* Gender */}
            <div className="grid gap-2">
              <Label>Gender *</Label>
              <RadioGroup
                value={newBdmData.gender}
                onValueChange={(value) => handleInputChange('gender', value)}
                className="flex flex-row space-x-4"
              >
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="male" id="male" />
                  <Label htmlFor="male">Male</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="female" id="female" />
                  <Label htmlFor="female">Female</Label>
                </div>
              </RadioGroup>
              {formErrors.gender && <span className="text-red-500 text-sm">{formErrors.gender}</span>}
            </div>

            {/* Marital Status */}
            <div className="grid gap-2">
              <Label>Marital Status *</Label>
              <RadioGroup
                value={newBdmData.maritalStatus}
                onValueChange={(value) => handleInputChange('maritalStatus', value)}
                className="flex flex-row space-x-4"
              >
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="married" id="married" />
                  <Label htmlFor="married">Married</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="unmarried" id="unmarried" />
                  <Label htmlFor="unmarried">Unmarried</Label>
                </div>
              </RadioGroup>
              {formErrors.maritalStatus && <span className="text-red-500 text-sm">{formErrors.maritalStatus}</span>}
            </div>

            {/* Mother Name */}
            <div className="grid gap-2">
              <Label htmlFor="motherName">Mother's Name *</Label>
              <Input
                id="motherName"
                value={newBdmData.motherName}
                onChange={(e) => handleInputChange('motherName', e.target.value)}
                placeholder="Enter mother's name"
                className={formErrors.motherName ? "border-red-500" : ""}
              />
              {formErrors.motherName && <span className="text-red-500 text-sm">{formErrors.motherName}</span>}
            </div>

              {/* Spouse Name */}
              <div className="grid gap-2">
                <Label htmlFor="spouseName">Spouse's Name</Label>
                <Input
                  id="spouseName"
                  value={newBdmData.spouseName}
                  onChange={(e) => handleInputChange('spouseName', e.target.value)}
                  placeholder="Enter spouse's name"
                />
              </div>
              </div>
            </div>

            {/* Nominee Details Section */}
            <div className="space-y-4 animate-fade-in">
              <div className="bg-gradient-to-r from-violet-500/20 via-violet-500/10 to-transparent rounded-lg p-3 border-l-4 border-violet-500">
                <h3 className="text-lg font-bold text-violet-600 dark:text-violet-400">Nominee Details</h3>
              </div>
              <div className="bg-muted/30 rounded-lg p-4 space-y-4 border border-border/50">

            {/* Nominee Name */}
            <div className="grid gap-2">
              <Label htmlFor="nomineeName">Nominee Name *</Label>
              <Input
                id="nomineeName"
                value={newBdmData.nomineeName}
                onChange={(e) => handleInputChange('nomineeName', e.target.value)}
                placeholder="Enter nominee name"
                className={formErrors.nomineeName ? "border-red-500" : ""}
              />
              {formErrors.nomineeName && <span className="text-red-500 text-sm">{formErrors.nomineeName}</span>}
            </div>

            {/* Nominee Age */}
            <div className="grid gap-2">
              <Label htmlFor="nomineeAge">Nominee Age</Label>
              <Input
                id="nomineeAge"
                type="number"
                value={newBdmData.nomineeAge}
                onChange={(e) => handleInputChange('nomineeAge', e.target.value)}
                placeholder="Enter nominee age"
              />
            </div>

              {/* Nominee Relationship */}
              <div className="grid gap-2">
                <Label htmlFor="nomineeRelationship">Nominee Relationship *</Label>
                <Input
                  id="nomineeRelationship"
                  value={newBdmData.nomineeRelationship}
                  onChange={(e) => handleInputChange('nomineeRelationship', e.target.value)}
                  placeholder="Enter relationship"
                  className={formErrors.nomineeRelationship ? "border-red-500" : ""}
                />
                {formErrors.nomineeRelationship && <span className="text-red-500 text-sm">{formErrors.nomineeRelationship}</span>}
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
                <Label htmlFor="accountNumber">Account Number</Label>
                <Input
                  id="accountNumber"
                  value={newBdmData.accountNumber}
                  onChange={(e) => handleInputChange('accountNumber', e.target.value)}
                  placeholder="Enter account number"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="bankName">Bank Name</Label>
                <Input
                  id="bankName"
                  value={newBdmData.bankName}
                  onChange={(e) => handleInputChange('bankName', e.target.value)}
                  placeholder="Enter bank name"
                />
              </div>
            </div>

              <div className="grid gap-2">
                <Label htmlFor="ifsc">IFSC Code</Label>
                <Input
                  id="ifsc"
                  value={newBdmData.ifsc}
                  onChange={(e) => handleInputChange('ifsc', e.target.value)}
                  placeholder="Enter IFSC code"
                />
              </div>
              
              <div className="grid gap-2">
                <Label htmlFor="pan">PAN *</Label>
                <Input
                  id="pan"
                  value={newBdmData.pan}
                  onChange={(e) => handleInputChange('pan', e.target.value)}
                  placeholder="Enter PAN number"
                  className={formErrors.pan ? "border-red-500" : ""}
                />
                {formErrors.pan && <span className="text-red-500 text-sm">{formErrors.pan}</span>}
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
                <Label htmlFor="currentLabel">Current Label</Label>
                <Select 
                  value={newBdmData.currentLabel || 'bdm'} 
                  onValueChange={(value) => handleInputChange('currentLabel', value)}
                  disabled={userRole === 'bdm'}
                >
                  <SelectTrigger disabled={userRole === 'bdm'} className={userRole === 'bdm' ? "bg-muted" : ""}>
                    <SelectValue placeholder="Select current label" />
                  </SelectTrigger>
                  <SelectContent>
                    {labels.map((label) => (
                      <SelectItem key={label} value={label}>
                        {label.toUpperCase()}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="code">BDM Code</Label>
                <Input
                  id="code"
                  value="Will be generated automatically"
                  disabled
                  className="bg-muted"
                />
                <p className="text-xs text-muted-foreground">
                  Code will be generated when you submit the form based on selected branch
                </p>
              </div>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="referredBy">Referring BDM Code *</Label>
              {userRole === '' ? (
                <Input value="Loading..." disabled className="bg-gray-100" />
              ) : (
                <Popover 
                  open={openReferringBdm} 
                  onOpenChange={(open) => {
                    setOpenReferringBdm(open);
                    if (!open) {
                      setBdmSearchTerm('');
                      setFilteredBdms(existingBdms);
                    }
                  }}
                >
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      role="combobox"
                      aria-expanded={openReferringBdm}
                      className={cn(
                        "w-full justify-between",
                        formErrors.referredBy && "border-red-500"
                      )}
                    >
                      {newBdmData.referredBy
                        ? existingBdms.find((bdm) => bdm.login_id.toString() === newBdmData.referredBy)?.name
                        : "Select referring BDM"}
                      <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-full p-0">
                    <Command shouldFilter={false}>
                      <CommandInput 
                        placeholder="Search by name or code..." 
                        value={bdmSearchTerm}
                        onValueChange={(search) => {
                          setBdmSearchTerm(search);
                          const searchLower = search.toLowerCase();
                          const filtered = existingBdms.filter(bdm => 
                            bdm.name.toLowerCase().includes(searchLower) ||
                            (bdm.code && bdm.code.toLowerCase().includes(searchLower))
                          );
                          setFilteredBdms(filtered);
                        }}
                      />
                      <CommandList>
                        <CommandEmpty>No BDM found.</CommandEmpty>
                        <CommandGroup>
                          {filteredBdms.map((bdm) => (
                            <CommandItem
                              key={bdm.login_id}
                              value={bdm.login_id.toString()}
                              onSelect={() => {
                                handleInputChange('referredBy', bdm.login_id.toString());
                                setOpenReferringBdm(false);
                                setBdmSearchTerm('');
                                setFilteredBdms(existingBdms);
                              }}
                            >
                              <Check
                                className={cn(
                                  "mr-2 h-4 w-4",
                                  newBdmData.referredBy === bdm.login_id.toString() ? "opacity-100" : "opacity-0"
                                )}
                              />
                              {bdm.name}
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
              )}
              {formErrors.referredBy && <span className="text-red-500 text-sm">{formErrors.referredBy}</span>}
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
                checked={newBdmData.agreeToConditions}
                onCheckedChange={(checked) => handleInputChange('agreeToConditions', checked as any)}
                className={formErrors.agreeToConditions ? "border-red-500" : ""}
              />
              <Label htmlFor="agreeToConditions" className="text-sm">
                I agree to the terms and conditions *
              </Label>
            </div>
            {formErrors.agreeToConditions && <span className="text-red-500 text-sm">{formErrors.agreeToConditions}</span>}
            </div>
            </div>

          </div>
          <DialogFooter>
            <Button type="submit" onClick={handleAddBdm} disabled={isSubmitting}>
              {isSubmitting ? 'Adding...' : 'Add BDM'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit BDM Dialog */}
      <Dialog open={isEditBdmDialogOpen} onOpenChange={handleEditBdmDialogChange}>
        <DialogContent className="sm:max-w-[600px] max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit BDM</DialogTitle>
            <DialogDescription>
              Update the details for the BDM.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-6 py-4 max-h-[60vh] overflow-y-auto">
            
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
                  value={newBdmData.fullName}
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
                  value={newBdmData.email}
                  onChange={(e) => handleInputChange('email', e.target.value)}
                  placeholder="Enter email address"
                  className={formErrors.email ? "border-red-500" : ""}
                />
                {formErrors.email && <span className="text-red-500 text-sm">{formErrors.email}</span>}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="edit-phone">Phone Number *</Label>
                <Input
                  id="edit-phone"
                  value={newBdmData.phone}
                  onChange={(e) => handleInputChange('phone', e.target.value)}
                  placeholder="Enter phone number"
                  className={formErrors.phone ? "border-red-500" : ""}
                />
                {formErrors.phone && <span className="text-red-500 text-sm">{formErrors.phone}</span>}
              </div>
              <div className="grid gap-2">
                <Label htmlFor="edit-alternateMobile">Alternate Mobile</Label>
                <Input
                  id="edit-alternateMobile"
                  value={newBdmData.alternateMobile}
                  onChange={(e) => handleInputChange('alternateMobile', e.target.value)}
                  placeholder="Enter alternate mobile"
                />
              </div>
            </div>

            {/* Address */}
            <div className="grid gap-2">
              <Label htmlFor="edit-fullAddress">Address</Label>
              <Textarea
                id="edit-fullAddress"
                value={newBdmData.fullAddress}
                onChange={(e) => handleInputChange('fullAddress', e.target.value)}
                placeholder="Enter full address"
                rows={3}
              />
            </div>

            {/* Pincode */}
            <div className="grid gap-2">
              <Label htmlFor="edit-pinCode">Pincode</Label>
              <Input
                id="edit-pinCode"
                value={newBdmData.pinCode}
                onChange={(e) => handleInputChange('pinCode', e.target.value)}
                placeholder="Enter pincode"
              />
            </div>

            {/* State */}
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="edit-branch">State *</Label>
                <Select value={newBdmData.branch} onValueChange={(value) => handleInputChange('branch', value)}>
                  <SelectTrigger className={formErrors.branch ? "border-red-500" : ""}>
                    <SelectValue placeholder="Select state" />
                  </SelectTrigger>
                  <SelectContent className="bg-background border shadow-lg">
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
                <Label htmlFor="edit-ifsc">IFSC Code</Label>
                <Input
                  id="edit-ifsc"
                  value={newBdmData.ifsc}
                  onChange={(e) => handleInputChange('ifsc', e.target.value)}
                  placeholder="Enter IFSC code"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="editDateOfBirth">Date of Birth * (YYYY-MM-DD)</Label>
                <Input
                  id="editDateOfBirth"
                  type="text"
                  placeholder="YYYY-MM-DD (e.g., 1990-01-15)"
                  value={newBdmData.dateOfBirth ? newBdmData.dateOfBirth.toISOString().split('T')[0] : ''}
                  onChange={(e) => handleInputChange('dateOfBirth', e.target.value ? new Date(e.target.value) : undefined)}
                  className={formErrors.dateOfBirth ? "border-red-500" : ""}
                  pattern="\d{4}-\d{2}-\d{2}"
                />
                {formErrors.dateOfBirth && <span className="text-red-500 text-sm">{formErrors.dateOfBirth}</span>}
              </div>
              <div className="grid gap-2">
                <Label>Gender *</Label>
                <RadioGroup
                  value={newBdmData.gender}
                  onValueChange={(value) => handleInputChange('gender', value)}
                  className="flex flex-row space-x-4"
                >
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="male" id="edit-male" />
                    <Label htmlFor="edit-male">Male</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="female" id="edit-female" />
                    <Label htmlFor="edit-female">Female</Label>
                  </div>
                </RadioGroup>
                {formErrors.gender && <span className="text-red-500 text-sm">{formErrors.gender}</span>}
              </div>
            </div>

            <div className="grid gap-2">
              <Label>Marital Status *</Label>
              <RadioGroup
                value={newBdmData.maritalStatus}
                onValueChange={(value) => handleInputChange('maritalStatus', value)}
                className="flex flex-row space-x-4"
              >
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="married" id="edit-married" />
                  <Label htmlFor="edit-married">Married</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="unmarried" id="edit-unmarried" />
                  <Label htmlFor="edit-unmarried">Unmarried</Label>
                </div>
              </RadioGroup>
              {formErrors.maritalStatus && <span className="text-red-500 text-sm">{formErrors.maritalStatus}</span>}
            </div>

            {/* Mother Name */}
            <div className="grid gap-2">
              <Label htmlFor="edit-motherName">Mother's Name *</Label>
              <Input
                id="edit-motherName"
                value={newBdmData.motherName}
                onChange={(e) => handleInputChange('motherName', e.target.value)}
                placeholder="Enter mother's name"
                className={formErrors.motherName ? "border-red-500" : ""}
              />
              {formErrors.motherName && <span className="text-red-500 text-sm">{formErrors.motherName}</span>}
            </div>

            {/* Spouse Name */}
            <div className="grid gap-2">
              <Label htmlFor="edit-spouseName">Spouse's Name</Label>
              <Input
                id="edit-spouseName"
                value={newBdmData.spouseName}
                onChange={(e) => handleInputChange('spouseName', e.target.value)}
                placeholder="Enter spouse's name"
              />
            </div>
            </div>
            </div>

            {/* Nominee Details Section */}
            <div className="space-y-4 animate-fade-in">
              <div className="bg-gradient-to-r from-violet-500/20 via-violet-500/10 to-transparent rounded-lg p-3 border-l-4 border-violet-500">
                <h3 className="text-lg font-bold text-violet-600 dark:text-violet-400">Nominee Details</h3>
              </div>
              <div className="bg-muted/30 rounded-lg p-4 space-y-4 border border-border/50">

            {/* Nominee Name */}
            <div className="grid gap-2">
              <Label htmlFor="edit-nomineeName">Nominee Name *</Label>
              <Input
                id="edit-nomineeName"
                value={newBdmData.nomineeName}
                onChange={(e) => handleInputChange('nomineeName', e.target.value)}
                placeholder="Enter nominee name"
                className={formErrors.nomineeName ? "border-red-500" : ""}
              />
              {formErrors.nomineeName && <span className="text-red-500 text-sm">{formErrors.nomineeName}</span>}
            </div>

            {/* Nominee Age */}
            <div className="grid gap-2">
              <Label htmlFor="edit-nomineeAge">Nominee Age</Label>
              <Input
                id="edit-nomineeAge"
                type="number"
                value={newBdmData.nomineeAge}
                onChange={(e) => handleInputChange('nomineeAge', e.target.value)}
                placeholder="Enter nominee age"
              />
            </div>

            {/* Nominee Relationship */}
            <div className="grid gap-2">
              <Label htmlFor="edit-nomineeRelationship">Nominee Relationship *</Label>
              <Input
                id="edit-nomineeRelationship"
                value={newBdmData.nomineeRelationship}
                onChange={(e) => handleInputChange('nomineeRelationship', e.target.value)}
                placeholder="Enter relationship"
                className={formErrors.nomineeRelationship ? "border-red-500" : ""}
              />
              {formErrors.nomineeRelationship && <span className="text-red-500 text-sm">{formErrors.nomineeRelationship}</span>}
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
                <Label htmlFor="edit-accountNumber">Account Number</Label>
                <Input
                  id="edit-accountNumber"
                  value={newBdmData.accountNumber}
                  onChange={(e) => handleInputChange('accountNumber', e.target.value)}
                  placeholder="Enter account number"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="edit-bankName">Bank Name</Label>
                <Input
                  id="edit-bankName"
                  value={newBdmData.bankName}
                  onChange={(e) => handleInputChange('bankName', e.target.value)}
                  placeholder="Enter bank name"
                />
              </div>
            </div>
            
            <div className="grid gap-2">
              <Label htmlFor="edit-ifsc">IFSC Code</Label>
              <Input
                id="edit-ifsc"
                value={newBdmData.ifsc}
                onChange={(e) => handleInputChange('ifsc', e.target.value)}
                placeholder="Enter IFSC code"
              />
            </div>
            
            <div className="grid gap-2">
              <Label htmlFor="edit-pan">PAN *</Label>
              <Input
                id="edit-pan"
                value={newBdmData.pan}
                onChange={(e) => handleInputChange('pan', e.target.value)}
                placeholder="Enter PAN number"
                className={formErrors.pan ? "border-red-500" : ""}
              />
              {formErrors.pan && <span className="text-red-500 text-sm">{formErrors.pan}</span>}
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
                <Label htmlFor="edit-currentLabel">Current Label</Label>
                <Select value={newBdmData.currentLabel} onValueChange={(value) => handleInputChange('currentLabel', value)}>
                  <SelectTrigger>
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
                <Label htmlFor="edit-code">BDM Code *</Label>
                <Input
                  id="edit-code"
                  value={newBdmData.code}
                  onChange={(e) => handleInputChange('code', e.target.value)}
                  placeholder="Enter BDM code"
                  className={formErrors.code ? "border-red-500" : ""}
                />
                {formErrors.code && <span className="text-red-500 text-sm">{formErrors.code}</span>}
              </div>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="edit-referredBy">Referred By (Optional)</Label>
              {userRole === 'bdm' ? (
                <Input
                  value={currentBdmInfo ? currentBdmInfo.name : 'Your BDM profile not found'}
                  disabled
                  className="bg-gray-100"
                />
              ) : (
                <Select 
                  value={newBdmData.referredBy} 
                  onValueChange={(value) => handleInputChange('referredBy', value)}
                >
                  <SelectTrigger className={formErrors.referredBy ? 'border-red-500' : ''}>
                    <SelectValue placeholder="Select referring BDM (optional)" />
                  </SelectTrigger>
                  <SelectContent className="bg-background border shadow-lg">
                    <SelectItem value="0">None</SelectItem>
                    {existingBdms.map((bdm) => (
                      <SelectItem key={bdm.login_id} value={bdm.login_id.toString()}>
                        {bdm.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            {/* Admin Password Update - Only for Admin/SuperAdmin */}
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
                checked={newBdmData.agreeToConditions}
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
            <Button type="submit" onClick={handleUpdateBdm} disabled={isSubmitting}>
              {isSubmitting ? 'Updating...' : 'Update BDM'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!showDeleteConfirmation} onOpenChange={() => setShowDeleteConfirmation(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete BDM</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete <strong>{showDeleteConfirmation?.name}</strong>? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteBdm} className="bg-red-600 hover:bg-red-700">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* BDM Code Change Confirmation Dialog */}
      <AlertDialog open={!!codeChangeConfirmation} onOpenChange={() => setCodeChangeConfirmation(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm BDM Code Change</AlertDialogTitle>
            <AlertDialogDescription>
              Warning: Changing the BDM code from <strong>{codeChangeConfirmation?.oldCode}</strong> to <strong>{codeChangeConfirmation?.newCode}</strong> will update all connected coaches and customers. Do you want to continue?
              <br /><br />
              This action will:
              <ul className="list-disc list-inside mt-2">
                <li>Update all coaches referencing this BDM</li>
                <li>Update all customers connected to this BDM</li>
                <li>This change cannot be undone automatically</li>
              </ul>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={performBdmUpdate} className="bg-orange-600 hover:bg-orange-700">
              Continue with Change
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Block/Unblock Confirmation Dialog */}
      <AlertDialog open={!!blockConfirmation} onOpenChange={() => setBlockConfirmation(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {blockConfirmation?.action === 'block' ? 'Block' : 'Unblock'} BDM
            </AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to {blockConfirmation?.action} <strong>{blockConfirmation?.bdm.name}</strong>?
              <br /><br />
              {blockConfirmation?.action === 'block' ? (
                <>
                  <strong>Warning:</strong> This will prevent the BDM from logging into the system.
                  <ul className="list-disc list-inside mt-2">
                    <li>The BDM will be immediately logged out</li>
                    <li>They will see a "blocked" message when trying to login</li>
                    <li>You can unblock them at any time</li>
                  </ul>
                </>
              ) : (
                <>
                  This will restore the BDM's access to the system.
                  <ul className="list-disc list-inside mt-2">
                    <li>The BDM will be able to login again</li>
                    <li>All their data and connections remain intact</li>
                  </ul>
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={confirmBlockUnblockBdm} 
              className={blockConfirmation?.action === 'block' ? "bg-orange-600 hover:bg-orange-700" : "bg-green-600 hover:bg-green-700"}
            >
              {blockConfirmation?.action === 'block' ? 'Block BDM' : 'Unblock BDM'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default BdmManagement;
export { BdmManagement };
