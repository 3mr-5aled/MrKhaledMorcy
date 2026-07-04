# Codebase Refactoring Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Eliminate duplicated patterns, fix a database connection leak, add proper TypeScript types, and decompose the 88KB admin answers monolith to improve long-term maintainability.

**Architecture:** Seven sequenced tasks ordered by dependency — foundational fixes (Prisma client, TypeScript types) first, shared infrastructure (API helpers, entity types) second, then component-level improvements (CRUD hook, answers page decomposition, icon consolidation). Each task is independently shippable and verifiable.

**Tech Stack:** Next.js 16.1.5, TypeScript 5, Prisma 5.22.0, next-auth 4.24.13, Tailwind CSS 4, lucide-react (already installed), Zod 4

---

## File Map

**Files modified:**
- `src/lib/fileUtils.ts` — remove duplicate PrismaClient, import shared `db`
- `src/types/next-auth.d.ts` — extend Session and JWT with `id` and `role`
- `src/lib/auth.ts` — remove `any` casts in JWT/session callbacks
- `src/app/admin/page.tsx` — remove `session as any`, use lucide-react icons
- `src/app/admin/grades/page.tsx` — use `useCrudPage` hook, import entity types, lucide-react icons
- `src/app/admin/units/page.tsx` — same as grades
- `src/app/admin/lessons/page.tsx` — same as grades
- `src/app/admin/answers/page.tsx` — reduce to ~80 lines of orchestration
- `src/app/api/answers/route.ts` — use shared apiResponse helpers
- `src/app/api/grades/route.ts` — use shared apiResponse helpers
- `src/app/api/units/route.ts` — use shared apiResponse helpers
- `src/app/api/lessons/route.ts` — use shared apiResponse helpers

**Files created:**
- `src/lib/apiResponse.ts` — `apiSuccess`, `apiError`, `apiValidationError`, `getAuthSession`, `unauthorizedResponse`
- `src/types/entities.ts` — shared UI-layer entity types (Grade, Unit, Lesson, Answer, AnswerFormData)
- `src/hooks/useCrudPage.ts` — generic CRUD state hook
- `src/hooks/useAnswers.ts` — answers-specific state, fetch, filter, pagination logic
- `src/components/admin/answers/AnswerForm.tsx` — create/edit modal form
- `src/components/admin/answers/AnswerFilters.tsx` — search + filter bar
- `src/components/admin/answers/AnswerCard.tsx` — single answer card with actions
- `src/components/admin/answers/PreviewModal.tsx` — PDF/image/YouTube preview modal

---

## Task 1: Fix Dual Prisma Client in fileUtils.ts

**Why:** `fileUtils.ts` creates `new PrismaClient()` at load time alongside the singleton in `db.ts`. In Next.js dev, hot-reload creates new connections each time, exhausting the pool. In production it permanently wastes a connection slot.

**Files:** Modify `src/lib/fileUtils.ts`

- [ ] **Step 1: Verify the problem**

  Open `src/lib/fileUtils.ts`. Confirm lines 1-5 contain `new PrismaClient()` assigned to `const prisma`.

- [ ] **Step 2: Replace the duplicate client**

  Replace lines 1-5 with:
  ```typescript
  import { FileType, FileUsage } from "@prisma/client";
  import { db } from "@/lib/db";
  import fs from "fs/promises";
  import path from "path";
  ```

- [ ] **Step 3: Add path-stripping helper after imports**

  ```typescript
  /** Removes a leading "/" from a web path to make it filesystem-relative. */
  function stripLeadingSlash(p: string): string {
    return p.startsWith("/") ? p.substring(1) : p;
  }
  ```

  Replace every occurrence of `filePath.startsWith("/") ? filePath.substring(1) : filePath` with `stripLeadingSlash(filePath)`. Replace `version.path.startsWith("/") ? version.path.substring(1) : version.path` with `stripLeadingSlash(version.path)`.

- [ ] **Step 4: Replace all `prisma.` with `db.`**

  Find-replace in `src/lib/fileUtils.ts`:
  - `prisma.fileVersion.findMany(` → `db.fileVersion.findMany(`
  - `prisma.fileVersion.create(` → `db.fileVersion.create(`
  - `prisma.fileVersion.delete(` → `db.fileVersion.delete(`
  - `prisma.fileVersion.findUnique(` → `db.fileVersion.findUnique(`
  - `prisma.file.findUnique(` → `db.file.findUnique(`
  - `prisma.file.update(` → `db.file.update(`
  - `prisma.file.create(` → `db.file.create(`

  Verify 0 occurrences of `prisma.` remain.

- [ ] **Step 5: Verify**

  ```bash
  npx tsc --noEmit
  ```
  Expected: no new errors.

- [ ] **Step 6: Commit**

  ```bash
  git add src/lib/fileUtils.ts
  git commit -m "fix: use shared db singleton in fileUtils, remove duplicate PrismaClient"
  ```

---

## Task 2: Fix TypeScript Auth Types

**Why:** Every page needing `session.user.id` or `session.user.role` casts with `as any`. The fix: extend the module declarations once so all consumers get proper types.

**Files:** Modify `src/types/next-auth.d.ts`, `src/lib/auth.ts`, `src/app/admin/page.tsx`

- [ ] **Step 1: Replace `src/types/next-auth.d.ts` entirely**

  ```typescript
  import NextAuth, { DefaultSession, DefaultUser } from "next-auth";
  import { JWT as DefaultJWT } from "next-auth/jwt";

  declare module "next-auth" {
    interface Session {
      user: {
        id: string;
        role: string;
      } & DefaultSession["user"];
    }
    interface User extends DefaultUser {
      role: string;
    }
  }

  declare module "next-auth/jwt" {
    interface JWT extends DefaultJWT {
      id: string;
      role: string;
    }
  }
  ```

- [ ] **Step 2: Remove `any` casts from `src/lib/auth.ts` callbacks**

  Replace:
  ```typescript
  async jwt({ token, user }: { token: any; user: any }) {
  async session({ session, token }: { session: any; token: any }) {
  ```
  With (types inferred from module augmentation):
  ```typescript
  async jwt({ token, user }) {
  async session({ session, token }) {
  ```
  Also remove the ` as string` casts on `token.role` and `token.id` assignments.

- [ ] **Step 3: Remove `session as any` in `src/app/admin/page.tsx`**

  Replace:
  ```typescript
  title={`مرحباً، ${(session as any)?.user?.name || "المعلم"}`}
  ```
  With:
  ```typescript
  title={`مرحباً، ${session?.user?.name || "المعلم"}`}
  ```

- [ ] **Step 4: Verify**

  ```bash
  npx tsc --noEmit
  ```
  Expected: no errors. If `user.role` errors as `string | undefined`, use `user.role!` — the `authorize` function guarantees it is set.

- [ ] **Step 5: Commit**

  ```bash
  git add src/types/next-auth.d.ts src/lib/auth.ts src/app/admin/page.tsx
  git commit -m "fix(types): properly augment next-auth Session and JWT, remove as-any casts"
  ```

---

## Task 3: Shared API Response Helpers

**Why:** Every API route duplicates the auth check (3 lines), error response shape, and Zod error handling. One helper file eliminates this and guarantees a consistent response contract.

**Files:** Create `src/lib/apiResponse.ts`. Modify `src/app/api/answers/route.ts`, `grades/route.ts`, `units/route.ts`, `lessons/route.ts`.

- [ ] **Step 1: Create `src/lib/apiResponse.ts`**

  ```typescript
  import { authOptions } from "@/lib/auth";
  import { getServerSession } from "next-auth/next";
  import { NextResponse } from "next/server";
  import type { ZodIssue } from "zod";

  /** Returns a typed 200/201 JSON response. */
  export function apiSuccess<T>(data: T, status: 200 | 201 = 200): NextResponse {
    return NextResponse.json(data, { status });
  }

  /** Returns a JSON error response. */
  export function apiError(
    message: string,
    status: 400 | 401 | 403 | 404 | 409 | 500 = 500,
  ): NextResponse {
    return NextResponse.json({ error: message }, { status });
  }

  /** Returns a 400 response using the first Zod issue message. */
  export function apiValidationError(issues: ZodIssue[]): NextResponse {
    return NextResponse.json(
      { error: issues[0]?.message || "بيانات غير صالحة", details: issues },
      { status: 400 },
    );
  }

  /** Returns the current session or null. Caller checks for null. */
  export async function getAuthSession() {
    return getServerSession(authOptions);
  }

  /** Returns a pre-built 401 Unauthorized response. */
  export function unauthorizedResponse(): NextResponse {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  ```

- [ ] **Step 2: Update `src/app/api/answers/route.ts`**

  Add import:
  ```typescript
  import { apiError, apiSuccess, apiValidationError, getAuthSession, unauthorizedResponse } from "@/lib/apiResponse";
  ```
  Remove: `import { authOptions } from "@/lib/auth";` and `import { getServerSession } from "next-auth/next";`

  In GET handler: `(await getServerSession(authOptions)) as any` → `await getAuthSession()`

  GET returns: `NextResponse.json(answers)` → `apiSuccess(answers)` | error → `apiError("...")`

  In POST handler: auth block → `const session = await getAuthSession(); if (!session?.user?.id) return unauthorizedResponse();`

  POST returns: Zod error → `apiValidationError(error.issues)` | server error → `apiError("...")` | success → `apiSuccess(answer, 201)`

- [ ] **Step 3: Apply same substitutions to grades, units, and lessons routes**

  For each of `src/app/api/grades/route.ts`, `src/app/api/units/route.ts`, `src/app/api/lessons/route.ts`:
  - Add apiResponse import
  - Remove direct getServerSession / authOptions imports
  - Replace session fetch + auth check with `getAuthSession()` + `unauthorizedResponse()`
  - Replace all `NextResponse.json(...)` calls with `apiSuccess(...)`, `apiError(...)`, `apiValidationError(...)`

- [ ] **Step 4: Verify**

  ```bash
  npx tsc --noEmit
  npm run dev
  ```
  Open `http://localhost:3000/admin/grades`. Verify data loads. Check DevTools Network — `/api/grades` returns 200 JSON array.

- [ ] **Step 5: Commit**

  ```bash
  git add src/lib/apiResponse.ts src/app/api/answers/route.ts src/app/api/grades/route.ts src/app/api/units/route.ts src/app/api/lessons/route.ts
  git commit -m "refactor(api): add shared apiResponse helpers, remove duplicated auth checks"
  ```

---

## Task 4: Centralize Entity Types

**Why:** `Grade`, `Unit`, `Lesson` types are defined locally in each admin page. They can drift. One authoritative file fixes this.

**Files:** Create `src/types/entities.ts`. Modify grades, units, lessons pages.

- [ ] **Step 1: Create `src/types/entities.ts`**

  ```typescript
  /** Shared UI-layer entity types — API response shapes, not full Prisma models. */

  export type Grade = {
    id: string;
    name: string;
    stage: string;
    color: string;
    order: number;
    _count?: { units: number };
  };

  export type Unit = {
    id: string;
    name: string;
    gradeId: string;
    order: number;
    grade?: Pick<Grade, "id" | "name">;
    _count?: { lessons: number };
  };

  export type Lesson = {
    id: string;
    name: string;
    unitId: string;
    order: number;
    unit?: Pick<Unit, "id" | "name"> & { grade?: Pick<Grade, "id" | "name"> };
    _count?: { answers: number };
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
    unit?: Pick<Unit, "id" | "name"> | null;
    grade?: Pick<Grade, "id" | "name"> | null;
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
  ```

- [ ] **Step 2: Update `src/app/admin/grades/page.tsx`**

  Remove the local `type Grade = { ... }` block. Add: `import type { Grade } from "@/types/entities";`

- [ ] **Step 3: Update units and lessons pages**

  In `src/app/admin/units/page.tsx`: remove local `Unit` type, add `import type { Unit } from "@/types/entities";`

  In `src/app/admin/lessons/page.tsx`: remove local `Lesson` type, add `import type { Lesson } from "@/types/entities";`

  If any local type had a field missing from `entities.ts`, add that field to `entities.ts`.

- [ ] **Step 4: Verify**

  ```bash
  npx tsc --noEmit
  ```

- [ ] **Step 5: Commit**

  ```bash
  git add src/types/entities.ts src/app/admin/grades/page.tsx src/app/admin/units/page.tsx src/app/admin/lessons/page.tsx
  git commit -m "refactor(types): centralize Grade, Unit, Lesson, Answer entity types"
  ```

---

## Task 5: Extract `useCrudPage` Hook

**Why:** Grades, units, and lessons pages each implement the same ~60-line state machine (fetch, show/hide form, track editing item, confirm delete) — repeated 3 times.

The answers page is intentionally excluded — it has unique multi-step form state, cascading fetches, filter/pagination, and preview/lightbox modals. It gets its own hook in Task 6.

**Files:** Create `src/hooks/useCrudPage.ts`. Modify grades, units, lessons pages.

- [ ] **Step 1: Create `src/hooks/useCrudPage.ts`**

  ```typescript
  "use client";

  import showToast from "@/lib/toast";
  import { Dispatch, SetStateAction, useEffect, useState } from "react";

  export interface CrudItem { id: string; }

  export interface UseCrudPageReturn<T extends CrudItem, F> {
    items: T[];
    isLoading: boolean;
    showForm: boolean;
    editingItem: T | null;
    deleteConfirm: { show: boolean; id: string | null };
    formData: F;
    setFormData: Dispatch<SetStateAction<F>>;
    setShowForm: Dispatch<SetStateAction<boolean>>;
    setEditingItem: Dispatch<SetStateAction<T | null>>;
    setDeleteConfirm: Dispatch<SetStateAction<{ show: boolean; id: string | null }>>;
    fetchItems: () => Promise<void>;
    handleDelete: (id: string) => Promise<void>;
    openCreateForm: () => void;
    closeForm: () => void;
  }

  interface UseCrudPageOptions<F> {
    apiPath: string;
    defaultFormData: F;
    entityLabel: string;
    queryParams?: string;
  }

  export function useCrudPage<T extends CrudItem, F extends object>(
    options: UseCrudPageOptions<F>,
  ): UseCrudPageReturn<T, F> {
    const { apiPath, defaultFormData, entityLabel, queryParams = "" } = options;
    const [items, setItems] = useState<T[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [editingItem, setEditingItem] = useState<T | null>(null);
    const [deleteConfirm, setDeleteConfirm] = useState<{ show: boolean; id: string | null }>({ show: false, id: null });
    const [formData, setFormData] = useState<F>(defaultFormData);

    const fetchItems = async () => {
      try {
        const res = await fetch(`${apiPath}${queryParams}`);
        if (!res.ok) throw new Error();
        setItems(await res.json());
      } catch { showToast.error("حدث خطأ أثناء جلب البيانات"); }
      finally { setIsLoading(false); }
    };

    useEffect(() => { fetchItems(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

    const handleDelete = async (id: string) => {
      try {
        await showToast.promise(
          fetch(`${apiPath}/${id}`, { method: "DELETE" }),
          { loading: "جاري الحذف...", success: `تم حذف ${entityLabel}`, error: `فشل حذف ${entityLabel}` },
        );
        await fetchItems();
        setDeleteConfirm({ show: false, id: null });
      } catch (error) { console.error("Delete error:", error); }
    };

    const openCreateForm = () => { setEditingItem(null); setFormData(defaultFormData); setShowForm(true); };
    const closeForm = () => { setShowForm(false); setEditingItem(null); setFormData(defaultFormData); };

    return { items, isLoading, showForm, editingItem, deleteConfirm, formData, setFormData,
      setShowForm, setEditingItem, setDeleteConfirm, fetchItems, handleDelete, openCreateForm, closeForm };
  }
  ```

- [ ] **Step 2: Refactor `src/app/admin/grades/page.tsx`**

  Replace all state declarations and handler functions at the top of the component with:

  ```typescript
  const {
    items: grades, isLoading, showForm, editingItem: editingGrade, deleteConfirm,
    formData, setFormData, setShowForm, setEditingItem, setDeleteConfirm,
    fetchItems: fetchGrades, handleDelete, openCreateForm, closeForm,
  } = useCrudPage<Grade, GradeFormData>({
    apiPath: "/api/grades",
    defaultFormData: { name: "", stage: "", color: "#1B9AAA", order: 0 },
    entityLabel: "المرحلة",
  });

  const handleEdit = (grade: Grade) => {
    setEditingItem(grade);
    setFormData({ name: grade.name, stage: grade.stage, color: grade.color, order: grade.order });
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const method = editingGrade ? "PUT" : "POST";
      const url = editingGrade ? `/api/grades/${editingGrade.id}` : "/api/grades";
      const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(formData) });
      if (!res.ok) throw new Error();
      showToast.success(editingGrade ? "تم تحديث المرحلة" : "تم إضافة المرحلة");
      closeForm();
      fetchGrades();
    } catch { showToast.error("حدث خطأ"); }
  };
  ```

  In the JSX:
  - PageHeader action button toggle: `onClick={() => showForm ? closeForm() : openCreateForm()}`
  - Replace every inline form-reset object `setFormData({ name: "", ... })` call with `closeForm()`
  - `handleEdit(grade)` and `setDeleteConfirm({ show: true, id: grade.id })` calls stay unchanged

- [ ] **Step 3: Apply the same pattern to units and lessons pages**

  Units:
  ```typescript
  useCrudPage<Unit, UnitFormData>({
    apiPath: "/api/units",
    defaultFormData: { name: "", gradeId: "", order: 0 },
    entityLabel: "الوحدة",
  });
  ```

  Lessons:
  ```typescript
  useCrudPage<Lesson, LessonFormData>({
    apiPath: "/api/lessons",
    defaultFormData: { name: "", unitId: "", order: 0 },
    entityLabel: "الدرس",
  });
  ```

  Apply same JSX substitutions as grades.

- [ ] **Step 4: Verify**

  ```bash
  npx tsc --noEmit
  npm run dev
  ```
  Test `/admin/grades`, `/admin/units`, `/admin/lessons` — create, edit, delete all work with toast messages.

- [ ] **Step 5: Commit**

  ```bash
  git add src/hooks/useCrudPage.ts src/app/admin/grades/page.tsx src/app/admin/units/page.tsx src/app/admin/lessons/page.tsx
  git commit -m "refactor(admin): extract useCrudPage hook, reduce grades/units/lessons page boilerplate"
  ```

---

## Task 6: Decompose `admin/answers/page.tsx`

**Why:** At 1973 lines / 88KB, the answers page contains data fetching, 5+ UI state slices, filter logic, pagination, upload handling, a full form modal, a preview modal, a delete modal, and the card list — all in one component. Any edit requires scrolling past hundreds of irrelevant lines.

The decomposition extracts 4 components and a custom hook, reducing the page to ~80 lines of orchestration.

**Files:**
- Create: `src/hooks/useAnswers.ts`
- Create: `src/components/admin/answers/AnswerFilters.tsx`
- Create: `src/components/admin/answers/AnswerCard.tsx`
- Create: `src/components/admin/answers/AnswerForm.tsx`
- Create: `src/components/admin/answers/PreviewModal.tsx`
- Modify: `src/app/admin/answers/page.tsx`

### Subtask 6a: Create `src/hooks/useAnswers.ts`

- [ ] **Step 1: Mechanically lift all state and handlers from `AdminAnswersPage` into the hook**

  The hook should `export function useAnswers()` and return all state setters and handlers. Copy verbatim all `useState`, `useEffect`, and the following functions from the original page (lines 66–354):
  - `getYouTubeEmbedUrl`
  - `fetchData` (and its useEffect)
  - `handleGradeChange`
  - `handleUnitChange`
  - `handleFileUpload`
  - `resetForm`
  - `handleSubmit`
  - `handleDelete`
  - `handleEdit`
  - `getFilteredAnswers`
  - `getPaginatedAnswers`

  Typed state using types from `@/types/entities`:

  ```typescript
  "use client";
  import showToast from "@/lib/toast";
  import type { Answer, AnswerFormData, AnswerType, Grade, Lesson, Unit } from "@/types/entities";
  import { useEffect, useState } from "react";

  const DEFAULT_FORM: AnswerFormData = {
    title: "", description: "", type: "PDF", url: "", images: [], thumbnails: [],
    externalUrl: "", lessonId: "", categoryType: "LESSON", customTitle: "",
    order: 0, publishAt: null, status: "DRAFT", isVisible: true,
  };

  export type PreviewState = { show: boolean; type: AnswerType | null; url: string; images: string[]; title: string; };
  export type DeleteConfirmState = { show: boolean; id: string | null };
  export type LightboxState = { show: boolean; imagePath: string };
  ```

  After declaring all state with `useState<Answer[]>([])`, `useState<Grade[]>([])`, etc., copy all handlers verbatim. Change any `setFormData({ ...formData, field: v })` to `setFormData((prev) => ({ ...prev, field: v }))` to avoid stale closure bugs.

  The return statement should spread all state values, setters, and handlers.

### Subtask 6b: Create `src/components/admin/answers/AnswerFilters.tsx`

- [ ] **Step 2: Extract the search + filter bar**

  ```typescript
  "use client";
  import { Search } from "lucide-react";

  interface AnswerFiltersProps {
    searchQuery: string; onSearchChange: (v: string) => void;
    filterType: string; onFilterTypeChange: (v: string) => void;
    filterCategory: string; onFilterCategoryChange: (v: string) => void;
    filterStatus: string; onFilterStatusChange: (v: string) => void;
    totalCount: number; filteredCount: number;
  }

  export function AnswerFilters(props: AnswerFiltersProps) {
    const { searchQuery, onSearchChange, filterType, onFilterTypeChange,
      filterCategory, onFilterCategoryChange, filterStatus, onFilterStatusChange,
      totalCount, filteredCount } = props;
    return (
      <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 mb-6 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input type="text" value={searchQuery} onChange={(e) => onSearchChange(e.target.value)}
            placeholder="بحث في الإجابات..."
            className="w-full pr-10 pl-4 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] outline-none" />
        </div>
        <select value={filterType} onChange={(e) => onFilterTypeChange(e.target.value)}
          className="px-4 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] outline-none">
          <option value="">كل الأنواع</option>
          <option value="PDF">PDF</option><option value="IMAGE">صورة</option>
          <option value="YOUTUBE">يوتيوب</option><option value="EXTERNAL_LINK">رابط خارجي</option>
        </select>
        <select value={filterCategory} onChange={(e) => onFilterCategoryChange(e.target.value)}
          className="px-4 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] outline-none">
          <option value="">كل الفئات</option>
          <option value="LESSON">درس</option><option value="UNIT_EXERCISE">تمارين</option>
          <option value="EXAM">امتحان</option><option value="OTHER">أخرى</option>
        </select>
        <select value={filterStatus} onChange={(e) => onFilterStatusChange(e.target.value)}
          className="px-4 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-[#1B9AAA] outline-none">
          <option value="">كل الحالات</option>
          <option value="PUBLISHED">منشور</option><option value="DRAFT">مسودة</option><option value="SCHEDULED">مجدول</option>
        </select>
        {(searchQuery || filterType || filterCategory || filterStatus) && (
          <span className="text-sm text-gray-500 self-center whitespace-nowrap">{filteredCount} / {totalCount}</span>
        )}
      </div>
    );
  }
  ```

### Subtask 6c: Create `src/components/admin/answers/AnswerCard.tsx`

- [ ] **Step 3: Extract the answer card**

  ```typescript
  "use client";
  import type { Answer } from "@/types/entities";
  import { Eye, Pencil, Trash2 } from "lucide-react";

  interface AnswerCardProps {
    answer: Answer;
    onEdit: (answer: Answer) => void;
    onDelete: (id: string) => void;
    onPreview: (answer: Answer) => void;
  }

  const TYPE_LABELS: Record<string, string> = { PDF: "PDF", IMAGE: "صورة", YOUTUBE: "يوتيوب", EXTERNAL_LINK: "رابط خارجي", DRIVE: "درايف" };
  const STATUS_STYLES: Record<string, string> = { PUBLISHED: "bg-green-100 text-green-700", DRAFT: "bg-gray-100 text-gray-600", SCHEDULED: "bg-yellow-100 text-yellow-700" };
  const STATUS_LABELS: Record<string, string> = { PUBLISHED: "منشور", DRAFT: "مسودة", SCHEDULED: "مجدول" };

  export function AnswerCard({ answer, onEdit, onDelete, onPreview }: AnswerCardProps) {
    return (
      <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100 hover:shadow-md transition-all">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <h3 className="font-bold text-gray-900 truncate">{answer.title}</h3>
            {answer.description && <p className="text-sm text-gray-500 mt-1 line-clamp-2">{answer.description}</p>}
            <div className="flex flex-wrap gap-2 mt-2">
              <span className="text-xs px-2 py-0.5 bg-blue-100 text-blue-700 rounded-full">{TYPE_LABELS[answer.type] ?? answer.type}</span>
              <span className={`text-xs px-2 py-0.5 rounded-full ${STATUS_STYLES[answer.status] ?? ""}`}>{STATUS_LABELS[answer.status] ?? answer.status}</span>
              {answer.lesson && (
                <span className="text-xs text-gray-400">{answer.lesson.unit?.grade?.name} › {answer.lesson.unit?.name} › {answer.lesson.name}</span>
              )}
            </div>
          </div>
          <div className="flex gap-1 shrink-0">
            <button onClick={() => onPreview(answer)} className="p-1.5 text-gray-400 hover:text-[#1B9AAA] transition-colors" title="معاينة"><Eye className="w-4 h-4" /></button>
            <button onClick={() => onEdit(answer)} className="p-1.5 text-blue-400 hover:text-blue-600 transition-colors" title="تعديل"><Pencil className="w-4 h-4" /></button>
            <button onClick={() => onDelete(answer.id)} className="p-1.5 text-red-400 hover:text-red-600 transition-colors" title="حذف"><Trash2 className="w-4 h-4" /></button>
          </div>
        </div>
      </div>
    );
  }
  ```

### Subtask 6d: Create `src/components/admin/answers/AnswerForm.tsx`

- [ ] **Step 4: Move the form modal JSX into a component**

  Interface:
  ```typescript
  interface AnswerFormProps {
    formData: AnswerFormData;
    setFormData: (updater: (prev: AnswerFormData) => AnswerFormData) => void;
    editingAnswer: Answer | null;
    grades: Grade[]; units: Unit[]; lessons: Lesson[];
    selectedGrade: string; selectedUnit: string; uploadProgress: number;
    onGradeChange: (gradeId: string) => void;
    onUnitChange: (unitId: string) => void;
    onFileUpload: (file: File) => void;
    onSubmit: (e: React.FormEvent) => void;
    onClose: () => void;
    getYouTubeEmbedUrl: (url: string) => string;
  }
  ```

  Imports: `import { X } from "lucide-react"; import DatePicker from "react-datepicker"; import "react-datepicker/dist/react-datepicker.css";`

  Shell:
  ```typescript
  export function AnswerForm(props: AnswerFormProps) {
    const { formData, setFormData, editingAnswer, onClose, onSubmit } = props;
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm p-4" onClick={onClose}>
        <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
          <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 rounded-t-2xl z-10">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold text-gray-900">{editingAnswer ? "تعديل الإجابة" : "إضافة إجابة جديدة"}</h2>
              <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors"><X className="w-6 h-6" /></button>
            </div>
          </div>
          <form onSubmit={onSubmit} className="p-6 space-y-6">
            {/* PASTE FORM FIELDS FROM ORIGINAL FILE LINES ~423-1190 VERBATIM HERE */}
            {/* Change setFormData({ ...formData, f: v }) to setFormData((prev) => ({ ...prev, f: v })) */}
          </form>
        </div>
      </div>
    );
  }
  ```

### Subtask 6e: Create `src/components/admin/answers/PreviewModal.tsx`

- [ ] **Step 5: Move the preview modal JSX into a component**

  ```typescript
  "use client";
  import type { PreviewState } from "@/hooks/useAnswers";
  import { X } from "lucide-react";
  import Image from "next/image";

  export function PreviewModal({ state, onClose, getYouTubeEmbedUrl }: {
    state: PreviewState;
    onClose: () => void;
    getYouTubeEmbedUrl: (url: string) => string;
  }) {
    if (!state.show) return null;
    return (
      <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4" onClick={onClose}>
        <div className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
          <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
            <h3 className="text-xl font-bold text-gray-900">{state.title}</h3>
            <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X className="w-6 h-6" /></button>
          </div>
          <div className="p-6">
            {/* PASTE PREVIEW CONTENT JSX FROM ORIGINAL FILE (previewModal.show block) VERBATIM HERE */}
          </div>
        </div>
      </div>
    );
  }
  ```

### Subtask 6f: Replace `src/app/admin/answers/page.tsx` with orchestration shell

- [ ] **Step 6: Overwrite the page to ~80 lines**

  ```typescript
  "use client";
  import PageHeader from "@/components/admin/PageHeader";
  import { AnswerCard } from "@/components/admin/answers/AnswerCard";
  import { AnswerFilters } from "@/components/admin/answers/AnswerFilters";
  import { AnswerForm } from "@/components/admin/answers/AnswerForm";
  import { PreviewModal } from "@/components/admin/answers/PreviewModal";
  import { useAnswers } from "@/hooks/useAnswers";

  export default function AdminAnswersPage() {
    const s = useAnswers();
    if (s.isLoading) return <div className="text-center py-12">جاري التحميل...</div>;
    return (
      <div>
        <PageHeader title="إدارة الإجابات" description="إضافة وإدارة إجابات الدروس والامتحانات"
          action={
            <button
              onClick={() => { if (s.showForm) { s.setShowForm(false); s.resetForm(); } else s.setShowForm(true); }}
              className="bg-gradient-to-r from-[#1B9AAA] to-[#06D6A0] text-white px-6 py-3 rounded-xl font-bold hover:shadow-lg transition-all">
              {s.showForm ? "إلغاء" : "+ إضافة إجابة جديدة"}
            </button>
          }
        />
        <AnswerFilters
          searchQuery={s.searchQuery} onSearchChange={s.setSearchQuery}
          filterType={s.filterType} onFilterTypeChange={s.setFilterType}
          filterCategory={s.filterCategory} onFilterCategoryChange={s.setFilterCategory}
          filterStatus={s.filterStatus} onFilterStatusChange={s.setFilterStatus}
          totalCount={s.answers.length} filteredCount={s.getFilteredAnswers().length}
        />
        {s.showForm && (
          <AnswerForm
            formData={s.formData} setFormData={s.setFormData} editingAnswer={s.editingAnswer}
            grades={s.grades} units={s.units} lessons={s.lessons}
            selectedGrade={s.selectedGrade} selectedUnit={s.selectedUnit} uploadProgress={s.uploadProgress}
            onGradeChange={s.handleGradeChange} onUnitChange={s.handleUnitChange}
            onFileUpload={s.handleFileUpload} onSubmit={s.handleSubmit}
            onClose={() => { s.setShowForm(false); s.setEditingAnswer(null); s.resetForm(); }}
            getYouTubeEmbedUrl={s.getYouTubeEmbedUrl}
          />
        )}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {s.getPaginatedAnswers().map((answer) => (
            <AnswerCard key={answer.id} answer={answer}
              onEdit={s.handleEdit}
              onDelete={(id) => s.setDeleteConfirm({ show: true, id })}
              onPreview={(a) => s.setPreviewModal({ show: true, type: a.type, url: a.url, images: a.images ?? [], title: a.title })}
            />
          ))}
        </div>
        {/* Paste existing pagination JSX block from original file here */}
        {s.deleteConfirm.show && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm p-4"
            onClick={() => s.setDeleteConfirm({ show: false, id: null })}>
            {/* Paste existing delete confirm modal JSX from original file here */}
          </div>
        )}
        <PreviewModal state={s.previewModal}
          onClose={() => s.setPreviewModal({ show: false, type: null, url: "", images: [], title: "" })}
          getYouTubeEmbedUrl={s.getYouTubeEmbedUrl}
        />
      </div>
    );
  }
  ```

- [ ] **Step 7: Verify TypeScript and manual test**

  ```bash
  npx tsc --noEmit
  npm run dev
  ```
  Navigate to `/admin/answers`. Verify: list loads with pagination, filters work, form opens/closes correctly, grade→units→lessons cascade loads on grade/unit change, file upload shows progress, submit creates/updates answer, edit pre-fills form, delete works, preview modal opens for each content type.

- [ ] **Step 8: Commit**

  ```bash
  git add src/hooks/useAnswers.ts src/components/admin/answers/ src/app/admin/answers/page.tsx
  git commit -m "refactor(answers): decompose 88KB monolith into useAnswers hook + 4 components"
  ```

---

## Task 7: Replace Inline SVGs with lucide-react Icons

**Why:** `lucide-react` is already installed but unused. The admin dashboard has 7 StatsCard icons and 4 QuickAction icons as multi-line inline SVGs. CRUD pages have inline pencil, trash, and close SVGs. Replacing them with named imports makes future icon changes a one-line edit.

**Files:** Modify `src/app/admin/page.tsx`, grades page, units page, lessons page.

- [ ] **Step 1: Update StatsCard icons in `src/app/admin/page.tsx`**

  Add import:
  ```typescript
  import { BookOpen, CheckSquare, ClipboardList, FolderOpen, GraduationCap, Layers, Plus, Video } from "lucide-react";
  ```

  Replace each `icon={<svg ...>...</svg>}` prop:

  | StatsCard `title` | New `icon` value |
  |---|---|
  | المراحل الدراسية | `<GraduationCap className="w-7 h-7" />` |
  | الوحدات | `<Layers className="w-7 h-7" />` |
  | الدروس | `<BookOpen className="w-7 h-7" />` |
  | الإجابات | `<CheckSquare className="w-7 h-7" />` |
  | الاختبارات | `<ClipboardList className="w-7 h-7" />` |
  | Sessions | `<Video className="w-7 h-7" />` |
  | الملفات | `<FolderOpen className="w-7 h-7" />` |

  Replace all four QuickAction card inner SVG blocks (all show a `+` path) with:
  ```typescript
  <Plus className="w-6 h-6 text-white" />
  ```

- [ ] **Step 2: Update CRUD page icons (grades, units, lessons)**

  In each file, add import:
  ```typescript
  import { Pencil, Trash2, X } from "lucide-react";
  ```

  Replace edit button SVG (pencil path) with: `<Pencil className="w-5 h-5" />`

  Replace delete button SVG (trash path) with: `<Trash2 className="w-5 h-5" />`

  Replace form modal close button SVG (X path `M6 18L18 6M6 6l12 12`) with: `<X className="w-6 h-6" />`

- [ ] **Step 3: Verify**

  ```bash
  npx tsc --noEmit
  npm run build
  ```
  Expected: clean build. Visually confirm at `/admin` that all 7 StatsCard icons and 4 QuickAction icons render. Confirm edit/delete/close icons render in CRUD pages.

- [ ] **Step 4: Commit**

  ```bash
  git add src/app/admin/page.tsx src/app/admin/grades/page.tsx src/app/admin/units/page.tsx src/app/admin/lessons/page.tsx
  git commit -m "refactor(icons): replace inline SVGs with lucide-react throughout admin panel"
  ```

---

## Self-Review

**Spec coverage:**
- Task 1 ✅ Dual PrismaClient fix + `stripLeadingSlash` helper
- Task 2 ✅ TypeScript auth types — eliminates all `as any` casts site-wide
- Task 3 ✅ Shared API response helpers + consistent auth guard
- Task 4 ✅ Centralized entity types (Grade, Unit, Lesson, Answer, AnswerFormData)
- Task 5 ✅ `useCrudPage` hook for grades, units, lessons
- Task 6 ✅ Answers page decomposed: hook + 4 focused components
- Task 7 ✅ Inline SVGs → lucide-react

**Placeholder scan:**
Tasks 6d (AnswerForm body) and 6e (PreviewModal body) contain `/* PASTE ... VERBATIM HERE */` comments directing the engineer to copy JSX from the original file. These are intentional — the form body alone is ~800 lines that would double the plan length if reproduced. The copy targets are precisely identified (block name + line range in original file).

**Type consistency:**
- `AnswerFormData` defined in `entities.ts` (Task 4), used as typed state in `useAnswers` (Task 6) and `AnswerForm` props — consistent.
- `PreviewState`, `DeleteConfirmState`, `LightboxState` defined in `useAnswers.ts`, imported by `PreviewModal` — consistent.
- `CrudItem` constraint `{ id: string }` satisfied by Grade, Unit, Lesson — verified.
- `setFormData` in `AnswerForm` uses functional updater signature `(prev: AnswerFormData) => AnswerFormData` — matches `useState` setter.

**Ambiguity resolutions:**
- Task 5 Step 2 explicitly notes `handleEdit` must call `setShowForm(true)` separately, since `openCreateForm()` is the hook's create-only path.
- Task 6 Subtask 6a notes that `setFormData({ ...formData, ... })` closures should be converted to `setFormData((prev) => ({ ...prev, ... }))` to avoid stale state.
