const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');const Module=require('node:module');
const ts=require('typescript');
// Read modules and source-level authorization contracts relative to the repository root.
const root=path.resolve(__dirname,'..'),read=rel=>fs.readFileSync(path.join(root,rel),'utf8');
// Run the original role or route code with test-specific identity and database dependencies.
function load(rel,imports={}){
 const f=path.join(root,rel),js=ts.transpileModule(read(rel),{fileName:f,compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
 const m=new Module(f,module);m.filename=f;m.paths=module.paths;m.require=(name)=>imports[name]||require(name);m._compile(js,f);return m.exports;
}
const alice='00000000-0000-4000-a000-000000000001',bob='00000000-0000-4000-a000-000000000002';
const settings=['PREPCANVAS_ADMIN_USER_IDS','PREP_STUDIO_ADMIN_USER_IDS','PREP_STUDIO_SUPER_ADMIN_EMAIL'];
const original=settings.map(name=>[name,process.env[name]]);
const accountRoles=load('lib/account-roles.ts');
const roleState=new Map([[alice,'admin'],[bob,'user']]);
let lookups=0;
const db={
 // Start a role lookup and assert that it uses the delegated-role table.
 from(table){
  assert.equal(table,'user_roles');
  // Require the query to select the role field.
  return {select(col){
   assert.equal(col,'role');
   // Scope the role lookup to the requested account ID.
   return {eq(field,id){
    assert.equal(field,'user_id');
    // Count live lookups and simulate either a delegated role row or an account without one.
    return {maybeSingle:async()=>{lookups++;return {data:roleState.has(id)?{role:roleState.get(id)}:null,error:null};}};
   }};
  }};
 }
};
let activeUser=null;
// Provide a controllable authenticated user and a user-scoped role lookup.
const roles=load('lib/roles.ts',{'server-only':{},'./account-roles':accountRoles,'./supabase-server':{
 createSupabaseUserClient:request=>{assert(request instanceof Request);return db;}, getAuthenticatedUser:async()=>activeUser,
 isAccountUuid:value=>/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value)
}});
// Verify regular roles, bootstrap and verified admin access, and guarded role updates.
async function main(){
 const roleRequest=new Request('https://local.test/api/auth/role');
 for(const setting of settings)delete process.env[setting];
 assert.equal(await roles.roleForUser(alice,roleRequest),'admin');
 assert.equal(await roles.roleForUser(bob,roleRequest),'user');
 roleState.set(alice,'user');assert.equal(await roles.roleForUser(alice,roleRequest),'user'); // no stale role cache
 assert.equal(lookups,3);
 activeUser={id:bob,email:'member@example.test',user_metadata:{role:'admin'}};
 assert.equal(await roles.requireAdmin(new Request('https://local.test/api/admin/users')),null);
 activeUser={id:alice,email:'manager@example.test'};
 assert.equal(await roles.requireAdmin(new Request('https://local.test/api/admin/users')),null);
 roleState.set(alice,'admin');
 assert.equal((await roles.requireAdmin(new Request('https://local.test/api/admin/users'))).role,'admin');
 process.env.PREPCANVAS_ADMIN_USER_IDS=bob;
 assert.equal(await roles.roleForUser(bob,roleRequest),'admin'); // explicit environment bootstrap
 assert.equal(roles.isBootstrapAdmin(bob),true);
 process.env.PREP_STUDIO_SUPER_ADMIN_EMAIL='owner@example.test';
 activeUser={id:alice,email:'OWNER@example.test',emailVerifiedForAdmin:false};
 assert.equal((await roles.verifiedRole(roleRequest)).role,'admin');
 activeUser.emailVerifiedForAdmin=true;
 assert.equal((await roles.requireAdmin(roleRequest)).role,'super_admin');
 activeUser.email='imposter@example.test';
 assert.equal((await roles.requireAdmin(roleRequest)).role,'admin');
 activeUser=null;assert.equal(await roles.requireAdmin(new Request('https://local.test/api/admin/users')),null);
 assert.equal(roles.uuidValid('not-a-uuid'),false);
 await assert.rejects(()=>roles.roleForUser('not-a-uuid',roleRequest));
 assert.equal(accountRoles.accountHome('super_admin'),'/admin');
 assert.equal(accountRoles.accountHome('admin'),'/admin');
 assert.equal(accountRoles.accountHome('user'),'/');
 await checkVerifiedAuthMethods();
 await checkReferralLinks();
 const sql=read('supabase/migrations/20261127000300_user_roles.sql');
 for(const keyword of ['ENABLE ROW LEVEL SECURITY','REVOKE ALL ON public.user_roles','FOR SELECT TO authenticated','auth.uid()=user_id',"VALUES(NEW.id,'user')",'AFTER INSERT ON auth.users'])assert(sql.includes(keyword),keyword);
 for(const api of ['app/api/admin/users/route.ts','app/api/admin/users/[id]/route.ts'])assert(read(api).includes('requireAdmin(request)'),api);
 const patch=read('app/api/admin/users/[id]/route.ts');
 for(const rule of ['isBootstrapAdmin(id)',"admin.id.toLowerCase()",'role!==\'user\'&&role!==\'admin\'','auth.admin.getUserById','upsert'])assert(patch.includes(rule),rule);
 // Exercise protected role-change API, not just its source strings.
 const adminId=alice,subjectId=bob;
 let didWrite=false;
 // Construct a role-change handler with a chosen caller and target email and record any write.
 const routeFor=(identity,targetEmail)=>load('app/api/admin/users/[id]/route.ts',{
  '@/lib/roles':{
   requireAdmin:async()=>identity,
   isBootstrapAdmin:(id)=>id===adminId,
   isSuperAdminEmail:roles.isSuperAdminEmail,
   uuidValid:(id)=>roles.uuidValid(id),
   noStore:{'Cache-Control':'private, no-store'}
  },
  '@/lib/supabase-server':{supabaseAdminConfigured:()=>true,createSupabaseAdminClient:()=>({
   auth:{admin:{getUserById:async(id)=>({data:{user:{id,email:targetEmail}},error:null})}},
   from:()=>({upsert:async(input)=>{didWrite=true;assert.equal(input.user_id,subjectId);assert.equal(input.role,'admin');return {error:null};}})
  })}
 });
 // Create a JSON role-change request for the account under test.
 const updateReq=(role)=>new Request('https://local.test/api/admin/users/'+subjectId,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({role})});
 // Match the asynchronous route parameters expected by the dynamic PATCH handler.
 const idParams=id=>({params:Promise.resolve({id})});
 const superAdmin={id:adminId,role:'super_admin'};
 assert.equal((await routeFor(null).PATCH(updateReq('admin'),idParams(subjectId))).status,403);
 assert.equal((await routeFor({id:adminId,role:'admin'}).PATCH(updateReq('admin'),idParams(subjectId))).status,403);
 assert.equal((await routeFor(superAdmin).PATCH(updateReq('admin'),idParams(adminId))).status,403);
 assert.equal((await routeFor({...superAdmin,id:subjectId}).PATCH(updateReq('user'),idParams(adminId))).status,403);
 assert.equal((await routeFor(superAdmin,'OWNER@example.test').PATCH(updateReq('user'),idParams(subjectId))).status,403);
 assert.equal((await routeFor(superAdmin).PATCH(updateReq('super_admin'),idParams(subjectId))).status,400);
 assert.equal(didWrite,false);
 assert.equal((await routeFor(superAdmin).PATCH(updateReq('admin'),idParams(subjectId))).status,200);
 assert.equal(didWrite,true);
 assert(!/user\s*\.\s*user_metadata/.test(read('lib/roles.ts')));
 assert(read('components/Studio.tsx').includes("/api/auth/role"));
 assert(read('app/auth/callback/page.tsx').includes('accountHome(role)'));
 console.log('PASS: default user, verified super admin, delegated role changes, protected accounts, role routing, admin API authorization and personal referral links.');
}

// Check stable opaque invitation codes and enforce the configured HTTPS origin rules.
async function checkReferralLinks() {
 const {getReferralLink,isReferralCode}=load('lib/referrals.ts');
 const site=process.env.NEXT_PUBLIC_SITE_URL;
 const currentOrigin='http://127.0.0.1:3000';
 const account='a0000000-0000-4000-a000-000000000001';
 try {
  delete process.env.NEXT_PUBLIC_SITE_URL;
  const link=new URL(await getReferralLink(account,currentOrigin));
  const code=link.searchParams.get('ref');
  assert.equal(link.origin,currentOrigin);
  assert.equal(link.pathname,'/');
  assert.deepEqual([...link.searchParams.keys()],['ref']);
  assert(isReferralCode(code));
  assert(!link.href.includes(account.replaceAll('-','')));
  assert.equal(await getReferralLink(account.toUpperCase(),currentOrigin),link.href);
  assert.notEqual(new URL(await getReferralLink(bob,currentOrigin)).searchParams.get('ref'),code);
  assert(!isReferralCode(null) && !isReferralCode('a'.repeat(31)) && !isReferralCode('g'.repeat(32)));
  await assert.rejects(()=>getReferralLink('not-an-account',currentOrigin));

  process.env.NEXT_PUBLIC_SITE_URL='https://prep.studio/';
  const canonical=new URL(await getReferralLink(account,currentOrigin));
  assert.equal(canonical.origin,'https://prep.studio');
  assert.equal(canonical.searchParams.get('ref'),code);
  for(const invalidSite of ['http://prep.studio','https://prep.studio/private','https://user@prep.studio','https://prep.studio/?mode=preview']){
   process.env.NEXT_PUBLIC_SITE_URL=invalidSite;
   assert.equal(await getReferralLink(account,currentOrigin),link.href);
  }
 } finally {
  if(site===undefined)delete process.env.NEXT_PUBLIC_SITE_URL;
  else process.env.NEXT_PUBLIC_SITE_URL=site;
 }
}

// Verify that admin email ownership requires an accepted method and a matching confirmed email.
async function checkVerifiedAuthMethods(){
 const server=load('lib/supabase-server.ts',{
  'server-only':{},
  './supabase-config':{readPublicSupabaseConfig:()=>({url:'https://supabase.example',key:'test-key'})}
 });
 let user={id:alice,email:'owner@example.test',email_confirmed_at:'2026-11-28T10:00:00Z'};
 const originalFetch=globalThis.fetch;
 // Return the current server-verified fixture identity from the Auth user endpoint.
 globalThis.fetch=async url=>{
  assert.equal(url,'https://supabase.example/auth/v1/user');
  return Response.json(user);
 };
 // Build a bearer claim fixture for a selected authentication method and email.
 const identity=(method,email=user.email)=>{
  const claims=Buffer.from(JSON.stringify({email,amr:[{method}]})).toString('base64url');
  return server.getAuthenticatedUser(new Request('https://local.test',{headers:{Authorization:`Bearer header.${claims}.signature`}}));
 };
 try{
  for(const method of ['oauth','otp','magiclink','email/signup'])assert.equal((await identity(method)).emailVerifiedForAdmin,true);
  assert.equal((await identity('password')).emailVerifiedForAdmin,false);
  assert.equal((await identity('oauth','changed@example.test')).emailVerifiedForAdmin,false);
  user={...user,email_confirmed_at:null};
  assert.equal((await identity('oauth')).emailVerifiedForAdmin,false);
  user={...user,is_anonymous:true};
  assert.equal(await identity('oauth'),null);
 }finally{globalThis.fetch=originalFetch;}
}

main().catch(err=>{console.error(err);process.exitCode=1;}).finally(()=>{
 for(const [name,value] of original){
  if(value===undefined)delete process.env[name];
  else process.env[name]=value;
 }
});
