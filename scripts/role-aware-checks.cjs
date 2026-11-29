const fs=require('fs'),assert=require('node:assert/strict'),ts=require('typescript'),vm=require('vm');
const moduleFile='lib/role-families.ts';const src=fs.readFileSync(moduleFile,'utf8');
// Evaluate role-family inference without starting the app or calling a provider.
const transpiled=ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const mod={exports:{}};vm.runInNewContext(`(function(exports,module){${transpiled}\n})`,{})(mod.exports,mod);
const {ROLE_FAMILIES,inferRoleFamily,isRoleFamily,roleGuidance}=mod.exports;
for(const [title,expected] of [['GIS Technician','gis'],['GIS Software Developer','gis'],['DevOps Engineer','devops'],['SOC Security Analyst','cybersecurity'],['Data Analyst','data'],['IT Support Specialist','it'],['Software Engineer','software'],['Art Teacher','custom']])assert.equal(inferRoleFamily(title),expected,title);
assert.equal(ROLE_FAMILIES.length,8);assert(isRoleFamily('gis'));assert(!isRoleFamily('fake'));
assert(roleGuidance('gis','GIS Technician').includes('Do NOT force algorithms'));
for(const [file,tokens] of Object.entries({
 'components/RoleQuestions.tsx':['Technical practice','Short answers','RoleQAPractice','initialEnvironment="javascript"','showShortAnswers={false}'],
 'components/RoleQAPractice.tsx':['Try answering first','Show hint','Reveal answer','Example answer','Why it matters','Mark practiced','Short Q&A','Workplace scenario','/api/questions/expand','sourceUrl','Role-aligned practice'],
 'components/CodingStudio.tsx':["['qa','Short Q&A','?']",'RoleQAPractice'],
 'components/PrepPlanBuilder.tsx':['Answer format','Short Q&A (2-5 sentences)','format,roleFamily:active.profile.roleFamily'],
 'components/OnboardingExperience.tsx':['Career field','Question style','ROLE_FAMILIES'],
 'components/Studio.tsx':['Career field','Question format','Relevant tools and skills'],
 'app/api/questions/expand/route.ts':['questionFormat','roleGuidance(roleFamily,role)','format:questionFormat'],
 'app/api/generate/route.ts':['roleGuidance(family,p.role)','40% short Q&A','format:{type:"string",enum:["short","scenario"]}'],
 'lib/tavily-research.ts':['eligibleRolePassage','auditTavilyCompanySources'],
 'lib/types.ts':['roleFamily?: RoleFamilyId','questionStyle?: QuestionStyle','format?: "short" | "scenario"']
})){const s=fs.readFileSync(file,'utf8');for(const token of tokens)assert(s.includes(token),`${file}: missing ${token}`)}
console.log('PASS: 8 role families, role inference, short-answer and scenario options, practice tab, and role-aware generators.');
