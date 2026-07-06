# AI Creation Platform

One prompt → website, SaaS app, business app, content, or documents — planned by AI, generated,
and exportable. OmniRoute sits underneath as the invisible multi-provider model router (with a
direct-Groq fallback so this runs standalone too).

## What's built (Phase 1 — platform core)

- **Auth**: register/login/verify-email/forgot-password/reset-password. JWT + bcryptjs, rate-limited.
- **Data model** (`prisma/schema.prisma`): Users, Workspaces, WorkspaceMembers (roles), Projects,
  Conversations, Assets, VersionHistory, ExportJobs, Templates, Billing, Transactions, AiUsage, AuditLog.
  Soft deletes + timestamps + indexes throughout.
- **Model router** (`server/src/lib/modelRouter.ts`): single chokepoint every AI feature calls through.
  Uses OmniRoute if `OMNIROUTE_BASE_URL` + `OMNIROUTE_API_KEY` are set, else falls back to direct Groq.
- **Planner** (`server/src/lib/planner.ts`): turns a raw prompt into a structured JSON task plan
  (summary, clarifying questions, task list with task types). This is step 1 of the pipeline described
  in the product spec — execution of individual tasks is the next phase (see roadmap).
- **Dashboard UI**: prompt box → creates a project → shows the generated plan. Tailwind, dark-mode aware.
- **Security baseline**: helmet, CORS locked to `APP_URL`, global + auth-specific rate limiting,
  zod input validation, centralized error handler that never leaks stack traces, workspace-membership
  checks on every project route.

## Explicitly NOT built yet (see roadmap)

The individual builder modules (website/SaaS/app/content/image/video/brand/document generation),
the export pipeline (ZIP/GitHub/Vercel/Netlify/Railway/Render/Docker), Cloudinary upload wiring,
Paystack/PayHero billing integration, and Resend transactional email are either stubbed or use
placeholder logic. The Planner currently produces a task list — nothing executes those tasks yet.

## Setup

```bash
cp .env.example .env
# fill in DATABASE_URL (Neon), JWT_SECRET, GROQ_API_KEY at minimum to run locally

npm install
npx prisma generate
npx prisma migrate dev --name init
npx prisma db seed   # creates demo@example.com / Password123!

npm run dev:api   # Express on :4000
npm run dev:web   # Next.js on :3000
```

> Note: `prisma generate` needs to reach `binaries.prisma.sh` to download its query engine —
> this failed in the sandboxed environment this was built in (network allowlist), so schema
> correctness was checked by hand rather than via `prisma validate`. Run it on your machine first.

## OmniRoute integration

Deploy OmniRoute (its own Docker/Fly config, see the separate architecture report) and set:
```
OMNIROUTE_BASE_URL=https://your-omniroute-instance/v1
OMNIROUTE_API_KEY=your-omniroute-key
```
Every model call in this platform goes through `modelRouter.ts` — nothing calls Groq/any provider
directly outside that file, so swapping in OmniRoute later (or adding more task-type → model mappings)
is a one-file change.

## Deployment (Railway)

Two Railway services from this one repo:
- **web**: `npm run build:web` / `npm run start:web`
- **api**: `npm run build:api` / `npm run start:api`

Point Cloudflare DNS/CDN at the `web` service; the Next.js rewrite in `next.config.mjs` proxies
`/api/backend/*` to the Express API's `API_URL`.

## Roadmap (in priority order)

1. **Task executor** — consume the Planner's task list and actually call `generate_code` /
   `generate_content` / `generate_document` against the model router per task, assemble results,
   store as Assets/VersionHistory. This is the highest-value next step — everything else hangs off it.
2. **Cloudinary wiring** — asset upload endpoint + optimized delivery for generated images/logos/docs.
3. **First builder module end-to-end**: recommend starting with **Business Documents** (invoices/
   quotations/proposals) — smallest surface area, no export-to-hosting complexity, immediately useful
   to your existing client base, and validates the executor pipeline before tackling code-generation
   modules.
4. **Export pipeline** — ZIP download first (simplest), then GitHub push (you already have patterns
   for this from other projects), then Vercel/Railway/Render/Docker deploy targets.
5. **Website/SaaS/App builder modules** — these produce full code repos; will need their own
   scaffolding templates per stack choice and a sandboxed build/typecheck step before export.
6. **Paystack + PayHero billing** — subscription tiers, webhooks, invoice generation.
7. **Resend transactional email** — currently wired to send but untested against a real API key.
8. **Content/Image/Video studios** — content generation is a thin wrapper on the executor; image/video
   need external generation APIs (not yet chosen) plus Cloudinary storage.
9. **Version history diffing + rollback UI**, **plugin/template marketplace**, **audit log viewer**.

## Known gaps / things to double check before shipping

- `prisma generate` was never actually run against a live Postgres instance in this environment —
  run `prisma migrate dev` yourself and sanity-check the generated client before building on top.
- `next` was pinned to `14.2.35` (latest patched 14.x) rather than upgrading to Next 16, which would
  clear the last few `npm audit` findings but is a bigger migration — your call on timing.
- No tests yet (auth flows and the planner JSON-parsing path are the two most worth covering first;
  the planner's `JSON.parse` on model output is a real failure point in production).
