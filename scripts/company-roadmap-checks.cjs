const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');const Module=require('node:module');
const ts=require('typescript');
// Resolve repository-relative fixtures and source assertions from this script’s location.
const root=path.resolve(__dirname,'..'),read=(p)=>fs.readFileSync(path.join(root,p),'utf8');
// Evaluate TypeScript fixtures in memory with an explicit import map for project dependencies.
function load(rel,imports={}){const f=path.join(root,rel);const js=ts.transpileModule(read(rel),{fileName:f,compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;const m=new Module(f,module);m.filename=f;m.paths=module.paths;m.require=(id)=>imports[id]||require(id);m._compile(js,f);return m.exports;}
const families=load('lib/role-families.ts');const rm=load('lib/roadmap.ts',{'./role-families':families,'./company-links':load('lib/company-links.ts'),'./code-challenges':load('lib/code-challenges.ts'),'./sql-challenges':load('lib/sql-challenges.ts')});
const studies=[{day:1,focus:'Introduction',tasks:['Review SQL joins','Review React hooks','Review C# dependency injection','Review ArcGIS coordinate systems','Review cloud permissions']}];
const questions=[{topic:'SQL joins',question:'Build a reporting query',category:'technical',confidence:'role-aligned practice'},
 {topic:'ArcGIS coordinate systems',question:'Fix a map projection issue',category:'technical',confidence:'role-aligned practice'}];
// Create a minimal workspace for comparing different employers against the same practice material.
const company=(name,jd,techSignals,source=[])=>({profile:{company:name,role:'Software Engineer',roleFamily:'software',stack:[],jobDescription:jd,background:''},
 research:{searchPerformed:source.length>0,sources:source,narrative:''},data:{studyPlan:studies,questions,techSignals}});
const sql=rm.makeRoadmap(company('Dynamics','Strong SQL skills with joins and stored procedures',[]),1);
const gis=rm.makeRoadmap(company('MappingCo','Experience with ArcGIS coordinate systems and projections',[]),1);
assert.match(sql.days[0].items[0].title,/SQL/i);assert.match(gis.days[0].items[0].title,/ArcGIS/i);
assert.equal(sql.days[0].items[0].evidenceType,'job description');assert.equal(gis.days[0].items[0].evidenceType,'job description');
const noEvidence=rm.makeRoadmap(company('UnknownCo','',[]),3);
assert.equal(noEvidence.source,'research-based adaptation');
const custom=rm.addRoadmapTopic(sql,1,'Review my project');assert.equal(custom.days[0].items.at(-1).evidenceType,'custom');
assert.match(read('components/RoadmapStudio.tsx'),/item\.reason/);
console.log('PASS: company-specific roadmap ranking, transparent evidence labels, and custom topics.');
