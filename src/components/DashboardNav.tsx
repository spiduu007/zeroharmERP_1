import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { User, LogOut, Key } from "lucide-react";
import { UserChangePassword } from "@/components/UserChangePassword";

interface DashboardNavProps {
  userRole: string;
  onProfileClick?: () => void;
  onLogout: () => void;
  userName: string;
  loginId: number;
  superAdminName: string;
  username: string;
}

export const DashboardNav = ({ userRole, onProfileClick, onLogout, userName, loginId, superAdminName, username }: DashboardNavProps) => {
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);
  
  const displayName = userName || username || "User";
  const initials = displayName
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  return (
    <nav className="flex gap-2 items-center">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className="relative h-10 w-10 rounded-full">
            <Avatar className="h-10 w-10">
              <AvatarFallback className="bg-primary text-primary-foreground">
                {initials}
              </AvatarFallback>
            </Avatar>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-56 bg-background z-50" align="end" forceMount>
          <DropdownMenuLabel className="font-normal">
            <div className="flex flex-col space-y-1">
              <p className="text-sm font-medium leading-none">{displayName}</p>
              <p className="text-xs leading-none text-muted-foreground">
                {username}
              </p>
              <p className="text-xs leading-none text-muted-foreground capitalize">
                {userRole}
              </p>
            </div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          {onProfileClick && (
            <DropdownMenuItem onClick={onProfileClick}>
              <User className="mr-2 h-4 w-4" />
              <span>View Profile</span>
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onClick={() => setIsChangePasswordOpen(true)}>
            <Key className="mr-2 h-4 w-4" />
            <span>Change Password</span>
          </DropdownMenuItem>
          <DropdownMenuItem onClick={onLogout}>
            <LogOut className="mr-2 h-4 w-4" />
            <span>Log out</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      
      <UserChangePassword
        open={isChangePasswordOpen}
        onOpenChange={setIsChangePasswordOpen}
        loginId={loginId}
        username={username}
      />
    </nav>
  );
};
