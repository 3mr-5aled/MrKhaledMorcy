import { logActivity } from "@/lib/activity";
import {
  apiSuccess,
  getAuthSession,
  isAdminSession,
  readBoundedJson,
  REQUEST_BODY_LIMITS,
  withAdminGuard,
} from "@/lib/apiResponse";
import { db } from "@/lib/db";
import { PRIVATE_NO_STORE_HEADERS } from "@/lib/publicQuizCache";
import { isSafeMediaPathOrUrl } from "@/lib/urlSafety";
import { NextResponse } from "next/server";
import { z } from "zod";

const studentSchema = z.object({
  name: z.string().min(1, "اسم الطالب مطلوب").max(150),
  gradeId: z.string().min(1, "الصف الدراسي مطلوب").max(64),
  studentGrade: z.number().int().min(0, "درجة الطالب يجب أن تكون رقم موجب").max(10_000),
  testGrade: z.number().int().min(1, "درجة الاختبار يجب أن تكون أكبر من صفر").max(10_000),
  position: z.enum(["FIRST", "SECOND", "THIRD", "NONE"]).default("NONE"),
  image: z
    .string()
    .max(1_000)
    .refine((val) => !val || isSafeMediaPathOrUrl(val), "رابط الصورة غير صالح")
    .optional()
    .nullable(),
  isVisible: z.boolean().default(true),
});

// Helper function to calculate percentage for sorting
function calculatePercentage(studentGrade: number, testGrade: number): number {
  if (testGrade === 0) return 0;
  return (studentGrade / testGrade) * 100;
}

// Helper function to get position priority for sorting
function getPositionPriority(position: string): number {
  const priorities: Record<string, number> = {
    FIRST: 1,
    SECOND: 2,
    THIRD: 3,
    NONE: 4,
  };
  return priorities[position] || 4;
}

export async function GET(request: Request) {
  try {
    const isAdmin = isAdminSession(await getAuthSession());
    const { searchParams } = new URL(request.url);
    const visibleOnly = searchParams.get("visibleOnly") === "true";
    const gradeId = searchParams.get("gradeId");

    const where: { isVisible?: boolean; gradeId?: string } = {};
    if (!isAdmin || visibleOnly) where.isVisible = true;
    if (gradeId) where.gradeId = gradeId;

    const students = await db.student.findMany({
      where,
      include: {
        grade: {
          select: {
            id: true,
            name: true,
            slug: true,
            stage: true,
            color: true,
          },
        },
      },
    });

    // Sort students: position (FIRST > SECOND > THIRD > NONE),
    // then by percentage (studentGrade/testGrade descending),
    // then by name (alphabetically)
    const sortedStudents = students.sort((a, b) => {
      // Priority 1: Position
      const positionA = getPositionPriority(a.position);
      const positionB = getPositionPriority(b.position);
      if (positionA !== positionB) {
        return positionA - positionB;
      }

      // Priority 2: Percentage (descending)
      const percentageA = calculatePercentage(a.studentGrade, a.testGrade);
      const percentageB = calculatePercentage(b.studentGrade, b.testGrade);
      if (percentageA !== percentageB) {
        return percentageB - percentageA;
      }

      // Priority 3: Name (ascending/alphabetically)
      return a.name.localeCompare(b.name, "ar");
    });

    return NextResponse.json(
      sortedStudents,
      isAdmin ? { headers: PRIVATE_NO_STORE_HEADERS } : undefined,
    );
  } catch (error) {
    console.error("Error fetching students:", error);
    return NextResponse.json(
      { error: "حدث خطأ أثناء جلب الطلاب" },
      { status: 500 },
    );
  }
}

export const POST = withAdminGuard(
  async (request, _ctx, session) => {
    const bodyResult = await readBoundedJson(
      request,
      REQUEST_BODY_LIMITS.adminPayload,
    );
    if (!bodyResult.ok) return bodyResult.response;
    const validatedData = studentSchema.parse(bodyResult.data);

    const student = await db.student.create({
      data: validatedData,
      include: {
        grade: {
          select: {
            id: true,
            name: true,
            slug: true,
            stage: true,
            color: true,
          },
        },
      },
    });

    // Log activity
    await logActivity({
      action: "CREATE",
      entityType: "student",
      entityId: student.id,
      entityName: student.name,
      userId: session.user.id,
    });

    return apiSuccess(student, 201);
  },
  { errorMessage: "حدث خطأ أثناء إضافة الطالب" },
);
