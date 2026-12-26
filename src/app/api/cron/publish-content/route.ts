import { apiSuccess, withCronGuard } from "@/lib/apiResponse";
import { publishDueContent } from "@/lib/contentPublishing";
import { invalidateQuizPublicCache } from "@/lib/publicQuizCache";

/**
 * Combined scheduled content publisher for both Study Answers and Quizzes.
 * Running both in a single schedule keeps Vercel Hobby usage (~3,007 runs/month
 * including daily cleanup) comfortably within the 5,000 scheduled runs/month cap
 * while also working on Pro/Enterprise plans.
 */
const handlePublishContent = withCronGuard(
  async () => {
    const [answersResult, quizzesResult] = await Promise.all([
      publishDueContent("answer"),
      publishDueContent("quiz"),
    ]);

    if (quizzesResult.published > 0) {
      invalidateQuizPublicCache(quizzesResult.items.map((q) => q.id));
    }

    const totalPublished = answersResult.published + quizzesResult.published;

    if (totalPublished > 0) {
      console.log("[CRON] Auto-published scheduled content:", {
        answersPublished: answersResult.published,
        quizzesPublished: quizzesResult.published,
        timestamp: quizzesResult.timestamp,
      });
    }

    return apiSuccess({
      success: true,
      message:
        totalPublished === 0
          ? "No scheduled content due for publishing"
          : `Published ${answersResult.published} answer(s) and ${quizzesResult.published} quiz(zes)`,
      answers: {
        published: answersResult.published,
        items: answersResult.items.map((a) => ({ id: a.id, title: a.title })),
      },
      quizzes: {
        published: quizzesResult.published,
        items: quizzesResult.items.map((q) => ({ id: q.id, title: q.title })),
      },
      timestamp: quizzesResult.timestamp,
    });
  },
  { errorMessage: "Failed to publish scheduled content" },
);

export const GET = handlePublishContent;
export const POST = handlePublishContent;
