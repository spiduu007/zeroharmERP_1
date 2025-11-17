import { useState, useEffect } from "react";
import { Bell, Mail, Tag, Check, Users, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { formatDistanceToNow } from "date-fns";

interface Notification {
  id: number;
  title: string;
  message: string;
  type: string;
  is_read: boolean;
  created_at: string;
}

interface NotificationDropdownProps {
  loginId: number;
  userRole?: string;
}

export const NotificationDropdown = ({ loginId, userRole }: NotificationDropdownProps) => {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const { toast } = useToast();

  const fetchNotifications = async () => {
    try {
      let query = supabase
        .from("tbl_notifications")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(25);

      // For admin users, filter by user_role = 'admin'
      // For other users, filter by login_id
      if (userRole === 'admin') {
        query = query.eq("user_role", "admin");
      } else {
        query = query.eq("login_id", loginId);
      }

      const { data, error } = await query;

      if (error) {
        console.error("Error fetching notifications:", error);
        return;
      }

      setNotifications(data || []);
      setUnreadCount(data?.filter(n => !n.is_read).length || 0);
    } catch (error) {
      console.error("Error fetching notifications:", error);
    }
  };


  const markAllAsRead = async () => {
    try {
      let query = supabase
        .from("tbl_notifications")
        .update({ is_read: true })
        .eq("is_read", false);

      // For admin users, filter by user_role = 'admin'
      // For other users, filter by login_id
      if (userRole === 'admin') {
        query = query.eq("user_role", "admin");
      } else {
        query = query.eq("login_id", loginId);
      }

      const { error } = await query;

      if (error) {
        console.error("Error marking all notifications as read:", error);
        return;
      }

      fetchNotifications();
      toast({
        title: "Success",
        description: "All notifications marked as read",
      });
    } catch (error) {
      console.error("Error marking all notifications as read:", error);
    }
  };

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case "email_change":
      case "email_change_request":
        return <Mail className="w-4 h-4" />;
      case "label_change":
        return <Tag className="w-4 h-4" />;
      case "bdm_creation":
        return <UserPlus className="w-4 h-4" />;
      case "customer_creation":
      case "customer_assignment":
        return <Users className="w-4 h-4" />;
      default:
        return <Bell className="w-4 h-4" />;
    }
  };

  const getNotificationColor = (type: string) => {
    switch (type) {
      case "email_change":
      case "email_change_request":
        return "text-blue-600";
      case "label_change":
        return "text-green-600";
      case "bdm_creation":
        return "text-purple-600";
      case "customer_creation":
      case "customer_assignment":
        return "text-orange-600";
      default:
        return "text-gray-600";
    }
  };

  useEffect(() => {
    if (loginId) {
      fetchNotifications();
      
      // Set up real-time subscription for notifications
      const filter = userRole === 'admin' 
        ? `user_role=eq.admin`
        : `login_id=eq.${loginId}`;
        
      const channel = supabase
        .channel('schema-db-changes')
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'tbl_notifications',
            filter: filter
          },
          () => {
            fetchNotifications(); // Refetch when notifications change
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    }
  }, [loginId]);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button 
          variant="ghost" 
          size="sm" 
          className="relative"
          onClick={() => unreadCount > 0 && markAllAsRead()}
          title={`View notifications ${unreadCount > 0 ? `(${unreadCount} unread)` : ''}`}
        >
          <Bell className="w-5 h-5" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 rounded-full text-[11px] text-white flex items-center justify-center font-medium">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 bg-white shadow-lg border">
        <DropdownMenuLabel className="flex items-center justify-between">
          <span>Notifications</span>
          {unreadCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={markAllAsRead}
              className="text-xs"
              title="Mark all notifications as read"
            >
              Mark all read
            </Button>
          )}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        
        {notifications.length === 0 ? (
          <div className="p-4 text-center text-sm text-gray-500">
            No notifications yet
          </div>
        ) : (
          <div className="max-h-96 overflow-y-auto">
            {notifications.map((notification) => (
              <DropdownMenuItem
                key={notification.id}
                className={`p-3 border-b last:border-b-0 ${
                  !notification.is_read ? "bg-blue-50" : ""
                }`}
              >
                <div className="flex items-start space-x-3 w-full">
                  <div className={`mt-1 ${getNotificationColor(notification.type)}`}>
                    {getNotificationIcon(notification.type)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-medium text-gray-900 truncate">
                        {notification.title}
                      </p>
                      {!notification.is_read && (
                        <Badge variant="secondary" className="ml-2 text-xs">
                          New
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-gray-600 mt-1 line-clamp-2">
                      {notification.message}
                    </p>
                    <p className="text-xs text-gray-400 mt-1">
                      {formatDistanceToNow(new Date(notification.created_at), { addSuffix: true })}
                    </p>
                  </div>
                </div>
              </DropdownMenuItem>
            ))}
          </div>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};