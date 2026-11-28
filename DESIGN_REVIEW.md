# RoleReady Studio — design references and implementation notes

**Revision:** November 23, 2026
**Product:** Source-backed company research, interview practice and mock interviews.

## Why the original looked generic

- Purple/cyan glow and gradients competed with the product tasks.
- Repeated metrics, feature cards and badges suggested a landing-page template rather than a working product.
- Onboarding spent too much time *describing* features and not enough time *demonstrating* value.
- Dark onboarding and light interior workspace did not feel like one coherent product.

## Grounded design references (pattern study, not visual copying)

1. **Linear** — calmer UI and strong information hierarchy. Linear's 2026 refresh emphasizes scannability and focus. Adopt: quiet left navigation, restrained density, and consistently grouped workspace tools. Source: https://linear.app/now/behind-the-latest-design-refresh and https://linear.app/changelog/2026-03-12-ui-refresh
2. **Vercel dashboard** — direct path to the primary job: creating a project. Adopt: one clear company/role input task and supporting help at the point of use rather than an elaborate hero graphic. Source: https://vercel.com/docs/projects/overview
3. **Duolingo first lesson** — tangible proof through an actual exercise. Adopt: sample engineering problem with explanation, available before sign-in; *do not* copy mascot/gamification or manufacture urgency. Source: https://www.sec.gov/Archives/edgar/data/1562088/000162828026012494/duol-20251231.htm
4. **Raycast / command-focused developer tools** — keyboard-oriented, action-first workspaces. Adopt: the principle of short paths and real software affordances, not proprietary artwork or layouts. Source: https://www.raycast.com/
5. **Nielsen Norman Group** — progressive disclosure and optional contextual onboarding. Adopt: a skippable tour, just two required survey fields, optional advanced context; important actions surfaced where people need them. Sources: https://www.nngroup.com/articles/progressive-disclosure/ and https://www.nngroup.com/articles/mobile-app-onboarding/

## Original UI system implemented

- **Palette:** `#FBFAF7` warm-white canvas, `#282D29` ink, `#C35F41` copper accent, `#50785C` restrained success green. Avoid gratuitous glows and gradients.
- **Typography:** DM Sans for readable interface text; IBM Plex Mono for compact status/engineering metadata. Robust system fallbacks.
- **Geometry:** subtle 1 px boundaries, 7–12 px radii, high-contrast buttons, restrained elevation only for actual product windows.
- **Welcome:** left editorial headline + right realistic task interface (not a decorative chart), free exercise as primary CTA, optional tour and Google sign-in.
- **Tour:** 3 selectable contextual steps and one meaningful example panel, skippable.
- **Practice:** realistic concurrency scenario; answer-specific explanation; retry when incorrect.
- **Setup:** company and job title required; optional tech stack, experience, date and posting details; four interview modes as explicit editable choices.
- **Review:** shows the chosen employer, role and practice tracks before opening the workspace.
- **Workspace:** light sidebar and cards, simplified workspace creation, consistent surface language across setup and account views.

## Technical implementation

- Replaced `components/OnboardingExperience.tsx` with a functional workflow while keeping existing props, local storage, survey preferences and checkout callbacks.
- Added `app/refined.css`, imported after the original `app/globals.css`. Other screens remain functional and their most visible surfaces are restyled.
- Simplified the `components/Studio.tsx` create-page hero and tightened navigation labels.
- Added a self-contained, interactive HTML preview in `public/design-preview.html`; the downloadable same preview is outside the app package.
- Preserved Google and email authentication, rate limits and coding and audio tools.

## Limits and verification

- This is a **design implementation and source-level verification**, not user-tested proof of conversion uplift.
- The standalone interactive prototype was tested at 1440 px and 390 px widths in Chromium, including answer feedback, tour, survey validation and plan review. The static preview runs locally in the browser.
- Source smoke tests cover prior coding challenges and onboarding contracts. TSX parse checks pass.
- Use the [beta launch checklist](LAUNCH_CHECKLIST.md) to verify the deployed sign-in, onboarding and account flows.
