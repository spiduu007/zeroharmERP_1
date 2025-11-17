import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

interface LabelChangeReportProps {
  userRole?: string;
  onBack?: () => void;
}

export const LabelChangeReport = ({ userRole, onBack }: LabelChangeReportProps) => {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Label Change Report</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-muted-foreground">Label change history and reports will be displayed here.</p>
        {onBack && (
          <Button onClick={onBack} className="mt-4">Back</Button>
        )}
      </CardContent>
    </Card>
  );
};
