"use client";

import * as React from "react";
import { Drawer } from "@/components/ui";
import { SidebarRail, type SidebarRailProps } from "./SidebarRail";

export interface MobileDrawerProps
  extends Omit<SidebarRailProps, "isMobile" | "collapsed" | "onToggleCollapse"> {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Ngan keo dieu huong truot ngang tren thiet bi di dong (< 768px).
 */
export function MobileDrawer({
  open,
  onOpenChange,
  ...sidebarProps
}: MobileDrawerProps) {
  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      side="left"
      widthClassName="w-[280px]"
    >
      <SidebarRail
        {...sidebarProps}
        isMobile
        onItemNavigate={() => onOpenChange(false)}
      />
    </Drawer>
  );
}
