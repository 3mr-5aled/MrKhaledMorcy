import { apiSuccess, withCronGuard } from "@/lib/apiResponse";
import { publishDueContent } from "@/lib/contentPublishing";

const handlePublishAnswers = withCronGuard(
  async () => {
    const result = await publishDueContent("answer");

    if (result.published === 0) {
      return apiSuccess({
        success: true,
        message: "No answers to publish",
        published: 0,
        timestamp: result.timestamp,
      });
    }

    console.log(`[CRON] Auto-published ${result.published} answers:`, {
      answers: result.items,
      timestamp: result.timestamp,
    });

    return apiSuccess({
      success: true,
      message: `Successfully published ${result.published} answer(s)`,
      published: result.published,
      answers: result.items.map((a) => ({ id: a.id, title: a.title })),
      timestamp: result.timestamp,
    });
  },
  { errorMessage: "Internal server error" },
);

export const GET = handlePublishAnswers;
export const POST = handlePublishAnswers;
