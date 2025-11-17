import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, ResponsiveContainer } from "recharts";
import { supabase } from "@/integrations/supabase/client";

interface PerformanceChartProps {
  userRole?: string;
  currentLoginId?: number;
}

interface ChartData {
  month: string;
  revenue: number;
}

export const PerformanceChart = ({ userRole, currentLoginId }: PerformanceChartProps) => {
  const [chartData, setChartData] = useState<ChartData[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchPerformanceData();
  }, [userRole, currentLoginId]);

  const fetchPerformanceData = async () => {
    try {
      setLoading(true);
      
      // Get last 6 months
      const months = [];
      const now = new Date();
      
      for (let i = 5; i >= 0; i--) {
        const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const monthStart = new Date(date.getFullYear(), date.getMonth(), 1).toISOString();
        const monthEnd = new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59, 59).toISOString();
        
        const monthName = date.toLocaleDateString('en-US', { month: 'short' });
        
        // Fetch sales for this month
        let salesQuery = supabase
          .from('tbl_sales')
          .select('amount')
          .neq('status', 0)
          .gte('created_at', monthStart)
          .lte('created_at', monthEnd);

        // Apply role-based filtering
        if (userRole === 'bdm' && currentLoginId) {
          // Get customers for this BDM
          const { data: customers } = await supabase
            .from('tbl_customer')
            .select('id')
            .eq('bdm_id', currentLoginId)
            .eq('coach_id', 0);
          
          if (customers && customers.length > 0) {
            const customerIds = customers.map(c => c.id);
            salesQuery = salesQuery.in('customer_id', customerIds);
          } else {
            // No customers, set revenue to 0
            months.push({ month: monthName, revenue: 0 });
            continue;
          }
        } else if (userRole === 'coach' && currentLoginId) {
          // Get customers for this coach
          const { data: customers } = await supabase
            .from('tbl_customer')
            .select('id')
            .eq('coach_id', currentLoginId);
          
          if (customers && customers.length > 0) {
            const customerIds = customers.map(c => c.id);
            salesQuery = salesQuery.in('customer_id', customerIds);
          } else {
            // No customers, set revenue to 0
            months.push({ month: monthName, revenue: 0 });
            continue;
          }
        }

        const { data: sales, error } = await salesQuery;
        
        if (error) {
          console.error('Error fetching sales:', error);
          months.push({ month: monthName, revenue: 0 });
          continue;
        }

        const revenue = sales?.reduce((sum, sale) => sum + parseFloat(sale.amount?.toString() || '0'), 0) || 0;
        months.push({ month: monthName, revenue });
      }

      setChartData(months);
    } catch (error) {
      console.error('Error in fetchPerformanceData:', error);
    } finally {
      setLoading(false);
    }
  };

  const chartConfig = {
    revenue: {
      label: "Revenue",
      color: "hsl(var(--primary))",
    },
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Performance Chart - Last 6 Months</CardTitle>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="h-[300px] flex items-center justify-center">
            <p className="text-muted-foreground">Loading chart data...</p>
          </div>
        ) : chartData.length === 0 ? (
          <div className="h-[300px] flex items-center justify-center">
            <p className="text-muted-foreground">No sales data available</p>
          </div>
        ) : (
          <ChartContainer config={chartConfig} className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis 
                  dataKey="month" 
                  className="text-xs"
                  tick={{ fill: 'hsl(var(--muted-foreground))' }}
                />
                <YAxis 
                  className="text-xs"
                  tick={{ fill: 'hsl(var(--muted-foreground))' }}
                  tickFormatter={(value) => `₹${(value / 1000).toFixed(0)}k`}
                />
                <ChartTooltip 
                  content={<ChartTooltipContent />}
                  cursor={{ fill: 'hsl(var(--muted) / 0.5)' }}
                />
                <Bar 
                  dataKey="revenue" 
                  fill="var(--color-revenue)"
                  radius={[8, 8, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  );
};
