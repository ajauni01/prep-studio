# Prep Studio API setup

Use keys issued to your own provider account. Store private keys in a git-ignored `.env.local` during development and in Vercel's Secret variables for hosted environments.

## Choose a research provider

- **Groq and Tavily** can support a small, lower-cost pilot. Create keys in [Groq Console](https://console.groq.com/keys) and [Tavily Dashboard](https://app.tavily.com/). Set `RESEARCH_PROVIDER=tavily`, `TAVILY_API_KEY` and `GROQ_API_KEY`. The source audit uses `GROQ_RESEARCH_MODEL`, which defaults to `openai/gpt-oss-120b`. Routine text generation uses `GROQ_CHAT_MODEL`, which defaults to `openai/gpt-oss-20b`. Review [Groq rate limits](https://console.groq.com/docs/rate-limits) and [Tavily allowances](https://help.tavily.com/articles/8298987937-billing-credits-usage-limits) in your accounts.
- **OpenAI** is the default research provider. Create a key in the [OpenAI API platform](https://platform.openai.com/api-keys) and set `OPENAI_API_KEY`. This path uses hosted web search and separately audited source annotations. Review [API pricing](https://openai.com/api/pricing/) before making requests.

Tavily search excerpts support a smaller source-backed starter pack. Check the original passages and keep confirmed employer findings, role-aligned practice and reported questions accurately labeled.

## Optional integrations

- **Speech**. Groq can transcribe audio. Optional continuous voice and live coding coaching use a short-lived token issued to signed-in users with `GEMINI_API_KEY`. Obtain a Gemini key through [Google AI Studio](https://aistudio.google.com/api-keys) and verify Live API model access before enabling it.
- **Hosted code execution**. Set `JUDGE0_URL` only for a dedicated, access-controlled [Judge0-compatible sandbox](https://github.com/judge0/judge0). The React and SQLite labs run within the browser.
- **Authentication and storage**. For [Supabase](https://supabase.com/dashboard), use the publishable key for browser requests, versioned migrations for workspaces, and a separate server-only key for administrator operations.

Before opening a hosted pilot, verify account quotas, provider retention terms, and that the app returns a clear error when a provider rejects or times out on a request.
