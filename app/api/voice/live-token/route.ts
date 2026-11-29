import {authorize,checkLimit,respondError} from '@/lib/server';
export const runtime='nodejs';export const maxDuration=20;
/** Issue a short-lived, single-use token scoped to the configured Gemini Live audio model. */
export async function POST(request:Request){
 const auth=await authorize(request);if(!auth.ok)return respondError(auth.message,auth.status);
 if(!process.env.GEMINI_API_KEY)return respondError('Gemini Live needs GEMINI_API_KEY from your Google AI Studio account.',503);
 if(!await checkLimit(auth.identifier,'audio',request))return respondError('Daily live voice session limit reached.',429);
 const model=process.env.GEMINI_LIVE_MODEL||'gemini-3.8-live';
 try{
  // The browser receives only the ephemeral token. The provider key stays in this server request.
  const response=await fetch('https://generativelanguage.googleapis.com/v1beta/auth_tokens',{
   method:'POST',headers:{'x-goog-api-key':process.env.GEMINI_API_KEY,'Content-Type':'application/json'},
   body:JSON.stringify({uses:1,expireTime:new Date(Date.now()+10*60*1000).toISOString(),newSessionExpireTime:new Date(Date.now()+60*1000).toISOString(),liveConnectConstraints:{model:`models/${model}`,config:{responseModalities:['AUDIO']}}}),cache:'no-store',signal:AbortSignal.timeout(16000)
  });
  const token=await response.json() as {name?:string};
  if(!response.ok||typeof token.name!=='string'||!token.name)throw new Error('Google Live token request failed.');
  return Response.json({token:token.name,model,maxMinutes:8},{headers:{'Cache-Control':'no-store','Pragma':'no-cache'}});
 }catch{return respondError('Live voice could not connect. Verify the Gemini API key, model availability, and project quota.',502);}
}
