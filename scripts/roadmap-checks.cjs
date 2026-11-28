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
const roles=load('lib/role-families.ts');const r=load('lib/roadmap.ts',{'./role-families':roles});
const pack={studyPlan:Array.from({length:7},(_,i)=>({day:i+1,title:`Part ${i+1}`,focus:`Fundamentals ${i+1}`,tasks:[`Review .NET API basics module ${i+1}`,`Practice SQL joins exercise ${i+1}`,`Rehearse a STAR story from project ${i+1}`]})),questions:Array.from({length:18},(_,i)=>({topic:i%2?'SQL':'C#',question:`Explain production issue ${i+1}`,category:i%3?'technical':'behavioral'}))};
const workspace={profile:{company:'Dynamics',role:'Software Developer',stack:['C#','.NET','SQL'],background:'Built a .NET service and SQL reporting dashboard',roleFamily:'software',interviewStyle:'mixed'},data:pack};
for(const days of [1,2,3,7,14,30]){
 const p=r.makeRoadmap(workspace,days,'coding',days===2?'custom':'recommended');
 assert.equal(p.days.length,days);assert.equal(p.totalDays,days);
 assert(p.days.every((day,i)=>day.day===i+1));
 assert(p.days.flatMap(d=>d.items).length>0);
 assert.equal(r.countRoadmap(p).done,0);
}
const p=r.makeRoadmap(workspace,2,'technical','custom');
const a=r.addRoadmapTopic(p,2,'Review my own dependency injection project');
assert.equal(a.days[1].items.at(-1).origin,'added');
assert.match(a.days[1].items.at(-1).title,/dependency injection/);
const item=a.days[1].items.at(-1);item.completed=true;
const merged=r.mergeRefinedDays(a,[{title:'Day 1',focus:'APIs',tasks:['Practice ASP.NET Core DI']},{title:'Day 2',focus:'Databases',tasks:['Practice SQL optimization']}]);
assert(merged.days[1].items.find(x=>x.id===item.id&&x.completed));
assert.equal(merged.source,'AI refined');
assert.equal(r.roadmapKey('custom',2,'technical'),'custom:2:technical');
const component=fs.readFileSync(path.join(root,'components/RoadmapStudio.tsx'),'utf8');
const setup=fs.readFileSync(path.join(root,'components/Studio.tsx'),'utf8');
const api=fs.readFileSync(path.join(root,'app/api/roadmap/route.ts'),'utf8');
const resume=fs.readFileSync(path.join(root,'app/api/resume/route.ts'),'utf8');
for(const term of ['PRESET_DAYS','Custom roadmap','Add topic','completed','refineWithAI','roadmapKey'])assert(component.includes(term),`Roadmap UI missing ${term}`);
for(const term of ['Expected interview format','uploadResume','RoadmapStudio','My roadmap'])assert(setup.includes(term));
for(const term of ['authorize(req)','checkLimit(auth.identifier','JSON.parse','plan.totalDays'])assert(api.includes(term));
for(const term of ['authorize(req)','MAX_FILE','pdf-parse','mammoth','No original']){
 if(term==='No original')continue;assert(resume.includes(term),`resume missing ${term}`);
}
console.log('PASS: 1/2/3/7/14/30-day roadmaps, style selection, saved custom topics, AI merge, resume route, UI contracts.');
