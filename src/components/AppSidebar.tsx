import { useState } from "react";
import { 
  Home, 
  Users, 
  UserCheck, 
  UserCog, 
  BarChart3, 
  TrendingUp, 
  Settings, 
  IndianRupee,
  Calendar,
  Target,
  Building,
  Shield,
  Upload,
  FileSpreadsheet,
  ShoppingCart
} from "lucide-react";
import { NavLink, useLocation } from "react-router-dom";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { useIsMobile } from "@/hooks/use-mobile";

interface AppSidebarProps {
  userRole: "admin" | "bdm" | "coach" | "superAdmin";
  onNavigate: (tab: string) => void;
  activeTab: string;
}

export function AppSidebar({ userRole, onNavigate, activeTab }: AppSidebarProps) {
  const { state, setOpenMobile, openMobile } = useSidebar();
  const collapsed = state === "collapsed";
  const isMobile = useIsMobile();

  const handleNavClick = (tab: string) => {
    onNavigate(tab);
    // Always close sidebar when navigating on mobile
    if (isMobile && openMobile) {
      setOpenMobile(false);
    }
  };

  const mainNavItems = [
    { title: "Overview", tab: "overview", icon: Home },
  ];

  const managementItems = userRole === 'superAdmin' ? [
    { title: "BDM Management", tab: "bdms", icon: UserCog },
    { title: "Super Admin Management", tab: "super-admin-management", icon: Shield },
  ] : [
    ...(userRole === 'admin' || userRole === 'bdm' ? [{ title: "BDM Management", tab: "bdms", icon: UserCog }] : []),
    ...(userRole !== 'coach' ? [{ title: "Coach Management", tab: "coaches", icon: UserCheck }] : []),
    { title: "Customer Management", tab: "customers", icon: Users },
    ...(userRole === 'admin' ? [{ title: "Monthly Turnover", tab: "performance-bonus", icon: IndianRupee }] : []),
  ];

  const coreDataItems = userRole === 'superAdmin' ? [
    { title: "State Management", tab: "branches", icon: Building },
  ] : [
    ...(userRole === 'admin' ? [{ title: "Business Rules", tab: "rules", icon: Settings }] : []),
    ...(userRole === 'admin' ? [{ title: "State Management", tab: "branches", icon: Building }] : []),
    ...(userRole === 'admin' ? [{ title: "Sales Upload", tab: "sales-upload", icon: Upload }] : []),
    ...(userRole === 'admin' ? [{ title: "Upload History", tab: "sales-upload-history", icon: FileSpreadsheet }] : []),
  ];

  const analysisItems = userRole === 'superAdmin' ? [
    { title: "Reports", tab: "reports", icon: BarChart3 },
  ] : [
    { title: "Hierarchy Tree", tab: "hierarchy", icon: Building },
    ...(userRole === "admin" ? [{ title: "Reports", tab: "reports", icon: BarChart3 }] : []),
    ...(userRole === "admin" ? [{ title: "Shopify Sales Report", tab: "shopify-sales", icon: ShoppingCart }] : []),
    ...(userRole === "coach" ? [{ title: "Sales Report", tab: "sales-report", icon: BarChart3 }] : []),
  ].filter(item => {
    if (userRole === "coach") {
      return ["hierarchy", "sales-report"].includes(item.tab);
    }
    if (userRole === "bdm") {
      return ["hierarchy"].includes(item.tab);
    }
    return true;
  });

  const myRequestItems = userRole !== "admin" && userRole !== "superAdmin" ? [
    { title: "My Email Requests", tab: "my-email-requests", icon: Shield },
  ] : [];

  const requestItems = userRole === "admin" ? [
    { title: "Email Change Requests", tab: "email-change-requests", icon: Shield },
    { title: "BDM Approvals", tab: "bdm-approvals", icon: UserCheck },
  ] : userRole === "bdm" ? [
    { title: "Account Status", tab: "bdm-approvals", icon: UserCheck },
  ] : [];

  const isActive = (tab: string) => activeTab === tab;
  
  const getNavCls = (tab: string) =>
    isActive(tab) 
      ? "bg-primary text-primary-foreground font-medium" 
      : "hover:bg-accent hover:text-accent-foreground";


  return (
    <Sidebar 
      className={isMobile ? "w-60" : (collapsed ? "w-14" : "w-60")}
      collapsible="icon"
      variant="sidebar"
    >

      <SidebarContent>
        {/* Main Navigation */}
        <SidebarGroup>
          <SidebarGroupLabel>Dashboard</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {mainNavItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild>
                    <button
                      onClick={() => handleNavClick(item.tab)}
                      className={`w-full flex items-center ${getNavCls(item.tab)}`}
                    >
                      <item.icon className="mr-2 h-4 w-4" />
                      {!collapsed && <span>{item.title}</span>}
                    </button>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {/* Management */}
        <SidebarGroup>
          <SidebarGroupLabel>Management</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {managementItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild>
                    <button
                      onClick={() => handleNavClick(item.tab)}
                      className={`w-full flex items-center ${getNavCls(item.tab)}`}
                    >
                      <item.icon className="mr-2 h-4 w-4" />
                      {!collapsed && <span>{item.title}</span>}
                    </button>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {/* CoreData Management */}
        {(userRole === 'admin' || userRole === 'superAdmin') && coreDataItems.length > 0 && (
          <SidebarGroup>
            <SidebarGroupLabel>CoreData Management</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {coreDataItems.map((item) => (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton asChild>
                      <button
                        onClick={() => handleNavClick(item.tab)}
                        className={`w-full flex items-center ${getNavCls(item.tab)}`}
                      >
                        <item.icon className="mr-2 h-4 w-4" />
                        {!collapsed && <span>{item.title}</span>}
                      </button>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        {/* Analysis & Reports */}
        <SidebarGroup>
          <SidebarGroupLabel>Analysis</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {analysisItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild>
                    <button
                      onClick={() => handleNavClick(item.tab)}
                      className={`w-full flex items-center ${getNavCls(item.tab)}`}
                    >
                      <item.icon className="mr-2 h-4 w-4" />
                      {!collapsed && <span>{item.title}</span>}
                    </button>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>


        {/* Request Section for Admin */}
        {requestItems.length > 0 && (
          <SidebarGroup>
            <SidebarGroupLabel>Request</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {requestItems.map((item) => (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      onClick={() => handleNavClick(item.tab)}
                      className={getNavCls(item.tab)}
                    >
                      <item.icon className="mr-2 h-4 w-4" />
                      <span>{item.title}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        {/* My Request Section for Users */}
        {myRequestItems.length > 0 && (
          <SidebarGroup>
            <SidebarGroupLabel>My Requests</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {myRequestItems.map((item) => (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton asChild>
                      <button
                        onClick={() => handleNavClick(item.tab)}
                        className={`w-full flex items-center ${getNavCls(item.tab)}`}
                      >
                        <item.icon className="mr-2 h-4 w-4" />
                        {!collapsed && <span>{item.title}</span>}
                      </button>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
      </SidebarContent>
    </Sidebar>
  );
}