# AGENTS.md

## Overview

Mr. Khaled Morcy Educational Platform — Arabic RTL (`lang="ar" dir="rtl"`, Cairo font) web platform for Egyptian preparatory and secondary school English students.

Stack: Next.js 16 (App Router, `output: "standalone"`), React 19, TypeScript, Tailwind CSS v4 (`@theme inline` in `src/app/globals.css`), Prisma 5 + PostgreSQL (Supabase), NextAuth v4 (JWT credentials), deployed on Vercel (`mr-khaled-morcy.vercel.app`, GitHub `main`; legacy `netlify.toml` also present).

## Commands & Verification

Verify every code change with:

- `npm test` (Vitest interface tests for deepened modules)
- `npm run lint`
- `npx tsc --noEmit`
- `npm run build` (required when modifying `next.config.ts`, routes, `serverExternalPackages`, or `prisma/schema.prisma`)

Check `package.json` for scripts. Note that `prisma:migrate`, `prisma:studio`, and `prisma:backfill` load `.env.local` via `dotenv-cli`, and Prisma uses both `DATABASE_URL` and `DIRECT_URL`.

## Architecture & Non-Obvious Conventions

- **Route protection (`src/proxy.ts`)**: Next.js 16 proxy (in place of `middleware.ts`) guards `/admin/:path*` and mutating (`POST`/`PUT`/`PATCH`/`DELETE`) `/api/:path*` routes, exempting `/api/auth`, `/api/cron`, `/api/sessions/redeem`, `/api/quiz-public`, `/api/register`, `/api/mcp`, and `/api/oauth` (which enforce OAuth 2.1 / Bearer token verification directly).
- **Remote Admin MCP Server & Self-Hosted OAuth 2.1 (`src/lib/mcpOAuth.ts`, `src/lib/mcp/`, ADR-0006)**: Stateless Streamable HTTP MCP server at `/api/mcp` (`@modelcontextprotocol/server` v2) with RFC 9728 / RFC 8414 / RFC 7591 DCR + PKCE `S256` OAuth 2.1 backed by Prisma (`McpOAuthClient`, `McpOAuthCode`, `McpConnection`) and `/gatekeeper` consent at `/admin/mcp-authorize`, managed from `/admin/mcp`. Enforces Draft-first creation, zero destructive `DELETE` tools, attempt-guarded quiz edits, and PII-masked analytics.
- **Auth & roles (`src/lib/auth.ts`)**: Admin login lives at `/gatekeeper` (`pages.signIn`). Roles are `ADMIN` and `SUPER_ADMIN`. `/api/register` returns `403` unless `ALLOW_REGISTRATION="true"`.
- **Layout chrome (`src/components/ConditionalLayout.tsx`)**: Public `Header`, `Footer`, and `FloatingWhatsApp` are hidden on `/admin/*`, `/gatekeeper/*`, `/quizzes/[id]`, and `/maintenance`.
- **API handlers (`src/app/api/`)**: Use `db` from `src/lib/db.ts`, response/auth/body-cap helpers from `src/lib/apiResponse.ts` (`apiSuccess`, `apiError`, `apiValidationError`, `readBoundedJson`, `getAuthSession`, `unauthorizedResponse`), `zod` validation with Arabic error messages, and `logActivity` from `src/lib/activity.ts` for admin mutations.
- **Native Quiz Rich Text & Preview (`src/lib/quizRichText.ts`, ADR-0004)**: Admin authoring uses an admin-only Tiptap v3 editor (`RichTextEditor.tsx`) on `Question.prompt`, `QuizSection.passageText`, and `Question.explanation` storing only a strict 5-tag attribute-free HTML subset (`<strong>`, `<em>`, `<u>`, `<mark>`, `<br>`). Student inputs remain plain text (`0 KB` editor overhead), and all display surfaces use `RichTextDisplay.tsx` (pure React AST renderer, zero `dangerouslySetInnerHTML`). Teachers preview drafts/unsaved quizzes via live `QuizPreviewShell` inside `QuizBuilder` or `/admin/quizzes/[id]/preview` using client-side `simulateQuizAttempt` (zero DB writes).
- **Public Quiz Edge Caching & Security (`src/lib/publicQuizCache.ts`, ADR-0005)**: Student quiz pages fetch cookie-free cached endpoints (`/api/quiz-public/quizzes` and `/api/quiz-public/quizzes/[id]`) backed by `unstable_cache` and CDN `Cache-Control`, invalidated immediately via `invalidateQuizPublicCache` (`revalidateTag(..., { expire: 0 })`) on admin mutations and `publish-quizzes` cron runs. Admin `/api/quizzes*` endpoints send `private, no-store`. Global headers in `next.config.ts` include `Content-Security-Policy-Report-Only`.
- **Timezones & Publishing (`src/lib/dateUtils.ts`, `src/lib/contentPublishing.ts`)**: Store all timestamps in UTC in PostgreSQL; convert and format in Egypt time (`Africa/Cairo`) via `toUTC`, `toEgyptTime`, `formatEgyptDate`, and `formatForDateTimeInput`, while `src/lib/contentPublishing.ts` owns publish state transitions and `Lesson -> Unit -> Grade` placement.
- **Scheduled cron jobs (`vercel.json`, `src/app/api/cron/`)**: Configured via Vercel Schedules (`vercel.json` `schedules`): `publish-content` (`/api/cron/publish-content`) publishes due answers and quizzes together every 15 minutes (`*/15 * * * *`, staying within Vercel Hobby's 5,000 runs/month limit), and `cleanup-files` (`/api/cron/cleanup-files`) runs daily at 02:00 UTC. Individual `/api/cron/publish-answers` and `/api/cron/publish-quizzes` endpoints remain available. Every cron route validates `Authorization: Bearer ${CRON_SECRET}` via constant-time comparison.
- **Live sessions (`src/lib/sessions.ts`, `src/app/api/sessions/redeem/route.ts`)**: Session links open 20 minutes before `sessionDateTime` (`Upcoming` → `Live` → `Finished`). Re-submitting an already-redeemed code succeeds while `Upcoming` or `Live` (recording attendance once) and returns `409` once `Finished`; `/sessions?code=<CODE>` auto-submits on load.
- **Storage & uploads (`src/lib/mediaLifecycle.ts`, ADR-0003)**: Production runs on a read-only serverless filesystem. All Study Answer, Honor Roll Student, and Quiz uploads, `.versions/` retention (last 5 versions), restore, orphan scans (`FileUsage.ANSWER`, `STUDENT`, `QUIZ`), and scheduled cleanup flow through `src/lib/mediaLifecycle.ts` across a two-adapter storage seam (`Local Disk` in dev, `Supabase Storage` `uploads` bucket via `src/lib/supabase.ts` in production).
- **Prisma enum compatibility (`prisma/schema.prisma`)**: Keep `AnswerType.DRIVE` in the PostgreSQL enum for legacy compatibility; use `EXTERNAL_LINK` for all new external-link answers.

## UI & Admin Panel Patterns

- **Language & direction**: Write all student-facing and admin UI copy, toasts (`src/lib/toast.ts`), and validation messages in Arabic (`dir="rtl"`), reserving English for subject content and slugs.
- **Admin page decomposition**: Keep `src/app/admin/*/page.tsx` thin; place state and API orchestration in `src/hooks/use<Domain>.ts` (or `src/hooks/useCrudPage.ts` for simple CRUD pages like grades, units, and lessons) and forms/modals in `src/components/admin/<domain>/`.
- **Icons & styling**: Use `lucide-react` for icons and the brand tokens in `src/app/globals.css`: teal `#1B9AAA`, green `#06D6A0`, rose `#EF476F`, amber `#FFC43D`, and brand gradients (`from-[#1B9AAA] to-[#06D6A0]`, `from-[#EF476F] to-red-600`).
- **Content sources**: Static landing sections (`src/components/sections/`) read JSON from `src/data/`; dynamic entities (grades, units, lessons, answers, quizzes, students, live sessions, files) come from Prisma.

## Reference Docs

- **Product requirements, personas, and feature scope**: `PRD.md`
- **Brand visual identity, palette, and social guidelines**: `DESIGN_GUIDE.md`
- **Local PostgreSQL setup, migrations, and initial seeding**: `SETUP.md`
- **Supabase Storage bucket creation, RLS policies, and upload env vars**: `SUPABASE_STORAGE_SETUP.md`
- **Netlify production upload 500 debugging and env checklist**: `TROUBLESHOOTING.md`
- **Live Sessions check-in and QR behavior spec**: `docs/superpowers/specs/2026-06-18-live-sessions-design.md`
- **Admin Files theme tokens and modal styling spec**: `docs/superpowers/specs/2026-07-04-admin-files-design-alignment.md`
- **Vercel WAF Rate Limiting & CSP rollout guide**: `docs/VERCEL_WAF_SETUP.md`
- **Pre-Production Manual Deployment & Security Checklist**: `docs/PRE_PRODUCTION_CHECKLIST.md`
- **Gemini Quiz Extractor Gem prompt**: `docs/gemini-quiz-skill.md`

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
