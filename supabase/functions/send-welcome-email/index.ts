import { Resend } from "https://esm.sh/resend@2.0.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface WelcomeEmailRequest {
  email: string;
  username: string;
  password: string;
  role: string;
  code?: string;
  phone?: string;
  name?: string;
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Validate request method
    if (req.method !== "POST") {
      return new Response(
        JSON.stringify({ error: "Method not allowed. Use POST." }),
        { status: 405, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // Validate Content-Type
    const contentType = req.headers.get("content-type");
    if (!contentType || !contentType.includes("application/json")) {
      return new Response(
        JSON.stringify({ error: "Content-Type must be application/json" }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // Parse request body
    let body;
    try {
      body = await req.json();
    } catch (e) {
      return new Response(
        JSON.stringify({ error: "Invalid JSON in request body" }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    const { email, username, password, role, code, phone, name }: WelcomeEmailRequest = body;

    // Validate required fields
    if (!email || !username || !password || !role) {
      return new Response(
        JSON.stringify({ 
          error: "Missing required fields: email, username, password, and role are required" 
        }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    console.log(`Sending welcome email to ${email} for role: ${role}`);

    const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");

    if (!RESEND_API_KEY) {
      throw new Error("Missing RESEND_API_KEY secret.");
    }

    const resend = new Resend(RESEND_API_KEY);

    const htmlContent = `
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="utf-8">
            <style>
              body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
              .container { max-width: 600px; margin: 0 auto; padding: 20px; }
              .header { background-color: #4F46E5; color: white; padding: 20px; text-align: center; border-radius: 8px 8px 0 0; }
              .content { background-color: #f9fafb; padding: 30px; border-radius: 0 0 8px 8px; }
              .credentials { background-color: white; padding: 20px; margin: 20px 0; border-left: 4px solid #4F46E5; border-radius: 4px; }
              .credential-item { margin: 10px 0; }
              .credential-label { font-weight: bold; color: #4F46E5; }
              .credential-value { font-family: monospace; background-color: #f3f4f6; padding: 8px 12px; display: inline-block; border-radius: 4px; margin-left: 10px; }
              .button { display: inline-block; background-color: #4F46E5; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin-top: 20px; }
              .footer { margin-top: 30px; text-align: center; color: #6b7280; font-size: 14px; }
            </style>
          </head>
          <body>
            <div class="container">
              <div class="header">
                <h1>Welcome to Zeroharm Circle!</h1>
              </div>
              <div class="content">
                <p>Hello${name ? ` <strong>${name}</strong>` : ''},</p>
                <p>Your account has been successfully created as a <strong>${role.toUpperCase()}</strong>. Below are your details and login credentials:</p>
                
                <div class="credentials">
                  ${name ? `<div class="credential-item">
                    <span class="credential-label">Name:</span>
                    <span class="credential-value">${name}</span>
                  </div>` : ''}
                  ${code ? `<div class="credential-item">
                    <span class="credential-label">${role.toUpperCase()} Code:</span>
                    <span class="credential-value">${code}</span>
                  </div>` : ''}
                  ${phone ? `<div class="credential-item">
                    <span class="credential-label">Phone Number:</span>
                    <span class="credential-value">${phone}</span>
                  </div>` : ''}
                  <div class="credential-item">
                    <span class="credential-label">Website:</span>
                    <span class="credential-value">https://circle.zeroharmcircle.com/</span>
                  </div>
                  <div class="credential-item">
                    <span class="credential-label">Username:</span>
                    <span class="credential-value">${username}</span>
                  </div>
                  <div class="credential-item">
                    <span class="credential-label">Password:</span>
                    <span class="credential-value">${password}</span>
                  </div>
                </div>

                <p><strong>Important Security Notice:</strong></p>
                <ul>
                  <li>Please change your password after your first login</li>
                  <li>Do not share your credentials with anyone</li>
                  <li>Keep this email in a secure location</li>
                </ul>

                <a href="https://circle.zeroharmcircle.com/" class="button">Login Now</a>

                <div class="footer">
                  <p>If you did not request this account, please contact support immediately.</p>
                  <p>&copy; ${new Date().getFullYear()} Zeroharm Circle. All rights reserved.</p>
                </div>
              </div>
            </div>
          </body>
        </html>
      `;

    // Send email to user
    const emailResponse = await resend.emails.send({
      from: "Zeroharm Circle <onboarding@resend.dev>",
      to: email,
      subject: "Welcome to Zeroharm Circle - Your Login Credentials",
      html: htmlContent,
    });

    console.log("Resend API response:", { data: emailResponse.data, error: emailResponse.error });

    // Send copy to admin email
    try {
      await resend.emails.send({
        from: "Zeroharm Circle <onboarding@resend.dev>",
        to: "Zeroharmid@gmail.com",
        subject: `New ${role.toUpperCase()} Registration - ${name || email}`,
        html: htmlContent,
      });
      console.log("Admin notification email sent successfully");
    } catch (adminEmailError) {
      console.error("Failed to send admin notification email:", adminEmailError);
      // Don't fail the whole request if admin email fails
    }

    console.log("Email sent successfully");

    return new Response(
      JSON.stringify({ success: true }),
      {
        status: 200,
        headers: {
          "Content-Type": "application/json",
          ...corsHeaders,
        },
      }
    );
  } catch (error: any) {
    console.error("Error in send-welcome-email function:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  }
};

Deno.serve(handler);
