# Prep Studio beta launch checklist

## Build and deployment

- [ ] Install locked dependencies with `npm ci`, then run `npm test`, `npm run typecheck`, `npm run build`, and `npm audit --omit=dev --audit-level=high`.
- [ ] Apply the versioned Supabase migrations to the Prep Studio project. Use server-only credentials for privileged operations.
- [ ] Configure Vercel variables for the intended environment and verify the deployment origin, HTTPS and `/api/health`.
- [ ] Keep the hosted beta limited to approved tester accounts while validating provider quotas and the source checks below.

## Account and data access

- [ ] Sign in with the configured email and OAuth methods, reload, sign out and switch accounts.
- [ ] Verify two independent accounts cannot list, read, write or delete one another's workspaces.
- [ ] Verify administrator and user permissions with separate accounts. Confirm revocation takes effect on the next request.
- [ ] Confirm rate limits across simultaneous requests and unauthenticated access denial on AI routes.

## Onboarding and research

- [ ] Try role-based practice without an account. Verify that the exercise works and the answer explanation is clear.
- [ ] Walk through tour, survey and review. Reload to check draft persistence and carry the approved profile into the workspace.
- [ ] Generate reports for multiple employer and role pairs. Open citation links and compare the claims with supporting passages.
- [ ] Confirm ambiguous companies or insufficient evidence stop the research flow with a clear message.
- [ ] Check focused and comprehensive time limits, provider failure handling and protection of résumé data.

## Optional integrations

- [ ] Test transcription, microphone permissions, voice session expiry and fallbacks where a voice provider is configured.
- [ ] Run tests against the dedicated external code execution sandbox, including timeout and hidden-case output behavior.
- [ ] Verify browser-based React and SQLite labs on supported browsers and narrow screens.
- [ ] Review Terms, Privacy, support contact and configured provider disclosures before inviting external users.
