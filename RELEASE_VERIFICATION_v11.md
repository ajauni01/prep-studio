# Prep Studio v11 — release verification, 2026-11-23

## Completed in this artifact

- Integrated bounded Company Research Agent into full `POST /api/generate` flow.
- Independent `POST /api/research` accepts an authenticated user and consumes the same research quota; fails when OpenAI key is missing.
- Search-provider **url_citation** annotations only: web-search discovered URLs with no cited context are not treated as evidence for facts.
- Source-link records, evidence-ledger dashboard, honest labels for AI-generated practice topics and exact-match candidate-reported questions.
- Evidence audit blocks invented source IDs and generic claims of employer-reported questions. Ambiguous company identity and no-citation scenarios produce errors, not a fabricated report.
- Résumé content remains out of the public employer research input; still available to candidate-private question personalization.
- Company-specific roadmap prioritization consumes the audited topic links with plain-language reasons.
- Visible brand changed to **Prep Studio**, brand metadata, public SEO copy and canonical/robots/sitemap route handling.
- Supabase roles, GIS, DevOps and cybersecurity practice, and the Monaco coding IDE.

## Tests completed in this environment

- `npm test`: **13 automated test scripts passed**, including malicious/private URL rejection, source provenance, made-up ID rejection, identity failure, résumé isolation, reported question gating, API mock integration, authentication contracts, and sample JS labs.
- **68 TypeScript/TSX source files** passed parsing and syntax transpilation with TypeScript.
- ZIP contents and CRC integrity verified on packaging.

## Not yet verified — production release blockers

- `npm install` / `npm run build` / `npm run typecheck` with real dependencies. The local offline npm registry cache is missing required packages; there is no tested `package-lock.json`.
- Actual OpenAI Responses API calls with web search and the configured tenant key. In particular, test annotations, JSON schema output, timeouts, model availability and provider costs for the intended account.
- Real Supabase Auth, user isolation, roles migration, Upstash distributed rate limiting, Judge0 execution and Gemini Live voice.
- Vercel deployed preview URL, serverless duration limits, structured JSON-LD / sitemap indexing and Google Search Console verification.
- Manual fact review of a sample of company citations and interview reports (including similarly named employers) and real user feedback.
