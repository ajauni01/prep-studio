import assert from 'node:assert/strict';
import { cleanCommunitySearch, validateCommunityPost } from '../lib/community.ts';

const validSubmission = {
  categorySlug: 'software-engineering',
  company: ' Example Corp ',
  jobTitle: 'Backend Engineer',
  industry: '',
  interviewMonth: '2026-11',
  experienceLevel: 'mid',
  interviewFormat: 'video',
  interviewStages: ['technical', 'behavioral'],
  difficulty: 'moderate',
  technicalTopics: ['SQL', 'SQL', 'API design'],
  behavioralTopics: [],
  codingTopics: ['arrays'],
  experience: 'The process had a recruiter screen, a technical conversation, and a final discussion. I focused on explaining trade-offs.',
  preparationAdvice: 'Review the role requirements and practice explaining your reasoning.',
  doDifferently: '',
  outcome: 'offer',
  anonymous: true,
  displayName: 'This must not be public',
  guidelinesAccepted: true,
};

const valid = validateCommunityPost(validSubmission);
assert.equal(valid.ok, true);
if (valid.ok) {
  assert.equal(valid.value.company, 'Example Corp');
  assert.deepEqual(valid.value.technicalTopics, ['SQL', 'API design']);
  assert.equal(valid.value.displayName, null);
  assert.equal(valid.value.interviewMonth, '2026-11-01');
}

for (const invalid of [
  { ...validSubmission, experience: 'Too short.' },
  { ...validSubmission, guidelinesAccepted: false },
  { ...validSubmission, interviewStages: ['invented-stage'] },
  { ...validSubmission, experienceLevel: 'super-secret' },
  { ...validSubmission, interviewMonth: '2026-13' },
  { ...validSubmission, company: 'A' },
]) {
  assert.equal(validateCommunityPost(invalid).ok, false, 'Invalid community submissions are rejected.');
}

const named = validateCommunityPost({ ...validSubmission, anonymous: false, displayName: 'Candidate' });
assert.equal(named.ok, true);
if (named.ok) assert.equal(named.value.displayName, 'Candidate');
assert.equal(cleanCommunitySearch('Acme, Inc. 50%_ & role').includes('%'), false);
assert.equal(cleanCommunitySearch('a'.repeat(200)).length, 100);

console.log('PASS: community submission validation, anonymity, topics, dates, and bounded search.');
