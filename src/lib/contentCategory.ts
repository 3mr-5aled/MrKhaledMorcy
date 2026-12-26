export function getContentCategoryLabel(
  category: string,
  customTitle?: string | null,
): string {
  switch (category) {
    case "LESSON":
      return "درس";
    case "UNIT_EXERCISE":
      return "تمارين وحدة";
    case "EXAM":
      return "امتحان";
    case "OTHER":
      return customTitle?.trim() || "أخرى";
    default:
      return category;
  }
}

export function getStudentAnswerCategoryHeading(
  category: string,
  customTitle?: string | null,
): string {
  switch (category) {
    case "LESSON":
      return "إجابات الدروس";
    case "UNIT_EXERCISE":
      return "تمارين على الوحدة";
    case "EXAM":
      return "امتحانات";
    case "OTHER":
      return customTitle?.trim() || "أخرى";
    default:
      return "الإجابات";
  }
}
