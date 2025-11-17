import React from "react";
import { cn } from "@/lib/utils";

interface ResponsiveFormGridProps {
  children: React.ReactNode;
  columns?: 1 | 2 | 3 | 4;
  className?: string;
}

export function ResponsiveFormGrid({ 
  children, 
  columns = 2, 
  className = "" 
}: ResponsiveFormGridProps) {
  const gridClass = {
    1: "grid-cols-1",
    2: "grid-cols-1 sm:grid-cols-2",
    3: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
    4: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4"
  }[columns];

  return (
    <div className={cn(`grid ${gridClass} gap-4`, className)}>
      {children}
    </div>
  );
}

interface ResponsiveFormFieldProps {
  children: React.ReactNode;
  className?: string;
  fullWidth?: boolean;
}

export function ResponsiveFormField({ 
  children, 
  className = "",
  fullWidth = false 
}: ResponsiveFormFieldProps) {
  return (
    <div className={cn(
      "grid gap-2",
      fullWidth && "col-span-full",
      className
    )}>
      {children}
    </div>
  );
}

interface ResponsiveContainerProps {
  children: React.ReactNode;
  className?: string;
  maxWidth?: "sm" | "md" | "lg" | "xl" | "2xl" | "full";
}

export function ResponsiveContainer({ 
  children, 
  className = "",
  maxWidth = "full"
}: ResponsiveContainerProps) {
  const maxWidthClass = {
    sm: "max-w-sm",
    md: "max-w-md", 
    lg: "max-w-lg",
    xl: "max-w-xl",
    "2xl": "max-w-2xl",
    full: "max-w-full"
  }[maxWidth];

  return (
    <div className={cn(
      "w-full mx-auto px-4 sm:px-6 lg:px-8",
      maxWidthClass,
      className
    )}>
      {children}
    </div>
  );
}

interface ResponsiveStackProps {
  children: React.ReactNode;
  spacing?: "sm" | "md" | "lg";
  className?: string;
}

export function ResponsiveStack({ 
  children, 
  spacing = "md",
  className = ""
}: ResponsiveStackProps) {
  const spacingClass = {
    sm: "space-y-2 sm:space-y-3",
    md: "space-y-4 sm:space-y-6", 
    lg: "space-y-6 sm:space-y-8"
  }[spacing];

  return (
    <div className={cn(spacingClass, className)}>
      {children}
    </div>
  );
}