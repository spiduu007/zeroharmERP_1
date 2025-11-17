
import { useState, useEffect } from "react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Calendar, DollarSign, Users, Target, UserPlus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

interface ActivityItem {
  id: number;
  type: string;
  user: string;
  action: string;
  time: string;
  icon: any;
  color: string;
}

export const RecentActivity = () => {
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [allActivities, setAllActivities] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  useEffect(() => {
    fetchRecentActivities();
  }, []);

  const fetchRecentActivities = async () => {
    try {
      console.log('Fetching recent activities...');
      const activities: ActivityItem[] = [];

      // Fetch recent BDM additions
      const { data: bdms, error: bdmError } = await supabase
        .from('tbl_bdm_details')
        .select('bdm_name, created_at')
        .eq('status', 1)
        .order('created_at', { ascending: false })
        .limit(10);

      if (!bdmError && bdms) {
        bdms.forEach((bdm, index) => {
          activities.push({
            id: Date.now() + index,
            type: "new_bdm",
            user: bdm.bdm_name || 'Unknown BDM',
            action: "New BDM registered",
            time: getTimeAgo(bdm.created_at),
            icon: Users,
            color: "bg-blue-100 text-blue-600"
          });
        });
      }

      // Fetch recent Coach additions
      const { data: coaches, error: coachError } = await supabase
        .from('tbl_coach_details')
        .select('coach_name, created_at')
        .eq('status', 1)
        .order('created_at', { ascending: false })
        .limit(10);

      if (!coachError && coaches) {
        coaches.forEach((coach, index) => {
          activities.push({
            id: Date.now() + 100 + index,
            type: "new_coach",
            user: coach.coach_name || 'Unknown Coach',
            action: "New Coach registered",
            time: getTimeAgo(coach.created_at),
            icon: Target,
            color: "bg-green-100 text-green-600"
          });
        });
      }

      // Fetch recent Customer additions
      const { data: customers, error: customerError } = await supabase
        .from('tbl_customer')
        .select('customer_name, created_at')
        .eq('status', 1)
        .order('created_at', { ascending: false })
        .limit(10);

      if (!customerError && customers) {
        customers.forEach((customer, index) => {
          activities.push({
            id: Date.now() + 200 + index,
            type: "new_customer",
            user: customer.customer_name || 'Unknown Customer',
            action: "New customer added",
            time: getTimeAgo(customer.created_at),
            icon: UserPlus,
            color: "bg-purple-100 text-purple-600"
          });
        });
      }

      // Sort activities by creation time (most recent first)
      activities.sort((a, b) => {
        const timeA = parseTimeAgo(a.time);
        const timeB = parseTimeAgo(b.time);
        return timeA - timeB;
      });

      // Store all activities and show only first 3
      setAllActivities(activities);
      setActivities(activities.slice(0, 3));
      setLoading(false);
    } catch (error) {
      console.error('Error fetching recent activities:', error);
      // Fallback to static activities if there's an error
      setActivities([
        {
          id: 1,
          type: "system",
          user: "System",
          action: "Dashboard initialized",
          time: "Just now",
          icon: Users,
          color: "bg-gray-100 text-gray-600"
        }
      ]);
      setAllActivities([]);
      setLoading(false);
    }
  };

  const getTimeAgo = (dateString: string) => {
    const now = new Date();
    const createdAt = new Date(dateString);
    const diffInMinutes = Math.floor((now.getTime() - createdAt.getTime()) / (1000 * 60));

    if (diffInMinutes < 1) return "Just now";
    if (diffInMinutes < 60) return `${diffInMinutes} minute${diffInMinutes > 1 ? 's' : ''} ago`;
    
    const diffInHours = Math.floor(diffInMinutes / 60);
    if (diffInHours < 24) return `${diffInHours} hour${diffInHours > 1 ? 's' : ''} ago`;
    
    const diffInDays = Math.floor(diffInHours / 24);
    return `${diffInDays} day${diffInDays > 1 ? 's' : ''} ago`;
  };

  const parseTimeAgo = (timeString: string) => {
    if (timeString === "Just now") return 0;
    
    const match = timeString.match(/(\d+)\s+(minute|hour|day)/);
    if (!match) return 0;
    
    const value = parseInt(match[1]);
    const unit = match[2];
    
    if (unit === "minute") return value;
    if (unit === "hour") return value * 60;
    if (unit === "day") return value * 60 * 24;
    
    return 0;
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="animate-pulse space-y-4">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="flex items-center space-x-4 p-3">
              <div className="w-8 h-8 bg-gray-200 rounded-full"></div>
              <div className="flex-1 space-y-2">
                <div className="h-4 bg-gray-200 rounded w-3/4"></div>
                <div className="h-3 bg-gray-200 rounded w-1/2"></div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {activities.length === 0 ? (
        <div className="text-center py-8 text-gray-500">
          <Users className="w-8 h-8 mx-auto mb-2 text-gray-400" />
          <p>No recent activities</p>
        </div>
      ) : (
        <>
          {activities.map((activity) => {
            const IconComponent = activity.icon;
            return (
              <div key={activity.id} className="flex items-center space-x-4 p-3 hover:bg-gray-50 rounded-lg transition-colors">
                <div className={`p-2 rounded-full ${activity.color}`}>
                  <IconComponent className="w-4 h-4" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center space-x-2">
                    <span className="font-medium text-gray-900">{activity.user}</span>
                    <Badge variant="secondary" className="text-xs">
                      {activity.type.replace('_', ' ')}
                    </Badge>
                  </div>
                  <p className="text-sm text-gray-600">{activity.action}</p>
                  <p className="text-xs text-gray-500 flex items-center mt-1">
                    <Calendar className="w-3 h-3 mr-1" />
                    {activity.time}
                  </p>
                </div>
              </div>
            );
          })}
          
          {allActivities.length > 3 && (
            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
              <DialogTrigger asChild>
                <Button variant="outline" className="w-full mt-4">
                  View All Activities ({allActivities.length})
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>All Recent Activities</DialogTitle>
                  <DialogDescription>
                    Complete list of recent activities in the system
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 mt-4">
                  {allActivities.map((activity) => {
                    const IconComponent = activity.icon;
                    return (
                      <div key={activity.id} className="flex items-center space-x-4 p-3 hover:bg-gray-50 rounded-lg transition-colors">
                        <div className={`p-2 rounded-full ${activity.color}`}>
                          <IconComponent className="w-4 h-4" />
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center space-x-2">
                            <span className="font-medium text-gray-900">{activity.user}</span>
                            <Badge variant="secondary" className="text-xs">
                              {activity.type.replace('_', ' ')}
                            </Badge>
                          </div>
                          <p className="text-sm text-gray-600">{activity.action}</p>
                          <p className="text-xs text-gray-500 flex items-center mt-1">
                            <Calendar className="w-3 h-3 mr-1" />
                            {activity.time}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </DialogContent>
            </Dialog>
          )}
        </>
      )}
    </div>
  );
};
