import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import { TrendingUp, History, Plus } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

interface MonthlyPBManagementProps {
  userRole?: string;
  currentLoginId?: number;
}

interface MonthlyPBRecord {
  id: number;
  PB: number;
  created_at: string;
  updated_by?: number;
}

export const MonthlyPBManagement = ({ userRole, currentLoginId }: MonthlyPBManagementProps) => {
  const [currentPB, setCurrentPB] = useState<number>(0);
  const [newPB, setNewPB] = useState<string>("");
  const [history, setHistory] = useState<MonthlyPBRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  useEffect(() => {
    fetchCurrentPB();
    fetchHistory();
  }, []);

  const fetchCurrentPB = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .rpc('get_latest_monthly_pb');

      if (error) {
        console.error('Error fetching current PB:', error);
        toast.error('Failed to fetch current monthly PB');
        return;
      }

      setCurrentPB(data || 0);
    } catch (error) {
      console.error('Error:', error);
      toast.error('Failed to fetch current monthly PB');
    } finally {
      setLoading(false);
    }
  };

  const fetchHistory = async () => {
    try {
      const { data, error } = await supabase
        .from('tbl_monthly_PB')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(10);

      if (error) {
        console.error('Error fetching history:', error);
        return;
      }

      setHistory(data || []);
    } catch (error) {
      console.error('Error:', error);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    const pbValue = parseFloat(newPB);
    if (isNaN(pbValue) || pbValue <= 0) {
      toast.error('Please enter a valid positive number');
      return;
    }

    try {
      setSubmitting(true);

      const { error } = await supabase
        .from('tbl_monthly_PB')
        .insert({
          PB: pbValue,
          updated_by: currentLoginId
        });

      if (error) throw error;

      toast.success('Monthly PB updated successfully');
      setNewPB("");
      await fetchCurrentPB();
      await fetchHistory();
    } catch (error: any) {
      console.error('Error updating PB:', error);
      toast.error(error.message || 'Failed to update monthly PB');
    } finally {
      setSubmitting(false);
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0
    }).format(amount);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Monthly PB Management</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-40 w-full" />
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Current PB Display */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5" />
            Current Monthly Performance Bonus
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-4xl font-bold text-primary">
            {formatCurrency(currentPB)}
          </div>
          <p className="text-sm text-muted-foreground mt-2">
            This amount is used to calculate performance bonuses for BDMs (5%) and Coaches (1%)
          </p>
        </CardContent>
      </Card>

      {/* Update PB Form */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Plus className="h-5 w-5" />
            Set New Monthly PB
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="newPB">New Monthly PB Amount *</Label>
              <Input
                id="newPB"
                type="number"
                placeholder="Enter amount (e.g., 1000000)"
                value={newPB}
                onChange={(e) => setNewPB(e.target.value)}
                required
                min="1"
                step="0.01"
                disabled={submitting}
              />
              <p className="text-sm text-muted-foreground">
                Enter the total monthly performance bonus pool amount
              </p>
            </div>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Updating...' : 'Update Monthly PB'}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* History Section */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <History className="h-5 w-5" />
              PB Update History
            </CardTitle>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowHistory(!showHistory)}
            >
              {showHistory ? 'Hide History' : 'Show History'}
            </Button>
          </div>
        </CardHeader>
        {showHistory && (
          <CardContent>
            {history.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">
                No history available
              </p>
            ) : (
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Amount</TableHead>
                      <TableHead>Date & Time</TableHead>
                      <TableHead>Updated By</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {history.map((record) => (
                      <TableRow key={record.id}>
                        <TableCell className="font-medium">
                          {formatCurrency(record.PB)}
                        </TableCell>
                        <TableCell>{formatDate(record.created_at)}</TableCell>
                        <TableCell>
                          {record.updated_by ? `ID: ${record.updated_by}` : 'System'}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        )}
      </Card>
    </div>
  );
};
