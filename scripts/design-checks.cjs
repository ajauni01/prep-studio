const assert=require('node:assert/strict');const fs=require('node:fs');
const read=(p)=>fs.readFileSync(p,'utf8');
const ui=read('components/OnboardingExperience.tsx');const css=read('app/refined.css');const layout=read('app/layout.tsx');const studio=read('components/Studio.tsx');const preview=read('public/design-preview.html');
const welcomeNav = ui.match(/<nav\b[^>]*aria-label="Welcome navigation"[^>]*>([\s\S]*?)<\/nav>/)?.[1];
assert(welcomeNav?.includes('className="rr-theme-toggle"'), 'The welcome navbar must include the theme toggle.');
for(const s of ['Try a question for your role','Skip tour','Live scenario','atomic database operation','Company name','Job title','spokenMock','panelQuestions','Your answers personalize','Continue to workspace','onPrepare'])assert(ui.includes(s),s+' missing');
for(const s of ['.rr-welcome','.rr-tour','.rr-exercise','.rr-survey','.rr-unlock','.sidebar','.hero-create','.rr-plan-features','@media(max-width:600px)','prefers-reduced-motion'])assert(css.includes(s),s+' missing');
assert(layout.includes('refined.css'));assert(studio.includes('Build a plan for your next interview'));assert(preview.includes('preview-app'));
console.log('PASS: redesigned first-use journey, responsive theme, workspace restyle and preview source contracts.');
