import { apiSuccess, withCronGuard } from "@/lib/apiResponse";
import { publishDueContent } from "@/lib/contentPublishing";
import { invalidateQuizPublicCache } from "@/lib/publicQuizCache";

const handlePublishQuizzes = withCronGuard(
  async () => {
    const result = await publishDueContent("quiz");

    if (result.published === 0) {
      return apiSuccess({
        success: true,
        message: "No quizzes to publish",
        published: 0,
        timestamp: result.timestamp,
      });
    }

    invalidateQuizPublicCache(result.items.map((q) => q.id));

    console.log("Published quizzes:", {
      count: result.published,
      quizzes: result.items,
      timestamp: result.timestamp,
    });

    return apiSuccess({
      success: true,
      message: `Published ${result.published} quiz(zes)`,
      published: result.published,
      quizzes: result.items.map((q) => ({ id: q.id, title: q.title })),
      timestamp: result.timestamp,
    });
  },
  { errorMessage: "Failed to publish quizzes" },
);

export const GET = handlePublishQuizzes;
export const POST = handlePublishQuizzes;
