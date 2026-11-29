import {createSupabaseAdminClient,supabaseAdminConfigured} from '@/lib/supabase-server';
import {requireAdmin,isBootstrapAdmin,isSuperAdminEmail,uuidValid,noStore} from '@/lib/roles';
export const runtime='nodejs';
/** Grant or revoke delegated admin access after verifying the super administrator and target account. */
export async function PATCH(request:Request,{params}:{params:Promise<{id:string}>}){
 let admin;
 try{admin=await requireAdmin(request);}catch{return Response.json({error:'Role verification unavailable.'},{status:503,headers:noStore});}
 if(admin?.role!=='super_admin')return Response.json({error:'Super administrator access required.'},{status:403,headers:noStore});
 const {id}=await params;
 // Roles assigned through server settings cannot be changed through this endpoint.
 if(!uuidValid(id))return Response.json({error:'Invalid account ID.'},{status:400,headers:noStore});
 if(id.toLowerCase()===admin.id.toLowerCase())return Response.json({error:'You cannot change your own admin role.'},{status:403,headers:noStore});
 if(isBootstrapAdmin(id))return Response.json({error:'Bootstrap administrators are managed in server settings.'},{status:403,headers:noStore});
 if(Number(request.headers.get('content-length')||0)>1024)return Response.json({error:'Request too large.'},{status:413,headers:noStore});
 let body:unknown;try{body=await request.json();}catch{return Response.json({error:'Invalid JSON.'},{status:400,headers:noStore});}
 const role=(body&&typeof body==='object'&&(body as Record<string,unknown>).role);
 if(role!=='user'&&role!=='admin')return Response.json({error:'Role must be admin or user.'},{status:400,headers:noStore});
 
 if(!supabaseAdminConfigured())return Response.json({error:'The server Supabase secret key is required for role management.'},{status:503,headers:noStore});
 try{
  const db=createSupabaseAdminClient();
  const {data:target,error:findError}=await db.auth.admin.getUserById(id);
  if(findError && findError.status!==404)throw findError;
  if(!target?.user||target.user.is_anonymous)return Response.json({error:'Account not found.'},{status:404,headers:noStore});
  if(isSuperAdminEmail(target.user.email))return Response.json({error:'The super administrator account is protected.'},{status:403,headers:noStore});
  // Upsert allows newly registered accounts without a delegated role row to receive one.
  const {error}=await db.from('user_roles').upsert({user_id:id,role,updated_at:new Date().toISOString()},{onConflict:'user_id'});
  if(error)throw error;
  return Response.json({user:{id,role}},{headers:noStore});
 }catch{console.error('Admin role change failed');return Response.json({error:'Unable to update account role.'},{status:502,headers:noStore});}
}
