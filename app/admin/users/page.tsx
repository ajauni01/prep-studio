'use client';
import {useCallback,useEffect,useState} from 'react';
import {ArrowLeft,RefreshCcw,ShieldCheck,Users,UserRound,LockKeyhole} from 'lucide-react';
import {supabase} from '@/lib/supabase';
import './style.css';

type Account={id:string;email:string|null;role:'admin'|'user';bootstrap:boolean;createdAt:string};
type Access='checking'|'admin'|'denied';

export default function RoleManagement(){
 const [access,setAccess]=useState<Access>('checking');
 const [currentId,setCurrentId]=useState('');
 const [page,setPage]=useState(1);
 const [users,setUsers]=useState<Account[]>([]);
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState(''),[hasMore,setHasMore]=useState(false);
 const authHeaders=useCallback(async()=>{
  const {data}=await supabase!.auth.getSession();
  return {Authorization:`Bearer ${data.session?.access_token||''}`};
 },[]);
 const load=useCallback(async()=>{
  if(!supabase)return;
  setBusy(true);setError('');
  try{
   const response=await fetch(`/api/admin/users?page=${page}`,{headers:await authHeaders(),cache:'no-store'});
   const result=await response.json();
   if(!response.ok)throw new Error(result.error||'Could not retrieve user roles');
   setUsers(result.users||[]);setHasMore(!!result.hasMore);
  }catch(err){setError(err instanceof Error?err.message:'Unable to retrieve user roles.');}
  finally{setBusy(false);}
 },[authHeaders,page]);
 useEffect(()=>{
  let cancelled=false;
  (async()=>{
   if(!supabase){if(!cancelled)setAccess('denied');return;}
   const {data}=await supabase.auth.getSession();
   if(!data.session){if(!cancelled)setAccess('denied');return;}
   try{
    const response=await fetch('/api/auth/role',{headers:{Authorization:`Bearer ${data.session.access_token}`},cache:'no-store'});
    const result=await response.json();
    if(cancelled)return;
    setCurrentId(data.session.user.id);setAccess(response.ok&&result.role==='admin'?'admin':'denied');
   }catch{if(!cancelled)setAccess('denied');}
  })();
  return()=>{cancelled=true;};
 },[]);
 useEffect(()=>{if(access==='admin')void load();},[access,load]);
 const changeRole=async(user:Account)=>{
  if(busy||user.bootstrap||user.id===currentId)return;
  const role=user.role==='admin'?'user':'admin';
  if(!window.confirm(`${role==='admin'?'Grant administrator access to':'Remove administrator access from'} ${user.email||user.id}?`))return;
  setBusy(true);setMessage('');setError('');
  try{
   const response=await fetch(`/api/admin/users/${encodeURIComponent(user.id)}`,{
    method:'PATCH',headers:{'Content-Type':'application/json',...await authHeaders()},body:JSON.stringify({role})});
   const result=await response.json();
   if(!response.ok)throw new Error(result.error||'Role update failed.');
   setMessage(`${user.email||user.id} is now a ${role}.`);
   await load();
  }catch(err){setError(err instanceof Error?err.message:'Unable to update role.');}
  finally{setBusy(false);}
 };
 if(access!=='admin')return <main className="pc-admin"><header><a href="/"><ArrowLeft size={16}/> Return to Prep Studio</a></header><section className="pc-admin-locked"><ShieldCheck size={28}/><h1>{access==='checking'?'Verifying administrator access…':'Administrator access required'}</h1><p>{access==='checking'?'Checking your verified account role.':'Sign in as an administrator to manage accounts. New users cannot assign themselves admin access.'}</p></section></main>;
 return <main className="pc-admin">
  <header><a href="/"><ArrowLeft size={16}/> Back to Prep Studio</a><span><ShieldCheck size={16}/> Administrator</span></header>
  <div className="pc-admin-title"><div className="pc-admin-kicker">ACCESS CONTROL</div><h1>Account roles</h1><p>Manage who can access administrator tools. Every new account starts as a regular user. Promotions and revocations take effect on the next verified server request.</p></div>
  <div className="pc-admin-role-top"><div><Users size={20}/><strong>Registered accounts</strong><small>Page {page} · Server-verified roles</small></div><button className="pc-admin-icon" type="button" onClick={()=>void load()} disabled={busy} title="Refresh"><RefreshCcw size={17}/></button></div>
  <section className="pc-admin-card pc-admin-role-list">{users.map(u=><div className="pc-admin-user" key={u.id}>
   <div className="pc-admin-user-icon">{u.role==='admin'?<ShieldCheck size={19}/>:<UserRound size={19}/>}</div>
   <div className="pc-admin-user-info"><strong>{u.email||'Account without email'}</strong><small>{u.id}</small><small>Joined {new Date(u.createdAt).toLocaleDateString()} {u.bootstrap?'· Bootstrap admin':''}</small></div>
   <span className={`pc-admin-role-pill ${u.role==='admin'?'is-admin':''}`}>{u.role==='admin'?'Admin':'User'}</span>
   <button className="pc-admin-change" type="button" disabled={busy||u.bootstrap||u.id===currentId} onClick={()=>void changeRole(u)} title={u.bootstrap?'Bootstrap admin is controlled by server settings':u.id===currentId?'You cannot edit your own role':'Change role'}>
    {u.bootstrap?'Protected':u.id===currentId?'Your account':u.role==='admin'?'Make user':'Make admin'}
   </button>
  </div>)}{!users.length&&!busy&&<p className="pc-admin-muted">No registered accounts found.</p>}<div className="pc-admin-pagination"><button type="button" disabled={busy||page===1} onClick={()=>setPage(p=>Math.max(1,p-1))}>Previous</button><span>Page {page}</span><button type="button" disabled={busy||!hasMore} onClick={()=>setPage(p=>p+1)}>Next</button></div></section>
  <p className="pc-admin-hint"><LockKeyhole size={14}/> Changes are verified on the server. Supabase Row Level Security prevents ordinary users from editing role assignments.</p>
  {(error||message)&&<p className={`pc-admin-alert ${error?'pc-admin-err':''}`} role={error?'alert':'status'}>{error||message}</p>}
 </main>;
}
