import { useState, useEffect } from "react";
import { CodeWithCopy } from "@/components/ui/copy-button";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowLeft, Download } from "lucide-react";
import * as XLSX from 'xlsx';
import { PerformanceBonusReport } from "./PerformanceBonusReport";

interface CoachPerformanceData {
  id: number;
  coach_code: string;
  coach_name: string;
  coach_branch: string;
  created_at: string;
  revenue_generated: number;
  customers_added: number;
}

interface CoachPerformanceReportProps {
  onBack: () => void;
}

export const CoachPerformanceReport = ({ onBack }: CoachPerformanceReportProps) => {
  const [coachData, setCoachData] = useState<CoachPerformanceData[]>([]);
  const [loading, setLoading] = useState(true);
  const [showPerformanceBonus, setShowPerformanceBonus] = useState(false);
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

  const fetchCoachPerformanceData = async () => {
    try {
      setLoading(true);
      
      let query = supabase
        .from('tbl_coach_details')
        .select('id, login_id, coach_code, coach_name, coach_branch, created_at')
        .eq('status', 1);

      const { data: coaches, error: coachError } = await query;

      if (coachError) {
        console.error('Error fetching coach data:', coachError);
        return;
      }

      // Fetch revenue and customer data for each coach
      const coachPerformanceData = await Promise.all(
        coaches.map(async (coach) => {
          // Get customers under this coach
          const { data: coachCustomers } = await supabase
            .from('tbl_customer')
            .select('id')
            .eq('coach_id', coach.login_id)
            .eq('status', 1);

          let totalRevenue = 0;
          let customerCount = 0;

          if (coachCustomers && coachCustomers.length > 0) {
            const customerIds = coachCustomers.map(c => c.id);
            
            // Get sales for these customers with date filtering
            let salesQuery = supabase
              .from('tbl_sales')
              .select('amount')
              .in('customer_id', customerIds)
              .neq('status', 0);

            if (startDate) {
              salesQuery = salesQuery.gte('created_at', startDate);
            }
            if (endDate) {
              salesQuery = salesQuery.lte('created_at', endDate + 'T23:59:59.999Z');
            }

            const { data: sales } = await salesQuery;
            totalRevenue = sales?.reduce((sum, sale) => sum + (Number(sale.amount) || 0), 0) || 0;
            
            // Count customers added within date range
            let customerCountQuery = supabase
              .from('tbl_customer')
              .select('id')
              .eq('coach_id', coach.login_id)
              .eq('status', 1);

            if (startDate) {
              customerCountQuery = customerCountQuery.gte('created_at', startDate);
            }
            if (endDate) {
              customerCountQuery = customerCountQuery.lte('created_at', endDate + 'T23:59:59.999Z');
            }

            const { data: filteredCustomers } = await customerCountQuery;
            customerCount = filteredCustomers?.length || 0;
          }

          return {
            id: coach.id,
            coach_code: coach.coach_code || '',
            coach_name: coach.coach_name || '',
            coach_branch: coach.coach_branch || '',
            created_at: coach.created_at,
            revenue_generated: totalRevenue,
            customers_added: customerCount
          };
        })
      );

      setCoachData(coachPerformanceData);
    } catch (error) {
      console.error('Error fetching coach performance data:', error);
    } finally {
      setLoading(false);
    }
  };

  const exportToExcel = () => {
    const exportData = coachData.map((coach, index) => ({
      'S.No': index + 1,
      'Coach ID': coach.coach_code,
      'Coach Name': coach.coach_name,
      'Branch': coach.coach_branch,
      'Added Date': new Date(coach.created_at).toLocaleDateString(),
      'Revenue Generated': coach.revenue_generated.toLocaleString(),
      'Customers Added': coach.customers_added
    }));

    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Coach Performance Report');
    
    const dateRange = startDate && endDate ? `_${startDate}_to_${endDate}` : '';
    XLSX.writeFile(wb, `Coach_Performance_Report${dateRange}.xlsx`);
  };

  useEffect(() => {
    fetchCoachPerformanceData();
  }, []);

  const handleDateFilter = () => {
    fetchCoachPerformanceData();
  };

  if (showPerformanceBonus) {
    return <PerformanceBonusReport onBack={() => setShowPerformanceBonus(false)} />;
  }

  if (loading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center justify-center h-32">
            <p>Loading coach performance data...</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="outline" onClick={onBack}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Reports
        </Button>
        <h2 className="text-2xl font-bold">Coach Performance Report</h2>
      </div>

      <Card>
        <CardHeader>
          <div className="flex justify-between items-center">
            <CardTitle>All Coach Performance Summary</CardTitle>
            <div className="flex gap-2">
              <Button onClick={() => setShowPerformanceBonus(true)} variant="outline">
                Show Performance Bonus (Star & Super Star Coaches)
              </Button>
              <Button onClick={exportToExcel} variant="outline">
                <Download className="h-4 w-4 mr-2" />
                Export to Excel
              </Button>
            </div>
          </div>
          
          <div className="flex gap-4 items-end">
            <div className="flex flex-col space-y-2">
              <Label htmlFor="startDate">Start Date</Label>
              <Input
                id="startDate"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-40"
              />
            </div>
            <div className="flex flex-col space-y-2">
              <Label htmlFor="endDate">End Date</Label>
              <Input
                id="endDate"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-40"
              />
            </div>
            <Button onClick={handleDateFilter}>
              Apply Filter
            </Button>
          </div>
        </CardHeader>
        
        <CardContent>
          {/* Search Field */}
          <div className="mb-4">
            <Input
              placeholder="Search coaches by name or code..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="max-w-md"
            />
          </div>

          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>S.No</TableHead>
                  <TableHead>Coach ID</TableHead>
                  <TableHead>Coach Name</TableHead>
                  <TableHead>Branch</TableHead>
                  <TableHead>Added Date</TableHead>
                  <TableHead>Revenue Generated</TableHead>
                  <TableHead>Customers Added</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {coachData.length === 0 ? (
                <TableRow>
                    <TableCell colSpan={7} className="text-center">
                      No coach data found for the selected criteria.
                    </TableCell>
                  </TableRow>
                ) : (
                  coachData
                    .filter(coach => 
                      coach.coach_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                      coach.coach_code.toLowerCase().includes(searchTerm.toLowerCase())
                    )
                    .map((coach, index) => (
                    <TableRow key={coach.id}>
                      <TableCell>{index + 1}</TableCell>
                      <TableCell className="font-medium">
                        <CodeWithCopy code={coach.coach_code} />
                      </TableCell>
                      <TableCell>{coach.coach_name}</TableCell>
                      <TableCell>{coach.coach_branch}</TableCell>
                      <TableCell>{new Date(coach.created_at).toLocaleDateString()}</TableCell>
                      <TableCell>₹{coach.revenue_generated.toLocaleString()}</TableCell>
                      <TableCell>{coach.customers_added}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};