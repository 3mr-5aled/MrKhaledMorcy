import { apiError, apiSuccess } from "@/lib/apiResponse";
import {
  getCachedPublicQuizById,
  PUBLIC_QUIZ_CACHE_HEADERS,
} from "@/lib/publicQuizCache";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!id || id.length > 64) {
    return apiError("الاختبار غير موجود", 404);
  }

  try {
    const quiz = await getCachedPublicQuizById(id);
    if (!quiz) {
      return apiError("الاختبار غير متاح حالياً", 404);
    }

    return apiSuccess(quiz, 200, PUBLIC_QUIZ_CACHE_HEADERS);
  } catch (error) {
    console.error("Error fetching public quiz:", error);
    return apiError("حدث خطأ أثناء جلب الاختبار", 500);
  }
}
