import {authorize,checkLimit,respondError,errorMessage} from '@/lib/server';
import {JUDGE_CHALLENGES,LANGUAGES,type RunLanguage} from '@/lib/code-challenges';
import {HIDDEN_TESTS} from '@/lib/code-challenge-tests';
import {executeJudge0,compilerConfigured} from '@/lib/judge0';
export const runtime='nodejs';
export const maxDuration=90;
/** Report whether hosted execution is configured and which compiler languages the editor can offer. */
export async function GET(){return Response.json({configured:compilerConfigured(),languages:LANGUAGES.map(l=>l.id)},{headers:{'Cache-Control':'no-store'}});}
/** Run candidate code with supplied stdin or grade it against the server-owned cases for a built-in challenge. */
export async function POST(req:Request){
 const auth=await authorize(req);if(!auth.ok)return respondError(auth.message,auth.status);
 if(!compilerConfigured())return respondError('Compiler not configured. Set JUDGE0_URL and, for RapidAPI, JUDGE0_RAPID_API_KEY.',503);
 if(Number(req.headers.get('content-length')||0)>30000)return respondError('Request too large.',413);
 let body:Record<string,unknown>;
 try{body=await req.json();}catch{return respondError('Invalid JSON.');}
 const code=typeof body.code==='string'?body.code:'';
 const lang=body.language as RunLanguage;
 const mode=body.mode==='tests'?'tests':'custom';
 const task=JUDGE_CHALLENGES.find(t=>t.id===body.taskId&&t.language===lang);
 // Freeform runs never accept client-submitted hidden tests or a tests mode.
 const freeform=body.taskId==='freeform'&&mode==='custom';
 if(!LANGUAGES.some(l=>l.id===lang)||(!task&&!freeform)||code.trim().length<5||code.length>16000)return respondError('Choose a supported language and challenge and enter 5–16,000 characters of code.');
 const stdin=typeof body.stdin==='string'?body.stdin:'';
 if(stdin.length>4000)return respondError('Standard input cannot exceed 4,000 characters.');
 if(!await checkLimit(auth.identifier,'execute',req))return respondError('Daily execution limit reached.',429);
 try{
  if(mode==='custom'){
   const result=await executeJudge0(lang,code,stdin);
   return Response.json({mode:'custom',result});
  }
  if(!task)return respondError('AI-generated tickets support Run code only. Verified challenge tests are available for built-in challenges.');
  // Keep fixture selection on the server and expose detailed results only for the public samples.
  const tests=[...task.samples.map(x=>({...x,hidden:false})),...(HIDDEN_TESTS[task.id]||[]).map(x=>({...x,hidden:true}))];
  const results=[];
  for(let i=0;i<tests.length;i++){
   const t=tests[i];const run=await executeJudge0(lang,code,t.input);
   // Normalize line endings so output comparisons are consistent across compiler environments.
   const actual=run.stdout.trim().replace(/\r\n/g,'\n');const expected=t.output.trim().replace(/\r\n/g,'\n');
   const passed=run.statusId===3&&actual===expected;
   results.push({label:t.hidden?`Hidden test ${i-task.samples.length+1}`:`Sample ${i+1}`,hidden:t.hidden,passed,
    input:t.hidden?undefined:t.input,expected:t.hidden?undefined:expected,actual:t.hidden?undefined:actual,
    status:run.status,stderr:t.hidden?'':run.stderr.slice(0,1200),compileOutput:t.hidden?'':run.compileOutput.slice(0,1200),time:run.time,memory:run.memory});
   if(run.statusId===6)break; // compilation error: no need to submit again
  }
  return Response.json({mode:'tests',passed:results.filter(x=>x.passed).length,total:tests.length,results});
 }catch(e){return respondError(errorMessage(e),502);}
}
