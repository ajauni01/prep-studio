import {authorize,checkLimit,respondError} from '@/lib/server';
import {groqChat,flexibleCoach} from '@/lib/groq';
import type {Category,Difficulty,Question} from '@/lib/types';
import {inferRoleFamily,isRoleFamily,roleGuidance} from '@/lib/role-families';
export const runtime='nodejs';export const maxDuration=70;
const cats:Category[]=['technical','behavioral','coding','system_design'];
const levels:Difficulty[]=['Foundation','Intermediate','Advanced'];
/** Create additional practice questions for a selected topic, role, and format within the feedback quota. */
export async function POST(request:Request){
 const auth=await authorize(request);if(!auth.ok)return respondError(auth.message,auth.status);
 if(!process.env.GROQ_API_KEY&&!process.env.GEMINI_API_KEY)return respondError('Configure GROQ_API_KEY or GEMINI_API_KEY to generate additional questions.',503);
 if(Number(request.headers.get('content-length')||0)>14000)return respondError('Request too large.',413);
 let input:Record<string,unknown>;try{input=await request.json();}catch{return respondError('Invalid JSON.');}
 const company=String(input.company||'').trim().slice(0,110),role=String(input.role||'').trim().slice(0,110),topic=String(input.topic||'').trim().slice(0,130),level=String(input.level||'Junior').slice(0,30);
 const category=cats.includes(input.category as Category)?input.category as Category:'technical';
 const count=Math.min(8,Math.max(1,Math.trunc(Number(input.count)||4)));
 const questionFormat=input.format==='short'?'short':'scenario';
 const roleFamily=isRoleFamily(input.roleFamily)?input.roleFamily:inferRoleFamily(role);
 if(!company||!role||!topic)return respondError('Company, role and a topic are required.');
 if(!await checkLimit(auth.identifier,'feedback',request))return respondError('Your AI generation allowance is exhausted.',429);
 const prompt=`Produce JSON ONLY in the form {"questions":[{"topic":"","difficulty":"Foundation","scenario":"","question":"","answer":"","why":"","signals":[""],"followUps":[""]}]}. No Markdown. Exactly ${count} NON-REPEATING interview practice questions about ${topic}, category ${category}, level ${level}, for a ${role} applying to ${company}. ${roleGuidance(roleFamily,role)} Format: ${questionFormat==='short'?'SHORT Q&A: concise direct question, 1-sentence context, 2-5 sentence actionable answer, one or two evaluation signals; suitable for rapid oral rehearsal.':'Scenario deep dive: realistic workplace context, step-by-step model answer, trade-offs, observable criteria and follow-ups.'} Treat technical as subject-matter knowledge for the specified profession, not automatically as software programming. Job context supplied by candidate: ${String(input.context||'').slice(0,3000)}. Previously asked questions to avoid repeating: ${String(input.existing||'').slice(0,1900)}. Never present invented interview questions as actually asked by an employer. Employer references must be hypothetical unless verified in supplied public research.`;
 try{
  const text=process.env.GROQ_API_KEY?await groqChat([{role:'system',content:'Return a valid JSON object, no surrounding Markdown.'},{role:'user',content:prompt}],{json:true,maxTokens:3800}):(await flexibleCoach(prompt,'Generate exact JSON only',3800)).text;
  const cleaned=text.replace(/^```(?:json)?\s*/,'').replace(/```\s*$/,'');const json=JSON.parse(cleaned) as {questions?:Record<string,unknown>[]};
  if(!Array.isArray(json.questions))throw new Error('Missing questions array.');
  // Assign fresh local IDs and role-aligned provenance to every usable provider suggestion.
  const result:Question[]=json.questions.slice(0,count).filter(q=>typeof q.question==='string'&&typeof q.answer==='string').map(q=>({
   id:`custom-ai-${crypto.randomUUID()}`,category,topic:String(q.topic||topic).slice(0,90),
   difficulty:levels.includes(q.difficulty as Difficulty)?q.difficulty as Difficulty:'Intermediate',
   scenario:String(q.scenario||'Hypothetical role-relevant workplace scenario.').slice(0,3000),question:String(q.question).slice(0,1200),answer:String(q.answer).slice(0,6500),why:String(q.why||'This assesses practical role-specific judgment.').slice(0,2500),
   signals:Array.isArray(q.signals)?q.signals.map(String).slice(0,7):[],followUps:Array.isArray(q.followUps)?q.followUps.map(String).slice(0,5):[],
   confidence:'role-aligned practice',format:questionFormat,estimatedMinutes:questionFormat==='short'?2:5
  }));
  if(!result.length)throw new Error('No usable questions were generated.');
  return Response.json({questions:result,source:process.env.GROQ_API_KEY?'Groq':'Gemini',note:'Original scenario practice questions, not verified employer interview questions.'},{headers:{'Cache-Control':'no-store'}});
 }catch{return respondError('Could not generate questions. Try again with a more specific topic.',502);}
}
