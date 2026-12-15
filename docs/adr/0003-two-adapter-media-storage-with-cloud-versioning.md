# Two-Adapter Media Storage with Cloud Versioning

All uploaded **Media Assets** (for **Study Answers**, **Honor Roll Students**, and **Quizzes**) flow through one Media Lifecycle module backed by a two-adapter storage seam: local `public/` filesystem in development and the Supabase Storage `uploads` bucket in serverless production, mirroring `.versions/` retention copies under a `.versions/` key prefix in Supabase Storage.

## Considered Options

- **Option A (Chosen)**: Two concrete adapters (`Local Disk` in dev, `Supabase Storage` in production) plus an `In-Memory` test adapter, with uniform in-memory WebP/thumbnail presets and `.versions/` copies in both adapters.
- **Option B**: Require Supabase credentials in local development and drop the local disk adapter.
- **Option C**: Keep `public/` writes for Study Answers and Supabase only for Honor Roll Students/Quizzes.

## Consequences

- Eliminates read-only filesystem (`EROFS`) failures in serverless production while preserving zero-config local development.
- Version history (last 5 versions) and rollback behave identically across local and production environments.
- Stored asset paths remain either relative `/...` (dev) or Supabase public URLs (prod), so all deletion, restore, and orphan-scanning logic must resolve keys through the adapter seam rather than assuming local disk paths.
