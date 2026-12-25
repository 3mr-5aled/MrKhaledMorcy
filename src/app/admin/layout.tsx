import AdminShell from "@/components/admin/AdminShell";
import { isAdminSession } from "@/lib/apiResponse";
import { authOptions } from "@/lib/auth";
import { Metadata } from "next";
import { getServerSession } from "next-auth/next";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "لوحة التحكم | مستر خالد مرسي",
  description: "لوحة تحكم المعلم لإدارة المحتوى التعليمي",
};

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerSession(authOptions);

  if (!isAdminSession(session)) {
    redirect("/gatekeeper");
  }

  return <AdminShell>{children}</AdminShell>;
}
