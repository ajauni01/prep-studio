# Prep Studio v12

Prep Studio is a free interview practice workspace. Visitors can try a question for one of eight role families and use a private draft and answer checklist. A self-guided workspace uses their role, skills, chosen practice tracks and interview date. Signed-in users can sync workspace progress to their own Supabase account. With a research provider configured, the manager coordinates company search, evidence review, a roadmap, assessment writing and a quality check.

## Development

1. Install Node.js 22, Docker and the Supabase CLI v3. Run `npm ci` in this directory.
2. Run `supabase start` to start the local database, Auth, Storage and Mailpit, and apply the versioned SQL in `supabase/migrations` to a new local stack. A database that already has data should use a migration command that preserves it.
3. Create `.env.local` from `.env.example`. Use your local Supabase API URL and publishable or anon key. Add provider keys only if testing features that need them. Restrict the file to your account. This file is ignored by Git.
4. Run `npm run check:supabase`, then run `npm run dev -- --hostname 127.0.0.1`. Open `http://127.0.0.1:3000`. To test sign-in, configure the [Google provider](https://supabase.com/docs/guides/auth/social-sign-in/auth-google) for your Supabase project and set `NEXT_PUBLIC_SUPABASE_GOOGLE_ENABLED=true`.
5. Run `npm test`, `npm run typecheck`, `npm run build` and `npm audit --omit=dev --audit-level=high` before pushing changes.

## Creating and using a plan

Creating a plan requires the company website, job posting URL, job description, and an uploaded résumé. A candidate name for the mock interviewer is optional. New plans open on the roadmap; the workspace navigation provides Roadmap, Technical Questions, Behavioral Questions, Coding Practice, Mock Interview, and Company Intelligence. **My Dashboard** remains available from the top bar to switch plans or review the overview.

The roadmap defaults to **7 Days** and also offers 1-day Cram Mode, 3-day, 14-day, and 1-month plans. Each duration shows recommended technical, behavioral, and coding question targets; you can generate more questions or coding problems at any duration. Switching plans preserves your questions, answers, coding work, and mock-interview history. Cram Mode includes adjustable study time, prioritized topics, and a five-stage audio mock interview with a Judge0 coding round.

## Hosted setup

1. Create or select a Supabase project. In its **Connect** dialog, copy the project API URL and publishable key to `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in `.env.local`. Prep Studio uses Supabase Auth and the Data API to access Postgres under the signed-in user's session. [Supabase API keys](https://supabase.com/docs/guides/getting-started/api-keys)
2. Use the project ref from the Supabase dashboard URL to link the CLI. Review the target and the pending migrations before applying them. [Supabase migration workflow](https://supabase.com/docs/guides/local-development/cli-workflows)

   ```bash
   supabase login
   supabase link --project-ref <project-ref>
   supabase migration list --remote
   supabase db push --dry-run --remote
   supabase db push --remote
   ```

   The migrations create the workspaces, account roles, quota counters, admin dashboard query, and private `Resume` bucket. The bucket preserves its existing ID and accepts PDF, DOCX, TXT and Markdown files up to 3 MiB. Signed-in users can save one résumé per workspace from **Mock interviews**. Keep the Data API enabled with `public` in its exposed schemas. The migrations grant access by role and apply row-level security. See [admin dashboard setup](ROLE_BASED_ACCESS_SETUP.md) for the server-only settings that enable it.
3. Run `npm run check:supabase` to verify the URL and key against Auth, and verify the expected tables and functions are available through the Data API and deny anonymous requests. Safe community category and approved-content views are intentionally readable without sign-in; author identifiers, private submissions, reports, and account data are not. For the signed-in check, create a workspace, open it in a second browser session with the same account, and confirm that a different account cannot see it.

With the Vercel GitHub integration, import the private repository and use Node.js 22. Add the Supabase URL and publishable key as public build settings. Keep AI, admin and other private credentials in Vercel Secret variables, scoped to the intended environment. `NEXT_PUBLIC_SITE_URL` enables indexing for the configured HTTPS origin. Leave it blank during the initial smoke test. Redeploy after changes to public build settings.

In Supabase Auth, set Site URL to the confirmed deployment origin and add its exact `/auth/callback` URL under Redirect URLs. Add `http://127.0.0.1:3000/auth/callback` as well if you use the hosted project from your local dev server. Configure Google OAuth, set `NEXT_PUBLIC_SUPABASE_GOOGLE_ENABLED=true` in Vercel, and redeploy. For an invite-only test of metered endpoints, set `PREP_STUDIO_TEST_USER_IDS` to the test account UUIDs.

The candidate community requires the community migration and a server-only Supabase secret (`SUPABASE_SECRET_KEY`, or the supported legacy service-role setting) for validated submissions, interactions, and moderator actions. It is not enabled by browser credentials alone. New and edited posts/comments remain unpublished until a moderator approves them; research use requires a second, explicit approval. Use the existing admin dashboard to review submissions, reports, restrictions, and moderation history. First-party analytics aggregate only allowlisted daily event counts and never receive workspace or résumé content.

## AI and optional services

Use your own provider accounts. The OpenAI path requires `OPENAI_API_KEY`. For the lower-cost path set `RESEARCH_PROVIDER=tavily` and add `TAVILY_API_KEY` and `GROQ_API_KEY`. Search uses provider-returned public excerpts, and evidence checks keep role-aligned practice separate from publicly reported questions. Groq also supports standard text calls. Free quotas are account-specific. Keep paid usage off unless approved. Hosted coding execution needs a separate sandbox and two-way voice needs Gemini Live credentials. Self-guided preparation and the role sampler work without provider keys.

Before expanding access, verify sign-in and return redirects, account isolation in two independent sessions, a persisted personalized plan, a live research and assessment run with source spot checks, and quota and error handling. The test suite includes simulated AI provider calls. Hosted credentials and live source quality need a smoke test on the intended deployment.
