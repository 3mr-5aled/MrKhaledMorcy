"use client";

import { ChevronDown, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

export interface QuickActionItem {
  key: string;
  label: string;
  icon: React.ReactNode;
  onClick?: () => void;
  href?: string;
  download?: boolean;
  disabled?: boolean;
  tone?: "default" | "primary" | "success" | "danger";
}

interface QuickActionsDropdownProps {
  label?: string;
  items: QuickActionItem[];
}

export default function QuickActionsDropdown({
  label = "خيارات سريعة",
  items,
}: QuickActionsDropdownProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const getToneClass = (tone?: QuickActionItem["tone"]) => {
    switch (tone) {
      case "primary":
        return "text-[#1B9AAA] hover:bg-[#1B9AAA]/10 font-bold";
      case "success":
        return "text-emerald-700 hover:bg-[#06D6A0]/15 font-bold";
      case "danger":
        return "text-[#EF476F] hover:bg-[#EF476F]/10 font-semibold";
      default:
        return "text-gray-700 hover:bg-gray-50 font-semibold";
    }
  };

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border-2 border-gray-200 rounded-xl text-sm font-bold text-gray-700 hover:border-[#1B9AAA] hover:text-[#1B9AAA] transition-all"
        aria-expanded={open}
      >
        <SlidersHorizontal className="w-4 h-4 text-[#1B9AAA]" />
        <span>{label}</span>
        <ChevronDown
          className={`w-4 h-4 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div className="absolute left-0 mt-2 w-60 bg-white rounded-2xl shadow-xl border border-gray-100 py-1.5 z-50">
          {items.map((item) => {
            const cls = `w-full min-h-[44px] px-4 py-2.5 text-sm flex items-center gap-3 transition-colors text-right disabled:opacity-50 ${getToneClass(item.tone)}`;

            if (item.href && item.download) {
              return (
                <a
                  key={item.key}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className={cls}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </a>
              );
            }

            if (item.href) {
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className={cls}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </Link>
              );
            }

            return (
              <button
                key={item.key}
                type="button"
                disabled={item.disabled}
                onClick={() => {
                  setOpen(false);
                  item.onClick?.();
                }}
                className={cls}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
