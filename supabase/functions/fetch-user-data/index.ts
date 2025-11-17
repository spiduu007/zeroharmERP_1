
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.50.2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface Database {
  public: {
    Tables: {
      tbl_bdm_details: any
      tbl_coach_details: any
      tbl_admin_details: any
      tbl_login: any
    }
  }
}

Deno.serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient<Database>(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
    )

    const url = new URL(req.url);
    const userId = url.searchParams.get('user_id');
    const userRole = url.searchParams.get('role');
    const loginId = url.searchParams.get('login_id');

    console.log('Fetching user data for:', { userId, userRole, loginId });

    let userData = null;

    // Fetch user data based on role
    if (userRole === 'bdm' && loginId) {
      const { data, error } = await supabase
        .from('tbl_bdm_details')
        .select('*')
        .eq('login_id', parseInt(loginId))
        .eq('status', 1)
        .single();

      if (error) {
        console.error('Error fetching BDM data:', error);
        return new Response(
          JSON.stringify({ error: 'Failed to fetch BDM data' }), 
          { 
            status: 400, 
            headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
          }
        );
      }

      userData = {
        id: data.id,
        name: data.bdm_name,
        email: data.bdm_email_id,
        phone: data.bdm_mobile_number,
        code: data.bdm_code,
        current_label: data.bdm_current_label,
        type: data.bdm_type,
        address: data.bdm_address,
        role: 'bdm'
      };

    } else if (userRole === 'coach' && loginId) {
      const { data, error } = await supabase
        .from('tbl_coach_details')
        .select(`
          *,
          tbl_bdm_details!inner(bdm_name)
        `)
        .eq('login_id', parseInt(loginId))
        .eq('status', 1)
        .single();

      if (error) {
        console.error('Error fetching Coach data:', error);
        return new Response(
          JSON.stringify({ error: 'Failed to fetch Coach data' }), 
          { 
            status: 400, 
            headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
          }
        );
      }

      userData = {
        id: data.id,
        name: data.coach_name,
        email: data.coach_email_id,
        phone: data.coach_mobile_number,
        code: data.coach_code,
        current_label: data.coach_current_label,
        type: data.coach_type,
        address: data.coach_address,
        bdm_name: data.tbl_bdm_details?.bdm_name,
        reff_bdm_id: data.reff_bdm_id,
        role: 'coach'
      };

    } else if (userRole === 'admin' && loginId) {
      const { data, error } = await supabase
        .from('tbl_admin_details')
        .select('*')
        .eq('login_id', parseInt(loginId))
        .eq('status', 1)
        .single();

      if (error) {
        console.error('Error fetching Admin data:', error);
        return new Response(
          JSON.stringify({ error: 'Failed to fetch Admin data' }), 
          { 
            status: 400, 
            headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
          }
        );
      }

      userData = {
        id: data.id,
        name: data.user_name,
        phone: data.user_phone,
        role: 'admin'
      };

    } else {
      return new Response(
        JSON.stringify({ error: 'Invalid parameters. Please provide role and login_id' }), 
        { 
          status: 400, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      );
    }

    console.log('Successfully fetched user data:', userData);

    return new Response(
      JSON.stringify({ 
        success: true, 
        data: userData 
      }), 
      { 
        status: 200, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );

  } catch (error) {
    console.error('Unexpected error:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error' }), 
      { 
        status: 500, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );
  }
});
