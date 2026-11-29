import {supabaseGoogleConfigured,supabasePublicConfigured} from '@/lib/supabase-config';
import {distributedRateLimitConfigured} from '@/lib/server';
import {getResearchProvider} from '@/lib/research-provider';
import {compilerConfigured} from '@/lib/judge0';
/** Expose configuration flags so the client can offer available features without revealing credentials. */
export function GET(){
  const research=getResearchProvider();
  const authEnabled = supabasePublicConfigured();
  const accessCodeRequired = Boolean(process.env.APP_ACCESS_CODE && !authEnabled);
  const rateLimitConfigured = distributedRateLimitConfigured();
  return Response.json({
    configured: Boolean(research),
    textCoachConfigured: Boolean(process.env.GROQ_API_KEY||process.env.GEMINI_API_KEY),
    liveVoiceConfigured: Boolean(process.env.GEMINI_API_KEY),
    researchProvider:research?.label||'not configured',
    researchAgentConfigured:Boolean(research),
    researchAgentVersion:'2.0',
    codeExecutionConfigured: compilerConfigured(),
    googleAuthAvailable: supabaseGoogleConfigured(),
    authEnabled,
    accessCodeRequired,
    rateLimitConfigured,
    // Production availability depends on both an access gate and a shared usage limit.
    publicEnabled: process.env.NODE_ENV !== 'production' || (rateLimitConfigured && (authEnabled || accessCodeRequired)),
  },{headers:{"Cache-Control":"no-store"}});
}
