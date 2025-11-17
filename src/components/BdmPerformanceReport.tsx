import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowLeft, Users, IndianRupee, Target, Calendar, Filter, Download } from "lucide-react";
import { LeadershipBonusReport } from "./LeadershipBonusReport";
import { supabase } from "@/integrations/supabase/client";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import * as XLSX from 'xlsx';
import { PerformanceBonusReport } from "./PerformanceBonusReport";

interface BdmPerformanceData {
  id: number;
  login_id: number;
  name: string;
  code: string;
  current_label: string;
  earnings: number;
  coachCount: number;
  coachEarnings: number;
  coaches: CoachData[];
  commission: number;
  personalCommission: number; // 14% of BDM earnings
  performanceBonus: number;
  leadershipBonus: number;
}

interface CoachData {
  id: number;
  login_id: number;
  name: string;
  code: string;
  current_label: string;
  branch: string;
  earnings: number;
  customers: CustomerData[];
  created_at: string;
  customerCount: number;
  coach_current_label: string;
  commission: number;
  performanceBonus: number;
}

interface CustomerData {
  id: number;
  name: string;
  code: string;
  mobile_number: string;
  address: string;
  age: number;
  sales: SalesData[];
  totalSales: number;
}

interface SalesData {
  id: number;
  amount: number;
  created_at: string;
}

interface BdmPerformanceReportProps {
  onBack: () => void;
}

export const BdmPerformanceReport = ({ onBack }: BdmPerformanceReportProps) => {
  const [bdmPerformanceData, setBdmPerformanceData] = useState<BdmPerformanceData[]>([]);
  const [selectedBdm, setSelectedBdm] = useState<BdmPerformanceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [showPerformanceBonus, setShowPerformanceBonus] = useState(false);
  const [showLeadershipBonus, setShowLeadershipBonus] = useState(false);
  const [performanceBonusType, setPerformanceBonusType] = useState<'coach' | 'bdm'>('coach');
  const [monthlyPB, setMonthlyPB] = useState<number>(0);
  
  // Initialize with current month's first and last date
  const getCurrentMonthDates = () => {
    const now = new Date();
    const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
    const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    
    return {
      start: firstDay.toISOString().split('T')[0],
      end: lastDay.toISOString().split('T')[0]
    };
  };
  
  const currentMonthDates = getCurrentMonthDates();
  const [startDate, setStartDate] = useState(currentMonthDates.start);
  const [endDate, setEndDate] = useState(currentMonthDates.end);
  const [searchTerm, setSearchTerm] = useState("");
  
  // Reset pagination or update when search changes
  useEffect(() => {
    // You can add any search-related side effects here
  }, [searchTerm]);

  const fetchSelectedBdmData = async () => {
    if (!selectedBdm) return;
    
    try {
      setLoading(true);
      
      // Recalculate selected BDM's earnings with date filter
      const { data: bdmCustomers } = await supabase
        .from('tbl_customer')
        .select('id')
        .eq('bdm_id', selectedBdm.login_id)
        .eq('coach_id', 0)
        .eq('status', 1);

      let bdmEarnings = 0;
      if (bdmCustomers && bdmCustomers.length > 0) {
        const customerIds = bdmCustomers.map(c => c.id);
        let bdmSalesQuery = supabase
          .from('tbl_sales')
          .select('amount')
          .in('customer_id', customerIds)
          .neq('status', 0);

        if (startDate) {
          bdmSalesQuery = bdmSalesQuery.gte('created_at', startDate);
        }
        if (endDate) {
          bdmSalesQuery = bdmSalesQuery.lte('created_at', endDate + 'T23:59:59.999Z');
        }

        const { data: bdmSales } = await bdmSalesQuery;
        bdmEarnings = bdmSales?.reduce((sum, sale) => sum + (Number(sale.amount) || 0), 0) || 0;
      }

      // Fetch coaches under this BDM
      const { data: coaches } = await supabase
        .from('tbl_coach_details')
        .select('id, login_id, coach_name, coach_code, coach_current_label, coach_branch, created_at')
        .eq('reff_bdm_id', selectedBdm.id)
        .eq('status', 1)
        .order('created_at', { ascending: false });

      // Fetch business rules for coach commission calculation
      const { data: coachBusinessRules } = await supabase
        .from('tbl_business_rule')
        .select('label, commission')
        .neq('status', 0)
        .eq('role', 'Coach');

      const coachData: CoachData[] = [];
      let totalCoachEarnings = 0;

      if (coaches) {
        for (const coach of coaches) {
          // Fetch customers under this coach
          const { data: coachCustomers } = await supabase
            .from('tbl_customer')
            .select('id, customer_name, customer_code, customer_mobile_number, customer_address, customer_age')
            .eq('coach_id', coach.login_id)
            .eq('status', 1);

          const customerData: CustomerData[] = [];
          let coachEarnings = 0;

          if (coachCustomers) {
            for (const customer of coachCustomers) {
              // Fetch sales for each customer with date filtering
              let customerSalesQuery = supabase
                .from('tbl_sales')
                .select('id, amount, created_at')
                .eq('customer_id', customer.id)
                .neq('status', 0);

              if (startDate) {
                customerSalesQuery = customerSalesQuery.gte('created_at', startDate);
              }
              if (endDate) {
                customerSalesQuery = customerSalesQuery.lte('created_at', endDate + 'T23:59:59.999Z');
              }

              const { data: customerSales } = await customerSalesQuery.order('created_at', { ascending: false });

              const salesData: SalesData[] = customerSales?.map(sale => ({
                id: sale.id,
                amount: Number(sale.amount) || 0,
                created_at: sale.created_at
              })) || [];

              const customerTotalSales = salesData.reduce((sum, sale) => sum + sale.amount, 0);
              coachEarnings += customerTotalSales;

              customerData.push({
                id: customer.id,
                name: customer.customer_name || '',
                code: customer.customer_code || '',
                mobile_number: customer.customer_mobile_number || '',
                address: customer.customer_address || '',
                age: customer.customer_age || 0,
                sales: salesData,
                totalSales: customerTotalSales
              });
            }
          }

          // Calculate coach commission based on coach_current_label
          let coachCommission = 0;
          const coachType = coach.coach_current_label || '';
          const coachRule = coachBusinessRules?.find(rule => rule.label === coachType);
          if (coachRule && coachRule.commission) {
            const commissionRate = parseFloat(coachRule.commission) / 100;
            coachCommission = coachEarnings * commissionRate;
          }

          totalCoachEarnings += coachEarnings;
          coachData.push({
            id: coach.id,
            login_id: coach.login_id,
            name: coach.coach_name || '',
            code: coach.coach_code || '',
            current_label: coach.coach_current_label || '',
            branch: coach.coach_branch || '',
            earnings: coachEarnings,
            customers: customerData,
            created_at: coach.created_at,
            customerCount: customerData.length,
            coach_current_label: coachType,
            commission: coachCommission,
            performanceBonus: 0 // For now, setting to 0 - can be calculated based on specific business logic
          });
        }
      }

      // Calculate personal commission (14% of BDM earnings)
      const personalCommission = bdmEarnings * 0.14;

      // Update selected BDM with filtered data
      setSelectedBdm({
        ...selectedBdm,
        earnings: bdmEarnings,
        coachCount: coaches?.length || 0,
        coachEarnings: totalCoachEarnings,
        coaches: coachData,
        personalCommission
      });
    } catch (error) {
      console.error('Error fetching selected BDM data:', error);
    } finally {
      setLoading(false);
    }
  };

  const exportToExcel = async () => {
    if (!selectedBdm || selectedBdm.coaches.length === 0) return;
    
    try {
      // Export the performance summary data as shown in the list
      const worksheetData = selectedBdm.coaches.map((coach, index) => ({
        'S.No': index + 1,
        'Coach ID': coach.code,
        'Coach Name': coach.name,
        'Branch': coach.branch || 'N/A',
        'Added Date': new Date(coach.created_at).toLocaleDateString(),
        'Revenue Generated': `₹${coach.earnings.toLocaleString()}`,
        'Customers Added': coach.customerCount
      }));

      const worksheet = XLSX.utils.json_to_sheet(worksheetData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Performance Summary');
      
      const fileName = `${selectedBdm.name}_Performance_Summary_${new Date().toISOString().split('T')[0]}.xlsx`;
      XLSX.writeFile(workbook, fileName);
    } catch (error) {
      console.error('Error exporting to Excel:', error);
      alert('Failed to export data to Excel');
    }
  };

  const fetchBdmPerformanceData = async () => {
    try {
      setLoading(true);
      
      // Fetch all BDMs
      const { data: bdms, error: bdmError } = await supabase
        .from('tbl_bdm_details')
        .select('id, login_id, bdm_name, bdm_code, bdm_current_label, bdm_type')
        .eq('status', 1)
        .order('bdm_name');

      if (bdmError) {
        console.error('Error fetching BDMs:', bdmError);
        return;
      }

      if (!bdms) return;

      // Fetch business rules for commission calculation
      const { data: businessRules } = await supabase
        .from('tbl_business_rule')
        .select('label, commission')
        .neq('status', 0)
        .eq('role', 'BDM');

      // Fetch business rules for coach commission calculation
      const { data: coachBusinessRules } = await supabase
        .from('tbl_business_rule')
        .select('label, commission')
        .neq('status', 0)
        .eq('role', 'Coach');

      const performanceData = await Promise.all(
        bdms.map(async (bdm) => {
          // Calculate BDM earnings (customers with coach_id = 0)
          const { data: bdmCustomers } = await supabase
            .from('tbl_customer')
            .select('id')
            .eq('bdm_id', bdm.login_id)
            .eq('coach_id', 0)
            .eq('status', 1);

          let bdmEarnings = 0;
          if (bdmCustomers && bdmCustomers.length > 0) {
            const customerIds = bdmCustomers.map(c => c.id);
            let bdmSalesQuery = supabase
              .from('tbl_sales')
              .select('amount')
              .in('customer_id', customerIds)
              .neq('status', 0);

            if (startDate) {
              bdmSalesQuery = bdmSalesQuery.gte('created_at', startDate);
            }
            if (endDate) {
              bdmSalesQuery = bdmSalesQuery.lte('created_at', endDate + 'T23:59:59.999Z');
            }

            const { data: bdmSales } = await bdmSalesQuery;
            bdmEarnings = bdmSales?.reduce((sum, sale) => sum + (Number(sale.amount) || 0), 0) || 0;
          }

          // Fetch coaches under this BDM with date filtering
          let coachQuery = supabase
            .from('tbl_coach_details')
            .select('id, login_id, coach_name, coach_code, coach_current_label, coach_branch, created_at')
            .eq('reff_bdm_id', bdm.id)
            .eq('status', 1);

          if (startDate) {
            coachQuery = coachQuery.gte('created_at', startDate);
          }
          if (endDate) {
            coachQuery = coachQuery.lte('created_at', endDate + 'T23:59:59.999Z');
          }

          const { data: coaches } = await coachQuery.order('created_at', { ascending: false });

          const coachData: CoachData[] = [];
          let totalCoachEarnings = 0;

          if (coaches) {
            for (const coach of coaches) {
              // Fetch customers under this coach
              const { data: coachCustomers } = await supabase
                .from('tbl_customer')
                .select('id, customer_name, customer_code, customer_mobile_number, customer_address, customer_age')
                .eq('coach_id', coach.login_id)
                .eq('status', 1);

              const customerData: CustomerData[] = [];
              let coachEarnings = 0;

              if (coachCustomers) {
                for (const customer of coachCustomers) {
                  // Fetch sales for each customer with date filtering
                  let customerSalesQuery = supabase
                    .from('tbl_sales')
                    .select('id, amount, created_at')
                    .eq('customer_id', customer.id)
                    .neq('status', 0);

                  if (startDate) {
                    customerSalesQuery = customerSalesQuery.gte('created_at', startDate);
                  }
                  if (endDate) {
                    customerSalesQuery = customerSalesQuery.lte('created_at', endDate + 'T23:59:59.999Z');
                  }

                  const { data: customerSales } = await customerSalesQuery.order('created_at', { ascending: false });

                  const salesData: SalesData[] = customerSales?.map(sale => ({
                    id: sale.id,
                    amount: Number(sale.amount) || 0,
                    created_at: sale.created_at
                  })) || [];

                  const customerTotalSales = salesData.reduce((sum, sale) => sum + sale.amount, 0);
                  coachEarnings += customerTotalSales;

                  customerData.push({
                    id: customer.id,
                    name: customer.customer_name || '',
                    code: customer.customer_code || '',
                    mobile_number: customer.customer_mobile_number || '',
                    address: customer.customer_address || '',
                    age: customer.customer_age || 0,
                    sales: salesData,
                    totalSales: customerTotalSales
                  });
                }
              }

              // Calculate coach commission based on coach_current_label
              let coachCommission = 0;
              const coachType = coach.coach_current_label || '';
              const coachRule = coachBusinessRules?.find(rule => rule.label === coachType);
              if (coachRule && coachRule.commission) {
                const commissionRate = parseFloat(coachRule.commission) / 100;
                coachCommission = coachEarnings * commissionRate;
              }

              totalCoachEarnings += coachEarnings;
              coachData.push({
                id: coach.id,
                login_id: coach.login_id,
                name: coach.coach_name || '',
                code: coach.coach_code || '',
                current_label: coach.coach_current_label || '',
                branch: coach.coach_branch || '',
                earnings: coachEarnings,
                customers: customerData,
                created_at: coach.created_at,
                customerCount: customerData.length,
                coach_current_label: coachType,
                commission: coachCommission,
                performanceBonus: 0 // For now, setting to 0 - can be calculated based on specific business logic
              });
            }
          }

          // Calculate BDM commission based on BDM earnings only (not total earnings)
          let commission = 0;
          const bdmLabel = bdm.bdm_current_label || '';
          
          // Find commission rate from business rules using bdm_current_label
          const rule = businessRules?.find(rule => rule.label === bdmLabel);
          if (rule && rule.commission) {
            const commissionRate = parseFloat(rule.commission) / 100;
            commission = bdmEarnings * commissionRate; // Calculate on BDM earnings only
          }

          // Calculate personal commission (14% of BDM earnings)
          const personalCommission = bdmEarnings * 0.14;

          // For now, setting PB and LB to 0 - these can be calculated based on specific business logic
          const performanceBonus = 0;
          const leadershipBonus = 0;

          return {
            id: bdm.id,
            login_id: bdm.login_id,
            name: bdm.bdm_name || '',
            code: bdm.bdm_code || '',
            current_label: bdm.bdm_current_label || '',
            earnings: bdmEarnings,
            coachCount: coaches?.length || 0,
            coachEarnings: totalCoachEarnings,
            coaches: coachData,
            commission,
            personalCommission,
            performanceBonus,
            leadershipBonus
          };
        })
      );

      setBdmPerformanceData(performanceData);
    } catch (error) {
      console.error('Error fetching BDM performance data:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchMonthlyPB = async () => {
    try {
      // For now, using a default value of 100000 for monthly PB
      // This will be fetched from tbl_monthly_PB table once it's properly set up
      setMonthlyPB(100000);
    } catch (error) {
      console.error('Error fetching monthly PB:', error);
      setMonthlyPB(100000);
    }
  };

  const fetchCoachPerformanceBonus = async () => {
    try {
      setLoading(true);
      
      // Fetch monthly PB first
      await fetchMonthlyPB();
      
      // Fetch all coaches
      const { data: coaches } = await supabase
        .from('tbl_coach_details')
        .select('id, login_id, coach_name, coach_code, coach_current_label, coach_branch, created_at')
        .eq('status', 1)
        .order('coach_name');

      if (!coaches) return;

      // Fetch business rules for coach commission calculation
      const { data: coachBusinessRules } = await supabase
        .from('tbl_business_rule')
        .select('label, commission')
        .neq('status', 0)
        .eq('role', 'Coach');

      const coachPerformanceData = await Promise.all(
        coaches.map(async (coach) => {
          // Calculate coach earnings
          const { data: coachCustomers } = await supabase
            .from('tbl_customer')
            .select('id')
            .eq('coach_id', coach.login_id)
            .eq('status', 1);

          let coachEarnings = 0;
          if (coachCustomers && coachCustomers.length > 0) {
            const customerIds = coachCustomers.map(c => c.id);
            let coachSalesQuery = supabase
              .from('tbl_sales')
              .select('amount')
              .in('customer_id', customerIds)
              .neq('status', 0);

            if (startDate) {
              coachSalesQuery = coachSalesQuery.gte('created_at', startDate);
            }
            if (endDate) {
              coachSalesQuery = coachSalesQuery.lte('created_at', endDate + 'T23:59:59.999Z');
            }

            const { data: coachSales } = await coachSalesQuery;
            coachEarnings = coachSales?.reduce((sum, sale) => sum + (Number(sale.amount) || 0), 0) || 0;
          }

          // Calculate coach commission
          let coachCommission = 0;
          const coachType = coach.coach_current_label || '';
          const coachRule = coachBusinessRules?.find(rule => rule.label === coachType);
          if (coachRule && coachRule.commission) {
            const commissionRate = parseFloat(coachRule.commission) / 100;
            coachCommission = coachEarnings * commissionRate;
          }

          // Calculate performance bonus for Star Coach and Super Star Coach
          let performanceBonus = 0;
          if (coachType === 'Star Coach' || coachType === 'Super Star Coach') {
            performanceBonus = monthlyPB * 0.01; // 1% of monthly PB
          }

          return {
            id: coach.id,
            login_id: coach.login_id,
            name: coach.coach_name || '',
            code: coach.coach_code || '',
            current_label: coach.coach_current_label || '',
            branch: coach.coach_branch || '',
            earnings: coachEarnings,
            customers: [],
            created_at: coach.created_at,
            customerCount: coachCustomers?.length || 0,
            coach_current_label: coachType,
            commission: coachCommission,
            performanceBonus
          };
        })
      );

      return coachPerformanceData;
    } catch (error) {
      console.error('Error fetching coach performance bonus data:', error);
      return [];
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBdmPerformanceData();
    fetchMonthlyPB();
  }, []);

  if (showLeadershipBonus) {
    return <LeadershipBonusReport onBack={() => setShowLeadershipBonus(false)} />;
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" onClick={onBack}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Reports
          </Button>
          <h2 className="text-2xl font-bold">BDM Performance Report</h2>
        </div>
        <div className="text-center py-8">Loading performance data...</div>
      </div>
    );
  }

  if (selectedBdm) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button variant="ghost" onClick={() => setSelectedBdm(null)}>
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to BDM List
            </Button>
            <h2 className="text-2xl font-bold">{selectedBdm.name} - Performance Details</h2>
          </div>
          <Button
            onClick={exportToExcel}
            className="flex items-center gap-2"
            variant="outline"
          >
            <Download className="h-4 w-4" />
            Export to Excel
          </Button>
        </div>

        {/* Date Filter for BDM Details */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Filter className="w-4 h-4" />
              Date Filter
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-4">
              <div className="flex-1">
                <Label htmlFor="bdmStartDate">Start Date</Label>
                <Input
                  id="bdmStartDate"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="mt-1"
                />
              </div>
              <div className="flex-1">
                <Label htmlFor="bdmEndDate">End Date</Label>
                <Input
                  id="bdmEndDate"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="mt-1"
                />
              </div>
              <div className="flex items-end">
                <Button 
                  onClick={fetchSelectedBdmData}
                  className="flex items-center gap-2"
                >
                  <Calendar className="w-4 h-4" />
                  Apply Filter
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* BDM Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-gray-600">BDM Earnings</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <IndianRupee className="w-4 h-4 text-green-600" />
                <span className="text-2xl font-bold text-green-600">
                  ₹{selectedBdm.earnings.toLocaleString()}
                </span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-gray-600">Current Tag</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <Target className="w-4 h-4 text-blue-600" />
                <span className="text-xl font-semibold text-blue-600">
                  {selectedBdm.current_label || 'No Tag'}
                </span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-gray-600">Total Coaches</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-purple-600" />
                <span className="text-2xl font-bold text-purple-600">
                  {selectedBdm.coachCount}
                </span>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Coaches Table */}
        <Card>
          <CardHeader>
            <CardTitle>Coaches Under {selectedBdm.name}</CardTitle>
            <CardDescription>Performance summary of all coaches managed by this BDM</CardDescription>
          </CardHeader>
          <CardContent>
            {selectedBdm.coaches.length > 0 ? (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-16">S.No</TableHead>
                      <TableHead>Coach ID</TableHead>
                      <TableHead>Coach Name</TableHead>
                       <TableHead>Branch</TableHead>
                       <TableHead>Added Date</TableHead>
                       <TableHead>Revenue Generated</TableHead>
                       <TableHead>Customers Added</TableHead>
                       <TableHead>Commission</TableHead>
                       <TableHead>PB</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {selectedBdm.coaches.map((coach, index) => (
                      <TableRow key={coach.id}>
                        <TableCell className="font-medium">{index + 1}</TableCell>
                        <TableCell>{coach.code}</TableCell>
                        <TableCell>
                          <div>
                            <div className="font-medium">{coach.name}</div>
                            <div className="text-sm text-muted-foreground">
                              {coach.current_label || 'No Tag'}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <span className="text-sm text-muted-foreground">
                            {coach.branch || 'No Branch'}
                          </span>
                        </TableCell>
                        <TableCell>
                          {new Date(coach.created_at).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: '2-digit',
                            year: 'numeric'
                          })}
                        </TableCell>
                        <TableCell>
                          <span className="font-semibold text-green-600">
                            ₹{coach.earnings.toLocaleString()}
                          </span>
                        </TableCell>
                         <TableCell>
                           <span className="font-medium text-purple-600">
                             {coach.customerCount}
                           </span>
                         </TableCell>
                         <TableCell>
                           <span className="font-semibold text-green-600">
                             ₹{coach.commission.toLocaleString()}
                           </span>
                         </TableCell>
                         <TableCell>
                           <span className="font-semibold text-blue-600">
                             ₹{coach.performanceBonus.toLocaleString()}
                           </span>
                         </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <div className="text-center py-8 text-gray-500">
                No coaches found under this BDM
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" onClick={onBack}>
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Reports
        </Button>
        <h2 className="text-2xl font-bold">BDM Performance Report</h2>
      </div>

      {/* Date Filter */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="w-4 h-4" />
            Date Filter
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-4">
            <div className="flex-1">
              <Label htmlFor="startDate">Start Date</Label>
              <Input
                id="startDate"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="mt-1"
              />
            </div>
            <div className="flex-1">
              <Label htmlFor="endDate">End Date</Label>
              <Input
                id="endDate"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="mt-1"
              />
            </div>
            <div className="flex items-end">
              <Button 
                onClick={fetchBdmPerformanceData}
                className="flex items-center gap-2"
              >
                <Calendar className="w-4 h-4" />
                Apply Filter
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Performance Bonus Button */}
      <div className="flex justify-end mb-4">
        <Button
          onClick={() => setShowPerformanceBonus(!showPerformanceBonus)}
          variant={showPerformanceBonus ? "default" : "outline"}
          className="flex items-center gap-2"
        >
          <Target className="w-4 h-4" />
          {showPerformanceBonus ? "Hide Performance Bonus" : "Show Performance Bonus"}
        </Button>
      </div>

      {showPerformanceBonus ? (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Target className="w-4 h-4" />
                  Performance Bonus Overview
                </CardTitle>
                <CardDescription>
                  Performance bonus breakdown by role
                </CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant={performanceBonusType === 'coach' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setPerformanceBonusType('coach')}
                >
                  Coach
                </Button>
                <Button
                  variant={performanceBonusType === 'bdm' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setPerformanceBonusType('bdm')}
                >
                  BDM
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {performanceBonusType === 'coach' ? (
              <CoachPerformanceBonusTable 
                startDate={startDate} 
                endDate={endDate} 
                monthlyPB={monthlyPB}
              />
            ) : (
              <BdmPerformanceBonusTable 
                bdmData={bdmPerformanceData}
              />
            )}
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <div className="flex justify-between items-center">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Users className="w-4 h-4" />
                  All BDMs Performance Overview
                </CardTitle>
                <CardDescription>
                  Click on a BDM to view detailed performance breakdown
                </CardDescription>
              </div>
              <div className="flex gap-2">
                <Button onClick={() => setShowLeadershipBonus(true)} variant="outline">
                  Show Leadership Bonus
                </Button>
                <Button onClick={exportToExcel} variant="outline">
                  <Download className="h-4 w-4 mr-2" />
                  Export to Excel
                </Button>
              </div>
            </div>
          </CardHeader>
        <CardContent>
          {/* Search Field */}
          <div className="mb-4">
            <Label htmlFor="bdm-performance-search" className="text-sm font-medium mb-2 block">
              Search BDMs
            </Label>
            <Input
              id="bdm-performance-search"
              placeholder="Search BDMs by name or code..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="max-w-md"
            />
          </div>

          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                   <TableHead>S.No</TableHead>
                   <TableHead>BDM ID</TableHead>
                   <TableHead>BDM Name</TableHead>
                   <TableHead>Current Tag</TableHead>
                   <TableHead>BDM Earnings</TableHead>
                   <TableHead>Personal Commission (14%)</TableHead>
                   <TableHead>Coach Count</TableHead>
                   <TableHead>Coach Earnings</TableHead>
                   <TableHead>Total Earnings</TableHead>
                   <TableHead>Commission</TableHead>
                   <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {bdmPerformanceData
                  .filter(bdm => 
                    bdm.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                    bdm.code.toLowerCase().includes(searchTerm.toLowerCase())
                  )
                  .map((bdm, index) => (
                  <TableRow key={bdm.id}>
                    <TableCell>{index + 1}</TableCell>
                    <TableCell className="font-medium">{bdm.code}</TableCell>
                    <TableCell>{bdm.name}</TableCell>
                    <TableCell>{bdm.current_label || 'No Tag'}</TableCell>
                     <TableCell>₹{bdm.earnings.toLocaleString()}</TableCell>
                     <TableCell className="text-blue-600 font-semibold">₹{bdm.personalCommission.toLocaleString()}</TableCell>
                     <TableCell>{bdm.coachCount}</TableCell>
                     <TableCell>₹{bdm.coachEarnings.toLocaleString()}</TableCell>
                     <TableCell className="font-semibold">₹{(bdm.earnings + bdm.coachEarnings).toLocaleString()}</TableCell>
                     <TableCell className="text-green-600">₹{bdm.commission.toLocaleString()}</TableCell>
                     <TableCell>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setSelectedBdm(bdm)}
                        >
                          View Details
                        </Button>
                      </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {bdmPerformanceData.length === 0 && (
              <div className="text-center py-8 text-gray-500">
                No BDM data available
              </div>
            )}
          </div>
        </CardContent>
      </Card>
      )}
    </div>
  );
};

// Component for Coach Performance Bonus Table
const CoachPerformanceBonusTable = ({ 
  startDate, 
  endDate, 
  monthlyPB 
}: { 
  startDate: string; 
  endDate: string; 
  monthlyPB: number; 
}) => {
  const [coachData, setCoachData] = useState<CoachData[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchCoachPerformanceBonus = async () => {
      try {
        setLoading(true);
        
        // Fetch all coaches
        const { data: coaches } = await supabase
          .from('tbl_coach_details')
          .select('id, login_id, coach_name, coach_code, coach_current_label, coach_branch, created_at')
          .eq('status', 1)
          .order('coach_name');

        if (!coaches) return;

        // Fetch business rules for coach commission calculation
        const { data: coachBusinessRules } = await supabase
          .from('tbl_business_rule')
          .select('label, commission')
          .neq('status', 0)
          .eq('role', 'Coach');

        const coachPerformanceData = await Promise.all(
          coaches.map(async (coach) => {
            // Calculate coach earnings
            const { data: coachCustomers } = await supabase
              .from('tbl_customer')
              .select('id')
              .eq('coach_id', coach.login_id)
              .eq('status', 1);

            let coachEarnings = 0;
            if (coachCustomers && coachCustomers.length > 0) {
              const customerIds = coachCustomers.map(c => c.id);
              let coachSalesQuery = supabase
                .from('tbl_sales')
                .select('amount')
                .in('customer_id', customerIds)
                .neq('status', 0);

              if (startDate) {
                coachSalesQuery = coachSalesQuery.gte('created_at', startDate);
              }
              if (endDate) {
                coachSalesQuery = coachSalesQuery.lte('created_at', endDate + 'T23:59:59.999Z');
              }

              const { data: coachSales } = await coachSalesQuery;
              coachEarnings = coachSales?.reduce((sum, sale) => sum + (Number(sale.amount) || 0), 0) || 0;
            }

            // Calculate coach commission
            let coachCommission = 0;
            const coachType = coach.coach_current_label || '';
            const coachRule = coachBusinessRules?.find(rule => rule.label === coachType);
            if (coachRule && coachRule.commission) {
              const commissionRate = parseFloat(coachRule.commission) / 100;
              coachCommission = coachEarnings * commissionRate;
            }

            // Calculate performance bonus for Star Coach and Super Star Coach
            let performanceBonus = 0;
            if (coachType === 'Star Coach' || coachType === 'Super Star Coach') {
              performanceBonus = monthlyPB * 0.01; // 1% of monthly PB
            }

            return {
              id: coach.id,
              login_id: coach.login_id,
              name: coach.coach_name || '',
              code: coach.coach_code || '',
              current_label: coach.coach_current_label || '',
              branch: coach.coach_branch || '',
              earnings: coachEarnings,
              customers: [],
              created_at: coach.created_at,
              customerCount: coachCustomers?.length || 0,
              coach_current_label: coachType,
              commission: coachCommission,
              performanceBonus
            };
          })
        );

        setCoachData(coachPerformanceData);
      } catch (error) {
        console.error('Error fetching coach performance bonus data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchCoachPerformanceBonus();
  }, [startDate, endDate, monthlyPB]);

  if (loading) {
    return <div className="text-center py-8">Loading coach performance data...</div>;
  }

  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>S.No</TableHead>
            <TableHead>Coach ID</TableHead>
            <TableHead>Coach Name</TableHead>
            <TableHead>Coach Type</TableHead>
            <TableHead>Branch</TableHead>
            <TableHead>Earnings</TableHead>
            <TableHead>Commission</TableHead>
            <TableHead>Performance Bonus (PB)</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {coachData.map((coach, index) => (
            <TableRow key={coach.id}>
              <TableCell>{index + 1}</TableCell>
              <TableCell className="font-medium">{coach.code}</TableCell>
              <TableCell>{coach.name}</TableCell>
              <TableCell>
                <span className={`px-2 py-1 rounded text-xs font-medium ${
                  coach.coach_current_label === 'Star Coach' || coach.coach_current_label === 'Super Star Coach' 
                    ? 'bg-yellow-100 text-yellow-800' 
                    : 'bg-gray-100 text-gray-800'
                }`}>
                  {coach.coach_current_label || 'No Type'}
                </span>
              </TableCell>
              <TableCell>{coach.branch || 'No Branch'}</TableCell>
              <TableCell className="text-green-600">₹{coach.earnings.toLocaleString()}</TableCell>
              <TableCell className="text-blue-600">₹{coach.commission.toLocaleString()}</TableCell>
              <TableCell className="text-purple-600 font-semibold">
                ₹{coach.performanceBonus.toLocaleString()}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {coachData.length === 0 && (
        <div className="text-center py-8 text-gray-500">
          No coach data available
        </div>
      )}
    </div>
  );
};

// Component for BDM Performance Bonus Table
const BdmPerformanceBonusTable = ({ bdmData }: { bdmData: BdmPerformanceData[] }) => {
  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>S.No</TableHead>
            <TableHead>BDM ID</TableHead>
            <TableHead>BDM Name</TableHead>
            <TableHead>Current Tag</TableHead>
            <TableHead>BDM Earnings</TableHead>
            <TableHead>Commission</TableHead>
            <TableHead>Performance Bonus (PB)</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {bdmData.map((bdm, index) => (
            <TableRow key={bdm.id}>
              <TableCell>{index + 1}</TableCell>
              <TableCell className="font-medium">{bdm.code}</TableCell>
              <TableCell>{bdm.name}</TableCell>
              <TableCell>{bdm.current_label || 'No Tag'}</TableCell>
              <TableCell className="text-green-600">₹{bdm.earnings.toLocaleString()}</TableCell>
              <TableCell className="text-blue-600">₹{bdm.commission.toLocaleString()}</TableCell>
              <TableCell className="text-purple-600 font-semibold">
                ₹{bdm.performanceBonus.toLocaleString()}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {bdmData.length === 0 && (
        <div className="text-center py-8 text-gray-500">
          No BDM data available
        </div>
      )}
    </div>
  );
};