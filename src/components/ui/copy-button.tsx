import React, { useState } from 'react';
import { Copy, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from '@/hooks/use-toast';

interface CopyButtonProps {
  text: string;
  size?: 'sm' | 'default' | 'lg';
  variant?: 'ghost' | 'outline' | 'default';
  className?: string;
}

export const CopyButton: React.FC<CopyButtonProps> = ({ 
  text, 
  size = 'sm', 
  variant = 'ghost',
  className = '' 
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast({
        title: "Copied!",
        description: `Code "${text}" copied to clipboard`,
      });
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      toast({
        title: "Failed to copy",
        description: "Could not copy code to clipboard",
        variant: "destructive",
      });
    }
  };

  return (
    <Button
      size={size}
      variant={variant}
      onClick={handleCopy}
      className={`ml-1 h-6 w-6 p-0 ${className}`}
      title={`Copy "${text}" to clipboard`}
    >
      {copied ? (
        <Check className="h-3 w-3 text-green-600" />
      ) : (
        <Copy className="h-3 w-3" />
      )}
    </Button>
  );
};

interface CodeWithCopyProps {
  code: string;
  label?: string;
  className?: string;
}

export const CodeWithCopy: React.FC<CodeWithCopyProps> = ({ 
  code, 
  label = "Code", 
  className = "" 
}) => {
  return (
    <div className={`inline-flex items-center gap-1 ${className}`}>
      <span className="font-mono text-sm">{code}</span>
      <CopyButton text={code} />
    </div>
  );
};