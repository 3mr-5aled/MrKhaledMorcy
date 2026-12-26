export interface ScoreTierStyle {
  label: string;
  badgeClass: string;
  scoreClass: string;
  avatarClass: string;
}

export function formatScoreValue(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

export function getScoreTier(
  percentage: number,
  gradingStatus?: string,
): ScoreTierStyle {
  if (gradingStatus === "PENDING_REVIEW") {
    return {
      label: "بانتظار التصحيح",
      badgeClass: "bg-[#FFC43D]/25 text-amber-800 border-[#FFC43D]/50",
      scoreClass: "text-amber-700",
      avatarClass: "bg-[#FFC43D]/25 text-amber-800",
    };
  }
  if (percentage >= 85) {
    return {
      label: "ممتاز",
      badgeClass: "bg-[#06D6A0]/15 text-emerald-700 border-[#06D6A0]/30",
      scoreClass: "text-emerald-700",
      avatarClass: "bg-[#06D6A0]/15 text-emerald-700",
    };
  }
  if (percentage >= 70) {
    return {
      label: "جيد جداً",
      badgeClass: "bg-[#1B9AAA]/12 text-[#1B9AAA] border-[#1B9AAA]/25",
      scoreClass: "text-[#1B9AAA]",
      avatarClass: "bg-[#1B9AAA]/12 text-[#1B9AAA]",
    };
  }
  if (percentage >= 50) {
    return {
      label: "متوسط",
      badgeClass: "bg-[#FFC43D]/20 text-amber-800 border-[#FFC43D]/40",
      scoreClass: "text-amber-700",
      avatarClass: "bg-[#FFC43D]/20 text-amber-800",
    };
  }
  return {
    label: "ضعيف",
    badgeClass: "bg-[#EF476F]/12 text-[#EF476F] border-[#EF476F]/30",
    scoreClass: "text-[#EF476F]",
    avatarClass: "bg-[#EF476F]/12 text-[#EF476F]",
  };
}

export function getNameInitial(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return "ط";
  return trimmed.charAt(0).toUpperCase();
}
