
import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChevronDown, ChevronRight, Users, Target, UserCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

interface BdmData {
  name: string;
  id: string;
  coaches: number;
  revenue: string;
  status: string;
  email: string;
  phone: string;
  joinDate: string;
  totalCustomers: number;
  rank: string;
  login_id: number;
  bdm_db_id: number;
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

interface CustomerData {
  id: number;
  name: string;
  code: string;
  coach_name?: string;
  reff_coach_id: number;
  reff_bdm_id: number;
  coach_id: number;
  coach_code: string;
  bdm_id: number;
  bdm_code: string;
}

interface HierarchyTreeProps {
  bdmData: BdmData[];
  coachData: CoachData[];
  onDataUpdate?: () => void;
  userRole?: "admin" | "bdm" | "coach" | "superAdmin";
  currentUserCode?: string;
}

export const HierarchyTree = ({ bdmData, coachData, onDataUpdate, userRole = "admin", currentUserCode = "" }: HierarchyTreeProps) => {
  const [expandedBdms, setExpandedBdms] = useState<Set<number>>(new Set());
  const [expandedCoaches, setExpandedCoaches] = useState<Set<number>>(new Set());
  const [customerData, setCustomerData] = useState<CustomerData[]>([]);
  const [loading, setLoading] = useState(true);
  const [hierarchicalBdmData, setHierarchicalBdmData] = useState<BdmData[]>([]);
  const [hierarchicalCoachData, setHierarchicalCoachData] = useState<CoachData[]>([]);
  // Children map: parent BDM db id -> array of child BDM db ids
  const [bdmChildrenMap, setBdmChildrenMap] = useState<Record<number, number[]>>({});
  // Level map: BDM db id -> depth level (0=root/main)
  const [bdmLevelMap, setBdmLevelMap] = useState<Record<number, number>>({});
  // Visible BDM ids for current view (used for BDM-scoped customer queries)
  const [visibleBdmIds, setVisibleBdmIds] = useState<number[]>([]);
  // Current month revenue for BDMs, Coaches, and Customers
  const [bdmRevenue, setBdmRevenue] = useState<Record<number, number>>({});
  const [coachRevenue, setCoachRevenue] = useState<Record<number, number>>({});
  const [customerRevenue, setCustomerRevenue] = useState<Record<number, number>>({});

  useEffect(() => {
    if (userRole === 'bdm' || userRole === 'admin' || userRole === 'superAdmin') {
      fetchHierarchicalStructure();
    } else {
      setHierarchicalBdmData(bdmData);
      setHierarchicalCoachData(coachData);
    }
    fetchCustomerData();
    fetchCurrentMonthRevenue();
    
    // Set up real-time subscription for customer data
    const customerChannel = supabase
      .channel('customer-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'tbl_customer'
        },
        () => {
          console.log('Customer data changed, refetching...');
          fetchCustomerData();
          if (onDataUpdate) onDataUpdate();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(customerChannel);
    };
  }, [onDataUpdate, userRole, currentUserCode, bdmData, coachData]);

  // Refetch customers when visible BDM ids are resolved (BDM scope)
  useEffect(() => {
    if (userRole === 'bdm' && visibleBdmIds.length > 0) {
      fetchCustomerData();
    }
  }, [userRole, visibleBdmIds]);

  const fetchHierarchicalStructure = async () => {
    try {
      console.log('Fetching hierarchical structure for role:', userRole, 'currentUserCode:', currentUserCode);
      
      let topLevelBdmIds: number[] = [];
      
      if (userRole === 'admin' || userRole === 'superAdmin') {
        // For admin: Fetch all BDMs where bdm_reff_id is NULL (top-level/main BDMs)
        const { data: mainBdms, error } = await supabase
          .from('tbl_bdm_details')
          .select('id, login_id, bdm_code')
          .is('bdm_reff_id', null)
          .eq('status', 1);
        
        if (error) {
          console.error('Error fetching main BDMs:', error);
          return;
        }
        
        console.log('Main BDMs (bdm_reff_id = NULL):', mainBdms);
        
        if (!mainBdms || mainBdms.length === 0) {
          console.log('No main BDMs found');
          setHierarchicalBdmData([]);
          setHierarchicalCoachData([]);
          return;
        }
        
        topLevelBdmIds = mainBdms.map(bdm => bdm.id);
      } else if (userRole === 'bdm') {
        // For BDM: Determine the logged-in BDM's database ID (supports Supabase session and custom auth)
        const { data: session } = await supabase.auth.getSession();
        let email = session?.session?.user?.email as string | null;
        let loginId: number | null = null;

        if (!email) {
          const custom = localStorage.getItem('custom_auth_user');
          if (custom) {
            try {
              const u = JSON.parse(custom);
              email = u?.email ?? null;
              loginId = u?.id ?? null;
            } catch (e) {
              console.error('Failed to parse custom_auth_user', e);
            }
          }
        }

        if (!email && !loginId) {
          console.log('No session or custom auth found for BDM');
          setHierarchicalBdmData([]);
          setHierarchicalCoachData([]);
          return;
        }

        // Resolve loginId if not already available
        if (!loginId && email) {
          const { data: loginRow, error: loginErr } = await supabase
            .from('tbl_login')
            .select('id')
            .eq('username', email)
            .eq('status', 1)
            .maybeSingle();
          if (loginErr || !loginRow?.id) {
            console.log('Unable to resolve login_id for BDM', loginErr);
            setHierarchicalBdmData([]);
            setHierarchicalCoachData([]);
            return;
          }
          loginId = loginRow.id;
        }

        // Get the BDM row to retrieve its database id
        const { data: bdmRow, error: bdmErr } = await supabase
          .from('tbl_bdm_details')
          .select('id, login_id')
          .eq('login_id', loginId as number)
          .eq('status', 1)
          .maybeSingle();

        if (bdmErr || !bdmRow?.id) {
          console.log('Logged-in BDM not found in tbl_bdm_details', bdmErr);
          setHierarchicalBdmData([]);
          setHierarchicalCoachData([]);
          return;
        }

        console.log('Logged-in BDM resolved:', bdmRow);
        topLevelBdmIds = [bdmRow.id];
      }
      
      const allBdmIds = new Set<number>(topLevelBdmIds);
      
      // Recursively fetch BDMs at all levels (up to level 3)
      const fetchBdmsByLevel = async (parentBdmIds: number[], level: number): Promise<void> => {
        if (level > 3 || parentBdmIds.length === 0) return;
        
        console.log(`Fetching level ${level} BDMs under parent IDs:`, parentBdmIds);
        
        // Get login_ids of parent BDMs
        const { data: parentBdms, error: parentError } = await supabase
          .from('tbl_bdm_details')
          .select('id, login_id')
          .in('id', parentBdmIds)
          .eq('status', 1);
        
        if (parentError || !parentBdms || parentBdms.length === 0) {
          console.log(`No parent BDMs found for level ${level}`);
          return;
        }
        
        const parentLoginIds = parentBdms.map(bdm => String(bdm.login_id));
        console.log(`Parent login_ids for level ${level}:`, parentLoginIds);
        
        // Find BDMs where bdm_reff_id matches parent login_ids
        const { data: levelBdms, error } = await supabase
          .from('tbl_bdm_details')
          .select('id, login_id, bdm_reff_id, bdm_code')
          .in('bdm_reff_id', parentLoginIds)
          .eq('status', 1);
        
        if (error) {
          console.error(`Error fetching level ${level} BDMs:`, error);
          return;
        }

        if (!levelBdms || levelBdms.length === 0) {
          console.log(`No level ${level} BDMs found`);
          return;
        }

        console.log(`Level ${level} BDMs found:`, levelBdms);
        
        const currentLevelBdmIds: number[] = [];
        levelBdms.forEach(bdm => {
          allBdmIds.add(bdm.id);
          currentLevelBdmIds.push(bdm.id);
        });

        // Recursively fetch next level
        await fetchBdmsByLevel(currentLevelBdmIds, level + 1);
      };

      // Fetch all levels of BDMs
      await fetchBdmsByLevel(Array.from(allBdmIds), 1);
      
      console.log('All BDM IDs in hierarchy:', Array.from(allBdmIds));
      
      // Persist visible BDM ids for downstream queries (customers/coaches)
      const visibleIdsArr = Array.from(allBdmIds);
      setVisibleBdmIds(visibleIdsArr);
      
      // Build BDM list for rendering
      let filteredBdms: BdmData[] = [];
      if (userRole === 'bdm') {
        const { data: bdmDetails, error: bdmDetailsErr } = await supabase
          .from('tbl_bdm_details')
          .select('id, login_id, bdm_name, bdm_code')
          .in('id', visibleIdsArr)
          .eq('status', 1);
        if (bdmDetailsErr) {
          console.error('Error fetching BDM details for BDM view:', bdmDetailsErr);
        }
        const byIdMap = new Map<number, BdmData>();
        bdmData.forEach((b) => byIdMap.set(b.bdm_db_id, b));
        filteredBdms = (bdmDetails || []).map((row: any) =>
          byIdMap.get(row.id) || {
            name: row.bdm_name || 'Unknown',
            id: row.bdm_code || 'N/A',
            coaches: 0,
            revenue: '₹0',
            status: 'Active',
            email: '',
            phone: '',
            joinDate: '',
            totalCustomers: 0,
            rank: '',
            login_id: row.login_id || 0,
            bdm_db_id: row.id,
          }
        );
      } else {
        // Admin/SuperAdmin use full dataset
        filteredBdms = bdmData.filter((bdm) => allBdmIds.has(bdm.bdm_db_id));
      }
      console.log('Filtered BDMs in hierarchy:', filteredBdms);
      
      // Build Coach list for rendering
      let filteredCoaches: CoachData[] = [];
      if (userRole === 'bdm') {
        const { data: coachRows, error: coachErr } = await supabase
          .from('tbl_coach_details')
          .select('id, login_id, coach_name, coach_code, reff_bdm_id')
          .in('reff_bdm_id', visibleIdsArr)
          .eq('status', 1);
        if (coachErr) {
          console.error('Error fetching coaches for BDM view:', coachErr);
        }
        filteredCoaches = (coachRows || []).map((c: any) => ({
          name: c.coach_name || 'Unknown',
          id: c.coach_code || 'N/A',
          bdm: '',
          customers: 0,
          earnings: '₹0',
          rank: '',
          email: '',
          phone: '',
          joinDate: '',
          totalReferrals: 0,
          activeCustomers: 0,
          login_id: c.login_id || 0,
          reff_bdm_id: c.reff_bdm_id || 0,
        } as CoachData));
      } else {
        filteredCoaches = coachData.filter((coach) => visibleIdsArr.includes(coach.reff_bdm_id));
      }
      console.log('Filtered Coaches in hierarchy:', filteredCoaches);
      
      // Build parent-child relationships using login_id (parent key) and bdm_reff_id (child points to parent login_id)
      const { data: bdmRows, error: bdmRowsErr } = await supabase
        .from('tbl_bdm_details')
        .select('id, login_id, bdm_reff_id')
        .in('id', Array.from(allBdmIds))
        .eq('status', 1);

      if (bdmRowsErr) {
        console.error('Error fetching BDM rows for relationship mapping:', bdmRowsErr);
      }

      const loginIdToDbId = new Map<string, number>();
      (bdmRows || []).forEach((r: any) => {
        loginIdToDbId.set(String(r.login_id), r.id);
      });

      const childrenMap: Record<number, number[]> = {};
      (bdmRows || []).forEach((r: any) => {
        const parentLoginId = r.bdm_reff_id;
        if (parentLoginId === null || parentLoginId === undefined) return;
        const parentDbId = loginIdToDbId.get(String(parentLoginId));
        if (parentDbId) {
          if (!childrenMap[parentDbId]) childrenMap[parentDbId] = [];
          childrenMap[parentDbId].push(r.id);
        }
      });

      // Compute level map starting from the top-level/root ids
      const levelMap: Record<number, number> = {};
      const queue: number[] = [...topLevelBdmIds];
      topLevelBdmIds.forEach((id) => (levelMap[id] = 0));
      while (queue.length) {
        const current = queue.shift()!;
        const kids = childrenMap[current] || [];
        kids.forEach((cid) => {
          if (levelMap[cid] === undefined) {
            levelMap[cid] = Math.min((levelMap[current] ?? 0) + 1, 3);
            queue.push(cid);
          }
        });
      }

      setBdmChildrenMap(childrenMap);
      setBdmLevelMap(levelMap);

      setHierarchicalBdmData(filteredBdms);
      setHierarchicalCoachData(filteredCoaches);
    } catch (error) {
      console.error('Error in fetchHierarchicalStructure:', error);
      setHierarchicalBdmData([]);
      setHierarchicalCoachData([]);
    }
  };

  const fetchCustomerData = async () => {
    try {
      console.log('Fetching customer data for hierarchy...');
      
      // Filter customers based on user role
      let query = supabase
        .from('tbl_customer')
        .select(`
          id,
          customer_name,
          customer_code,
          reff_coach_id,
          reff_bdm_id,
          coach_id,
          coach_code,
          bdm_id,
          bdm_code
        `)
        .eq('status', 1);
      
      // If user is BDM, only show customers under their entire sub-hierarchy
      if (userRole === 'bdm') {
        if (!visibleBdmIds.length) {
          // Wait until hierarchy is resolved
          setLoading(false);
          return;
        }
        query = query.in('reff_bdm_id', visibleBdmIds);
      }
      
      // If user is coach, only show customers under that coach
      if (userRole === 'coach') {
        // Get current user's login_id (supports Supabase session and custom auth)
        const { data: session } = await supabase.auth.getSession();
        let email = session?.session?.user?.email as string | null;
        let loginId: number | null = null;

        // Check custom auth if no session
        if (!email) {
          const custom = localStorage.getItem('custom_auth_user');
          if (custom) {
            try {
              const u = JSON.parse(custom);
              email = u?.email ?? null;
              loginId = u?.id ?? null;
            } catch (e) {
              console.error('Failed to parse custom_auth_user', e);
            }
          }
        }

        // Resolve loginId if not already available
        if (!loginId && email) {
          const { data: loginData } = await supabase
            .from('tbl_login')
            .select('id')
            .eq('username', email)
            .eq('status', 1)
            .maybeSingle();
          
          if (loginData?.id) {
            loginId = loginData.id;
          }
        }

        // Filter customers by coach_id matching logged-in coach's login_id
        if (loginId) {
          console.log('Filtering customers for coach login_id:', loginId);
          query = query.eq('coach_id', loginId);
        } else {
          console.log('No login_id found for coach, showing no customers');
          setCustomerData([]);
          setLoading(false);
          return;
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

      // Process customer data and fetch coach names where applicable
      const customerList = await Promise.all(
        customers.map(async (customer: any) => {
          let coach_name = undefined;
          
          // If customer has coach_id (not 0), fetch coach name
          if (customer.coach_id && customer.coach_id !== 0) {
            const { data: coach } = await supabase
              .from('tbl_coach_details')
              .select('coach_name')
              .eq('login_id', customer.coach_id)
              .eq('status', 1)
              .single();
            
            coach_name = coach?.coach_name;
          }

          return {
            id: customer.id,
            name: customer.customer_name || 'Unknown Customer',
            code: customer.customer_code || 'N/A',
            coach_name,
            reff_coach_id: customer.reff_coach_id || 0,
            reff_bdm_id: customer.reff_bdm_id || 0,
            coach_id: customer.coach_id || 0,
            coach_code: customer.coach_code || '',
            bdm_id: customer.bdm_id || 0,
            bdm_code: customer.bdm_code || ''
          };
        })
      );

      setCustomerData(customerList);
    } catch (error) {
      console.error('Error in fetchCustomerData:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchCurrentMonthRevenue = async () => {
    try {
      // Get current month and year
      const now = new Date();
      const currentMonth = now.getMonth() + 1; // 1-12
      const currentYear = now.getFullYear();

      console.log('Fetching current month sales for:', currentMonth, '/', currentYear);

      // Fetch all sales for current month using created_at
      const { data: salesData, error } = await supabase
        .from('tbl_sales')
        .select('amount, BDM, Coach, customer_id, created_at')
        .gte('created_at', `${currentYear}-${String(currentMonth).padStart(2, '0')}-01`)
        .lt('created_at', `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-01`);

      if (error) {
        console.error('Error fetching current month revenue:', error);
        return;
      }

      console.log('Current month sales data:', salesData);

      // Fetch all BDM codes and their login_ids
      const { data: bdmList, error: bdmError } = await supabase
        .from('tbl_bdm_details')
        .select('bdm_code, login_id');

      if (bdmError) {
        console.error('Error fetching BDM list:', bdmError);
        return;
      }

      // Fetch all Coach codes and their login_ids
      const { data: coachList, error: coachError } = await supabase
        .from('tbl_coach_details')
        .select('coach_code, login_id, bdm_reff_code');

      if (coachError) {
        console.error('Error fetching Coach list:', coachError);
        return;
      }

      // Create lookup maps
      const bdmCodeToLoginId: Record<string, number> = {};
      bdmList?.forEach((bdm: any) => {
        bdmCodeToLoginId[bdm.bdm_code] = bdm.login_id;
      });

      const coachCodeToLoginId: Record<string, number> = {};
      const coachCodeToBdmCode: Record<string, string> = {};
      coachList?.forEach((coach: any) => {
        coachCodeToLoginId[coach.coach_code] = coach.login_id;
        coachCodeToBdmCode[coach.coach_code] = coach.bdm_reff_code;
      });

      // Calculate direct sales per BDM (sales where BDM is set and Coach is NULL)
      const bdmDirectSales: Record<number, number> = {};
      // Calculate sales per Coach
      const coachSalesMap: Record<number, number> = {};
      // Calculate sales per Customer
      const customerSalesMap: Record<number, number> = {};

      salesData?.forEach((sale: any) => {
        const amount = Number(sale.amount) || 0;
        
        // Customer sales
        if (sale.customer_id) {
          customerSalesMap[sale.customer_id] = (customerSalesMap[sale.customer_id] || 0) + amount;
        }

        // BDM direct sales (BDM is set and Coach is NULL)
        if (sale.BDM && !sale.Coach) {
          const bdmLoginId = bdmCodeToLoginId[sale.BDM];
          if (bdmLoginId) {
            bdmDirectSales[bdmLoginId] = (bdmDirectSales[bdmLoginId] || 0) + amount;
          }
        }

        // Coach sales (Coach is set)
        if (sale.Coach) {
          const coachLoginId = coachCodeToLoginId[sale.Coach];
          if (coachLoginId) {
            coachSalesMap[coachLoginId] = (coachSalesMap[coachLoginId] || 0) + amount;
          }
        }
      });

      // Now calculate hierarchical BDM revenue (including all sub-BDMs, coaches, and direct customers)
      const calculateBdmHierarchicalRevenue = (bdmLoginId: number): number => {
        let total = bdmDirectSales[bdmLoginId] || 0;

        // Find the BDM's db_id to get direct customers
        const currentBdm = hierarchicalBdmData.find(b => b.login_id === bdmLoginId);
        if (currentBdm) {
          // Add sales from direct customers under this BDM
          const directCustomers = customerData.filter(customer => 
            customer.coach_id === 0 && customer.reff_bdm_id === currentBdm.bdm_db_id
          );
          directCustomers.forEach(customer => {
            total += customerSalesMap[customer.id] || 0;
          });
        }

        // Add sales from coaches directly under this BDM
        const directCoaches = hierarchicalCoachData.filter(c => c.reff_bdm_id === bdmLoginId);
        directCoaches.forEach(coach => {
          total += coachSalesMap[coach.login_id] || 0;
        });

        // Add sales from child BDMs (recursively)
        const childBdmIds = bdmChildrenMap[bdmLoginId] || [];
        childBdmIds.forEach(childBdmId => {
          const childBdm = hierarchicalBdmData.find(b => b.bdm_db_id === childBdmId);
          if (childBdm) {
            total += calculateBdmHierarchicalRevenue(childBdm.login_id);
          }
        });

        return total;
      };

      // Calculate final BDM revenue with hierarchy
      const finalBdmRevenue: Record<number, number> = {};
      hierarchicalBdmData.forEach(bdm => {
        finalBdmRevenue[bdm.login_id] = calculateBdmHierarchicalRevenue(bdm.login_id);
      });

      console.log('BDM Direct Sales:', bdmDirectSales);
      console.log('Coach Sales Map:', coachSalesMap);
      console.log('Customer Sales Map:', customerSalesMap);
      console.log('Final BDM Revenue (with hierarchy):', finalBdmRevenue);

      setBdmRevenue(finalBdmRevenue);
      setCoachRevenue(coachSalesMap);
      setCustomerRevenue(customerSalesMap);
    } catch (error) {
      console.error('Error in fetchCurrentMonthRevenue:', error);
    }
  };

  const toggleBdmExpansion = (bdmId: number) => {
    const newExpanded = new Set(expandedBdms);
    if (newExpanded.has(bdmId)) {
      newExpanded.delete(bdmId);
    } else {
      newExpanded.add(bdmId);
    }
    setExpandedBdms(newExpanded);
  };

  const toggleCoachExpansion = (coachId: number) => {
    const newExpanded = new Set(expandedCoaches);
    if (newExpanded.has(coachId)) {
      newExpanded.delete(coachId);
    } else {
      newExpanded.add(coachId);
    }
    setExpandedCoaches(newExpanded);
  };

  const getCoachesForBdm = (bdmId: number) => {
    // Coaches linked to BDM through reff_bdm_id
    return hierarchicalCoachData.filter(coach => coach.reff_bdm_id === bdmId);
  };

  const getCustomersForCoach = (coachId: number) => {
    // Customer is under coach if coach_id != 0 and matches coach.login_id
    return customerData.filter(customer => 
      customer.coach_id !== 0 && customer.coach_id === coachId
    );
  };

  const getDirectCustomersForBdm = (bdmId: number) => {
    // Customer is directly under BDM if coach_id == 0 but reff_bdm_id matches bdm.id
    return customerData.filter(customer => 
      customer.coach_id === 0 && customer.reff_bdm_id === bdmId
    );
  };

  const getTotalCustomersForBdm = (bdmId: number) => {
    const directCustomers = getDirectCustomersForBdm(bdmId);
    const coaches = getCoachesForBdm(bdmId);
    const coachCustomers = coaches.reduce((total, coach) => {
      return total + getCustomersForCoach(coach.login_id).length;
    }, 0);
    return directCustomers.length + coachCustomers;
  };

  // Recursively render child BDMs (Level 1/2/3)
  const renderChildBdms = (parentBdmId: number) => {
    const childIds = bdmChildrenMap[parentBdmId] || [];
    if (!childIds.length) return null;

    return (
      <div className="ml-8 mt-4 space-y-3">
        {childIds.map((childId) => {
          const child = hierarchicalBdmData.find((b) => b.bdm_db_id === childId) || bdmData.find((b) => b.bdm_db_id === childId);
          if (!child) return null;
          const isExpanded = expandedBdms.has(child.bdm_db_id);
          const coaches = getCoachesForBdm(child.bdm_db_id);
          const directCustomers = getDirectCustomersForBdm(child.bdm_db_id);
          const totalCustomers = getTotalCustomersForBdm(child.bdm_db_id);
          const level = bdmLevelMap[child.bdm_db_id] ?? 1;

          return (
            <div key={child.bdm_db_id} className="border rounded-lg p-4">
              <div
                className="flex items-center justify-between cursor-pointer hover:bg-gray-50 p-2 rounded"
                onClick={() => toggleBdmExpansion(child.bdm_db_id)}
              >
                <div className="flex items-center space-x-3">
                  {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                  <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                    <Users className="w-4 h-4 text-blue-600" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-lg">{child.name}</h3>
                      <span className="text-xs px-2 py-0.5 rounded bg-gray-100 text-gray-700">{level === 0 ? 'Main' : `Level ${level}`}</span>
                    </div>
                    <p className="text-sm text-gray-600">BDM • {child.id}</p>
                  </div>
                </div>
                <div className="flex items-center space-x-4 text-sm">
                  <div className="text-center">
                    <p className="font-medium">{coaches.length}</p>
                    <p className="text-gray-600">Coaches</p>
                  </div>
                  <div className="text-center">
                    <p className="font-medium">{totalCustomers}</p>
                    <p className="text-gray-600">Total Customers</p>
                  </div>
                  <div className="text-center">
                    <p className="font-medium text-green-600">₹{(bdmRevenue[child.login_id] || 0).toLocaleString()}</p>
                    <p className="text-gray-600">Current Month Sales</p>
                  </div>
                </div>
              </div>

              {isExpanded && (
                <div className="ml-8 mt-4 space-y-3">
                  {/* Direct Customers under BDM */}
                  {directCustomers.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="font-medium text-sm text-gray-700">Direct Customers ({directCustomers.length})</h4>
                      {directCustomers.map((customer) => (
                        <div key={customer.id} className="flex items-center justify-between p-2 bg-green-50 rounded">
                          <div className="flex items-center space-x-3">
                            <UserCheck className="w-4 h-4 text-green-600" />
                            <div>
                              <p className="font-medium text-sm">{customer.name}</p>
                              <p className="text-xs text-gray-600">Customer • {customer.code}</p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="text-sm font-medium text-green-600">₹{(customerRevenue[customer.id] || 0).toLocaleString()}</p>
                            <p className="text-xs text-gray-600">Current Month Sales</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Coaches under BDM */}
                  {coaches.length > 0 ? (
                    coaches.map((coach) => {
                      const coachCustomers = getCustomersForCoach(coach.login_id);
                      const isCoachExpanded = expandedCoaches.has(coach.login_id);

                      return (
                        <div key={coach.login_id} className="border-l-2 border-gray-200 pl-4">
                          <div
                            className="flex items-center justify-between cursor-pointer hover:bg-gray-50 p-2 rounded"
                            onClick={() => toggleCoachExpansion(coach.login_id)}
                          >
                            <div className="flex items-center space-x-3">
                              {isCoachExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                              <div className="w-6 h-6 bg-green-100 rounded-full flex items-center justify-center">
                                <Target className="w-3 h-3 text-green-600" />
                              </div>
                              <div>
                                <h4 className="font-medium">{coach.name}</h4>
                                <p className="text-xs text-gray-600">Coach • {coach.id}</p>
                              </div>
                            </div>
                            <div className="text-center">
                              <p className="text-sm font-medium">{coachCustomers.length}</p>
                              <p className="text-xs text-gray-600">Customers</p>
                            </div>
                          </div>

                          {isCoachExpanded && (
                            <div className="ml-6 mt-2 space-y-2">
                              {coachCustomers.length > 0 ? (
                                coachCustomers.map((customer) => (
                                  <div key={customer.id} className="flex items-center justify-between p-2 bg-blue-50 rounded">
                                    <div className="flex items-center space-x-3">
                                      <UserCheck className="w-4 h-4 text-blue-600" />
                                      <div>
                                        <p className="font-medium text-sm">{customer.name}</p>
                                        <p className="text-xs text-gray-600">Customer • {customer.code}</p>
                                      </div>
                                    </div>
                                    <div className="text-right">
                                      <p className="text-sm font-medium text-blue-600">₹{(customerRevenue[customer.id] || 0).toLocaleString()}</p>
                                      <p className="text-xs text-gray-600">Current Month Sales</p>
                                    </div>
                                  </div>
                                ))
                              ) : (
                                <div className="text-center py-4 text-gray-500">
                                  <p className="text-sm">No customers assigned</p>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })
                  ) : (
                    !directCustomers.length && (
                      <div className="text-center py-4 text-gray-500">
                        <p className="text-sm">No coaches or customers assigned</p>
                      </div>
                    )
                  )}

                  {/* Recursive children */}
                  {renderChildBdms(child.bdm_db_id)}
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Organization Hierarchy</CardTitle>
          <CardDescription>Loading hierarchy structure...</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse space-y-4">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="h-12 bg-gray-200 rounded"></div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Organization Hierarchy</CardTitle>
        <CardDescription>
          {userRole === 'coach' 
            ? 'Your assigned customers' 
            : 'Complete organizational structure with BDMs, Coaches, and Customers'
          }
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {userRole === 'coach' ? (
            // Simplified view for coaches - just show their customers
            <div className="space-y-3">
              {customerData.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  <UserCheck className="w-8 h-8 mx-auto mb-2 text-gray-400" />
                  <p>No customers assigned</p>
                </div>
              ) : (
                <div>
                  <h3 className="font-semibold text-lg mb-4 flex items-center">
                    <UserCheck className="w-5 h-5 mr-2 text-blue-600" />
                    Your Customers ({customerData.length})
                  </h3>
                  <div className="grid gap-3">
                    {customerData.map((customer) => (
                      <div key={customer.id} className="flex items-center justify-between p-3 bg-blue-50 rounded-lg border">
                        <div className="flex items-center space-x-3">
                          <UserCheck className="w-4 h-4 text-blue-600" />
                          <div className="flex-1">
                            <p className="font-medium">{customer.name}</p>
                            <p className="text-sm text-gray-600">Customer Code: {customer.code}</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="font-medium text-blue-600">₹{(customerRevenue[customer.id] || 0).toLocaleString()}</p>
                          <p className="text-sm text-gray-600">Current Month Sales</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            // Full hierarchy view for admin and BDM users
            <>
              {hierarchicalBdmData.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  <Users className="w-8 h-8 mx-auto mb-2 text-gray-400" />
                  <p>No BDMs found</p>
                </div>
              ) : (
                hierarchicalBdmData
                  .filter((bdm) => (bdmLevelMap[bdm.bdm_db_id] ?? 0) === 0) // Only render top-level BDMs (level 0)
                  .map((bdm) => {
                    const coaches = getCoachesForBdm(bdm.bdm_db_id);
                    const directCustomers = getDirectCustomersForBdm(bdm.bdm_db_id);
                    const totalCustomers = getTotalCustomersForBdm(bdm.bdm_db_id);
                    const isExpanded = expandedBdms.has(bdm.bdm_db_id);

                  return (
                    <div key={bdm.bdm_db_id} className="border rounded-lg p-4">
                      <div 
                        className="flex items-center justify-between cursor-pointer hover:bg-gray-50 p-2 rounded"
                        onClick={() => toggleBdmExpansion(bdm.bdm_db_id)}
                      >
                        <div className="flex items-center space-x-3">
                          {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                          <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                            <Users className="w-4 h-4 text-blue-600" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <h3 className="font-semibold text-lg">{bdm.name}</h3>
                              <span className="text-xs px-2 py-0.5 rounded bg-gray-100 text-gray-700">{(bdmLevelMap[bdm.bdm_db_id] ?? 0) === 0 ? 'Main' : `Level ${bdmLevelMap[bdm.bdm_db_id]}`}</span>
                            </div>
                            <p className="text-sm text-gray-600">BDM • {bdm.id}</p>
                          </div>
                        </div>
                        <div className="flex items-center space-x-4 text-sm">
                          <div className="text-center">
                            <p className="font-medium">{coaches.length}</p>
                            <p className="text-gray-600">Coaches</p>
                          </div>
                          <div className="text-center">
                            <p className="font-medium">{totalCustomers}</p>
                            <p className="text-gray-600">Total Customers</p>
                          </div>
                          <div className="text-center">
                            <p className="font-medium text-green-600">₹{(bdmRevenue[bdm.login_id] || 0).toLocaleString()}</p>
                            <p className="text-gray-600">Current Month Sales</p>
                          </div>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="ml-8 mt-4 space-y-3">
                          {/* Direct Customers under BDM */}
                          {directCustomers.length > 0 && (
                            <div className="space-y-2">
                              <h4 className="font-medium text-sm text-gray-700">Direct Customers ({directCustomers.length})</h4>
                              {directCustomers.map((customer) => (
                                <div key={customer.id} className="flex items-center justify-between p-2 bg-green-50 rounded">
                                  <div className="flex items-center space-x-3">
                                    <UserCheck className="w-4 h-4 text-green-600" />
                                    <div>
                                      <p className="font-medium text-sm">{customer.name}</p>
                                      <p className="text-xs text-gray-600">Customer • {customer.code}</p>
                                    </div>
                                  </div>
                                  <div className="text-right">
                                    <p className="text-sm font-medium text-green-600">₹{(customerRevenue[customer.id] || 0).toLocaleString()}</p>
                                    <p className="text-xs text-gray-600">Current Month Sales</p>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}

                          {/* Coaches under BDM */}
                          {coaches.length > 0 ? (
                            coaches.map((coach) => {
                              const coachCustomers = getCustomersForCoach(coach.login_id);
                              const isCoachExpanded = expandedCoaches.has(coach.login_id);

                              return (
                                <div key={coach.login_id} className="border-l-2 border-gray-200 pl-4">
                                  <div 
                                    className="flex items-center justify-between cursor-pointer hover:bg-gray-50 p-2 rounded"
                                    onClick={() => toggleCoachExpansion(coach.login_id)}
                                  >
                                    <div className="flex items-center space-x-3">
                                      {isCoachExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                                      <div className="w-6 h-6 bg-green-100 rounded-full flex items-center justify-center">
                                        <Target className="w-3 h-3 text-green-600" />
                                      </div>
                                      <div>
                                        <h4 className="font-medium">{coach.name}</h4>
                                        <p className="text-xs text-gray-600">Coach • {coach.id}</p>
                                      </div>
                                    </div>
                                     <div className="flex items-center space-x-4 text-sm">
                                       <div className="text-center">
                                         <p className="text-sm font-medium">{coachCustomers.length}</p>
                                         <p className="text-xs text-gray-600">Customers</p>
                                       </div>
                                       <div className="text-center">
                                         <p className="text-sm font-medium text-green-600">₹{(coachRevenue[coach.login_id] || 0).toLocaleString()}</p>
                                         <p className="text-xs text-gray-600">Current Month Sales</p>
                                       </div>
                                     </div>
                                  </div>

                                  {isCoachExpanded && (
                                    <div className="ml-6 mt-2 space-y-2">
                                      {coachCustomers.length > 0 ? (
                                        coachCustomers.map((customer) => (
                                          <div key={customer.id} className="flex items-center justify-between p-2 bg-blue-50 rounded">
                                            <div className="flex items-center space-x-3">
                                              <UserCheck className="w-4 h-4 text-blue-600" />
                                              <div>
                                                <p className="font-medium text-sm">{customer.name}</p>
                                                <p className="text-xs text-gray-600">Customer • {customer.code}</p>
                                              </div>
                                            </div>
                                            <div className="text-right">
                                              <p className="text-sm font-medium text-blue-600">₹{(customerRevenue[customer.id] || 0).toLocaleString()}</p>
                                              <p className="text-xs text-gray-600">Current Month Sales</p>
                                            </div>
                                          </div>
                                        ))
                                      ) : (
                                        <div className="text-center py-4 text-gray-500">
                                          <p className="text-sm">No customers assigned</p>
                                        </div>
                                      )}
                                    </div>
                                  )}
                                </div>
                              );
                            })
                          ) : (
                            !directCustomers.length && (
                              <div className="text-center py-4 text-gray-500">
                                <p className="text-sm">No coaches or customers assigned</p>
                              </div>
                            )
                          )}

                          {/* Recursive children */}
                          {renderChildBdms(bdm.bdm_db_id)}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </>
          )}
        </div>
      </CardContent>
    </Card>
  );
};
