import {verifiedRole,noStore} from '@/lib/roles';
import {isAdminRole} from '@/lib/account-roles';
export const runtime='nodejs';
/** Compatibility endpoint for UI admin navigation: authorization is still checked at every admin API. */
export async function GET(request:Request){
 try{
  const identity=await verifiedRole(request);
  return Response.json({admin:isAdminRole(identity?.role),role:identity?.role||'guest'}, {headers:noStore});
 }catch{
  return Response.json({error:'Role verification unavailable.'},{status:503,headers:noStore});
 }
}
