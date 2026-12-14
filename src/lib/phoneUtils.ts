/**
 * Egyptian mobile phone normalization and WhatsApp result-sharing helpers.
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

/**
 * Normalizes an Egyptian mobile number to `01xxxxxxxxx` (11 digits).
 * Accepts Arabic-Indic numerals, spaces/dashes, `+20`, `0020`, or leading `20`.
 * Returns `null` if the input is not a valid Egyptian mobile number.
 */
export function normalizeEgyptianPhone(input: string): string | null {
  if (!input) return null;

  const ascii = input.replace(/[٠-٩۰-۹]/g, (ch) => ARABIC_INDIC_MAP[ch] ?? ch);
  let digits = ascii.replace(/\D/g, "");

  if (digits.startsWith("00200") && digits.length === 15) {
    digits = digits.slice(4);
  } else if (digits.startsWith("0020") && digits.length === 14) {
    digits = "0" + digits.slice(4);
  } else if (digits.startsWith("200") && digits.length === 13) {
    digits = digits.slice(2);
  } else if (digits.startsWith("20") && digits.length === 12) {
    digits = "0" + digits.slice(2);
  }

  if (!/^01[0125]\d{8}$/.test(digits)) {
    return null;
  }

  return digits;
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
