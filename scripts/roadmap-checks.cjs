const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const ts=require('typescript');
const Module=require('node:module');
const root=path.resolve(__dirname,'..');
function load(rel,importMap={}){
 const file=path.join(root,rel),source=fs.readFileSync(file,'utf8');
 const transformed=ts.transpileModule(source,{fileName:file,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const mod=new Module(file,module);mod.filename=file;mod.paths=module.paths;
 mod.require=function(id){if(importMap[id])return importMap[id];return require(id);};
 mod._compile(transformed,file);return mod.exports;
}
const r=load('lib/roadmap.ts',{'./company-links':load('lib/company-links.ts'),'./code-challenges':load('lib/code-challenges.ts'),'./sql-challenges':load('lib/sql-challenges.ts')});
const pack={
 studyPlan:Array.from({length:7},(_,i)=>({day:i+1,title:`Part ${i+1}`,focus:`Fundamentals ${i+1}`,tasks:[`Review .NET API basics module ${i+1}`,`Practice SQL joins exercise ${i+1}`,`Rehearse a STAR story from project ${i+1}`]})),
 questions:Array.from({length:18},(_,i)=>({id:`question-${i+1}`,topic:i%2?'SQL':'C#',question:`Explain production issue ${i+1}`,category:['technical','behavioral','coding'][i%3]})),
 quiz:[],techSignals:[],culturalSignals:[],keyFindings:[],
};
const workspace={id:'w1',profile:{company:'Dynamics',role:'Software Developer',stack:['C#','.NET','SQL'],background:'Built a .NET service and SQL reporting dashboard',roleFamily:'software',interviewStyle:'mixed'},research:{sources:[],topics:[],findings:[]},data:pack,completed:{'question-1':true},answers:{'qa:question-2':'I improved the service.'},feedbacks:{},voiceAttempts:[{id:'voice-1',mode:'technical',questionId:'question-1',prompt:'Practice a technical question',answer:'A saved answer',createdAt:'2026-01-01'}],mockInterviewSessions:[{id:'session-done',runId:'run-1',mode:'technical',startedAt:'2026-02-01T10:00:00Z',endedAt:'2026-02-01T10:10:00Z',status:'completed'},{id:'session-cut',runId:'run-2',mode:'behavioral',startedAt:'2026-02-02T10:00:00Z',endedAt:'2026-02-02T10:02:00Z',status:'interrupted'}],companyInsightInteractions:['https://example.com/report','https://example.com/report#top','https://example.com/report','https://example.com/old-source']};
workspace.research.sources=[{title:'Company report',url:'https://example.com/report'},{title:'Company report duplicate',url:'https://example.com/report#section'},{title:'Engineering blog',url:'https://example.com/engineering'}];
const originalQuestions=JSON.stringify(workspace.data.questions),originalAnswers=JSON.stringify(workspace.answers);
assert.deepEqual(r.PRESET_DAYS,[1,3,7,14,30]);
assert.deepEqual(r.preparationTargets(1),{technical:15,behavioral:10,coding:5});
assert.deepEqual(r.preparationTargets(3),{technical:25,behavioral:25,coding:25});
assert.deepEqual(r.preparationTargets(7),{technical:50,behavioral:50,coding:50});
assert.deepEqual(r.preparationTargets(14),{technical:100,behavioral:100,coding:100});
assert.deepEqual(r.preparationTargets(30),{technical:200,behavioral:200,coding:200});
assert.deepEqual(r.cramSchedule(360).map(({title,minutes})=>[title,minutes]),[
 ['Company Intelligence',30],['Technical Questions',120],['Behavioral Questions',60],
 ['Coding Practice',90],['Full Mock Interview',45],['Final Review',15],
]);
for(const minutes of [60,210,360,720]){
 const schedule=r.cramSchedule(minutes);
 assert.equal(schedule.reduce((total,block)=>total+block.minutes,0),minutes,'cram schedule should fit available preparation time');
 assert(schedule.every(block=>block.minutes>=0),'schedule blocks must not receive negative time');
}
assert.equal(r.makeRoadmap(workspace,1).availableMinutes,360,'cram schedule should default to six hours');
for(const days of r.PRESET_DAYS){
 const plan=r.makeRoadmap(workspace,days,'coding','recommended');
 assert.equal(plan.days.length,days);assert.equal(plan.totalDays,days);
 assert(plan.days.every((day,i)=>day.day===i+1));
 assert.equal(r.countRoadmap(plan).total,workspace.data.studyPlan.reduce((n,d)=>n+d.tasks.length,0)+workspace.data.questions.length);
 const question=plan.days.flatMap(d=>d.items).find(item=>item.sourceId==='question:question-1');
 assert(question.completed,'saved question completion should be reflected at every duration');
}
const reportedWorkspace={
 ...workspace,
 research:{...workspace.research,searchPerformed:true,verification:'source-linked',sources:[{title:'Interview report',url:'https://example.com/interview'}]},
 data:{...workspace.data,questions:workspace.data.questions.map(question=>question.id==='question-1'?{...question,confidence:'publicly reported',sourceUrl:'https://example.com/interview'}:question)},
};
const cramPlan=r.makeRoadmap(reportedWorkspace,1);
const cramItems=cramPlan.days.flatMap(day=>day.items);
assert.equal(cramItems[0].sourceId,'question:question-1','verified reported questions should lead cram priorities');
assert(cramItems.some(item=>item.priority==='Must Know'));
assert(cramItems.some(item=>item.priority==='Should Know'));
assert(cramItems.some(item=>item.priority==='Good to Know'));
const plan=r.makeRoadmap(workspace,7);
const branches=r.buildRoadmapTree({...workspace,completed:{...workspace.completed,'pro-solved:cs-di':true,'sql-solved:sql-revenue':true}},plan);
assert.deepEqual(branches.map(b=>b.id),['technical','behavioral','coding','mock-interview','company-intelligence']);
assert.equal(branches.length,5);
assert.equal(branches.find(b=>b.id==='mock-interview').nodes.length,2,'voice attempts are not full mock sessions');
assert.equal(branches.find(b=>b.id==='mock-interview').nodes.filter(n=>n.completed).length,1,'only completed sessions count as done');
assert.equal(branches.find(b=>b.id==='company-intelligence').nodes.length,3,'source URLs are unique across current and saved interactions');
assert.equal(branches.find(b=>b.id==='company-intelligence').nodes.filter(n=>n.completed).length,2);
assert(branches.find(b=>b.id==='technical').nodes.some(n=>n.questionId==='question-1'&&n.completed));
assert(branches.find(b=>b.id==='behavioral').nodes.some(n=>n.questionId==='question-2'&&n.completed));
assert(branches.find(b=>b.id==='coding').nodes.some(n=>n.sourceId==='coding-lab:cs-di'&&n.completed),'completed built-in coding labs should count toward roadmap progress');
assert(branches.find(b=>b.id==='coding').nodes.some(n=>n.sourceId==='coding-lab:sql-revenue'&&n.completed),'completed SQL labs should count toward roadmap progress');
assert.equal(JSON.stringify(workspace.data.questions),originalQuestions,'roadmap changes must not rewrite source questions');
assert.equal(JSON.stringify(workspace.answers),originalAnswers,'roadmap changes must not rewrite saved answers');

const sourceItem=plan.days.flatMap(d=>d.items).find(item=>item.sourceId==='question:question-3');
const checked={...plan,days:plan.days.map(d=>({...d,items:d.items.map(item=>item.id===sourceItem.id?{...item,completed:true}:item)}))};
const changedDuration=r.makeRoadmap({...workspace,roadmaps:{[plan.id]:checked}},14);
assert(changedDuration.days.flatMap(d=>d.items).find(item=>item.sourceId===sourceItem.sourceId).completed,'completion must carry to another duration');
const empty={...workspace,data:{...workspace.data,studyPlan:[],questions:[],quiz:[],techSignals:[],culturalSignals:[],keyFindings:[]},research:{sources:[],topics:[],findings:[]},mockInterviewSessions:[],voiceAttempts:[],companyInsightInteractions:[]};
assert.equal(r.makeRoadmap(empty,7).days.flatMap(d=>d.items).length,0,'empty workspace must not receive invented topics');
assert(r.buildRoadmapTree(empty).filter(branch=>branch.id!=='coding').every(branch=>branch.nodes.length===0),'an empty workspace should not receive fabricated research or study topics');

const added=r.addRoadmapTopic(plan,2,'Review my own dependency injection project');
assert.equal(added.days[1].items.at(-1).origin,'added');
assert.match(added.days[1].items.at(-1).title,/dependency injection/);
const customTopic=added.days[1].items.at(-1);
customTopic.completed=true;
const withCustom=r.makeRoadmap({...workspace,roadmaps:{[plan.id]:added}},14);
assert(withCustom.days.flatMap(d=>d.items).some(item=>item.sourceId===customTopic.sourceId&&item.completed),'custom topics and their completion must carry to a new duration');
const editedSource=plan.days.flatMap(d=>d.items).find(item=>item.sourceId==='question:question-3');
const editedPlan={...plan,days:plan.days.map(day=>({...day,items:day.items.map(item=>item.id===editedSource.id?{...item,title:'My revised coding topic',origin:'added',completed:true}:item)}))};
const withEdit=r.makeRoadmap({...workspace,roadmaps:{[plan.id]:editedPlan}},14);
assert(withEdit.days.flatMap(d=>d.items).some(item=>item.sourceId===editedSource.sourceId&&item.title==='My revised coding topic'&&item.completed),'edited topics and completion must carry to a new duration');
const custom={...added,kind:'custom'};
const customItem=custom.days[1].items.at(-1);customItem.completed=true;
const merged=r.mergeRefinedDays(custom,[{title:'Day 1',focus:'APIs',tasks:['Practice ASP.NET Core DI']},{title:'Day 2',focus:'Databases',tasks:['Practice SQL optimization']}]);
assert(merged.days[1].items.find(x=>x.id===customItem.id&&x.completed));
assert.equal(merged.source,'AI refined');
assert.equal(r.roadmapKey('custom',2,'technical'),'custom:2:technical');
assert.equal(r.sourceUrlKey('https://example.com/report#section'),'https://example.com/report');
const component=fs.readFileSync(path.join(root,'components/RoadmapStudio.tsx'),'utf8');
const setup=fs.readFileSync(path.join(root,'components/Studio.tsx'),'utf8');
const api=fs.readFileSync(path.join(root,'app/api/roadmap/route.ts'),'utf8');
for(const term of ['PRESET_DAYS','buildRoadmapTree','Interview readiness','DAILY SCHEDULE','Add topic','completed','refineWithAI','roadmapKey','onSection(branch.id)','focusNode(node,branch.id)','Recommended question targets','Available preparation time','Start five-round cram mock'])assert(component.includes(term),`Roadmap UI missing ${term}`);
for(const term of ['Expected interview format','uploadResume','RoadmapStudio','onChange={patchCurrent}','buildRoadmapTree(active,currentRoadmap)'])assert(setup.includes(term));
for(const term of ['authorize(req)','checkLimit(auth.identifier','JSON.parse','plan.totalDays'])assert(api.includes(term));
const voice=fs.readFileSync(path.join(root,'components/VoiceInterview.tsx'),'utf8');
const codingCoach=fs.readFileSync(path.join(root,'components/LiveCodingCoach.tsx'),'utf8');
for(const term of ["['introduction','behavioral','technical','coding','ask']","mode==='coding'","<CodingStudio","finishCodingRound","maxMinutes={cramMode?5:8}"])assert(voice.includes(term),`Cram mock UI missing ${term}`);
for(const term of ['cramMode?:boolean','source-linked company research','Cram mock voice sends microphone audio'])assert(codingCoach.includes(term),`Cram audio context missing ${term}`);
console.log('PASS: all five durations and targets, cram schedule and priorities, preserved progress, coding/audio stages, and UI/API contracts.');
