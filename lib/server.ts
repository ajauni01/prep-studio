import type { Profile } from "./types";
import {INTERVIEW_STYLES} from "./roadmap";
import {inferRoleFamily,isRoleFamily} from "./role-families";
import { supabasePublicConfigured } from './supabase-config';
import { createSupabaseAdminClient, createSupabaseUserClient, getAuthenticatedUser, isAllowedPrepStudioTester, supabaseAdminConfigured } from './supabase-server';
import { AIRequestError, aiErrorMessage, aiProviderError } from './ai-errors';

export function respondError(message: string, status = 400) {
  return Response.json({ error: message }, { status });
}

export function cleanProfile(value: unknown): Profile | null {
  if (!value || typeof value !== "object") return null;
  const x = value as Record<string,unknown>;
  const str = (key:string,max:number) => typeof x[key] === "string" ? (x[key] as string).trim().slice(0,max) : "";
  const company = str("company",120), role = str("role",120);
  if (company.length < 2 || role.length < 2) return null;
  const allowed = ["Intern","Junior","Mid-level","Senior","Staff / Lead"];
  return {
    company, role, roleFamily:isRoleFamily(x.roleFamily)?x.roleFamily:inferRoleFamily(role), questionStyle: x.questionStyle==="short" || x.questionStyle==="scenario"?x.questionStyle:"mixed", interviewStyle: INTERVIEW_STYLES.find(t=>t.value===x.interviewStyle)?.value||"mixed", companyUrl:str("companyUrl",250),jobUrl:str("jobUrl",400),
    level: (allowed.includes(str("level",30)) ? str("level",30) : "Junior") as Profile["level"],
    stack: Array.isArray(x.stack) ? x.stack.filter((s):s is string=> typeof s === "string").slice(0,18).map(s=>s.slice(0,45)) : [],
    jobDescription:str("jobDescription",9000), background:str("background",4500),
    interviewDate:str("interviewDate",20),depth: x.depth === "comprehensive" ? "comprehensive" : "focused",
    preferences: typeof x.preferences === "object" && x.preferences !== null ? {
      technical: (x.preferences as Record<string,unknown>).technical !== false,
      behavioral: (x.preferences as Record<string,unknown>).behavioral !== false,
      spokenMock: (x.preferences as Record<string,unknown>).spokenMock !== false,
      panelQuestions: (x.preferences as Record<string,unknown>).panelQuestions !== false
    } : undefined
  };
}

type Check = { ok:true; identifier:string } | {ok:false; message:string;status:number};
export async function authorize(request:Request):Promise<Check> {
  if(supabasePublicConfigured()){
    const user=await getAuthenticatedUser(request);
    if(!user)return {ok:false,message:"Please sign in to run AI research and feedback.",status:401};
    if(!isAllowedPrepStudioTester(user.id))return {ok:false,message:"This deployment's AI features are limited to approved test accounts.",status:403};
    return {ok:true,identifier:`user:${user.id}`};
  }
  if(process.env.PREP_STUDIO_TEST_USER_IDS?.trim())return {ok:false,message:"Sign-in for this test deployment is unavailable.",status:503};
  const code=process.env.APP_ACCESS_CODE;
  const forwardedIp = process.env.VERCEL === '1' ? request.headers.get('x-vercel-forwarded-for') : request.headers.get('x-forwarded-for');
  const ip=forwardedIp?.split(',')[0]?.trim().slice(0,64)||'local';
  if(code){
    if(request.headers.get("x-access-code")!==code)return {ok:false,message:"Enter your site's access code in Settings before using AI features.",status:401};
    return {ok:true,identifier:`ip:${ip}`};
  }
  if(process.env.NODE_ENV==="production")return {ok:false,message:"Sign-in for AI features is unavailable.",status:503};
  return {ok:true,identifier:`dev:${ip}`};
}

const localCounts = new Map<string,number>();
const dailyLimits = {
  generate: ['DAILY_GENERATION_LIMIT', 8],
  feedback: ['DAILY_FEEDBACK_LIMIT', 60],
  execute: ['DAILY_EXECUTION_LIMIT', 80],
  audio: ['DAILY_AUDIO_LIMIT', 20],
} as const;
export function distributedRateLimitConfigured() {
  return supabasePublicConfigured() || supabaseAdminConfigured() || Boolean(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN);
}
export async function checkLimit(identifier:string, kind:keyof typeof dailyLimits, request:Request):Promise<boolean> {
  const [setting, defaultLimit] = dailyLimits[kind];
  const configured = Number(process.env[setting] || defaultLimit);
  const limit = Number.isFinite(configured) ? Math.min(1000, Math.max(1, Math.floor(configured))) : defaultLimit;
  const date = new Date().toISOString().slice(0,10);
  const key = `roleready:${date}:${kind}:${identifier}`;
  const url = process.env.UPSTASH_REDIS_REST_URL, token=process.env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) {
    try {
      const res = await fetch(`${url.replace(/\/$/,"")}/pipeline`, {
        method:"POST",headers:{Authorization:`Bearer ${token}`,"Content-Type":"application/json"},
        body:JSON.stringify([["INCR",key],["EXPIRE",key,86400]]),signal:AbortSignal.timeout(8000)
      });
      if (!res.ok) return false;
      const results = await res.json() as {result:number}[];
      return Number.isSafeInteger(results?.[0]?.result) && results[0].result <= limit;
    } catch { return false; } // Fail closed when distributed limiter is configured.
  }
  if (identifier.startsWith('user:') && supabasePublicConfigured()) {
    try {
      const client = createSupabaseUserClient(request);
      if (!client) return false;
      const { data, error } = await client.rpc('consume_my_prep_studio_daily_limit', { p_kind: kind, p_limit: limit })
        .abortSignal(AbortSignal.timeout(8000));
      return !error && data === true;
    } catch { return false; }
  }
  if (supabaseAdminConfigured()) {
    try {
      const { data, error } = await createSupabaseAdminClient()
        .rpc('consume_prep_studio_daily_limit', { p_identifier: identifier, p_kind: kind, p_limit: limit })
        .abortSignal(AbortSignal.timeout(8000));
      return !error && data === true;
    } catch { return false; }
  }
  if (process.env.NODE_ENV === 'production') return false;
  const count = (localCounts.get(key)||0)+1;
  localCounts.set(key,count);
  return count <= limit;
}

export function extractText(json:unknown):string {
  const r = json as {output_text?:string; output?: Array<{type:string;content?:Array<{type:string;text?:string}>}>};
  if (r.output_text) return r.output_text;
  return (r.output||[]).filter(item=>item.type==="message").flatMap(item=>item.content||[]).filter(c=>c.type==="output_text").map(c=>c.text||"").join("\n");
}

export async function openAI(body:Record<string,unknown>, timeoutMs=105000):Promise<Record<string,unknown>> {
  if (!process.env.OPENAI_API_KEY) throw new AIRequestError("OpenAI is not configured.");
  const response = await fetch("https://api.openai.com/v1/responses", {
    method:"POST",headers:{"Authorization":`Bearer ${process.env.OPENAI_API_KEY}`,"Content-Type":"application/json"},
    body:JSON.stringify({...body,store:false}),signal:AbortSignal.timeout(timeoutMs),cache:"no-store"
  });
  if (!response.ok) throw aiProviderError('OpenAI', response.status);
  const json = await response.json() as Record<string,unknown>;
  if (json.status === 'incomplete') throw new AIRequestError('OpenAI output reached a token or time limit. Please retry with focused depth.');
  return json;
}

export function errorMessage(error:unknown) {
  return aiErrorMessage(error);
}
