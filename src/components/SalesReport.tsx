import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { ArrowLeft, Search, Download } from "lucide-react";

interface SalesReportProps {
  currentLoginId: number;
  userRole: "admin" | "bdm" | "coach" | "superAdmin";
  onBack: () => void;
}

interface SalesData {
  id: number;
  customer_name: string;
  customer_mobile_number: string;
  customer_code: string;
  amount: number;
  created_at: string;
  bdm_name?: string;
  coach_name?: string;
}

export const SalesReport = ({ currentLoginId, userRole, onBack }: SalesReportProps) => {
  const [salesData, setSalesData] = useState<SalesData[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  
  // Set default dates to current month
  const now = new Date();
  const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  
  const [startDate, setStartDate] = useState(firstDay.toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState(lastDay.toISOString().split('T')[0]);

  const fetchSalesData = async () => {
    try {
      setLoading(true);
      console.log('Fetching sales data for:', userRole, currentLoginId);

      let query = supabase
        .from('tbl_sales')
        .select(`
          id,
          amount,
          created_at,
          customer_id,
          tbl_customer (
            id,
            customer_name,
            customer_mobile_number,
            customer_code,
            bdm_id,
            coach_id
          )
        `)
        .neq('status', 0)
        .order('created_at', { ascending: false });

      if (userRole === 'coach') {
        // For coaches, only show sales from their customers
        const { data: customers } = await supabase
          .from('tbl_customer')
          .select('id')
          .eq('coach_id', currentLoginId)
          .eq('status', 1);

        if (customers && customers.length > 0) {
          const customerIds = customers.map(c => c.id);
          query = query.in('customer_id', customerIds);
        } else {
          setSalesData([]);
          return;
        }
      } else if (userRole === 'bdm') {
        // For BDMs, show sales from all customers under their coaches
        const { data: customers } = await supabase
          .from('tbl_customer')
          .select('id')
          .eq('bdm_id', currentLoginId)
          .eq('status', 1);

        if (customers && customers.length > 0) {
          const customerIds = customers.map(c => c.id);
          query = query.in('customer_id', customerIds);
        } else {
          setSalesData([]);
          return;
        }
      }

      // Apply date filters if provided
      if (startDate) {
        query = query.gte('created_at', startDate);
      }
      if (endDate) {
        query = query.lte('created_at', endDate + 'T23:59:59');
      }

      const { data: sales, error } = await query.limit(500);

      if (error) {
        console.error('Error fetching sales:', error);
        return;
      }

      // Fetch BDM and Coach names for admin view
      let bdmDetails: any[] = [];
      let coachDetails: any[] = [];

      if (userRole === 'admin' && sales && sales.length > 0) {
        const { data: bdms } = await supabase
          .from('tbl_bdm_details')
          .select('login_id, bdm_name')
          .eq('status', 1);
        
        const { data: coaches } = await supabase
          .from('tbl_coach_details')
          .select('login_id, coach_name')
          .eq('status', 1);

        bdmDetails = bdms || [];
        coachDetails = coaches || [];
      }

      const processedSales = sales?.map(sale => {
        const customer = sale.tbl_customer;
        let bdmName = '';
        let coachName = '';

        if (userRole === 'admin' && customer) {
          const bdm = bdmDetails.find(b => b.login_id === customer.bdm_id);
          const coach = coachDetails.find(c => c.login_id === customer.coach_id);
          bdmName = bdm?.bdm_name || 'Unknown';
          coachName = coach?.coach_name || 'Unknown';
        }

        return {
          id: sale.id,
          customer_name: customer?.customer_name || 'Unknown',
          customer_mobile_number: customer?.customer_mobile_number || 'N/A',
          customer_code: customer?.customer_code || 'N/A',
          amount: parseFloat(sale.amount?.toString() || '0'),
          created_at: sale.created_at,
          bdm_name: bdmName,
          coach_name: coachName
        };
      }) || [];

      setSalesData(processedSales);
    } catch (error) {
      console.error('Error in fetchSalesData:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (currentLoginId) {
      fetchSalesData();
    }
  }, [currentLoginId, userRole, startDate, endDate]);

  const filteredData = salesData.filter(sale =>
    sale.customer_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    sale.customer_code.toLowerCase().includes(searchTerm.toLowerCase()) ||
    sale.customer_mobile_number.includes(searchTerm)
  );

  const totalAmount = filteredData.reduce((sum, sale) => sum + sale.amount, 0);

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Sales Report</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold">Sales Report</h2>
        <Button variant="outline" onClick={onBack}>
          <ArrowLeft className="w-4 h-4 mr-1" />
          Back to Dashboard
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Sales Data</CardTitle>
          <CardDescription>
            {userRole === 'coach' && 'Your customer sales transactions'}
            {userRole === 'bdm' && 'Sales from all your coaches\' customers'}
            {userRole === 'admin' && 'All sales transactions in the system'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {/* Filters */}
            <div className="flex gap-4 items-center">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                <Input
                  placeholder="Search by customer name, code, or mobile..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
              <Input
                type="date"
                placeholder="Start Date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-40"
              />
              <Input
                type="date"
                placeholder="End Date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-40"
              />
              <Button variant="outline">
                <Download className="w-4 h-4 mr-1" />
                Export
              </Button>
            </div>

            {/* Summary */}
            <div className="bg-muted p-4 rounded-lg">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">Total Records</p>
                  <p className="text-2xl font-bold">{filteredData.length}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Total Amount</p>
                  <p className="text-2xl font-bold text-green-600">₹{totalAmount.toLocaleString()}</p>
                </div>
              </div>
            </div>

            {/* Table */}
            {filteredData.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                No sales data found for the selected criteria.
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-16">S.No</TableHead>
                    <TableHead>Customer Name</TableHead>
                    <TableHead>Mobile</TableHead>
                    <TableHead>Customer Code</TableHead>
                    {userRole === 'admin' && <TableHead>BDM</TableHead>}
                    {userRole === 'admin' && <TableHead>Coach</TableHead>}
                    <TableHead>Date</TableHead>
                    <TableHead className="text-right">Sales Amount</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredData.map((sale, index) => (
                    <TableRow key={sale.id}>
                      <TableCell className="font-medium">{index + 1}</TableCell>
                      <TableCell>{sale.customer_name}</TableCell>
                      <TableCell>{sale.customer_mobile_number}</TableCell>
                      <TableCell>{sale.customer_code}</TableCell>
                      {userRole === 'admin' && <TableCell>{sale.bdm_name}</TableCell>}
                      {userRole === 'admin' && <TableCell>{sale.coach_name}</TableCell>}
                      <TableCell>{new Date(sale.created_at).toLocaleDateString()}</TableCell>
                      <TableCell className="text-right font-medium">
                        ₹{sale.amount.toLocaleString()}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};