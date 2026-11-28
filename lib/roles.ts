/** Server-only role authorization. Never trust JWT user_metadata, client claims or emails for admin rights. */
import {createSupabaseUserClient,getAuthenticatedUser,isAccountUuid} from './supabase-server';

export type AccountRole='admin'|'user';
export type RoleIdentity={id:string;email:string|null;role:AccountRole};
export function isBootstrapAdmin(userId:string):boolean{
 if(!isAccountUuid(userId))return false;
 return ((process.env.PREP_STUDIO_ADMIN_USER_IDS || process.env.PREPCANVAS_ADMIN_USER_IDS)||'').split(',')
   .map(v=>v.trim().toLowerCase()).filter(Boolean).includes(userId.toLowerCase());
}
/** Fetch from database on each sensitive request so revocations take effect immediately. */
export async function roleForUser(userId:string,request:Request):Promise<AccountRole>{
 if(!isAccountUuid(userId))throw new Error('Invalid account identifier.');
 // Immutable, operator-controlled bootstrap admins always take precedence over DB changes.
 if(isBootstrapAdmin(userId))return 'admin';
 const db=createSupabaseUserClient(request);
 if(!db)throw new Error('Role verification unavailable.');
 const {data,error}=await db.from('user_roles').select('role').eq('user_id',userId).maybeSingle();
 if(error)throw new Error('Role verification unavailable.');
 return data?.role==='admin'?'admin':'user';
}
export async function verifiedRole(request:Request):Promise<RoleIdentity|null>{
 const user=await getAuthenticatedUser(request);
 if(!user)return null;
 return {...user,role:await roleForUser(user.id,request)};
}
export async function requireAdmin(request:Request):Promise<RoleIdentity|null>{
 const identity=await verifiedRole(request);
 return identity?.role==='admin'?identity:null;
}
export const noStore={'Cache-Control':'private, no-store'};
export const uuidValid=isAccountUuid;
