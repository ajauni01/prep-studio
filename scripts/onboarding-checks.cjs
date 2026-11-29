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
for (const label of ['Skip tour', 'No signup needed', 'Company name', 'Job title', 'spokenMock', 'panelQuestions', 'onExploreDemo', 'onSignIn', 'onboarding-profile']) {
  assert(onboarding.includes(label), `Missing ${label}`);
}
assert(onboarding.includes('answer === 1'), 'The sample still distinguishes correct and incorrect answers.');
assert(onboarding.includes('onPrepare(profile, "free")') && studio.includes('createSelfGuided(p)'), 'Review starts a free plan without repeating setup.');
assert(onboarding.includes('onPrepare(profile, "research")') && studio.includes('setForm(p)'), 'Research carries the reviewed profile into workspace creation.');
assert(generation.includes('preferences.panelQuestions') && generation.includes('questionSplit'), 'Generation follows practice preferences.');
console.log('PASS: welcome, sample question, concise setup, and the free and research review actions.');
