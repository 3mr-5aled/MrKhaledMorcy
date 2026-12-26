import { db } from "./db";

export type ActivityAction =
  | "CREATE"
  | "UPDATE"
  | "DELETE"
  | "SCHEDULE"
  | "PUBLISH"
  | "RESCHEDULE";
export type EntityType =
  | "grade"
  | "unit"
  | "lesson"
  | "answer"
  | "quiz"
  | "quiz_attempt"
  | "quiz_participant"
  | "session"
  | "student"
  | "file"
  | "mcp_connection";

interface LogActivityParams {
  action: ActivityAction;
  entityType: EntityType;
  entityId?: string;
  entityName: string;
  userId: string;
  metadata?: Record<string, unknown>;
}

export async function logActivity({
  action,
  entityType,
  entityId,
  entityName,
  userId,
}: LogActivityParams) {
  try {
    await db.activity.create({
      data: {
        action,
        entityType,
        entityId,
        entityName,
        userId,
      },
    });
  } catch (error) {
    console.error("Failed to log activity:", error);
    // Don't throw - activity logging should not break the main operation
  }
}

export async function getRecentActivities(limit: number = 10) {
  try {
    return await db.activity.findMany({
      take: limit,
      orderBy: { createdAt: "desc" },
      include: {
        user: {
          select: {
            name: true,
            email: true,
          },
        },
      },
    });
  } catch (error) {
    console.error("Failed to fetch activities:", error);
    return [];
  }
}

export function getActivityMessage(
  action: ActivityAction | string,
  entityType: EntityType | string,
  entityName: string,
): string {
  const entityTypeArabic: Record<EntityType, string> = {
    grade: "المرحلة",
    unit: "الوحدة",
    lesson: "الدرس",
    answer: "الإجابة",
    quiz: "الاختبار",
    quiz_attempt: "محاولة اختبار",
    quiz_participant: "ملف طالب الاختبار",
    session: "الحصة المباشرة",
    student: "طالب لوحة المتصدرين",
    file: "الملف",
    mcp_connection: "اتصال الذكاء الاصطناعي",
  };

  const actionArabic: Record<ActivityAction, string> = {
    CREATE: "أضاف",
    UPDATE: "حدّث",
    DELETE: "حذف",
    SCHEDULE: "جدول",
    PUBLISH: "نشر",
    RESCHEDULE: "أعاد جدولة",
  };

  const actionLabel = actionArabic[action as ActivityAction] ?? action;
  const entityLabel = entityTypeArabic[entityType as EntityType] ?? entityType;

  return `${actionLabel} ${entityLabel} "${entityName}"`;
}
