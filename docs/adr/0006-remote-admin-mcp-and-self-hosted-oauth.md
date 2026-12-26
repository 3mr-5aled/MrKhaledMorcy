# Remote Admin MCP Server and Self-Hosted OAuth 2.1

Admin automation from Google Gemini (`Connectors -> + Custom`) and other MCP clients is served directly from the Next.js App Router at `/api/mcp` over stateless Streamable HTTP (`@modelcontextprotocol/server` v2), protected by a self-hosted OAuth 2.1 Authorization Server backed by Prisma and the existing `/gatekeeper` NextAuth admin login. All MCP write tools enforce Draft-first creation for **Quizzes** and **Study Answers**, omit destructive `DELETE` operations (`onDelete: Cascade` protection), block editing `Quiz` questions once student **Quiz Attempts** exist, and mask student/parent phone numbers in analytics summaries.

## Considered Options

- **Option A (Chosen)**: Embedded Streamable HTTP MCP server (`/api/mcp`) + self-hosted OAuth 2.1 (RFC 9728, RFC 8414, RFC 7591 DCR with strict redirect-host allowlist, PKCE `S256`, RFC 9207 `iss`, rotating refresh tokens, and revocable PAT fallback) sharing existing Prisma domain modules.
- **Option B**: Static API key / Bearer token only. Rejected because Google Gemini's Custom Connected Apps dialog mandates OAuth 2.1 discovery and authorization flows rather than static custom headers.
- **Option C**: External OAuth Identity Provider (Auth0 / Clerk) or a standalone MCP microservice. Rejected to avoid extra hosting/SaaS costs and keep `/gatekeeper` as the single source of truth for admin `User` identities.
- **Option D**: In-app Gemini API chatbot or messaging bot. Deferred because direct Gemini MCP avoids per-token LLM API billing while leaving the shared tool layer reusable if a built-in assistant is added later.

## Consequences

- Zero extra hosting or third-party auth fees; works on Vercel serverless functions without sticky sessions.
- Every MCP mutation attributes directly to a real `User` in `Activity`, immediately invalidates public quiz caches (`invalidateQuizPublicCache`), and can be revoked per **Admin Connector** from `/admin/mcp`.
- Dynamic Client Registration allows up to 12 `redirect_uris` per client (required for Gemini's multi-environment Googleusercontent redirect set) while rejecting untrusted hosts.
- Binary media uploads (PDFs, cropped quiz diagrams, student photos) remain in the Admin UI; MCP sets `needsImage` + `imageHint` and returns direct edit/preview URLs, or links existing active **Media Assets**.
