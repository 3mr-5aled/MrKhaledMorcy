import { apiError, apiSuccess, withAdminGuard } from "@/lib/apiResponse";
import { formatEgyptDate } from "@/lib/dateUtils";
import { db } from "@/lib/db";
import { createExcelBuffer } from "@/lib/excelExport";
import { PRIVATE_NO_STORE_HEADERS } from "@/lib/publicQuizCache";
import { getLiveSessionStatus, getSessionAnalytics } from "@/lib/sessions";
import { NextResponse } from "next/server";

export const GET = withAdminGuard<{ params: Promise<{ id: string }> }>(
  async (request, { params }) => {
    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const format = searchParams.get("format");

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
    const formattedDateTime = formatEgyptDate(liveSession.sessionDateTime);
    const formattedCodes = liveSession.codes.map((code) => ({
      code: code.code,
      isRedeemed: code.isRedeemed,
      redeemedAt: code.redeemedAt ? formatEgyptDate(code.redeemedAt) : "",
      enteredAt: code.attendance?.enteredAt
        ? formatEgyptDate(code.attendance.enteredAt)
        : "",
    }));

    if (format === "codes-xlsx") {
      const buffer = await createExcelBuffer([
        {
          name: "Summary",
          rows: [
            ["Session", liveSession.title],
            ["Grade", liveSession.grade.name],
            ["Date", formattedDateTime],
            ["Generated Codes", analytics.totalGenerated],
            ["Redeemed Codes", analytics.redeemedCodes],
            ["Unused Codes", analytics.unusedCodes],
            ["Attendance Rate", `${analytics.attendanceRate}%`],
          ],
        },
        {
          name: "Codes",
          columns: [
            { header: "Code", key: "code", width: 24 },
            { header: "Redeemed", key: "redeemed", width: 14 },
            { header: "Redeemed At", key: "redeemedAt", width: 26 },
            { header: "Entered At", key: "enteredAt", width: 26 },
          ],
          rows: formattedCodes.map((item) => ({
            code: item.code,
            redeemed: item.isRedeemed ? "Yes" : "No",
            redeemedAt: item.redeemedAt,
            enteredAt: item.enteredAt,
          })),
        },
      ]);

      const safeFilename = encodeURIComponent(`${liveSession.title}-codes.xlsx`);
      return new NextResponse(new Uint8Array(buffer), {
        status: 200,
        headers: {
          ...PRIVATE_NO_STORE_HEADERS,
          "Content-Type":
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": `attachment; filename*=UTF-8''${safeFilename}`,
        },
      });
    }

    if (format === "attendance-xlsx") {
      const buffer = await createExcelBuffer([
        {
          name: "Attendance Sheet",
          columns: [
            { header: "Serial Number", key: "serial", width: 15 },
            { header: "Name", key: "name", width: 35 },
            { header: "Session Code", key: "code", width: 25 },
          ],
          rows: formattedCodes.map((item, index) => ({
            serial: index + 1,
            name: "",
            code: item.code,
          })),
        },
      ]);

      const safeFilename = encodeURIComponent(
        `${liveSession.title}-attendance-sheet.xlsx`,
      );
      return new NextResponse(new Uint8Array(buffer), {
        status: 200,
        headers: {
          ...PRIVATE_NO_STORE_HEADERS,
          "Content-Type":
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": `attachment; filename*=UTF-8''${safeFilename}`,
        },
      });
    }

    return apiSuccess(
      {
        session: {
          title: liveSession.title,
          description: liveSession.description,
          grade: liveSession.grade.name,
          sessionDateTime: formattedDateTime,
          durationMinutes: liveSession.durationMinutes,
          status: getLiveSessionStatus(
            liveSession.sessionDateTime,
            liveSession.durationMinutes,
          ),
        },
        analytics,
        codes: formattedCodes,
      },
      200,
      PRIVATE_NO_STORE_HEADERS,
    );
  },
  { errorMessage: "حدث خطأ أثناء تصدير بيانات الحصة" },
);
