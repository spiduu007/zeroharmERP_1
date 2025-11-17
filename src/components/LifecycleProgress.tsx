
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Calendar, TrendingUp, Users, Target, Award } from "lucide-react";

interface LifecycleEvent {
  date: string;
  event: string;
  status: "completed" | "current" | "upcoming";
  description: string;
}

interface LifecycleProgressProps {
  userType: "BDM" | "Coach";
  userName: string;
  currentLevel: string;
  progress: number;
  events: LifecycleEvent[];
}

export const LifecycleProgress = ({ userType, userName, currentLevel, progress, events }: LifecycleProgressProps) => {
  const getStatusColor = (status: string) => {
    switch (status) {
      case "completed": return "bg-green-100 text-green-800";
      case "current": return "bg-blue-100 text-blue-800";
      case "upcoming": return "bg-gray-100 text-gray-600";
      default: return "bg-gray-100 text-gray-600";
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "completed": return <Award className="w-4 h-4 text-green-600" />;
      case "current": return <TrendingUp className="w-4 h-4 text-blue-600" />;
      case "upcoming": return <Target className="w-4 h-4 text-gray-400" />;
      default: return <Calendar className="w-4 h-4 text-gray-400" />;
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Users className="w-5 h-5" />
          {userType} Lifecycle - {userName}
        </CardTitle>
        <CardDescription>
          Current Level: {currentLevel} • Progress: {progress}%
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span>Overall Progress</span>
            <span>{progress}%</span>
          </div>
          <Progress value={progress} className="h-2" />
        </div>

        <div className="space-y-3">
          <h4 className="font-medium text-sm">Lifecycle Events</h4>
          {events.map((event, index) => (
            <div key={index} className="flex items-start space-x-3 p-3 rounded-lg border">
              <div className="flex-shrink-0 mt-0.5">
                {getStatusIcon(event.status)}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <p className="font-medium text-sm">{event.event}</p>
                  <Badge className={getStatusColor(event.status)} variant="outline">
                    {event.status}
                  </Badge>
                </div>
                <p className="text-xs text-gray-600 mt-1">{event.description}</p>
                <p className="text-xs text-gray-500 mt-1">{event.date}</p>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
};
