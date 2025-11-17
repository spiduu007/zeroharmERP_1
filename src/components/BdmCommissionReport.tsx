import { useState, useEffect } from "react";
import { CodeWithCopy } from "@/components/ui/copy-button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowLeft, Download, Calculator } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import * as XLSX from 'xlsx';

interface BdmCommissionReportProps {
  onBack: () => void;
}

interface BdmCommissionData {
  bdm_id: number;
  bdm_name: string;
  bdm_code: string;
  bdm_current_label: string;
  individual_sales: number;
  individual_commission: number; // 14% of individual sales
}

export const BdmCommissionReport = ({ onBack }: BdmCommissionReportProps) => {
  const [commissionData, setCommissionData] = useState<BdmCommissionData[]>([]);
  const [loading, setLoading] = useState(false);
  const [startDate, setStartDate] = useState(() => {
    const now = new Date();
    const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
    return firstDay.toISOString().split('T')[0];
  });
  const [endDate, setEndDate] = useState(() => {
    const now = new Date();
    const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    return lastDay.toISOString().split('T')[0];
  });
  const { toast } = useToast();

  const getCurrentMonthDates = () => {
    const now = new Date();
    const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
    const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    
    return {
      start: firstDay.toISOString().split('T')[0],
      end: lastDay.toISOString().split('T')[0]
    };
  };

  const fetchBdmCommissionData = async () => {
    try {
      setLoading(true);
      console.log('Fetching BDM commission data for period:', startDate, 'to', endDate);

      // First, get all active BDMs
      const { data: bdmDetails, error: bdmError } = await supabase
        .from('tbl_bdm_details')
        .select('login_id, bdm_name, bdm_code, bdm_current_label')
        .eq('status', 1);

      if (bdmError) {
        console.error('Error fetching BDM details:', bdmError);
        throw bdmError;
      }

      console.log('Found BDMs:', bdmDetails?.length);

      const commissionResults: BdmCommissionData[] = [];

      for (const bdm of bdmDetails || []) {
        console.log(`Processing BDM: ${bdm.bdm_name} (${bdm.bdm_code})`);

        // Calculate individual sales of the particular BDM (direct sales, no coach)
        const { data: individualSales, error: salesError } = await supabase
          .from('tbl_sales')
          .select('amount, tbl_customer!inner(bdm_id, coach_id)')
          .eq('tbl_customer.bdm_id', bdm.login_id)
          .eq('tbl_customer.coach_id', 0) // Direct BDM sales without coach
          .neq('status', 0)
          .gte('created_at', startDate + 'T00:00:00')
          .lte('created_at', endDate + 'T23:59:59');

        if (salesError) {
          console.error('Error fetching individual sales for BDM:', bdm.bdm_name, salesError);
          continue;
        }

        // Calculate total individual sales amount
        const totalIndividualSales = individualSales?.reduce((sum, sale) => {
          return sum + (Number(sale.amount) || 0);
        }, 0) || 0;

        // Calculate 14% commission on individual sales
        const individualCommission = totalIndividualSales * 0.14;

        console.log(`BDM ${bdm.bdm_name}: Individual Sales = ₹${totalIndividualSales}, Commission = ₹${individualCommission}`);

        // Only include BDMs with sales activity
        if (totalIndividualSales > 0) {
          commissionResults.push({
            bdm_id: bdm.login_id,
            bdm_name: bdm.bdm_name,
            bdm_code: bdm.bdm_code,
            bdm_current_label: bdm.bdm_current_label || '',
            individual_sales: totalIndividualSales,
            individual_commission: individualCommission
          });
        }
      }

      console.log('Final commission results:', commissionResults);
      setCommissionData(commissionResults);

    } catch (error) {
      console.error('Error in fetchBdmCommissionData:', error);
      toast({
        title: "Error",
        description: "Failed to fetch BDM commission data",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const exportToExcel = () => {
    try {
      const exportData = commissionData.map(bdm => ({
        'BDM Name': bdm.bdm_name,
        'BDM Code': bdm.bdm_code,
        'Current Label': bdm.bdm_current_label,
        'Individual Sales': bdm.individual_sales,
        'Individual Commission (14%)': bdm.individual_commission
      }));

      const ws = XLSX.utils.json_to_sheet(exportData);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'BDM Commission Report');

      // Auto-size columns
      const colWidths = [
        { wch: 25 }, // BDM Name
        { wch: 15 }, // BDM Code
        { wch: 20 }, // Current Label
        { wch: 20 }, // Individual Sales
        { wch: 25 }  // Individual Commission
      ];
      ws['!cols'] = colWidths;

      XLSX.writeFile(wb, `BDM_Commission_Report_${startDate}_to_${endDate}.xlsx`);
      
      toast({
        title: "Success",
        description: "BDM commission report exported successfully",
      });
    } catch (error) {
      console.error('Error exporting to Excel:', error);
      toast({
        title: "Error",
        description: "Failed to export report",
        variant: "destructive",
      });
    }
  };

  useEffect(() => {
    fetchBdmCommissionData();
  }, [startDate, endDate]);

  // Calculate summary statistics
  const totalBdms = commissionData.length;
  const totalIndividualSales = commissionData.reduce((sum, bdm) => sum + bdm.individual_sales, 0);
  const totalCommissions = commissionData.reduce((sum, bdm) => sum + bdm.individual_commission, 0);

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="outline" onClick={onBack}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Reports
        </Button>
        <div>
          <h1 className="text-3xl font-bold">BDM Commission Report</h1>
          <p className="text-muted-foreground">Individual commission report for BDMs (14% of individual sales)</p>
        </div>
      </div>

      {/* Filter Section */}
      <Card>
        <CardHeader>
          <CardTitle>Filter Options</CardTitle>
          <CardDescription>Select date range to generate commission report</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <Label htmlFor="startDate">Start Date</Label>
              <Input
                id="startDate"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="endDate">End Date</Label>
              <Input
                id="endDate"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
            <div className="flex items-end">
              <Button onClick={fetchBdmCommissionData} disabled={loading} className="w-full">
                <Calculator className="h-4 w-4 mr-2" />
                Apply Filter
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total BDMs</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalBdms}</div>
            <p className="text-xs text-muted-foreground">
              BDMs with individual sales
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Individual Sales</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">₹{totalIndividualSales.toLocaleString()}</div>
            <p className="text-xs text-muted-foreground">
              Direct BDM sales without coach
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Commissions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">₹{totalCommissions.toLocaleString()}</div>
            <p className="text-xs text-muted-foreground">
              14% of individual sales
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Commission Report Table */}
      <Card>
        <CardHeader>
          <div className="flex justify-between items-center">
            <div>
              <CardTitle>BDM Individual Commission Report</CardTitle>
              <CardDescription>
                Commission breakdown for period: {new Date(startDate).toLocaleDateString()} to {new Date(endDate).toLocaleDateString()}
              </CardDescription>
            </div>
            <Button onClick={exportToExcel} disabled={loading || commissionData.length === 0} variant="outline">
              <Download className="h-4 w-4 mr-2" />
              Export to Excel
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>BDM Name</TableHead>
                  <TableHead>BDM Code</TableHead>
                  <TableHead>Current Label</TableHead>
                  <TableHead className="text-right">Individual Sales</TableHead>
                  <TableHead className="text-right">Commission (14%)</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  Array.from({ length: 5 }).map((_, index) => (
                    <TableRow key={`skeleton-${index}`}>
                      <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                      <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                      <TableCell><Skeleton className="h-6 w-24 rounded-full" /></TableCell>
                      <TableCell><Skeleton className="h-4 w-28" /></TableCell>
                      <TableCell><Skeleton className="h-4 w-28" /></TableCell>
                    </TableRow>
                  ))
                ) : commissionData.length > 0 ? (
                  commissionData.map((bdm) => (
                    <TableRow key={bdm.bdm_id}>
                      <TableCell className="font-medium">{bdm.bdm_name}</TableCell>
                      <TableCell>
                        <CodeWithCopy code={bdm.bdm_code} />
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{bdm.bdm_current_label}</Badge>
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        ₹{bdm.individual_sales.toLocaleString()}
                      </TableCell>
                      <TableCell className="text-right font-bold text-green-600">
                        ₹{bdm.individual_commission.toLocaleString()}
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                      No commission data found for the selected period
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};