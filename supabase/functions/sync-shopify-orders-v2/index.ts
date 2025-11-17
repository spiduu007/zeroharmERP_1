import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.50.2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Max-Age': '86400',
}

interface ShopifyOrder {
  id: number
  name: string
  created_at: string
  total_price: string
  currency: string
  customer: any
  line_items: any[]
  discount_codes: any[]
  discount_applications: any[]
  total_discounts: string
  phone: string | null
}

Deno.serve(async (req) => {
  // Build dynamic CORS headers based on the request
  const dynamicHeaders = {
    ...corsHeaders,
    'Access-Control-Allow-Origin': req.headers.get('Origin') || '*',
    'Access-Control-Allow-Headers': req.headers.get('Access-Control-Request-Headers') || corsHeaders['Access-Control-Allow-Headers'],
    'Access-Control-Allow-Methods': req.headers.get('Access-Control-Request-Method') ? `${req.headers.get('Access-Control-Request-Method')}, POST, OPTIONS` : corsHeaders['Access-Control-Allow-Methods'],
    'Vary': 'Origin Access-Control-Request-Method Access-Control-Request-Headers',
  } as Record<string, string>

  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    // Helpful for debugging unexpected headers in preflight
    console.log('[v2] Preflight headers:', {
      origin: req.headers.get('Origin'),
      acrh: req.headers.get('Access-Control-Request-Headers'),
      acrm: req.headers.get('Access-Control-Request-Method'),
    })
    return new Response(null, {
      headers: dynamicHeaders,
      status: 200,
    })
  }

  const startedAt = new Date().toISOString()
  console.log('[v2] Starting Shopify Orders • Customers + Sales sync at', startedAt)

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const supabase = createClient(supabaseUrl, supabaseServiceKey)

    const shopifyAccessToken = Deno.env.get('SHOPIFY_ACCESS_TOKEN')

    let orders: ShopifyOrder[] = []
    let fetchedFromShopify = false

    // Try to fetch from Shopify first
    if (shopifyAccessToken) {
      const shopifyUrl = 'https://zeroharmcircle.myshopify.com/admin/api/2025-07/orders.json?status=any&limit=250&fields=id,name,created_at,total_price,currency,customer,line_items,discount_codes,discount_applications,total_discounts,phone'
      console.log('[v2] Fetching orders from Shopify...')
      const shopifyResponse = await fetch(shopifyUrl, {
        headers: {
          'X-Shopify-Access-Token': shopifyAccessToken,
          'Content-Type': 'application/json',
        },
      })

      if (!shopifyResponse.ok) {
        console.warn('[v2] Shopify API not available, falling back to local shopify_orders table:', shopifyResponse.status)
      } else {
        const json = (await shopifyResponse.json()) as { orders: ShopifyOrder[] }
        orders = json.orders || []
        fetchedFromShopify = true
        console.log(`[v2] Shopify returned ${orders.length} orders`)
      }
    } else {
      console.warn('[v2] SHOPIFY_ACCESS_TOKEN not configured, falling back to local shopify_orders table')
    }

    // Fallback to shopify_orders table if no live data fetched
    if (!fetchedFromShopify) {
      const { data, error } = await supabase
        .from('shopify_orders')
        .select('id, name, created_at, total_price, currency, customer, line_items, discount_codes, discount_applications, total_discounts, phone_number')
        .order('created_at', { ascending: false })
        .limit(250)

      if (error) throw error

      orders = (data || []).map((o: any) => ({
        id: o.id,
        name: o.name,
        created_at: o.created_at,
        total_price: String(o.total_price ?? '0'),
        currency: o.currency,
        customer: o.customer,
        line_items: o.line_items,
        discount_codes: o.discount_codes,
        discount_applications: o.discount_applications,
        total_discounts: String(o.total_discounts ?? '0'),
        phone: o.phone_number ?? null,
      }))
      console.log(`[v2] Loaded ${orders.length} orders from shopify_orders table`)
    }

    // Upsert into shopify_orders if we fetched from Shopify live
    if (fetchedFromShopify && orders.length > 0) {
      console.log('[v2] Upserting orders into shopify_orders...')
      for (const order of orders) {
        const { error: orderError } = await supabase
          .from('shopify_orders')
          .upsert({
            id: order.id,
            name: order.name,
            created_at: order.created_at,
            total_price: parseFloat(order.total_price || '0'),
            currency: order.currency,
            customer: order.customer,
            line_items: order.line_items,
            discount_codes: order.discount_codes,
            discount_applications: order.discount_applications,
            total_discounts: parseFloat(order.total_discounts || '0'),
            phone_number: order.phone || order.customer?.phone || null,
            updated_at: new Date().toISOString(),
          }, { onConflict: 'id' })
        if (orderError) console.error('[v2] Upsert shopify_orders failed', { orderId: order.id, error: orderError })
      }
    }

    // Metrics
    let customersInserted = 0
    let customersUpdated = 0
    let customersSkippedNoContact = 0
    let salesInserted = 0
    let salesSkippedExisting = 0
    const salesErrors: any[] = []

    // Process per order
    for (const order of orders) {
      try {
        const rawCode =
          (Array.isArray(order.discount_codes)
            ? order.discount_codes.find((d: any) => typeof d?.code === 'string' && d.code.trim())?.code
            : undefined) ||
          (Array.isArray(order.discount_applications)
            ? order.discount_applications.find((a: any) => typeof a?.code === 'string' && a.code.trim())?.code
            : undefined) ||
          ''
        const discountCode = typeof rawCode === 'string' ? rawCode.trim() : ''
        const normalizedCode = discountCode ? discountCode.toUpperCase() : ''

        let bdmMatch: any = null
        let coachMatch: any = null
        if (normalizedCode) {
          const { data: bdm } = await supabase
            .from('tbl_bdm_details')
            .select('id, login_id, bdm_code, bdm_name')
            .ilike('bdm_code', normalizedCode)
            .eq('status', 1)
            .maybeSingle()
          bdmMatch = bdm ?? null

          const { data: coach } = await supabase
            .from('tbl_coach_details')
            .select('id, login_id, coach_code, coach_name, bdm_reff_code, reff_bdm_id')
            .ilike('coach_code', normalizedCode)
            .eq('status', 1)
            .maybeSingle()
          coachMatch = coach ?? null
        }

        const customerObj = order.customer || {}
        const customerName = customerObj?.first_name && customerObj?.last_name
          ? `${customerObj.first_name} ${customerObj.last_name}`
          : customerObj?.first_name || customerObj?.last_name || 'Unknown'
        const phoneNumber = (order.phone || customerObj?.phone || null) as string | null
        const email = (customerObj?.email || null) as string | null

        if (!phoneNumber && !email) {
          customersSkippedNoContact++
          continue
        }

        // Lookup existing customer
        let existingCustomerId: number | null = null
        if (phoneNumber) {
          const { data } = await supabase
            .from('tbl_customer')
            .select('id')
            .eq('customer_mobile_number', phoneNumber)
            .maybeSingle()
          if (data) existingCustomerId = data.id
        }
        if (!existingCustomerId && email) {
          const { data } = await supabase
            .from('tbl_customer')
            .select('id')
            .eq('email', email)
            .maybeSingle()
          if (data) existingCustomerId = data.id
        }

        let customerId = existingCustomerId
        if (existingCustomerId) {
          // Update minimal fields + associations
          const update: any = {
            customer_name: customerName,
            customer_mobile_number: phoneNumber,
            email,
            code_dir_con_to: discountCode || null,
            status: 1,
          }

          if (coachMatch) {
            update.coach_id = coachMatch.login_id
            update.coach_code = normalizedCode
            update.reff_coach_id = coachMatch.id
            // Try connected BDM
            let connectedBdm: { id: number; login_id: number; bdm_code: string } | null = null
            if (coachMatch.reff_bdm_id) {
              const { data } = await supabase
                .from('tbl_bdm_details')
                .select('id, login_id, bdm_code')
                .eq('id', coachMatch.reff_bdm_id)
                .eq('status', 1)
                .maybeSingle()
              connectedBdm = data ?? null
            } else if (coachMatch.bdm_reff_code) {
              const { data } = await supabase
                .from('tbl_bdm_details')
                .select('id, login_id, bdm_code')
                .ilike('bdm_code', (coachMatch.bdm_reff_code as string).trim().toUpperCase())
                .eq('status', 1)
                .maybeSingle()
              connectedBdm = data ?? null
            }
            if (connectedBdm) {
              update.bdm_id = connectedBdm.login_id
              update.bdm_code = connectedBdm.bdm_code
              update.reff_bdm_id = connectedBdm.id
            }
          } else if (bdmMatch) {
            update.coach_id = 0
            update.coach_code = null
            update.reff_coach_id = 0
            update.bdm_id = bdmMatch.login_id
            update.bdm_code = bdmMatch.bdm_code
            update.reff_bdm_id = bdmMatch.id
          } else {
            update.coach_id = 0
            update.coach_code = null
            update.reff_coach_id = 0
            update.bdm_id = 0
            update.bdm_code = null
            update.reff_bdm_id = 0
          }

          const { error } = await supabase
            .from('tbl_customer')
            .update(update)
            .eq('id', existingCustomerId)
          if (error) {
            console.error('[v2] Failed to update customer', { existingCustomerId, error })
          } else {
            customersUpdated++
          }
        } else {
          // Create new customer
          // Generate code like CUS001, CUS002 ...
          const { data: last } = await supabase
            .from('tbl_customer')
            .select('customer_code')
            .order('id', { ascending: false })
            .limit(1)
            .maybeSingle()
          let nextCode = 'CUS001'
          const lastCode = last?.customer_code as string | undefined
          if (lastCode) {
            const match = String(lastCode).match(/(\d+)$/)
            const num = match ? parseInt(match[1], 10) : 0
            nextCode = `CUS${String(num + 1).padStart(3, '0')}`
          }

          const insert: any = {
            customer_name: customerName,
            customer_mobile_number: phoneNumber,
            email,
            code_dir_con_to: discountCode || null,
            customer_code: nextCode,
            status: 1,
          }

          if (coachMatch) {
            insert.coach_id = coachMatch.login_id
            insert.coach_code = normalizedCode
            insert.reff_coach_id = coachMatch.id
            let connectedBdm: { id: number; login_id: number; bdm_code: string } | null = null
            if (coachMatch.reff_bdm_id) {
              const { data } = await supabase
                .from('tbl_bdm_details')
                .select('id, login_id, bdm_code')
                .eq('id', coachMatch.reff_bdm_id)
                .eq('status', 1)
                .maybeSingle()
              connectedBdm = data ?? null
            } else if (coachMatch.bdm_reff_code) {
              const { data } = await supabase
                .from('tbl_bdm_details')
                .select('id, login_id, bdm_code')
                .ilike('bdm_code', (coachMatch.bdm_reff_code as string).trim().toUpperCase())
                .eq('status', 1)
                .maybeSingle()
              connectedBdm = data ?? null
            }
            if (connectedBdm) {
              insert.bdm_id = connectedBdm.login_id
              insert.bdm_code = connectedBdm.bdm_code
              insert.reff_bdm_id = connectedBdm.id
            }
          } else if (bdmMatch) {
            insert.coach_id = 0
            insert.coach_code = null
            insert.reff_coach_id = 0
            insert.bdm_id = bdmMatch.login_id
            insert.bdm_code = bdmMatch.bdm_code
            insert.reff_bdm_id = bdmMatch.id
          } else {
            insert.coach_id = 0
            insert.coach_code = null
            insert.reff_coach_id = 0
            insert.bdm_id = 0
            insert.bdm_code = null
            insert.reff_bdm_id = 0
          }

          const { data: inserted, error } = await supabase
            .from('tbl_customer')
            .insert(insert)
            .select('id')
            .maybeSingle()
          if (error || !inserted) {
            console.error('[v2] Failed to insert customer', { error, insert })
            continue
          }
          customerId = inserted.id
          customersInserted++
        }

        // Insert sale if not exists
        const { data: existingSale } = await supabase
          .from('tbl_sales')
          .select('id')
          .eq('order_id', String(order.id))
          .maybeSingle()
        if (existingSale) {
          salesSkippedExisting++
          continue
        }

        const orderDate = new Date(order.created_at)
        const yyyyMm = `${orderDate.getFullYear()}-${String(orderDate.getMonth() + 1).padStart(2, '0')}`

        const salesData: any = {
          customer_id: customerId,
          amount: parseFloat(order.total_price || '0'),
          discount_amt: parseFloat(order.total_discounts || '0'),
          Discount_code: normalizedCode || null,
          status: 1,
          created_at: new Date().toISOString(),
          Date: order.created_at,
          Month: yyyyMm,
          order_id: String(order.id),
        }

        if (coachMatch) {
          salesData.Coach = coachMatch.coach_code ?? normalizedCode
          salesData.Name_of_the_Coach = coachMatch.coach_name ?? null
          let connectedBdmDetails: { bdm_name: string | null; bdm_code: string | null } | null = null
          if (coachMatch.reff_bdm_id) {
            const { data } = await supabase
              .from('tbl_bdm_details')
              .select('bdm_name, bdm_code')
              .eq('id', coachMatch.reff_bdm_id)
              .eq('status', 1)
              .maybeSingle()
            connectedBdmDetails = data ?? null
          } else if (coachMatch.bdm_reff_code) {
            const { data } = await supabase
              .from('tbl_bdm_details')
              .select('bdm_name, bdm_code')
              .ilike('bdm_code', (coachMatch.bdm_reff_code as string).trim().toUpperCase())
              .eq('status', 1)
              .maybeSingle()
            connectedBdmDetails = data ?? null
          }
          if (connectedBdmDetails) {
            salesData.BDM = connectedBdmDetails.bdm_code ?? null
            salesData.Name_of_the_BDM = connectedBdmDetails.bdm_name ?? null
          } else {
            salesData.BDM = null
            salesData.Name_of_the_BDM = null
          }
        } else if (bdmMatch) {
          salesData.BDM = bdmMatch.bdm_code ?? normalizedCode
          salesData.Name_of_the_BDM = bdmMatch.bdm_name ?? null
          salesData.Coach = null
          salesData.Name_of_the_Coach = null
        } else {
          salesData.BDM = null
          salesData.Name_of_the_BDM = null
          salesData.Coach = null
          salesData.Name_of_the_Coach = null
        }

        const { error: salesError } = await supabase
          .from('tbl_sales')
          .insert(salesData)
        if (salesError) {
          console.error('[v2] Sales insert error', { orderId: order.id, message: salesError.message, details: (salesError as any)?.details, hint: (salesError as any)?.hint, code: (salesError as any)?.code })
          salesErrors.push({ orderId: order.id, message: salesError.message, details: (salesError as any)?.details, hint: (salesError as any)?.hint, code: (salesError as any)?.code })
        } else {
          salesInserted++
        }
      } catch (err) {
        console.error('[v2] Exception processing order', { orderId: order.id, err })
      }
    }

    const finishedAt = new Date().toISOString()
    const payload = {
      success: true,
      startedAt,
      finishedAt,
      ordersProcessed: orders.length,
      customersInserted,
      customersUpdated,
      customersSkippedNoContact,
      salesInserted,
      salesSkippedExisting,
      salesErrors,
      message: `[v2] Processed ${orders.length} orders • Customers: +${customersInserted} / updated ${customersUpdated} • Sales: +${salesInserted} / skipped ${salesSkippedExisting}`,
    }

    console.log('[v2] Completed sync payload:', payload)

    return new Response(JSON.stringify(payload), {
      headers: { ...dynamicHeaders, 'Content-Type': 'application/json' },
      status: 200,
    })
  } catch (error) {
    console.error('[v2] Fatal error in sync', error)
    return new Response(
      JSON.stringify({ success: false, error: String((error as any)?.message || error) }),
      { headers: { ...dynamicHeaders, 'Content-Type': 'application/json' }, status: 500 }
    )
  }
})
