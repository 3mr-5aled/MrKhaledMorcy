export type QuizMode = "NATIVE" | "GOOGLE_FORM";
export type QuestionType =
  | "SINGLE_CHOICE"
  | "MULTIPLE_CHOICE"
  | "SHORT_ANSWER"
  | "ESSAY";
export type ResultVisibility =
  | "IMMEDIATE_WITH_ANSWERS"
  | "IMMEDIATE_SCORE_ONLY"
  | "AFTER_MANUAL_RELEASE";
export type GradingStatus = "AUTO_GRADED" | "PENDING_REVIEW" | "GRADED";
export type QuizCategoryType = "LESSON" | "UNIT_EXERCISE" | "EXAM" | "OTHER";
export type QuizPublishStatus = "DRAFT" | "SCHEDULED" | "PUBLISHED";

export interface QuizOption {
  id: string;
  text: string;
  imageUrl?: string | null;
}

export interface StoredQuizAnswer {
  selectedOptions: string[];
  textAnswer: string;
}

export interface QuizQuestionDTO {
  id?: string;
  sectionId?: string;
  type: QuestionType;
  prompt: string;
  imageUrl?: string | null;
  needsImage?: boolean;
  imageHint?: string | null;
  points: number;
  options: QuizOption[];
  correctAnswers: string[];
  explanation?: string | null;
  isRequired: boolean;
  order: number;
  maxSelections?: number; // Attached for public responses instead of correctAnswers
}

export interface QuizSectionDTO {
  id?: string;
  title?: string | null;
  description?: string | null;
  passageText?: string | null;
  passageImage?: string | null;
  needsImage?: boolean;
  imageHint?: string | null;
  order: number;
  questions: QuizQuestionDTO[];
}

export interface NativeQuizDTO {
  id: string;
  title: string;
  description?: string | null;
  mode: QuizMode;
  googleFormUrl?: string | null;
  lessonId?: string | null;
  unitId?: string | null;
  gradeId?: string | null;
  categoryType: QuizCategoryType;
  customTitle?: string | null;
  duration?: number | null;
  order: number;
  resultVisibility: ResultVisibility;
  maxAttempts: number;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  totalPoints: number;
  publishAt?: string | null;
  status: QuizPublishStatus;
  isVisible: boolean;
  createdAt?: string;
  updatedAt?: string;
  lesson?: {
    id: string;
    name: string;
    unitId: string;
    unit: {
      id: string;
      name: string;
      gradeId: string;
      grade: {
        id: string;
        name: string;
      };
    };
  } | null;
  unit?: {
    id: string;
    name: string;
    gradeId: string;
    grade?: {
      id: string;
      name: string;
    };
  } | null;
  grade?: {
    id: string;
    name: string;
  } | null;
  sections: QuizSectionDTO[];
  _count?: {
    questions: number;
    attempts: number;
  };
  pendingReviewCount?: number;
}

export interface AttemptAnswerReviewDTO {
  id: string;
  questionId: string | null;
  prompt: string;
  type: QuestionType;
  imageUrl?: string | null;
  options: QuizOption[];
  selectedOptions: string[];
  textAnswer?: string | null;
  isCorrect?: boolean | null;
  pointsAwarded: number;
  maxPoints: number;
  isManuallyGraded: boolean;
  feedback?: string | null;
  correctAnswers?: string[];
  explanation?: string | null;
}

export interface PublicAttemptResultDTO {
  attemptId: string;
  quizId: string;
  quizTitle: string;
  attemptNumber: number;
  submittedAt: string;
  timeSpentSeconds?: number | null;
  resultVisibility: ResultVisibility;
  gradingStatus: GradingStatus;
  autoScore?: number;
  manualScore?: number;
  totalScore?: number;
  maxScore?: number;
  percentage?: number;
  teacherFeedback?: string | null;
  answers?: AttemptAnswerReviewDTO[];
}

export interface QuizAnalyticsSummary {
  totalAttempts: number;
  uniqueParticipants: number;
  pendingReviews: number;
  averageScore: number;
  averagePercentage: number;
  highestScore: number;
  lowestScore: number;
}

export interface QuestionAccuracyStat {
  questionId: string;
  prompt: string;
  type: QuestionType;
  points: number;
  totalResponses: number;
  correctCount: number;
  accuracyRate: number;
}

export interface QuizAttemptListItem {
  id: string;
  attemptNumber: number;
  startedAt: string;
  submittedAt: string;
  timeSpentSeconds: number | null;
  autoScore: number;
  manualScore: number;
  totalScore: number;
  maxScore: number;
  percentage: number;
  gradingStatus: GradingStatus;
  teacherFeedback: string | null;
  participant: {
    id: string;
    name: string;
    phone: string;
    parentPhone: string | null;
  };
}

export interface ParticipantListItem {
  id: string;
  name: string;
  phone: string;
  parentPhone: string | null;
  grade: { id: string; name: string } | null;
  quizzesTaken: number;
  totalAttempts: number;
  pendingReviewCount?: number;
  averagePercentage: number;
  latestPercentage: number | null;
  latestSubmittedAt: string | null;
  trend: "UP" | "DOWN" | "STABLE";
}
