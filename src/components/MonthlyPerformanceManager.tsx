import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowLeft, Calculator, History, RefreshCw, Users, Eye, EyeOff, TrendingUp, TrendingDown } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Pagination, PaginationContent, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious } from "@/components/ui/pagination";
import { Skeleton } from "@/components/ui/skeleton";

interface MonthlyPerformanceManagerProps {
  onBack: () => void;
}

interface LabelUpdate {
  id: number;
  login_id: number;
  role: string;
  label: string;
  created_at: string;
  user_name?: string;
  user_code?: string;
}

interface ProcessingResult {
  bdm_updated: number;
  coach_updated: number;
  month_processed: string;
  processing_date: string;
}

interface PerformanceUser {
  login_id: number;
  name: string;
  code: string;
  current_label: string;
  sales_amount: number;
  new_label: string;
  promotion_type: 'promotion' | 'demotion' | 'none';
  target_amount: number;
  current_label_threshold: number;
}

export const MonthlyPerformanceManager = ({ onBack }: MonthlyPerformanceManagerProps) => {
  const [loading, setLoading] = useState(false);
  const [performanceLoading, setPerformanceLoading] = useState(false);
  const [labelHistory, setLabelHistory] = useState<LabelUpdate[]>([]);
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });
  const [lastProcessingResult, setLastProcessingResult] = useState<ProcessingResult | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(10);
  const [roleFilter, setRoleFilter] = useState<'BDM' | 'Coach'>('BDM');
  const [promotionFilter, setPromotionFilter] = useState<'all' | 'promotion' | 'demotion'>('all');
  const [performanceUsers, setPerformanceUsers] = useState<PerformanceUser[]>([]);
  const { toast } = useToast();

  const fetchLabelHistory = async () => {
    try {
      setLoading(true);
      
      // Fetch label tracker data with user details
      const { data: labelData, error } = await supabase
        .from('tbl_label_tracker')
        .select('*')
        .eq('status', 1)
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error fetching label history:', error);
        return;
      }

      // Enhance with user details
      const enhancedData = await Promise.all(
        labelData.map(async (record) => {
          let userDetails = { user_name: 'Unknown', user_code: 'Unknown' };
          
          if (record.role === 'BDM') {
            const { data: bdmData } = await supabase
              .from('tbl_bdm_details')
              .select('bdm_name, bdm_code')
              .eq('login_id', record.login_id)
              .single();
            
            if (bdmData) {
              userDetails = { user_name: bdmData.bdm_name, user_code: bdmData.bdm_code };
            }
          } else if (record.role === 'Coach') {
            const { data: coachData } = await supabase
              .from('tbl_coach_details')
              .select('coach_name, coach_code')
              .eq('login_id', record.login_id)
              .single();
            
            if (coachData) {
              userDetails = { user_name: coachData.coach_name, user_code: coachData.coach_code };
            }
          }
          
          return { ...record, ...userDetails };
        })
      );

      setLabelHistory(enhancedData);
    } catch (error) {
      console.error('Error fetching label history:', error);
      toast({
        title: "Error",
        description: "Failed to fetch label history",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchPerformancePreview = async () => {
    try {
      setPerformanceLoading(true);
      
      const startDate = new Date(selectedMonth + '-01');
      const endDate = new Date(startDate.getFullYear(), startDate.getMonth() + 1, 0);
      
      console.log('Fetching performance for:', { startDate, endDate, roleFilter });
      
      let users: PerformanceUser[] = [];
      
      if (roleFilter === 'BDM') {
        // Fetch BDMs
        const { data: bdmData, error: bdmError } = await supabase
          .from('tbl_bdm_details')
          .select('login_id, bdm_name, bdm_code, bdm_current_label')
          .eq('status', 1);
        
        console.log('BDM Data:', bdmData, 'Error:', bdmError);
        
        if (bdmData) {
          for (const bdm of bdmData) {
            // Calculate 3 types of sales for BDM
            
            // 1. Individual business of the particular BDM (direct sales, no coach)
            const { data: individualSales, error: indivError } = await supabase
              .from('tbl_sales')
              .select('amount, customer_id')
              .eq('BDM', bdm.bdm_code)
              .or('Coach.is.null,Coach.eq.')
              .neq('status', 0)
              .gte('Date', startDate.toISOString())
              .lte('Date', endDate.toISOString() + 'T23:59:59');
            
            console.log(`BDM ${bdm.bdm_code} individual sales:`, individualSales, 'Error:', indivError);
            
            // 2. Sales of coaches under the particular BDM
            const { data: coachSales, error: coachError } = await supabase
              .from('tbl_sales')
              .select('amount, customer_id')
              .eq('BDM', bdm.bdm_code)
              .not('Coach', 'is', null)
              .neq('Coach', '')
              .neq('status', 0)
              .gte('Date', startDate.toISOString())
              .lte('Date', endDate.toISOString() + 'T23:59:59');
            
            console.log(`BDM ${bdm.bdm_code} coach sales:`, coachSales, 'Error:', coachError);
            
            // 3. Sales of BDMs directly under the BDM
            const { data: subBdms } = await supabase
              .from('tbl_bdm_details')
              .select('login_id')
              .eq('bdm_reff_id', bdm.login_id.toString())
              .eq('status', 1);
            
            let subBdmSales = 0;
            if (subBdms && subBdms.length > 0) {
              for (const subBdm of subBdms) {
                // Get the sub-BDM's code first
                const { data: subBdmDetails } = await supabase
                  .from('tbl_bdm_details')
                  .select('bdm_code')
                  .eq('login_id', subBdm.login_id)
                  .single();
                
                if (subBdmDetails) {
                  const { data: subBdmSalesData } = await supabase
                    .from('tbl_sales')
                    .select('amount, customer_id')
                    .eq('BDM', subBdmDetails.bdm_code)
                    .or('Coach.is.null,Coach.eq.')
                    .neq('status', 0)
                    .gte('Date', startDate.toISOString())
                    .lte('Date', endDate.toISOString() + 'T23:59:59');
                  
                  const subBdmAmount = subBdmSalesData?.reduce((sum, sale) => sum + (Number(sale.amount) || 0), 0) || 0;
                  subBdmSales += subBdmAmount;
                }
              }
            }
            
            // Total sales amount
            const individualAmount = individualSales?.reduce((sum, sale) => sum + (Number(sale.amount) || 0), 0) || 0;
            const coachAmount = coachSales?.reduce((sum, sale) => sum + (Number(sale.amount) || 0), 0) || 0;
            const salesAmount = individualAmount + coachAmount + subBdmSales;
            
            console.log(`BDM ${bdm.bdm_code} totals:`, { individualAmount, coachAmount, subBdmSales, salesAmount });
            
            // Get business rules for determining labels and thresholds
            const { data: businessRules } = await supabase
              .from('tbl_business_rule')
              .select('*')
              .eq('role', 'BDM')
              .eq('status', 1)
              .order('start_amount', { ascending: true });
            
            // Get current label threshold
            const currentRule = businessRules?.find(r => r.label === bdm.bdm_current_label);
            const currentThreshold = currentRule ? Number(currentRule.start_amount) : 0;
            
            let promotionType: 'promotion' | 'demotion' | 'none' = 'none';
            let newLabel = bdm.bdm_current_label || '';
            let targetThreshold = currentThreshold;
            
            // Check if they meet their current label requirement
            if (salesAmount >= currentThreshold) {
              // Check if they qualify for a higher label (promotion)
              const availableRules = businessRules?.filter(r => Number(r.start_amount) > currentThreshold) || [];
              
              // Find the highest label they qualify for
              for (const rule of availableRules.reverse()) {
                if (salesAmount >= Number(rule.start_amount)) {
                  newLabel = rule.label;
                  targetThreshold = Number(rule.start_amount);
                  promotionType = 'promotion';
                  break;
                }
              }
              
              // If no higher label found but they exceed current threshold, still show as meeting requirements
              if (promotionType === 'none' && salesAmount >= currentThreshold) {
                promotionType = 'none'; // Maintaining current level
              }
            } else {
              // Sales below current threshold - potential demotion
              promotionType = 'demotion';
              
              // Find appropriate lower label they qualify for
              const lowerRules = businessRules?.filter(r => Number(r.start_amount) <= salesAmount).reverse() || [];
              
              if (lowerRules.length > 0) {
                newLabel = lowerRules[0].label;
                targetThreshold = Number(lowerRules[0].start_amount);
              } else {
                // Find the lowest available label if they don't qualify for any
                const lowestRule = businessRules?.[0];
                if (lowestRule) {
                  newLabel = lowestRule.label;
                  targetThreshold = Number(lowestRule.start_amount);
                }
              }
            }
            
            // Show all BDMs regardless of sales or label changes for debugging
            users.push({
              login_id: bdm.login_id,
              name: bdm.bdm_name,
              code: bdm.bdm_code,
              current_label: bdm.bdm_current_label || '',
              sales_amount: salesAmount,
              new_label: newLabel,
              promotion_type: promotionType,
              target_amount: targetThreshold,
              current_label_threshold: currentThreshold
            });
          }
        }
      } else {
        // Fetch Coaches
        const { data: coachData } = await supabase
          .from('tbl_coach_details')
          .select('login_id, coach_name, coach_code, coach_current_label')
          .eq('status', 1);
        
        if (coachData) {
          for (const coach of coachData) {
            // Calculate sales for Coach
            const { data: salesData } = await supabase
              .from('tbl_sales')
              .select('amount, customer_id')
              .eq('Coach', coach.coach_code)
              .neq('status', 0)
              .gte('Date', startDate.toISOString())
              .lte('Date', endDate.toISOString() + 'T23:59:59');
            
            const salesAmount = salesData?.reduce((sum, sale) => sum + (Number(sale.amount) || 0), 0) || 0;
            
            // Get business rules for determining labels and thresholds
            const { data: businessRules } = await supabase
              .from('tbl_business_rule')
              .select('*')
              .eq('role', 'Coach')
              .eq('status', 1)
              .order('start_amount', { ascending: true });
            
            // Get current label threshold
            const currentRule = businessRules?.find(r => r.label === coach.coach_current_label);
            const currentThreshold = currentRule ? Number(currentRule.start_amount) : 0;
            
            let promotionType: 'promotion' | 'demotion' | 'none' = 'none';
            let newLabel = coach.coach_current_label || '';
            let targetThreshold = currentThreshold;
            
            // Check if they meet their current label requirement
            if (salesAmount >= currentThreshold) {
              // Check if they qualify for a higher label (promotion)
              const availableRules = businessRules?.filter(r => Number(r.start_amount) > currentThreshold) || [];
              
              // Find the highest label they qualify for
              for (const rule of availableRules.reverse()) {
                if (salesAmount >= Number(rule.start_amount)) {
                  newLabel = rule.label;
                  targetThreshold = Number(rule.start_amount);
                  promotionType = 'promotion';
                  break;
                }
              }
              
              // If no higher label found but they exceed current threshold, still show as meeting requirements
              if (promotionType === 'none' && salesAmount >= currentThreshold) {
                promotionType = 'none'; // Maintaining current level
              }
            } else {
              // Sales below current threshold - potential demotion
              promotionType = 'demotion';
              
              // Find appropriate lower label they qualify for
              const lowerRules = businessRules?.filter(r => Number(r.start_amount) <= salesAmount).reverse() || [];
              
              if (lowerRules.length > 0) {
                newLabel = lowerRules[0].label;
                targetThreshold = Number(lowerRules[0].start_amount);
              } else {
                // Find the lowest available label if they don't qualify for any
                const lowestRule = businessRules?.[0];
                if (lowestRule) {
                  newLabel = lowestRule.label;
                  targetThreshold = Number(lowestRule.start_amount);
                }
              }
            }
            
            // Show all Coaches who have label changes, promotions, or sales activity
            if (salesAmount > 0 || promotionType !== 'none' || newLabel !== coach.coach_current_label) {
              users.push({
                login_id: coach.login_id,
                name: coach.coach_name,
                code: coach.coach_code,
                current_label: coach.coach_current_label || '',
                sales_amount: salesAmount,
                new_label: newLabel,
                promotion_type: promotionType,
                target_amount: targetThreshold,
                current_label_threshold: currentThreshold
              });
            }
          }
        }
      }
      
      setPerformanceUsers(users);
    } catch (error) {
      console.error('Error fetching performance preview:', error);
      toast({
        title: "Error",
        description: "Failed to fetch performance preview",
        variant: "destructive",
      });
    } finally {
      setPerformanceLoading(false);
    }
  };

  const processMonthlyPerformance = async () => {
    try {
      setLoading(true);
      
      // Convert selected month to date
      const targetDate = new Date(selectedMonth + '-01');
      
      // Call the database function
      const { data, error } = await supabase.rpc('update_monthly_performance', {
        target_month: targetDate.toISOString().split('T')[0]
      });

      if (error) {
        throw error;
      }

      const result = data as unknown as ProcessingResult;
      setLastProcessingResult(result);
      
      toast({
        title: "Success!",
        description: `Performance calculation completed. Updated ${result.bdm_updated} BDMs and ${result.coach_updated} Coaches.`,
        variant: "default",
      });

      // Refresh the label history
      await fetchLabelHistory();
    } catch (error) {
      console.error('Error processing monthly performance:', error);
      toast({
        title: "Error",
        description: "Failed to process monthly performance. Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const initializeUserLabels = async () => {
    try {
      setLoading(true);
      
      // Get all BDMs without labels
      const { data: bdmsWithoutLabels } = await supabase
        .from('tbl_bdm_details')
        .select('login_id, bdm_name, bdm_code')
        .eq('status', 1)
        .or('bdm_current_label.is.null,bdm_current_label.eq.');

      // Get all Coaches without labels
      const { data: coachesWithoutLabels } = await supabase
        .from('tbl_coach_details')
        .select('login_id, coach_name, coach_code')
        .eq('status', 1)
        .or('coach_current_label.is.null,coach_current_label.eq.');

      let initialized = 0;

      // Initialize BDMs
      if (bdmsWithoutLabels && bdmsWithoutLabels.length > 0) {
        for (const bdm of bdmsWithoutLabels) {
          const { error } = await supabase.rpc('initialize_user_label', {
            user_login_id: bdm.login_id,
            user_role: 'BDM'
          });
          
          if (!error) initialized++;
        }
      }

      // Initialize Coaches
      if (coachesWithoutLabels && coachesWithoutLabels.length > 0) {
        for (const coach of coachesWithoutLabels) {
          const { error } = await supabase.rpc('initialize_user_label', {
            user_login_id: coach.login_id,
            user_role: 'Coach'
          });
          
          if (!error) initialized++;
        }
      }

      toast({
        title: "Initialization Complete",
        description: `Initialized labels for ${initialized} users.`,
        variant: "default",
      });

      // Refresh the label history
      await fetchLabelHistory();
    } catch (error) {
      console.error('Error initializing user labels:', error);
      toast({
        title: "Error",
        description: "Failed to initialize user labels. Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLabelHistory();
    fetchPerformancePreview();
  }, [selectedMonth, roleFilter]);

  // Pagination logic
  const totalPages = Math.ceil(labelHistory.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const currentItems = labelHistory.slice(startIndex, endIndex);

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="outline" onClick={onBack}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Reports
        </Button>
        <div>
          <h1 className="text-3xl font-bold">Monthly Performance Manager</h1>
          <p className="text-muted-foreground">Calculate and update monthly performance labels for BDMs and Coaches</p>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Performance Calculation */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calculator className="h-5 w-5" />
              Monthly Performance Calculation
            </CardTitle>
            <CardDescription>
              Calculate performance and update labels for the selected month
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="month">Select Month</Label>
              <Input
                id="month"
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="mt-1"
                disabled
              />
            </div>
            
            <Button 
              onClick={processMonthlyPerformance} 
              disabled={loading}
              className="w-full"
            >
              {loading ? (
                <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Calculator className="h-4 w-4 mr-2" />
              )}
              Process Monthly Performance
            </Button>

            {lastProcessingResult && (
              <div className="p-4 bg-secondary rounded-lg space-y-2">
                <h4 className="font-semibold">Last Processing Result:</h4>
                <p className="text-sm">Month: {new Date(lastProcessingResult.month_processed).toLocaleDateString()}</p>
                <p className="text-sm">BDMs Updated: {lastProcessingResult.bdm_updated}</p>
                <p className="text-sm">Coaches Updated: {lastProcessingResult.coach_updated}</p>
                <p className="text-sm">Processed: {new Date(lastProcessingResult.processing_date).toLocaleString()}</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Initialize Labels */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              Initialize User Labels
            </CardTitle>
            <CardDescription>
              Set initial labels for new BDMs and Coaches
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button 
              onClick={initializeUserLabels} 
              disabled={loading}
              className="w-full"
              variant="outline"
            >
              {loading ? (
                <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Users className="h-4 w-4 mr-2" />
              )}
              Initialize Missing Labels
            </Button>
            <p className="text-sm text-muted-foreground mt-2">
              This will assign initial labels to users who don't have any current label set.
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Performance Preview */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5" />
            Performance Preview - {roleFilter}s
          </CardTitle>
          <CardDescription>
            Preview of users who will get label changes for {new Date(selectedMonth + '-01').toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-4">
            <div>
              <Label>Role Filter</Label>
              <Select value={roleFilter} onValueChange={(value: 'BDM' | 'Coach') => setRoleFilter(value)}>
                <SelectTrigger className="w-32">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="BDM">BDM</SelectItem>
                  <SelectItem value="Coach">Coach</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Change Filter</Label>
              <Select value={promotionFilter} onValueChange={(value: 'all' | 'promotion' | 'demotion') => setPromotionFilter(value)}>
                <SelectTrigger className="w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Changes</SelectItem>
                  <SelectItem value="promotion">Promotion</SelectItem>
                  <SelectItem value="demotion">Demotion</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <Table>
               <TableHeader>
                 <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Code</TableHead>
                    <TableHead>Current Label</TableHead>
                    <TableHead>Current Threshold</TableHead>
                    <TableHead>Sales Amount</TableHead>
                    <TableHead>New Label</TableHead>
                    <TableHead>Change Type</TableHead>
                 </TableRow>
               </TableHeader>
               <TableBody>
                  {performanceLoading ? (
                    // Skeleton rows for loading state
                    Array.from({ length: 5 }).map((_, index) => (
                      <TableRow key={`skeleton-${index}`}>
                        <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                        <TableCell><Skeleton className="h-4 w-16" /></TableCell>
                        <TableCell><Skeleton className="h-6 w-20 rounded-full" /></TableCell>
                        <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                        <TableCell><Skeleton className="h-4 w-28" /></TableCell>
                        <TableCell><Skeleton className="h-6 w-20 rounded-full" /></TableCell>
                        <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                      </TableRow>
                    ))
                   ) : performanceUsers.length > 0 ? (
                    performanceUsers
                      .filter(user => promotionFilter === 'all' || user.promotion_type === promotionFilter)
                      .map((user) => (
                     <TableRow key={user.login_id}>
                       <TableCell className="font-medium">{user.name}</TableCell>
                       <TableCell>{user.code}</TableCell>
                       <TableCell>
                         <Badge variant="outline">{user.current_label}</Badge>
                       </TableCell>
                       <TableCell className="text-muted-foreground">
                         ₹{user.current_label_threshold.toLocaleString()}
                       </TableCell>
                       <TableCell className="font-medium">
                         ₹{user.sales_amount.toLocaleString()}
                       </TableCell>
                       <TableCell>
                         <Badge variant="default">{user.new_label}</Badge>
                       </TableCell>
                       <TableCell>
                         <div className="flex items-center gap-1">
                           {user.promotion_type === 'promotion' ? (
                             <>
                               <TrendingUp className="h-4 w-4 text-green-600" />
                               <span className="text-green-600 font-medium">Promotion</span>
                             </>
                           ) : (
                             <>
                               <TrendingDown className="h-4 w-4 text-red-600" />
                               <span className="text-red-600 font-medium">Demotion</span>
                             </>
                           )}
                         </div>
                       </TableCell>
                     </TableRow>
                   ))
                 ) : (
                   <TableRow>
                     <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                       No label changes for {roleFilter}s in {new Date(selectedMonth + '-01').toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                     </TableCell>
                   </TableRow>
                 )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Label History */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <History className="h-5 w-5" />
            Label Update History
          </CardTitle>
          <CardDescription>
            Track all label changes and updates
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Button 
            onClick={() => setShowHistory(!showHistory)}
            variant="outline"
            className="w-full"
          >
            {showHistory ? (
              <>
                <EyeOff className="h-4 w-4 mr-2" />
                Hide History
              </>
            ) : (
              <>
                <Eye className="h-4 w-4 mr-2" />
                View History
              </>
            )}
          </Button>

          {showHistory && (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead>User Name</TableHead>
                      <TableHead>User Code</TableHead>
                      <TableHead>Label</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {loading ? (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center py-8">
                          <RefreshCw className="h-6 w-6 animate-spin mx-auto mb-2" />
                          Loading label history...
                        </TableCell>
                      </TableRow>
                    ) : currentItems.length > 0 ? (
                      currentItems.map((record) => (
                        <TableRow key={record.id}>
                          <TableCell>
                            {new Date(record.created_at).toLocaleString()}
                          </TableCell>
                          <TableCell>
                            <Badge variant={record.role === 'BDM' ? 'default' : 'secondary'}>
                              {record.role}
                            </Badge>
                          </TableCell>
                          <TableCell>{record.user_name || 'Unknown'}</TableCell>
                          <TableCell>{record.user_code || 'Unknown'}</TableCell>
                          <TableCell>
                            <Badge variant="outline">{record.label}</Badge>
                          </TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                          No label history found
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex justify-center">
                  <Pagination>
                    <PaginationContent>
                      <PaginationItem>
                        <PaginationPrevious 
                          onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                          className={currentPage === 1 ? "pointer-events-none opacity-50" : "cursor-pointer"}
                        />
                      </PaginationItem>
                      
                      {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                        <PaginationItem key={page}>
                          <PaginationLink
                            onClick={() => setCurrentPage(page)}
                            isActive={currentPage === page}
                            className="cursor-pointer"
                          >
                            {page}
                          </PaginationLink>
                        </PaginationItem>
                      ))}
                      
                      <PaginationItem>
                        <PaginationNext 
                          onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                          className={currentPage === totalPages ? "pointer-events-none opacity-50" : "cursor-pointer"}
                        />
                      </PaginationItem>
                    </PaginationContent>
                  </Pagination>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
};