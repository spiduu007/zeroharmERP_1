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
      dateOfBirth,
      gender,
      alternateMobile,
      maritalStatus,
      spouseOrMotherName,
      spouseOrMotherAge,
      nomineeName,
      nomineeRelationship,
      agreeToConditions,
    } = body

    // Basic validation
    if (!name || !email || !phone || !password || !branch_code || !dateOfBirth || !gender || !pan || !maritalStatus || !spouseOrMotherName || !spouseOrMotherAge || !nomineeName || !nomineeRelationship) {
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
        added_by: referred_by ?? null,
        bdm_reff_id: referred_by ? String(referred_by) : null,
        approval_status: 'pending',
        bdm_dob_new: dateOfBirth ?? null,
        bdm_gender_new: gender ?? null,
        bdm_mobile_number_2_new: alternateMobile ?? null,
        bdm_marital_status_new: maritalStatus ?? null,
        bdm_spouse_name_new: maritalStatus === 'married' ? spouseOrMotherName : null,
        bdm_mother_name_new: maritalStatus === 'unmarried' ? spouseOrMotherName : null,
        bdm_spouse_mother_age: spouseOrMotherAge ?? null,
        bdm_nominee_new: nomineeName ?? null,
        bdm_nominee_relationship: nomineeRelationship ?? null,
        bdm_agree_conditions: agreeToConditions ?? false,
      })

    if (bdmError) {
      console.error('Error inserting into tbl_bdm_details:', bdmError)
      return new Response(
        JSON.stringify({ error: bdmError.message }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 },
      )
    }

    return new Response(
      JSON.stringify({ success: true, login_id: loginId, bdm_code: bdmCode }),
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