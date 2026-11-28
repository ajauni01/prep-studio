const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');const Module=require('node:module');
const ts=require('typescript');
const root=path.resolve(__dirname,'..'),read=rel=>fs.readFileSync(path.join(root,rel),'utf8');
function load(rel,imports={}){
 const f=path.join(root,rel),js=ts.transpileModule(read(rel),{fileName:f,compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
 const m=new Module(f,module);m.filename=f;m.paths=module.paths;m.require=(name)=>imports[name]||require(name);m._compile(js,f);return m.exports;
}
const alice='00000000-0000-4000-a000-000000000001',bob='00000000-0000-4000-a000-000000000002';
const original=process.env.PREPCANVAS_ADMIN_USER_IDS;
const roleState=new Map([[alice,'admin'],[bob,'user']]);
let lookups=0;
const db={
 from(table){
  assert.equal(table,'user_roles');
  return {select(col){
   assert.equal(col,'role');
   return {eq(field,id){
    assert.equal(field,'user_id');
    return {maybeSingle:async()=>{lookups++;return {data:roleState.has(id)?{role:roleState.get(id)}:null,error:null};}};
   }};
  }};
 }
};
let activeUser=null;
const roles=load('lib/roles.ts',{'./supabase-server':{
 createSupabaseUserClient:request=>{assert(request instanceof Request);return db;}, getAuthenticatedUser:async()=>activeUser,
 isAccountUuid:value=>/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value)
}});
async function main(){
 const roleRequest=new Request('https://local.test/api/auth/role');
 delete process.env.PREPCANVAS_ADMIN_USER_IDS;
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
 activeUser=null;assert.equal(await roles.requireAdmin(new Request('https://local.test/api/admin/users')),null);
 assert.equal(roles.uuidValid('not-a-uuid'),false);
 await assert.rejects(()=>roles.roleForUser('not-a-uuid',roleRequest));
 const sql=read('supabase/migrations/20261127000300_user_roles.sql');
 for(const keyword of ['ENABLE ROW LEVEL SECURITY','REVOKE ALL ON public.user_roles','FOR SELECT TO authenticated','auth.uid()=user_id',"VALUES(NEW.id,'user')",'AFTER INSERT ON auth.users'])assert(sql.includes(keyword),keyword);
 for(const api of ['app/api/admin/users/route.ts','app/api/admin/users/[id]/route.ts'])assert(read(api).includes('requireAdmin(request)'),api);
 const patch=read('app/api/admin/users/[id]/route.ts');
 for(const rule of ['isBootstrapAdmin(id)',"admin.id.toLowerCase()",'role!==\'user\'&&role!==\'admin\'','auth.admin.getUserById','upsert'])assert(patch.includes(rule),rule);
 // Exercise protected role-change API, not just its source strings.
 const adminId=alice,subjectId=bob;
 let didWrite=false;
 const routeFor=(identity)=>load('app/api/admin/users/[id]/route.ts',{
  '@/lib/roles':{
   requireAdmin:async()=>identity,
   isBootstrapAdmin:(id)=>id===adminId,
   uuidValid:(id)=>roles.uuidValid(id),
   noStore:{'Cache-Control':'private, no-store'}
  },
  '@/lib/supabase-server':{createSupabaseAdminClient:()=>({
   auth:{admin:{getUserById:async(id)=>({data:{user:{id}},error:null})}},
   from:()=>({upsert:async(input)=>{didWrite=true;assert.equal(input.user_id,subjectId);assert.equal(input.role,'admin');return {error:null};}})
  })}
 });
 const updateReq=(role)=>new Request('https://local.test/api/admin/users/'+subjectId,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({role})});
 const idParams=id=>({params:Promise.resolve({id})});
 assert.equal((await routeFor(null).PATCH(updateReq('admin'),idParams(subjectId))).status,403);
 assert.equal((await routeFor({id:adminId,role:'admin'}).PATCH(updateReq('admin'),idParams(adminId))).status,403);
 assert.equal((await routeFor({id:subjectId,role:'admin'}).PATCH(updateReq('admin'),idParams(subjectId))).status,403);
 assert.equal((await routeFor({id:adminId,role:'admin'}).PATCH(updateReq('superadmin'),idParams(subjectId))).status,400);
 assert.equal(didWrite,false);
 assert.equal((await routeFor({id:adminId,role:'admin'}).PATCH(updateReq('admin'),idParams(subjectId))).status,200);
 assert.equal(didWrite,true);
 assert(!/user\s*\.\s*user_metadata/.test(read('lib/roles.ts')));
 assert(read('components/Studio.tsx').includes("/api/auth/role"));
 assert(read('app/admin/users/page.tsx').includes("access!=='admin'"));
 console.log('PASS: default user, trusted admin, DB promotion/revocation, bootstrap-only, RLS, admin API guards and restricted admin screens.');
}
main().catch(err=>{console.error(err);process.exitCode=1;}).finally(()=>{
 if(original===undefined)delete process.env.PREPCANVAS_ADMIN_USER_IDS;
 else process.env.PREPCANVAS_ADMIN_USER_IDS=original;
});
