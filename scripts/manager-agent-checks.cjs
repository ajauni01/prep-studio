'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');const Module=require('node:module');const ts=require('typescript');
const root=path.resolve(__dirname,'..');
// Evaluate source modules with substitute specialist imports so the pipeline runs offline.
function load(rel,imports={}){
 const f=path.join(root,rel);const js=ts.transpileModule(fs.readFileSync(f,'utf8'),{fileName:f,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const m=new Module(f,module);m.filename=f;m.paths=module.paths;m.require=id=>id in imports?imports[id]:require(id);m._compile(js,f);return m.exports;
}
const strategyModule=load('lib/roadmap-specialist.ts');
const qaModule=load('lib/quality-specialist.ts');
const manager=load('lib/agent-orchestrator.ts',{
 './company-research-agent':{searchCompanySources:()=>{throw Error('Network must be mocked');},auditCompanySources:()=>{throw Error('Network must be mocked');}},
 './roadmap-specialist':strategyModule,'./quality-specialist':qaModule
});
const profile={company:'Alpha',role:'Software engineer',jobDescription:'SQL required',stack:['SQL','Python'],interviewStyle:'mixed',background:'PRIVATE RESUME',depth:'focused'};
const memo={narrative:'A cited company memo',searchedAt:new Date().toISOString(),sources:[{url:'https://public.example.org',title:'Public source'}],citations:[],evidence:[{id:'e1',url:'https://public.example.org',title:'Official company',excerpt:'Alpha builds software using SQL.',kind:'source-citation'}]};
const research={...memo,searchPerformed:true,verification:'source-linked',identityConfirmed:true,findings:[{id:'f1',statement:'Alpha builds software using SQL',evidenceIds:['e1'],category:'company',status:'source-linked'}],topics:[{topic:'SQL',reason:'Public documentation',evidenceIds:['e1']}],reportedQuestions:[],unknowns:[]};
const draft={overview:'Research summary',keyFindings:['HALLUCINATED CLAIM'],techSignals:[],culturalSignals:[],unknowns:[],questions:Array.from({length:8},(_,i)=>({id:`q${i}`,category:'technical',topic:'SQL',difficulty:'Foundation',scenario:'Database',question:`How do you implement database transaction number ${i+1}?`,answer:'Use explicit transaction boundaries and handle failures.',why:'Prevent corrupt writes',signals:[],followUps:[],confidence:'publicly reported',sourceUrl:'https://fake.example.org/question',estimatedMinutes:3,format:'short'})),quiz:Array.from({length:4},(_,i)=>({id:`m${i}`,topic:'SQL',scenario:'Database',question:'Which option?',options:['one','two','three','four'],correctIndex:i,explanation:'Example'})),askInterviewer:[],studyPlan:Array.from({length:7},(_,i)=>({day:i+1,title:`Day ${i+1}`,focus:'SQL',tasks:['Review a database example']}))};
// Check successful orchestration, then prove evidence and quality failures stop the pipeline.
(async()=>{
 const calls=[];
 // Record specialist calls in order and verify which inputs are handed to each stage.
 const overrides={source:async p=>{calls.push('search');assert.equal(p.company,'Alpha');return memo;},audit:async m=>{calls.push('audit');assert.equal(m,memo);return structuredClone(research);},roadmap:(p,r)=>{calls.push('strategy');return strategyModule.createRoadmapStrategy(p,r);},author:async(p,r,s)=>{calls.push('write');assert.equal(s.priorities[0].topic,'SQL');return structuredClone(draft);},quality:(pack,p,r,s)=>{calls.push('quality');return qaModule.reviewGeneratedPackage(pack,p,r,s);}};
 const result=await manager.runPrepStudioManager(profile,overrides.author,overrides);
 assert.deepEqual(calls,['search','audit','strategy','write','quality']);
 assert.equal(result.research.agentTrace.stages.length,5);
 assert(result.research.agentTrace.stages.every(s=>s.status==='completed'));
 assert.equal(result.data.questions[0].confidence,'role-aligned practice');
 assert.equal(result.data.questions[0].sourceUrl,'');
 assert.equal(result.data.keyFindings[0],'Alpha builds software using SQL');
 assert(!JSON.stringify(result.research.agentTrace).includes('PRIVATE RESUME'));
 let authorReached=false;
 await assert.rejects(()=>manager.runPrepStudioManager(profile,async()=>{authorReached=true;return draft;},{...overrides,audit:async()=>{throw Error('Rejected ambiguous identity')}}),/Rejected ambiguous identity/);
 assert.equal(authorReached,false,'Manager continued despite failed verification');
 const duplicate=structuredClone(draft);duplicate.questions[1].question=duplicate.questions[0].question;
 await assert.rejects(()=>manager.runPrepStudioManager(profile,overrides.author,{...overrides,author:async()=>duplicate}),/repeated interview questions/);
 console.log('PASS: manager specialists, authenticated evidence handoffs, deterministic QA, fail-closed audit, duplicate-rejection and privacy-safe trace.');
})().catch(e=>{console.error(e);process.exitCode=1;});
