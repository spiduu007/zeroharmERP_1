
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ChangePassword } from "@/components/ChangePassword";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Mail, Phone, Calendar, Users, TrendingUp, Edit, Key, Search } from "lucide-react";
import { LifecycleProgress } from "@/components/LifecycleProgress";
import { Input } from "@/components/ui/input";
import { useState, useEffect } from "react";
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
  login_id?: number;
}

interface BdmProfileProps {
  bdm: BdmData;
  onClose: () => void;
  onEdit?: (bdm: BdmData) => void;
}

interface CoachData {
  coach_name: string;
  coach_code: string;
  coach_email_id: string;
  coach_mobile_number: string;
  created_at: string;
  total_sales: number;
}

interface SalesData {
  id: number;
  customer_name: string;
  customer_mobile_number: string;
  customer_code: string;
  amount: number;
  Date: string;
}

export const BdmProfile = ({ bdm, onClose, onEdit }: BdmProfileProps) => {
  const [coaches, setCoaches] = useState<CoachData[]>([]);
  const [isLoadingCoaches, setIsLoadingCoaches] = useState(true);
  const [salesData, setSalesData] = useState<SalesData[]>([]);
  const [isLoadingSales, setIsLoadingSales] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  
  // Set default dates to current month
  const now = new Date();
  const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  
  const [startDate, setStartDate] = useState(firstDay.toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState(lastDay.toISOString().split('T')[0]);

  useEffect(() => {
    const fetchCoaches = async () => {
      try {
        setIsLoadingCoaches(true);
        const { data, error } = await supabase
          .from('tbl_coach_details')
          .select('coach_name, coach_code, coach_email_id, coach_mobile_number, created_at')
          .eq('bdm_reff_code', bdm.id)
          .eq('status', 1)
          .order('created_at', { ascending: false });

        if (error) {
          console.error('Error fetching coaches:', error);
        } else {
          const coachesData = data || [];
          
          // Fetch sales data for each coach
          const coachesWithSales = await Promise.all(
            coachesData.map(async (coach) => {
              const { data: salesData, error: salesError } = await supabase
                .from('tbl_sales')
                .select('amount')
                .eq('Coach', coach.coach_code)
                .neq('status', 0);

              if (salesError) {
                console.error(`Error fetching sales for coach ${coach.coach_code}:`, salesError);
                return { ...coach, total_sales: 0 };
              }

              const total_sales = salesData?.reduce((sum, sale) => sum + (sale.amount || 0), 0) || 0;
              return { ...coach, total_sales };
            })
          );

          setCoaches(coachesWithSales);
        }
      } catch (error) {
        console.error('Error loading coaches:', error);
      } finally {
        setIsLoadingCoaches(false);
      }
    };

    fetchCoaches();
  }, [bdm.id]);

  useEffect(() => {
    const fetchSalesData = async () => {
      try {
        setIsLoadingSales(true);
        
        if (!bdm.login_id) {
          setSalesData([]);
          setIsLoadingSales(false);
          return;
        }

        // First, fetch the bdm_code from tbl_bdm_details
        const { data: bdmDetails, error: bdmError } = await supabase
          .from('tbl_bdm_details')
          .select('bdm_code')
          .eq('login_id', bdm.login_id)
          .single();

        if (bdmError || !bdmDetails) {
          console.error('Error fetching BDM details:', bdmError);
          setSalesData([]);
          setIsLoadingSales(false);
          return;
        }

        // Fetch sales directly by matching Discount_code with BDM code
        let query = supabase
          .from('tbl_sales')
          .select('id, amount, Date, customer_id, Discount_code')
          .eq('Discount_code', bdmDetails.bdm_code)
          .neq('status', 0)
          .order('Date', { ascending: false });

        // Apply date filters
        if (startDate) {
          query = query.gte('Date', startDate);
        }
        if (endDate) {
          query = query.lte('Date', endDate + 'T23:59:59');
        }

        const { data: sales, error } = await query.limit(100);

        if (error) {
          console.error('Error fetching sales:', error);
          setSalesData([]);
        } else if (sales && sales.length > 0) {
          // Fetch customer details for each sale
          const salesWithCustomers = await Promise.all(
            sales.map(async (sale) => {
              const { data: customer } = await supabase
                .from('tbl_customer')
                .select('customer_name, customer_mobile_number, customer_code')
                .eq('id', sale.customer_id)
                .single();

              return {
                id: sale.id,
                customer_name: customer?.customer_name || 'Unknown',
                customer_mobile_number: customer?.customer_mobile_number || 'N/A',
                customer_code: customer?.customer_code || 'N/A',
                amount: parseFloat(sale.amount?.toString() || '0'),
                Date: sale.Date
              };
            })
          );
          
          setSalesData(salesWithCustomers);
        } else {
          setSalesData([]);
        }
      } catch (error) {
        console.error('Error loading sales:', error);
        setSalesData([]);
      } finally {
        setIsLoadingSales(false);
      }
    };

    fetchSalesData();
  }, [bdm.id, startDate, endDate]);

  const lifecycleEvents = [
    {
      date: "2023-01-15",
      event: "Joined as BDM",
      status: "completed" as const,
      description: "Started journey as Business Development Manager"
    },
    {
      date: "2023-03-20",
      event: "First Coach Recruited",
      status: "completed" as const,
      description: "Successfully onboarded first coach"
    },
    {
      date: "2023-06-10",
      event: "Achieved Star BDM",
      status: "completed" as const,
      description: "Reached Star level with 5 coaches"
    },
    {
      date: "2023-09-15",
      event: "Elite BDM Status",
      status: "current" as const,
      description: "Currently working towards Elite level"
    },
    {
      date: "2024-01-01",
      event: "Super Star BDM Target",
      status: "upcoming" as const,
      description: "Target to achieve Super Star status"
    }
  ];

  const getProgress = () => {
    if (bdm.rank === "Super Star BDM") return 100;
    if (bdm.rank === "Elite BDM") return 75;
    if (bdm.rank === "Star BDM") return 50;
    return 25;
  };

  const handleEdit = () => {
    if (onEdit) {
      onEdit(bdm);
      onClose();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold">BDM Profile</h2>
        <Button variant="outline" onClick={onClose}>
          Back to List
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Basic Info */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between mb-2">
              <CardTitle>{bdm.name}</CardTitle>
              <div className="flex gap-2">
                {onEdit && (
                  <Button variant="outline" size="sm" onClick={handleEdit}>
                    <Edit className="w-4 h-4 mr-1" />
                    Edit
                  </Button>
                )}
                {bdm.login_id && <ChangePassword loginId={bdm.login_id} />}
              </div>
            </div>
            <CardDescription>Business Development Manager</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center space-x-2">
              <Badge variant="secondary">{bdm.id}</Badge>
              <Badge className={bdm.status === "Active" ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}>
                {bdm.status}
              </Badge>
              <Badge variant="outline">{bdm.rank}</Badge>
            </div>

            <div className="space-y-3">
              <div className="flex items-center space-x-2">
                <Mail className="w-4 h-4 text-gray-500" />
                <span className="text-sm">{bdm.email}</span>
              </div>
              <div className="flex items-center space-x-2">
                <Phone className="w-4 h-4 text-gray-500" />
                <span className="text-sm">{bdm.phone}</span>
              </div>
              <div className="flex items-center space-x-2">
                <Calendar className="w-4 h-4 text-gray-500" />
                <span className="text-sm">Joined: {bdm.joinDate}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 pt-4 border-t">
              <div className="text-center">
                <div className="flex items-center justify-center space-x-1">
                  <Users className="w-4 h-4 text-blue-600" />
                  <span className="text-2xl font-bold text-blue-600">{bdm.coaches}</span>
                </div>
                <p className="text-sm text-gray-600">Active Coaches</p>
              </div>
              <div className="text-center">
                <div className="flex items-center justify-center space-x-1">
                  <TrendingUp className="w-4 h-4 text-green-600" />
                  <span className="text-2xl font-bold text-green-600">{bdm.revenue}</span>
                </div>
                <p className="text-sm text-gray-600">Monthly Revenue</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Overall Progress section hidden as requested */}
      </div>

      {/* Coaches under this BDM */}
      <Card>
        <CardHeader>
          <CardTitle>Coaches Under This BDM</CardTitle>
          <CardDescription>
            Total: {coaches.length} {coaches.length === 1 ? 'coach' : 'coaches'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoadingCoaches ? (
            <div className="text-center py-4">Loading coaches...</div>
          ) : coaches.length === 0 ? (
            <div className="text-center py-4 text-muted-foreground">No coaches found under this BDM</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Total Sales</TableHead>
                  <TableHead>Joined Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {coaches.map((coach) => (
                  <TableRow key={coach.coach_code}>
                    <TableCell className="font-medium">{coach.coach_name}</TableCell>
                    <TableCell>{coach.coach_code}</TableCell>
                    <TableCell>{coach.coach_email_id}</TableCell>
                    <TableCell>{coach.coach_mobile_number}</TableCell>
                    <TableCell>₹{coach.total_sales.toLocaleString('en-IN')}</TableCell>
                    <TableCell>
                      {new Date(coach.created_at).toLocaleDateString()}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Sales Report */}
      <Card>
        <CardHeader>
          <CardTitle>Sales Report</CardTitle>
          <CardDescription>
            Sales transactions from customers under this BDM
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {/* Filters */}
            <div className="flex gap-4 items-center flex-wrap">
              <div className="relative flex-1 min-w-[200px]">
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
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-40"
              />
              <Input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-40"
              />
            </div>

            {/* Summary */}
            {salesData.length > 0 && (
              <div className="bg-muted p-4 rounded-lg">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-muted-foreground">Total Records</p>
                    <p className="text-2xl font-bold">
                      {salesData.filter(sale =>
                        sale.customer_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                        sale.customer_code.toLowerCase().includes(searchTerm.toLowerCase()) ||
                        sale.customer_mobile_number.includes(searchTerm)
                      ).length}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Total Amount</p>
                    <p className="text-2xl font-bold text-green-600">
                      ₹{salesData
                        .filter(sale =>
                          sale.customer_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          sale.customer_code.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          sale.customer_mobile_number.includes(searchTerm)
                        )
                        .reduce((sum, sale) => sum + sale.amount, 0)
                        .toLocaleString()}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Table */}
            {isLoadingSales ? (
              <div className="text-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
              </div>
            ) : salesData.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                No sales data found for the selected period.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-16">S.No</TableHead>
                      <TableHead>Customer Name</TableHead>
                      <TableHead>Mobile</TableHead>
                      <TableHead>Customer Code</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {salesData
                      .filter(sale =>
                        sale.customer_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                        sale.customer_code.toLowerCase().includes(searchTerm.toLowerCase()) ||
                        sale.customer_mobile_number.includes(searchTerm)
                      )
                      .map((sale, index) => (
                        <TableRow key={sale.id}>
                          <TableCell className="font-medium">{index + 1}</TableCell>
                          <TableCell>{sale.customer_name}</TableCell>
                          <TableCell>{sale.customer_mobile_number}</TableCell>
                          <TableCell>{sale.customer_code}</TableCell>
                          <TableCell>{new Date(sale.Date).toLocaleDateString()}</TableCell>
                          <TableCell className="text-right font-medium">
                            ₹{sale.amount.toLocaleString()}
                          </TableCell>
                        </TableRow>
                      ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
