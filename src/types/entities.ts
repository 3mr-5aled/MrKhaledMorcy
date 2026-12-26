/**
 * Shared UI-layer entity types.
 * These represent the shapes returned by the API, not the full Prisma models.
 */

export type Grade = {
  id: string;
  name: string;
  slug?: string;
  stage: string;
  color: string;
  order: number;
  _count?: { units: number; answers?: number; quizzes?: number };
};

export type Unit = {
  id: string;
  name: string;
  slug?: string;
  gradeId: string;
  order: number;
  grade?: Pick<Grade, "id" | "name" | "slug" | "stage" | "color">;
  _count?: { lessons: number; answers?: number; quizzes?: number };
};

export type Lesson = {
  id: string;
  name: string;
  unitId: string;
  order: number;
  unit?: Pick<Unit, "id" | "name" | "gradeId" | "slug"> & {
    grade?: Pick<Grade, "id" | "name" | "slug" | "stage" | "color">;
  };
  _count?: { answers: number; quizzes?: number };
  createdAt?: string;
  updatedAt?: string;
};

export type AnswerType = "PDF" | "IMAGE" | "YOUTUBE" | "DRIVE" | "EXTERNAL_LINK";
export type CategoryType = "LESSON" | "UNIT_EXERCISE" | "EXAM" | "OTHER";
export type AnswerStatus = "DRAFT" | "SCHEDULED" | "PUBLISHED";

export type Answer = {
  id: string;
  title: string;
  description?: string | null;
  type: AnswerType;
  url: string;
  images?: string[];
  thumbnails?: string[];
  externalUrl?: string | null;
  lessonId?: string | null;
  unitId?: string | null;
  gradeId?: string | null;
  categoryType: CategoryType;
  customTitle?: string | null;
  order: number;
  fileSize?: number | null;
  publishAt?: string | null;
  status: AnswerStatus;
  isVisible: boolean;
  createdAt: string;
  updatedAt: string;
  lesson?: Lesson | null;
  unit?: Pick<Unit, "id" | "name" | "slug"> | null;
  grade?: Pick<Grade, "id" | "name" | "slug"> | null;
};

export type AnswerFormData = {
  title: string;
  description: string;
  type: AnswerType;
  url: string;
  images: string[];
  thumbnails: string[];
  externalUrl: string;
  lessonId: string;
  categoryType: CategoryType;
  customTitle: string;
  order: number;
  publishAt: Date | null;
  status: AnswerStatus;
  isVisible: boolean;
};
