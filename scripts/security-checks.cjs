'use strict';
const fs=require('fs'),assert=require('assert'),root=process.cwd();
const Module=require('node:module'),path=require('node:path'),ts=require('typescript');
// Read source files for cache scoping, header, dependency, and route assertions.
const read=p=>fs.readFileSync(`${root}/${p}`,'utf8');
const pkg=JSON.parse(read('package.json'));
assert(Number(pkg.dependencies.next.split('.')[0].replace(/\D/g,''))>=15);
const [major,minor,patch] = pkg.dependencies.next.replace(/^\^/,'').split('.').map(Number);
assert(major>15||(major===15&&(minor>5||(minor===5&&patch>=29))),'Patched Next.js security release required');
assert(read('lib/server.ts').includes('store:false'),'Disable AI response storage by default');
assert(read('components/Studio.tsx').includes('roleready:workspaces:${ownerKey}'),'Browser cache must be per account');
const config=read('next.config.ts');for(const name of ['X-Content-Type-Options','X-Frame-Options','Referrer-Policy','Permissions-Policy'])assert(config.includes(name));
assert(fs.existsSync(`${root}/app/api/health/route.ts`));
assert(!('stripe' in pkg.dependencies),'The free beta must not ship a Stripe client');
for(const route of ['app/api/billing/checkout/route.ts','app/api/billing/webhook/route.ts','app/api/admin/coupons/route.ts','app/pricing/page.tsx']){
 assert(!fs.existsSync(`${root}/${route}`),`Obsolete payment route: ${route}`);
}

// Execute TypeScript or TSX in Node while substituting browser and service dependencies.
function loadTypeScript(filename,dependencies){
 const absolute=path.join(root,filename);
 const compiled=ts.transpileModule(read(filename),{fileName:absolute,compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText;
 const target=new Module(absolute,module);target.filename=absolute;target.paths=module.paths;
 // Avoid loading application aliases unless the test explicitly provides a fixture for them.
 target.require=id=>Object.hasOwn(dependencies,id)?dependencies[id]:id.startsWith('@/')||id.startsWith('./')?{}:require(id);
 target._compile(compiled,absolute);return target.exports;
}

// Exercise public key and URL validation while restoring the caller’s environment afterward.
function checkSupabaseConfiguration(){
 const {readPublicSupabaseConfig,validatePublicSupabaseConfig}=loadTypeScript('lib/supabase-config.ts',{});
 const url='NEXT_PUBLIC_SUPABASE_URL';
 const publishable='NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY';
 const anon='NEXT_PUBLIC_SUPABASE_ANON_KEY';
 const variables=[url,publishable,anon];
 const previous=variables.map(name=>process.env[name]);
 const publicKey='sb_publishable_test';
 const legacyKey=`e30.${Buffer.from(JSON.stringify({role:'anon'})).toString('base64url')}.signature`;
 try{
  for(const name of variables)delete process.env[name];
  assert.strictEqual(readPublicSupabaseConfig(),null);
  assert.doesNotThrow(validatePublicSupabaseConfig);
  process.env[url]='https://database.example';
  assert.throws(validatePublicSupabaseConfig,/SUPABASE_PUBLISHABLE_KEY together/);
  process.env[publishable]='  ';
  process.env[anon]=` ${legacyKey} `;
  assert.doesNotThrow(validatePublicSupabaseConfig);
  assert.deepStrictEqual(readPublicSupabaseConfig(),{url:'https://database.example',key:legacyKey});
  process.env[publishable]=` ${publicKey} `;
  process.env[url]=' https://database.example/ ';
  assert.deepStrictEqual(readPublicSupabaseConfig(),{url:'https://database.example',key:publicKey});
  process.env[url]='http://127.0.0.1:56321/';
  assert.deepStrictEqual(readPublicSupabaseConfig(),{url:'http://127.0.0.1:56321',key:publicKey});
  for(const invalidUrl of ['postgresql://user:password@db.example/db','http://database.example','https://database.example/rest/v1','https://user:password@database.example','https://database.example/?query']){
   process.env[url]=invalidUrl;
   assert.strictEqual(readPublicSupabaseConfig(),null);
   assert.throws(validatePublicSupabaseConfig,{message:/Supabase API root/});
  }
  process.env[url]='https://database.example';
  process.env[anon]='sb_secret_private_value';
  assert.throws(validatePublicSupabaseConfig,{message:/publishable or legacy anon key/});
 }finally{
  for(const [index,name] of variables.entries()){
   if(previous[index]===undefined)delete process.env[name];
   else process.env[name]=previous[index];
  }
 }
}

// Verify that changing accounts cancels old work and remounts the owner-scoped workspace.
async function checkAccountSwitch(){
 let account=null,effect,authChanged;
 // Capture the subscription effect and account state without mounting a browser UI.
 const react={useState:()=>[account,value=>{account=value;}],useEffect:callback=>{effect=callback;}};
 // Retain the auth callback so the test can drive sign-in and refresh events directly.
 const auth={onAuthStateChange:callback=>{
  authChanged=callback;
  return {data:{subscription:{unsubscribe(){}}}};
 }};
 const removed=[];
 const savedStorage=globalThis.localStorage;
 // Record which draft and workspace keys are removed during an account switch.
 globalThis.localStorage={removeItem:key=>removed.push(key)};
 try{
  const Studio=loadTypeScript('components/Studio.tsx',{
   react,'@/lib/supabase':{supabase:{auth}},'@/lib/supabase-config':{supabaseGoogleConfigured:()=>false}
  }).default;
  Studio();
  const unsubscribe=effect();
  authChanged('INITIAL_SESSION',null);
  const guest=Studio();
  authChanged('SIGNED_IN',{user:{id:'account-a'},access_token:'account-a-token'});
  const first=Studio();
  assert(guest.props.account.signal.aborted,'Guest work must stop when account ownership changes');
  assert.notStrictEqual(first.key,guest.key);
  authChanged('TOKEN_REFRESHED',{user:{id:'account-a'},access_token:'account-a-new-token'});
  assert.strictEqual(Studio().props.account.signal,first.props.account.signal,'A token refresh preserves the same account workspace');
  authChanged('SIGNED_IN',{user:{id:'account-b'},access_token:'account-b-token'});
  const second=Studio();
  assert(first.props.account.signal.aborted,'Requests from the previous account must be aborted');
  assert.notStrictEqual(second.key,first.key,'The new account must mount fresh controls and drafts');
  assert(removed.includes('roleready:onboarding-profile:account-a'),'The prior account résumé draft must be removed from browser storage');
  assert(removed.includes('roleready:workspaces:account-a'),'The prior account workspace cache must be removed');
  authChanged('SIGNED_IN',{user:{id:'account-a'},access_token:'account-a-return-token'});
  assert.notStrictEqual(Studio().key,first.key,'Returning quickly to an account must still mount a fresh workspace');
  unsubscribe();
 }finally{if(savedStorage===undefined)delete globalThis.localStorage;else globalThis.localStorage=savedStorage;}

 const {createWorkspaceClient}=loadTypeScript('lib/supabase.ts',{
  '@supabase/supabase-js':{createClient:(_url,_key,options)=>options},
  './supabase-config':{readPublicSupabaseConfig:()=>({url:'https://supabase.example',key:'configured-public-key'})}
 });
 const firstClient=createWorkspaceClient('account-a-token');
 const secondClient=createWorkspaceClient('account-b-token');
 assert.strictEqual(await firstClient.accessToken(),'account-a-token','A pending database request must keep its original session');
 assert.strictEqual(await secondClient.accessToken(),'account-b-token');
}
checkSupabaseConfiguration();
checkAccountSwitch().then(()=>console.log('PASS: dependency and route safety, Supabase configuration, account switching, draft cleanup, and session-bound workspace requests.')).catch(error=>{console.error(error);process.exitCode=1;});
