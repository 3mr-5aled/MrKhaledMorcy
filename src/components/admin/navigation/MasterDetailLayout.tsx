"use client";

import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { useState, type ReactNode } from "react";

interface MasterDetailLayoutProps {
  /** Left/Right filter navigation rail (rendered sticky on lg+, collapsible accordion on mobile) */
  rail: ReactNode;
  /** Label shown on mobile collapse toggle bar */
  mobileRailLabel?: string;
  /** Current selected filter badge shown on mobile toggle bar */
  activeScopeLabel?: string;
  /** Main workspace content */
  children: ReactNode;
}

export function MasterDetailLayout({
  rail,
  mobileRailLabel = "تصفية حسب المرحلة",
  activeScopeLabel,
  children,
}: MasterDetailLayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Rail Column: collapsible bar on mobile, sticky rail on lg+ */}
      <div className="lg:col-span-4 xl:col-span-3 lg:sticky lg:top-4 space-y-2.5">
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          className="lg:hidden w-full px-4 py-3 rounded-2xl bg-white border border-gray-200 shadow-xs flex items-center justify-between gap-2 text-right"
        >
          <span className="flex items-center gap-2 text-xs font-extrabold text-[#1A1A1A] min-w-0">
            <SlidersHorizontal className="w-4 h-4 text-[#1B9AAA] flex-shrink-0" />
            <span>{mobileRailLabel}</span>
            {activeScopeLabel && (
              <span className="px-2.5 py-0.5 rounded-full bg-[#1B9AAA]/12 text-[#1B9AAA] truncate">
                {activeScopeLabel}
              </span>
            )}
          </span>
          <ChevronDown
            className={`w-4 h-4 text-gray-500 flex-shrink-0 transition-transform ${
              mobileOpen ? "rotate-180" : ""
            }`}
          />
        </button>

        <div className={mobileOpen ? "block" : "hidden lg:block"}>{rail}</div>
      </div>

      {/* Main Workspace Column */}
      <div className="lg:col-span-8 xl:col-span-9 min-w-0">{children}</div>
    </div>
  );
}
