"use client";

import { ChevronDown } from "lucide-react";
import { useState, type ReactNode } from "react";

export interface FilterRailSectionProps {
  title: string;
  count?: number;
  icon: ReactNode;
  iconBgColor?: string;
  iconBgClassName?: string;
  headerClassName: string;
  containerClassName?: string;
  collapsible?: boolean;
  defaultCollapsed?: boolean;
  children: ReactNode;
}

export function FilterRailSection({
  title,
  count,
  icon,
  iconBgColor,
  iconBgClassName,
  headerClassName,
  containerClassName = "border-gray-200/90 bg-gray-50/90",
  collapsible = false,
  defaultCollapsed = false,
  children,
}: FilterRailSectionProps) {
  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const isExpanded = !collapsible || !collapsed;

  const headerInner = (
    <>
      <span className="flex items-center gap-2 min-w-0">
        <span
          className={`w-6 h-6 rounded-lg text-white flex items-center justify-center flex-shrink-0 shadow-2xs ${iconBgClassName ?? ""}`}
          style={iconBgColor ? { backgroundColor: iconBgColor } : undefined}
        >
          {icon}
        </span>
        <span className="truncate">{title}</span>
      </span>
      <span className="flex items-center gap-1.5 flex-shrink-0">
        {count !== undefined && (
          <span className="px-2 py-0.5 rounded-full bg-white/80 text-[11px] font-extrabold">
            {count}
          </span>
        )}
        {collapsible && (
          <ChevronDown
            className={`w-4 h-4 transition-transform ${
              collapsed ? "" : "rotate-180"
            }`}
          />
        )}
      </span>
    </>
  );

  return (
    <div
      className={`rounded-2xl border overflow-hidden shadow-2xs ${containerClassName}`}
    >
      {collapsible ? (
        <button
          type="button"
          onClick={() => setCollapsed((prev) => !prev)}
          aria-expanded={isExpanded}
          className={`w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-extrabold transition-colors text-right ${headerClassName} ${
            isExpanded ? "border-b" : ""
          }`}
        >
          {headerInner}
        </button>
      ) : (
        <div
          className={`px-3.5 py-2.5 border-b flex items-center justify-between text-xs font-extrabold ${headerClassName}`}
        >
          {headerInner}
        </div>
      )}

      {isExpanded && <div className="p-2.5 space-y-1.5">{children}</div>}
    </div>
  );
}
