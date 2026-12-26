import PageHeader from "@/components/admin/PageHeader";
import StatsCard from "@/components/admin/StatsCard";
import { getActivityMessage, getRecentActivities } from "@/lib/activity";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import Link from "next/link";
import { Suspense } from "react";
import {
  GraduationCap,
  Layers,
  BookOpen,
  CheckSquare,
  ClipboardList,
  Video,
  FolderOpen,
  Plus,
  UploadCloud,
  Pencil,
  Trash2,
} from "lucide-react";

export const dynamic = "force-dynamic";

type DashboardCountsRow = {
  grades: number;
  units: number;
  lessons: number;
  answers: number;
  quizzes: number;
  sessions: number;
  files: number;
};

async function DashboardStats() {
  let counts: DashboardCountsRow = {
    grades: 0,
    units: 0,
    lessons: 0,
    answers: 0,
    quizzes: 0,
    sessions: 0,
    files: 0,
  };

  try {
    const [row] = await db.$queryRaw<DashboardCountsRow[]>`
      SELECT
        (SELECT COUNT(*)::int FROM "grades") AS "grades",
        (SELECT COUNT(*)::int FROM "units") AS "units",
        (SELECT COUNT(*)::int FROM "lessons") AS "lessons",
        (SELECT COUNT(*)::int FROM "answers") AS "answers",
        (SELECT COUNT(*)::int FROM "quizzes") AS "quizzes",
        (SELECT COUNT(*)::int FROM "live_sessions") AS "sessions",
        (SELECT COUNT(*)::int FROM "files" WHERE "isActive" = true) AS "files"
    `;
    if (row) {
      counts = {
        grades: Number(row.grades ?? 0),
        units: Number(row.units ?? 0),
        lessons: Number(row.lessons ?? 0),
        answers: Number(row.answers ?? 0),
        quizzes: Number(row.quizzes ?? 0),
        sessions: Number(row.sessions ?? 0),
        files: Number(row.files ?? 0),
      };
    }
  } catch (error) {
    console.error("Failed to fetch dashboard stats:", error);
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-7 gap-6 mb-8">
      <StatsCard
        title="المراحل الدراسية"
        value={counts.grades}
        color="#1B9AAA"
        icon={<GraduationCap className="w-7 h-7" />}
      />
      <StatsCard
        title="الوحدات"
        value={counts.units}
        color="#06D6A0"
        icon={<Layers className="w-7 h-7" />}
      />
      <StatsCard
        title="الدروس"
        value={counts.lessons}
        color="#FFC43D"
        icon={<BookOpen className="w-7 h-7" />}
      />
      <StatsCard
        title="الإجابات"
        value={counts.answers}
        color="#EF476F"
        icon={<CheckSquare className="w-7 h-7" />}
      />
      <StatsCard
        title="الاختبارات"
        value={counts.quizzes}
        color="#9B59B6"
        icon={<ClipboardList className="w-7 h-7" />}
      />
      <StatsCard
        title="الحصص المباشرة"
        value={counts.sessions}
        color="#F59E0B"
        icon={<Video className="w-7 h-7" />}
      />
      <StatsCard
        title="الملفات"
        value={counts.files}
        color="#3B82F6"
        icon={<FolderOpen className="w-7 h-7" />}
      />
    </div>
  );
}

function DashboardStatsSkeleton() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-7 gap-6 mb-8 animate-pulse">
      {Array.from({ length: 7 }).map((_, idx) => (
        <div
          key={idx}
          className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 space-y-3"
        >
          <div className="h-10 w-10 rounded-xl bg-gray-200" />
          <div className="h-4 w-20 rounded bg-gray-200/80" />
          <div className="h-7 w-12 rounded bg-gray-200" />
        </div>
      ))}
    </div>
  );
}

async function RecentActivitySection() {
  const recentActivities = await getRecentActivities(10);

  return (
    <div className="mt-8 bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
      <h2 className="text-xl font-bold text-gray-900 mb-4">النشاط الأخير</h2>
      {recentActivities.length === 0 ? (
        <p className="text-gray-500 text-center py-8">
          لا توجد أنشطة حديثة لعرضها
        </p>
      ) : (
        <div className="space-y-3">
          {recentActivities.map((activity) => (
            <div
              key={activity.id}
              className="flex items-start gap-4 p-4 rounded-xl bg-gray-50 hover:bg-gray-100 transition-colors"
            >
              <div
                className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${
                  activity.action === "CREATE"
                    ? "bg-green-100 text-green-600"
                    : activity.action === "UPDATE"
                      ? "bg-blue-100 text-blue-600"
                      : "bg-red-100 text-red-600"
                }`}
              >
                {activity.action === "CREATE" && <Plus className="w-5 h-5" />}
                {activity.action === "UPDATE" && <Pencil className="w-5 h-5" />}
                {activity.action === "DELETE" && <Trash2 className="w-5 h-5" />}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-gray-900 font-medium">
                  {activity.user.name || activity.user.email}{" "}
                  <span className="font-normal">
                    {getActivityMessage(
                      activity.action,
                      activity.entityType,
                      activity.entityName,
                    )}
                  </span>
                </p>
                <p className="text-sm text-gray-500 mt-1">
                  {new Date(activity.createdAt).toLocaleDateString("ar-EG", {
                    year: "numeric",
                    month: "long",
                    day: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function RecentActivitySkeleton() {
  return (
    <div className="mt-8 bg-white rounded-2xl p-6 shadow-sm border border-gray-100 animate-pulse space-y-3">
      <div className="h-6 w-36 rounded-lg bg-gray-200 mb-4" />
      {Array.from({ length: 4 }).map((_, idx) => (
        <div key={idx} className="h-16 rounded-xl bg-gray-100" />
      ))}
    </div>
  );
}

export default async function AdminDashboard() {
  const session = await getServerSession(authOptions);

  return (
    <div>
      <PageHeader
        title={`مرحباً، ${session?.user?.name || "المعلم"}`}
        description="نظرة عامة على المحتوى التعليمي والإحصائيات"
      />

      {/* Statistics Grid (streamed via single SQL count query) */}
      <Suspense fallback={<DashboardStatsSkeleton />}>
        <DashboardStats />
      </Suspense>

      {/* Quick Actions */}
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
        <h2 className="text-xl font-bold text-gray-900 mb-4">إجراءات سريعة</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Link
            href="/admin/grades"
            className="flex items-center gap-4 p-4 rounded-xl bg-gradient-to-r from-[#1B9AAA]/10 to-[#06D6A0]/10 hover:shadow-md transition-all duration-300 group"
          >
            <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-[#1B9AAA] to-[#06D6A0] flex items-center justify-center group-hover:scale-110 transition-transform">
              <Plus className="w-6 h-6 text-white" />
            </div>
            <div>
              <h3 className="font-bold text-gray-900">إضافة مرحلة دراسية</h3>
              <p className="text-sm text-gray-600">إعدادي - ثانوي - جامعي</p>
            </div>
          </Link>

          <Link
            href="/admin/units"
            className="flex items-center gap-4 p-4 rounded-xl bg-gradient-to-r from-[#06D6A0]/10 to-[#FFC43D]/10 hover:shadow-md transition-all duration-300 group"
          >
            <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-[#06D6A0] to-[#FFC43D] flex items-center justify-center group-hover:scale-110 transition-transform">
              <Plus className="w-6 h-6 text-white" />
            </div>
            <div>
              <h3 className="font-bold text-gray-900">إضافة وحدة</h3>
              <p className="text-sm text-gray-600">وحدة جديدة للمنهج</p>
            </div>
          </Link>

          <Link
            href="/admin/answers"
            className="flex items-center gap-4 p-4 rounded-xl bg-gradient-to-r from-[#FFC43D]/10 to-[#EF476F]/10 hover:shadow-md transition-all duration-300 group"
          >
            <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-[#FFC43D] to-[#EF476F] flex items-center justify-center group-hover:scale-110 transition-transform">
              <UploadCloud className="w-6 h-6 text-white" />
            </div>
            <div>
              <h3 className="font-bold text-gray-900">رفع إجابات</h3>
              <p className="text-sm text-gray-600">PDF، صور، أو فيديو</p>
            </div>
          </Link>

          <Link
            href="/admin/files"
            className="flex items-center gap-4 p-4 rounded-xl bg-gradient-to-r from-[#3B82F6]/10 to-[#2563EB]/10 hover:shadow-md transition-all duration-300 group"
          >
            <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-[#3B82F6] to-[#2563EB] flex items-center justify-center group-hover:scale-110 transition-transform">
              <FolderOpen className="w-6 h-6 text-white" />
            </div>
            <div>
              <h3 className="font-bold text-gray-900">إدارة الملفات</h3>
              <p className="text-sm text-gray-600">تتبع وحذف الملفات</p>
            </div>
          </Link>

          <Link
            href="/admin/quizzes"
            className="flex items-center gap-4 p-4 rounded-xl bg-gradient-to-r from-[#9B59B6]/10 to-[#8E44AD]/10 hover:shadow-md transition-all duration-300 group"
          >
            <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-[#9B59B6] to-[#8E44AD] flex items-center justify-center group-hover:scale-110 transition-transform">
              <Plus className="w-6 h-6 text-white" />
            </div>
            <div>
              <h3 className="font-bold text-gray-900">إضافة اختبار</h3>
              <p className="text-sm text-gray-600">اختبارات تفاعلية أو Google Forms</p>
            </div>
          </Link>

          <Link
            href="/admin/sessions"
            className="flex items-center gap-4 p-4 rounded-xl bg-gradient-to-r from-[#FFC43D]/10 to-[#F59E0B]/10 hover:shadow-md transition-all duration-300 group"
          >
            <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-[#FFC43D] to-[#F59E0B] flex items-center justify-center group-hover:scale-110 transition-transform">
              <Plus className="w-6 h-6 text-white" />
            </div>
            <div>
              <h3 className="font-bold text-gray-900">إضافة حصة مباشرة</h3>
              <p className="text-sm text-gray-600">Zoom أو رابط بث مباشر</p>
            </div>
          </Link>
        </div>
      </div>

      {/* Recent Activity (streamed independently) */}
      <Suspense fallback={<RecentActivitySkeleton />}>
        <RecentActivitySection />
      </Suspense>
    </div>
  );
}
