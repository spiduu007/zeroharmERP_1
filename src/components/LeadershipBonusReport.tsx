import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowLeft, Users, IndianRupee, Target, Calendar, Filter, Download } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import * as XLSX from 'xlsx';

interface LeadershipBonusData {
  id: number;
  login_id: number;
  bdm_name: string;
  bdm_code: string;
  bdm_current_label: string;
  bdm_mobile_number: string;
  directBdmCount: number;
  totalSales: number;
  leadershipBonus: number;
}

interface LeadershipBonusReportProps {
  onBack: () => void;
}

export const LeadershipBonusReport = ({ onBack }: LeadershipBonusReportProps) => {
  const [leadershipBonusData, setLeadershipBonusData] = useState<LeadershipBonusData[]>([]);
  const [loading, setLoading] = useState(true);
  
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

  const fetchLeadershipBonusData = async () => {
    try {
      setLoading(true);
      
      // Fetch all BDMs
      const { data: bdms, error: bdmError } = await supabase
        .from('tbl_bdm_details')
        .select('id, login_id, bdm_name, bdm_code, bdm_mobile_number, bdm_current_label')
        .neq('status', 0)
        .order('bdm_name');

      if (bdmError) {
        console.error('Error fetching BDMs:', bdmError);
        return;
      }

      if (!bdms) return;

      // Fetch leadership bonus business rules
      const { data: businessRules } = await supabase
        .from('tbl_business_rule')
        .select('label, leadership_bonus')
        .neq('status', 0)
        .eq('role', 'BDM');

      const leadershipData = await Promise.all(
        bdms.map(async (bdm) => {
          // Count direct BDMs under this BDM
          // Check tbl_bdm_details.bdm_reff_id against this BDM's login_id
          const { data: directBdms } = await supabase
            .from('tbl_bdm_details')
            .select('id, login_id, bdm_current_label')
            .eq('bdm_reff_id', bdm.login_id.toString())
            .neq('status', 0);

          const directBdmCount = directBdms?.length || 0;

          // Calculate total sales for leadership bonus calculation
          let totalSales = 0;
          
          console.log(`\n--- Leadership Bonus Calculation for BDM: ${bdm.bdm_name} (ID: ${bdm.id}, Login ID: ${bdm.login_id}) ---`);

          // Step 1: Sales of coaches under the BDM
          console.log('Step 1: Getting coaches under BDM...');
          console.log(`Query: SELECT login_id, coach_name, coach_code FROM tbl_coach_details WHERE reff_bdm_id = ${bdm.id} AND status != 0`);
          
          const { data: coachesUnderBdm } = await supabase
            .from('tbl_coach_details')
            .select('login_id, coach_name, coach_code')
            .eq('reff_bdm_id', bdm.id)
            .neq('status', 0);

          console.log('Coaches under BDM:', coachesUnderBdm);
          if (coachesUnderBdm && coachesUnderBdm.length > 0) {
            coachesUnderBdm.forEach((coach, index) => {
              console.log(`Coach ${index + 1}: Login ID: ${coach.login_id}, Name: ${coach.coach_name}, Code: ${coach.coach_code}`);
            });
          }

          let coachSalesAmount = 0;
          if (coachesUnderBdm && coachesUnderBdm.length > 0) {
            const coachLoginIds = coachesUnderBdm.map(coach => coach.login_id);
            
            console.log('Step 1: Calculating coach sales under BDM...');
            console.log(`Coach Login IDs under BDM ${bdm.bdm_name}: [${coachLoginIds.join(', ')}]`);
            console.log(`Step 1 Query: SELECT SUM(amount) FROM tbl_sales INNER JOIN tbl_customer ON tbl_sales.customer_id = tbl_customer.id WHERE tbl_customer.coach_id IN (${coachLoginIds.join(', ')}) AND tbl_customer.status != 0 AND tbl_sales.status != 0`);
            if (startDate) console.log(`Step 1 Date filter: >= ${startDate}`);
            if (endDate) console.log(`Step 1 Date filter: <= ${endDate}T23:59:59.999Z`);
            
            let coachSalesQuery = supabase
              .from('tbl_sales')
              .select(`
                amount,
                tbl_customer!inner(
                  coach_id,
                  status
                )
              `)
              .in('tbl_customer.coach_id', coachLoginIds)
              .neq('tbl_customer.status', 0)
              .neq('status', 0);

            if (startDate) {
              coachSalesQuery = coachSalesQuery.gte('created_at', startDate);
            }
            if (endDate) {
              coachSalesQuery = coachSalesQuery.lte('created_at', endDate + 'T23:59:59.999Z');
            }

            const { data: coachSales, error: coachSalesError } = await coachSalesQuery;
            
            if (coachSalesError) {
              console.error('Step 1 Error fetching coach sales:', coachSalesError);
            }
            
            console.log('Step 1 - Coach sales raw data:', coachSales);
            console.log(`Step 1 - Number of coach sales records found: ${coachSales?.length || 0}`);
            
            if (coachSales && coachSales.length > 0) {
              coachSales.forEach((sale, index) => {
                console.log(`Step 1 - Coach Sale ${index + 1}: Amount: ₹${sale.amount}, Coach ID: ${sale.tbl_customer.coach_id}`);
              });
            }
            
            coachSalesAmount = coachSales?.reduce((sum, sale) => sum + (Number(sale.amount) || 0), 0) || 0;
            
            console.log(`Step 1 - Total coach sales amount: ₹${coachSalesAmount}`);
          } else {
            console.log('No coaches found under this BDM');
          }

          // Step 2: Individual sales of sub-BDMs under first level
          console.log('Step 2: Getting sub-BDMs under this BDM...');
          console.log(`Query: SELECT login_id FROM tbl_bdm_details WHERE bdm_reff_id = '${bdm.login_id}' AND status != 0`);
          
          const { data: subBdms } = await supabase
            .from('tbl_bdm_details')
            .select('login_id')
            .eq('bdm_reff_id', bdm.login_id.toString())
            .neq('status', 0);

          console.log('Sub-BDMs under BDM:', subBdms);

          let subBdmSalesAmount = 0;
          if (subBdms && subBdms.length > 0) {
            const subBdmLoginIds = subBdms.map(subBdm => subBdm.login_id);
            
            console.log('Calculating sub-BDM sales...');
            console.log(`Sub-BDM Login IDs: [${subBdmLoginIds.join(', ')}]`);
            console.log(`Query: SELECT SUM(amount) FROM tbl_sales INNER JOIN tbl_customer ON tbl_sales.customer_id = tbl_customer.id WHERE tbl_customer.bdm_id IN (${subBdmLoginIds.join(', ')}) AND tbl_sales.status != 0 AND tbl_customer.status != 0`);
            if (startDate) console.log(`Date filter: >= ${startDate}`);
            if (endDate) console.log(`Date filter: <= ${endDate}T23:59:59.999Z`);
            
            let subBdmSalesQuery = supabase
              .from('tbl_sales')
              .select(`
                amount,
                tbl_customer!inner(
                  bdm_id
                )
              `)
              .in('tbl_customer.bdm_id', subBdmLoginIds)
              .neq('status', 0)
              .neq('tbl_customer.status', 0);

            if (startDate) {
              subBdmSalesQuery = subBdmSalesQuery.gte('created_at', startDate);
            }
            if (endDate) {
              subBdmSalesQuery = subBdmSalesQuery.lte('created_at', endDate + 'T23:59:59.999Z');
            }

            const { data: subBdmSales } = await subBdmSalesQuery;
            subBdmSalesAmount = subBdmSales?.reduce((sum, sale) => sum + (Number(sale.amount) || 0), 0) || 0;
            
            console.log('Sub-BDM sales data:', subBdmSales);
            console.log('Sub-BDM sales amount:', subBdmSalesAmount);
          } else {
            console.log('No sub-BDMs found under this BDM');
          }

          // Total sales = coach sales + sub-BDM sales
          totalSales = coachSalesAmount + subBdmSalesAmount;
          console.log(`Step 3: Total sales calculation: ${coachSalesAmount} + ${subBdmSalesAmount} = ${totalSales}`);

          // Calculate leadership bonus based on BDM label
          let leadershipBonus = 0;
          const bdmLabel = bdm.bdm_current_label || '';
          
          // Define leadership bonus rates by label
          const leadershipBonusRates: { [key: string]: number } = {
            'BDM': 4,
            'BDM Elite': 5,
            'Star BDM': 6,
            'Super Star BDM': 7
          };
          
          const bonusRate = leadershipBonusRates[bdmLabel] || 0;
          console.log(`Step 5: Leadership bonus calculation for label '${bdmLabel}': ${totalSales} * ${bonusRate}% = ${(totalSales * (bonusRate / 100)).toFixed(2)}`);
          
          if (bonusRate > 0) {
            leadershipBonus = Math.round((totalSales * (bonusRate / 100)) * 100) / 100;
          }
          
          console.log(`Final leadership bonus: ₹${leadershipBonus}`);
          console.log(`--- End calculation for ${bdm.bdm_name} ---\n`);

          return {
            id: bdm.id,
            login_id: bdm.login_id,
            bdm_name: bdm.bdm_name || '',
            bdm_code: bdm.bdm_code || '',
            bdm_current_label: bdm.bdm_current_label || '',
            bdm_mobile_number: bdm.bdm_mobile_number || '',
            directBdmCount,
            totalSales: Math.round(totalSales * 100) / 100,
            leadershipBonus
          };
        })
      );

      setLeadershipBonusData(leadershipData);
    } catch (error) {
      console.error('Error fetching leadership bonus data:', error);
    } finally {
      setLoading(false);
    }
  };

  const exportToExcel = () => {
    try {
      const worksheetData = leadershipBonusData.map((bdm, index) => ({
        'S.No': index + 1,
        'BDM Name': bdm.bdm_name,
        'BDM Code': bdm.bdm_code,
        'Mobile Number': bdm.bdm_mobile_number,
        'Direct BDM Count': bdm.directBdmCount,
        'Total Sales': `₹${bdm.totalSales.toLocaleString()}`,
        'Leadership Bonus': `₹${bdm.leadershipBonus.toLocaleString()}`
      }));

      const worksheet = XLSX.utils.json_to_sheet(worksheetData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Leadership Bonus Report');
      
      const fileName = `Leadership_Bonus_Report_${new Date().toISOString().split('T')[0]}.xlsx`;
      XLSX.writeFile(workbook, fileName);
    } catch (error) {
      console.error('Error exporting to Excel:', error);
      alert('Failed to export data to Excel');
    }
  };

  useEffect(() => {
    fetchLeadershipBonusData();
  }, [startDate, endDate]);

  const handleFilterData = () => {
    fetchLeadershipBonusData();
  };

  const totalLeadershipBonus = leadershipBonusData.reduce((sum, bdm) => sum + bdm.leadershipBonus, 0);
  const totalSalesAmount = leadershipBonusData.reduce((sum, bdm) => sum + bdm.totalSales, 0);
  const totalDirectBdms = leadershipBonusData.reduce((sum, bdm) => sum + bdm.directBdmCount, 0);

  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-muted/20 p-6">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="sm"
              onClick={onBack}
              className="flex items-center gap-2"
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </Button>
            <div>
              <h1 className="text-3xl font-bold tracking-tight">Leadership Bonus Report</h1>
              <p className="text-muted-foreground">
                View leadership bonus calculations for all BDMs
              </p>
            </div>
          </div>
          <Button onClick={exportToExcel} className="flex items-center gap-2">
            <Download className="h-4 w-4" />
            Export to Excel
          </Button>
        </div>

        {/* Filter Section */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Filter className="h-5 w-5" />
              Filter Data
            </CardTitle>
            <CardDescription>
              Select date range to filter leadership bonus calculations
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="startDate">Start Date</Label>
                <Input
                  id="startDate"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="endDate">End Date</Label>
                <Input
                  id="endDate"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>
              <div className="flex items-end">
                <Button onClick={handleFilterData} className="w-full">
                  Apply Filter
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total BDMs</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{leadershipBonusData.length}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Direct BDMs</CardTitle>
              <Target className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{totalDirectBdms}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Sales</CardTitle>
              <IndianRupee className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">₹{Math.round(totalSalesAmount).toLocaleString()}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Leadership Bonus</CardTitle>
              <IndianRupee className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">₹{Math.round(totalLeadershipBonus).toLocaleString()}</div>
            </CardContent>
          </Card>
        </div>

        {/* Leadership Bonus Table */}
        <Card>
          <CardHeader>
            <CardTitle>Leadership Bonus Details</CardTitle>
            <CardDescription>
              Detailed breakdown of leadership bonus for each BDM
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex justify-center items-center h-32">
                <div className="text-muted-foreground">Loading leadership bonus data...</div>
              </div>
            ) : (
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-16">S.No</TableHead>
                      <TableHead>BDM Name</TableHead>
                      <TableHead>BDM Code</TableHead>
                      <TableHead>BDM Label</TableHead>
                      <TableHead>Mobile Number</TableHead>
                      <TableHead className="text-center">Direct BDM Count</TableHead>
                      <TableHead className="text-right">Total Sales</TableHead>
                      <TableHead className="text-right">LB %</TableHead>
                      <TableHead className="text-right">Leadership Bonus</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {leadershipBonusData.map((bdm, index) => {
                      const bdmLabel = bdm.bdm_current_label || '';
                      const leadershipBonusRates: { [key: string]: number } = {
                        'BDM': 4,
                        'BDM Elite': 5,
                        'Star BDM': 6,
                        'Super Star BDM': 7
                      };
                      const bonusRate = leadershipBonusRates[bdmLabel] || 0;
                      
                      return (
                        <TableRow key={bdm.id}>
                          <TableCell className="font-medium">{index + 1}</TableCell>
                          <TableCell className="font-medium">{bdm.bdm_name}</TableCell>
                          <TableCell>{bdm.bdm_code}</TableCell>
                          <TableCell>{bdmLabel || 'N/A'}</TableCell>
                          <TableCell>{bdm.bdm_mobile_number || 'N/A'}</TableCell>
                          <TableCell className="text-center">{bdm.directBdmCount}</TableCell>
                          <TableCell className="text-right font-medium">
                            ₹{bdm.totalSales.toLocaleString()}
                          </TableCell>
                          <TableCell className="text-right font-medium text-blue-600">
                            {bonusRate}%
                          </TableCell>
                          <TableCell className="text-right font-medium text-green-600">
                            ₹{bdm.leadershipBonus.toLocaleString()}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                    {leadershipBonusData.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={9} className="text-center text-muted-foreground py-8">
                          No leadership bonus data found for the selected date range.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};