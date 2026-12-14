"use client";

import FloatingWhatsApp from "@/components/FloatingWhatsApp";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import { usePathname } from "next/navigation";

export function ConditionalLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAdminPage =
    pathname?.startsWith("/admin") || pathname?.startsWith("/gatekeeper");
  const isQuizPage =
    Boolean(pathname?.match(/^\/quizzes\/[^\/]+$/)) &&
    pathname !== "/quizzes/results";
  const isMaintenancePage = pathname === "/maintenance";

  return (
    <>
      {!isAdminPage && !isQuizPage && !isMaintenancePage && <Header />}
      <main>{children}</main>
      {!isAdminPage && !isQuizPage && !isMaintenancePage && <Footer />}
      {!isAdminPage && !isQuizPage && !isMaintenancePage && (
        <FloatingWhatsApp />
      )}
    </>
  );
}
