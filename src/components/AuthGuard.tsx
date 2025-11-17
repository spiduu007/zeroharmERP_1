import React, { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { User, Session } from "@supabase/supabase-js";

interface AuthGuardProps {
  children: React.ReactNode;
}

const AuthGuard: React.FC<AuthGuardProps> = ({ children }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAuthorized, setIsAuthorized] = useState(false);

  // Always allow access to /auth page
  if (location.pathname === "/auth") {
    return <>{children}</>;
  }

  useEffect(() => {
    // Check for custom auth user first - trust custom RPC login
    const customUser = localStorage.getItem("custom_auth_user");
    console.log("customUser ", customUser);
    if (customUser) {
      try {
        const u = JSON.parse(customUser);
        console.log(u.user_metadata?.role);
        // Validate that custom user has required fields
        if (u && u.email && u.user_metadata?.role) {
          setUser(u);
          // Defer DB checks to avoid deadlocks
          setTimeout(() => {
            checkUserStatus(u.email);
          }, 0);
          return;
        }
      } catch (error) {
        console.error("Invalid custom_auth_user in localStorage:", error);
        localStorage.removeItem("custom_auth_user");
      }
    }

    // Set up auth state listener for Supabase Auth
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      console.log("Auth state changed:", event);
      console.log("New session:", session);
      setSession(session);
      setUser(session?.user ?? null);

      if (session?.user) {
        // Defer authorization check to avoid deadlock
        setTimeout(() => {
          checkUserStatus(session.user.email!);
        }, 0);
      } else {
        // Fallback to custom RPC auth session
        const custom = localStorage.getItem("custom_auth_user");
        if (custom) {
          const u = JSON.parse(custom);
          setUser(u);
          // Defer authorization check to avoid deadlock
          setTimeout(() => {
            checkUserStatus(u.email);
          }, 0);
          return;
        }
        setIsAuthorized(false);
        setLoading(false);
        navigate("/auth");
      }
    });

    // Check for existing session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);

      if (session?.user) {
        checkUserStatus(session.user.email!);
      } else {
        // Fallback to custom RPC auth session
        const custom = localStorage.getItem("custom_auth_user");
        if (custom) {
          const u = JSON.parse(custom);
          setUser(u);
          // Defer authorization check to avoid deadlock
          setTimeout(() => {
            checkUserStatus(u.email);
          }, 0);
          setLoading(false);
        } else {
          setLoading(false);
          navigate("/auth");
        }
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate]);

  const checkUserStatus = async (userEmail: string) => {
    console.log("Inside checkUserStatus function");
    try {
      console.log("Checking user status for:", userEmail);

      // Get latest login record (id, status, role)
      const { data: loginData, error: loginError } = await supabase
        .from("tbl_login")
        .select("id, status, user_role, created_at")
        .eq("username", userEmail)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (loginError || !loginData) {
        console.error("Error or no login record:", loginError);
        setIsAuthorized(false);
        localStorage.removeItem("custom_auth_user");
        await supabase.auth.signOut();
        navigate("/auth");
        return;
      }

      // Inactive/suspended
      if (!(loginData.status == 1 || loginData.status === null || typeof loginData.status === "undefined")) {
        console.log("User is not active or suspended:", userEmail);
        setIsAuthorized(false);
        localStorage.removeItem("custom_auth_user");
        await supabase.auth.signOut();
        navigate("/auth");
        return;
      }

      // If BDM, enforce approval_status = 'approved'
      if (loginData.user_role === "bdm") {
        console.log("bdm data");
        const { data: bdmData, error: bdmError } = await supabase
          .from("tbl_bdm_details")
          .select("approval_status")
          .eq("login_id", loginData.id)
          .maybeSingle();

        if (bdmError) {
          console.error("Error fetching BDM record:", bdmError);
        }

        if (bdmData?.approval_status && bdmData.approval_status !== "approved") {
          console.log("BDM not approved, status:", bdmData.approval_status);
          setIsAuthorized(false);
          localStorage.removeItem("custom_auth_user");
          await supabase.auth.signOut();
          navigate("/auth");
          return;
        }
      }

      // Authorized
      setIsAuthorized(true);
    } catch (error) {
      console.error("Error in checkUserStatus:", error);
      setIsAuthorized(false);
      localStorage.removeItem("custom_auth_user");
      await supabase.auth.signOut();
      navigate("/auth");
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!isAuthorized) {
    return null;
  }

  return <>{children}</>;
};

export { AuthGuard };
