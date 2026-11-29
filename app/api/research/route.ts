/** Standalone, authenticated research-agent endpoint for integration testing and research previews. */
import {getResearchProvider,researchUnavailable} from '@/lib/research-provider';
import {authorize,checkLimit,cleanProfile,errorMessage,respondError} from '@/lib/server';
export const runtime='nodejs';
export const maxDuration=180;
/** Run sourcing and the evidence audit independently of assessment generation, then return the reviewed brief. */
export async function POST(request:Request){
 const auth=await authorize(request);
 if(!auth.ok)return respondError(auth.message,auth.status);
 const provider=getResearchProvider();
 if(!provider)return respondError(researchUnavailable,503);
 if(Number(request.headers.get('content-length')||0)>40000)return respondError('Request is too large.',413);
 let body:unknown;
 try{body=await request.json();}catch{return respondError('Invalid JSON.',400);}
 const profile=cleanProfile((body as {profile?:unknown})?.profile);
 if(!profile)return respondError('Enter a valid company and job role.',400);
 if(!await checkLimit(auth.identifier,'generate',request))return respondError('Daily research quota reached.',429);
 try{
  const research=await provider.audit(await provider.source(profile));
  return Response.json({research,profile:{company:profile.company,role:profile.role}},{headers:{'Cache-Control':'private, no-store'}});
 }catch(e){return respondError(errorMessage(e),502);}
}
