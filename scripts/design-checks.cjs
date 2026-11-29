const assert = require('node:assert/strict');
const fs = require('node:fs');
// Read source and styles used by the landing and workspace structure checks.
const read = file => fs.readFileSync(file, 'utf8');
const onboarding = read('components/OnboardingExperience.tsx');
const landing = read('components/LandingSections.tsx');
const practice = read('components/RolePractice.tsx');
const css = read('app/refined.css');
const layout = read('app/layout.tsx');
const studio = read('components/Studio.tsx');
const workspaceStyles = read('app/workspace-ux.css');
const roadmapStyles = read('app/roadmap.css');
const hero = read('components/HeroWorkflowPreview.tsx');
const heroStyles = read('components/HeroWorkflowPreview.module.css');
const preview = read('public/design-preview.html');

const welcomeNav = onboarding.match(/<nav\b[^>]*aria-label="Welcome navigation"[^>]*>([\s\S]*?)<\/nav>/)?.[1];
assert(welcomeNav?.includes('className="rr-theme-toggle"'), 'The welcome navbar includes the theme toggle.');
for (const label of ['How it works', 'Sample scenario', 'atomic database operation', 'Add job details', 'Choose practice types', 'Continue to my plan', 'Upload your résumé on the next step', 'href="/community"']) {
  assert(onboarding.includes(label), `Missing ${label}`);
}
assert(practice.includes('id="free-practice"') && practice.includes('See the answer checklist') && onboarding.includes('free-practice'));
for (const phrase of ['Remove the clutter.', 'Prepare with confidence.', 'Build a clear interview plan', 'company research']) {
  assert(onboarding.includes(phrase), `Missing welcome hero message: ${phrase}`);
}
for (const feature of ['1 Day · Cram Mode', '7 Days · Default', 'duration_selected', 'Must Know', 'Should Know', 'Good to Know', 'Frequently asked questions', 'role-specific plan', 'self-reported community experiences']) {
  assert(landing.includes(feature), `Missing landing journey feature: ${feature}`);
}
assert(onboarding.includes('Build My Preparation Plan') && onboarding.includes('Explore a Sample Plan'));
assert(onboarding.includes('LandingSections'));
for (const stage of ['Build a plan', 'Find your focus', 'Practice', 'Get interview-ready']) {
  assert(hero.includes(`label: "${stage}"`), `Missing workflow preview stage: ${stage}`);
}
assert(hero.includes('(index+1)%scenes.length') && hero.includes('aria-label="Platform walkthrough"'));
assert(hero.includes('STEP {index+1} OF {scenes.length}') && hero.includes('const SCENE_DURATION = 2800'));
assert(heroStyles.includes('.processProgress span') && heroStyles.includes('prefers-reduced-motion'));
for (const detail of ['Role-relevant keywords', 'Your 7-day roadmap', 'Rehearse questions out loud', 'progress-in']) {
  assert(hero.includes(detail) || heroStyles.includes(detail), `Missing workflow preview detail: ${detail}`);
}
for (const rule of ['.rr-welcome', '.rr-tour', '.rr-exercise', '.rr-survey', '.rr-unlock', '.sidebar', '.hero-create', '@media(max-width:600px)', 'prefers-reduced-motion']) {
  assert(css.includes(rule), `Missing ${rule}`);
}
assert(layout.includes('journey.css'));
assert(studio.includes('Build a plan for your next interview'));
for (const variable of ['--surface: #242a26', '--border: #3b463e', '--muted: #aeb9af', '--text: #e8eee8']) {
  assert(workspaceStyles.includes(variable), `Dark workspace theme is missing ${variable}`);
}
assert(roadmapStyles.includes('.shell[data-theme="dark"] .pc-rm-branch-dot.complete'));
assert(preview.includes('preview-app'));
console.log('PASS: landing, role practice, responsive theme, workspace, and standalone preview contracts.');
