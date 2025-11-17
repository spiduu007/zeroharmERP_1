import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
import { User, Session } from "@supabase/supabase-js";
import { toast } from "@/hooks/use-toast";

const Auth = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");

  useEffect(() => {
    // Set up auth state listener for Supabase Auth
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      console.log("Auth state changed:", event);
      console.log("New session:", session);
      setSession(session);
      setUser(session?.user ?? null);

      if (session?.user && event === "SIGNED_IN") {
        console.log("Google auth signed in, role:", session.user.user_metadata?.role);
        // Check user status in tbl_login when signed in
        setTimeout(async () => {
          await checkUserStatus(session.user.email!);
        }, 0);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  // Clear stale errors when user edits inputs so they can retry with new details
  useEffect(() => {
    if (error) setError("");
  }, [username, password]);

  const checkUserStatus = async (userEmail: string) => {
    console.log("Checking user status for:", userEmail);
    try {
      // Get full login record including id - check both username and uniqueCode
      const { data: loginRecord, error: loginError } = await supabase
        .from("tbl_login")
        .select("id, username, status, user_role")
        .or(`username.eq.${userEmail},uniqueCode.eq.${userEmail}`)
        .maybeSingle();

      if (loginError) {
        console.error("Error checking user status:", loginError);
        setError("An error occurred during login");
        await supabase.auth.signOut();
        return;
      }

      if (!loginRecord) {
        setError("No email registered");
        await supabase.auth.signOut();
        return;
      }

      const loginData = loginRecord;
      console.log("status:", loginData.status);

      // Check if user status is active (1)
      if (loginData.status !== 1) {
        setError("Account is suspended");
        await supabase.auth.signOut();
        return;
      }

      // For BDM users, check approval status
      if (loginData.user_role === "bdm") {
        const { data: bdmData, error: bdmError } = await supabase
          .from("tbl_bdm_details")
          .select("approval_status")
          .eq("login_id", loginData.id)
          .maybeSingle();

        console.log("BDM Data:", bdmData);
        console.log("BDM approval status:", bdmData?.approval_status);

        if (bdmError) {
          console.error("Error fetching BDM data:", bdmError);
        }

        if (bdmData?.approval_status !== "approved") {
          if (bdmData?.approval_status === "pending") {
            setError("Your BDM application is pending approval. Please wait for admin approval.");
          } else if (bdmData?.approval_status === "rejected") {
            setError("Your BDM application has been rejected. Please contact your referrer for reapproval.");
          } else {
            setError("Your BDM application requires approval before you can access the system.");
          }
          await supabase.auth.signOut();
          return;
        }
      }

      // Login successful - check role and redirect accordingly
      console.log("User status check passed, redirecting. Role:", loginData.user_role);
      setError("");
      toast({
        title: "Login Successful",
        description: "Welcome back!",
      });

      // Store custom auth user in localStorage for session management
      const customUser = {
        id: loginData.id,
        email: loginData.username,
        user_metadata: {
          role: loginData.user_role,
        },
      };
      localStorage.setItem("custom_auth_user", JSON.stringify(customUser));

      // Redirect based on user role
      if (loginData.user_role === "superadmin") {
        console.log("Redirecting to superadmin dashboard");
        navigate("/?view=superadmin");
      } else if (loginData.user_role === "admin") {
        console.log("Redirecting to admin dashboard");
        navigate("/?view=admin");
      } else if (loginData.user_role === "bdm") {
        console.log("Redirecting to BDM dashboard");
        navigate("/?view=bdm");
      } else if (loginData.user_role === "coach") {
        console.log("Redirecting to coach dashboard");
        navigate("/?view=coach");
      } else {
        console.log("Redirecting to default dashboard");
        navigate("/");
      }
    } catch (err: any) {
      console.error("Error checking user status:", err);
      setError(err.message || "An error occurred during login");
      await supabase.auth.signOut();
    }
  };

  const signInWithGoogle = async () => {
    try {
      setLoading(true);
      setError("");

      const redirectUrl = `${window.location.origin}/auth`;

      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: redirectUrl,
        },
      });

      if (error) throw error;
    } catch (error: any) {
      setError(error.message);
    } finally {
      setLoading(false);
    }
  };

  const signInWithCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setLoading(true);
      setError("");

      const usernameTrimmed = username.trim();
      const passwordTrimmed = password.trim();

      if (!usernameTrimmed || !passwordTrimmed) {
        setError("Please enter both username and password");
        return;
      }

      // First check if username exists (check both username and uniqueCode)
      const { data: userCheck, error: userCheckError } = await supabase
        .from("tbl_login")
        .select("username, status, user_role")
        .or(`username.eq.${usernameTrimmed},uniqueCode.eq.${usernameTrimmed}`)
        .maybeSingle();

      if (userCheckError || !userCheck) {
        setError("Invalid username or password");
        return;
      }

      // Use the actual email (username) for password verification
      const { data: loginData, error: rpcError } = await supabase.rpc("verify_user_password", {
        user_email: userCheck.username,
        user_password: passwordTrimmed,
      });

      if (rpcError) {
        console.error("RPC error:", rpcError);
        setError("Login failed. Please try again.");
        return;
      }

      if (!loginData || loginData.length === 0) {
        setError("Invalid username or password");
        return;
      }

      const userRecord = loginData[0];
      console.log("Username/password verification successful. User role:", userRecord.user_role);

      // Sign in with Supabase Auth to create a proper session
      const { data: authData, error: signInError } = await supabase.auth.signInWithPassword({
        email: userRecord.username,
        password: passwordTrimmed,
      });

      if (signInError) {
        console.error("Supabase auth sign in error:", signInError);
        // If auth fails, fall back to custom auth
        const customUser = {
          id: userRecord.id,
          email: userRecord.username,
          user_metadata: {
            role: userRecord.user_role,
          },
        };
        localStorage.setItem("custom_auth_user", JSON.stringify(customUser));
        await checkUserStatus(userRecord.username);
        return;
      }

      // Supabase session created successfully
      console.log("Supabase auth session created");
      setSession(authData.session);
      setUser(authData.user);

      // Check user status and redirect
      await checkUserStatus(userRecord.username);
    } catch (error: any) {
      console.error("Login error:", error);
      setError("Login failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const signOut = async () => {
    // Clear custom auth
    localStorage.removeItem("custom_auth_user");
    // Clear Supabase auth
    await supabase.auth.signOut();
    setUser(null);
    setSession(null);
    setError("");
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-1 text-center">
          <div className="flex justify-center mb-4">
            <img
              src="/lovable-uploads/708b18cc-faa2-4c41-9fcf-3c50671155bf.png"
              alt="Zeroharm ERP Logo"
              className="w-24 h-24 object-contain"
            />
          </div>
          <CardTitle className="text-2xl">Zeroharm ERP</CardTitle>
          <CardDescription>Choose your sign in method</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {/* Google Sign In */}
          <Button variant="outline" className="w-full" onClick={signInWithGoogle} disabled={loading}>
            Continue with Google
          </Button>

          {/* Username/Password Sign In */}
          <form onSubmit={signInWithCredentials} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="username">Username</Label>
              <Input
                id="username"
                type="text"
                placeholder="Enter your username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                disabled={loading}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={loading}
                required
              />
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Signing in..." : "Sign in"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
};

export default Auth;
