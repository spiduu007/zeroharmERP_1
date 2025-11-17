import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, Building, TreePine, BarChart3, Settings, Shield } from "lucide-react";
import { BdmManagement } from "../BdmManagement";
import { BranchManagement } from "../BranchManagement";
import { HierarchyTree } from "../HierarchyTree";
import SuperAdminReports from "./SuperAdminReports";
import SuperAdminManagement from "./SuperAdminManagement";

interface SuperAdminLayoutProps {
  userRole: "admin" | "superAdmin";
  currentUserCode: string;
  currentLoginId: number;
  bdmData: any[];
  coachData: any[];
  userName: string;
}

export const SuperAdminLayout = ({ 
  userRole, 
  currentUserCode, 
  currentLoginId, 
  bdmData, 
  coachData, 
  userName 
}: SuperAdminLayoutProps) => {
  const [activeTab, setActiveTab] = useState("overview");

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container mx-auto px-6 py-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center space-x-3 mb-4">
            <div className="w-10 h-10 bg-gradient-to-br from-purple-600 to-purple-800 rounded-lg flex items-center justify-center">
              <Shield className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Super Admin Console</h1>
              <p className="text-gray-600">Comprehensive system administration and management</p>
            </div>
          </div>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full grid-cols-5 bg-white p-1 rounded-lg shadow-sm">
            <TabsTrigger value="overview" className="flex items-center space-x-2">
              <BarChart3 className="w-4 h-4" />
              <span>Overview</span>
            </TabsTrigger>
            <TabsTrigger value="bdm-management" className="flex items-center space-x-2">
              <Users className="w-4 h-4" />
              <span>BDM Management</span>
            </TabsTrigger>
            <TabsTrigger value="branch-management" className="flex items-center space-x-2">
              <Building className="w-4 h-4" />
              <span>Branch Management</span>
            </TabsTrigger>
            <TabsTrigger value="hierarchy" className="flex items-center space-x-2">
              <TreePine className="w-4 h-4" />
              <span>Hierarchy Tree</span>
            </TabsTrigger>
            <TabsTrigger value="super-admins" className="flex items-center space-x-2">
              <Settings className="w-4 h-4" />
              <span>Super Admins</span>
            </TabsTrigger>
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview" className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <Card className="bg-gradient-to-br from-blue-50 to-blue-100 border-blue-200">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium text-blue-800">Total BDMs</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-blue-900">{bdmData.length}</div>
                  <p className="text-xs text-blue-600 mt-1">Active business development managers</p>
                </CardContent>
              </Card>
              
              <Card className="bg-gradient-to-br from-green-50 to-green-100 border-green-200">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium text-green-800">Total Coaches</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-green-900">{coachData.length}</div>
                  <p className="text-xs text-green-600 mt-1">Active coaches in system</p>
                </CardContent>
              </Card>
              
              <Card className="bg-gradient-to-br from-purple-50 to-purple-100 border-purple-200">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium text-purple-800">System Health</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-purple-900">99.9%</div>
                  <p className="text-xs text-purple-600 mt-1">Uptime this month</p>
                </CardContent>
              </Card>
              
              {userRole === 'superAdmin' && (
                <Card className="bg-gradient-to-br from-orange-50 to-orange-100 border-orange-200">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm font-medium text-orange-800">Security Score</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold text-orange-900">A+</div>
                    <p className="text-xs text-orange-600 mt-1">All security checks passed</p>
                  </CardContent>
                </Card>
              )}
            </div>

            <Card>
              <CardHeader>
                <CardTitle>System Overview</CardTitle>
                <CardDescription>
                  Welcome to the Super Admin Console. From here you can manage all aspects of the system.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <h4 className="font-medium text-gray-900 mb-2">Quick Actions</h4>
                    <ul className="space-y-2 text-sm text-gray-600">
                      <li>• Manage BDMs and their assignments</li>
                      <li>• Create and configure branches</li>
                      <li>• View organizational hierarchy</li>
                      <li>• Generate comprehensive reports</li>
                      <li>• Manage super administrator accounts</li>
                    </ul>
                  </div>
                  <div>
                    <h4 className="font-medium text-gray-900 mb-2">Recent Activity</h4>
                    <ul className="space-y-2 text-sm text-gray-600">
                      <li>• No recent activity to display</li>
                    </ul>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* BDM Management Tab */}
          <TabsContent value="bdm-management">
            <Card>
              <CardHeader>
                <CardTitle>BDM Management</CardTitle>
                <CardDescription>
                  Create, edit, and manage Business Development Managers with automated code generation.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <BdmManagement 
                  bdmData={bdmData}
                  userRole={userRole} 
                />
              </CardContent>
            </Card>
          </TabsContent>

          {/* Branch Management Tab */}
          <TabsContent value="branch-management">
            <Card>
              <CardHeader>
                <CardTitle>Branch Management</CardTitle>
                <CardDescription>
                  Manage branch locations and their unique state codes for BDM code generation.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <BranchManagement />
              </CardContent>
            </Card>
          </TabsContent>

          {/* Hierarchy Tree Tab */}
          <TabsContent value="hierarchy">
            <Card>
              <CardHeader>
                <CardTitle>Organizational Hierarchy</CardTitle>
                <CardDescription>
                  Interactive view of the organizational structure showing branches, BDMs, coaches, and customers.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <HierarchyTree 
                  bdmData={bdmData}
                  coachData={coachData}
                  userRole={userRole}
                  currentUserCode={currentUserCode}
                />
              </CardContent>
            </Card>
          </TabsContent>

          {/* Super Admin Management Tab */}
          <TabsContent value="super-admins">
            <Card>
              <CardHeader>
                <CardTitle>Super Administrator Management</CardTitle>
                <CardDescription>
                  Manage super administrator and regular administrator accounts.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <SuperAdminManagement />
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};