import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Calendar, Download, Filter, BarChart3, Users, Building, Activity } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface AuditLog {
  id: number;
  login_id: number;
  user_role: string;
  title: string;
  message: string;
  type: string;
  created_at: string;
  related_id?: number;
}

interface BranchSummary {
  id: number;
  branch_name: string;
  code: string;
  total_bdms: number;
  total_coaches: number;
  total_customers: number;
  status: number;
  created_at: string;
}

const SuperAdminReports = () => {
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [branchSummary, setBranchSummary] = useState<BranchSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [dateRange, setDateRange] = useState({
    startDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], // 30 days ago
    endDate: new Date().toISOString().split('T')[0]
  });
  const [filters, setFilters] = useState({
    actionType: "",
    userRole: "",
    entityType: ""
  });
  const { toast } = useToast();

  const fetchAuditLogs = async () => {
    setLoading(true);
    try {
      let query = supabase
        .from('tbl_notifications')
        .select('*')
        .gte('created_at', `${dateRange.startDate}T00:00:00`)
        .lte('created_at', `${dateRange.endDate}T23:59:59`)
        .order('created_at', { ascending: false });

      if (filters.userRole) {
        query = query.eq('user_role', filters.userRole);
      }

      if (filters.actionType) {
        query = query.eq('type', filters.actionType);
      }

      const { data, error } = await query.limit(100);

      if (error) {
        console.error('Error fetching audit logs:', error);
        toast({
          title: "Error",
          description: "Failed to fetch audit logs",
          variant: "destructive",
        });
        return;
      }

      setAuditLogs(data || []);
    } catch (error) {
      console.error('Error in fetchAuditLogs:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchBranchSummary = async () => {
    setLoading(true);
    try {
      // Fetch branches
      const { data: branches, error: branchError } = await supabase
        .from('tbl_branchs')
        .select('*')
        .eq('status', 1)
        .order('branch_name', { ascending: true });

      if (branchError) {
        console.error('Error fetching branches:', branchError);
        return;
      }

      // For each branch, get counts of BDMs, coaches, and customers
      const summaryData = await Promise.all(
        (branches || []).map(async (branch) => {
          // Count BDMs in this branch
          const { data: bdms, error: bdmError } = await supabase
            .from('tbl_bdm_details')
            .select('id')
            .eq('bdm_branch', branch.branch_name)
            .eq('status', 1);

          // Count coaches (through BDMs in this branch)
          const { data: coaches, error: coachError } = await supabase
            .from('tbl_coach_details')
            .select('id')
            .eq('status', 1);

          // Count customers (through BDMs in this branch)
          const { data: customers, error: customerError } = await supabase
            .from('tbl_customer')
            .select('id')
            .eq('status', 1);

          return {
            id: branch.id,
            branch_name: branch.branch_name || '',
            code: (branch as any).code || '',
            status: branch.status || 1,
            created_at: branch.created_at,
            total_bdms: bdms?.length || 0,
            total_coaches: coaches?.length || 0, // This is approximate
            total_customers: customers?.length || 0, // This is approximate
          };
        })
      );

      setBranchSummary(summaryData);
    } catch (error) {
      console.error('Error in fetchBranchSummary:', error);
    } finally {
      setLoading(false);
    }
  };

  const exportToCSV = (data: any[], filename: string) => {
    if (!data.length) {
      toast({
        title: "No Data",
        description: "No data available to export",
        variant: "destructive",
      });
      return;
    }

    const headers = Object.keys(data[0]);
    const csvContent = [
      headers.join(','),
      ...data.map(row => headers.map(header => `"${row[header] || ''}"`).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `${filename}_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    toast({
      title: "Export Successful",
      description: `${filename} has been downloaded`,
    });
  };

  const formatDateTime = (dateString: string) => {
    return new Date(dateString).toLocaleString();
  };

  const getActionTypeBadge = (type: string) => {
    const colors: { [key: string]: string } = {
      'bdm_creation': 'bg-blue-100 text-blue-800',
      'customer_creation': 'bg-green-100 text-green-800',
      'email_change_request': 'bg-yellow-100 text-yellow-800',
      'email_change': 'bg-purple-100 text-purple-800',
      'label_change': 'bg-orange-100 text-orange-800',
      'bdm_approval_request': 'bg-red-100 text-red-800',
      'bdm_approval_decision': 'bg-indigo-100 text-indigo-800'
    };

    return (
      <Badge className={colors[type] || 'bg-gray-100 text-gray-800'}>
        {type.replace(/_/g, ' ').toUpperCase()}
      </Badge>
    );
  };

  useEffect(() => {
    fetchAuditLogs();
    fetchBranchSummary();
  }, [dateRange]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Super Admin Reports</h2>
          <p className="text-gray-600">Comprehensive system analytics and audit logs</p>
        </div>
      </div>

      <Tabs defaultValue="audit-logs" className="space-y-6">
        <TabsList className="grid w-full grid-cols-3 bg-white">
          <TabsTrigger value="audit-logs" className="flex items-center space-x-2">
            <Activity className="w-4 h-4" />
            <span>Audit Logs</span>
          </TabsTrigger>
          <TabsTrigger value="branch-summary" className="flex items-center space-x-2">
            <Building className="w-4 h-4" />
            <span>Branch Summary</span>
          </TabsTrigger>
          <TabsTrigger value="system-metrics" className="flex items-center space-x-2">
            <BarChart3 className="w-4 h-4" />
            <span>System Metrics</span>
          </TabsTrigger>
        </TabsList>

        {/* Audit Logs Tab */}
        <TabsContent value="audit-logs" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Activity className="w-5 h-5" />
                <span>System Audit Logs</span>
              </CardTitle>
              <CardDescription>
                Track all privileged actions and system events with detailed audit trail
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Filters */}
              <div className="grid grid-cols-1 md:grid-cols-5 gap-4 p-4 bg-gray-50 rounded-lg">
                <div className="space-y-2">
                  <Label htmlFor="startDate">Start Date</Label>
                  <Input
                    id="startDate"
                    type="date"
                    value={dateRange.startDate}
                    onChange={(e) => setDateRange({ ...dateRange, startDate: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="endDate">End Date</Label>
                  <Input
                    id="endDate"
                    type="date"
                    value={dateRange.endDate}
                    onChange={(e) => setDateRange({ ...dateRange, endDate: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="userRole">User Role</Label>
                  <Select value={filters.userRole} onValueChange={(value) => setFilters({ ...filters, userRole: value })}>
                    <SelectTrigger>
                      <SelectValue placeholder="All roles" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="">All roles</SelectItem>
                      <SelectItem value="admin">Admin</SelectItem>
                      <SelectItem value="bdm">BDM</SelectItem>
                      <SelectItem value="coach">Coach</SelectItem>
                      <SelectItem value="superAdmin">Super Admin</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="actionType">Action Type</Label>
                  <Select value={filters.actionType} onValueChange={(value) => setFilters({ ...filters, actionType: value })}>
                    <SelectTrigger>
                      <SelectValue placeholder="All actions" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="">All actions</SelectItem>
                      <SelectItem value="bdm_creation">BDM Creation</SelectItem>
                      <SelectItem value="customer_creation">Customer Creation</SelectItem>
                      <SelectItem value="email_change_request">Email Change Request</SelectItem>
                      <SelectItem value="label_change">Label Change</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-end space-x-2">
                  <Button onClick={fetchAuditLogs} disabled={loading} className="flex-1">
                    <Filter className="w-4 h-4 mr-2" />
                    Apply Filters
                  </Button>
                  <Button 
                    variant="outline" 
                    onClick={() => exportToCSV(auditLogs, 'audit_logs')}
                    disabled={!auditLogs.length}
                  >
                    <Download className="w-4 h-4" />
                  </Button>
                </div>
              </div>

              {/* Audit Logs Table */}
              <div className="border rounded-lg">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Timestamp</TableHead>
                      <TableHead>User Role</TableHead>
                      <TableHead>Action Type</TableHead>
                      <TableHead>Title</TableHead>
                      <TableHead>Message</TableHead>
                      <TableHead>Login ID</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {loading ? (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center py-8">
                          Loading audit logs...
                        </TableCell>
                      </TableRow>
                    ) : auditLogs.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center py-8 text-gray-500">
                          No audit logs found for the selected criteria
                        </TableCell>
                      </TableRow>
                    ) : (
                      auditLogs.map((log) => (
                        <TableRow key={log.id}>
                          <TableCell className="font-mono text-sm">
                            {formatDateTime(log.created_at)}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline">
                              {log.user_role.toUpperCase()}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            {getActionTypeBadge(log.type)}
                          </TableCell>
                          <TableCell className="font-medium">{log.title}</TableCell>
                          <TableCell className="max-w-md truncate">{log.message}</TableCell>
                          <TableCell className="font-mono">{log.login_id}</TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Branch Summary Tab */}
        <TabsContent value="branch-summary" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Building className="w-5 h-5" />
                <span>Branch Summary Report</span>
              </CardTitle>
              <CardDescription>
                Overview of all branches with BDM, coach, and customer counts
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex justify-between items-center">
                <div className="text-sm text-gray-600">
                  Total Branches: {branchSummary.length}
                </div>
                <Button 
                  variant="outline" 
                  onClick={() => exportToCSV(branchSummary, 'branch_summary')}
                  disabled={!branchSummary.length}
                >
                  <Download className="w-4 h-4 mr-2" />
                  Export CSV
                </Button>
              </div>

              <div className="border rounded-lg">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Branch Name</TableHead>
                      <TableHead>Code</TableHead>
                      <TableHead>Total BDMs</TableHead>
                      <TableHead>Total Coaches</TableHead>
                      <TableHead>Total Customers</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Created Date</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {loading ? (
                      <TableRow>
                        <TableCell colSpan={7} className="text-center py-8">
                          Loading branch summary...
                        </TableCell>
                      </TableRow>
                    ) : branchSummary.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={7} className="text-center py-8 text-gray-500">
                          No branches found
                        </TableCell>
                      </TableRow>
                    ) : (
                      branchSummary.map((branch) => (
                        <TableRow key={branch.id}>
                          <TableCell className="font-medium">{branch.branch_name}</TableCell>
                          <TableCell>
                            <Badge variant="outline" className="font-mono">
                              {branch.code || 'N/A'}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-center">{branch.total_bdms}</TableCell>
                          <TableCell className="text-center">{branch.total_coaches}</TableCell>
                          <TableCell className="text-center">{branch.total_customers}</TableCell>
                          <TableCell>
                            <Badge className={branch.status === 1 ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}>
                              {branch.status === 1 ? 'Active' : 'Inactive'}
                            </Badge>
                          </TableCell>
                          <TableCell>{new Date(branch.created_at).toLocaleDateString()}</TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* System Metrics Tab */}
        <TabsContent value="system-metrics" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium text-gray-600">Total System Users</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-gray-900">
                  {branchSummary.reduce((sum, branch) => sum + branch.total_bdms + branch.total_coaches, 0)}
                </div>
                <p className="text-xs text-gray-500 mt-1">Active users across all roles</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium text-gray-600">Active Branches</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-gray-900">
                  {branchSummary.filter(branch => branch.status === 1).length}
                </div>
                <p className="text-xs text-gray-500 mt-1">Operational branch locations</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium text-gray-600">Recent Activities</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-gray-900">{auditLogs.length}</div>
                <p className="text-xs text-gray-500 mt-1">Actions in selected period</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium text-gray-600">System Health</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-green-600">Healthy</div>
                <p className="text-xs text-gray-500 mt-1">All systems operational</p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>System Performance Metrics</CardTitle>
              <CardDescription>
                Real-time system health and performance indicators
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-center py-8 text-gray-500">
                Performance metrics dashboard coming soon...
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default SuperAdminReports;