import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Users, TrendingUp, Target, IndianRupee, Calendar, Shield } from "lucide-react";
import { DashboardNav } from "@/components/DashboardNav";
import { PerformanceChart } from "@/components/PerformanceChart";
import { RecentActivity } from "@/components/RecentActivity";
import { StatsCard } from "@/components/StatsCard";
import { BdmManagement } from "@/components/BdmManagement";
import { CoachManagement } from "@/components/CoachManagement";
import { CustomerManagement } from "@/components/CustomerManagement";
import { BusinessRules } from "@/components/BusinessRules";
import { HierarchyTree } from "@/components/HierarchyTree";
import { DynamicProfile } from "@/components/DynamicProfile";
import { SalesReport } from "@/components/SalesReport";
import { EmailChangeRequests } from "@/components/EmailChangeRequests";
import { MyEmailRequests } from "@/components/MyEmailRequests";
import SalesUpload from "@/components/SalesUpload";
import SalesUploadHistory from "@/components/SalesUploadHistory";
import { BdmPerformanceReport } from "@/components/BdmPerformanceReport";
import { CoachPerformanceReport } from "@/components/CoachPerformanceReport";
import { PerformanceBonusReport } from "@/components/PerformanceBonusReport";
import { LeadershipBonusReport } from "@/components/LeadershipBonusReport";
import { MonthlyPBManagement } from "@/components/MonthlyPBManagement";
import { MonthlyPerformanceManager } from "@/components/MonthlyPerformanceManager";
import { LabelChangeReport } from "@/components/LabelChangeReport";
import { BranchManagement } from "@/components/BranchManagement";
import { BdmApprovalManagement } from "@/components/BdmApprovalManagement";
import { BdmReapprovalRequest } from "@/components/BdmReapprovalRequest";
import { SuperAdminLayout } from "@/components/SuperAdmin/SuperAdminLayout";
import { AppSidebar } from "@/components/AppSidebar";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { CoachSalesTable } from "@/components/CoachSalesTable";
import ShopifyOrdersSync from "@/components/ShopifyOrdersSync";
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
  current_label: string;
}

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

const Index = () => {
  const [userRole, setUserRole] = useState<"admin" | "bdm" | "coach" | "superAdmin" | null>(null);
  const [currentUserCode, setCurrentUserCode] = useState<string>("");
  const [currentLoginId, setCurrentLoginId] = useState<number>(0);
  const [bdmData, setBdmData] = useState<BdmData[]>([]);
  const [coachData, setCoachData] = useState<CoachData[]>([]);
  const [totalRevenue, setTotalRevenue] = useState<number>(0);
  const [previousTermRevenue, setPreviousTermRevenue] = useState<number>(0);
  const [growthRate, setGrowthRate] = useState<string>("0%");
  const [personalSales, setPersonalSales] = useState<number>(0);
  const [coachSales, setCoachSales] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("overview");
  const [showProfile, setShowProfile] = useState(false);
  const [level1Sales, setLevel1Sales] = useState<number>(0);
  const [level2Sales, setLevel2Sales] = useState<number>(0);
  const [level3Sales, setLevel3Sales] = useState<number>(0);
  const [showBdmPerformanceReport, setShowBdmPerformanceReport] = useState(false);
  const [showCoachPerformanceReport, setShowCoachPerformanceReport] = useState(false);
  const [showPerformanceBonusReport, setShowPerformanceBonusReport] = useState(false);
  const [showLeadershipBonusReport, setShowLeadershipBonusReport] = useState(false);
  const [showMonthlyPerformanceManager, setShowMonthlyPerformanceManager] = useState(false);
  const [userName, setUserName] = useState("User");
  const [userEmail, setUserEmail] = useState("");
  const [superAdminName, setSuperAdminName] = useState("");

  const handleLogout = async () => {
    try {
      // Clear custom auth
      localStorage.removeItem("custom_auth_user");
      
      // Clear Supabase auth
      await supabase.auth.signOut();
      
      // Redirect to auth page
      window.location.href = "/auth";
    } catch (error) {
      console.error("Error during logout:", error);
      // Still redirect even if there's an error
      window.location.href = "/auth";
    }
  };

  const fetchBdmData = async () => {
    try {
      console.log("Fetching BDM data...");

      // Filter BDM data based on user role
      let query = supabase.from("tbl_bdm_details").select("*").eq("status", 1);

      // If user is BDM, only show BDMs under them (where added_by = their login_id)
      if (userRole === "bdm") {
        query = query.eq("added_by", currentLoginId);
      }

      const { data: bdms, error } = await query.order("created_at", { ascending: false });

      if (error) {
        console.error("Error fetching BDM data:", error);
        return;
      }

      if (!bdms) {
        console.log("No BDM data found");
        return;
      }

      console.log("Fetched BDMs:", bdms);

      // For each BDM, count connected coaches using the proper relationship
      const bdmWithCoachCounts = await Promise.all(
        bdms.map(async (bdm) => {
          const { data: coaches, error: coachError } = await supabase
            .from("tbl_coach_details")
            .select("id")
            .eq("reff_bdm_id", bdm.id)
            .eq("status", 1);

          if (coachError) {
            console.error("Error counting coaches for BDM:", bdm.bdm_name, coachError);
          }

          const coachCount = coaches ? coaches.length : 0;
          console.log(`BDM ${bdm.bdm_name} (ID: ${bdm.id}) has ${coachCount} coaches`);

          return {
            name: bdm.bdm_name || "Unknown",
            id: bdm.bdm_code || "N/A",
            coaches: coachCount,
            revenue: "₹15,420", // Static as requested
            status: bdm.status === 1 ? "Active" : "Inactive",
            email: bdm.bdm_email_id || "",
            phone: bdm.bdm_mobile_number || "",
            joinDate: new Date(bdm.created_at).toLocaleDateString(),
            totalCustomers: 85, // Static
            rank: "Elite BDM", // Static
            login_id: bdm.login_id || 0,
            bdm_db_id: bdm.id,
            current_label: bdm.bdm_current_label || "BDM",
          };
        }),
      );

      setBdmData(bdmWithCoachCounts);
    } catch (error) {
      console.error("Error in fetchBdmData:", error);
    }
  };

  const fetchCoachData = async () => {
    try {
      console.log("Fetching Coach data...");

      // Filter Coach data based on user role
      let query = supabase.from("tbl_coach_details").select("*").eq("status", 1);

      // If user is BDM, only show coaches under them
      if (userRole === "bdm") {
        query = query.eq("bdm_reff_code", currentUserCode);
      }

      const { data: coaches, error } = await query.order("created_at", { ascending: false });

      if (error) {
        console.error("Error fetching Coach data:", error);
        return;
      }

      if (!coaches) {
        console.log("No Coach data found");
        return;
      }

      console.log("Fetched Coaches:", coaches);

      const coachList = coaches.map((coach: any) => ({
        name: coach.coach_name || "Unknown",
        id: coach.coach_code || "N/A",
        bdm: "Unknown BDM", // Static as requested
        customers: 25, // Static as requested
        earnings: "₹2,340", // Static as requested
        growthRate: "+0.0%", // Static placeholder
        rank: "Elite Coach", // Static
        email: coach.coach_email_id || "",
        phone: coach.coach_mobile_number || "",
        joinDate: new Date(coach.created_at).toLocaleDateString(),
        totalReferrals: 45, // Static
        activeCustomers: 25, // Static
        login_id: coach.login_id || 0,
        reff_bdm_id: coach.reff_bdm_id || 0,
        coach_db_id: coach.id,
        current_label: coach.coach_current_label || "Coach",
      }));

      setCoachData(coachList);
    } catch (error) {
      console.error("Error in fetchCoachData:", error);
    }
  };

  const getCurrentTermDates = () => {
    const now = new Date();
    const currentMonth = now.getMonth(); // 0-based (0 = January)
    const currentYear = now.getFullYear();

    let startMonth, endMonth;

    // Determine term based on current month
    if (currentMonth >= 0 && currentMonth <= 2) {
      // Term 1: January, February, March
      startMonth = 0;
      endMonth = 2;
    } else if (currentMonth >= 3 && currentMonth <= 5) {
      // Term 2: April, May, June
      startMonth = 3;
      endMonth = 5;
    } else if (currentMonth >= 6 && currentMonth <= 8) {
      // Term 3: July, August, September
      startMonth = 6;
      endMonth = 8;
    } else {
      // Term 4: October, November, December
      startMonth = 9;
      endMonth = 11;
    }

    const startDate = new Date(currentYear, startMonth, 1).toISOString();
    const endDate = new Date(currentYear, endMonth + 1, 0, 23, 59, 59).toISOString();

    return { startDate, endDate };
  };

  const getPreviousTermDates = () => {
    const now = new Date();
    const currentMonth = now.getMonth(); // 0-based (0 = January)
    const currentYear = now.getFullYear();

    let startMonth, endMonth, year;

    // Determine previous term based on current month
    if (currentMonth >= 0 && currentMonth <= 2) {
      // Current is Term 1, previous is Term 4 of previous year
      startMonth = 9;
      endMonth = 11;
      year = currentYear - 1;
    } else if (currentMonth >= 3 && currentMonth <= 5) {
      // Current is Term 2, previous is Term 1 of current year
      startMonth = 0;
      endMonth = 2;
      year = currentYear;
    } else if (currentMonth >= 6 && currentMonth <= 8) {
      // Current is Term 3, previous is Term 2 of current year
      startMonth = 3;
      endMonth = 5;
      year = currentYear;
    } else {
      // Current is Term 4, previous is Term 3 of current year
      startMonth = 6;
      endMonth = 8;
      year = currentYear;
    }

    const startDate = new Date(year, startMonth, 1).toISOString();
    const endDate = new Date(year, endMonth + 1, 0, 23, 59, 59).toISOString();

    return { startDate, endDate };
  };

  const fetchTotalRevenue = async () => {
    try {
      console.log("=== FETCHING TOTAL REVENUE ===");
      console.log("User Role:", userRole);
      console.log("Current User Code:", currentUserCode);
      console.log("Current Login ID:", currentLoginId);

      // Get current and previous term date ranges
      const { startDate: currentStart, endDate: currentEnd } = getCurrentTermDates();
      const { startDate: previousStart, endDate: previousEnd } = getPreviousTermDates();
      console.log("Current term date range:", { currentStart, currentEnd });
      console.log("Previous term date range:", { previousStart, previousEnd });

      let totalRevenue = 0;
      let previousRevenue = 0;

      if (userRole === "admin") {
        console.log("Admin user - fetching all sales for current and previous terms");

        // Current term sales
        const { data: currentSales, error: currentError } = await supabase
          .from("tbl_sales")
          .select("amount, created_at")
          .gte("created_at", currentStart)
          .lte("created_at", currentEnd);

        // Previous term sales
        const { data: previousSales, error: previousError } = await supabase
          .from("tbl_sales")
          .select("amount, created_at")
          .gte("created_at", previousStart)
          .lte("created_at", previousEnd);

        console.log("Current Sales:", currentSales);
        console.log("Previous Sales:", previousSales);

        totalRevenue = currentSales?.reduce((sum, sale) => sum + parseFloat(sale.amount?.toString() || "0"), 0) || 0;
        previousRevenue =
          previousSales?.reduce((sum, sale) => sum + parseFloat(sale.amount?.toString() || "0"), 0) || 0;
      } else if (userRole === "bdm") {
        console.log("=== BDM REVENUE CALCULATION ===");
        console.log("BDM Code:", currentUserCode);

        // Get current month date range
        const now = new Date();
        const firstDayOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
        const lastDayOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);
        
        console.log("Current month range:", firstDayOfMonth.toISOString(), "to", lastDayOfMonth.toISOString());

        // Fetch Personal Sales: BDM's direct sales where Coach = 'NULL'
        const { data: personalSalesData, error: personalError } = await supabase
          .from("tbl_sales")
          .select("amount, BDM, Coach, created_at")
          .eq("BDM", currentUserCode)
          .eq("Coach", "NULL")
          .neq("status", 0)
          .gte("created_at", firstDayOfMonth.toISOString())
          .lte("created_at", lastDayOfMonth.toISOString());

        console.log("Personal Sales Data:", personalSalesData);
        console.log("Personal Sales Error:", personalError);

        const personalSalesTotal = personalSalesData?.reduce((sum, sale) => sum + parseFloat(sale.amount?.toString() || "0"), 0) || 0;
        setPersonalSales(personalSalesTotal);
        console.log("Personal Sales Total:", personalSalesTotal);

        // Fetch coaches under this BDM
        const { data: coachesUnderBdm, error: coachError } = await supabase
          .from("tbl_coach_details")
          .select("coach_code")
          .eq("bdm_reff_code", currentUserCode)
          .eq("status", 1);

        console.log("Coaches under BDM:", coachesUnderBdm);
        console.log("Coach fetch error:", coachError);

        let coachSalesTotal = 0;
        if (coachesUnderBdm && coachesUnderBdm.length > 0) {
          const coachCodes = coachesUnderBdm.map((c) => c.coach_code);
          console.log("Coach codes:", coachCodes);

          // Fetch sales by these coaches
          const { data: coachSalesData, error: coachSalesError } = await supabase
            .from("tbl_sales")
            .select("amount, Coach, created_at")
            .in("Coach", coachCodes)
            .neq("status", 0)
            .gte("created_at", firstDayOfMonth.toISOString())
            .lte("created_at", lastDayOfMonth.toISOString());

          console.log("Coach Sales Data:", coachSalesData);
          console.log("Coach Sales Error:", coachSalesError);

          coachSalesTotal = coachSalesData?.reduce((sum, sale) => sum + parseFloat(sale.amount?.toString() || "0"), 0) || 0;
        }
        
        setCoachSales(coachSalesTotal);
        console.log("Coach Sales Total:", coachSalesTotal);

        // Total revenue is sum of personal and coach sales
        totalRevenue = personalSalesTotal + coachSalesTotal;

        // For previous term calculation, keep the existing logic
        const { data: customers, error: customerError } = await supabase
          .from("tbl_customer")
          .select("id, bdm_id, coach_id, customer_name")
          .eq("bdm_id", currentLoginId)
          .eq("coach_id", 0);

        if (customers && customers.length > 0) {
          const customerIds = customers.map((c) => c.id);

          // Previous term sales
          const { data: previousSales, error: previousError } = await supabase
            .from("tbl_sales")
            .select("amount, customer_id, created_at")
            .in("customer_id", customerIds)
            .neq("status", 0)
            .gte("created_at", previousStart)
            .lte("created_at", previousEnd);

          previousRevenue =
            previousSales?.reduce((sum, sale) => sum + parseFloat(sale.amount?.toString() || "0"), 0) || 0;
          console.log("BDM Previous Term Revenue:", previousRevenue);
        }
        console.log("BDM Current Term Revenue:", totalRevenue);
      } else if (userRole === "coach") {
        console.log("=== COACH REVENUE CALCULATION ===");
        console.log("Coach user - fetching sales for their customers in current and previous terms");
        console.log("Looking for customers where coach_id =", currentLoginId);

        // For Coach: get customers where coach_id = current login_id
        const { data: customers, error: customerError } = await supabase
          .from("tbl_customer")
          .select("id, bdm_id, coach_id, customer_name")
          .eq("coach_id", currentLoginId);

        console.log("Coach Customer Query Error:", customerError);
        console.log("Coach Customers Found:", customers);

        if (customers && customers.length > 0) {
          const customerIds = customers.map((c) => c.id);
          console.log("Customer IDs to query sales for:", customerIds);

          // Current term sales
          const { data: currentSales, error: currentError } = await supabase
            .from("tbl_sales")
            .select("amount, customer_id, created_at")
            .in("customer_id", customerIds)
            .neq("status", 0)
            .gte("created_at", currentStart)
            .lte("created_at", currentEnd);

          // Previous term sales
          const { data: previousSales, error: previousError } = await supabase
            .from("tbl_sales")
            .select("amount, customer_id, created_at")
            .in("customer_id", customerIds)
            .neq("status", 0)
            .gte("created_at", previousStart)
            .lte("created_at", previousEnd);

          console.log("Coach Current Sales Data Found:", currentSales);
          console.log("Coach Previous Sales Data Found:", previousSales);

          totalRevenue = currentSales?.reduce((sum, sale) => sum + parseFloat(sale.amount?.toString() || "0"), 0) || 0;
          previousRevenue =
            previousSales?.reduce((sum, sale) => sum + parseFloat(sale.amount?.toString() || "0"), 0) || 0;
          console.log("Coach Current Term Revenue:", totalRevenue);
          console.log("Coach Previous Term Revenue:", previousRevenue);
        }
      }

      // Calculate growth rate
      let calculatedGrowthRate = "0%";
      let growthTrend: "up" | "down" = "up";

      if (previousRevenue > 0) {
        const growthPercentage = ((totalRevenue - previousRevenue) / previousRevenue) * 100;
        calculatedGrowthRate = `${growthPercentage > 0 ? "+" : ""}${growthPercentage.toFixed(1)}%`;
        growthTrend = growthPercentage >= 0 ? "up" : "down";
      } else if (totalRevenue > 0) {
        calculatedGrowthRate = "+100%";
        growthTrend = "up";
      }

      console.log("=== FINAL REVENUE & GROWTH RESULTS ===");
      console.log("Current Term Revenue:", totalRevenue);
      console.log("Previous Term Revenue:", previousRevenue);
      console.log("Calculated Growth Rate:", calculatedGrowthRate);

      setTotalRevenue(totalRevenue);
      setPreviousTermRevenue(previousRevenue);
      setGrowthRate(calculatedGrowthRate);
    } catch (error) {
      console.error("Error in fetchTotalRevenue:", error);
    }
  };

  const fetchLevelSales = async () => {
    if (userRole !== "bdm" || !currentUserCode || !currentLoginId) return;

    try {
      const currentDate = new Date();
      const currentMonth = currentDate.getMonth() + 1;
      const currentYear = currentDate.getFullYear();
      
      // Get all BDMs
      const { data: allBdms, error: bdmError } = await supabase
        .from("tbl_bdm_details")
        .select("bdm_code, bdm_reff_id, login_id, id")
        .eq("status", 1);

      if (bdmError) throw bdmError;

      // Get all coaches
      const { data: allCoaches, error: coachError } = await supabase
        .from("tbl_coach_details")
        .select("coach_code, reff_bdm_id");

      if (coachError) throw coachError;

      // Get all customers
      const { data: allCustomers, error: customerError } = await supabase
        .from("tbl_customer")
        .select("id, reff_bdm_id, coach_id");

      if (customerError) throw customerError;

      // Get current month sales
      const { data: salesData, error: salesError } = await supabase
        .from("tbl_sales")
        .select("amount, BDM, Coach, customer_id, created_at")
        .gte("created_at", `${currentYear}-${String(currentMonth).padStart(2, "0")}-01`)
        .lt("created_at", `${currentYear}-${String(currentMonth + 1).padStart(2, "0")}-01`)
        .neq("status", 0);

      if (salesError) throw salesError;

      // Helper function to get BDM hierarchy levels
      // bdm_reff_id points to parent's login_id
      const getBdmsByLevel = (parentLoginId: number, targetLevel: number): any[] => {
        // Start with direct children of the parent
        let currentLevelBdms = allBdms?.filter(bdm => String(bdm.bdm_reff_id) === String(parentLoginId)) || [];
        
        // Iterate level by level to get to the target level
        for (let level = 1; level < targetLevel; level++) {
          const nextLevelBdms: any[] = [];
          currentLevelBdms.forEach(bdm => {
            const children = allBdms?.filter(child => String(child.bdm_reff_id) === String(bdm.login_id)) || [];
            nextLevelBdms.push(...children);
          });
          currentLevelBdms = nextLevelBdms;
        }
        
        return currentLevelBdms;
      };

      // Helper function to calculate sales for a BDM and all under them
      const calculateBdmSales = (bdmLoginId: number, bdmCode: string, bdmDbId: number): number => {
        let total = 0;

        // 1. Direct BDM sales (where BDM = bdm_code AND Coach IS NULL)
        const bdmDirectSales = salesData?.filter(
          (sale) => sale.BDM === bdmCode && (sale.Coach === null || sale.Coach === "")
        ) || [];
        total += bdmDirectSales.reduce((sum, sale) => sum + parseFloat(sale.amount?.toString() || "0"), 0);

        // 2. Coaches under this BDM (coach.reff_bdm_id matches BDM login_id)
        const coachesUnderBdm = allCoaches?.filter((coach) => coach.reff_bdm_id === bdmDbId) || [];
        coachesUnderBdm.forEach((coach) => {
          const coachSales = salesData?.filter((sale) => sale.Coach === coach.coach_code) || [];
          total += coachSales.reduce((sum, sale) => sum + parseFloat(sale.amount?.toString() || "0"), 0);
        });

        // 3. Customers directly under this BDM (coach_id = 0 and customer.reff_bdm_id matches BDM DB id)
        const customersUnderBdm = allCustomers?.filter(
          (customer) => customer.reff_bdm_id === bdmDbId && customer.coach_id === 0
        ) || [];
        customersUnderBdm.forEach((customer) => {
          const customerSales = salesData?.filter((sale) => sale.customer_id === customer.id) || [];
          total += customerSales.reduce((sum, sale) => sum + parseFloat(sale.amount?.toString() || "0"), 0);
        });

        return total;
      };

      // Get Level 1, 2, and 3 BDMs (use currentLoginId as the parent)
      const level1Bdms = getBdmsByLevel(currentLoginId, 1);
      const level2Bdms = getBdmsByLevel(currentLoginId, 2);
      const level3Bdms = getBdmsByLevel(currentLoginId, 3);

      console.log("Level1 BDMs:", level1Bdms);
      console.log("Level2 BDMs:", level2Bdms);
      console.log("Level3 BDMs:", level3Bdms);

      // Calculate total sales for each level
      let level1Total = 0;
      level1Bdms.forEach((bdm) => {
        level1Total += calculateBdmSales(bdm.login_id, bdm.bdm_code, bdm.id);
      });

      let level2Total = 0;
      level2Bdms.forEach((bdm) => {
        level2Total += calculateBdmSales(bdm.login_id, bdm.bdm_code, bdm.id);
      });

      let level3Total = 0;
      level3Bdms.forEach((bdm) => {
        level3Total += calculateBdmSales(bdm.login_id, bdm.bdm_code, bdm.id);
      });

      setLevel1Sales(level1Total);
      setLevel2Sales(level2Total);
      setLevel3Sales(level3Total);
    } catch (error) {
      console.error("Error fetching level sales:", error);
    }
  };

  const fetchUserData = async () => {
    console.log("fetch User Data");
    try {
      console.log("in try section");
      
      // Check for both Supabase session and custom auth
      const { data: session } = await supabase.auth.getSession();
      console.log("session ", session);
      
      let email = session?.session?.user?.email;
      
      // If no Supabase session, check for custom auth user
      if (!email) {
        const customUserStr = localStorage.getItem("custom_auth_user");
        if (customUserStr) {
          const customUser = JSON.parse(customUserStr);
          email = customUser.email;
          console.log("Using custom auth user email:", email);
        }
      }
      
      if (!email) {
        console.log("No email found in session or custom auth");
        return;
      }
      
      console.log("logemail ", email);
      setUserEmail(email);
      const { data: loginData } = await supabase
        .from("tbl_login")
        .select("user_role, id")
        .eq("username", email)
        .eq("status", 1)
        .single();

      if (!loginData) return;

      const { user_role, id: login_id } = loginData;

      // Console log the current user role for debugging
      console.log("=== CURRENT USER ROLE DEBUG ===");
      console.log("Raw user_role from database:", user_role);
      console.log("Login ID:", login_id);
      console.log("User email:", email);
      console.log("=== LOGIN DATA FETCHED ===");
      console.log("Login ID from database:", login_id);
      console.log("User Role from database:", user_role);
      setCurrentLoginId(login_id);
      const normalizedRole = (user_role || "").toString().trim().toLowerCase();
      const mappedRole =
        normalizedRole === "superadmin"
          ? "superAdmin"
          : normalizedRole === "admin"
            ? "admin"
            : normalizedRole === "bdm"
              ? "bdm"
              : normalizedRole === "coach"
                ? "coach"
                : "admin";
      console.log("Mapped user role:", mappedRole);
      setUserRole(mappedRole as "admin" | "bdm" | "coach" | "superAdmin");

      if (user_role?.toUpperCase() === "BDM") {
        const { data: bdmData } = await supabase
          .from("tbl_bdm_details")
          .select("bdm_name, bdm_code")
          .eq("login_id", login_id)
          .eq("status", 1)
          .single();

        if (bdmData?.bdm_name) {
          setUserName(bdmData.bdm_name);
          setCurrentUserCode(bdmData.bdm_code || "");
        }
      } else if (user_role?.toUpperCase() === "COACH") {
        const { data: coachData } = await supabase
          .from("tbl_coach_details")
          .select("coach_name, coach_code")
          .eq("login_id", login_id)
          .eq("status", 1)
          .single();

        if (coachData?.coach_name) {
          setUserName(coachData.coach_name);
          setCurrentUserCode(coachData.coach_code || "");
        }
      } else if (user_role?.toUpperCase() === "ADMIN") {
        const { data: adminData } = await supabase
          .from("tbl_admin_details")
          .select("user_name")
          .eq("login_id", login_id)
          .eq("status", 1)
          .single();

        if (adminData?.user_name) {
          setUserName(adminData.user_name);
        }
      } else if (user_role?.toUpperCase() === "SUPERADMIN") {
        const { data: superAdminData } = await supabase
          .from("tbl_super_admin")
          .select("name")
          .eq("login_id", login_id)
          .eq("status", 1)
          .single();

        if (superAdminData?.name) {
          setUserName(superAdminData.name);
          setSuperAdminName(superAdminData.name);
        }
      }
    } catch (error) {
      console.error("Error fetching user data:", error);
    }
  };

  /**const fetchUserData = async () => {
    try {
      const { data: session } = await supabase.auth.getSession();
      if (!session?.session?.user?.email) return;
  
      const email = session.session.user.email;
      const { data: loginData, error: loginError } = await supabase
        .from('tbl_login')
        .select('user_role, id')
        .eq('username', email)
        .eq('status', 1)
        .single();
  
      if (loginError || !loginData) {
        console.error('Error fetching login data:', loginError);
        return;
      }
  
      const { user_role, id: login_id } = loginData;
  
      // Ensure the role is correctly mapped
      const normalizedRole = (user_role || '').toString().trim().toLowerCase();
      const mappedRole = normalizedRole === 'superadmin' ? 'superAdmin'
        : normalizedRole === 'admin' ? 'admin'
        : normalizedRole === 'bdm' ? 'bdm'
        : normalizedRole === 'coach' ? 'coach'
        : 'admin';
  
      setUserRole(mappedRole);  // Update userRole state
      setCurrentLoginId(login_id);  // Set the login ID
  
      // Fetch additional user data based on their role
      if (mappedRole === 'bdm') {
        const { data: bdmData } = await supabase
          .from('tbl_bdm_details')
          .select('bdm_name, bdm_code')
          .eq('login_id', login_id)
          .eq('status', 1)
          .single();
        
        if (bdmData?.bdm_name) {
          setUserName(bdmData.bdm_name);
          setCurrentUserCode(bdmData.bdm_code || '');
        }
      }
    } catch (error) {
      console.error('Error fetching user data:', error);
    }
  };**/

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      await fetchUserData();
      // Don't set loading to false yet - wait for role-based data
    };

    fetchData();
  }, []);

  // Fetch data when user role and code are set
  useEffect(() => {
    console.log("userRole ", userRole);
    if (!userRole) {
      // Role not yet determined, keep loading
      return;
    }
    
    if (userRole === "admin" || userRole === "superAdmin" || currentUserCode) {
      const fetchRoleBasedData = async () => {
        const promises = [fetchBdmData(), fetchCoachData(), fetchTotalRevenue()];
        if (userRole === "bdm") {
          promises.push(fetchLevelSales());
        }
        await Promise.all(promises);
        // Only set loading to false after ALL data is fetched
        setLoading(false);
      };
      fetchRoleBasedData();
    } else if (userRole === "coach") {
      // For coach, fetch coach data and revenue
      const fetchCoachSpecificData = async () => {
        await Promise.all([fetchCoachData(), fetchTotalRevenue()]);
        setLoading(false);
      };
      fetchCoachSpecificData();
    }
  }, [userRole, currentUserCode]);

  const handleProfileClick = () => {
    setShowProfile(true);
  };

  const handleCloseProfile = () => {
    setShowProfile(false);
  };

  const handleNavigate = (tab: string) => {
    setActiveTab(tab);
    setShowProfile(false); // Close profile when navigating to any other section
  };

  const customerData = [
    {
      name: "Michael Johnson",
      id: "CUST001",
      coach: "Alex Wilson",
      joinDate: "2023-05-15",
      status: "Active",
      transactions: 12,
      totalValue: "$1,240",
      email: "michael.j@example.com",
      phone: "+1-555-0300",
    },
    {
      name: "Sarah Davis",
      id: "CUST002",
      coach: "Emma Brown",
      joinDate: "2023-06-20",
      status: "Active",
      transactions: 8,
      totalValue: "$890",
      email: "sarah.d@example.com",
      phone: "+1-555-0301",
    },
    {
      name: "Robert Wilson",
      id: "CUST003",
      coach: "David Lee",
      joinDate: "2023-07-10",
      status: "Active",
      transactions: 15,
      totalValue: "$1,580",
      email: "robert.w@example.com",
      phone: "+1-555-0302",
    },
  ];

  const renderMainContent = () => {
    switch (activeTab) {
      case "overview":
        return (
          <div className="space-y-6">
            <div className="w-full">
              <PerformanceChart userRole={userRole} currentLoginId={currentLoginId} />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {(userRole === "admin" || userRole === "superAdmin") && (
                <Card>
                  <CardHeader>
                    <CardTitle>Recent Activity</CardTitle>
                    <CardDescription>Latest updates and activities</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <RecentActivity />
                  </CardContent>
                </Card>
              )}

              {userRole === "coach" && <CoachSalesTable currentLoginId={currentLoginId} />}
            </div>
          </div>
        );

      case "bdms":
        if (userRole === "admin" || userRole === "bdm" || userRole === "superAdmin") {
          return (
            <BdmManagement
              bdmData={bdmData}
              userRole={userRole}
              currentLoginId={currentLoginId}
              onDataUpdate={fetchBdmData}
              onViewBdmPerformance={() => {
                setActiveTab("reports");
                setShowBdmPerformanceReport(true);
              }}
            />
          );
        }
        return null;

      case "coaches":
        if (userRole !== "coach") {
          return (
            <CoachManagement
              coachData={coachData}
              bdmData={bdmData}
              userRole={userRole}
              currentUserCode={currentUserCode}
              currentLoginId={currentLoginId}
            />
          );
        }
        return null;

      case "customers":
        return (
          <CustomerManagement
            customerData={customerData}
            coachData={coachData}
            userRole={userRole}
            currentUserCode={currentUserCode}
            currentLoginId={currentLoginId}
          />
        );

      case "performance-bonus":
        if (userRole === "admin" || userRole === "superAdmin") {
          return <MonthlyPBManagement />;
        }
        return null;

      case "rules":
        if (userRole === "admin" || userRole === "superAdmin") {
          return <BusinessRules />;
        }
        return null;

      case "business-rules":
        if (userRole === "admin" || userRole === "superAdmin") {
          return <BusinessRules />;
        }
        return null;

      case "business-rules-bdm":
        if (userRole === "admin" || userRole === "superAdmin") {
          return <BusinessRules roleFilter="BDM" />;
        }
        return null;

      case "business-rules-coach":
        if (userRole === "admin" || userRole === "superAdmin") {
          return <BusinessRules roleFilter="Coach" />;
        }
        return null;

      case "hierarchy":
        return (
          <HierarchyTree
            bdmData={bdmData}
            coachData={coachData}
            userRole={userRole}
            currentUserCode={currentUserCode}
          />
        );

      case "reports":
        return (
          <div className="space-y-6">
            {showBdmPerformanceReport ? (
              <BdmPerformanceReport onBack={() => setShowBdmPerformanceReport(false)} />
            ) : showCoachPerformanceReport ? (
              <CoachPerformanceReport onBack={() => setShowCoachPerformanceReport(false)} />
            ) : showPerformanceBonusReport ? (
              <PerformanceBonusReport
                onBack={() => setShowPerformanceBonusReport(false)}
                userRole={userRole}
                currentLoginId={currentLoginId}
              />
            ) : showLeadershipBonusReport ? (
              <LeadershipBonusReport onBack={() => setShowLeadershipBonusReport(false)} />
            ) : showMonthlyPerformanceManager ? (
              <MonthlyPerformanceManager onBack={() => setShowMonthlyPerformanceManager(false)} />
            ) : (
              <>
                <h2 className="text-2xl font-bold">Reports & Analytics</h2>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <Card>
                    <CardHeader>
                      <CardTitle>Performance Reports</CardTitle>
                      <CardDescription>Detailed performance analytics</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      {userRole !== "coach" && (
                        <Button
                          variant="outline"
                          className="w-full justify-start"
                          onClick={() => setShowBdmPerformanceReport(true)}
                        >
                          <Calendar className="w-4 h-4 mr-2" />
                          BDM Performance Report
                        </Button>
                      )}
                      {userRole !== "coach" && (
                        <Button
                          variant="outline"
                          className="w-full justify-start"
                          onClick={() => setShowCoachPerformanceReport(true)}
                        >
                          <Calendar className="w-4 h-4 mr-2" />
                          Coach Performance Report
                        </Button>
                      )}
                      {userRole !== "coach" && (
                        <Button
                          variant="outline"
                          className="w-full justify-start"
                          onClick={() => setShowLeadershipBonusReport(true)}
                        >
                          <Calendar className="w-4 h-4 mr-2" />
                          Leadership Bonus Report
                        </Button>
                      )}
                      <Button
                        variant="outline"
                        className="w-full justify-start"
                        onClick={() => setShowPerformanceBonusReport(true)}
                      >
                        <Calendar className="w-4 h-4 mr-2" />
                        Performance Bonus Report {userRole === "coach" ? "(Your Report)" : ""}
                      </Button>
                      {userRole === "admin" && (
                        <>
                          <Button
                            variant="outline"
                            className="w-full justify-start"
                            onClick={() => setShowMonthlyPerformanceManager(true)}
                          >
                            <Calendar className="w-4 h-4 mr-2" />
                            Monthly Performance Manager
                          </Button>
                          <Button
                            variant="outline"
                            className="w-full justify-start"
                            onClick={() => setActiveTab("label-changes")}
                          >
                            <TrendingUp className="w-4 h-4 mr-2" />
                            Label Change Report
                          </Button>
                          <Button
                            variant="outline"
                            className="w-full justify-start"
                            onClick={() => setActiveTab("super-admin-management")}
                          >
                            <Shield className="w-4 h-4 mr-2" />
                            Super Admin Management
                          </Button>
                        </>
                      )}
                    </CardContent>
                  </Card>

                  {userRole !== "coach" && (
                    <Card>
                      <CardHeader>
                        <CardTitle>Business Plans</CardTitle>
                        <CardDescription>Manage commission structures and bonuses</CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <Button
                          variant="outline"
                          className="w-full justify-start"
                          onClick={() => setActiveTab("business-rules-bdm")}
                        >
                          <Target className="w-4 h-4 mr-2" />
                          BDM Business Plans
                        </Button>
                        <Button
                          variant="outline"
                          className="w-full justify-start"
                          onClick={() => setActiveTab("business-rules-coach")}
                        >
                          <Target className="w-4 h-4 mr-2" />
                          Coach Business Plans
                        </Button>
                        <Button
                          variant="outline"
                          className="w-full justify-start"
                          onClick={() => setActiveTab("business-rules")}
                        >
                          <IndianRupee className="w-4 h-4 mr-2" />
                          Commission Settings
                        </Button>
                      </CardContent>
                    </Card>
                  )}
                </div>
              </>
            )}
          </div>
        );

      case "label-changes":
        if (userRole === "admin") {
          return <LabelChangeReport onBack={() => setActiveTab("reports")} />;
        }
        return null;

      case "branches":
        if (userRole === "admin" || userRole === "superAdmin") {
          return <BranchManagement />;
        }
        return null;

      case "super-admin-management":
        if (userRole === "admin" || userRole === "superAdmin") {
          return (
            <SuperAdminLayout
              userRole={userRole as 'admin' | 'superAdmin'}
              currentUserCode={currentUserCode}
              currentLoginId={currentLoginId}
              bdmData={bdmData}
              coachData={coachData}
              userName={userName}
            />
          );
        }
        return null;

      case "sales-upload":
        if (userRole === "admin") {
          return <SalesUpload />;
        }
        return null;

      case "sales-upload-history":
        if (userRole === "admin") {
          return <SalesUploadHistory />;
        }
        return null;

      case "shopify-sales":
        if (userRole === "admin") {
          return <ShopifyOrdersSync />;
        }
        return null;
        return null;

      default:
        return null;
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <SidebarProvider>
      <div className="min-h-screen w-full flex bg-gradient-to-br from-slate-50 to-blue-50">
        <AppSidebar userRole={userRole} onNavigate={handleNavigate} activeTab={activeTab} />

        <div className="flex-1 flex flex-col min-h-screen">
          <div className="sticky top-0 z-10 flex items-center justify-between p-4 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
            <div className="flex items-center gap-4">
              <SidebarTrigger />
              <div className="hidden lg:block">
                <h1 className="text-lg font-semibold capitalize">
                  {activeTab === "overview" ? "Dashboard" : activeTab.replace(/[-_]/g, " ")}
                </h1>
              </div>
            </div>
            <DashboardNav
              userRole={userRole}
              onProfileClick={userRole !== "admin" && userRole !== "superAdmin" ? handleProfileClick : undefined}
              onLogout={handleLogout}
              userName={userName}
              loginId={currentLoginId}
              superAdminName={superAdminName}
              username={userEmail}
            />
          </div>

          <main className="flex-1 overflow-y-auto container mx-auto px-4 sm:px-6 py-4 sm:py-8">
            {/* Show Profile if requested */}
            {showProfile ? (
              <DynamicProfile 
                userName={userName}
                userEmail={userEmail}
                userRole={userRole}
                onClose={handleCloseProfile}
                loginId={currentLoginId}
              />
            ) : (
              <>
                {/* Show dashboard stats only on overview tab */}
                {activeTab === "overview" && (
                  <>
                    <div className="mb-8">
                      <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-2">
                        Welcome, {userName}
                      </h1>
                      <p className="text-gray-600">Here's what's happening with your business.</p>
                    </div>

                    {/* Stats Overview */}
                    {loading ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 mb-8">
                        {userRole !== "coach" && (
                          <>
                            <Card className="animate-pulse">
                              <CardContent className="p-6">
                                <div className="h-20 bg-muted rounded"></div>
                              </CardContent>
                            </Card>
                            <Card className="animate-pulse">
                              <CardContent className="p-6">
                                <div className="h-20 bg-muted rounded"></div>
                              </CardContent>
                            </Card>
                          </>
                        )}
                        <Card className="animate-pulse">
                          <CardContent className="p-6">
                            <div className="h-20 bg-muted rounded"></div>
                          </CardContent>
                        </Card>
                        <Card className="animate-pulse">
                          <CardContent className="p-6">
                            <div className="h-20 bg-muted rounded"></div>
                          </CardContent>
                        </Card>
                      </div>
                    ) : (
                      <>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 mb-8">
                        {userRole !== "coach" && userRole !== "bdm" && (
                          <>
                            <div onClick={() => setActiveTab("bdms")} className="cursor-pointer">
                              <StatsCard
                                title="Total BDMs"
                                value={bdmData.length.toString()}
                                change="+12%"
                                icon={Users}
                                trend="up"
                              />
                            </div>
                            <div onClick={() => setActiveTab("coaches")} className="cursor-pointer">
                              <StatsCard
                                title="Active Coaches"
                                value={coachData.length.toString()}
                                change="+8%"
                                icon={Target}
                                trend="up"
                              />
                            </div>
                          </>
                        )}
                        {userRole === "bdm" && (
                          <>
                            <div onClick={() => setActiveTab("reports")} className="cursor-pointer">
                              <StatsCard
                                title="Personal Sales"
                                value={`₹${personalSales.toLocaleString()}`}
                                change="Current Month"
                                icon={IndianRupee}
                                trend="up"
                              />
                            </div>
                            <div onClick={() => setActiveTab("reports")} className="cursor-pointer">
                              <StatsCard
                                title="Sales by Coaches"
                                value={`₹${coachSales.toLocaleString()}`}
                                change="Current Month"
                                icon={Users}
                                trend="up"
                              />
                            </div>
                          </>
                        )}
                        {(userRole === "admin" || userRole === "coach") && (
                          <div onClick={() => setActiveTab("reports")} className="cursor-pointer">
                            <StatsCard
                              title="Current month sale"
                              value={`₹${totalRevenue.toLocaleString()}`}
                              change={growthRate}
                              icon={IndianRupee}
                              trend={
                                growthRate.startsWith("+") || (!growthRate.startsWith("-") && growthRate !== "0%")
                                  ? "up"
                                  : "down"
                              }
                            />
                          </div>
                        )}
                        <StatsCard
                          title="Growth Rate"
                          value={growthRate}
                          change={growthRate}
                          icon={TrendingUp}
                          trend={
                            growthRate.startsWith("+") || (!growthRate.startsWith("-") && growthRate !== "0%") ? "up" : "down"
                          }
                        />
                        </div>

                        {/* Level Sales Cards for BDM Users */}
                        {userRole === "bdm" && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 mb-8">
                            <StatsCard
                              title="Level 1 Sales (Current Month)"
                              value={`₹${level1Sales.toLocaleString()}`}
                              change="Level 1"
                              icon={Users}
                              trend="up"
                            />
                            <StatsCard
                              title="Level 2 Sales (Current Month)"
                              value={`₹${level2Sales.toLocaleString()}`}
                              change="Level 2"
                              icon={Users}
                              trend="up"
                            />
                            <StatsCard
                              title="Level 3 Sales (Current Month)"
                              value={`₹${level3Sales.toLocaleString()}`}
                              change="Level 3"
                              icon={Users}
                              trend="up"
                            />
                          </div>
                        )}
                      </>
                    )}
                  </>
                )}

                {/* Main Content */}
                {activeTab === "sales-report" ? (
              <SalesReport
                currentLoginId={currentLoginId}
                userRole={userRole}
                onBack={() => setActiveTab("overview")}
              />
            ) : activeTab === "email-change-requests" ? (
              <EmailChangeRequests />
            ) : activeTab === "my-email-requests" ? (
              <MyEmailRequests
                userData={{
                  login_id: currentLoginId,
                  role: userRole,
                  name: userName,
                  id: currentUserCode,
                  email: userEmail,
                  phone: "",
                  joinDate: "",
                }}
              />
            ) : activeTab === "bdm-approvals" ? (
              <div className="space-y-6">
                {userRole === "admin" && <BdmApprovalManagement userRole={userRole} />}
                {userRole === "bdm" && <BdmReapprovalRequest currentLoginId={currentLoginId} userRole={userRole} />}
              </div>
                ) : (
                  renderMainContent()
                )}
              </>
            )}
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
};

export default Index;
