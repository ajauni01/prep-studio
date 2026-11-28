# RoleReady AI — first-session experience: research and product decisions

## Goal
Let candidates try interview practice and see how their company, role and goals shape their workspace before they create an account.

## Evidence and translation into UX

1. **Short, contextual guidance beats a compulsory tour.** Nielsen Norman Group notes that push-revelation tutorials are overused and do not reliably improve task performance. RoleReady uses three short visual tour panels with visible `Skip tour` and `Try it free` actions. https://www.nngroup.com/articles/onboarding-tutorials/ and https://www.nngroup.com/articles/mobile-app-onboarding/
2. **Progressive disclosure reduces cognitive load.** NN/g recommends hiding advanced options until requested. Company and role are the only required fields; job description and background are under an optional disclosure. https://www.nngroup.com/articles/progressive-disclosure/ and https://www.nngroup.com/articles/4-principles-reduce-cognitive-load/
3. **Actionable feedback promotes learnability.** NN/g's heuristics call for immediate, clear system feedback and examples that facilitate recognition rather than memory. The free inventory-concurrency question gives explanation specific to the selected answer, not merely a score. https://www.nngroup.com/articles/ten-usability-heuristics/
4. **Let users experience competence and retain autonomy.** Self-Determination Theory suggests autonomy and competence support can improve motivation. The learner controls which tracks to include and can retry or skip the sample exercise. This is directional supporting research, not a validated prediction of purchase behavior. https://pubmed.ncbi.nlm.nih.gov/17761025/
5. **Avoid unnecessary sign-in and checkout friction.** Baymard's checkout research documents how forced account creation disrupts checkout. RoleReady *offers* Google or email sign-in first for saved progress but permits a non-billed free demo, while the actual paid purchase requires a verified account to associate access. https://baymard.com/research-articles/make-guest-checkout-prominent

## First-session flow

1. Welcome: social sign-in suggested; one obvious CTA to the tour and a secondary CTA to free practice.
2. Three optional tour panels: discover / practice / interview.
3. Free technical scenario: one inventory-race multiple-choice question, with explained feedback. Clearly fictional and local (not claimed as AI, live research or live grading).
4. Short setup: required company and job role; tech stack and interview date optional; four practice-mode toggles; optional job posting and personal background.
5. Review the customized plan and open the workspace. The sample workspace remains available.
6. Paid workspace: sourcing, contextual question banks, coding, voice practice and questions to ask the interviewer are part of the existing application. Premium routes remain protected by server-side session/entitlement verification.

## Acceptance tests

- Onboarding renders for a new account or guest. Returning users can go directly to their existing workspaces.
- Google button calls Supabase OAuth only if configured; never claims sign-in succeeded before the provider returns.
- Tour can be skipped. Free practice works without an account or provider request, has explicit fiction/sample labeling, and shows correct and incorrect feedback.
- Only company and role are required. Tech stack, behavioral and spoken mock options are editable. All user input is validated server-side on generation.
- Refreshing during onboarding preserves the current stage and survey draft.
- The complete product is accessible to keyboard users, marks current steps, has visible focus and supports reduced-motion settings.

## Metrics to instrument after consent and privacy review

- `onboarding_started`, `tour_started`, `tour_skipped`, `tour_finished`
- `sample_answered` (track success/failure, not answer text)
- `survey_submitted` (track number of selected modes; do not record raw company/job text unless separately justified)
- `checkout_started`, `checkout_completed_verified`, `research_started`, `first_practice_completed`

Measure practice exercise completion, survey completion, first meaningful practice and seven-day retention using privacy-respecting aggregation.

## Design rationale for the theme

Midnight navy surfaces with violet/cyan highlights create a focused 'practice studio' feeling. This is a brand choice, not a psychology-derived claim. Clear affordances, ample spacing, high contrast, mobile layout, accessible focus states, and a stable single-purpose CTA matter more than decorative effects.
