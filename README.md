# Prep Studio v12

Prep Studio is a free interview practice workspace. Visitors can try a question for one of eight role families and use a private draft and answer checklist. A self-guided workspace uses their role, skills, chosen practice tracks and interview date. Signed-in users can sync workspace progress to their own Supabase account. With a research provider configured, the manager coordinates company search, evidence review, a roadmap, assessment writing and a quality check.

## Development

1. Install Node.js 22, Docker and the Supabase CLI. Run `npm ci` in this directory.
2. Run `supabase start` to start the local database, Auth and Mailpit, and apply the versioned SQL in `supabase/migrations` to a new local stack. A database that already has data should use a migration command that preserves it.
3. Create `.env.local` from `.env.example`. Use your local Supabase API URL and publishable or anon key. Add provider keys only if testing features that need them. Restrict the file to your account. This file is ignored by Git.
4. Run `npm run dev -- --hostname 127.0.0.1`. For local email sign-in, open Mailpit at `http://127.0.0.1:56324` after requesting a link.
5. Run `npm test`, `npm run typecheck`, `npm run build` and `npm audit --omit=dev --audit-level=high` before pushing changes.

## Hosted setup

Use an isolated Supabase project. Apply `supabase/migrations` in filename order, preferably through the Supabase CLI with a linked project and reviewed migration history. The migrations grant workspace writes only to the authenticated owner and restrict privileged role management. Sync and quota checks use the user's verified session. Leave `SUPABASE_SECRET_KEY` unset unless the operator needs the admin role-management UI.

With the Vercel GitHub integration, import the private repository and use Node.js 22. Add the Supabase URL and publishable key as public build settings. Keep AI, admin and other private credentials in Vercel Secret variables, scoped to the intended environment. `NEXT_PUBLIC_SITE_URL` enables indexing for the configured HTTPS origin. Leave it blank during the initial smoke test. Redeploy after changes to public build settings.

In Supabase Auth, set Site URL to the confirmed deployment origin and add its exact `/auth/callback` URL. Install a custom SMTP service for public magic links or configure Google OAuth and then set `NEXT_PUBLIC_SUPABASE_GOOGLE_ENABLED=true`. Supabase's default email delivery is limited to project team addresses. For an invite-only test of metered endpoints, set `PREP_STUDIO_TEST_USER_IDS` to the test account UUIDs.

## AI and optional services

Use your own provider accounts. The OpenAI path requires `OPENAI_API_KEY`. For the lower-cost path set `RESEARCH_PROVIDER=tavily` and add `TAVILY_API_KEY` and `GROQ_API_KEY`. Search uses provider-returned public excerpts, and evidence checks keep role-aligned practice separate from publicly reported questions. Groq also supports standard text calls. Free quotas are account-specific. Keep paid usage off unless approved. Hosted coding execution needs a separate sandbox and two-way voice needs Gemini Live credentials. Self-guided preparation and the role sampler work without provider keys.

Before expanding access, verify sign-in and return redirects, account isolation in two independent sessions, a persisted personalized plan, a live research and assessment run with source spot checks, and quota and error handling. The test suite includes simulated AI provider calls. Hosted credentials and live source quality need a smoke test on the intended deployment.
