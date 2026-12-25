# Public Quiz Edge Caching and Vercel WAF Rate Limiting

Student quiz reads are served from dedicated cookie-free public endpoints (`/api/quiz-public/quizzes` and `/api/quiz-public/quizzes/[id]`) backed by Next.js `unstable_cache` + CDN `Cache-Control` headers with immediate `revalidateTag` invalidation, while abuse/DDoS throttling relies on Vercel's built-in DDoS mitigation, Vercel WAF Edge Rate Limiting (`docs/VERCEL_WAF_SETUP.md`), and strict bounded JSON/Zod payload caps instead of introducing an external Redis cluster.

## Considered Options

- **Option A (Chosen)**: Cookie-free public quiz read routes with `unstable_cache` + `revalidateTag(..., { expire: 0 })` + bounded JSON/Zod payload validation + Vercel WAF Edge rate-limiting rules.
- **Option B**: Keep dual-purpose `/api/quizzes/[id]` for both admins and students with conditional caching headers.
- **Option C**: Provision Upstash Redis for application-level per-phone and per-IP rate limiting inside every Serverless Function.

## Consequences

- Admin answer keys (`GET /api/quizzes/[id]` with `private, no-store`) can never be accidentally cached or leaked to public CDN edge nodes.
- Exam-launch traffic spikes (hundreds of students opening a shared WhatsApp quiz link simultaneously) are absorbed by Vercel Edge CDN and Next.js Data Cache rather than exhausting Supabase PostgreSQL connections.
- Traffic blocked by Vercel WAF incurs zero compute/database cost and zero extra infrastructure maintenance; if per-phone application-level rate limiting is later required, Upstash Redis can be added cleanly behind the existing route boundary.
