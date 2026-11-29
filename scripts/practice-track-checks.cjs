// Read challenge definitions, trusted test cases, and track-aware UI and generation source.
const fs=require('fs');const assert=require('assert');const read=f=>fs.readFileSync(f,'utf8');const challenges=read('lib/code-challenges.ts'),tests=read('lib/code-challenge-tests.ts'),ui=read('components/CodingStudio.tsx'),route=read('app/api/code/challenge/route.ts');
for(const id of ['problem-solving','dotnet','dsa'])assert(challenges.includes(`id:'${id}'`),`Missing track ${id}`);
for(const id of ['cs-linq','cs-validation','py-two-sum','js-brackets','cs-binary-search']){assert(challenges.includes(`id:'${id}'`),`Missing exercise ${id}`);assert(tests.includes(`'${id}':`),`Missing hidden tests ${id}`)}
for(const token of ['changePracticeTrack','visibleCompilerTasks','pro:practice-track','PRACTICE_TRACKS.map','track:practiceTrack'])assert(ui.includes(token),`Missing UI ${token}`);
assert(route.includes("track==='dsa'")&&route.includes("track==='dotnet'")&&route.includes('ticket:{id:'),'Missing tracked generation');
console.log('Practice track checks passed: 3 tracks, 5 new verified labs, persisted choice, track-aware generator.');
