/** Return a lightweight liveness response without contacting external services or exposing configuration. */
export async function GET(){
 return Response.json({status:'ok',service:'prep-studio',version:'12.0.0-beta.1'},
  {headers:{'Cache-Control':'no-store'}});
}
