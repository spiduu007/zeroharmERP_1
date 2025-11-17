import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowLeft, Target, Calendar, Download } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import * as XLSX from 'xlsx';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface CoachPerformanceBonusData {
  id: number;
  login_id: number;
  name: string;
  code: string;
  coach_current_label: string;
  previous_label: string;
  branch: string;
  created_at: string;
  performanceBonus: number;
}

interface BdmPerformanceBonusData {
  id: number;
  login_id: number;
  name: string;
  code: string;
  bdm_current_label: string;
  branch: string;
  created_at: string;
  performanceBonus: number;
  totalPoints: number;
}

interface PerformanceBonusReportProps {
  onBack: () => void;
  userRole?: string;
  currentLoginId?: number;
}

export function PerformanceBonusReport({ onBack, userRole, currentLoginId }: PerformanceBonusReportProps) {
  const [coachData, setCoachData] = useState<CoachPerformanceBonusData[]>([]);
  const [bdmData, setBdmData] = useState<BdmPerformanceBonusData[]>([]);
  const [loading, setLoading] = useState(false);
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");
  const [monthlyPB, setMonthlyPB] = useState<number>(0);
  const [reportType, setReportType] = useState<'coach' | 'bdm'>('coach');
  const [selectedBdmDetails, setSelectedBdmDetails] = useState<any>(null);
  const [showBdmBreakdown, setShowBdmBreakdown] = useState(false);

  const getCurrentMonthDates = () => {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    
    return {
      start: startOfMonth.toISOString().split('T')[0],
      end: endOfMonth.toISOString().split('T')[0]
    };
  };

  const fetchMonthlyPB = async () => {
    try {
      const { data: monthlyPBData, error } = await supabase
        .rpc('get_latest_monthly_pb');

      if (error) {
        console.error('Error fetching monthly PB:', error);
        setMonthlyPB(100000); // Default fallback
        return;
      }

      setMonthlyPB(monthlyPBData || 100000);
    } catch (error) {
      console.error('Error fetching monthly PB:', error);
      setMonthlyPB(100000);
    }
  };

  const fetchBdmPerformanceBonusData = async () => {
    try {
      setLoading(true);

      // Fetch monthly PB first and get the value directly
      const { data: monthlyPBData, error: pbError } = await supabase
        .rpc('get_latest_monthly_pb');

      if (pbError) {
        console.error('Error fetching monthly PB:', pbError);
        setMonthlyPB(100000); // Default fallback
        return;
      }

      const currentMonthlyPB = monthlyPBData || 100000;
      setMonthlyPB(currentMonthlyPB);

      // Fetch all BDMs to understand the hierarchy
      const { data: allBdms, error: bdmError } = await supabase
        .from('tbl_bdm_details')
        .select('*')
        .eq('status', 1)
        .order('created_at', { ascending: false });

      if (bdmError) {
        console.error('Error fetching BDMs:', bdmError);
        return;
      }

      if (!allBdms || allBdms.length === 0) {
        setBdmData([]);
        return;
      }

      // Filter only Star and Super Star BDMs for performance bonus
      const eligibleBdms = allBdms.filter(bdm => 
        bdm.bdm_current_label === 'Star BDM' || bdm.bdm_current_label === 'Super Star BDM'
      );

      if (eligibleBdms.length === 0) {
        setBdmData([]);
        return;
      }

      // Calculate points for each eligible BDM
      const bdmWithPoints = await Promise.all(eligibleBdms.map(async (bdm: any) => {
        let totalPoints = 0;

        console.log(`Calculating points for BDM: ${bdm.bdm_code} (${bdm.bdm_name})`);

        // Level 1: Direct referrals
        const level1Bdms = allBdms.filter(b => b.bdm_reff_id === bdm.login_id?.toString());
        console.log(`Level 1 BDMs for ${bdm.bdm_code}:`, level1Bdms.map(b => `${b.bdm_code} (${b.bdm_current_label})`));
        
        for (const l1Bdm of level1Bdms) {
          let points = 0;
          if (l1Bdm.bdm_current_label === 'Elite BDM') points = 2;
          else if (l1Bdm.bdm_current_label === 'Star BDM') points = 4;
          else if (l1Bdm.bdm_current_label === 'Super Star BDM') points = 6;
          
          totalPoints += points;
          console.log(`  L1: ${l1Bdm.bdm_code} (${l1Bdm.bdm_current_label}) = ${points} points`);
        }

        // Level 2: Referrals of Level 1 BDMs
        for (const l1Bdm of level1Bdms) {
          const level2Bdms = allBdms.filter(b => b.bdm_reff_id === l1Bdm.login_id?.toString());
          console.log(`Level 2 BDMs under ${l1Bdm.bdm_code}:`, level2Bdms.map(b => `${b.bdm_code} (${b.bdm_current_label})`));
          
          for (const l2Bdm of level2Bdms) {
            let points = 0;
            if (l2Bdm.bdm_current_label === 'Elite BDM') points = 1;
            else if (l2Bdm.bdm_current_label === 'Star BDM') points = 2;
            else if (l2Bdm.bdm_current_label === 'Super Star BDM') points = 3;
            
            totalPoints += points;
            console.log(`  L2: ${l2Bdm.bdm_code} (${l2Bdm.bdm_current_label}) = ${points} points`);
          }

          // Level 3: Referrals of Level 2 BDMs
          for (const l2Bdm of level2Bdms) {
            const level3Bdms = allBdms.filter(b => b.bdm_reff_id === l2Bdm.login_id?.toString());
            console.log(`Level 3 BDMs under ${l2Bdm.bdm_code}:`, level3Bdms.map(b => `${b.bdm_code} (${b.bdm_current_label})`));
            
            for (const l3Bdm of level3Bdms) {
              let points = 0;
              if (l3Bdm.bdm_current_label === 'Elite BDM') points = 0.5;
              else if (l3Bdm.bdm_current_label === 'Star BDM') points = 1;
              else if (l3Bdm.bdm_current_label === 'Super Star BDM') points = 1.5;
              
              totalPoints += points;
              console.log(`  L3: ${l3Bdm.bdm_code} (${l3Bdm.bdm_current_label}) = ${points} points`);
            }
          }
        }

        console.log(`Total points for ${bdm.bdm_code}: ${totalPoints}`);

        return {
          ...bdm,
          totalPoints
        };
      }));

      // Calculate total points across all BDMs
      const totalPointsAllBdms = bdmWithPoints.reduce((sum, bdm) => sum + bdm.totalPoints, 0);

      // Calculate 5% of monthly PB and value per point
      const totalPerformanceBonus = currentMonthlyPB * 0.05; // 5% of monthly PB
      const valuePerPoint = totalPointsAllBdms > 0 ? totalPerformanceBonus / totalPointsAllBdms : 0;

      // Calculate performance bonus for each BDM
      const bdmWithPerformanceBonus = bdmWithPoints.map((bdm: any) => {
        return {
          id: bdm.id,
          login_id: bdm.login_id || 0,
          name: bdm.bdm_name || 'Unknown',
          code: bdm.bdm_code || 'N/A',
          bdm_current_label: bdm.bdm_current_label || 'N/A',
          branch: bdm.bdm_branch || 'N/A',
          created_at: new Date(bdm.created_at).toLocaleDateString(),
          totalPoints: bdm.totalPoints,
          performanceBonus: Math.round((bdm.totalPoints * valuePerPoint) * 100) / 100
        };
      });

      setBdmData(bdmWithPerformanceBonus);
    } catch (error) {
      console.error('Error fetching BDM performance bonus data:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchCoachPerformanceBonusData = async () => {
    try {
      setLoading(true);

      // Fetch monthly PB first and get the value directly
      const { data: monthlyPBData, error: pbError } = await supabase
        .rpc('get_latest_monthly_pb');

      if (pbError) {
        console.error('Error fetching monthly PB:', pbError);
        setMonthlyPB(100000); // Default fallback
        return;
      }

      const currentMonthlyPB = monthlyPBData || 100000;
      setMonthlyPB(currentMonthlyPB);

      // If user is coach, fetch only their data, otherwise fetch all eligible coaches
      let query = supabase
        .from('tbl_coach_details')
        .select('*')
        .eq('status', 1)
        .in('coach_current_label', ['Star Coach', 'Super Star Coach']);

      if (userRole === 'coach' && currentLoginId) {
        query = query.eq('login_id', currentLoginId);
      }

      const { data: coaches, error: coachError } = await query.order('created_at', { ascending: false });

      if (coachError) {
        console.error('Error fetching coaches:', coachError);
        return;
      }

      if (!coaches || coaches.length === 0) {
        setCoachData([]);
        return;
      }

      // For coach user, check if they are eligible
      if (userRole === 'coach' && currentLoginId) {
        const coach = coaches[0];
        if (!coach || !['Star Coach', 'Super Star Coach'].includes(coach.coach_current_label)) {
          setCoachData([]);
          return;
        }
      }

      // Calculate total 1% of monthly PB and divide equally among all Star/Super Star coaches
      const totalPerformanceBonus = currentMonthlyPB * 0.01; // 1% of monthly PB
      const performanceBonusPerCoach = coaches.length > 0 ? totalPerformanceBonus / coaches.length : 0;

      // Calculate performance bonus for each coach
      const coachWithPerformanceBonus = await Promise.all(coaches.map(async (coach: any) => {
        // Get previous month label from tracker
        const previousMonth = new Date();
        previousMonth.setMonth(previousMonth.getMonth() - 1);
        const firstDayPrevMonth = new Date(previousMonth.getFullYear(), previousMonth.getMonth(), 1);
        const lastDayPrevMonth = new Date(previousMonth.getFullYear(), previousMonth.getMonth() + 1, 0);

        const { data: labelHistory } = await supabase
          .from('tbl_label_tracker')
          .select('label, created_at')
          .eq('login_id', coach.login_id)
          .eq('role', 'Coach')
          .gte('created_at', firstDayPrevMonth.toISOString())
          .lte('created_at', lastDayPrevMonth.toISOString())
          .order('created_at', { ascending: false })
          .limit(1);

        const previousLabel = labelHistory && labelHistory.length > 0 ? labelHistory[0].label : 'No Previous Label';

        return {
          id: coach.id,
          login_id: coach.login_id || 0,
          name: coach.coach_name || 'Unknown',
          code: coach.coach_code || 'N/A',
          coach_current_label: coach.coach_current_label || 'N/A',
          previous_label: previousLabel,
          branch: coach.coach_branch || 'N/A',
          created_at: new Date(coach.created_at).toLocaleDateString(),
          performanceBonus: Math.round(performanceBonusPerCoach * 100) / 100
        };
      }));

      setCoachData(coachWithPerformanceBonus);
    } catch (error) {
      console.error('Error fetching coach performance bonus data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleBdmClick = async (bdm: any) => {
    try {
      setLoading(true);
      const { data: allBdms } = await supabase.from('tbl_bdm_details').select('*');
      
      if (!allBdms) return;

      const { data: monthlyPBData } = await supabase.from('tbl_monthly_PB').select('PB').order('created_at', { ascending: false }).limit(1);
      const currentMonthlyPB = monthlyPBData?.[0]?.PB || 100000;
      
      // Calculate total points for all eligible BDMs to get point value
      const eligibleBdms = allBdms.filter(b => 
        b.bdm_current_label === 'Star BDM' || b.bdm_current_label === 'Super Star BDM'
      );
      
      let totalPointsAllBdms = 0;
      for (const eligibleBdm of eligibleBdms) {
        // Calculate points for this BDM
        let bdmPoints = 0;
        
        // Level 1
        const level1Bdms = allBdms.filter(b => b.bdm_reff_id === eligibleBdm.login_id?.toString());
        for (const l1Bdm of level1Bdms) {
          if (l1Bdm.bdm_current_label === 'Elite BDM') bdmPoints += 2;
          else if (l1Bdm.bdm_current_label === 'Star BDM') bdmPoints += 4;
          else if (l1Bdm.bdm_current_label === 'Super Star BDM') bdmPoints += 6;
        }
        
        // Level 2
        for (const l1Bdm of level1Bdms) {
          const level2Bdms = allBdms.filter(b => b.bdm_reff_id === l1Bdm.login_id?.toString());
          for (const l2Bdm of level2Bdms) {
            if (l2Bdm.bdm_current_label === 'Elite BDM') bdmPoints += 1;
            else if (l2Bdm.bdm_current_label === 'Star BDM') bdmPoints += 2;
            else if (l2Bdm.bdm_current_label === 'Super Star BDM') bdmPoints += 3;
            
            // Level 3
            const level3Bdms = allBdms.filter(b => b.bdm_reff_id === l2Bdm.login_id?.toString());
            for (const l3Bdm of level3Bdms) {
              if (l3Bdm.bdm_current_label === 'Elite BDM') bdmPoints += 0.5;
              else if (l3Bdm.bdm_current_label === 'Star BDM') bdmPoints += 1;
              else if (l3Bdm.bdm_current_label === 'Super Star BDM') bdmPoints += 1.5;
            }
          }
        }
        
        totalPointsAllBdms += bdmPoints;
      }

      const totalPerformanceBonus = currentMonthlyPB * 0.05;
      const pointValue = totalPointsAllBdms > 0 ? Math.round((totalPerformanceBonus / totalPointsAllBdms) * 100) / 100 : 0;

      // Calculate detailed breakdown for selected BDM
      const breakdown = {
        level1: [] as any[],
        level2: [] as any[],
        level3: [] as any[]
      };

      // Level 1: Direct referrals
      const level1Bdms = allBdms.filter(b => b.bdm_reff_id === bdm.login_id?.toString());
      breakdown.level1 = level1Bdms.map(l1Bdm => {
        let points = 0;
        if (l1Bdm.bdm_current_label === 'Elite BDM') points = 2;
        else if (l1Bdm.bdm_current_label === 'Star BDM') points = 4;
        else if (l1Bdm.bdm_current_label === 'Super Star BDM') points = 6;
        
        return {
          ...l1Bdm,
          level: 1,
          points,
          amount: Math.round((pointValue * points) * 100) / 100
        };
      });

      // Level 2: Referrals of Level 1 BDMs
      for (const l1Bdm of level1Bdms) {
        const level2Bdms = allBdms.filter(b => b.bdm_reff_id === l1Bdm.login_id?.toString());
        breakdown.level2.push(...level2Bdms.map(l2Bdm => {
          let points = 0;
          if (l2Bdm.bdm_current_label === 'Elite BDM') points = 1;
          else if (l2Bdm.bdm_current_label === 'Star BDM') points = 2;
          else if (l2Bdm.bdm_current_label === 'Super Star BDM') points = 3;
          
          return {
            ...l2Bdm,
            level: 2,
            points,
            amount: Math.round((pointValue * points) * 100) / 100,
            parentBdm: l1Bdm.bdm_code
          };
        }));

        // Level 3: Referrals of Level 2 BDMs
        for (const l2Bdm of level2Bdms) {
          const level3Bdms = allBdms.filter(b => b.bdm_reff_id === l2Bdm.login_id?.toString());
          breakdown.level3.push(...level3Bdms.map(l3Bdm => {
            let points = 0;
            if (l3Bdm.bdm_current_label === 'Elite BDM') points = 0.5;
            else if (l3Bdm.bdm_current_label === 'Star BDM') points = 1;
            else if (l3Bdm.bdm_current_label === 'Super Star BDM') points = 1.5;
            
            return {
              ...l3Bdm,
              level: 3,
              points,
              amount: Math.round((pointValue * points) * 100) / 100,
              parentBdm: l2Bdm.bdm_code
            };
          }));
        }
      }

      setSelectedBdmDetails({
        bdm,
        breakdown,
        pointValue,
        totalAmount: bdm.performanceBonus
      });
      setShowBdmBreakdown(true);
    } catch (error) {
      console.error('Error fetching BDM breakdown:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const dates = getCurrentMonthDates();
    setStartDate(dates.start);
    setEndDate(dates.end);
  }, []);

  useEffect(() => {
    if (reportType === 'coach') {
      fetchCoachPerformanceBonusData();
    } else {
      fetchBdmPerformanceBonusData();
    }
  }, [reportType]);

  const handleDateFilter = () => {
    if (reportType === 'coach') {
      fetchCoachPerformanceBonusData();
    } else {
      fetchBdmPerformanceBonusData();
    }
  };

  const exportToExcel = () => {
    if (reportType === 'coach') {
      const worksheet = XLSX.utils.json_to_sheet(coachData.map((coach, index) => ({
        'S.No': index + 1,
        'Coach ID': coach.code,
        'Coach Name': coach.name,
        'Coach Type': coach.coach_current_label,
        'Branch': coach.branch,
        'Added Date': coach.created_at,
        'Performance Bonus (₹)': coach.performanceBonus.toLocaleString('en-IN')
      })));

      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Coach Performance Bonus Report");
      XLSX.writeFile(workbook, `Coach_Performance_Bonus_Report_${new Date().toISOString().split('T')[0]}.xlsx`);
    } else {
      const worksheet = XLSX.utils.json_to_sheet(bdmData.map((bdm, index) => ({
        'S.No': index + 1,
        'BDM ID': bdm.code,
        'BDM Name': bdm.name,
        'BDM Type': bdm.bdm_current_label,
        'Branch': bdm.branch,
        'Added Date': bdm.created_at,
        'Total Points': bdm.totalPoints,
        'Performance Bonus (₹)': bdm.performanceBonus.toLocaleString('en-IN')
      })));

      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "BDM Performance Bonus Report");
      XLSX.writeFile(workbook, `BDM_Performance_Bonus_Report_${new Date().toISOString().split('T')[0]}.xlsx`);
    }
  };

  if (loading) {
    return (
      <Card className="w-full max-w-7xl mx-auto">
        <CardContent className="flex items-center justify-center h-96">
          <div className="text-lg">Loading performance bonus data...</div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="w-full max-w-7xl mx-auto space-y-6">
      <div className="flex items-center gap-4">
        <Button
          variant="outline"
          onClick={onBack}
          className="flex items-center gap-2"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Dashboard
        </Button>
        <div className="flex items-center gap-2">
          <Target className="w-5 h-5 text-primary" />
          <h1 className="text-2xl font-bold">Performance Bonus Report</h1>
        </div>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Target className="w-5 h-5" />
              {reportType === 'coach' 
                ? 'Coach Performance Bonus (Star & Super Star Only)' 
                : 'BDM Performance Bonus (Star & Super Star Only)'
              }
            </CardTitle>
            <CardDescription>
              {reportType === 'coach' 
                ? `Performance bonus for Star Coach and Super Star Coach (1% of Monthly PB equally divided: ₹${monthlyPB.toLocaleString('en-IN')})`
                : `Performance bonus for Star BDM and Super Star BDM (5% of Monthly PB based on points: ₹${monthlyPB.toLocaleString('en-IN')})`
              }
            </CardDescription>
          </div>
          <Button onClick={exportToExcel} className="flex items-center gap-2">
            <Download className="w-4 h-4" />
            Export to Excel
          </Button>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Report Type Filter - Hidden for coach users */}
          {userRole !== 'coach' && (
            <div className="flex gap-4 items-end">
              <div className="flex-1">
                <Label htmlFor="report-type">Report Type</Label>
                <Select value={reportType} onValueChange={(value: 'coach' | 'bdm') => setReportType(value)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select report type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="coach">Coach Performance Bonus</SelectItem>
                    <SelectItem value="bdm">BDM Performance Bonus</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          {/* Date Filter */}
          <div className="flex gap-4 items-end">
            <div className="flex-1">
              <Label htmlFor="start-date">Start Date</Label>
              <Input
                id="start-date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
            <div className="flex-1">
              <Label htmlFor="end-date">End Date</Label>
              <Input
                id="end-date"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
            <Button onClick={handleDateFilter} className="flex items-center gap-2">
              <Calendar className="w-4 h-4" />
              Apply Filter
            </Button>
          </div>

          {/* Performance Bonus Table */}
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>S.No</TableHead>
                  <TableHead>{reportType === 'coach' ? 'Coach ID' : 'BDM ID'}</TableHead>
                  <TableHead>{reportType === 'coach' ? 'Coach Name' : 'BDM Name'}</TableHead>
                  <TableHead>{reportType === 'coach' ? 'Coach Type' : 'BDM Type'}</TableHead>
                  {reportType === 'coach' && <TableHead>Previous Label</TableHead>}
                  <TableHead>Branch</TableHead>
                  <TableHead>Added Date</TableHead>
                  {reportType === 'bdm' && <TableHead className="text-right">Total Points</TableHead>}
                  <TableHead className="text-right">Performance Bonus (₹)</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {reportType === 'coach' ? (
                  coachData.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                        {userRole === 'coach' 
                          ? "You are not currently eligible for performance bonus. Only Star and Super Star coaches are eligible for this feature."
                          : "No Star or Super Star coaches found for the selected date range."
                        }
                      </TableCell>
                    </TableRow>
                  ) : (
                    coachData.map((coach, index) => (
                      <TableRow key={coach.id}>
                        <TableCell>{index + 1}</TableCell>
                        <TableCell className="font-medium">{coach.code}</TableCell>
                        <TableCell>{coach.name}</TableCell>
                        <TableCell>
                          <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                            coach.coach_current_label === 'Super Star Coach' 
                              ? 'bg-yellow-100 text-yellow-800' 
                              : 'bg-blue-100 text-blue-800'
                          }`}>
                            {coach.coach_current_label}
                          </span>
                        </TableCell>
                        <TableCell>{coach.previous_label}</TableCell>
                        <TableCell>{coach.branch}</TableCell>
                        <TableCell>{coach.created_at}</TableCell>
                        <TableCell className="text-right font-medium">
                          ₹{coach.performanceBonus.toLocaleString('en-IN')}
                        </TableCell>
                      </TableRow>
                    ))
                  )
                ) : (
                  bdmData.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                        No Star or Super Star BDMs found for the selected date range.
                      </TableCell>
                    </TableRow>
                  ) : (
                    bdmData.map((bdm, index) => (
                      <TableRow 
                        key={bdm.id}
                        className="cursor-pointer hover:bg-muted/50 transition-colors group"
                        onClick={() => handleBdmClick(bdm)}
                      >
                        <TableCell>{index + 1}</TableCell>
                        <TableCell className="font-medium group-hover:text-primary transition-colors">
                          {bdm.code}
                          <span className="ml-2 text-xs text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity">
                            👆 Click for 3-level breakdown
                          </span>
                        </TableCell>
                        <TableCell className="group-hover:text-primary transition-colors">{bdm.name}</TableCell>
                        <TableCell>
                          <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                            bdm.bdm_current_label === 'Super Star BDM' 
                              ? 'bg-yellow-100 text-yellow-800' 
                              : 'bg-blue-100 text-blue-800'
                          }`}>
                            {bdm.bdm_current_label}
                          </span>
                        </TableCell>
                        <TableCell>{bdm.branch}</TableCell>
                        <TableCell>{bdm.created_at}</TableCell>
                        <TableCell className="text-right font-medium">
                          {bdm.totalPoints.toFixed(1)}
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          ₹{bdm.performanceBonus.toLocaleString('en-IN')}
                        </TableCell>
                      </TableRow>
                    ))
                  )
                )}
              </TableBody>
            </Table>
          </div>

          {(reportType === 'coach' ? coachData.length > 0 : bdmData.length > 0) && (
            <div className="flex justify-between items-center pt-4 border-t">
              <div className="text-sm text-muted-foreground">
                Total {reportType === 'coach' ? 'coaches' : 'BDMs'}: {reportType === 'coach' ? coachData.length : bdmData.length}
              </div>
              <div className="text-lg font-semibold">
                Total Performance Bonus: ₹{reportType === 'coach' 
                  ? coachData.reduce((sum, coach) => sum + coach.performanceBonus, 0).toLocaleString('en-IN')
                  : bdmData.reduce((sum, bdm) => sum + bdm.performanceBonus, 0).toLocaleString('en-IN')
                }
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* BDM Breakdown Dialog */}
      <Dialog open={showBdmBreakdown} onOpenChange={setShowBdmBreakdown}>
        <DialogContent className="max-w-6xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              BDM Performance Breakdown - {selectedBdmDetails?.bdm?.name} ({selectedBdmDetails?.bdm?.code})
            </DialogTitle>
          </DialogHeader>
          
          {selectedBdmDetails && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4 p-4 bg-muted/20 rounded-lg">
                <div>
                  <p className="text-sm text-muted-foreground">Point Value</p>
                  <p className="font-semibold">₹{selectedBdmDetails.pointValue.toFixed(2)}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Total Performance Bonus</p>
                  <p className="font-semibold">₹{Math.round(selectedBdmDetails.totalAmount).toLocaleString()}</p>
                </div>
              </div>

              {/* Level 1 BDMs */}
              {selectedBdmDetails.breakdown.level1.length > 0 && (
                <div>
                  <h3 className="text-lg font-semibold mb-3">Level 1 - Direct Referrals</h3>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>BDM Code</TableHead>
                        <TableHead>Name</TableHead>
                        <TableHead>Label</TableHead>
                        <TableHead className="text-right">Points</TableHead>
                        <TableHead className="text-right">Amount</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {selectedBdmDetails.breakdown.level1.map((bdm: any) => (
                        <TableRow key={bdm.id}>
                          <TableCell className="font-medium">{bdm.bdm_code}</TableCell>
                          <TableCell>{bdm.bdm_name}</TableCell>
                          <TableCell>
                            <Badge variant={
                              bdm.bdm_current_label === 'Super Star BDM' ? 'default' : 
                              bdm.bdm_current_label === 'Star BDM' ? 'secondary' : 'outline'
                            }>
                              {bdm.bdm_current_label}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">{bdm.points}</TableCell>
                          <TableCell className="text-right">₹{Math.round(bdm.amount).toLocaleString()}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}

              {/* Level 2 BDMs */}
              {selectedBdmDetails.breakdown.level2.length > 0 && (
                <div>
                  <h3 className="text-lg font-semibold mb-3">Level 2 - Indirect Referrals</h3>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>BDM Code</TableHead>
                        <TableHead>Name</TableHead>
                        <TableHead>Label</TableHead>
                        <TableHead>Parent BDM</TableHead>
                        <TableHead className="text-right">Points</TableHead>
                        <TableHead className="text-right">Amount</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {selectedBdmDetails.breakdown.level2.map((bdm: any) => (
                        <TableRow key={bdm.id}>
                          <TableCell className="font-medium">{bdm.bdm_code}</TableCell>
                          <TableCell>{bdm.bdm_name}</TableCell>
                          <TableCell>
                            <Badge variant={
                              bdm.bdm_current_label === 'Super Star BDM' ? 'default' : 
                              bdm.bdm_current_label === 'Star BDM' ? 'secondary' : 'outline'
                            }>
                              {bdm.bdm_current_label}
                            </Badge>
                          </TableCell>
                          <TableCell>{bdm.parentBdm}</TableCell>
                          <TableCell className="text-right">{bdm.points}</TableCell>
                          <TableCell className="text-right">₹{Math.round(bdm.amount).toLocaleString()}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}

              {/* Level 3 BDMs */}
              {selectedBdmDetails.breakdown.level3.length > 0 && (
                <div>
                  <h3 className="text-lg font-semibold mb-3">Level 3 - Third Level Referrals</h3>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>BDM Code</TableHead>
                        <TableHead>Name</TableHead>
                        <TableHead>Label</TableHead>
                        <TableHead>Parent BDM</TableHead>
                        <TableHead className="text-right">Points</TableHead>
                        <TableHead className="text-right">Amount</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {selectedBdmDetails.breakdown.level3.map((bdm: any) => (
                        <TableRow key={bdm.id}>
                          <TableCell className="font-medium">{bdm.bdm_code}</TableCell>
                          <TableCell>{bdm.bdm_name}</TableCell>
                          <TableCell>
                            <Badge variant={
                              bdm.bdm_current_label === 'Super Star BDM' ? 'default' : 
                              bdm.bdm_current_label === 'Star BDM' ? 'secondary' : 'outline'
                            }>
                              {bdm.bdm_current_label}
                            </Badge>
                          </TableCell>
                          <TableCell>{bdm.parentBdm}</TableCell>
                          <TableCell className="text-right">{bdm.points}</TableCell>
                          <TableCell className="text-right">₹{Math.round(bdm.amount).toLocaleString()}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}

              {selectedBdmDetails.breakdown.level1.length === 0 && 
               selectedBdmDetails.breakdown.level2.length === 0 && 
               selectedBdmDetails.breakdown.level3.length === 0 && (
                <div className="text-center py-8 text-muted-foreground">
                  No referred BDMs found for this BDM.
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}