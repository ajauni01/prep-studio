import {verifiedRole,noStore} from '@/lib/roles';
export const runtime='nodejs';
/** Report the caller's verified role for UI routing without caching account-specific data. */
export async function GET(request:Request){
 try{
  const identity=await verifiedRole(request);
  return Response.json(identity?{authenticated:true,role:identity.role}:{authenticated:false,role:'guest'}, {headers:noStore});
 }catch{
  return Response.json({error:'Unable to verify account role.'},{status:503,headers:noStore});
 }
}
