import { apiError, apiSuccess, handleRouteError } from "@/lib/apiResponse";
import { redeemSessionCode } from "@/lib/sessions";
import { z } from "zod";

const redeemSchema = z.object({
  code: z.string().min(1, "اكتب الكود هنا"),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { code } = redeemSchema.parse(body);

    const result = await redeemSessionCode(code);
    if (!result.ok) {
      return apiError(result.error, result.status);
    }

    return apiSuccess(result.data);
  } catch (error) {
    return handleRouteError(error, "حدث خطأ أثناء التحقق من الكود");
  }
}
