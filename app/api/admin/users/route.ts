import {createSupabaseAdminClient,supabaseAdminConfigured} from '@/lib/supabase-server';
import {bootstrapAdminIds,noStore,requireAdmin,superAdminEmail} from '@/lib/roles';
export const runtime='nodejs';
/** Return a bounded page of account directory fields and aggregate activity to verified administrators. */
export async function GET(request:Request){
 let admin;
 try{admin=await requireAdmin(request);}catch{return Response.json({error:'Role verification unavailable.'},{status:503,headers:noStore});}
 if(!admin)return Response.json({error:'Administrator access required.'},{status:403,headers:noStore});
 // Open the privileged database client only after verifying the caller's role.
 if(!supabaseAdminConfigured())return Response.json({error:'The server Supabase secret key is required for the dashboard.'},{status:503,headers:noStore});
 const params=new URL(request.url).searchParams;
 const page=params.get('page')||'1';
 const pageSize=params.get('pageSize')||'100';
 const query=(params.get('q')||'').trim();
 if(!/^[1-9][0-9]{0,4}$/.test(page)||!/^([1-9][0-9]?|100)$/.test(pageSize)||query.length>254){
  return Response.json({error:'Invalid account search or page.'},{status:400,headers:noStore});
 }
 try{
  const db=createSupabaseAdminClient();
  // Let the database compute activity and search results without exposing the underlying auth records.
  const {data,error}=await db.rpc('get_prep_studio_admin_dashboard',{
   p_page:Number(page),p_page_size:Number(pageSize),p_query:query,
   p_super_admin_email:superAdminEmail(),p_bootstrap_ids:bootstrapAdminIds(),
  }).abortSignal(request.signal);
  if(error?.code==='PGRST202')return Response.json({error:'Apply the Supabase admin dashboard migration to load activity and accounts.'},{status:503,headers:noStore});
  if(error||!data)throw error;
  return Response.json({...data,viewer:admin},{headers:noStore});
 }catch{console.error('Admin dashboard load failed');return Response.json({error:'Unable to load the admin dashboard.'},{status:502,headers:noStore});}
}
