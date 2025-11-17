import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.50.2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Credentials': 'true',
};

interface ShopifyOrder {
  id: number;
  name: string;
  created_at: string;
  total_price: string;
  currency: string;
  customer: any;
  line_items: any[];
  discount_codes: any[];
  discount_applications: any[];
  total_discounts: string;
  phone: string;
}

Deno.serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { 
      headers: corsHeaders,
      status: 200
    });
  }

  try {
    console.log('Starting Shopify orders sync...');

    // Get Shopify credentials from environment
    const shopifyAccessToken = Deno.env.get('SHOPIFY_ACCESS_TOKEN');
    if (!shopifyAccessToken) {
      throw new Error('SHOPIFY_ACCESS_TOKEN not configured');
    }

    const shopifyUrl = 'https://zeroharmcircle.myshopify.com/admin/api/2025-07/orders.json?status=any&limit=250&fields=id,name,created_at,total_price,currency,customer,line_items,discount_codes,discount_applications,total_discounts,phone';

    // Fetch orders from Shopify
    console.log('Fetching orders from Shopify...');
    const shopifyResponse = await fetch(shopifyUrl, {
      headers: {
        'X-Shopify-Access-Token': shopifyAccessToken,
        'Content-Type': 'application/json',
      },
    });

    if (!shopifyResponse.ok) {
      const errorText = await shopifyResponse.text();
      console.error('Shopify API error:', errorText);
      throw new Error(`Shopify API error: ${shopifyResponse.status} - ${errorText}`);
    }

    const { orders } = await shopifyResponse.json() as { orders: ShopifyOrder[] };
    console.log(`Fetched ${orders.length} orders from Shopify`);

    // Initialize Supabase client with service role key for inserting data
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Process orders and sync customers/sales
    let successCount = 0;
    let errorCount = 0;
    let skippedCount = 0;
    let salesInserted = 0;
    let salesSkippedExisting = 0;
    const salesErrors: any[] = [];

    for (const order of orders) {
      try {
        // First, upsert the order into shopify_orders
        const { error: orderError } = await supabase
          .from('shopify_orders')
          .upsert({
            id: order.id,
            name: order.name,
            created_at: order.created_at,
            total_price: parseFloat(order.total_price),
            currency: order.currency,
            customer: order.customer,
            line_items: order.line_items,
            discount_codes: order.discount_codes,
            discount_applications: order.discount_applications,
            total_discounts: parseFloat(order.total_discounts || '0'),
            phone_number: order.phone || order.customer?.phone || null,
            updated_at: new Date().toISOString(),
          }, {
            onConflict: 'id'
          });

        if (orderError) {
          console.error(`Error upserting order ${order.id}:`, orderError);
          errorCount++;
          continue;
        }

        // Extract and normalize discount code (scan all discount entries)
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
        if (!discountCode || !normalizedCode) {
          console.log(`Order ${order.id}: No discount code found; proceeding with NULL code fields`);
        }
        console.log(`Order ${order.id}: Extracted discountCode="${discountCode}" normalized="${normalizedCode}"`);

        // Step 1: Try to match discount code against BDM or Coach (optional)
        let bdmMatch: any = null;
        let coachMatch: any = null;
        if (normalizedCode) {
          const { data: bdm } = await supabase
            .from('tbl_bdm_details')
            .select('id, login_id, bdm_code, bdm_name')
            .ilike('bdm_code', normalizedCode)
            .eq('status', 1)
            .maybeSingle();
          bdmMatch = bdm ?? null;

          const { data: coach } = await supabase
            .from('tbl_coach_details')
            .select('id, login_id, coach_code, coach_name, bdm_reff_code, reff_bdm_id')
            .ilike('coach_code', normalizedCode)
            .eq('status', 1)
            .maybeSingle();
          coachMatch = coach ?? null;
        }

        if (!bdmMatch && !coachMatch && normalizedCode) {
          console.log(`Order ${order.id}: Discount code ${discountCode} does not match any BDM or Coach; proceeding with null associations`);
        }

        // Extract customer details
        const customerName = order.customer?.first_name && order.customer?.last_name
          ? `${order.customer.first_name} ${order.customer.last_name}`
          : order.customer?.first_name || order.customer?.last_name || 'Unknown';
        const phoneNumber = order.phone || order.customer?.phone || null;

        // Step 2: Find or create customer (only when discount code is valid)
        let customerId: number | null = null;
        const email = order.customer?.email || null;

        // Prefer lookup by phone, then fall back to email
        let { data: existingCustomerByPhone } = await supabase
          .from('tbl_customer')
          .select('id, code_dir_con_to')
          .eq('customer_mobile_number', phoneNumber)
          .maybeSingle();

        let existingCustomer = existingCustomerByPhone;
        if (!existingCustomer && email) {
          const { data: existingCustomerByEmail } = await supabase
            .from('tbl_customer')
            .select('id, code_dir_con_to')
            .eq('email', email)
            .maybeSingle();
          existingCustomer = existingCustomerByEmail ?? null;
        }

        if (existingCustomer) {
          customerId = existingCustomer.id;
          console.log(`Order ${order.id}: Found existing customer ${customerId}`);

          // Update existing customer with discount code and relationships
          const customerUpdate: any = {
            code_dir_con_to: discountCode,
            customer_name: customerName,
            customer_mobile_number: phoneNumber,
            email,
            status: 1,
          };

          if (coachMatch) {
            customerUpdate.coach_id = coachMatch.login_id;
            customerUpdate.coach_code = normalizedCode;
            customerUpdate.reff_coach_id = coachMatch.id;

            // Find connected BDM (by reff_bdm_id or fallback to bdm_reff_code)
            let connectedBdm: { id: number; login_id: number; bdm_code: string } | null = null;
            if (coachMatch.reff_bdm_id) {
              const { data } = await supabase
                .from('tbl_bdm_details')
                .select('id, login_id, bdm_code')
                .eq('id', coachMatch.reff_bdm_id)
                .eq('status', 1)
                .maybeSingle();
              connectedBdm = data ?? null;
            } else if (coachMatch.bdm_reff_code) {
              const { data } = await supabase
                .from('tbl_bdm_details')
                .select('id, login_id, bdm_code')
                .ilike('bdm_code', (coachMatch.bdm_reff_code as string).trim().toUpperCase())
                .eq('status', 1)
                .maybeSingle();
              connectedBdm = data ?? null;
            }

            if (connectedBdm) {
              customerUpdate.bdm_id = connectedBdm.login_id;
              customerUpdate.bdm_code = connectedBdm.bdm_code;
              customerUpdate.reff_bdm_id = connectedBdm.id;
            }
          } else if (bdmMatch) {
            customerUpdate.coach_id = 0;
            customerUpdate.coach_code = null;
            customerUpdate.reff_coach_id = 0;
            customerUpdate.bdm_id = bdmMatch.login_id;
            customerUpdate.bdm_code = bdmMatch.bdm_code;
            customerUpdate.reff_bdm_id = bdmMatch.id;
          }

          const { error: updateCustomerError } = await supabase
            .from('tbl_customer')
            .update(customerUpdate)
            .eq('id', customerId);

          if (updateCustomerError) {
            console.error(`Order ${order.id}: Error updating customer ${customerId}:`, updateCustomerError);
          }
        } else {
          // Step 3: Assign relationships based on discount code
          let customerData: any = {
            customer_name: customerName,
            customer_mobile_number: phoneNumber,
            code_dir_con_to: discountCode,
            email,
            status: 1,
          };

          if (coachMatch) {
            // Discount code belongs to a Coach
            customerData.coach_id = coachMatch.login_id;
            customerData.coach_code = normalizedCode;
            customerData.reff_coach_id = coachMatch.id;

            // Find connected BDM (by reff_bdm_id or fallback to bdm_reff_code)
            let connectedBdm: { id: number; login_id: number; bdm_code: string } | null = null;
            if (coachMatch.reff_bdm_id) {
              const { data } = await supabase
                .from('tbl_bdm_details')
                .select('id, login_id, bdm_code')
                .eq('id', coachMatch.reff_bdm_id)
                .eq('status', 1)
                .maybeSingle();
              connectedBdm = data ?? null;
            } else if (coachMatch.bdm_reff_code) {
              const { data } = await supabase
                .from('tbl_bdm_details')
                .select('id, login_id, bdm_code')
                .ilike('bdm_code', (coachMatch.bdm_reff_code as string).trim().toUpperCase())
                .eq('status', 1)
                .maybeSingle();
              connectedBdm = data ?? null;
            }

            if (connectedBdm) {
              customerData.bdm_id = connectedBdm.login_id;
              customerData.bdm_code = connectedBdm.bdm_code;
              customerData.reff_bdm_id = connectedBdm.id;
            }
          } else if (bdmMatch) {
            // Discount code belongs to a BDM
            customerData.coach_id = 0;
            customerData.coach_code = null;
            customerData.reff_coach_id = 0;
            customerData.bdm_id = bdmMatch.login_id;
            customerData.bdm_code = bdmMatch.bdm_code;
            customerData.reff_bdm_id = bdmMatch.id;
          }

          // Insert new customer
          // Generate a customer_code (CUST001, CUST002, ...)
          const { data: lastCustomer } = await supabase
            .from('tbl_customer')
            .select('customer_code')
            .order('id', { ascending: false })
            .limit(1)
            .maybeSingle();

          let customerCode = 'CUST001';
          if (lastCustomer?.customer_code) {
            const match = lastCustomer.customer_code.match(/\d+$/);
            if (match) {
              const lastNumber = parseInt(match[0], 10);
              customerCode = `CUST${String(lastNumber + 1).padStart(3, '0')}`;
            }
          }
          customerData.customer_code = customerCode;

          const { data: newCustomer, error: customerError } = await supabase
            .from('tbl_customer')
            .insert(customerData)
            .select('id')
            .single();

          if (customerError || !newCustomer) {
            console.error(`Order ${order.id}: Error creating customer:`, customerError);
            errorCount++;
            continue;
          }

          customerId = newCustomer.id;
          console.log(`Order ${order.id}: Created new customer ${customerId}`);
        }

        // Step 4: Save sales information
        // Check if order already exists in sales
        const { data: existingSale } = await supabase
          .from('tbl_sales')
          .select('id')
          .eq('order_id', order.id.toString())
          .maybeSingle();

        if (existingSale) {
          console.log(`Order ${order.id}: Sale already exists, skipping`);
          salesSkippedExisting++;
          successCount++;
          continue;
        }

        // Prepare sales data
        const orderDate = new Date(order.created_at);
        const yyyyMm = `${orderDate.getFullYear()}-${String(orderDate.getMonth() + 1).padStart(2, '0')}`;
        const salesData: any = {
          customer_id: customerId,
          amount: parseFloat(order.total_price || '0'),
          discount_amt: parseFloat(order.total_discounts || '0'),
          Discount_code: normalizedCode || null,
          status: 1,
          created_at: new Date().toISOString(),
          Date: order.created_at,
          Month: yyyyMm, // YYYY-MM format
          order_id: order.id.toString(),
        };

        if (coachMatch) {
          salesData.Coach = coachMatch.coach_code ?? normalizedCode;
          salesData.Name_of_the_Coach = coachMatch.coach_name ?? null;

          // Get connected BDM details (name and code)
          let connectedBdmDetails: { bdm_name: string | null; bdm_code: string | null } | null = null;
          if (coachMatch.reff_bdm_id) {
            const { data } = await supabase
              .from('tbl_bdm_details')
              .select('bdm_name, bdm_code')
              .eq('id', coachMatch.reff_bdm_id)
              .eq('status', 1)
              .maybeSingle();
            connectedBdmDetails = data ?? null;
          } else if (coachMatch.bdm_reff_code) {
            const { data } = await supabase
              .from('tbl_bdm_details')
              .select('bdm_name, bdm_code')
              .ilike('bdm_code', (coachMatch.bdm_reff_code as string).trim().toUpperCase())
              .eq('status', 1)
              .maybeSingle();
            connectedBdmDetails = data ?? null;
          }

          if (connectedBdmDetails) {
            salesData.BDM = connectedBdmDetails.bdm_code ?? null;
            salesData.Name_of_the_BDM = connectedBdmDetails.bdm_name ?? null;
          }
        } else if (bdmMatch) {
          salesData.BDM = bdmMatch.bdm_code ?? normalizedCode;
          salesData.Name_of_the_BDM = bdmMatch.bdm_name ?? null;
          // No coach for direct BDM sales
          salesData.Coach = null;
          salesData.Name_of_the_Coach = null;
        } else {
          // No matching code; set both Coach and BDM fields to NULL explicitly
          salesData.BDM = null;
          salesData.Name_of_the_BDM = null;
          salesData.Coach = null;
          salesData.Name_of_the_Coach = null;
        }

        // Insert sales record (with detailed diagnostics)
        if (!customerId) {
          console.error(`Order ${order.id}: Cannot insert into tbl_sales because customerId is null`, { salesData });
          errorCount++;
        } else {
          console.log('Order ' + order.id + ': Attempting tbl_sales insert', {
            orderId: order.id,
            customerId,
            salesData,
          });

          const { data: insertedSale, error: salesError } = await supabase
            .from('tbl_sales')
            .insert(salesData)
            .select('id')
            .maybeSingle();

          if (salesError) {
            console.error(`Order ${order.id}: Error creating sales record`, {
              message: salesError.message,
              details: (salesError as any)?.details,
              hint: (salesError as any)?.hint,
              code: (salesError as any)?.code,
              salesData,
            });
            // Collect sales error details to return to client
            salesErrors.push({
              orderId: order.id,
              message: salesError.message,
              details: (salesError as any)?.details,
              hint: (salesError as any)?.hint,
              code: (salesError as any)?.code,
              salesData,
            });
            errorCount++;
          } else if (!insertedSale) {
            console.warn(`Order ${order.id}: Insert into tbl_sales returned no row`, { salesData });
            successCount++;
          } else {
            console.log(`Order ${order.id}: Successfully created sales record`, { id: insertedSale.id });
            salesInserted++;
            successCount++;
          }
        }

      } catch (err) {
        console.error(`Exception processing order ${order.id}:`, err);
        errorCount++;
      }
    }

    console.log(`Sync completed: ${successCount} successful, ${errorCount} errors, ${skippedCount} skipped`);

    return new Response(
      JSON.stringify({
        success: true,
        message: `Synced ${successCount} orders successfully, ${skippedCount} skipped`,
        total: orders.length,
        successful: successCount,
        errors: errorCount,
        skipped: skippedCount,
        salesInserted,
        salesSkippedExisting,
        salesErrors,
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    );
  } catch (error) {
    console.error('Error syncing Shopify orders:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
    return new Response(
      JSON.stringify({
        success: false,
        error: errorMessage,
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500,
      }
    );
  }
});
