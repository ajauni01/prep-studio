import 'server-only';
import type {RunLanguage} from '@/lib/code-challenges';

type ProviderLanguage={id:number;name:string};
type JudgeResult={status?:{id:number;description:string};stdout?:string|null;stderr?:string|null;compile_output?:string|null;message?:string|null;time?:string|null;memory?:number|null};
const CANDIDATES:Record<RunLanguage,RegExp[]>={
 javascript:[/^javascript \(node/i,/^javascript/i],typescript:[/^typescript/i],python:[/^python \(3/i,/^python 3/i],
 csharp:[/^c# \(/i,/^c#\b/i],java:[/^java \(/i,/^java\b/i],cpp:[/^c\+\+ \(g\+\+ 17/i,/^c\+\+ \(g\+\+/i,/^c\+\+\b/i]
};
/** Read the configured compiler base URL and require HTTPS for non-local deployments. */
function provider(){
 const raw=process.env.JUDGE0_URL?.trim().replace(/\/+$/,'');
 if(!raw)throw new Error('Remote execution is not configured. Add JUDGE0_URL to Vercel environment variables.');
 const https = /^https:\/\//i.test(raw);
 const localHttp = process.env.NODE_ENV !== 'production' && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(raw);
 if (!URL.canParse(raw) || !(https || localHttp)) {
  throw new Error('JUDGE0_URL must be a valid HTTPS URL, or a loopback HTTP URL in development.');
 }
 return raw;
}

/** Identify the supported RapidAPI hosts that need a separate credential and host header. */
function rapidApiHost(url:string) {
 const {hostname} = new URL(url);
 if (hostname === 'judge0-ce.p.rapidapi.com' || hostname === 'judge0-extra-ce.p.rapidapi.com') return hostname;
}

/** Make a bounded compiler request with the credentials for the configured service. */
async function requestJson(url: string, options: Pick<RequestInit, 'method' | 'body'> = {}, timeout = 12000): Promise<Record<string, unknown>> {
 const host = rapidApiHost(url);
 const headers = new Headers({ 'Content-Type': 'application/json' });
 if (host) {
  const key = process.env.JUDGE0_RAPID_API_KEY?.trim();
  if (!key) throw new Error('Set JUDGE0_RAPID_API_KEY to use Judge0 on RapidAPI.');
  headers.set('X-RapidAPI-Key', key);
  headers.set('X-RapidAPI-Host', host);
 } else if (process.env.JUDGE0_API_KEY) {
  headers.set(process.env.JUDGE0_API_KEY_HEADER || 'X-Auth-Token', process.env.JUDGE0_API_KEY);
 }
 const response = await fetch(url, {
  ...options,
  headers,
  redirect: host ? 'error' : 'follow',
  signal: AbortSignal.timeout(timeout),
  cache: 'no-store'
 });
 if(!response.ok){const msg=(await response.text().catch(()=>'')).slice(0,240);throw new Error(`Compiler service HTTP ${response.status}: ${msg}`);}
 return await response.json() as Record<string,unknown>;
}
const fallback:Record<RunLanguage,number>={javascript:63,typescript:74,python:71,csharp:51,java:62,cpp:54};
let cached:{expiry:number;value:ProviderLanguage[]}|undefined;
/** Resolve a language ID from an override or the cached provider catalog. Confirm fallback IDs against the catalog. */
export async function languageId(language:RunLanguage):Promise<number>{
 if(process.env.JUDGE0_LANGUAGE_IDS){try{const overrides=JSON.parse(process.env.JUDGE0_LANGUAGE_IDS) as Record<string,number>;if(Number.isInteger(overrides[language]))return overrides[language];}catch{}}
 let langs=cached?.expiry&&cached.expiry>Date.now()?cached.value:null;
 if(!langs){
  const value=await requestJson(`${provider()}/languages`,{},9500);
  const data=Array.isArray(value)?value:(value.languages||[]);
  langs=(data as ProviderLanguage[]).filter(x=>Number.isInteger(x.id)&&typeof x.name==='string');
  if(!langs.length)throw new Error('Compiler provider returned no available languages. Check JUDGE0_URL.');
  cached={expiry:Date.now()+120000,value:langs};
 }
 for(const r of CANDIDATES[language]){const choice=langs.find(x=>r.test(x.name));if(choice)return choice.id;}
 const common=fallback[language];if(langs.some(x=>x.id===common))return common;
 throw new Error(`${language} is not supported by the configured Judge0 service.`);
}
/** Convert an optional Judge0 base64 result field into UTF-8 text for the console. */
function decode(value:unknown):string{
 if(typeof value!=='string')return '';
 try{return Buffer.from(value,'base64').toString('utf8');}catch{return '';}
}
/** Submit source and input with sandbox limits, then poll for a completed result and bound the returned output. */
export async function executeJudge0(language:RunLanguage,source:string,stdin:string):Promise<{stdout:string;stderr:string;compileOutput:string;message:string;status:string;statusId:number;time:string;memory:number|null}>{
 const base=provider(),id=await languageId(language);
 const created=await requestJson(`${base}/submissions?base64_encoded=true`,{
  method:'POST',body:JSON.stringify({source_code:Buffer.from(source).toString('base64'),stdin:Buffer.from(stdin).toString('base64'),language_id:id,
    cpu_time_limit:3,wall_time_limit:8,memory_limit:128000,enable_network:false})
 },15000);
 const token=created.token;
 if(typeof token!=='string'||!/^[a-z0-9-]{8,100}$/i.test(token))throw new Error('Compiler did not return a submission token.');
 let result:JudgeResult|undefined;
 // Judge0 queues work asynchronously. Poll only a bounded number of times before returning a timeout.
 for(let i=0;i<13;i++){
  const r=await requestJson(`${base}/submissions/${token}?base64_encoded=true&fields=stdout,stderr,compile_output,message,time,memory,status`,{},12000);
  result=r as unknown as JudgeResult;
  if(result.status&&result.status.id>2)break;
  await new Promise(resolve=>setTimeout(resolve,850));
 }
 if(!result?.status||result.status.id<=2)throw new Error('Compiler timed out while waiting for a result. Try again.');
 return {stdout:decode(result.stdout).slice(0,16000),stderr:decode(result.stderr).slice(0,8000),compileOutput:decode(result.compile_output).slice(0,8000),message:decode(result.message).slice(0,2000),status:result.status.description||'Unknown',statusId:result.status.id,time:result.time||'',memory:result.memory??null};
}
/** Check the compiler settings for a valid endpoint and any required RapidAPI key. */
export function compilerConfigured() {
 try {
  return !rapidApiHost(provider()) || Boolean(process.env.JUDGE0_RAPID_API_KEY?.trim());
 } catch {
  return false;
 }
}
