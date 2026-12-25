/**
 * Egyptian mobile phone normalization, validation, and WhatsApp result-sharing helpers.
 */

const ARABIC_INDIC_MAP: Record<string, string> = {
  "٠": "0",
  "١": "1",
  "٢": "2",
  "٣": "3",
  "٤": "4",
  "٥": "5",
  "٦": "6",
  "٧": "7",
  "٨": "8",
  "٩": "9",
  "۰": "0",
  "۱": "1",
  "۲": "2",
  "۳": "3",
  "۴": "4",
  "۵": "5",
  "۶": "6",
  "۷": "7",
  "۸": "8",
  "۹": "9",
};

export type PhoneValidationReason =
  | "EMPTY"
  | "TOO_SHORT"
  | "TOO_LONG"
  | "INVALID_PREFIX";

export type PhoneValidationResult =
  | { ok: true; normalized: string }
  | {
      ok: false;
      reason: PhoneValidationReason;
      digitCount: number;
      error: string;
    };

function extractLocalEgyptDigits(input: string): string {
  const ascii = input.replace(/[٠-٩۰-۹]/g, (ch) => ARABIC_INDIC_MAP[ch] ?? ch);
  let digits = ascii.replace(/\D/g, "");

  // Normalize international Egypt prefixes (+20 / 0020 / 20) while preserving extra/missing digits
  if (digits.startsWith("00200") && digits.length >= 13) {
    digits = digits.slice(4);
  } else if (digits.startsWith("0020") && digits.length >= 12) {
    digits = "0" + digits.slice(4);
  } else if (digits.startsWith("200") && digits.length >= 11) {
    digits = digits.slice(2);
  } else if (digits.startsWith("201") && digits.length >= 11) {
    digits = "0" + digits.slice(2);
  } else if (digits.startsWith("20") && digits.length === 12) {
    digits = "0" + digits.slice(2);
  }

  return digits;
}

/**
 * Validates and normalizes an Egyptian mobile number (`01[0125]xxxxxxxx`) with
 * specific Arabic messages distinguishing length errors from invalid network prefixes.
 */
export function validateEgyptianPhone(
  input: string,
  fieldLabel = "رقم الموبايل",
): PhoneValidationResult {
  const digits = extractLocalEgyptDigits(input || "");

  if (digits.length === 0) {
    return {
      ok: false,
      reason: "EMPTY",
      digitCount: 0,
      error: `${fieldLabel} مطلوب`,
    };
  }

  if (digits.length > 11) {
    return {
      ok: false,
      reason: "TOO_LONG",
      digitCount: digits.length,
      error: `${fieldLabel} أطول من اللازم (${digits.length} رقماً) — يجب أن يتكون من 11 رقماً فقط`,
    };
  }

  if (digits.length < 11) {
    return {
      ok: false,
      reason: "TOO_SHORT",
      digitCount: digits.length,
      error: `${fieldLabel} ناقص (${digits.length} أرقام فقط) — يجب أن يتكون من 11 رقماً`,
    };
  }

  if (!/^01[0125]\d{8}$/.test(digits)) {
    return {
      ok: false,
      reason: "INVALID_PREFIX",
      digitCount: digits.length,
      error: `${fieldLabel} غير صحيح — يجب أن يبدأ بـ 010 أو 011 أو 012 أو 015`,
    };
  }

  return { ok: true, normalized: digits };
}

/**
 * Normalizes an Egyptian mobile number to `01xxxxxxxxx` (11 digits).
 * Accepts Arabic-Indic numerals, spaces/dashes, `+20`, `0020`, or leading `20`.
 * Returns `null` if the input is not a valid Egyptian mobile number.
 */
export function normalizeEgyptianPhone(input: string): string | null {
  const result = validateEgyptianPhone(input);
  return result.ok ? result.normalized : null;
}

/** Converts a normalized `01xxxxxxxxx` phone number to WhatsApp international format `201xxxxxxxxx`. */
export function toWhatsAppEgyptNumber(normalizedPhone: string): string {
  return normalizedPhone.startsWith("2")
    ? normalizedPhone
    : `2${normalizedPhone}`;
}

/** Builds a pre-filled `https://wa.me/...` URL to share a student's quiz result with the student or parent. */
export function buildResultWhatsAppUrl(params: {
  phone: string;
  studentName: string;
  quizTitle: string;
  totalScore: number;
  maxScore: number;
  percentage: number;
  gradingStatus: string;
  resultsUrl?: string;
}): string {
  const normalized = normalizeEgyptianPhone(params.phone);
  const targetNumber = normalized
    ? toWhatsAppEgyptNumber(normalized)
    : params.phone.replace(/\D/g, "");

  const statusNote =
    params.gradingStatus === "PENDING_REVIEW"
      ? " (مبدئية — في انتظار تصحيح الأسئلة المقالية)"
      : "";

  const lines = [
    `السلام عليكم،`,
    `نتيجة الطالب/ة: *${params.studentName}*`,
    `الاختبار: *${params.quizTitle}*`,
    `الدرجة: *${params.totalScore} / ${params.maxScore}* (${Math.round(params.percentage)}%)${statusNote}`,
  ];

  if (params.resultsUrl) {
    lines.push(`تفاصيل النتيجة: ${params.resultsUrl}`);
  }

  lines.push("مع تحيات مستر خالد مرسي");

  return `https://wa.me/${targetNumber}?text=${encodeURIComponent(lines.join("\n"))}`;
}
