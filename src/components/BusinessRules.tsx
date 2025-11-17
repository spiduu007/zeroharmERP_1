import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Plus, Edit, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

interface BusinessRule {
  id: string;
  roleType: "BDM" | "Coach";
  label: string;
  duration: "Monthly" | "Yearly" | "Weekly";
  startAmount: number;
  endAmount: number | null;
  commissionPercent: number;
  leadershipBonusPercent: number;
  performanceBonusEnabled: boolean;
  isActive: boolean;
  isAbove: boolean;
}

interface BusinessRulesProps {
  roleFilter?: "BDM" | "Coach" | null;
}

export const BusinessRules = ({ roleFilter = null }: BusinessRulesProps) => {
  const [rules, setRules] = useState<BusinessRule[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAddRuleDialogOpen, setIsAddRuleDialogOpen] = useState(false);
  const [isEditRuleDialogOpen, setIsEditRuleDialogOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<BusinessRule | null>(null);
  const [deleteRuleId, setDeleteRuleId] = useState<string | null>(null);
  const [newRule, setNewRule] = useState<Partial<BusinessRule>>({
    roleType: "BDM",
    duration: "Monthly",
    performanceBonusEnabled: false,
    isActive: true,
    isAbove: false
  });

  const { toast } = useToast();

  useEffect(() => {
    fetchBusinessRules();
  }, []);

  const fetchBusinessRules = async () => {
    try {
      console.log('Fetching business rules...');
      let query = supabase
        .from('tbl_business_rule')
        .select('*')
        .eq('status', 1);
      
      if (roleFilter) {
        query = query.eq('role', roleFilter);
      }
      
      const { data: businessRules, error } = await query.order('created_at', { ascending: false });

      if (error) {
        console.error('Error fetching business rules:', error);
        return;
      }

      if (!businessRules) {
        console.log('No business rules found');
        return;
      }

      console.log('Fetched business rules:', businessRules);

      const rulesList = businessRules.map((rule: any) => ({
        id: rule.id.toString(),
        roleType: rule.role as "BDM" | "Coach",
        label: rule.label || '',
        duration: rule.duration as "Monthly" | "Yearly" | "Weekly",
        startAmount: parseInt(rule.start_amount) || 0,
        endAmount: rule.end_amount === "above" ? null : parseInt(rule.end_amount) || 0,
        commissionPercent: parseInt(rule.commission) || 0,
        leadershipBonusPercent: parseInt(rule.leadership_bonus) || 0,
        performanceBonusEnabled: rule.performance_bonus === 1,
        isActive: rule.status === 1,
        isAbove: rule.end_amount === "above"
      }));

      setRules(rulesList);
    } catch (error) {
      console.error('Error in fetchBusinessRules:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAddRule = async () => {
    if (!newRule.label || newRule.startAmount === undefined || newRule.startAmount === null || !newRule.commissionPercent) {
      toast({
        title: "Error",
        description: "Please fill in all required fields",
        variant: "destructive"
      });
      return;
    }

    // Validate end amount if not "above"
    if (!newRule.isAbove && (newRule.endAmount === undefined || newRule.endAmount === null)) {
      toast({
        title: "Error",
        description: "Please specify end amount or check 'Above' option",
        variant: "destructive"
      });
      return;
    }

    try {
      const ruleData = {
        role: newRule.roleType,
        label: newRule.label,
        duration: newRule.duration,
        start_amount: newRule.startAmount.toString(),
        end_amount: newRule.isAbove ? "above" : newRule.endAmount?.toString(),
        commission: newRule.commissionPercent.toString(),
        leadership_bonus: (newRule.leadershipBonusPercent || 0).toString(),
        performance_bonus: newRule.roleType === "Coach" ? 0 : (newRule.performanceBonusEnabled ? 1 : 0),
        status: 1
      };

      console.log('Saving business rule:', ruleData);

      const { data, error } = await supabase
        .from('tbl_business_rule')
        .insert(ruleData)
        .select()
        .single();

      if (error) {
        console.error('Error saving business rule:', error);
        throw new Error(`Failed to save business rule: ${error.message}`);
      }

      console.log('Business rule saved successfully:', data);

      // Refresh the rules list
      await fetchBusinessRules();

      setIsAddRuleDialogOpen(false);
      setNewRule({
        roleType: "BDM",
        duration: "Monthly",
        performanceBonusEnabled: false,
        isActive: true,
        isAbove: false
      });

      toast({
        title: "Rule Added Successfully",
        description: `Business rule for ${newRule.label} has been created`,
      });
    } catch (error) {
      console.error('Error adding business rule:', error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to add business rule. Please try again.",
        variant: "destructive"
      });
    }
  };

  const toggleRuleStatus = async (ruleId: string) => {
    try {
      const rule = rules.find(r => r.id === ruleId);
      if (!rule) return;

      const newStatus = rule.isActive ? 0 : 1;

      const { error } = await supabase
        .from('tbl_business_rule')
        .update({ status: newStatus })
        .eq('id', parseInt(ruleId));

      if (error) {
        console.error('Error updating rule status:', error);
        toast({
          title: "Error",
          description: "Failed to update rule status",
          variant: "destructive"
        });
        return;
      }

      // Update local state
      setRules(rules.map(rule => 
        rule.id === ruleId ? { ...rule, isActive: !rule.isActive } : rule
      ));

      toast({
        title: "Rule Updated",
        description: `Rule has been ${newStatus === 1 ? 'activated' : 'deactivated'}`,
      });
    } catch (error) {
      console.error('Error toggling rule status:', error);
    }
  };

  const handleEditRule = (rule: BusinessRule) => {
    setEditingRule(rule);
    setIsEditRuleDialogOpen(true);
  };

  const handleUpdateRule = async () => {
    if (!editingRule) return;

    if (!editingRule.label || editingRule.startAmount === undefined || editingRule.startAmount === null || !editingRule.commissionPercent) {
      toast({
        title: "Error",
        description: "Please fill in all required fields",
        variant: "destructive"
      });
      return;
    }

    // Validate end amount if not "above"
    if (!editingRule.isAbove && (editingRule.endAmount === undefined || editingRule.endAmount === null)) {
      toast({
        title: "Error",
        description: "Please specify end amount or check 'Above' option",
        variant: "destructive"
      });
      return;
    }

    try {
      const ruleData = {
        role: editingRule.roleType,
        label: editingRule.label,
        duration: editingRule.duration,
        start_amount: editingRule.startAmount.toString(),
        end_amount: editingRule.isAbove ? "above" : editingRule.endAmount?.toString(),
        commission: editingRule.commissionPercent.toString(),
        leadership_bonus: (editingRule.leadershipBonusPercent || 0).toString(),
        performance_bonus: editingRule.roleType === "Coach" ? 0 : (editingRule.performanceBonusEnabled ? 1 : 0),
      };

      console.log('Updating business rule:', ruleData);

      const { error } = await supabase
        .from('tbl_business_rule')
        .update(ruleData)
        .eq('id', parseInt(editingRule.id));

      if (error) {
        console.error('Error updating business rule:', error);
        throw new Error(`Failed to update business rule: ${error.message}`);
      }

      console.log('Business rule updated successfully');

      // Refresh the rules list
      await fetchBusinessRules();

      setIsEditRuleDialogOpen(false);
      setEditingRule(null);

      toast({
        title: "Rule Updated Successfully",
        description: `Business rule for ${editingRule.label} has been updated`,
      });
    } catch (error) {
      console.error('Error updating business rule:', error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to update business rule. Please try again.",
        variant: "destructive"
      });
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteRuleId) return;
    
    try {
      const { error } = await supabase
        .from('tbl_business_rule')
        .update({ status: 0 })
        .eq('id', parseInt(deleteRuleId));

      if (error) {
        console.error('Error deleting rule:', error);
        toast({
          title: "Error",
          description: "Failed to delete rule",
          variant: "destructive"
        });
        return;
      }

      setRules(rules.filter(rule => rule.id !== deleteRuleId));
      setDeleteRuleId(null);
      toast({
        title: "Rule Deleted",
        description: "Business rule has been removed",
      });
    } catch (error) {
      console.error('Error deleting rule:', error);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <h2 className="text-2xl font-bold">Business Rules Management</h2>
        </div>
        <Card>
          <CardHeader>
            <CardTitle>Loading...</CardTitle>
            <CardDescription>Fetching business rules...</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="animate-pulse space-y-4">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="h-16 bg-gray-200 rounded"></div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold">Business Rules Management</h2>
        <Dialog open={isAddRuleDialogOpen} onOpenChange={setIsAddRuleDialogOpen}>
          <DialogTrigger asChild>
            <Button className="bg-blue-600 hover:bg-blue-700">
              <Plus className="w-4 h-4 mr-2" />
              Add New Rule
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[500px]">
            <DialogHeader>
              <DialogTitle>Add New Business Rule</DialogTitle>
              <DialogDescription>
                Configure commission and bonus structures for BDMs and Coaches
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="role-type">Role Type *</Label>
                  <Select value={newRule.roleType} onValueChange={(value) => setNewRule({...newRule, roleType: value as "BDM" | "Coach"})}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="BDM">BDM</SelectItem>
                      <SelectItem value="Coach">Coach</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="duration">Duration *</Label>
                  <Select value={newRule.duration} onValueChange={(value) => setNewRule({...newRule, duration: value as "Monthly" | "Yearly" | "Weekly"})}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Monthly">Monthly</SelectItem>
                      <SelectItem value="Yearly">Yearly</SelectItem>
                      <SelectItem value="Weekly">Weekly</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="rule-label">Label *</Label>
                <Input
                  id="rule-label"
                  value={newRule.label || ""}
                  onChange={(e) => setNewRule({...newRule, label: e.target.value})}
                  placeholder="e.g., Elite BDM, Star Coach"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="start-amount">Start Amount (₹) *</Label>
                  <Input
                    id="start-amount"
                    type="number"
                    value={newRule.startAmount !== undefined ? newRule.startAmount : ""}
                    onChange={(e) => setNewRule({...newRule, startAmount: Number(e.target.value)})}
                    placeholder="0"
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="end-amount">End Amount (₹) {!newRule.isAbove && "*"}</Label>
                  <Input
                    id="end-amount"
                    type="number"
                    value={newRule.isAbove ? "" : (newRule.endAmount !== undefined ? newRule.endAmount : "")}
                    onChange={(e) => setNewRule({...newRule, endAmount: Number(e.target.value)})}
                    placeholder="399999"
                    disabled={newRule.isAbove}
                  />
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="above-checkbox"
                      checked={newRule.isAbove}
                      onCheckedChange={(checked) => setNewRule({...newRule, isAbove: checked === true})}
                    />
                    <Label htmlFor="above-checkbox" className="text-sm">Above (no upper limit)</Label>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="commission">Commission (%) *</Label>
                  <Input
                    id="commission"
                    type="number"
                    value={newRule.commissionPercent || ""}
                    onChange={(e) => setNewRule({...newRule, commissionPercent: Number(e.target.value)})}
                    placeholder="8"
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="leadership-bonus">Leadership Bonus (%)</Label>
                  <Input
                    id="leadership-bonus"
                    type="number"
                    value={newRule.leadershipBonusPercent || ""}
                    onChange={(e) => setNewRule({...newRule, leadershipBonusPercent: Number(e.target.value)})}
                    placeholder="6"
                  />
                </div>
              </div>
              {newRule.roleType === "BDM" && (
                <div className="flex items-center space-x-2">
                  <Switch
                    checked={newRule.performanceBonusEnabled}
                    onCheckedChange={(checked) => setNewRule({...newRule, performanceBonusEnabled: checked})}
                  />
                  <Label>Enable Performance Bonus</Label>
                </div>
              )}
            </div>
            <DialogFooter>
              <Button type="submit" onClick={handleAddRule}>Add Rule</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* Edit Rule Dialog */}
      <Dialog open={isEditRuleDialogOpen} onOpenChange={setIsEditRuleDialogOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Edit Business Rule</DialogTitle>
            <DialogDescription>
              Update commission and bonus structures for BDMs and Coaches
            </DialogDescription>
          </DialogHeader>
          {editingRule && (
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="edit-role-type">Role Type *</Label>
                  <Select value={editingRule.roleType} onValueChange={(value) => setEditingRule({...editingRule, roleType: value as "BDM" | "Coach"})}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="BDM">BDM</SelectItem>
                      <SelectItem value="Coach">Coach</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="edit-duration">Duration *</Label>
                  <Select value={editingRule.duration} onValueChange={(value) => setEditingRule({...editingRule, duration: value as "Monthly" | "Yearly" | "Weekly"})}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Monthly">Monthly</SelectItem>
                      <SelectItem value="Yearly">Yearly</SelectItem>
                      <SelectItem value="Weekly">Weekly</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="edit-rule-label">Label *</Label>
                <Input
                  id="edit-rule-label"
                  value={editingRule.label || ""}
                  onChange={(e) => setEditingRule({...editingRule, label: e.target.value})}
                  placeholder="e.g., Elite BDM, Star Coach"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="edit-start-amount">Start Amount (₹) *</Label>
                  <Input
                    id="edit-start-amount"
                    type="number"
                    value={editingRule.startAmount !== undefined ? editingRule.startAmount : ""}
                    onChange={(e) => setEditingRule({...editingRule, startAmount: Number(e.target.value)})}
                    placeholder="0"
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="edit-end-amount">End Amount (₹) {!editingRule.isAbove && "*"}</Label>
                  <Input
                    id="edit-end-amount"
                    type="number"
                    value={editingRule.isAbove ? "" : (editingRule.endAmount !== undefined ? editingRule.endAmount : "")}
                    onChange={(e) => setEditingRule({...editingRule, endAmount: Number(e.target.value)})}
                    placeholder="399999"
                    disabled={editingRule.isAbove}
                  />
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="edit-above-checkbox"
                      checked={editingRule.isAbove}
                      onCheckedChange={(checked) => setEditingRule({...editingRule, isAbove: checked === true})}
                    />
                    <Label htmlFor="edit-above-checkbox" className="text-sm">Above (no upper limit)</Label>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="edit-commission">Commission (%) *</Label>
                  <Input
                    id="edit-commission"
                    type="number"
                    value={editingRule.commissionPercent || ""}
                    onChange={(e) => setEditingRule({...editingRule, commissionPercent: Number(e.target.value)})}
                    placeholder="8"
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="edit-leadership-bonus">Leadership Bonus (%)</Label>
                  <Input
                    id="edit-leadership-bonus"
                    type="number"
                    value={editingRule.leadershipBonusPercent || ""}
                    onChange={(e) => setEditingRule({...editingRule, leadershipBonusPercent: Number(e.target.value)})}
                    placeholder="6"
                  />
                </div>
              </div>
              <div className="flex items-center space-x-2">
                <Switch
                  checked={editingRule.performanceBonusEnabled}
                  onCheckedChange={(checked) => setEditingRule({...editingRule, performanceBonusEnabled: checked})}
                  disabled={editingRule.roleType === "Coach"}
                />
                <Label>Enable Performance Bonus</Label>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button type="submit" onClick={handleUpdateRule}>Update Rule</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Card>
        <CardHeader>
          <CardTitle>Active Business Rules</CardTitle>
          <CardDescription>Configure and manage commission structures</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {rules.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <p>No business rules found. Add a new rule to get started.</p>
              </div>
            ) : (
              rules.map((rule) => (
                <div key={rule.id} className="flex items-center justify-between p-4 border rounded-lg">
                  <div className="flex items-center space-x-4">
                    <Badge variant={rule.roleType === "BDM" ? "default" : "secondary"}>
                      {rule.roleType}
                    </Badge>
                    <div>
                      <h3 className="font-semibold">{rule.label}</h3>
                      <p className="text-sm text-gray-600">
                        ₹{rule.startAmount.toLocaleString()} - {rule.isAbove ? "Above" : `₹${rule.endAmount?.toLocaleString()}`} ({rule.duration})
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center space-x-6">
                    <div className="text-center">
                      <p className="text-sm font-medium">{rule.commissionPercent}%</p>
                      <p className="text-xs text-gray-600">Commission</p>
                    </div>
                    <div className="text-center">
                      <p className="text-sm font-medium">{rule.leadershipBonusPercent}%</p>
                      <p className="text-xs text-gray-600">Leadership</p>
                    </div>
                    <div className="text-center">
                      <Badge variant={rule.performanceBonusEnabled ? "default" : "secondary"}>
                        {rule.performanceBonusEnabled ? "PB Enabled" : "PB Disabled"}
                      </Badge>
                    </div>
                    <div className="flex items-center space-x-2">
                      <div className="text-sm text-gray-600">
                        {rule.isActive ? 'Active' : 'Inactive'}
                      </div>
                      <Button variant="outline" size="sm" onClick={() => handleEditRule(rule)}>
                        <Edit className="w-3 h-3" />
                      </Button>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="outline" size="sm">
                            <Trash2 className="w-3 h-3" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Delete Business Rule</AlertDialogTitle>
                            <AlertDialogDescription>
                              Are you sure you want to delete this business rule for "{rule.label}"? This action cannot be undone.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction onClick={() => {
                              setDeleteRuleId(rule.id);
                              handleDeleteConfirm();
                            }}>
                              Delete
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
