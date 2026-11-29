const fs = require('node:fs');
const assert = require('node:assert/strict');
// Read the pages and generation route that share the onboarding handoff contract.
const read = file => fs.readFileSync(file, 'utf8');
const onboarding = read('components/OnboardingExperience.tsx');
const studio = read('components/Studio.tsx');
const generation = read('app/api/generate/route.ts');

for (const stage of ['welcome', 'tour', 'exercise', 'survey', 'review']) {
  assert(onboarding.includes(`"${stage}"`), `Missing ${stage} stage`);
}
for (const label of ['Skip tour', 'No signup needed', 'Company name', 'Job title', 'Company website', 'Job posting link', 'spokenMock', 'panelQuestions', 'onExploreDemo', 'onSignIn', 'onboarding-profile', 'My Dashboard']) {
  assert(onboarding.includes(label), `Missing ${label}`);
}
for (const field of ['companyUrl', 'jobUrl']) {
  assert.match(onboarding, new RegExp(`<input name="${field}" type="url"[^>]+required`));
}
assert(onboarding.includes('answer === 1'), 'The sample still distinguishes correct and incorrect answers.');
assert(onboarding.includes('validateCompanyLinks(parsed).ok ? "review" : "survey"'), 'Older drafts reopen the form when links need attention.');
assert(onboarding.includes('prepare("free")') && studio.includes('setForm(p)') && studio.includes('go("create")'), 'Every reviewed plan continues to the required-input builder.');
assert(onboarding.includes('prepare("research")') && studio.includes('setResearchFirst(mode==="research")'), 'Research carries the reviewed profile and selected mode into workspace creation.');
assert.match(studio, /<input name="jobUrl" type="url" required/);
assert.match(studio, /<input name="companyUrl" type="url" required/);
assert.match(studio, /Job description \(required\)<textarea[^>]+minLength=\{30\} required/);
assert(studio.includes('Upload your résumé before creating a plan.'), 'Both plan creation paths require an imported résumé.');
assert(studio.includes('className="topbar-dashboard"'), 'Saved plans expose a My Dashboard navigation control.');
assert(studio.includes('Import plan to My Dashboard') && studio.includes('setBrowserPlan(null)'), 'Browser-only plans are explicitly recoverable after sign-in.');
assert(studio.includes('className="icon-btn theme-toggle"'), 'The theme control remains available in the workspace.');
for (const label of ['Technical Questions', 'Behavioral Questions', 'Coding Practice', 'Mock Interview', 'Company Intelligence']) {
  assert(studio.includes(label), `Missing workspace destination: ${label}`);
}
assert(studio.includes('setActiveId(w.id);go("plan")'), 'New plans open directly to their roadmap.');
assert(generation.includes('jobDescription.trim().length < 30'), 'The API enforces the required job description.');
assert(generation.includes('preferences.panelQuestions') && generation.includes('questionSplit'), 'Generation follows practice preferences.');
console.log('PASS: onboarding handoff, required plan inputs, roadmap-first navigation, and persistent dashboard/theme navigation.');
