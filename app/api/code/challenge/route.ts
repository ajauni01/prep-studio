import {authorize,checkLimit,respondError} from '@/lib/server';
import {groqChat,flexibleCoach} from '@/lib/groq';
import {LANGUAGES,isPracticeTrack,type RunLanguage} from '@/lib/code-challenges';

export const runtime='nodejs';
export const maxDuration=70;

/**
 * Generate a coding ticket for the chosen topic, practice track, and language.
 * Its sample input and output are illustrative. Custom runs send the candidate's stdin to Judge0.
 */
export async function POST(request:Request){
 const auth=await authorize(request);if(!auth.ok)return respondError(auth.message,auth.status);
 if(!process.env.GROQ_API_KEY&&!process.env.GEMINI_API_KEY)return respondError('Configure GROQ_API_KEY or GEMINI_API_KEY to create custom challenges.',503);
 if(Number(request.headers.get('content-length')||0)>14000)return respondError('Request too large.',413);
 let raw:Record<string,unknown>;
 try{raw=await request.json();}catch{return respondError('Invalid request JSON.');}
 const topic=String(raw.topic||'').trim().slice(0,120);
 const company=String(raw.company||'').trim().slice(0,100);
 const role=String(raw.role||'').trim().slice(0,100);
 const language=raw.language as RunLanguage;
 const track=isPracticeTrack(raw.track)?raw.track:'problem-solving';
 const instructions=track==='dotnet'?'Create a C#/.NET technical interview coding exercise about a language or .NET concept such as interfaces, LINQ, DI or exception handling. Make it independently compilable without ASP.NET hosting.':track==='dsa'?'Create a CLASSIC data structures and algorithms exercise involving arrays, hash maps, trees or stacks, including complexity expectations and edge cases.':'Create everyday general problem-solving or business-logic programming, NOT a data structures and algorithms puzzle. Favor validation, parsing, aggregation, or practical debugging.';
 if(topic.length<3||!LANGUAGES.some(l=>l.id===language))return respondError('Provide a topic (3+ characters) and a supported compiler language.');
 if(!await checkLimit(auth.identifier,'feedback',request))return respondError('Daily AI preparation limit reached.',429);
 const prompt=`Practice track: ${track}. ${instructions} Return a JSON object with EXACT keys: {"title":"","scenario":"","goal":"","starter":"","hint":"","sampleInput":"","sampleOutput":"","explanation":""}. Create a practical ORIGINAL engineering coding exercise on topic ${JSON.stringify(topic)} using ${language}. The learner is interviewing for ${JSON.stringify(role||'software engineer')} at ${JSON.stringify(company||'a technology company')}. Treat employer as contextual ONLY and never suggest this is a verified employer question. Scenario: a realistic production ticket, not a textbook definition. Goal: precise behavior and input/output rules. Starter: a COMPLETE compilable console-program template that reads stdin, contains TODO gaps, and writes to stdout; NO external libraries or application frameworks (Judge0 isolated single-file runtime). For C# dependency injection specifically, use interfaces, constructor injection and composition-root pattern in a self-contained console program. Hints should teach why, not give the whole answer. Sample input and expected output are ILLUSTRATIVE, not tests verified by a compiler. Clearly identify trade-offs or boundaries in explanation. Respond JSON only. Existing style preferences: concise UI prose, beginner-friendly explanations, real-world specificity, reasonable edge cases. Candidate supplied context ${String(raw.context||'').slice(0,1100)}.`;
 try{
  const out=process.env.GROQ_API_KEY?await groqChat([{role:'system',content:'Generate syntactically valid JSON with the eight required string fields. Never invent real employer interview history.'},{role:'user',content:prompt}],{json:true,maxTokens:3000}):(await flexibleCoach(prompt,'Return only the required JSON fields',3300)).text;
  const parsed=JSON.parse(out.replace(/^```(?:json)?\s*/,'').replace(/```\s*$/,'')) as Record<string,unknown>;
  // Keep only the expected text fields and reject tickets missing the content needed to start.
  const fields=['title','scenario','goal','starter','hint','sampleInput','sampleOutput','explanation'] as const;
  const values=Object.fromEntries(fields.map(k=>[k,typeof parsed[k]==='string'?String(parsed[k]).slice(0,k==='starter'?14000:3500):''])) as Record<typeof fields[number],string>;
  if(!values.title||!values.scenario||!values.goal||values.starter.length<25)throw new Error('Incomplete ticket from provider');
  return Response.json({ticket:{id:`custom-${crypto.randomUUID()}`,track,language,...values},disclaimer:'AI-generated original practice ticket. Sample output is illustrative, not a verified hidden test. Use Run code and AI review.'},{headers:{'Cache-Control':'no-store'}});
 }catch{return respondError('Unable to generate this ticket. Try a narrower topic or a different language.',502);}
}
