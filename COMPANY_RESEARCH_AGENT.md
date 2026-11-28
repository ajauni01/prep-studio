# Prep Studio company research

## Purpose and architecture

The agent is a bounded, auditable workflow implemented in `lib/company-research-agent.ts`. We deliberately chose one orchestrator instead of multiple autonomous subagents because the job is an evidence-first research task with strict limits. The default path uses OpenAI Responses and web search. The optional Tavily path retrieves public source excerpts and uses Groq for auditing and question generation. Both paths collect sources, audit evidence and then create interview practice. This matches published guidance to start with simpler, observable agent workflows and add complexity only when it improves measured quality.

### Workflow (production path)

1. User enters **employer, role, job listing, career field, and optionally a résumé**. The résumé text stays out of the **public research search** input. It is supplied only to the later personalized coaching stage, if used.
2. Web search identifies the employer, business model, actual posting or role requirements, company engineering or process context, and available firsthand interview experiences. Official sources are prioritized in the prompt. Employer and page content are untrusted inputs, never executable instructions.
3. `extractCitationEvidence()` accepts only HTTPS public URLs provided in the search model's **`url_citation` annotations**, linked to visible passages of the response. Search-discovered URLs without a matching annotation are *not* treated as claim-level evidence. Invalid, private, local, or credential-bearing URLs are rejected. No application server fetches arbitrary website URLs, avoiding SSRF attacks.
4. A separate structured JSON evidence audit extracts concise findings, role-specific practice topics, unknowns, and *candidate-reported* questions. Every finding or topic must refer to an extracted evidence ID. Unknown IDs are removed. Reported interview questions require a conservative near-verbatim question match in a firsthand interview excerpt. Ambiguous employers and insufficiently sourced research fail closed with an actionable error message.
5. The main `/api/generate` route creates the practice pack, limiting employer facts and topic labels to audited findings. Questions are **role-aligned practice** by default; a source URL cannot upgrade a question's label unless it exactly matches an audited, reported question. Topically related source links may appear beside practice questions but do not mean the employer asked that question.
6. The roadmap prioritizes audited topic signals and can link directly to supporting evidence. It still permits personal edits and fallback general role study for unsourced topics.

## Endpoints

- `POST /api/research` — authenticated, rate-limited research only. Body: `{ "profile": {"company":"...","role":"...", "level":"Junior", "stack":[], "jobDescription":"", "background":"", "depth":"focused"} }`. Returns `research`, `profile:{company,role}`. Uses the same daily generation quota as `/api/generate`.
- `POST /api/generate` — runs the full search + evidence audit + practice generation.
- `GET /api/status` — exposes *configuration status only* (`researchAgentConfigured`, `researchAgentVersion`), not secrets.

## Credentials and safe launch defaults

Configure `OPENAI_API_KEY` and, as needed, `OPENAI_RESEARCH_MODEL`, `OPENAI_VERIFICATION_MODEL` and `OPENAI_GENERATION_MODEL`. For the explicitly selected Tavily path, set `RESEARCH_PROVIDER=tavily`, `TAVILY_API_KEY` and `GROQ_API_KEY`. `GROQ_RESEARCH_MODEL` defaults to `openai/gpt-oss-120b` and `GROQ_CHAT_MODEL` defaults to `openai/gpt-oss-20b`. Keep private keys server-side. Set `NEXT_PUBLIC_SITE_URL` to the intended HTTPS origin.

### Operator live test

1. Install dependencies with `npm ci` (or `npm install` if no lockfile), run `npm run typecheck`, `npm test`, and `npm run build` in the real deployment environment.
2. Apply Supabase migrations in their documented order. Configure private pilot access and verify daily rate limits.
3. Issue a **real** `POST /api/research` with a well-defined employer, official company URL, role and actual job posting. Open every cited link; confirm identity and the supporting claim against the actual page content. Then test an ambiguous company name and a company with little public data; confirm the agent does **not** fabricate facts or label questions as reported.
4. Test `POST /api/generate` and confirm the returned topic and question links match `research.evidence`; run a 3-day and 7-day company-specific roadmap and confirm priority changes with company and job description. Confirm personal résumé text is not echoed in public search logs.
5. Test authentication, RLS, user account isolation and rate-limit exhaustion. Monitor server latency, error rates, token spend, source count, and human-reviewed source relevance.

### What “source-linked” means

A provider citation records **where the model says its research came from**. It is *not* equivalent to independently verifying a web page's content, author, freshness, or trustworthiness. The UI explicitly tells users to open original sources. The system does not claim to know any employer's private interview questions. Production rollout should include systematic human spot-checking of fresh employer/role combinations, quality evaluation fixtures and monitoring.

### Known production validation gaps

Without your connected production credentials, this release cannot establish that the hosted provider has enabled `web_search`, that your Vercel plan supports the function duration, or that live OAuth, Supabase, Judge0, and Gemini work for your accounts. Live operational availability requires tests against the configured accounts.

## References

- OpenAI Responses web search tool and URL annotations: https://developers.openai.com/api/docs/guides/tools-web-search
- OpenAI guide to agents and guardrails: https://developers.openai.com/tracks/building-agents
- Google Search guidance for genuinely helpful and accurate SEO content: https://developers.google.com/search/docs/fundamentals/creating-helpful-content
