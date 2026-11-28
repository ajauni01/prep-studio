/** Public liveness probe. Never expose API keys or internal provider URLs. */
export async function GET(){
 return Response.json({status:'ok',service:'prep-studio',version:'12.0.0-beta.1'},
  {headers:{'Cache-Control':'no-store'}});
}
