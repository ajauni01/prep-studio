const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');const Module=require('node:module');
const ts=require('typescript');const root=path.resolve(__dirname,'..');
// Transpile a source module in memory and substitute provider dependencies by import path.
function load(rel,imports={}){
 const f=path.join(root,rel),source=fs.readFileSync(f,'utf8');
 const js=ts.transpileModule(source,{fileName:f,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const m=new Module(f,module);m.filename=f;m.paths=module.paths;m.require=(id)=>id in imports?imports[id]:require(id);m._compile(js,f);return m.exports;
}
// Use the production parsers and error types with an offline provider fixture.
const aiErrors=load('lib/ai-errors.ts');
const companyLinks=load('lib/company-links.ts');
const agent=load('lib/company-research-agent.ts',{'./ai-errors':aiErrors,'./company-links':companyLinks,'./server':{extractText:r=>r.output_text||r.output.filter(x=>x.type==='message').flatMap(x=>x.content||[]).map(x=>x.text||'').join('\n'),openAI:async()=>{throw Error('No live calls in tests');}}});
const groq=load('lib/groq.ts',{'./ai-errors':aiErrors});
const tavily=load('lib/tavily-research.ts',{'./ai-errors':aiErrors,'./company-research-agent':agent,'./groq':groq});
const provider=load('lib/research-provider.ts',{'./company-research-agent':agent,'./tavily-research':tavily});
for(const url of ['http://company.com/careers','javascript:alert(1)','https://127.0.0.1/private','https://user:pass@company.com','https://localhost/admin','https://10.0.0.8','https://example.test/','https://sub.example.invalid/']){
 assert.equal(agent.safePublicUrl(url),null,`unsafe source accepted: ${url}`);
}
assert.equal(agent.safePublicUrl('https://www.example.org/path?q=1#footer'),'https://www.example.org/path?q=1');
const employerLinks={companyUrl:'https://company-alpha.example.org',jobUrl:'https://jobs.example.org/listings?id=12#details'};
assert.deepEqual(companyLinks.validateCompanyLinks({...employerLinks,jobUrl:' '+employerLinks.jobUrl+' '}),{ok:true,...employerLinks});
for(const invalid of ['', 'company-alpha.example.org','http://company-alpha.example.org','https://localhost/admin','https://jobs.example.org/space here','https://jobs.example.org/'+ 'a'.repeat(400)]){
 assert.equal(companyLinks.validateCompanyLinks({...employerLinks,jobUrl:invalid}).field,'jobUrl');
}
const narrative="Company Alpha builds warehouse software. [1]\n\nAn applicant reported an interview question: 'How would you design a queue?' [2]";
// Attach the exact narrative offsets of a citation marker to the simulated provider response.
const cited=(url,title,token)=>({type:'url_citation',url,title,start_index:narrative.indexOf(token),end_index:narrative.indexOf(token)+token.length});
const response={output:[{type:'web_search_call',action:{sources:[{url:'https://injected.example.org/NO_CITATION',title:'Discovered only'}]}},{type:'message',content:[{type:'output_text',text:narrative,annotations:[cited('https://company-alpha.example.org/about','Company Alpha','[1]'),cited('https://interviews.example.org/alpha','Firsthand report','[2]')]}]}]};
const extracted=agent.extractCitationEvidence(response,narrative);
assert.equal(extracted.actualWebSearch,true);
assert.equal(extracted.evidence.length,2);
assert.equal(extracted.sources.length,2);
assert(!extracted.sources.some(x=>x.url.includes('NO_CITATION')),'uncited source should not be trusted');
assert.equal(agent.isSupportedReportedQuestion('How would you design a queue?',extracted.evidence[1],true),true);
assert.equal(agent.isSupportedReportedQuestion('Tell me about a time you led a team',extracted.evidence[1],true),false);
assert.equal(agent.isSupportedReportedQuestion('How would you design a queue?',extracted.evidence[1],false),false);
const structured={identityConfirmed:true,identitySummary:'Company Alpha software',findings:[{statement:'Company Alpha builds warehouse software',category:'company',evidenceIds:['e1']},{statement:'The company uses SQL',category:'technology',evidenceIds:['made-up']},{statement:'A public applicant shared a question',category:'interview',evidenceIds:['e2']}],topics:[{topic:'Warehousing systems',reason:'Their business domain',evidenceIds:['e1']},{topic:'Hidden topic',reason:'Not supported',evidenceIds:['e999']}],reportedQuestions:[{question:'How would you design a queue?',evidenceId:'e2',firstHand:true},{question:'Describe your family',evidenceId:'e2',firstHand:true}],unknowns:['No public details on scoring criteria']};
const valid=agent.validateSynthesis(structured,extracted.evidence,narrative);
assert.equal(valid.findings.length,2);assert.equal(valid.topics.length,1);assert.equal(valid.reportedQuestions.length,1);
const profile={company:'Company Alpha',role:'Developer',companyUrl:'',jobUrl:'',level:'Junior',stack:['SQL'],jobDescription:'Experience with SQL, databases, and cloud systems.',background:'SECRET CANDIDATE RESUME NOT FOR RESEARCH',depth:'focused'};

// Exercise provider selection, source verification, and interview generation without network calls.
async function checkTavilyProvider(){
 const envKeys=['TAVILY_API_KEY','GROQ_API_KEY','OPENAI_API_KEY','RESEARCH_PROVIDER','GROQ_RESEARCH_MODEL','GROQ_ASSESSMENT_MODEL'];
 const originalEnv=Object.fromEntries(envKeys.map(key=>[key,process.env[key]]));
 const originalFetch=global.fetch;
 try{
  process.env.OPENAI_API_KEY='fixture-openai';
  process.env.TAVILY_API_KEY='fixture-tavily';
  process.env.GROQ_API_KEY='fixture-groq';
  delete process.env.RESEARCH_PROVIDER;
  delete process.env.GROQ_RESEARCH_MODEL;
  delete process.env.GROQ_ASSESSMENT_MODEL;
  assert.equal(provider.getResearchProvider().kind,'openai');
  process.env.RESEARCH_PROVIDER='tavily';
  delete process.env.TAVILY_API_KEY;
  assert.equal(provider.getResearchProvider(),null,'Explicit provider must not silently switch to OpenAI');
  process.env.TAVILY_API_KEY='fixture-tavily';
  const selected=provider.getResearchProvider();
  assert.equal(selected.kind,'tavily');

  const employerQuote='Company Alpha builds warehouse operations software.';
  const roleQuote='The Developer role at Company Alpha requires using SQL to support warehouse operations.';
  const question='How would you design a queue?';
  const urls=['https://company-alpha.example.org/about','https://company-alpha.example.org/jobs/developer','https://reports.example.org/alpha'];
  const groups=[
   [{url:urls[0],title:'Company Alpha official',content:employerQuote},{url:'https://router.local./admin',title:'Unsafe',content:'Nonpublic source cannot be attached.'}],
   [{url:urls[1],title:'Company Alpha Developer role',content:roleQuote}],
   [{url:urls[2],title:'My Company Alpha interview',content:`During my interview at Company Alpha, they asked me: ${question}`},{url:'https://reports.example.org/fake',title:'Company Alpha generic questions',content:`Common practice questions include: ${question}`}]
  ];
  let searchCalls=0;
  let auditCalls=0;
  let assessmentCalls=0;
  const validAudit={
   identityConfirmed:true,
   findings:[{evidenceId:'e1',quote:employerQuote,category:'company'},{evidenceId:'e2',quote:roleQuote,category:'role'},{evidenceId:'e2',quote:'This claim was invented by the model.',category:'technology'}],
   topics:[{evidenceId:'e2',topic:'SQL',quote:roleQuote},{evidenceId:'e2',topic:'Artificial intelligence',quote:roleQuote}],
   reportedQuestions:[{evidenceId:'e3',question},{evidenceId:'e4',question}]
  };
  const assessment={
   questions:Array.from({length:6},(_,index)=>({id:`q${index+1}`,category:'technical',topic:'SQL',difficulty:'Foundation',scenario:'Warehouse reporting',question:`What is the best SQL approach for task ${index+1}?`,answer:'Check constraints first, then choose a query that preserves data integrity.',why:'Practice querying operational data.',signals:['Checks constraints'],followUps:[],confidence:'publicly reported',sourceUrl:'https://fake.example.org/',estimatedMinutes:3,format:'short'})),
   quiz:Array.from({length:4},(_,index)=>({id:`m${index+1}`,topic:'SQL',scenario:'Warehouse reporting',question:`Which SQL option suits task ${index+1}?`,options:['A','B','C','D'],correctIndex:index,explanation:'Check the query constraints.'})),
   askInterviewer:[],
   studyPlan:Array.from({length:7},(_,index)=>({day:index+1,title:`Study session ${index+1}`,focus:'SQL',tasks:['Work through a query example.']}))
  };
  // Route search, audit, and assessment calls to their fixtures and check what leaves the app.
  global.fetch=async (target,options)=>{
   const body=JSON.parse(options.body);
   assert.equal(options.cache,'no-store');
   assert.equal(options.signal.aborted,false);
   assert(!options.body.includes('SECRET_URL_TOKEN'));
   const schema=body.response_format?.json_schema;
   if(schema?.name==='compact_interview_package'){
    assert.equal(target,'https://api.groq.com/openai/v1/chat/completions');
    assert.equal(body.model,'openai/gpt-oss-20b');
    assert.equal(body.max_completion_tokens,3050);
    assert.equal(schema.strict,true);
    assessmentCalls++;
    return Response.json({choices:[{message:{content:JSON.stringify(assessment)}}]});
   }
   assert(!options.body.includes('SECRET CANDIDATE RESUME'));
   assert(!options.body.includes('PRIVATE JOB DESCRIPTION'));
   if(target==='https://api.tavily.com/search'){
    assert.equal(body.search_depth,'basic');
    assert.equal(body.include_answer,false);
    assert.equal(body.auto_parameters,false);
    assert(!body.query.includes('/private-path'));
    return Response.json({results:groups[searchCalls++%groups.length]});
   }
   assert.equal(target,'https://api.groq.com/openai/v1/chat/completions');
   assert.equal(body.model,'openai/gpt-oss-120b');
   assert.equal(body.response_format.json_schema.strict,true);
   assert.equal(body.max_completion_tokens,1300);
   assert.equal(body.tools,undefined);
   assert.equal(body.stream,false);
   auditCalls++;
   return Response.json({choices:[{message:{content:JSON.stringify(validAudit),reasoning:'private model reasoning'}}]});
  };
  const memo=await selected.source({...profile,companyUrl:'https://company-alpha.example.org/private-path?token=SECRET_URL_TOKEN',jobDescription:'PRIVATE JOB DESCRIPTION'});
  const audited=await selected.audit(memo);
  assert.equal(searchCalls,3);
  assert.equal(auditCalls,1);
  assert.equal(audited.verification,'source-linked');
  assert.deepEqual(audited.sources.map(source=>source.url),urls);
  assert.deepEqual(audited.findings.map(finding=>finding.statement),[employerQuote,roleQuote]);
  assert.deepEqual(audited.topics.map(topic=>topic.topic),['SQL']);
  assert.deepEqual(audited.reportedQuestions.map(report=>report.question),[question]);
  assert.equal(audited.narrative.slice(audited.citations[1].startIndex,audited.citations[1].endIndex),'[2]');
  assert(!JSON.stringify(audited).includes('private model reasoning'));
  await assert.rejects(()=>tavily.auditTavilyCompanySources({...memo,employerHost:'unrelated.example.org'},async()=>JSON.stringify(validAudit)),/could not establish the employer identity/);
  await assert.rejects(()=>tavily.auditTavilyCompanySources(memo,async()=>JSON.stringify({...validAudit,findings:[validAudit.findings[0],validAudit.findings[2]]})),/could not establish the employer identity and relevant role details/);

  const manager=load('lib/agent-orchestrator.ts',{
   './company-research-agent':agent,'./roadmap-specialist':load('lib/roadmap-specialist.ts'),
   './quality-specialist':load('lib/quality-specialist.ts')
  });
  let quotaChecks=0;
  const route=load('app/api/generate/route.ts',{
   '@/lib/ai-errors':aiErrors,'@/lib/groq':groq,'@/lib/research-provider':provider,
   '@/lib/company-links':companyLinks,
   '@/lib/agent-orchestrator':manager,'@/lib/role-families':load('lib/role-families.ts'),
   '@/lib/server':{
    authorize:async()=>({ok:true,identifier:'user:fixture'}),checkLimit:async()=>{quotaChecks++;return true;},cleanProfile:value=>value,
    errorMessage:aiErrors.aiErrorMessage,respondError:(error,status=400)=>Response.json({error},{status}),
    openAI:async()=>{throw Error('The opt-in Tavily route must not call OpenAI');}
   }
  });
  const invalid=await route.POST(new Request('https://prepstudio.example.org/api/generate',{
   method:'POST',body:JSON.stringify({profile:{...profile,companyUrl:employerLinks.companyUrl}})
  }));
  assert.equal(invalid.status,400);
  assert.match((await invalid.json()).error,/job posting link/);
  assert.equal(quotaChecks,0);
  const missingDescription=await route.POST(new Request('https://prepstudio.example.org/api/generate',{
   method:'POST',body:JSON.stringify({profile:{...profile,...employerLinks,jobDescription:'Too short'}})
  }));
  assert.equal(missingDescription.status,400);
  assert.match((await missingDescription.json()).error,/job description/);
  assert.equal(quotaChecks,0);
  const packed=await route.POST(new Request('https://prepstudio.example.org/api/generate',{
   method:'POST',body:JSON.stringify({profile:{...profile,...employerLinks,preferences:{panelQuestions:false}}})
  }));
  assert.equal(packed.status,200);
  assert.equal(packed.headers.get('cache-control'),'private, no-store');
  const result=await packed.json();
  assert.equal(quotaChecks,1);
  assert.equal(result.profile.jobUrl,employerLinks.jobUrl);
  assert.equal(assessmentCalls,1);
  assert.equal(result.limitedPack,true);
  assert.equal(result.research.agentTrace.stages.length,5);
  assert.equal(result.data.questions[0].confidence,'role-aligned practice');
  assert.equal(result.data.questions[0].sourceUrl,'');
  assert.equal(result.data.questions[0].supportingSources[0],urls[1]);

  // Simulate rate limiting with a sensitive response body to verify errors omit provider details.
  global.fetch=async()=>Response.json({error:{message:'SECRET body copied from prompt'}},{status:429});
  await assert.rejects(()=>groq.groqChat([{role:'user',content:'test'}]),error=>/usage or rate limit/.test(error.message)&&!error.message.includes('SECRET'));
  await assert.rejects(()=>selected.source(profile),error=>/usage or rate limit/.test(error.message)&&!error.message.includes('SECRET'));
 } finally {
  global.fetch=originalFetch;
  for(const key of envKeys) if(originalEnv[key]===undefined)delete process.env[key];else process.env[key]=originalEnv[key];
 }
}

// Run the OpenAI-format evidence checks before exercising the optional provider.
(async()=>{
 let callIndex=0;let seenSearchBody;
 // Require a search-backed memo first and a schema-based evidence review second.
 const fakeCall=async body=>{
  callIndex++;
  if(callIndex===1){seenSearchBody=JSON.stringify(body);assert(seenSearchBody.includes('web_search'));return response;}
  if(callIndex===2){assert(JSON.stringify(body).includes('json_schema'));return {output_text:JSON.stringify(structured)};}
  throw Error('Unexpected extra call');
 };
 const research=await agent.runCompanyResearchAgent({...profile,jobUrl:'https://company-alpha.example.org/jobs/developer?token=PRIVATE_JOB_LINK_TOKEN'},fakeCall);
 assert.equal(callIndex,2);
 assert.equal(research.verification,'source-linked');
 assert.equal(research.findings.length,2);
 assert.equal(research.reportedQuestions.length,1);
 assert.equal(research.sources.length,2);
 assert(!seenSearchBody.includes('SECRET CANDIDATE RESUME'),'personal résumé sent into public web search');
 assert(!seenSearchBody.includes('Experience with SQL'),'pasted job description sent into public web search');
 assert(!seenSearchBody.includes('PRIVATE_JOB_LINK_TOKEN'),'candidate URL query data sent into public web search');
 const split='Initial segment.\n'+narrative;
 const splitResponse={output:[response.output[0],{type:'message',content:[{type:'output_text',text:'Initial segment.'},response.output[1].content[0]]}]};
 const splitEvidence=agent.extractCitationEvidence(splitResponse,split);
 assert.equal(split.slice(splitEvidence.citations[0].startIndex,splitEvidence.citations[0].endIndex),'[1]');
 // Simulate a provider returning a memo without calling its search tool.
 const noSearch=async()=>({output:[{type:'message',content:[{type:'output_text',text:narrative,annotations:[]}]}]});
 await assert.rejects(()=>agent.runCompanyResearchAgent(profile,noSearch),/did not run its search tool/);
 // Simulate a successful search that produced no citeable evidence.
 const noCitations=async()=>({output:[{type:'web_search_call'},{type:'message',content:[{type:'output_text',text:'Company data',annotations:[]}]}]});
 await assert.rejects(()=>agent.runCompanyResearchAgent(profile,noCitations),/no usable source citations/);
 // Simulate an audit that cannot confirm which employer the sources describe.
 const mistaken=async body=>body.tools?response:{output_text:JSON.stringify({...structured,identityConfirmed:false})};
 await assert.rejects(()=>agent.runCompanyResearchAgent(profile,mistaken),/could not establish/);
 await checkTavilyProvider();
 const qa=fs.readFileSync(path.join(root,'lib/quality-specialist.ts'),'utf8');
 assert(qa.includes('data.keyFindings=(research.findings||[])'));
 assert(qa.includes('reportMatches(q)'));
 assert(qa.includes('supportingSources'));
 const status=fs.readFileSync(path.join(root,'app/api/research/route.ts'),'utf8');
 assert(status.includes("authorize(request)"));assert(status.includes("checkLimit(auth.identifier,'generate',request)"));
 console.log('PASS: OpenAI and opt-in Tavily/Groq source provenance, exact excerpt and identity checks, private input isolation, fail-closed quotas and no fabricated citations.');
})().catch(e=>{console.error(e);process.exitCode=1;});
