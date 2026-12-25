import { apiError, apiSuccess } from "@/lib/apiResponse";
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
