import React from "react";
import { Card, CardContent } from "@/components/ui/card";

interface ResponsiveTableProps {
  children: React.ReactNode;
  className?: string;
}

interface ResponsiveTableRowProps {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}

interface ResponsiveTableCellProps {
  children: React.ReactNode;
  className?: string;
  label?: string; // For mobile view
  hideOnMobile?: boolean;
}

export const ResponsiveTable = ({ children, className = "" }: ResponsiveTableProps) => {
  return (
    <div className={`space-y-4 ${className}`}>
      {children}
    </div>
  );
};

export const ResponsiveTableRow = ({ children, className = "", onClick }: ResponsiveTableRowProps) => {
  return (
    <Card 
      className={`hover:shadow-md transition-shadow animate-fade-in ${onClick ? 'cursor-pointer' : ''} ${className}`}
      onClick={onClick}
    >
      <CardContent className="p-4">
        <div className="hidden lg:grid lg:grid-cols-6 lg:gap-4 lg:items-center">
          {children}
        </div>
        <div className="lg:hidden space-y-3">
          {children}
        </div>
      </CardContent>
    </Card>
  );
};

export const ResponsiveTableCell = ({ 
  children, 
  className = "", 
  label, 
  hideOnMobile = false 
}: ResponsiveTableCellProps) => {
  if (hideOnMobile) {
    return (
      <div className={`hidden lg:block ${className}`}>
        {children}
      </div>
    );
  }

  return (
    <>
      {/* Desktop view */}
      <div className={`hidden lg:block ${className}`}>
        {children}
      </div>
      
      {/* Mobile view */}
      <div className={`lg:hidden flex justify-between items-center py-1 ${className}`}>
        {label && (
          <span className="text-sm font-medium text-gray-600 min-w-0 flex-shrink-0">
            {label}:
          </span>
        )}
        <div className="text-sm text-right flex-1 ml-2 min-w-0">
          {children}
        </div>
      </div>
    </>
  );
};

export const ResponsiveTableHeader = ({ children, className = "" }: ResponsiveTableProps) => {
  return (
    <div className={`hidden lg:grid lg:grid-cols-6 lg:gap-4 lg:items-center p-4 bg-gray-50 rounded-lg font-medium text-gray-700 ${className}`}>
      {children}
    </div>
  );
};

export const ResponsiveTableHeaderCell = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => {
  return (
    <div className={`text-sm font-medium ${className}`}>
      {children}
    </div>
  );
};