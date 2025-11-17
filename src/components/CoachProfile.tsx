
import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ChangePassword } from "@/components/ChangePassword";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Mail, Phone, Calendar, Users, TrendingUp, Edit, Search } from "lucide-react";
import { LifecycleProgress } from "@/components/LifecycleProgress";
import { Input } from "@/components/ui/input";
import { EditableProfile } from "@/components/EditableProfile";
import { supabase } from "@/integrations/supabase/client";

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
}

interface CoachProfileProps {
  coach: CoachData;
  onClose: () => void;
}

interface UserData {
  login_id: number;
  role: string;
  name: string;
  id: string;
  email: string;
  phone: string;
  joinDate: string;
  rank?: string;
  bdm?: string;
  status?: string;
}

interface SalesData {
  id: number;
  customer_name: string;
  customer_mobile_number: string;
  customer_code: string;
  amount: number;
  Date: string;
}

export const CoachProfile = ({ coach, onClose }: CoachProfileProps) => {
  const [isEditing, setIsEditing] = useState(false);
  const [salesData, setSalesData] = useState<SalesData[]>([]);
  const [isLoadingSales, setIsLoadingSales] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  
  // Set default dates to current month
  const now = new Date();
  const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  
  const [startDate, setStartDate] = useState(firstDay.toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState(lastDay.toISOString().split('T')[0]);

  // Convert coach data to user data format for EditableProfile
  const userData: UserData = {
    login_id: coach.login_id || 0, // Use the actual login_id from coach data
    role: 'coach',
    name: coach.name,
    id: coach.id,
    email: coach.email,
    phone: coach.phone,
    joinDate: coach.joinDate,
    rank: coach.rank,
    bdm: coach.bdm,
    status: 'Active'
  };

  const handleProfileUpdate = (updatedData: UserData) => {
    // Update local coach data if needed
    console.log('Profile updated:', updatedData);
  };

  useEffect(() => {
    const fetchSalesData = async () => {
      try {
        setIsLoadingSales(true);
        
        if (!coach.login_id) {
          setSalesData([]);
          setIsLoadingSales(false);
          return;
        }

        // First, fetch the coach_code from tbl_coach_details
        const { data: coachDetails, error: coachError } = await supabase
          .from('tbl_coach_details')
          .select('coach_code')
          .eq('login_id', coach.login_id)
          .single();

        if (coachError || !coachDetails) {
          console.error('Error fetching Coach details:', coachError);
          setSalesData([]);
          setIsLoadingSales(false);
          return;
        }

        // Fetch sales directly by matching Discount_code with Coach code
        let query = supabase
          .from('tbl_sales')
          .select('id, amount, Date, customer_id, Discount_code')
          .eq('Discount_code', coachDetails.coach_code)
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
  }, [coach.id, startDate, endDate]);

  // Removed separate isEditing view - now using modal
  const lifecycleEvents = [
    {
      date: coach.joinDate,
      event: "Joined as Coach",
      status: "completed" as const,
      description: `Started journey under BDM ${coach.bdm}`
    },
    {
      date: "2023-04-01",
      event: "First Customer Referral",
      status: "completed" as const,
      description: "Successfully referred first customer"
    },
    {
      date: "2023-07-15",
      event: "Star Coach Achievement",
      status: "completed" as const,
      description: "Achieved Star level with consistent performance"
    },
    {
      date: "2023-10-20",
      event: "Elite Coach Status",
      status: "current" as const,
      description: "Currently working towards Elite level"
    },
    {
      date: "2024-02-01",
      event: "Super Star Coach Target",
      status: "upcoming" as const,
      description: "Target to achieve Super Star status"
    }
  ];

  const getProgress = () => {
    if (coach.rank === "Super Star Coach") return 100;
    if (coach.rank === "Elite Coach") return 75;
    if (coach.rank === "Star Coach") return 50;
    return 25;
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold">Coach Profile</h2>
        <Button variant="outline" onClick={onClose}>
          Back to List
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Basic Info */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between mb-2">
              <CardTitle>{coach.name}</CardTitle>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => setIsEditing(true)}>
                  <Edit className="w-4 h-4 mr-1" />
                  Edit
                </Button>
                {coach.login_id && <ChangePassword loginId={coach.login_id} />}
              </div>
            </div>
            <CardDescription>Coach under {coach.bdm}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center space-x-2">
              <Badge variant="secondary">{coach.id}</Badge>
              <Badge variant="outline">{coach.rank}</Badge>
            </div>

            <div className="space-y-3">
              <div className="flex items-center space-x-2">
                <Mail className="w-4 h-4 text-gray-500" />
                <span className="text-sm">{coach.email}</span>
              </div>
              <div className="flex items-center space-x-2">
                <Phone className="w-4 h-4 text-gray-500" />
                <span className="text-sm">{coach.phone}</span>
              </div>
              <div className="flex items-center space-x-2">
                <Calendar className="w-4 h-4 text-gray-500" />
                <span className="text-sm">Joined: {coach.joinDate}</span>
              </div>
            </div>

          </CardContent>
        </Card>

        {/* Overall Progress section hidden as requested */}
      </div>

      {/* Edit Profile Modal */}
      <EditableProfile
        userData={userData}
        open={isEditing}
        onOpenChange={setIsEditing}
        onUpdate={handleProfileUpdate}
      />

      {/* Sales Report */}
      <Card>
        <CardHeader>
          <CardTitle>Sales Report</CardTitle>
          <CardDescription>
            Sales transactions from customers under this coach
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
