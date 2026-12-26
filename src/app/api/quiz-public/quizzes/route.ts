import { apiError, apiSuccess } from "@/lib/apiResponse";
import { isValidCategoryType } from "@/lib/contentPublishing";
import { isSafeFolderSegment } from "@/lib/mediaLifecycle";
import {
  getCachedPublicQuizList,
  PUBLIC_QUIZ_CACHE_HEADERS,
} from "@/lib/publicQuizCache";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const lessonId = searchParams.get("lessonId");
    const unitId = searchParams.get("unitId");
    const gradeId = searchParams.get("gradeId");
    const categoryType = searchParams.get("categoryType");

    // Reject malformed query parameters before constructing unstable_cache keys
    if (
      (lessonId && !isSafeFolderSegment(lessonId)) ||
      (unitId && !isSafeFolderSegment(unitId)) ||
      (gradeId && !isSafeFolderSegment(gradeId))
    ) {
      return apiError("معرفات التصفية غير صالحة", 400);
    }

    if (categoryType && !isValidCategoryType(categoryType)) {
      return apiError("نوع الفئة غير صالح", 400);
    }

    const quizzes = await getCachedPublicQuizList({
      lessonId,
      unitId,
      gradeId,
      categoryType,
    });

    return apiSuccess(quizzes, 200, PUBLIC_QUIZ_CACHE_HEADERS);
  } catch (error) {
    console.error("Error fetching public quizzes:", error);
    return apiError("حدث خطأ أثناء جلب الاختبارات", 500);
  }
}
