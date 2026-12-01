import * as React from "react";

export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  rounded?: "sm" | "md" | "lg" | "full";
}

const roundedMap = {
  sm: "rounded-[6px]",
  md: "rounded-[10px]",
  lg: "rounded-[14px]",
  full: "rounded-full",
};

/**
 * Khung cho dang tai noi dung (shimmer nhe, khong dung spinner toan trang).
 */
export function Skeleton({
  rounded = "sm",
  className = "",
  ...props
}: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={`animate-desk-skeleton bg-[var(--color-border)]/70 ${roundedMap[rounded]} ${className}`}
      {...props}
    />
  );
}

export function NoteCardSkeleton() {
  return (
    <div className="rounded-[14px] border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
      <Skeleton className="h-5 w-2/3" />
      <div className="mt-3 space-y-2">
        <Skeleton className="h-3.5 w-full" />
        <Skeleton className="h-3.5 w-5/6" />
      </div>
      <div className="mt-5 flex items-center justify-between">
        <Skeleton rounded="full" className="h-5 w-20" />
        <Skeleton className="h-3 w-16" />
      </div>
    </div>
  );
}
