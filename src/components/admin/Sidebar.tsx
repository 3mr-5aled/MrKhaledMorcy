"use client";

import {
  Award,
  BookOpen,
  CheckSquare,
  ChevronDown,
  ClipboardList,
  FolderKanban,
  FolderOpen,
  GraduationCap,
  Home,
  Layers,
  LayoutDashboard,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Sparkles,
  UserCheck,
  Video,
  X,
} from "lucide-react";
import { signOut } from "next-auth/react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ComponentType } from "react";

interface AdminNavItem {
  label: string;
  shortLabel: string;
  href: string;
  icon: ComponentType<{ className?: string }>;
}

const DAILY_ITEMS: readonly AdminNavItem[] = [
  {
    label: "لوحة التحكم",
    shortLabel: "الرئيسية",
    href: "/admin",
    icon: LayoutDashboard,
  },
  {
    label: "الاختبارات",
    shortLabel: "الاختبارات",
    href: "/admin/quizzes",
    icon: ClipboardList,
  },
  {
    label: "الإجابات",
    shortLabel: "الإجابات",
    href: "/admin/answers",
    icon: CheckSquare,
  },
  {
    label: "الحصص المباشرة",
    shortLabel: "الحصص",
    href: "/admin/sessions",
    icon: Video,
  },
];

const STUDENT_ITEMS: readonly AdminNavItem[] = [
  {
    label: "متابعة الطلاب",
    shortLabel: "الطلاب",
    href: "/admin/participants",
    icon: UserCheck,
  },
  {
    label: "المتصدرين",
    shortLabel: "المتصدرين",
    href: "/admin/students",
    icon: Award,
  },
];

const SECONDARY_ITEMS: readonly AdminNavItem[] = [
  {
    label: "المراحل الدراسية",
    shortLabel: "المراحل",
    href: "/admin/grades",
    icon: GraduationCap,
  },
  {
    label: "الوحدات",
    shortLabel: "الوحدات",
    href: "/admin/units",
    icon: Layers,
  },
  {
    label: "الدروس",
    shortLabel: "الدروس",
    href: "/admin/lessons",
    icon: BookOpen,
  },
  {
    label: "إدارة الملفات",
    shortLabel: "الملفات",
    href: "/admin/files",
    icon: FolderOpen,
  },
  {
    label: "ربط الذكاء الاصطناعي (MCP)",
    shortLabel: "ربط AI",
    href: "/admin/mcp",
    icon: Sparkles,
  },
];

function isItemActive(pathname: string, href: string): boolean {
  return href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);
}

interface SidebarProps {
  isCompactRail?: boolean;
  onToggleCompactRail?: () => void;
  onClose?: () => void;
  onNavigate?: () => void;
}

export default function Sidebar({
  isCompactRail = false,
  onToggleCompactRail,
  onClose,
  onNavigate,
}: SidebarProps) {
  const pathname = usePathname() || "/admin";
  const isInSecondaryGroup = SECONDARY_ITEMS.some((item) =>
    isItemActive(pathname, item.href),
  );

  // Collapsed by default unless the teacher is currently on a curriculum/files route
  const [manualSecondaryOpen, setManualSecondaryOpen] = useState<
    boolean | null
  >(null);
  const secondaryOpen = manualSecondaryOpen ?? isInSecondaryGroup;
  const [isSigningOut, setIsSigningOut] = useState(false);

  const handleSignOut = async () => {
    if (isSigningOut) return;
    setIsSigningOut(true);
    try {
      await signOut({ callbackUrl: "/" });
    } catch {
      setIsSigningOut(false);
    }
  };

  const renderTileCard = (item: AdminNavItem, subtle = false) => {
    const Icon = item.icon;
    const active = isItemActive(pathname, item.href);
    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={() => onNavigate?.()}
        aria-current={active ? "page" : undefined}
        title={item.label}
        className={`flex flex-col items-center justify-center gap-1.5 py-2.5 px-2 rounded-2xl border text-center transition-all ${
          active
            ? "bg-gradient-to-br from-[#1B9AAA] to-[#06D6A0] text-white border-transparent shadow-md"
            : subtle
              ? "bg-white text-gray-600 border-gray-200/80 hover:border-[#1B9AAA]/40 hover:text-[#1B9AAA] hover:bg-[#1B9AAA]/5"
              : "bg-gray-50/90 text-gray-700 border-gray-100 hover:border-[#1B9AAA]/40 hover:bg-[#1B9AAA]/5"
        }`}
      >
        <Icon className="w-[19px] h-[19px]" />
        <span className="text-xs font-bold leading-tight">
          {item.shortLabel}
        </span>
      </Link>
    );
  };

  const renderRailIconLink = (item: AdminNavItem, muted = false) => {
    const Icon = item.icon;
    const active = isItemActive(pathname, item.href);
    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={() => onNavigate?.()}
        aria-current={active ? "page" : undefined}
        aria-label={item.label}
        title={item.label}
        className={`group relative flex items-center justify-center p-2.5 rounded-xl transition-all ${
          active
            ? "bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white shadow-sm"
            : muted
              ? "text-gray-500 hover:bg-gray-100 hover:text-gray-800"
              : "text-gray-700 hover:bg-gray-100"
        }`}
      >
        <Icon className="w-[18px] h-[18px]" />
        <span
          role="tooltip"
          className="pointer-events-none opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity absolute left-full ml-2.5 px-2.5 py-1 rounded-lg bg-gray-900 text-white text-xs font-bold whitespace-nowrap shadow-lg z-50"
        >
          {item.label}
        </span>
      </Link>
    );
  };

  return (
    <aside
      aria-label="القائمة الإدارية"
      className="h-full lg:h-screen w-full bg-white border-r border-gray-200 flex flex-col shadow-sm lg:sticky lg:top-0"
    >
      {/* Compact Header */}
      <div
        className={`h-14 border-b border-gray-100 flex items-center flex-shrink-0 ${
          isCompactRail ? "justify-center px-2" : "justify-between px-3.5"
        }`}
      >
        {!isCompactRail && (
          <Link
            href="/admin"
            onClick={() => onNavigate?.()}
            className="flex items-center gap-2.5 min-w-0"
          >
            <Image
              src="/images/logo.png"
              alt="مستر خالد مرسي"
              width={32}
              height={32}
              className="object-contain flex-shrink-0"
            />
            <div className="min-w-0">
              <h2 className="font-bold text-sm text-gray-900 truncate">
                مستر خالد مرسي
              </h2>
              <p className="text-[11px] text-gray-500">لوحة التحكم</p>
            </div>
          </Link>
        )}

        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-gray-500 hover:text-gray-800 hover:bg-gray-100 transition-colors flex-shrink-0"
            title="إغلاق القائمة"
            aria-label="إغلاق القائمة"
          >
            <X className="w-5 h-5" />
          </button>
        ) : onToggleCompactRail ? (
          <button
            type="button"
            onClick={onToggleCompactRail}
            className="p-2 rounded-xl text-gray-500 hover:text-[#1B9AAA] hover:bg-[#1B9AAA]/10 transition-colors flex-shrink-0"
            title={isCompactRail ? "توسيع القائمة" : "تصغير لشريط أيقونات"}
            aria-label={isCompactRail ? "توسيع القائمة" : "تصغير لشريط أيقونات"}
          >
            {isCompactRail ? (
              <PanelLeftOpen className="w-5 h-5" />
            ) : (
              <PanelLeftClose className="w-5 h-5" />
            )}
          </button>
        ) : null}
      </div>

      {/* Navigation */}
      <nav
        className={`flex-1 ${
          isCompactRail
            ? "overflow-visible px-2 py-3 space-y-1.5"
            : "overflow-y-auto px-3 py-3 space-y-3.5"
        }`}
      >
        {isCompactRail ? (
          <>
            <div className="space-y-1">
              {DAILY_ITEMS.map((item) => renderRailIconLink(item))}
              {STUDENT_ITEMS.map((item) => renderRailIconLink(item))}
            </div>
            <div className="pt-1.5 border-t border-gray-100 space-y-1">
              {SECONDARY_ITEMS.map((item) => renderRailIconLink(item, true))}
            </div>
          </>
        ) : (
          <>
            {/* Group 1: Daily Work (2x2) */}
            <div>
              <div className="px-1 mb-1.5 text-[11px] font-bold text-gray-400">
                الشغل اليومي
              </div>
              <div className="grid grid-cols-2 gap-2">
                {DAILY_ITEMS.map((item) => renderTileCard(item))}
              </div>
            </div>

            {/* Group 2: Students (2x1) */}
            <div>
              <div className="px-1 mb-1.5 text-[11px] font-bold text-gray-400">
                الطلاب
              </div>
              <div className="grid grid-cols-2 gap-2">
                {STUDENT_ITEMS.map((item) => renderTileCard(item))}
              </div>
            </div>

            {/* Group 3: Collapsible Curriculum & Files (2x2 when expanded) */}
            <div className="pt-2 border-t border-gray-100">
              <button
                type="button"
                onClick={() => setManualSecondaryOpen(!secondaryOpen)}
                aria-expanded={secondaryOpen}
                aria-controls="admin-secondary-nav"
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold transition-colors ${
                  isInSecondaryGroup
                    ? "bg-[#1B9AAA]/10 text-[#1B9AAA]"
                    : "bg-gray-50 text-gray-600 hover:bg-gray-100"
                }`}
              >
                <span className="flex items-center gap-2">
                  <FolderKanban className="w-4 h-4" />
                  <span>المنهج والملفات</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-white text-gray-500 border border-gray-200">
                    {SECONDARY_ITEMS.length}
                  </span>
                </span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform duration-200 ${
                    secondaryOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {secondaryOpen && (
                <div
                  id="admin-secondary-nav"
                  className="mt-2 p-2 rounded-2xl bg-gray-50/70 border border-gray-100 grid grid-cols-2 gap-2"
                >
                  {SECONDARY_ITEMS.map((item) => renderTileCard(item, true))}
                </div>
              )}
            </div>
          </>
        )}
      </nav>

      {/* Compact Single-Row Footer */}
      <div className="p-2.5 border-t border-gray-100 flex-shrink-0">
        <div
          className={`flex items-center gap-1.5 ${
            isCompactRail ? "flex-col" : ""
          }`}
        >
          <Link
            href="/"
            title="الصفحة الرئيسية للموقع"
            aria-label="الصفحة الرئيسية للموقع"
            className={`flex items-center justify-center gap-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold transition-colors ${
              isCompactRail ? "w-10 h-10" : "flex-1 py-2 px-2"
            }`}
          >
            <Home className="w-4 h-4" />
            {!isCompactRail && <span>الموقع</span>}
          </Link>
          <button
            type="button"
            onClick={handleSignOut}
            disabled={isSigningOut}
            title="تسجيل الخروج"
            aria-label="تسجيل الخروج"
            className={`flex items-center justify-center gap-1.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 text-xs font-bold transition-colors disabled:opacity-50 ${
              isCompactRail ? "w-10 h-10" : "flex-1 py-2 px-2"
            }`}
          >
            <LogOut className="w-4 h-4" />
            {!isCompactRail && (
              <span>{isSigningOut ? "جاري الخروج..." : "خروج"}</span>
            )}
          </button>
        </div>
      </div>
    </aside>
  );
}
