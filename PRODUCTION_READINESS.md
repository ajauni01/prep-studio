# Prep Studio beta readiness

See the [beta launch checklist](LAUNCH_CHECKLIST.md) for deployment and live integration checks.

This folder contains the actual updated Next.js source, not just a visual mockup. The standalone `public/coding-studio-preview.html` demonstrates the new layout with a local JavaScript worker. The preview runs locally in the browser. The original onboarding preview is `public/design-preview.html`.

## Implemented

| Area | What is in source | What is independently verified here |
|---|---|---|
| Coding IDE | Monaco, real-world problems, resizable problem/editor split, focus mode, light/dark Monaco, persistent answer editor, timer, keyboard shortcuts, sample and hidden cases, console, AI review | TypeScript/TSX syntax parse, source contracts; separate interactive JS demo runs 5 real tests; mobile width checked |
| Runtimes | JS, TS, Python, C#, Java, C++ through private Judge0-compatible provider; in-browser SQLite; React through Sandpack; JS quick drills | Existing 23 local JS reference checks pass. **Live Judge0, in-app SQL and Sandpack still require installed dependencies and service/browser QA.** |
| Company research | Source-linked OpenAI research and scenario-based question generation | Mocked API fixture and unsourced-question demotion check pass; real AI key/web queries not run |
| Interview modes | Technical, behavioral, coding, panel questions, AI review, spoken interview/transcription | Source routes and fixtures checked; real audio capture and transcription not run |
| Accounts | Supabase Google OAuth/email link, user-owned RLS workspaces, account-specific local cache | Source check; live Google OAuth / cloud sync not run |
| Abuse protection | Daily rate limits, external code sandbox, and hidden test I/O protection | Source contracts; load and adversarial testing not performed |
| Operations | Public liveness endpoint, security headers, dependency security floor, Vercel CI and test scripts | Source contracts and syntax parse; Verify the current production build and hosted health check on deployment |

## Live deployment checks

1. **Dependency build**. Run `npm ci`, `npm test`, `npm run typecheck`, `npm run build` and `npm audit --omit=dev --audit-level=high`.
2. **Cloud setup**. Apply the versioned Supabase migrations and verify row-level security with two separate accounts.
3. **Authentication**. Test the configured sign-in methods, sign-out and account switching against the deployed URL. Verify that one account cannot read another account's cached data.
4. **Hosted code execution**. Point `JUDGE0_URL` to a dedicated isolated provider. Verify runtime limits, compiler failures and private test data handling.
5. **SQL and React labs**. Confirm that installation copies the SQL runtime assets. Test lab execution across browsers and validate Sandpack preview and console behavior.
6. **AI and voice**. Check employer research and firsthand interview claims against their sources. Exercise ambiguous identities, provider failures and request timeouts. Test voice and microphone permissions when configured.
7. **Rate limits**. Verify unauthenticated requests, concurrent authenticated requests and exhausted quotas.
8. **Policies and monitoring**. Review Terms, Privacy, support details and third-party provider disclosures. Verify `/api/health` and monitor latency, errors, quota and provider usage.

## Architectural decisions

- No untrusted customer code is executed by a Next.js API route. C#/Python/Java/C++/JS/TS submissions go to a provider-controlled Judge0-compatible runtime. Demo JavaScript tasks run in browser workers; SQL uses a short-lived browser worker, React uses Sandpack.
- Hidden test inputs/expected outputs and raw hidden-case stderr are not returned by `/api/code/run`. Compilation errors are visible only for sample cases.
- User workspaces have account-prefixed browser storage; Supabase cloud workspaces rely on per-user RLS. The source does not encrypt local storage. For higher privacy, use server-side storage only and add account data export/deletion flows.
- OpenAI response storage is disabled for the application's Responses API calls (`store: false`). User answers are still transmitted to provider APIs when invoking features. Review the third-party provider data policies.
- HTTP headers include clickjacking, MIME sniffing, referrer and permissions protections. A strict CSP is not shipped without a real browser-based integration test because Monaco, wasm and Sandpack need explicit worker/frame rules; add and validate CSP before a high-risk public launch.

## Useful commands

```bash
npm ci
npm test
npm run typecheck
npm run build
npm audit --omit=dev --audit-level=high
npm run dev
```

The project runs on Vercel's Node.js runtime. `/api/generate` can require a long-running function; verify your Vercel plan supports its `maxDuration`, and otherwise implement asynchronous job polling before broad traffic. Configure all environment variables from `.env.example` and never commit `.env.local` or service-role keys.



### Admin dashboard
- [ ] Apply the versioned migrations using the [hosted setup instructions](README.md#hosted-setup) and verify the signup trigger and row-level security with two Supabase accounts.
- [ ] Set `PREP_STUDIO_SUPER_ADMIN_EMAIL` and `SUPABASE_SECRET_KEY` in the server environment and redeploy.
- [ ] Sign in with the configured email and confirm that it opens `/admin` with the `super_admin` role.
- [ ] Confirm that a regular account opens the workspace and receives a denial from `/api/admin/*`.
- [ ] Promote another account and confirm it can read the dashboard. Revoke its role and confirm immediate loss of access.
- [ ] Confirm users cannot alter `public.user_roles` through the public Supabase JS client.
- [ ] Confirm only the super admin can grant or revoke admin roles, and the super-admin account is protected.
