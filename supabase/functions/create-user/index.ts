import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.50.2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      },
    )

    const body = await req.json().catch(() => null)

    if (!body || body.userType !== 'bdm') {
      return new Response(
        JSON.stringify({ error: 'Invalid payload. Expected userType="bdm".' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 },
      )
    }

    const {
      name,
      email,
      phone,
      password,
      branch_code,
      currentLabel,
      referred_by,
      account_number,
      bank_name,
      branch,
      ifsc,
      pan,
      full_address,
      pin_code,
      dateOfBirth,
      gender,
      alternateMobile,
      maritalStatus,
      motherName,
      spouseName,
      nomineeName,
      nomineeRelationship,
      nomineeAge,
      agreeToConditions,
      created_by_role,
    } = body

    // Basic validation
    if (!name || !email || !phone || !password || !branch_code || !dateOfBirth || !gender || !pan || !maritalStatus || !motherName || !nomineeName || !nomineeRelationship) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields.' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 },
      )
    }

    if (agreeToConditions !== true) {
      return new Response(
        JSON.stringify({ error: 'You must agree to the terms and conditions.' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 },
      )
    }

    // Generate BDM code using database function
    const { data: generatedCode, error: codeError } = await supabaseAdmin
      .rpc('generate_bdm_code', { branch_code })

    if (codeError || !generatedCode) {
      console.error('Error generating BDM code:', codeError)
      return new Response(
        JSON.stringify({ error: 'Failed to generate BDM code' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 },
      )
    }

    const bdmCode = generatedCode

    // Check if login already exists
    const { data: existingLogin } = await supabaseAdmin
      .from('tbl_login')
      .select('id')
      .eq('username', email)
      .maybeSingle()

    if (existingLogin) {
      return new Response(
        JSON.stringify({ error: 'Email already exists' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 409 },
      )
    }

    // Hash password using database function
    const { data: hashedPassword, error: hashError } = await supabaseAdmin
      .rpc('hash_password_string', { plain_password: password })

    if (hashError || !hashedPassword) {
      console.error('Error hashing password:', hashError)
      return new Response(
        JSON.stringify({ error: 'Failed to hash password' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 },
      )
    }

    // Create login record (custom auth table)
    const { data: loginInsert, error: loginError } = await supabaseAdmin
      .from('tbl_login')
      .insert({
        username: email,
        password: hashedPassword,
        user_role: 'bdm',
        status: 1,
      })
      .select('id')
      .single()

    if (loginError) {
      console.error('Error inserting into tbl_login:', loginError)
      return new Response(
        JSON.stringify({ error: loginError.message }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 },
      )
    }

    const loginId = loginInsert.id

    // Get the logged-in user's role from the request body
    const loggedInUserRole = (created_by_role ?? '').toString().trim().toLowerCase();
    console.log('create-user: loggedInUserRole received =', created_by_role, 'normalized =', loggedInUserRole);
    
    // Determine approval status: admin/superadmin auto-approves, others set to pending
    const approvalStatus = loggedInUserRole === 'admin' || loggedInUserRole === 'superadmin' || loggedInUserRole === 'super admin'
      ? 'approved' 
      : 'pending';
    
    console.log('create-user: approvalStatus =', approvalStatus);

    // Insert BDM details
    const { error: bdmError } = await supabaseAdmin
      .from('tbl_bdm_details')
      .insert({
        login_id: loginId,
        status: 1,
        bdm_name: name,
        bdm_email_id: email,
        bdm_mobile_number: phone,
        bdm_code: bdmCode,
        bdm_current_label: currentLabel ?? null,
        bdm_bank_account: account_number ?? null,
        bdm_bank_name: bank_name ?? null,
        bdm_branch: branch ?? null,
        bdm_ifsc_code: ifsc ?? null,
        bdm_pan: pan ?? null,
        bdm_address: full_address ?? null,
        pincode: pin_code ?? null,
        added_by: referred_by ?? null,
        bdm_reff_id: referred_by ? String(referred_by) : null,
        approval_status: approvalStatus,
        bdm_dob_new: dateOfBirth ?? null,
        bdm_gender_new: gender ?? null,
        bdm_mobile_number_2_new: alternateMobile ?? null,
        bdm_marital_status_new: maritalStatus ?? null,
        bdm_mother_name_new: motherName ?? null,
        bdm_spouse_name_new: spouseName ?? null,
        bdm_nominee_new: nomineeName ?? null,
        bdm_nominee_relationship: nomineeRelationship ?? null,
        bdm_nominee_age: nomineeAge ?? null,
        bdm_agree_conditions: agreeToConditions ?? false,
      })

    if (bdmError) {
      console.error('Error inserting into tbl_bdm_details:', bdmError)
      return new Response(
        JSON.stringify({ error: bdmError.message }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 },
      )
    }

    // Send welcome email
    try {
      const { error: emailError } = await supabaseAdmin.functions.invoke('send-welcome-email', {
        body: {
          email: email,
          username: email,
          password: password,
          role: 'BDM'
        }
      });

      if (emailError) {
        console.error('Failed to send welcome email:', emailError);
        // Don't fail the entire operation if email fails
      } else {
        console.log('Welcome email sent successfully to:', email);
      }
    } catch (emailErr) {
      console.error('Error sending welcome email:', emailErr);
      // Continue even if email fails
    }

    return new Response(
      JSON.stringify({ success: true, login_id: loginId, bdm_code: bdmCode, approval_status: approvalStatus }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 },
    )
  } catch (error) {
    console.error('Unexpected error:', error)
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 },
    )
  }
})
