import {verifiedRole,noStore} from '@/lib/roles';
import {isAdminRole} from '@/lib/account-roles';
export const runtime='nodejs';
/** Provide a compatibility check for admin navigation. Each admin API verifies access independently. */
export async function GET(request:Request){
 try{
  const identity=await verifiedRole(request);
  return Response.json({admin:isAdminRole(identity?.role),role:identity?.role||'guest'}, {headers:noStore});
 }catch{
  return Response.json({error:'Role verification unavailable.'},{status:503,headers:noStore});
 }
}
