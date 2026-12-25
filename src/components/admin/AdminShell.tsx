"use client";

import Sidebar from "@/components/admin/Sidebar";
import { Menu, PanelRightOpen } from "lucide-react";
import { usePathname } from "next/navigation";
import { useState } from "react";

export default function AdminShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [desktopOpen, setDesktopOpen] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);

  const isFullscreenAdminRoute = Boolean(
    pathname?.match(/^\/admin\/quizzes\/[^\/]+\/preview$/),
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

      {/* Desktop Collapsible Sidebar */}
      <div
        className={`hidden lg:block flex-shrink-0 transition-all duration-200 ${
          desktopOpen ? "w-64" : "w-0 overflow-hidden"
        }`}
      >
        <Sidebar onClose={() => setDesktopOpen(false)} />
      </div>

      {/* Main Content */}
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8">
        {!desktopOpen && (
          <div className="hidden lg:flex mb-4">
            <button
              type="button"
              onClick={() => setDesktopOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 bg-white border border-gray-200 rounded-xl text-sm font-bold text-gray-700 hover:border-[#1B9AAA] hover:text-[#1B9AAA] shadow-sm transition-all"
              title="إظهار القائمة الجانبية"
            >
              <PanelRightOpen className="w-4 h-4" />
              <span>إظهار القائمة</span>
            </button>
          </div>
        )}
        {children}
      </main>
    </div>
  );
}
