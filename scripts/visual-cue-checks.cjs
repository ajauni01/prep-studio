'use strict';
const assert=require('node:assert/strict');const fs=require('node:fs');const ts=require('typescript');const Module=require('node:module');const path=require('node:path');const root=path.resolve(__dirname,'..');
// Compile the guide so its exported classifier can run directly in Node.
const f=path.join(root,'components/VisualConceptGuide.tsx'),js=ts.transpileModule(fs.readFileSync(f,'utf8'),{fileName:f,compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).outputText;
// Stub icons and JSX rendering while keeping the guide’s classification logic intact.
const m=new Module(f,module);m.filename=f;m.paths=module.paths;m.require=id=>id==='lucide-react'?{}:id==='react/jsx-runtime'?{jsx:()=>null,jsxs:()=>null}:require(id);m._compile(js,f);
const get=m.exports.getVisualConcept;
assert.equal(get('Dependency injection in ASP.NET Core','Any scenario').name,'Dependency injection');
assert.equal(get('SQL transaction and deadlock','Any scenario').name,'Database reliability');
assert.equal(get('REST API controller','Any scenario').name,'API workflow');
assert.equal(get('General string parsing','Any scenario').name,'Problem-solving workflow');
const studio=fs.readFileSync(path.join(root,'components/CodingStudio.tsx'),'utf8');
assert(studio.includes('<VisualConceptGuide topic={currentTask?.title'));assert(fs.readFileSync(f,'utf8').includes('not a claim about the target employer'));
console.log('PASS: contextual real-world visual workflow cues, role-aware examples and claim disclosures.');
