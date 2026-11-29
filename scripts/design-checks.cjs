const assert = require('node:assert/strict');
const fs = require('node:fs');
// Read source and styles used by the landing and workspace structure checks.
const read = file => fs.readFileSync(file, 'utf8');
const onboarding = read('components/OnboardingExperience.tsx');
const practice = read('components/RolePractice.tsx');
const css = read('app/refined.css');
const layout = read('app/layout.tsx');
const studio = read('components/Studio.tsx');
const preview = read('public/design-preview.html');

const welcomeNav = onboarding.match(/<nav\b[^>]*aria-label="Welcome navigation"[^>]*>([\s\S]*?)<\/nav>/)?.[1];
assert(welcomeNav?.includes('className="rr-theme-toggle"'), 'The welcome navbar includes the theme toggle.');
for (const label of ['Try a free question', 'How it works', 'Sample scenario', 'atomic database operation', 'Add job details', 'Choose practice types', 'Continue to my plan', 'Upload your résumé on the next step']) {
  assert(onboarding.includes(label), `Missing ${label}`);
}
assert(practice.includes('id="free-practice"') && practice.includes('See the answer checklist'));
for (const rule of ['.rr-welcome', '.rr-tour', '.rr-exercise', '.rr-survey', '.rr-unlock', '.sidebar', '.hero-create', '@media(max-width:600px)', 'prefers-reduced-motion']) {
  assert(css.includes(rule), `Missing ${rule}`);
}
assert(layout.includes('journey.css'));
assert(studio.includes('Build a plan for your next interview'));
assert(preview.includes('preview-app'));
console.log('PASS: landing, role practice, responsive theme, workspace, and standalone preview contracts.');
