import CollapsibleActivityLog, {
  type DashboardActivityItem,
} from "@/components/admin/dashboard/CollapsibleActivityLog";
import { getActivityMessage, getRecentActivities } from "@/lib/activity";
import { authOptions } from "@/lib/auth";
import { formatEgyptDate } from "@/lib/dateUtils";
import { db } from "@/lib/db";
import { getLiveSessionStatus } from "@/lib/sessions";
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Eye,
  Pencil,
  UploadCloud,
  Users,
  Video,
} from "lucide-react";
import { getServerSession } from "next-auth/next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";

export const dynamic = "force-dynamic";

type DashboardSummaryRow = {
  quizzes: number;
  publishedQuizzes: number;
  sessions: number;
  participants: number;
  attempts: number;
  pendingReviews: number;
};

function formatScoreValue(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function getScoreTier(percentage: number, gradingStatus: string) {
  if (gradingStatus === "PENDING_REVIEW") {
    return {
      label: "بانتظار التصحيح",
      badgeClass: "bg-[#FFC43D]/25 text-amber-800 border-[#FFC43D]/50",
      scoreClass: "text-amber-700",
    };
  }
  if (percentage >= 85) {
    return {
      label: "ممتاز",
      badgeClass: "bg-[#06D6A0]/15 text-emerald-700 border-[#06D6A0]/30",
      scoreClass: "text-emerald-700",
    };
  }
  if (percentage >= 70) {
    return {
      label: "جيد جداً",
      badgeClass: "bg-[#1B9AAA]/12 text-[#1B9AAA] border-[#1B9AAA]/25",
      scoreClass: "text-[#1B9AAA]",
    };
  }
  if (percentage >= 50) {
    return {
      label: "متوسط",
      badgeClass: "bg-[#FFC43D]/20 text-amber-800 border-[#FFC43D]/40",
      scoreClass: "text-amber-700",
    };
  }
  return {
    label: "ضعيف",
    badgeClass: "bg-[#EF476F]/12 text-[#EF476F] border-[#EF476F]/30",
    scoreClass: "text-[#EF476F]",
  };
}

async function DashboardOverview() {
  const now = new Date();

  let counts: DashboardSummaryRow = {
    quizzes: 0,
    publishedQuizzes: 0,
    sessions: 0,
    participants: 0,
    attempts: 0,
    pendingReviews: 0,
  };

  const [countsRows, recentQuizzesRaw, recentAttemptsRaw, upcomingSessionsRaw] =
    await Promise.all([
      db.$queryRaw<DashboardSummaryRow[]>`
        SELECT
          (SELECT COUNT(*)::int FROM "quizzes") AS "quizzes",
          (SELECT COUNT(*)::int FROM "quizzes" WHERE "status" = 'PUBLISHED') AS "publishedQuizzes",
          (SELECT COUNT(*)::int FROM "live_sessions") AS "sessions",
          (SELECT COUNT(*)::int FROM "quiz_participants") AS "participants",
          (SELECT COUNT(*)::int FROM "quiz_attempts") AS "attempts",
          (SELECT COUNT(*)::int FROM "quiz_attempts" WHERE "gradingStatus" = 'PENDING_REVIEW') AS "pendingReviews"
      `,
      db.quiz.findMany({
        take: 6,
        orderBy: { updatedAt: "desc" },
        select: {
          id: true,
          title: true,
          mode: true,
          status: true,
          _count: { select: { questions: true, attempts: true } },
          attempts: {
            select: { participantId: true, gradingStatus: true },
          },
        },
      }),
      db.quizAttempt.findMany({
        take: 6,
        orderBy: { submittedAt: "desc" },
        select: {
          id: true,
          quizId: true,
          totalScore: true,
          maxScore: true,
          percentage: true,
          gradingStatus: true,
          quiz: { select: { title: true } },
          participant: { select: { name: true } },
        },
      }),
      db.liveSession.findMany({
        where: {
          sessionDateTime: {
            gte: new Date(now.getTime() - 4 * 60 * 60 * 1000),
          },
        },
        take: 3,
        orderBy: { sessionDateTime: "asc" },
        select: {
          id: true,
          title: true,
          sessionDateTime: true,
          durationMinutes: true,
        },
      }),
    ]);

  if (countsRows[0]) {
    counts = {
      quizzes: Number(countsRows[0].quizzes ?? 0),
      publishedQuizzes: Number(countsRows[0].publishedQuizzes ?? 0),
      sessions: Number(countsRows[0].sessions ?? 0),
      participants: Number(countsRows[0].participants ?? 0),
      attempts: Number(countsRows[0].attempts ?? 0),
      pendingReviews: Number(countsRows[0].pendingReviews ?? 0),
    };
  }

  const orderedQuizzes = recentQuizzesRaw
    .map((quiz) => ({
      id: quiz.id,
      title: quiz.title,
      mode: quiz.mode,
      status: quiz.status,
      questionCount: quiz._count.questions,
      attemptCount: quiz._count.attempts,
      studentCount: new Set(quiz.attempts.map((a) => a.participantId)).size,
      pendingReviewCount: quiz.attempts.filter(
        (a) => a.gradingStatus === "PENDING_REVIEW",
      ).length,
    }))
    .sort((a, b) => {
      const rank = (status: string) =>
        status === "PUBLISHED" ? 0 : status === "SCHEDULED" ? 1 : 2;
      return rank(a.status) - rank(b.status);
    })
    .slice(0, 5);

  const nextSession =
    upcomingSessionsRaw
      .map((s) => ({
        id: s.id,
        title: s.title,
        formattedDate: formatEgyptDate(s.sessionDateTime, "d MMM • h:mm a"),
        status: getLiveSessionStatus(s.sessionDateTime, s.durationMinutes, now),
      }))
      .find((s) => s.status !== "Finished") ?? null;

  const firstPendingQuiz = orderedQuizzes.find((q) => q.pendingReviewCount > 0);

  return (
    <>
      {/* 4 Clear Icon-First Domain Portals */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Manual Grading */}
        <Link
          href={
            firstPendingQuiz
              ? `/admin/quizzes/${firstPendingQuiz.id}/analytics?tab=grading`
              : "/admin/quizzes"
          }
          className="group relative bg-white rounded-3xl p-5 border border-gray-100 shadow-sm hover:shadow-lg hover:border-[#EF476F]/40 transition-all flex flex-col items-center text-center gap-3"
        >
          {counts.pendingReviews > 0 && (
            <span className="absolute top-3 left-3 min-w-[26px] h-[26px] px-1.5 rounded-full bg-[#EF476F] text-white text-xs font-extrabold flex items-center justify-center shadow-sm">
              {counts.pendingReviews}
            </span>
          )}
          <div className="w-15 h-15 rounded-2xl bg-[#EF476F]/12 text-[#EF476F] flex items-center justify-center group-hover:scale-110 transition-transform">
            <ClipboardCheck className="w-8 h-8" />
          </div>
          <div>
            <p className="font-extrabold text-[#1A1A1A]">التصحيح اليدوي</p>
            <p
              className={`text-xs font-bold mt-0.5 ${
                counts.pendingReviews > 0 ? "text-[#EF476F]" : "text-emerald-700"
              }`}
            >
              {counts.pendingReviews > 0
                ? `${counts.pendingReviews} محاولة بانتظارك`
                : "لا توجد مهام معلّقة ✓"}
            </p>
          </div>
        </Link>

        {/* Live Sessions */}
        <Link
          href="/admin/sessions"
          className="group relative bg-white rounded-3xl p-5 border border-gray-100 shadow-sm hover:shadow-lg hover:border-[#FFC43D] transition-all flex flex-col items-center text-center gap-3"
        >
          {nextSession?.status === "Live" && (
            <span className="absolute top-3 left-3 px-2 py-0.5 rounded-full bg-[#EF476F] text-white text-[10px] font-extrabold animate-pulse">
              مباشر الآن
            </span>
          )}
          <div className="w-15 h-15 rounded-2xl bg-[#FFC43D]/20 text-amber-600 flex items-center justify-center group-hover:scale-110 transition-transform">
            <Video className="w-8 h-8" />
          </div>
          <div className="min-w-0 max-w-full">
            <p className="font-extrabold text-[#1A1A1A]">الحصص المباشرة</p>
            <p className="text-xs font-bold text-amber-700 mt-0.5 truncate">
              {nextSession
                ? nextSession.formattedDate
                : `${counts.sessions} حصص مسجلة`}
            </p>
          </div>
        </Link>

        {/* Quizzes */}
        <Link
          href="/admin/quizzes"
          className="group bg-white rounded-3xl p-5 border border-gray-100 shadow-sm hover:shadow-lg hover:border-[#1B9AAA]/40 transition-all flex flex-col items-center text-center gap-3"
        >
          <div className="w-15 h-15 rounded-2xl bg-[#1B9AAA]/12 text-[#1B9AAA] flex items-center justify-center group-hover:scale-110 transition-transform">
            <ClipboardList className="w-8 h-8" />
          </div>
          <div>
            <p className="font-extrabold text-[#1A1A1A]">الاختبارات</p>
            <p className="text-xs font-bold text-[#1B9AAA] mt-0.5">
              {counts.publishedQuizzes} منشور · {counts.quizzes} إجمالي
            </p>
          </div>
        </Link>

        {/* Students */}
        <Link
          href="/admin/participants"
          className="group bg-white rounded-3xl p-5 border border-gray-100 shadow-sm hover:shadow-lg hover:border-[#06D6A0]/50 transition-all flex flex-col items-center text-center gap-3"
        >
          <div className="w-15 h-15 rounded-2xl bg-[#06D6A0]/15 text-emerald-700 flex items-center justify-center group-hover:scale-110 transition-transform">
            <Users className="w-8 h-8" />
          </div>
          <div>
            <p className="font-extrabold text-[#1A1A1A]">متابعة الطلاب</p>
            <p className="text-xs font-bold text-emerald-700 mt-0.5">
              {counts.participants} طالب · {counts.attempts} محاولة
            </p>
          </div>
        </Link>
      </div>

      {/* 2-Column Practical Workspace: Latest Quizzes + Latest Student Scores */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Latest Published / Active Quizzes (7 cols) */}
        <section className="lg:col-span-7 bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl bg-[#1B9AAA]/12 text-[#1B9AAA] flex items-center justify-center">
                <ClipboardList className="w-5 h-5" />
              </span>
              <h2 className="font-extrabold text-[#1A1A1A]">
                آخر الاختبارات وتفاعل الطلاب
              </h2>
            </div>
            <Link
              href="/admin/quizzes"
              className="text-xs font-bold text-[#1B9AAA] hover:underline"
            >
              عرض الكل ←
            </Link>
          </div>

          {orderedQuizzes.length === 0 ? (
            <div className="p-10 text-center text-sm font-semibold text-gray-400">
              لم يتم إنشاء اختبارات بعد
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {orderedQuizzes.map((quiz) => (
                <div
                  key={quiz.id}
                  className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-gray-50/80 transition-colors"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-extrabold text-sm text-[#1A1A1A] truncate">
                        {quiz.title}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                          quiz.status === "PUBLISHED"
                            ? "bg-[#06D6A0]/15 text-emerald-700"
                            : quiz.status === "SCHEDULED"
                              ? "bg-[#FFC43D]/25 text-amber-800"
                              : "bg-gray-100 text-gray-600"
                        }`}
                      >
                        {quiz.status === "PUBLISHED"
                          ? "منشور"
                          : quiz.status === "SCHEDULED"
                            ? "مجدول"
                            : "مسودة"}
                      </span>
                    </div>

                    <div className="flex items-center flex-wrap gap-2.5 text-xs font-semibold text-gray-500">
                      <span className="inline-flex items-center gap-1 text-[#1B9AAA]">
                        <Users className="w-3.5 h-3.5" />
                        {quiz.studentCount} طالب أجاب
                      </span>
                      <span>•</span>
                      <span>{quiz.attemptCount} محاولة</span>
                      <span>•</span>
                      <span>{quiz.questionCount} سؤال</span>
                      {quiz.pendingReviewCount > 0 && (
                        <Link
                          href={`/admin/quizzes/${quiz.id}/analytics?tab=grading`}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#EF476F]/12 text-[#EF476F] text-[11px] font-extrabold hover:bg-[#EF476F] hover:text-white transition-colors"
                        >
                          <AlertCircle className="w-3 h-3" />
                          {quiz.pendingReviewCount} بانتظار التصحيح
                        </Link>
                      )}
                    </div>
                  </div>

                  {quiz.mode === "NATIVE" && (
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <Link
                        href={`/admin/quizzes/${quiz.id}/analytics`}
                        className="p-2 rounded-xl bg-[#06D6A0]/15 text-emerald-700 hover:bg-[#06D6A0] hover:text-white transition-colors"
                        title="النتائج والتحليلات"
                        aria-label={`نتائج ${quiz.title}`}
                      >
                        <BarChart3 className="w-4 h-4" />
                      </Link>
                      <Link
                        href={`/admin/quizzes/${quiz.id}/preview`}
                        className="p-2 rounded-xl bg-[#FFC43D]/25 text-amber-800 hover:bg-[#FFC43D] transition-colors"
                        title="معاينة الاختبار"
                        aria-label={`معاينة ${quiz.title}`}
                      >
                        <Eye className="w-4 h-4" />
                      </Link>
                      <Link
                        href={`/admin/quizzes/${quiz.id}/edit`}
                        className="p-2 rounded-xl bg-[#1B9AAA]/12 text-[#1B9AAA] hover:bg-[#1B9AAA] hover:text-white transition-colors"
                        title="تعديل الاختبار"
                        aria-label={`تعديل ${quiz.title}`}
                      >
                        <Pencil className="w-4 h-4" />
                      </Link>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Latest Student Scores — Clean Color-Coded List (5 cols) */}
        <section className="lg:col-span-5 bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl bg-[#06D6A0]/15 text-emerald-700 flex items-center justify-center">
                <CheckCircle2 className="w-5 h-5" />
              </span>
              <h2 className="font-extrabold text-[#1A1A1A]">
                أحدث درجات الطلاب
              </h2>
            </div>
            <Link
              href="/admin/participants"
              className="text-xs font-bold text-[#1B9AAA] hover:underline"
            >
              كل الطلاب ←
            </Link>
          </div>

          {recentAttemptsRaw.length === 0 ? (
            <div className="p-10 text-center text-sm font-semibold text-gray-400">
              لا توجد درجات مسجلة حتى الآن
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {recentAttemptsRaw.map((attempt) => {
                const tier = getScoreTier(
                  attempt.percentage,
                  attempt.gradingStatus,
                );
                return (
                  <Link
                    key={attempt.id}
                    href={`/admin/quizzes/${attempt.quizId}/analytics`}
                    className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-gray-50/80 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="font-extrabold text-sm text-[#1A1A1A] truncate">
                        {attempt.participant.name}
                      </p>
                      <p className="text-xs text-gray-500 truncate mt-0.5">
                        {attempt.quiz.title}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 flex-shrink-0">
                      {attempt.gradingStatus !== "PENDING_REVIEW" && (
                        <span
                          dir="ltr"
                          className={`text-sm font-extrabold tabular-nums ${tier.scoreClass}`}
                        >
                          {formatScoreValue(attempt.totalScore)} /{" "}
                          {formatScoreValue(attempt.maxScore)}
                        </span>
                      )}
                      <span
                        className={`px-2.5 py-1 rounded-xl border text-[11px] font-extrabold whitespace-nowrap ${tier.badgeClass}`}
                      >
                        {tier.label}
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </>
  );
}

function DashboardOverviewSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="bg-white rounded-3xl p-5 border border-gray-100 flex flex-col items-center gap-3"
          >
            <div className="w-15 h-15 rounded-2xl bg-gray-200" />
            <div className="h-4 w-24 rounded bg-gray-200" />
            <div className="h-3 w-20 rounded bg-gray-100" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white rounded-3xl border border-gray-100 p-5 space-y-3">
          <div className="h-6 w-48 rounded-lg bg-gray-200" />
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="h-14 rounded-2xl bg-gray-100" />
          ))}
        </div>
        <div className="lg:col-span-5 bg-white rounded-3xl border border-gray-100 p-5 space-y-3">
          <div className="h-6 w-36 rounded-lg bg-gray-200" />
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="h-12 rounded-2xl bg-gray-100" />
          ))}
        </div>
      </div>
    </div>
  );
}

async function RecentActivitySection() {
  const recentActivitiesRaw = await getRecentActivities(10);
  const activities: DashboardActivityItem[] = recentActivitiesRaw.map((act) => ({
    id: act.id,
    action: act.action,
    userName: act.user.name || act.user.email,
    message: getActivityMessage(act.action, act.entityType, act.entityName),
    createdAt: formatEgyptDate(act.createdAt, "d MMM • h:mm a"),
  }));

  return <CollapsibleActivityLog activities={activities} />;
}

function ActivitySectionSkeleton() {
  return (
    <div className="bg-white rounded-3xl border border-gray-100 px-5 py-4 animate-pulse">
      <div className="h-6 w-44 rounded-lg bg-gray-200" />
    </div>
  );
}

export default async function AdminDashboard() {
  const session = await getServerSession(authOptions);
  const teacherName = session?.user?.name || "المعلم";
  const todayEgyptLabel = formatEgyptDate(new Date(), "EEEE، d MMMM yyyy");

  return (
    <div className="space-y-6">
      {/* Instant-paint Brand Welcome Banner (0 DB queries) */}
      <header className="bg-gradient-to-l from-[#1B9AAA]/10 via-white to-[#06D6A0]/10 rounded-3xl border border-gray-100 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 shadow-sm">
        <div className="flex items-center gap-3.5">
          <div className="w-[54px] h-[54px] rounded-full p-[2.5px] bg-gradient-to-tr from-[#1B9AAA] via-[#06D6A0] to-[#FFC43D] flex-shrink-0 shadow-sm">
            <div className="w-full h-full rounded-full bg-white p-[2px] overflow-hidden">
              <Image
                src="/images/profile-picture.png"
                alt="مستر خالد مرسي"
                width={54}
                height={54}
                className="w-full h-full rounded-full object-cover"
                priority
              />
            </div>
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#1A1A1A]">
              مرحباً، {teacherName}
            </h1>
            <p className="text-xs font-bold text-[#1B9AAA] mt-0.5">
              {todayEgyptLabel}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/quizzes/new"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white text-sm font-bold shadow-sm hover:shadow-md transition-all"
          >
            <ClipboardList className="w-4 h-4" />
            <span>اختبار جديد</span>
          </Link>
          <Link
            href="/admin/answers"
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-2xl bg-white border border-gray-200 text-[#1A1A1A] text-sm font-bold hover:border-[#EF476F] hover:text-[#EF476F] transition-colors"
          >
            <UploadCloud className="w-4 h-4 text-[#EF476F]" />
            <span>إجابة جديدة</span>
          </Link>
          <Link
            href="/admin/sessions"
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-2xl bg-white border border-gray-200 text-[#1A1A1A] text-sm font-bold hover:border-[#FFC43D] hover:text-amber-700 transition-colors"
          >
            <Video className="w-4 h-4 text-amber-600" />
            <span>حصة مباشرة</span>
          </Link>
        </div>
      </header>

      {/* Streamed Core Portals + Practical Lists */}
      <Suspense fallback={<DashboardOverviewSkeleton />}>
        <DashboardOverview />
      </Suspense>

      {/* Streamed Collapsible Activity Log */}
      <Suspense fallback={<ActivitySectionSkeleton />}>
        <RecentActivitySection />
      </Suspense>
    </div>
  );
}
