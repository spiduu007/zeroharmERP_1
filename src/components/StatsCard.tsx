
import { Card, CardContent } from "@/components/ui/card";
import { LucideIcon, TrendingUp, TrendingDown } from "lucide-react";

interface StatsCardProps {
  title: string;
  value: string;
  change: string;
  icon: LucideIcon;
  trend: "up" | "down";
}

export const StatsCard = ({ title, value, change, icon: Icon, trend }: StatsCardProps) => {
  return (
    <Card className="hover:shadow-md transition-shadow animate-fade-in">
      <CardContent className="p-4 sm:p-6">
        <div className="flex items-center justify-between">
          <div className="min-w-0 flex-1">
            <p className="text-xs sm:text-sm font-medium text-gray-600 truncate">{title}</p>
            <div className="flex items-center space-x-1 sm:space-x-2 mt-2">
              <p className="text-xl sm:text-2xl font-bold text-gray-900 truncate">{value}</p>
              <div className={`flex items-center text-xs sm:text-sm ${trend === 'up' ? 'text-green-600' : 'text-red-600'}`}>
                {trend === 'up' ? (
                  <TrendingUp className="w-3 h-3 sm:w-4 sm:h-4 mr-1" />
                ) : (
                  <TrendingDown className="w-3 h-3 sm:w-4 sm:h-4 mr-1" />
                )}
                <span className="hidden sm:inline">{change}</span>
              </div>
            </div>
          </div>
          <div className={`p-2 sm:p-3 rounded-full flex-shrink-0 ${trend === 'up' ? 'bg-green-100' : 'bg-blue-100'}`}>
            <Icon className={`w-4 h-4 sm:w-6 sm:h-6 ${trend === 'up' ? 'text-green-600' : 'text-blue-600'}`} />
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
