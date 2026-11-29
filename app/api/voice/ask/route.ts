import {groqChat,flexibleCoach} from "@/lib/groq";
import {authorize,checkLimit,errorMessage,extractText,openAI,respondError} from '@/lib/server';

export const runtime='nodejs';
export const maxDuration=70;
const S={type:'string'};
const schema={type:'object',additionalProperties:false,properties:{
 score:{type:'integer'},verdict:S,strengths:{type:'array',items:S},improvements:{type:'array',items:S},
 betterQuestion:S,simulatedResponse:S,followUp:S
},required:['score','verdict','strengths','improvements','betterQuestion','simulatedResponse','followUp']};

/** Assess the question a candidate asks the hiring panel and supply a clearly hypothetical example reply. */
export async function POST(request:Request){
 const auth=await authorize(request);
 if(!auth.ok)return respondError(auth.message,auth.status);
 if(!process.env.OPENAI_API_KEY&&!process.env.GROQ_API_KEY&&!process.env.GEMINI_API_KEY)return respondError('Configure an AI feedback provider.',503);
 if(Number(request.headers.get('content-length')||0)>17000)return respondError('Request too large.',413);
 let input:Record<string,unknown>;
 try{input=await request.json();}catch{return respondError('Invalid JSON.');}
 const question=typeof input.answer==='string'?input.answer.trim().slice(0,3000):'';
 const company=typeof input.company==='string'?input.company.slice(0,130):'';
 const role=typeof input.role==='string'?input.role.slice(0,130):'';
 const theme=typeof input.theme==='string'?input.theme.slice(0,100):'';
 const reference=typeof input.reference==='string'?input.reference.slice(0,800):'';
 const research=typeof input.research==='string'?input.research.slice(0,2500):'';
 if(question.length<8)return respondError('Ask a meaningful question first.');
 if(!await checkLimit(auth.identifier,'feedback',request))return respondError('Daily AI coaching limit reached.',429);
 try{
  // Use the same coaching fields for prompted JSON and strict structured responses.
  if(!process.env.OPENAI_API_KEY){
    const prompt=`Return JSON ONLY with score,verdict,strengths:string[],improvements:string[],betterQuestion:string,simulatedResponse:string,followUp:string. Assess candidate's question to an interviewer for ${role} at ${company}. Evaluate specificity and curiosity, NEVER fabricate company insider knowledge. Hypothetical answer MUST start 'Illustrative interviewer reply (not a verified company statement):'. Topic:${theme}. Research:${research}. Suggested panel question:${reference}. Candidate asks:${question}`;
    const text=process.env.GROQ_API_KEY?await groqChat([{role:'system',content:'Coach candidate questions with hypothetical interviewer replies. JSON only.'},{role:'user',content:prompt}],{json:true,maxTokens:1500}):(await flexibleCoach(prompt,'Return JSON only',1500)).text;
    const feedback=JSON.parse(text.replace(/^```(?:json)?\s*/,'').replace(/```\s*$/,'')) as Record<string,unknown>;
    feedback.score=Math.max(0,Math.min(100,Math.round(Number(feedback.score)||0)));
    return Response.json({feedback},{headers:{'Cache-Control':'no-store'}});
  }
  const result=await openAI({
   model:process.env.OPENAI_FEEDBACK_MODEL||'gpt-5.4-mini',reasoning:{effort:'low'},max_output_tokens:1500,
   text:{format:{type:'json_schema',name:'interviewer_question_coach',strict:true,schema}},
   input:`You are a thoughtful interview coach. The candidate is practicing asking the panel a question. Provide a 0-100 score based on relevance, specificity, depth, respectfulness, and likelihood of fostering a useful discussion. Evaluate the question itself, not an imaginary answer. Give specific strengths and actionable improvements, an improved natural version of the question, and one smart follow-up the candidate could ask. In simulatedResponse, play the interviewer and provide a helpful *hypothetical* example reply grounded only in supplied research. Clearly start simulatedResponse with 'Illustrative interviewer reply (not a verified company statement):'. Do NOT invent internal company policies, team structures, salary details, or claim to speak on behalf of the real company. If the research doesn't support a detail, answer at a general/conditional level.
COMPANY: ${company}\nROLE: ${role}\nTOPIC: ${theme}\nSUGGESTED EXAMPLE: ${reference}\nPUBLIC RESEARCH EXCERPT: ${research}\nCANDIDATE QUESTION: ${question}`
  },60000);
  const feedback=JSON.parse(extractText(result)) as Record<string,unknown>;
  feedback.score=Math.max(0,Math.min(100,Math.round(Number(feedback.score)||0)));
  return Response.json({feedback},{headers:{'Cache-Control':'no-store'}});
 }catch(e){return respondError(errorMessage(e),502);}
}
