# Prep Studio v12 — Source package and production gate

## Changes
- One Next.js/TypeScript app with a manager-led 5-specialist workflow; no separate agent deployment.
- Clear stage reporting in the Company Intelligence screen. Fail-closed on missing sources, unclear employer identity, malformed assessments, duplicate questions, and missing roadmap days.
- Web citations come from provider annotations. AI-written practice questions cannot claim to be exact employer-reported questions unless they match a conservatively verified firsthand report.
- Company-specific roadmap ordering based on audited topics and distinctly labeled candidate-supplied job-description skills.
- Collapsible, topic-aware real-world visual workflow diagrams in the coding studio.
- Admin and user role separation, site metadata, and multi-role practice.

## Checks on the original archive
- `npm test`: 15 source-level/mocked tests (including agent handoff, failure paths and visual cue checks).
- Syntax parsing for TypeScript/TSX source, including new manager, QA, UI, and research modules.
- ZIP CRC verified after packaging.

## Deployment verification
1. Install dependencies with `npm ci` and run `npm test`, `npm run typecheck`, and `npm run build`.
2. Apply the versioned Supabase migrations; verify RLS and admin role changes with real signed-in accounts.
3. Configure the selected research provider and test actual company research for several similarly named employers, broken links, false citations, firsthand interview claims, provider error rates, latency and cost.
4. Verify the workflow fits your Vercel plan's function duration limits. Research can take longer; consider a durable job queue before broad traffic.
5. Test Judge0 execution, Gemini Live voice, usage limits and abuse controls.
6. Preview-deploy on Vercel, run real-device usability and accessibility checks, check sitemap/robots/canonical metadata, domain and Search Console indexing.
7. Confirm privacy policy, résumé retention, provider disclosures and support contact before inviting users.

**Important:** Passing mocked tests does not mean the agents are running against live OpenAI, Supabase, or production infrastructure. No publicly hosted URL is included in this ZIP.
