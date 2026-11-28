import {createSupabaseAdminClient} from '@/lib/supabase-server';
import {requireAdmin,isBootstrapAdmin,noStore} from '@/lib/roles';
export const runtime='nodejs';
/** Only an authenticated admin may list accounts and their server-owned roles. */
export async function GET(request:Request){
 let admin;
 try{admin=await requireAdmin(request);}catch{return Response.json({error:'Role verification unavailable.'},{status:503,headers:noStore});}
 if(!admin)return Response.json({error:'Administrator access required.'},{status:403,headers:noStore});
 try{
  const db=createSupabaseAdminClient();
  const pageRaw=new URL(request.url).searchParams.get('page')||'1';
  if(!/^[1-9][0-9]{0,4}$/.test(pageRaw))return Response.json({error:'Invalid page.'},{status:400,headers:noStore});
  const page=Number(pageRaw);
  const {data:accounts,error:authError}=await db.auth.admin.listUsers({page,perPage:100});
  if(authError)throw authError;
  const users=accounts.users||[];
  const {data:assignments,error:rolesError}=users.length?await db.from('user_roles').select('user_id,role').in('user_id',users.map(u=>u.id)):{data:[],error:null};
  if(rolesError)throw rolesError;
  const roles=new Map((assignments||[]).map(x=>[x.user_id,x.role]));
  return Response.json({users:users.map(u=>({id:u.id,email:u.email||null,
    role:isBootstrapAdmin(u.id)?'admin':roles.get(u.id)==='admin'?'admin':'user',
    bootstrap:isBootstrapAdmin(u.id),createdAt:u.created_at})),
    page,hasMore:users.length===100},{headers:noStore});
 }catch{console.error('Admin user list failed');return Response.json({error:'Unable to load accounts.'},{status:502,headers:noStore});}
}
