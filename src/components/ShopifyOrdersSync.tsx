import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Loader2, RefreshCw, ShoppingCart, DollarSign, Percent, Filter, Check, ChevronsUpDown, Calendar as CalendarIcon, CheckCircle2, XCircle, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { format, startOfMonth, endOfMonth, isWithinInterval, parseISO } from "date-fns";
import { StatsCard } from "./StatsCard";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { cn } from "@/lib/utils";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface ShopifyOrder {
  id: number;
  name: string;
  created_at: string;
  total_price: number;
  currency: string;
  customer: any;
  line_items: any[];
  discount_codes: any[];
  discount_applications: any[];
  total_discounts: number;
  phone_number: string;
  synced_at: string;
  updated_at: string;
}

interface SalesInsertAttempt {
  orderId: string;
  orderName: string;
  customerId: number;
  customerName: string;
  amount: number;
  discountCode: string;
  status: 'success' | 'error';
  error?: any;
  timestamp: Date;
  saleData?: any;
}

const ShopifyOrdersSync = () => {
  const [isSyncing, setIsSyncing] = useState(false);
  const [isSyncingCustomers, setIsSyncingCustomers] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedDiscountCode, setSelectedDiscountCode] = useState<string>("all");
  const [openDiscountFilter, setOpenDiscountFilter] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState<string>("all");
  const [salesInsertHistory, setSalesInsertHistory] = useState<SalesInsertAttempt[]>([]);
  const itemsPerPage = 50;
  const queryClient = useQueryClient();

  // Fetch orders from Supabase
  const { data: orders, isLoading } = useQuery({
    queryKey: ["shopify-orders"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("shopify_orders" as any)
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as unknown as ShopifyOrder[];
    },
  });

  // Fetch BDMs
  const { data: bdms } = useQuery({
    queryKey: ["bdms"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tbl_bdm_details")
        .select("bdm_code, bdm_name, status");
      
      if (error) throw error;
      return data;
    },
  });

  // Fetch Coaches
  const { data: coaches } = useQuery({
    queryKey: ["coaches"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tbl_coach_details")
        .select("coach_code, coach_name, status");
      
      if (error) throw error;
      return data;
    },
  });

  // Sync orders mutation
  const syncMutation = useMutation({
    mutationFn: async () => {
      setIsSyncing(true);

      const tryInvoke = async (name: string) => {
        try {
          return await supabase.functions.invoke(name, { body: {} });
        } catch (e: any) {
          // Network/CORS errors throw; normalize to error object
          return { data: null, error: e } as const;
        }
      };

      // Call stable function only to avoid CORS noise from v2 during preview
      const resp = await tryInvoke("sync-shopify-orders");

      if ((resp as any)?.error) throw (resp as any).error;
      return (resp as any).data;
    },
    onSuccess: (data: any) => {
      console.log('Full sync-shopify-orders response:', JSON.stringify(data, null, 2));
      
      if (typeof data.skipped === 'number' && data.skipped > 0) {
        console.warn(`${data.skipped} orders were skipped (no valid discount code or already exists)`);
      }
      
      const errors = Array.isArray(data?.salesErrors) && data.salesErrors.length > 0 ? data.salesErrors : [];
      const inserted = Number(data?.salesInserted || 0);
      const skippedExisting = Number(data?.salesSkippedExisting || 0);

      if (errors.length > 0) {
        console.error('❌ Sales insertion errors detected:', errors);
        toast.warning(`${data.message || 'Orders synced'} • ${errors.length} sales errors. Check console for details.`);
      } else {
        console.log(`✅ Sync completed: ${data.successful} successful, ${data.errors} errors, ${data.skipped} skipped • Sales inserted: ${inserted}, existing skipped: ${skippedExisting}`);
        const baseMsg = data.message || "Orders synced successfully!";
        const suffix = `Sales inserted: ${inserted} • Existing skipped: ${skippedExisting}`;
        if (inserted === 0) {
          toast.warning(`${baseMsg} • ${suffix}`);
        } else {
          toast.success(`${baseMsg} • ${suffix}`);
        }
      }
      
      queryClient.invalidateQueries({ queryKey: ["shopify-orders"] });
      setIsSyncing(false);
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to sync orders");
      setIsSyncing(false);
    },
  });

  const handleSync = () => {
    syncMutation.mutate();
  };

  const syncCustomersToDatabase = async () => {
    if (!orders || orders.length === 0) {
      toast.error("No orders to sync customers from");
      return;
    }

    setIsSyncingCustomers(true);
    let syncedCount = 0;
    let skippedCount = 0;
    let salesInserted = 0;
    let salesSkipped = 0;
    const salesErrors: any[] = [];
    const newSalesHistory: SalesInsertAttempt[] = [];

    try {
      for (const order of orders) {
        if (!order.customer) continue;

        const { customer } = order;
        const phone = customer.phone || order.phone_number;
        const email = customer.email;
        
        if (!phone && !email) {
          skippedCount++;
          continue;
        }

        // Check if customer already exists by phone or email
        let existingCustomer: { id: number } | null = null;
        
        if (phone) {
          const { data: phoneMatch } = await supabase
            .from('tbl_customer')
            .select('id')
            .eq('customer_mobile_number', phone)
            .maybeSingle();
          existingCustomer = phoneMatch as any;
        }
        
        // Also check by email if phone check didn't find a match
        if (!existingCustomer && email) {
          const emailMatchRes = await (supabase as any)
            .from('tbl_customer')
            .select('id')
            .eq('email', email)
            .maybeSingle();
          const emailMatch = emailMatchRes.data;
          if (emailMatch) existingCustomer = emailMatch;
        }

        // Validate discount code owner (BDM/Coach) strictly before inserting
        let assignedBdmId: number | null = null;
        let assignedCoachId: number | null = null;
        let bdmCode: string | null = null;
        let coachCode: string | null = null;
        let reffBdmId: number | null = null;
        let reffCoachId: number | null = null;
        let validDiscountCode: string | null = null;

        // Extract discount code from all possible locations
        const rawCode =
          (Array.isArray(order.discount_codes)
            ? order.discount_codes.find((d: any) => typeof d?.code === 'string' && d.code.trim())?.code
            : undefined) ||
          (Array.isArray(order.discount_applications)
            ? order.discount_applications.find((a: any) => typeof a?.code === 'string' && a.code.trim())?.code
            : undefined) ||
          '';
        const discountCode = typeof rawCode === 'string' ? rawCode.trim() : '';
        const normalizedCode = discountCode ? discountCode.toUpperCase() : '';

        // If no discount code, skip this order entirely
        if (!discountCode || !normalizedCode) {
          skippedCount++;
          continue;
        }

        // Check against system codes (BDM/Coach)
        const { data: bdmMatch } = await supabase
          .from('tbl_bdm_details')
          .select('id, login_id, bdm_code')
          .ilike('bdm_code', normalizedCode)
          .eq('status', 1)
          .maybeSingle();

        const { data: coachMatch } = await supabase
          .from('tbl_coach_details')
          .select('id, login_id, coach_code, reff_bdm_id')
          .ilike('coach_code', normalizedCode)
          .eq('status', 1)
          .maybeSingle();

        // If code not found in system, skip
        if (!bdmMatch && !coachMatch) {
          skippedCount++;
          continue;
        }

        // Assign relationships based on the matched owner
        if (coachMatch) {
          assignedCoachId = coachMatch.login_id;
          reffCoachId = coachMatch.id;
          coachCode = coachMatch.coach_code;
          // Look up connected BDM
          if (coachMatch.reff_bdm_id) {
            const { data: connectedBdm } = await supabase
              .from('tbl_bdm_details')
              .select('id, login_id, bdm_code')
              .eq('id', coachMatch.reff_bdm_id)
              .eq('status', 1)
              .maybeSingle();
            if (connectedBdm) {
              assignedBdmId = connectedBdm.login_id;
              reffBdmId = connectedBdm.id;
              bdmCode = connectedBdm.bdm_code;
            }
          }
          validDiscountCode = discountCode;
        } else if (bdmMatch) {
          assignedBdmId = bdmMatch.login_id;
          reffBdmId = bdmMatch.id;
          bdmCode = bdmMatch.bdm_code;
          assignedCoachId = 0;
          reffCoachId = 0;
          coachCode = null;
          validDiscountCode = discountCode;
        }

        const customerName = `${customer.first_name || ''} ${customer.last_name || ''}`.trim() || 'Unknown';
        let customerId: number;

        // If customer exists, use existing ID; otherwise create new customer
        if (existingCustomer) {
          customerId = existingCustomer.id;
          skippedCount++;
        } else {
          // Generate customer code
          const { data: lastCustomer } = await supabase
            .from('tbl_customer')
            .select('customer_code')
            .order('id', { ascending: false })
            .limit(1)
            .maybeSingle();

          let customerCode = 'CUS001';
          if (lastCustomer?.customer_code) {
            const lastNumber = parseInt(lastCustomer.customer_code.replace('CUS', ''));
            customerCode = `CUS${String(lastNumber + 1).padStart(3, '0')}`;
          }

          // Prepare customer data
          const customerData: any = {
            customer_name: customerName,
            customer_mobile_number: phone || null,
            email: email || null,
            code_dir_con_to: validDiscountCode,
            customer_code: customerCode,
            customer_age: null,
            customer_address: `${customer.default_address?.address1 || ''} ${customer.default_address?.city || ''} ${customer.default_address?.province || ''}`.trim() || null,
            customer_targetted_wellness_support: null,
            status: 1,
            bdm_id: assignedBdmId || 0,
            reff_bdm_id: reffBdmId || 0,
            coach_id: assignedCoachId || 0,
            reff_coach_id: reffCoachId || 0,
            bdm_code: bdmCode,
            coach_code: coachCode
          };

          // Insert customer and get id
          const { data: insertedCustomer, error: insertError } = await supabase
            .from('tbl_customer')
            .insert([customerData])
            .select('id')
            .single();

          if (insertError) {
            console.error('Error inserting customer:', insertError);
            skippedCount++;
            continue;
          }

          customerId = insertedCustomer.id;
          syncedCount++;
        }

        // Save sales into tbl_sales with customer id (for both new and existing customers)
        try {
          const orderIdStr = String(order.id ?? order.name ?? '');
          // Skip if sale already exists for this order
          const { data: existingSale } = await supabase
            .from('tbl_sales')
            .select('id')
            .eq('order_id', orderIdStr)
            .maybeSingle();

          if (existingSale) {
            salesSkipped++;
            continue;
          }

          const orderDateISO = order.created_at;
          const monthStr = format(parseISO(orderDateISO), 'yyyy-MM');

          const saleData: any = {
            amount: Number(order.total_price) || 0,
            BDM: bdmCode || null,
            Coach: coachCode || null,
            customer_id: customerId,
            Date: orderDateISO,
            Discount_code: validDiscountCode,
            Month: monthStr,
            Name_of_the_BDM: null,
            Name_of_the_Coach: null,
            order_id: orderIdStr,
            status: 1,
          };

          const { error: saleInsertError } = await supabase
            .from('tbl_sales')
            .insert([saleData]);

          const attempt: SalesInsertAttempt = {
            orderId: orderIdStr,
            orderName: order.name,
            customerId: customerId,
            customerName: customerName,
            amount: Number(order.total_price) || 0,
            discountCode: validDiscountCode || '',
            status: saleInsertError ? 'error' : 'success',
            error: saleInsertError,
            timestamp: new Date(),
            saleData: saleInsertError ? saleData : undefined,
          };

          newSalesHistory.push(attempt);

          if (saleInsertError) {
            console.error('Error inserting sale:', { orderId: orderIdStr, error: saleInsertError });
            salesErrors.push({ orderId: orderIdStr, error: saleInsertError });
          } else {
            salesInserted++;
          }
        } catch (saleErr: any) {
          console.error('Unexpected error creating sale record:', saleErr);
          salesErrors.push({ orderId: String(order.id ?? ''), error: saleErr });
        }
      }

      setSalesInsertHistory(prev => [...newSalesHistory, ...prev].slice(0, 50)); // Keep last 50 attempts

      if (salesErrors.length > 0) {
        toast.warning(`Synced ${syncedCount} customers, skipped ${skippedCount}. Sales: ${salesInserted} inserted, ${salesSkipped} skipped. ${salesErrors.length} errors. Check console.`);
      } else {
        toast.success(`Synced ${syncedCount} customers, skipped ${skippedCount}. Sales: ${salesInserted} inserted, ${salesSkipped} skipped.`);
      }
    } catch (error: any) {
      console.error('Error syncing customers:', error);
      toast.error(error.message || "Failed to sync customers");
    } finally {
      setIsSyncingCustomers(false);
    }
  };

  const retrySalesInsert = async (attempt: SalesInsertAttempt) => {
    if (!attempt.saleData) {
      toast.error("No sale data available for retry");
      return;
    }

    try {
      const { error } = await supabase
        .from('tbl_sales')
        .insert([attempt.saleData]);

      if (error) {
        toast.error(`Retry failed: ${error.message}`);
        console.error('Retry error:', error);
      } else {
        toast.success(`Successfully inserted sale for order ${attempt.orderName}`);
        // Update the attempt status in history
        setSalesInsertHistory(prev => 
          prev.map(a => 
            a.orderId === attempt.orderId && a.timestamp === attempt.timestamp
              ? { ...a, status: 'success' as const, error: undefined }
              : a
          )
        );
      }
    } catch (err: any) {
      toast.error(`Retry failed: ${err.message}`);
      console.error('Retry error:', err);
    }
  };

  const formatCurrency = (amount: number, currency: string) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency || 'USD',
    }).format(amount);
  };

  // Get unique discount codes
  const uniqueDiscountCodes = useMemo(() => {
    if (!orders) return [];
    
    const codes = new Set<string>();
    orders.forEach(order => {
      if (order.discount_codes && order.discount_codes.length > 0) {
        order.discount_codes.forEach((dc: any) => {
          codes.add(dc.code);
        });
      }
    });
    
    return Array.from(codes).sort();
  }, [orders]);

  // Get unique months from orders
  const uniqueMonths = useMemo(() => {
    if (!orders) return [];
    
    const months = new Set<string>();
    orders.forEach(order => {
      const date = parseISO(order.created_at);
      const monthKey = format(date, "yyyy-MM");
      months.add(monthKey);
    });
    
    return Array.from(months).sort().reverse();
  }, [orders]);

  // Filter orders by selected discount code and month
  const filteredOrders = useMemo(() => {
    if (!orders) return [];
    
    let filtered = orders;
    
    // Filter by discount code
    if (selectedDiscountCode !== "all") {
      filtered = filtered.filter(order => 
        order.discount_codes?.some((dc: any) => dc.code === selectedDiscountCode)
      );
    }
    
    // Filter by month
    if (selectedMonth !== "all") {
      const [year, month] = selectedMonth.split("-").map(Number);
      const monthStart = startOfMonth(new Date(year, month - 1));
      const monthEnd = endOfMonth(new Date(year, month - 1));
      
      filtered = filtered.filter(order => {
        const orderDate = parseISO(order.created_at);
        return isWithinInterval(orderDate, { start: monthStart, end: monthEnd });
      });
    }
    
    return filtered;
  }, [orders, selectedDiscountCode, selectedMonth]);

  // Calculate totals based on filtered orders
  const { totalAmount, totalDiscount } = useMemo(() => {
    if (!filteredOrders) return { totalAmount: 0, totalDiscount: 0 };
    
    const amount = filteredOrders.reduce((sum, order) => sum + order.total_price, 0);
    const discount = filteredOrders.reduce((sum, order) => sum + order.total_discounts, 0);
    
    return { totalAmount: amount, totalDiscount: discount };
  }, [filteredOrders]);

  // Match discount code to BDM/Coach
  const getCodeOwner = (code: string) => {
    const bdm = bdms?.find(b => b.bdm_code === code);
    if (bdm) {
      return {
        type: 'BDM',
        name: bdm.bdm_name,
        status: bdm.status === 1 ? 'Active' : 'Inactive'
      };
    }

    const coach = coaches?.find(c => c.coach_code === code);
    if (coach) {
      return {
        type: 'Coach',
        name: coach.coach_name,
        status: coach.status === 1 ? 'Active' : 'Inactive'
      };
    }

    return {
      type: 'Unknown',
      name: 'BDM/Coach not found',
      status: 'N/A'
    };
  };

  // Calculate pagination based on filtered orders
  const totalPages = Math.ceil((filteredOrders?.length || 0) / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const currentOrders = filteredOrders?.slice(startIndex, endIndex) || [];

  // Reset to page 1 when filter changes
  useMemo(() => {
    setCurrentPage(1);
  }, [selectedDiscountCode, selectedMonth]);

  // Generate page numbers to display
  const getPageNumbers = () => {
    const pages = [];
    const maxPagesToShow = 5;
    
    if (totalPages <= maxPagesToShow) {
      for (let i = 1; i <= totalPages; i++) {
        pages.push(i);
      }
    } else {
      if (currentPage <= 3) {
        for (let i = 1; i <= 4; i++) pages.push(i);
        pages.push('ellipsis');
        pages.push(totalPages);
      } else if (currentPage >= totalPages - 2) {
        pages.push(1);
        pages.push('ellipsis');
        for (let i = totalPages - 3; i <= totalPages; i++) pages.push(i);
      } else {
        pages.push(1);
        pages.push('ellipsis');
        pages.push(currentPage - 1);
        pages.push(currentPage);
        pages.push(currentPage + 1);
        pages.push('ellipsis');
        pages.push(totalPages);
      }
    }
    return pages;
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <ShoppingCart className="h-5 w-5" />
              Shopify Orders
            </CardTitle>
            <CardDescription>
              View and sync orders from your Shopify store
            </CardDescription>
          </div>
          <div className="flex gap-2">
            <Button
              onClick={handleSync}
              disabled={isSyncing}
              variant="outline"
            >
              {isSyncing ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Syncing...
                </>
              ) : (
                <>
                  <RefreshCw className="mr-2 h-4 w-4" />
                  Sync Orders (Customers + Sales)
                </>
              )}
            </Button>
            <Button
              onClick={syncCustomersToDatabase}
              disabled={isSyncingCustomers || !orders || orders.length === 0}
              variant="secondary"
            >
              {isSyncingCustomers ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Syncing Customers...
                </>
              ) : (
                "Sync Customers"
              )}
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : orders && orders.length > 0 ? (
          <>
            {/* Filters */}
            <div className="mb-4 flex items-center gap-4 flex-wrap">
              <div className="flex items-center gap-2">
                <Filter className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm font-medium">Filters:</span>
              </div>
              
              {/* Month Filter */}
              <Select value={selectedMonth} onValueChange={setSelectedMonth}>
                <SelectTrigger className="w-[200px]">
                  <SelectValue placeholder="Select month" />
                </SelectTrigger>
                <SelectContent className="bg-background z-50">
                  <SelectItem value="all">All Months</SelectItem>
                  {uniqueMonths.map((month) => (
                    <SelectItem key={month} value={month}>
                      {format(new Date(month + "-01"), "MMMM yyyy")}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {/* Discount Code Filter */}
              <Popover open={openDiscountFilter} onOpenChange={setOpenDiscountFilter}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    role="combobox"
                    aria-expanded={openDiscountFilter}
                    className="w-[300px] justify-between"
                  >
                    {selectedDiscountCode === "all" 
                      ? `All Discount Codes (${orders.length})`
                      : (() => {
                          const owner = getCodeOwner(selectedDiscountCode);
                          const count = orders.filter(o => 
                            o.discount_codes?.some((dc: any) => dc.code === selectedDiscountCode)
                          ).length;
                          return `${selectedDiscountCode} - ${owner.name} (${count})`;
                        })()
                    }
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-[300px] p-0">
                  <Command>
                    <CommandInput placeholder="Search discount code..." />
                    <CommandList>
                      <CommandEmpty>No discount code found.</CommandEmpty>
                      <CommandGroup>
                        <CommandItem
                          value="all"
                          onSelect={() => {
                            setSelectedDiscountCode("all");
                            setOpenDiscountFilter(false);
                          }}
                        >
                          <Check
                            className={cn(
                              "mr-2 h-4 w-4",
                              selectedDiscountCode === "all" ? "opacity-100" : "opacity-0"
                            )}
                          />
                          All Discount Codes ({orders.length})
                        </CommandItem>
                        {uniqueDiscountCodes.map((code) => {
                          const codeCount = orders.filter(o => 
                            o.discount_codes?.some((dc: any) => dc.code === code)
                          ).length;
                          const owner = getCodeOwner(code);
                          return (
                            <CommandItem
                              key={code}
                              value={code}
                              onSelect={(currentValue) => {
                                setSelectedDiscountCode(currentValue);
                                setOpenDiscountFilter(false);
                              }}
                            >
                              <Check
                                className={cn(
                                  "mr-2 h-4 w-4",
                                  selectedDiscountCode === code ? "opacity-100" : "opacity-0"
                                )}
                              />
                              {code} - {owner.name} ({codeCount})
                            </CommandItem>
                          );
                        })}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            </div>

            {/* Stats Cards */}
            <div className="grid gap-4 md:grid-cols-2 mb-6">
              <StatsCard
                title="Total Amount"
                value={formatCurrency(totalAmount, filteredOrders[0]?.currency || 'USD')}
                change={`${filteredOrders.length} orders`}
                icon={DollarSign}
                trend="up"
              />
              <StatsCard
                title="Total Discount"
                value={formatCurrency(totalDiscount, filteredOrders[0]?.currency || 'USD')}
                change={`${totalAmount > 0 ? ((totalDiscount / totalAmount) * 100).toFixed(1) : 0}% of total`}
                icon={Percent}
                trend="down"
              />
            </div>

            {/* Sales Insert Status Panel */}
            {salesInsertHistory.length > 0 && (
              <Card className="mb-6 border-muted">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <RefreshCw className="h-4 w-4" />
                    Recent Sales Insert Attempts
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Last {salesInsertHistory.length} attempts • 
                    {' '}{salesInsertHistory.filter(a => a.status === 'success').length} successful • 
                    {' '}{salesInsertHistory.filter(a => a.status === 'error').length} failed
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2 max-h-[300px] overflow-y-auto">
                    {salesInsertHistory.map((attempt, idx) => (
                      <div 
                        key={`${attempt.orderId}-${attempt.timestamp.getTime()}`}
                        className="flex items-start gap-3 p-3 rounded-lg border bg-card text-card-foreground text-sm"
                      >
                        {attempt.status === 'success' ? (
                          <CheckCircle2 className="h-5 w-5 text-green-500 shrink-0 mt-0.5" />
                        ) : (
                          <XCircle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
                        )}
                        
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex-1 min-w-0">
                              <div className="font-medium text-foreground">
                                Order {attempt.orderName}
                              </div>
                              <div className="text-xs text-muted-foreground mt-0.5">
                                {attempt.customerName} • {formatCurrency(attempt.amount, 'USD')}
                              </div>
                              <div className="flex items-center gap-2 mt-1">
                                <Badge variant="outline" className="text-xs h-5">
                                  {attempt.discountCode}
                                </Badge>
                                <span className="text-xs text-muted-foreground">
                                  {format(attempt.timestamp, "MMM dd, HH:mm:ss")}
                                </span>
                              </div>
                              {attempt.error && (
                                <div className="mt-1.5 p-2 rounded bg-destructive/10 text-destructive text-xs">
                                  <strong>Error:</strong> {attempt.error.message || JSON.stringify(attempt.error)}
                                </div>
                              )}
                            </div>
                            
                            {attempt.status === 'error' && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => retrySalesInsert(attempt)}
                                className="shrink-0 h-7 px-2"
                              >
                                <RotateCcw className="h-3 w-3 mr-1" />
                                Retry
                              </Button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Order</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Items</TableHead>
                    <TableHead>Total</TableHead>
                    <TableHead>Discount Codes</TableHead>
                    <TableHead>Discount Amount</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {currentOrders.map((order) => (
                    <TableRow key={order.id}>
                      <TableCell className="font-medium">{order.name}</TableCell>
                      <TableCell>
                        {format(new Date(order.created_at), "MMM dd, yyyy")}
                      </TableCell>
                      <TableCell>
                        <div>
                          <div>{order.customer?.first_name} {order.customer?.last_name}</div>
                          <div className="text-xs text-muted-foreground">{order.customer?.email}</div>
                        </div>
                      </TableCell>
                      <TableCell className="text-sm">
                        {order.phone_number || order.customer?.phone || "-"}
                      </TableCell>
                      <TableCell>{order.line_items?.length || 0}</TableCell>
                      <TableCell className="font-medium">
                        {formatCurrency(order.total_price, order.currency)}
                      </TableCell>
                      <TableCell>
                        {order.discount_codes && order.discount_codes.length > 0 ? (
                          <div className="flex flex-col gap-2">
                            {order.discount_codes.map((code: any, idx: number) => {
                              const owner = getCodeOwner(code.code);
                              return (
                                <div key={idx} className="flex flex-col gap-1">
                                  <Badge variant="outline" className="text-xs">
                                    {code.code}
                                  </Badge>
                                  <div className="text-xs text-muted-foreground">
                                    <div className="font-medium">{owner.name}</div>
                                    <div className="flex items-center gap-1">
                                      <span className="text-[10px]">{owner.type}</span>
                                      <span>•</span>
                                      <Badge 
                                        variant={owner.status === 'Active' ? 'default' : 'secondary'}
                                        className="text-[10px] h-4 px-1"
                                      >
                                        {owner.status}
                                      </Badge>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          "-"
                        )}
                      </TableCell>
                      <TableCell>
                        {order.total_discounts > 0 ? (
                          <Badge variant="secondary">
                            -{formatCurrency(order.total_discounts, order.currency)}
                          </Badge>
                        ) : (
                          "-"
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">Synced</Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            
            {totalPages > 1 && (
              <div className="mt-4">
                <Pagination>
                  <PaginationContent>
                    <PaginationItem>
                      <PaginationPrevious 
                        onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                        className={currentPage === 1 ? "pointer-events-none opacity-50" : "cursor-pointer"}
                      />
                    </PaginationItem>
                    
                    {getPageNumbers().map((page, idx) => (
                      page === 'ellipsis' ? (
                        <PaginationItem key={`ellipsis-${idx}`}>
                          <PaginationEllipsis />
                        </PaginationItem>
                      ) : (
                        <PaginationItem key={page}>
                          <PaginationLink
                            onClick={() => setCurrentPage(page as number)}
                            isActive={currentPage === page}
                            className="cursor-pointer"
                          >
                            {page}
                          </PaginationLink>
                        </PaginationItem>
                      )
                    ))}
                    
                    <PaginationItem>
                      <PaginationNext 
                        onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                        className={currentPage === totalPages ? "pointer-events-none opacity-50" : "cursor-pointer"}
                      />
                    </PaginationItem>
                  </PaginationContent>
                </Pagination>
                
                <div className="text-sm text-muted-foreground text-center mt-2">
                  Showing {startIndex + 1}-{Math.min(endIndex, filteredOrders.length)} of {filteredOrders.length} orders
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="text-center py-8 text-muted-foreground">
            <p>No orders found. Click "Sync Orders" to fetch from Shopify.</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default ShopifyOrdersSync;
