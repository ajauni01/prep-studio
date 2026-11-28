import {createSupabaseAdminClient} from '@/lib/supabase-server';
import {requireAdmin,isBootstrapAdmin,uuidValid,noStore} from '@/lib/roles';
export const runtime='nodejs';
/** No self-promotion: only already-authorized admins may change another user's role. */
export async function PATCH(request:Request,{params}:{params:Promise<{id:string}>}){
 let admin;
 try{admin=await requireAdmin(request);}catch{return Response.json({error:'Role verification unavailable.'},{status:503,headers:noStore});}
 if(!admin)return Response.json({error:'Administrator access required.'},{status:403,headers:noStore});
 const {id}=await params;
 if(!uuidValid(id))return Response.json({error:'Invalid account ID.'},{status:400,headers:noStore});
 if(id.toLowerCase()===admin.id.toLowerCase())return Response.json({error:'You cannot change your own admin role.'},{status:403,headers:noStore});
 if(isBootstrapAdmin(id))return Response.json({error:'Bootstrap administrators are managed in server settings.'},{status:403,headers:noStore});
 if(Number(request.headers.get('content-length')||0)>1024)return Response.json({error:'Request too large.'},{status:413,headers:noStore});
 let body:unknown;try{body=await request.json();}catch{return Response.json({error:'Invalid JSON.'},{status:400,headers:noStore});}
 const role=(body&&typeof body==='object'&&(body as Record<string,unknown>).role);
 if(role!=='user'&&role!=='admin')return Response.json({error:'Role must be admin or user.'},{status:400,headers:noStore});
 try{
  const db=createSupabaseAdminClient();
  const {data:target,error:findError}=await db.auth.admin.getUserById(id);
  if(findError||!target.user)return Response.json({error:'Account not found.'},{status:404,headers:noStore});
  const {error}=await db.from('user_roles').upsert({user_id:id,role,updated_at:new Date().toISOString()},{onConflict:'user_id'});
  if(error)throw error;
  return Response.json({user:{id,role}},{headers:noStore});
 }catch{console.error('Admin role change failed');return Response.json({error:'Unable to update account role.'},{status:502,headers:noStore});}
}
