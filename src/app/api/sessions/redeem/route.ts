import {
  apiError,
  apiSuccess,
  handleRouteError,
  readBoundedJson,
  REQUEST_BODY_LIMITS,
} from "@/lib/apiResponse";
import { redeemSessionCode } from "@/lib/sessions";
import { z } from "zod";

const redeemSchema = z.object({
  code: z.string().min(1, "اكتب الكود هنا").max(64, "الكود غير صالح"),
});

export async function POST(request: Request) {
  try {
    const bodyResult = await readBoundedJson(
      request,
      REQUEST_BODY_LIMITS.smallPublic,
    );
    if (!bodyResult.ok) {
      return bodyResult.response;
    }

    const { code } = redeemSchema.parse(bodyResult.data);

    const result = await redeemSessionCode(code);
    if (!result.ok) {
      return apiError(result.error, result.status);
    }

    return apiSuccess(result.data);
  } catch (error) {
    return handleRouteError(error, "حدث خطأ أثناء التحقق من الكود");
  }
}
