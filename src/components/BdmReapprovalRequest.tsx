import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface BdmReapprovalRequestProps {
  userRole?: string;
  currentLoginId?: number;
}

export const BdmReapprovalRequest = ({ userRole, currentLoginId }: BdmReapprovalRequestProps) => {
  return (
    <Card>
      <CardHeader>
        <CardTitle>BDM Reapproval Requests</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-muted-foreground">BDM reapproval requests will be displayed here.</p>
      </CardContent>
    </Card>
  );
};
