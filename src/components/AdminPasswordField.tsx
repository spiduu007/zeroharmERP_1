import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface AdminPasswordFieldProps {
  value: string;
  onChange: (value: string) => void;
  error?: string;
}

export const AdminPasswordField = ({ value, onChange, error }: AdminPasswordFieldProps) => {
  return (
    <div className="space-y-2">
      <Label htmlFor="adminPassword">Admin Password</Label>
      <Input
        id="adminPassword"
        type="password"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Enter admin password"
      />
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
};
