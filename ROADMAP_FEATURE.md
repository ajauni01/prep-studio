# Prep Studio v8 — Role-aware, editable interview roadmap

## What's included

The **My roadmap** workspace view now presents an editable, progress-tracked study sequence. Candidates can start with **1-day cram, 3-day sprint, 7-day focused, 14-day thorough**, or create a **custom 1–30 day** schedule, including **2 days**.

Candidates choose an interview format: **mixed, technical Q&A, coding/practical, behavioral/STAR, scenario/case-based**. Existing research and generated company-specific question topics form the suggested tasks; format and role guide prioritization. The optional *Refine with AI* request sends the authenticated workspace role, job posting, relevant background, company research summary and question topics to the configured OpenAI or Groq provider for a newly generated timetable.

Candidates can **edit day titles, focus descriptions, topic text, time estimates; check off work; add and delete their own topics; reorder topics; switch between saved formats and durations; reset an individual plan; and export the currently active roadmap** as part of the interview packet. Custom topics and their completion status are preserved when asking AI to refine the roadmap.

## Résumé upload

The new workspace form offers **PDF, DOCX, TXT and MD** uploads (up to **3 MB**). A protected `/api/resume` route extracts text, returning only up to **4,500 characters**; the original file is **not saved** by this endpoint. The extracted résumé text remains editable in the background field and is then included in the candidate's workspace, AI interview generation, and roadmap refinement. The text may be synced to the candidate's Supabase workspace and sent to the configured AI provider when that candidate initiates research or refinement. Scanned image PDFs require manual text input; OCR is not included. Do not log uploaded content or expose it in analytics.

## Data model and API

- `Profile.interviewStyle` captures selected interview format.
- `PrepWorkspace.roadmaps` stores multiple independent saved plans; `activeRoadmapId` selects one.
- `lib/roadmap.ts` constructs a **local adaptation** from the AI-generated interview pack, so basic roadmap switching works without an additional AI call. It does **not** claim that its local adaptation is a fresh AI result.
- `POST /api/roadmap` creates an authenticated, quota-limited **AI refinement**. It validates day count and JSON output, is configured for OpenAI or Groq, and does not invent research sources.
- `POST /api/resume` accepts authenticated résumé uploads and returns extracted text; it does not persist files.

## Development checks

`npm test` runs 10 suites, including `scripts/roadmap-checks.cjs` for durations, custom topics, progress preservation, and UI/API contracts. TypeScript/TSX syntax was parsed using TypeScript 5.x. Full Next.js compilation and live API interactions are **not verified** in this archive because dependencies and external service credentials were not available to the test environment.

## Deployment

1. `npm install`, then `npm run typecheck`, `npm test`, `npm run build`.
2. Set existing authentication, AI provider, and database environment variables according to `.env.example`.
3. Test PDF/DOCX extraction, CORS/auth checks, saved roadmap syncing and full AI refinement with the actual deployment environment.
4. Deploy through Vercel and test with approved accounts before inviting users.

**Privacy note:** Uploaded résumé text and company research are not endorsements by the employer. Practice topics are suggested, not confirmed past interview questions. NeetCode's learning content is not copied; the roadmap merely uses a generic ordered study-path presentation.

### Version 9 — Company-sensitive ordering
Company-specific roadmap ranking now uses the supplied employer job description, sourced interview reports, and research-based technical signals before general role practice. Recommendations show *why* a topic is included and link to a directly supporting posting or reported interview question where available. When there is no employer-specific evidence, the UI explicitly says it is a general role plan. This is not a guarantee of interview questions; it prevents an unsupported "confirmed at employer" claim. All timeline choices and custom edits remain available.
