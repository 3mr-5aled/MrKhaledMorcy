import PageHeader from "@/components/admin/PageHeader";
import StatsCard from "@/components/admin/StatsCard";
import { getActivityMessage, getRecentActivities } from "@/lib/activity";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import Link from "next/link";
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
  Trash2 
} from "lucide-react";

export const dynamic = "force-dynamic";

export default async function AdminDashboard() {
  const session = await getServerSession(authOptions);

  // Fetch statistics
  const [
    gradesCount,
    unitsCount,
    lessonsCount,
    answersCount,
    quizzesCount,
    sessionsCount,
    filesCount,
    recentActivities,
  ] = await Promise.all([
    db.grade.count(),
    db.unit.count(),
    db.lesson.count(),
    db.answer.count(),
    db.quiz.count(),
    db.liveSession.count(),
    db.file.count({ where: { isActive: true } }),
    getRecentActivities(10),
  ]);

  return (
    <div>
      <PageHeader
        title={`مرحباً، ${session?.user?.name || "المعلم"}`}
        description="نظرة عامة على المحتوى التعليمي والإحصائيات"
      />

      {/* Statistics Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-7 gap-6 mb-8">
        <StatsCard
          title="المراحل الدراسية"
          value={gradesCount}
          color="#1B9AAA"
          icon={<GraduationCap className="w-7 h-7" />}
        />
        <StatsCard
          title="الوحدات"
          value={unitsCount}
          color="#06D6A0"
          icon={<Layers className="w-7 h-7" />}
        />
        <StatsCard
          title="الدروس"
          value={lessonsCount}
          color="#FFC43D"
          icon={<BookOpen className="w-7 h-7" />}
        />
        <StatsCard
          title="الإجابات"
          value={answersCount}
          color="#EF476F"
          icon={<CheckSquare className="w-7 h-7" />}
        />
        <StatsCard
          title="الاختبارات"
          value={quizzesCount}
          color="#9B59B6"
          icon={<ClipboardList className="w-7 h-7" />}
        />
        <StatsCard
          title="الحصص المباشرة"
          value={sessionsCount}
          color="#F59E0B"
          icon={<Video className="w-7 h-7" />}
        />
        <StatsCard
          title="الملفات"
          value={filesCount}
          color="#3B82F6"
          icon={<FolderOpen className="w-7 h-7" />}
        />
      </div>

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

      {/* Recent Activity */}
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
                  {activity.action === "CREATE" && (
                    <Plus className="w-5 h-5" />
                  )}
                  {activity.action === "UPDATE" && (
                    <Pencil className="w-5 h-5" />
                  )}
                  {activity.action === "DELETE" && (
                    <Trash2 className="w-5 h-5" />
                  )}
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
    </div>
  );
}
