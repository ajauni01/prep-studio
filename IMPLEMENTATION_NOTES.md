# Prep Studio feature expansion — November 2026

This release builds directly on the last RoleReady Studio source. Existing local-storage keys named `roleready:` are **deliberately preserved** so the rebrand does not silently discard prior browser workspaces.

## Changes

- **Brand**: Prep Studio — “Build an interview plan that is actually yours.” Original understated editorial theme preserved. Naming is provisional until trademark and domain clearance.
- **Custom interview builder**: candidates can compose new questions, select researched and manually added questions, generate 3–8 targeted technical/behavioral/system-design questions per request, group them into practice or custom mock sections, and save section answers. All generated questions labeled `role-aligned practice` unless a specific cited public report really supports a question.
- **Realistic dependency-injection challenge**: C# interface/constructor injection exercise with two sample cases plus private predefined hidden tests. It uses a standalone console host; it does not claim to run a real ASP.NET server.
- **Any-topic coding ticket**: input a topic and language to generate a fictional production scenario, goal, starter code, hint, and illustrative sample input/output. It runs on isolated Judge0 with custom stdin only. **No verified hidden tests for generated problems.** AI review performs static analysis, not actual verification.
- **Always-on voice during code editing**: microphone can remain open while the candidate edits. A Gemini Live WebSocket carries continuous two-way audio, interruption, transcripts, short text messages, and updated code context. Live voice also works in technical, behavioral and panel mock interviews, with hypothetical panel answers clearly distinguished.
- **Fallback providers**: Groq for browser-assisted company research, text coaching, custom questions, static code review and transcription; Gemini REST text fallback. Optional OpenAI remains the fuller research engine.

## Security and confidence

- All external AI inference is on authenticated metered routes; provider secrets remain server-side. Gemini ephemeral Live tokens are short-lived and can be used once.
- User code executes only on a separately configured Judge0-compatible sandbox. Built-in hidden test inputs/outputs are not sent to the client.
- The generated coding-ticket compiler mode permits `Run code` but **not** `Submit tests`; client-authored test definitions cannot be treated as trusted server-grade test cases.
- External search output is untrusted content. A company research pack does not imply the company endorsed it or that practice questions appeared in actual interviews.
- Free tiers have provider, commercial-use, privacy, and rate-limit constraints; you must create your own keys and test your quota.
- **Deployment verification**. Run `npm ci`, `npm test`, `npm run typecheck` and `npm run build`. Test hosted code sandbox isolation, authentication, two-account database access, rate limits, and live requests against the configured AI provider.
