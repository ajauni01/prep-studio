import {authorize,checkLimit,respondError} from '@/lib/server';
import {flexibleCoach} from '@/lib/groq';
export const runtime='nodejs';export const maxDuration=60;
/** Answer a short coaching question using the configured text provider and the caller's feedback quota. */
export async function POST(request:Request){
 const auth=await authorize(request);if(!auth.ok)return respondError(auth.message,auth.status);
 if(Number(request.headers.get('content-length')||0)>24000)return respondError('Request too large.',413);
 let input:{message?:string;context?:string};try{input=await request.json();}catch{return respondError('Invalid JSON.');}
 const message=String(input.message||'').trim();if(message.length<3||message.length>2000)return respondError('Ask a specific question (3–2000 characters).');
 if(!process.env.GROQ_API_KEY&&!process.env.GEMINI_API_KEY)return respondError('No free-tier text provider configured; add GROQ_API_KEY or GEMINI_API_KEY.',503);
 if(!await checkLimit(auth.identifier,'feedback',request))return respondError('Text coaching allowance reached.',429);
 try{return Response.json(await flexibleCoach(message,String(input.context||''),1300),{headers:{'Cache-Control':'no-store'}});}
 catch{return respondError('The coach is temporarily unavailable. Please try again.',502);}
}
