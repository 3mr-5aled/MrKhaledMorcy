"use client";

import Sidebar from "@/components/admin/Sidebar";
import { Menu } from "lucide-react";
import { usePathname } from "next/navigation";
import { useCallback, useState, useSyncExternalStore } from "react";

const MINI_RAIL_STORAGE_KEY = "admin_sidebar_mini_rail";
const MINI_RAIL_CHANGE_EVENT = "admin-sidebar-mini-rail-change";

function subscribeMiniRail(onStoreChange: () => void) {
  const handleStorage = (e: StorageEvent) => {
    if (e.key === MINI_RAIL_STORAGE_KEY) onStoreChange();
  };
  window.addEventListener("storage", handleStorage);
  window.addEventListener(MINI_RAIL_CHANGE_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(MINI_RAIL_CHANGE_EVENT, onStoreChange);
  };
}

function getMiniRailSnapshot(): boolean {
  try {
    return window.localStorage.getItem(MINI_RAIL_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function getMiniRailServerSnapshot(): boolean {
  return false;
}

export default function AdminShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isCompactRail = useSyncExternalStore(
    subscribeMiniRail,
    getMiniRailSnapshot,
    getMiniRailServerSnapshot,
  );

  const toggleCompactRail = useCallback(() => {
    try {
      const next = !getMiniRailSnapshot();
      window.localStorage.setItem(MINI_RAIL_STORAGE_KEY, next ? "1" : "0");
      window.dispatchEvent(new Event(MINI_RAIL_CHANGE_EVENT));
    } catch {
      // Ignore storage quota/private-mode errors
    }
  }, []);

  const isFullscreenAdminRoute = Boolean(
    pathname?.match(/^\/admin\/quizzes\/[^\/]+\/preview$/) ||
      pathname === "/admin/mcp-authorize",
  );

  if (isFullscreenAdminRoute) {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col lg:flex-row-reverse">
      {/* Mobile Top Bar (hidden on lg+) */}
      <header className="lg:hidden sticky top-0 z-30 h-14 bg-white border-b border-gray-200 px-4 flex items-center justify-between shadow-sm">
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="p-2 -mr-2 rounded-xl text-gray-700 hover:bg-gray-100 active:scale-95 transition-all"
          aria-label="فتح القائمة"
        >
          <Menu className="w-6 h-6" />
        </button>
        <div className="text-sm font-bold text-gray-900">
          مستر خالد مرسي — لوحة التحكم
        </div>
        <div className="w-8" />
      </header>

      {/* Mobile Overlay Drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex justify-start">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 h-full w-72 max-w-[85vw] bg-white shadow-2xl">
            <Sidebar
              onClose={() => setMobileOpen(false)}
              onNavigate={() => setMobileOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Desktop Categorized Tile Sidebar / Mini Icon Rail */}
      <div
        className={`hidden lg:block flex-shrink-0 transition-all duration-200 ${
          isCompactRail ? "w-[72px]" : "w-[248px]"
        }`}
      >
        <Sidebar
          isCompactRail={isCompactRail}
          onToggleCompactRail={toggleCompactRail}
        />
      </div>

      {/* Main Content */}
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8">{children}</main>
    </div>
  );
}
