import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

interface CoachSalesTableProps {
  currentLoginId: number;
}

interface SalesData {
  id: number;
  customer_name: string;
  customer_mobile_number: string;
  customer_code: string;
  amount: number;
  created_at: string;
}

export const CoachSalesTable = ({ currentLoginId }: CoachSalesTableProps) => {
  const [salesData, setSalesData] = useState<SalesData[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchCoachSales = async () => {
    try {
      setLoading(true);
      console.log('Fetching sales for coach login_id:', currentLoginId);

      // First get customers under this coach
      const { data: customers, error: customerError } = await supabase
        .from('tbl_customer')
        .select('id, customer_name, customer_mobile_number, customer_code')
        .eq('coach_id', currentLoginId)
        .eq('status', 1);

      if (customerError) {
        console.error('Error fetching customers:', customerError);
        return;
      }

      if (!customers || customers.length === 0) {
        console.log('No customers found for this coach');
        setSalesData([]);
        return;
      }

      const customerIds = customers.map(c => c.id);
      console.log('Customer IDs found:', customerIds);

      // Get sales for these customers
      const { data: sales, error: salesError } = await supabase
        .from('tbl_sales')
        .select(`
          id,
          amount,
          created_at,
          customer_id
        `)
        .in('customer_id', customerIds)
        .neq('status', 0)
        .order('created_at', { ascending: false })
        .limit(10);

      if (salesError) {
        console.error('Error fetching sales:', salesError);
        return;
      }

      // Combine sales with customer data
      const salesWithCustomerData = sales?.map(sale => {
        const customer = customers.find(c => c.id === sale.customer_id);
        return {
          id: sale.id,
          customer_name: customer?.customer_name || 'Unknown',
          customer_mobile_number: customer?.customer_mobile_number || 'N/A',
          customer_code: customer?.customer_code || 'N/A',
          amount: parseFloat(sale.amount?.toString() || '0'),
          created_at: sale.created_at
        };
      }) || [];

      console.log('Sales data with customer info:', salesWithCustomerData);
      setSalesData(salesWithCustomerData);
    } catch (error) {
      console.error('Error in fetchCoachSales:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (currentLoginId) {
      fetchCoachSales();
    }
  }, [currentLoginId]);

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Recent Sales</CardTitle>
          <CardDescription>Your latest customer sales</CardDescription>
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
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle>Recent Sales</CardTitle>
          <CardDescription>Your latest customer sales (Last 10 transactions)</CardDescription>
        </div>
        <Button variant="outline" onClick={() => window.location.href = '/sales-report'}>
          View All Reports
        </Button>
      </CardHeader>
      <CardContent>
        {salesData.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            No sales data found for your customers.
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-16">S.No</TableHead>
                <TableHead>Customer Name</TableHead>
                <TableHead>Mobile</TableHead>
                <TableHead>Customer Code</TableHead>
                <TableHead>Date</TableHead>
                <TableHead className="text-right">Sales Amount</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {salesData.map((sale, index) => (
                <TableRow key={sale.id}>
                  <TableCell className="font-medium">{index + 1}</TableCell>
                  <TableCell>{sale.customer_name}</TableCell>
                  <TableCell>{sale.customer_mobile_number}</TableCell>
                  <TableCell>{sale.customer_code}</TableCell>
                  <TableCell>{new Date(sale.created_at).toLocaleDateString()}</TableCell>
                  <TableCell className="text-right font-medium">
                    ₹{sale.amount.toLocaleString()}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
};