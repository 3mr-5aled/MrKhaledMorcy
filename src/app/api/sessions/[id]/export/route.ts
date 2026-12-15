import { apiError, apiSuccess, withAdminGuard } from "@/lib/apiResponse";
import { formatEgyptDate } from "@/lib/dateUtils";
import { db } from "@/lib/db";
import { getSessionAnalytics, getLiveSessionStatus } from "@/lib/sessions";

export const GET = withAdminGuard<{ params: Promise<{ id: string }> }>(
  async (_request, { params }) => {
    const { id } = await params;

    const liveSession = await db.liveSession.findUnique({
      where: { id },
      include: {
        grade: true,
        codes: {
          orderBy: { createdAt: "asc" },
          include: {
            attendance: true,
          },
        },
      },
    });

    if (!liveSession) {
      return apiError("الحصة المباشرة غير موجودة", 404);
    }

    const redeemed = liveSession.codes.filter((code) => code.isRedeemed).length;
    const analytics = getSessionAnalytics(liveSession.codes.length, redeemed);

    return apiSuccess({
      session: {
        title: liveSession.title,
        description: liveSession.description,
        grade: liveSession.grade.name,
        sessionDateTime: formatEgyptDate(liveSession.sessionDateTime),
        durationMinutes: liveSession.durationMinutes,
        status: getLiveSessionStatus(
          liveSession.sessionDateTime,
          liveSession.durationMinutes,
        ),
      },
      analytics,
      codes: liveSession.codes.map((code) => ({
        code: code.code,
        isRedeemed: code.isRedeemed,
        redeemedAt: code.redeemedAt ? formatEgyptDate(code.redeemedAt) : "",
        enteredAt: code.attendance?.enteredAt
          ? formatEgyptDate(code.attendance.enteredAt)
          : "",
      })),
    });
  },
  { errorMessage: "حدث خطأ أثناء تصدير بيانات الحصة" },
);
