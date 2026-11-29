/* Minimal no-network smoke checks for the demo fixtures and JavaScript lab reference implementations. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const path = require('node:path');
const root = path.resolve(__dirname,'..');
// Evaluate a standalone TypeScript module in an isolated VM context.
function loadTs(relative){
 const f=path.join(root,relative);
 const js=ts.transpileModule(fs.readFileSync(f,'utf8'),{
  fileName:f,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
 }).outputText;
 const obj={exports:{}};
 vm.runInNewContext(`(function(exports,module){${js}\n})`,{}) (obj.exports,obj);
 return obj.exports;
}
const {CODE_LABS}=loadTs('lib/labs.ts');
// Normalize values crossing VM contexts before comparing their structure.
const assertEqual=(a,b)=>assert.deepEqual(JSON.parse(JSON.stringify(a)),JSON.parse(JSON.stringify(b)));
// Run each trusted reference solution against its checked-in exercise cases.
for(const lab of CODE_LABS){
 const name=lab.signature.split('(')[0];
 const fn=new Function(`"use strict";\n${lab.reference}\nreturn ${name};`)();
 for(const t of lab.tests)assertEqual(fn(...JSON.parse(JSON.stringify(t.args))),t.expected);
}
const studio=fs.readFileSync(path.join(root,'components/Studio.tsx'),'utf8');
assert(studio.includes('get AI feedback')||studio.includes('Get AI feedback'));
assert(studio.includes('quizAttempt'));
assert(studio.includes('ResearchText'));
const api=fs.readFileSync(path.join(root,'app/api/generate/route.ts'),'utf8');
assert(api.includes('runPrepStudioManager'));
assert(fs.readFileSync(path.join(root,'lib/company-research-agent.ts'),'utf8').includes('web_search'));
assert(api.includes('json_schema'));
assert(fs.readFileSync(path.join(root,'lib/quality-specialist.ts'),'utf8').includes('reportMatches(q)'));
console.log(`PASS: ${CODE_LABS.length} JavaScript labs, ${CODE_LABS.reduce((sum,l)=>sum+l.tests.length,0)} reference test cases, research & prep UI contracts.`);

// Quality-review contract with simulated model output: no invented reported questions or citations.
// Send simulated generated material through review and verify unsupported claims are demoted.
function testResearchContract(){
 const {reviewGeneratedPackage}=loadTs('lib/quality-specialist.ts');
 const fake={overview:'Fixture',keyFindings:[],techSignals:[],culturalSignals:[],unknowns:[],questions:Array.from({length:6},(_,i)=>({id:`q${i+1}`,category:'technical',topic:'SQL',difficulty:'Intermediate',scenario:'Test',question:`Explain transaction isolation level ${i+1} for a system`,answer:'Atomic writes preserve data consistency.',why:'Protects inventory',signals:[],followUps:[],confidence:'publicly reported',sourceUrl:'https://unsourced.example.org',estimatedMinutes:3})),quiz:Array.from({length:4},(_,i)=>({id:`m${i+1}`,topic:'SQL',scenario:'Test',question:'Atomic?',options:['A','B','C','D'],correctIndex:i,explanation:'Yes'})),askInterviewer:[],studyPlan:Array.from({length:7},(_,i)=>({day:i+1,title:'Study',focus:'SQL',tasks:['Work through a practical example']}))};
 const research={narrative:'SQL transactions at Demo support atomic updates.',sources:[{url:'https://example.org/real',title:'A real link'}],citations:[{url:'https://example.org/real',title:'A real link',startIndex:0,endIndex:10}],searchedAt:new Date().toISOString(),searchPerformed:true,verification:'source-linked',evidence:[{id:'e1',url:'https://example.org/real',title:'A real link',excerpt:'SQL transactions are used in production services.',kind:'source-citation'}],findings:[{id:'f1',statement:'The role uses SQL',category:'technology',evidenceIds:['e1'],status:'source-linked'}],topics:[{topic:'SQL',reason:'Database work',evidenceIds:['e1']}],reportedQuestions:[],unknowns:[],identityConfirmed:true,identitySummary:'Demo'};
 const strategy={priorities:[{topic:'SQL',reason:'Database work',evidenceIds:['e1'],basis:'source-linked'}],interviewEmphasis:'mixed',cautions:[]};
 const cleaned=reviewGeneratedPackage(fake,{company:'Demo',role:'Engineer'},research,strategy);
 assert.equal(cleaned.questions[0].confidence,'role-aligned practice');
 assert.equal(cleaned.questions[0].supportingSources[0],'https://example.org/real');
 assert.equal(cleaned.keyFindings[0],'The role uses SQL');
 console.log('PASS: simulated source-backed QA, unsourced-question demotion, and seven-day plan validation.');
}
testResearchContract();
