# Vercel WAF & DDoS Rate Limiting Setup Guide

Vercel automatically protects every project (including Hobby plans) against L3/L4/L7 DDoS attacks at no cost. In addition, **Vercel WAF Custom Rate Limit rules** stop abusive bursts at the Edge before they invoke Serverless Functions or touch Supabase PostgreSQL — and traffic blocked by WAF is not billed.

This guide defines **3 Hobby-compatible rules** covering the platform's unauthenticated public endpoints, following Vercel's recommended staged rollout (**Log → Review Traffic → Enforce**).

---

## Recommended Rules (3 Rules — Hobby & Pro Compatible)

| # | Rule Name | Target Path & Method | Suggested Window & Limit | Final Action |
|---|-----------|----------------------|--------------------------|--------------|
| 1 | `Rate limit quiz submissions` | `POST` on `/api/quiz-public/attempts` | `15` requests / `60s` per IP | `rate_limit` (HTTP 429) |
| 2 | `Rate limit public quiz APIs` | Path starts with `/api/quiz-public` | `120` requests / `60s` per IP | `rate_limit` (HTTP 429) |
| 3 | `Rate limit session code redeem` | `POST` on `/api/sessions/redeem` | `20` requests / `60s` per IP | `rate_limit` (HTTP 429) |

> **Admin Login Brute-Force Protection (Recommended — Pro Plan or Hobby Replacement):**  
> On **Pro** plans (which allow more than 3 custom rules), also add a 4th rule targeting `POST` on `/api/auth/callback/credentials` at **`10` requests / `60s` per IP** (`rate_limit`, HTTP 429) to protect `/gatekeeper` against credential stuffing and brute-force attacks. On **Hobby** (capped at 3 custom rules), you can combine Rules #1 and #2 or swap in the login rule during non-exam periods if needed.

> **Note for school/shared Wi-Fi**: If many students share a single school/center NAT IP during an exam, monitor traffic in `log` mode first and raise Rule #1 (e.g., to `60/60s`) and Rule #2 (e.g., to `300/60s`) before enforcing so legitimate classrooms are never throttled.

---

## Option A: Setup via Vercel CLI (Recommended)

First, ensure the repository is linked to your Vercel project:

```bash
vercel link
```

### Step 1 — Stage all 3 rules in `log` mode first

```bash
vercel firewall rules add "Rate limit quiz submissions" \
  --condition '{"type":"path","op":"eq","value":"/api/quiz-public/attempts"}' \
  --condition '{"type":"method","op":"eq","value":"POST"}' \
  --action rate_limit \
  --rate-limit-window 60 \
  --rate-limit-requests 15 \
  --rate-limit-keys ip \
  --rate-limit-action log \
  --yes

vercel firewall rules add "Rate limit public quiz APIs" \
  --condition '{"type":"path","op":"pre","value":"/api/quiz-public"}' \
  --action rate_limit \
  --rate-limit-window 60 \
  --rate-limit-requests 120 \
  --rate-limit-keys ip \
  --rate-limit-action log \
  --yes

vercel firewall rules add "Rate limit session code redeem" \
  --condition '{"type":"path","op":"eq","value":"/api/sessions/redeem"}' \
  --condition '{"type":"method","op":"eq","value":"POST"}' \
  --action rate_limit \
  --rate-limit-window 60 \
  --rate-limit-requests 20 \
  --rate-limit-keys ip \
  --rate-limit-action log \
  --yes
```

Review staged changes and publish:

```bash
vercel firewall diff
vercel firewall publish
```

### Step 2 — Review live traffic for 24–48 hours

```bash
vercel firewall traffic list --since 24h
```

Or inspect in Vercel Dashboard → **Project → Firewall → Traffic**. Confirm legitimate students (including any shared Wi-Fi locations) are well below the thresholds.

### Step 3 — Switch from `log` to active `rate_limit` (HTTP 429)

```bash
vercel firewall rules update "Rate limit quiz submissions" --rate-limit-action rate_limit --yes
vercel firewall rules update "Rate limit public quiz APIs" --rate-limit-action rate_limit --yes
vercel firewall rules update "Rate limit session code redeem" --rate-limit-action rate_limit --yes

vercel firewall diff
vercel firewall publish
```

---

## Option B: Setup via Vercel Dashboard

1. Open your Vercel project → **Firewall** → **Configure** → **+ New Rule**.
2. Create each of the 3 rules from the table above using **Rate Limit** (`Fixed Window`, `60s`, keyed by `IP Address`).
3. Start with action **Log** → click **Review & Publish**.
4. After verifying normal exam traffic in **Firewall → Traffic**, switch each rule's action to **Rate Limit (429)** and publish.

---

## Emergency Response & CSP Enforcement

- **Active Attack**: Enable **Attack Mode** in **Vercel Dashboard → Firewall → Attack Mode** (or `vercel firewall attack-mode enable --duration 1h`) to present an automatic browser verification challenge to unverified visitors.
- **CSP Promotion**: `next.config.ts` currently ships `Content-Security-Policy-Report-Only`. After verifying zero CSP console violations across `/`, `/answers`, `/quizzes`, `/quizzes/[id]`, and `/admin/quizzes`, rename the header key in `next.config.ts` from `Content-Security-Policy-Report-Only` to `Content-Security-Policy` to enforce it actively.
