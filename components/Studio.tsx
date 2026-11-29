"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import {
  Activity, ArrowDownToLine, ArrowLeft, ArrowRight, ArrowUpRight, BadgeCheck,
  BookOpen, Bookmark, BookmarkCheck, BrainCircuit, BriefcaseBusiness, CalendarDays,
  Check, CheckCircle2, ChevronDown, ChevronRight, CircleHelp, ClipboardCheck,
  ClipboardList, Clock3, Code2, Copy, Database, ExternalLink, Eye, EyeOff,
  FileDown, FileText, Filter, Flag, Globe2, GraduationCap, Layers3, Lightbulb,
  Link2, ListChecks, LoaderCircle, LockKeyhole, LogIn, LogOut, Menu, MessageCircleQuestion,
  MessageSquareText, MoreHorizontal, Play, Plus, RefreshCw, RotateCcw,
  Save, Search, Settings2, ShieldCheck, SlidersHorizontal, Sparkles, Star,
  Target, Timer, Trash2, TrendingUp, UploadCloud, WandSparkles, Terminal, X,
} from "lucide-react";
import {
  CATEGORIES, STACK_SUGGESTIONS, categoryLabel, initialProfile,
  type AskQuestion, type Category, type Feedback, type PrepWorkspace,
  type Profile, type Question, type Research
} from "@/lib/types";
import { makeDemoWorkspace } from "@/lib/demo";
import { makeSelfGuidedWorkspace } from "@/lib/self-guided";
import CodingStudio from "./CodingStudio";
import VoiceInterview from "./VoiceInterview";
import PrepPlanBuilder from "./PrepPlanBuilder";
import RoadmapStudio from "./RoadmapStudio";
import {INTERVIEW_STYLES,countRoadmap,makeRoadmap} from "@/lib/roadmap";
import {ROLE_FAMILIES,inferRoleFamily,roleFamilyDetails} from "@/lib/role-families";
import OnboardingExperience from "./OnboardingExperience";
import { createWorkspaceClient, supabase } from "@/lib/supabase";
import { supabaseGoogleConfigured } from '@/lib/supabase-config';
import { isAdminRole, type AccountRole } from '@/lib/account-roles';

const googleSignInAvailable = supabaseGoogleConfigured();

type View = "builder" | "create" | "overview" | "research" | "bank" | "practice" | "lab" | "voice" | "mock" | "interviewer" | "plan" | "settings";
type ApiStatus = {configured:boolean;authEnabled:boolean;accessCodeRequired:boolean;rateLimitConfigured:boolean;publicEnabled:boolean};
type MockResume = {workspaceId:string;text:string;error?:string};
const NAV: {id:View;label:string;icon:typeof Layers3}[] = [
  {id:"overview",label:"Overview",icon:Layers3},
  {id:"research",label:"Company research",icon:Globe2},
  {id:"bank",label:"Question bank",icon:BookOpen},
  {id:"builder",label:"My interview builder",icon:ListChecks},
  {id:"practice",label:"Practice studio",icon:Code2},
  {id:"lab",label:"Coding studio",icon:Terminal},
  {id:"voice",label:"Mock interviews",icon:BrainCircuit},
  {id:"mock",label:"Mock assessment",icon:ClipboardList},
  {id:"interviewer",label:"Ask the interviewer",icon:MessageCircleQuestion},
  {id:"plan",label:"My roadmap",icon:CalendarDays},
];
const TITLE:Record<View,string>={builder:"Interview builder",create:"New research",overview:"Your preparation hub",research:"Company intelligence",bank:"Question library",practice:"Practice studio",lab:"Coding studio",voice:"Spoken mock interviews",mock:"Mock assessment",interviewer:"Questions to ask",plan:"Your study roadmap",settings:"Workspace settings"};
const CAT_LABEL:Record<Category,string>={technical:"Technical",behavioral:"Behavioral",coding:"Coding",system_design:"System design"};
const fmtDate=(value:string)=>{try{return new Date(value).toLocaleDateString(undefined,{month:"short",day:"numeric",year:"numeric"});}catch{return value;}};
const safeDate=(value:string)=>value?fmtDate(value):"Not scheduled";
const excerpt=(text:string,max=140)=>text.length>max?text.slice(0,max).trim()+"…":text;

function DownloadText(filename:string,text:string,mime="text/markdown"){
 const blob=new Blob([text],{type:mime+";charset=utf-8"});
 const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=filename;a.click();
 setTimeout(()=>URL.revokeObjectURL(url),1500);
}
function toMarkdown(w:PrepWorkspace){
 const parts=[`# ${w.profile.company} — ${w.profile.role}\n`,
  `Generated: ${fmtDate(w.createdAt)}  |  Tech stack: ${w.profile.stack.join(", ")}\n`,
  `## Research summary\n${w.data.overview}\n`,
  `## Research report\n${w.research.narrative}\n`,
  `## Source links\n${w.research.sources.map(s=>`- [${s.title}](${s.url})`).join("\n")}\n`,
  `## Technical, behavioral, coding and system design questions\n`];
 for(const q of w.data.questions) parts.push(`### ${q.category.toUpperCase()}: ${q.question}\n**Topic:** ${q.topic} · **Difficulty:** ${q.difficulty}\n\n**Real-world context:** ${q.scenario}\n\n**Answer:** ${q.answer}\n\n**Why this matters:** ${q.why}\n\n**What interviewers look for:** ${q.signals.join("; ")}\n\n**Follow-ups:** ${q.followUps.join("; ")}\n`);
 parts.push(`\n## Mock assessment (answer key at the end)\n`);
 for (const [i,q] of w.data.quiz.entries()) parts.push(`${i+1}. ${q.question}\n${q.options.map((o,j)=>`  ${"ABCD"[j]}. ${o}`).join("\n")}\n`);
 parts.push(`\n## Questions to ask the interviewer\n`);
 for(const q of w.data.askInterviewer)parts.push(`- **${q.theme}:** ${q.question} _Why:_ ${q.why} _Follow-up:_ ${q.followUp}`);
 const exportedRoadmap=w.roadmaps?.[w.activeRoadmapId||'']||makeRoadmap(w,7,w.profile.interviewStyle||'mixed');
 parts.push(`\n## ${exportedRoadmap.title} roadmap (${exportedRoadmap.interviewStyle})\n`);
 for(const d of exportedRoadmap.days)parts.push(`### Day ${d.day}: ${d.title} — ${d.focus}\n${d.items.map(t=>`- [${t.completed?'x':' '}] ${t.title} (${t.minutes} min)`).join("\n")}`);
 parts.push(`\n## Mock answer key\n`);
 for(const [i,q] of w.data.quiz.entries())parts.push(`${i+1}. **${"ABCD"[q.correctIndex]}** — ${q.explanation}`);
 return parts.join("\n\n");
}

function Brand({compact=false}:{compact?:boolean}){
 return <div className="brand-lockup"><span className="brand-mark"><Layers3 size={20} strokeWidth={2.6}/></span>{!compact&&<span>prep<span className="brand-bright">studio</span></span>}</div>;
}
function EmptyStatus({icon:Icon,title,description,action}:{icon:typeof Layers3;title:string;description:string;action?:ReactNode}){
 return <div className="empty"><span className="empty-icon"><Icon size={25}/></span><h3>{title}</h3><p>{description}</p>{action}</div>;
}
function Pill({children,tone="default"}:{children:ReactNode;tone?:"default"|"green"|"violet"|"amber"}){
 return <span className={`pill pill-${tone}`}>{children}</span>;
}
function SourceLink({url,title}:{url:string;title:string}){
 if(!/^https?:\/\//.test(url))return null;
 let domain=url;try{domain=new URL(url).hostname.replace(/^www\./,"");}catch{}
 return <a className="source-link" href={url} target="_blank" rel="noopener noreferrer"><span><Globe2 size={15}/><strong>{excerpt(title,92)}</strong><small>{domain}</small></span><ExternalLink size={15}/></a>;
}
function ResearchText({research}:{research:Research}){
 const content=research.narrative;
 const citations=(research.citations||[]).filter(c=>c.startIndex>=0&&c.endIndex<=content.length&&c.endIndex>c.startIndex).sort((a,b)=>a.startIndex-b.startIndex);
 const fragments:ReactNode[]=[];let cursor=0;
 for(const [i,c] of citations.entries()){
  if(c.startIndex<cursor)continue;
  fragments.push(<span key={`t${i}`}>{content.slice(cursor,c.startIndex)}</span>);
  fragments.push(<a key={`a${i}`} href={c.url} title={c.title} rel="noopener noreferrer" target="_blank" className="inline-citation">{content.slice(c.startIndex,c.endIndex)||`[source ${i+1}]`} <ArrowUpRight size={12}/></a>);
  cursor=c.endIndex;
 }
 fragments.push(<span key="last">{content.slice(cursor)}</span>);
 return <div className="research-text">{fragments}</div>;
}

type StudioAccount = { session:Session|null; ownerKey:string; signal:AbortSignal; revision:number };

export default function Studio(){
 const [account,setAccount]=useState<StudioAccount|null>(null);
 useEffect(()=>{
  let ownerKey='guest';
  let controller=new AbortController();
  let revision=0;
  let stopped=false;
  const openAccount=(session:Session|null)=>{
   if(stopped)return;
   const nextOwner=session?.user.id||'guest';
   if(ownerKey!==nextOwner){
    controller.abort();
    if(ownerKey!=='guest'){
     try{
      localStorage.removeItem(`roleready:workspaces:${ownerKey}`);
      localStorage.removeItem(`roleready:active:${ownerKey}`);
      localStorage.removeItem(`roleready:onboarding-profile:${ownerKey}`);
      localStorage.removeItem(`roleready:onboarding-stage:${ownerKey}`);
     }catch{/* Account isolation does not depend on browser storage. */}
    }
    ownerKey=nextOwner;
    controller=new AbortController();
    revision++;
   }
   setAccount({session,ownerKey,signal:controller.signal,revision});
  };
  const authObserver=supabase?.auth.onAuthStateChange((_event,session)=>openAccount(session));
  if(!authObserver)openAccount(null);
  return()=>{stopped=true;controller.abort();authObserver?.data.subscription.unsubscribe();};
 },[]);
 if(!account)return <p className="info-strip" role="status">Opening Prep Studio…</p>;
 return <AccountStudio key={account.revision} account={account}/>;
}

function AccountStudio({account}:{account:StudioAccount}){
 const {session,ownerKey,signal}=account;
 const accessToken=session?.access_token;
 const workspaceClient=useMemo(()=>accessToken?createWorkspaceClient(accessToken):null,[accessToken]);
 const [hydrated,setHydrated]=useState(false);
 const [cacheOwner,setCacheOwner]=useState<string|null>(null);
 const [onboardingDone,setOnboardingDone]=useState(false);
 const [forceOnboarding,setForceOnboarding]=useState(false);
 const [workspaces,setWorkspaces]=useState<PrepWorkspace[]>([]);
 const [activeId,setActiveId]=useState("");
 const [view,setView]=useState<View>("create");
 const [mobileMenu,setMobileMenu]=useState(false);
 const [form,setForm]=useState<Profile>(initialProfile);
 const [stackInput,setStackInput]=useState("");
 const [resumeFileName,setResumeFileName]=useState("");
 const [resumeLoading,setResumeLoading]=useState(false);
 const [mockResume,setMockResume]=useState<MockResume|null>(null);
 const [mockResumeMutation,setMockResumeMutation]=useState<"upload"|"delete"|null>(null);
 const [mockResumeRetry,setMockResumeRetry]=useState(0);
 const mockResumeInput=useRef<HTMLInputElement>(null);
 const mockResumeLock=useRef(false);
 const [search,setSearch]=useState("");
 const [filter,setFilter]=useState<Category|"all"|"saved">("all");
 const [openAnswer,setOpenAnswer]=useState<Record<string,boolean>>({});
 const [practiceId,setPracticeId]=useState("");
 const [pending,setPending]=useState(false);
 const [grading,setGrading]=useState(false);
 const [error,setError]=useState("");
 const [toast,setToast]=useState("");
 const [api,setApi]=useState<ApiStatus|null>(null);
 const [accessCode,setAccessCode]=useState("");
 const [showAccess,setShowAccess]=useState(false);
 const [accountRole,setAccountRole]=useState<'guest'|AccountRole>('guest');
 const [authLoading,setAuthLoading]=useState(false);
 const [authNotice,setAuthNotice]=useState("");
 const [showAuth,setShowAuth]=useState(false);
 const [quizStarted,setQuizStarted]=useState(false);
 const [quizStartAt,setQuizStartAt]=useState(0);
 const [quizElapsed,setQuizElapsed]=useState(0);
 const [quizDraft,setQuizDraft]=useState<Record<string,number>>({});
 const [queryStage,setQueryStage]=useState(0);
 const importRef=useRef<HTMLInputElement|null>(null);
 const active=workspaces.find(w=>w.id===activeId)||null;
 const selectedResume=mockResume?.workspaceId===active?.id?mockResume:null;
 const onboardingKey=session?.user.id?`roleready:onboarding-done:${session.user.id}`:"roleready:onboarding-done:guest";
 useEffect(()=>{
   if(!hydrated)return;
   setOnboardingDone(localStorage.getItem(onboardingKey)==="yes");
 },[hydrated,onboardingKey]);
 useEffect(()=>{
  if(!accessToken){setAccountRole('guest');return;}
  let cancelled=false;
  fetch('/api/auth/role',{headers:{Authorization:`Bearer ${accessToken}`},cache:'no-store',signal})
   .then(r=>r.ok?r.json():{role:'guest'}).then(v=>{if(!cancelled)setAccountRole(isAdminRole(v.role)||v.role==='user'?v.role:'guest');})
   .catch(()=>{if(!cancelled)setAccountRole('guest');});
  return()=>{cancelled=true;};
 },[accessToken,signal]);
 const completeOnboarding=()=>{localStorage.setItem(onboardingKey,"yes");setOnboardingDone(true);setForceOnboarding(false);};

 const answeredCount=active?Object.values(active.completed).filter(Boolean).length:0;
 const bookmarked=active?Object.values(active.bookmarks).filter(Boolean).length:0;
 const currentRoadmap=active?(active.roadmaps?.[active.activeRoadmapId||'']||makeRoadmap(active,7,active.profile.interviewStyle||'mixed')):null;
 const roadmapProgress=currentRoadmap?countRoadmap(currentRoadmap):{done:0,total:0};
 const tasksCount=roadmapProgress.total;
 const completedTasks=roadmapProgress.done;

 const notice=(s:string)=>{setToast(s);setTimeout(()=>setToast(""),4000);};
 useEffect(()=>{
  setHydrated(true);
  fetch("/api/status",{cache:"no-store",signal}).then(r=>r.json()).then(setApi).catch(()=>{});
  setAccessCode(sessionStorage.getItem("roleready:access-code")||"");
 },[signal]);
 useEffect(()=>{
  if(!hydrated||signal.aborted)return;
  try{
   const data=localStorage.getItem(`roleready:workspaces:${ownerKey}`);
   const saved=data?JSON.parse(data):[];
   setWorkspaces(Array.isArray(saved)?saved.filter(x=>x&&x.id&&x.profile&&x.data):[]);
   const id=localStorage.getItem(`roleready:active:${ownerKey}`)||"";
   setActiveId(id);
   setView(id?"overview":"create");
  }catch{setWorkspaces([]);setActiveId("");}
  setCacheOwner(ownerKey);
 },[ownerKey,hydrated,signal]);
 useEffect(()=>{
  if(!hydrated||cacheOwner!==ownerKey||signal.aborted)return;
  try{localStorage.setItem(`roleready:workspaces:${ownerKey}`,JSON.stringify(workspaces));localStorage.setItem(`roleready:active:${ownerKey}`,activeId);}catch{notice("Browser storage is full. Export a backup of your workspaces.");}
 },[workspaces,activeId,hydrated,cacheOwner,ownerKey,signal]);
 useEffect(()=>{
  if(!workspaceClient||!hydrated||cacheOwner!==ownerKey||signal.aborted)return;
  let cancelled=false;
  workspaceClient.from("workspaces").select("data").eq('user_id',ownerKey).order("updated_at",{ascending:false}).limit(100).abortSignal(signal).then(({data,error})=>{
   if(cancelled||signal.aborted||error||!data)return;
   const cloud=data.map(x=>x.data as PrepWorkspace).filter(x=>x&&x.id);
   setWorkspaces(local=>{
    const all=new Map<string,PrepWorkspace>();
    for(const w of cloud)all.set(w.id,w);
    for(const w of local){const prev=all.get(w.id);if(!prev||w.updatedAt>prev.updatedAt)all.set(w.id,w);}
    return [...all.values()].sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));
   });
  });
  return()=>{cancelled=true;};
 },[workspaceClient,ownerKey,hydrated,cacheOwner,signal]);
 useEffect(()=>{
  if(!workspaceClient||!hydrated||cacheOwner!==ownerKey||!workspaces.length||signal.aborted)return;
  const timeout=setTimeout(()=>{
   if(signal.aborted)return;
   const rows=workspaces.slice(0,100).map(w=>({id:w.id,title:`${w.profile.company} — ${w.profile.role}`,data:w,updated_at:w.updatedAt}));
   workspaceClient.rpc('sync_prep_workspaces',{p_workspaces:rows}).abortSignal(signal).then(({error})=>{if(error&&!signal.aborted)notice('Cloud sync is unavailable. Your changes are saved in this browser.');});
  },1400);
  return()=>clearTimeout(timeout);
 },[workspaces,workspaceClient,ownerKey,hydrated,cacheOwner,signal]);
 useEffect(()=>{
  if(!quizStarted)return;
  const fn=()=>setQuizElapsed(Math.floor((Date.now()-quizStartAt)/1000));
  fn();const handle=setInterval(fn,1000);return()=>clearInterval(handle);
 },[quizStarted,quizStartAt]);
 useEffect(()=>{
  if(!pending)return;
  const interval=setInterval(()=>setQueryStage(n=>(n+1)%4),7000);
  return()=>clearInterval(interval);
 },[pending]);

 const updateWorkspace=useCallback((id:string,fn:(w:PrepWorkspace)=>PrepWorkspace)=>{
  if(signal.aborted)return;
  setWorkspaces(prev=>prev.map(w=>w.id===id?{...fn(w),updatedAt:new Date().toISOString()}:w));
 },[signal]);
 const patchCurrent=(fn:(w:PrepWorkspace)=>PrepWorkspace)=>{if(active)updateWorkspace(active.id,fn);};
 const go=(v:View)=>{setView(v);setMobileMenu(false);setError("");window.scrollTo({top:0,behavior:"smooth"});};
 const pickWorkspace=(id:string)=>{setActiveId(id);go("overview");setQuizStarted(false);setQuizDraft({});setPracticeId("");};
 const loadDemo=()=>{completeOnboarding();const w=makeDemoWorkspace();setWorkspaces(prev=>[w,...prev]);setActiveId(w.id);go("overview");notice("Illustrative demo loaded. Create a company research to see live sources.");};
 const addStack=(raw:string)=>{
  const stack=raw.trim().replace(/,$/,"");if(!stack)return;
  if(form.stack.some(s=>s.toLowerCase()===stack.toLowerCase())){setStackInput("");return;}
  if(form.stack.length>=18){notice("Up to 18 technologies per workspace.");return;}
  setForm(f=>({...f,stack:[...f.stack,stack]}));setStackInput("");
 };
 const authHeaders=useCallback(async():Promise<Record<string,string>>=>{
  signal.throwIfAborted();
  const headers:Record<string,string>={"Content-Type":"application/json"};
  if(accessToken)headers.Authorization=`Bearer ${accessToken}`;
  else if(accessCode)headers["x-access-code"]=accessCode;
  return headers;
 },[accessCode,accessToken,signal]);
 const requestMockResume=useCallback(async(workspaceId:string,method:"GET"|"POST"|"DELETE",requestSignal:AbortSignal,file?:File)=>{
  const headers=await authHeaders();
  let body:FormData|undefined;
  if(file){
   delete headers["Content-Type"];
   body=new FormData();
   body.set("resume",file);
  }
  const response=await fetch(`/api/resume?workspaceId=${encodeURIComponent(workspaceId)}`,{
   method,headers,body,signal:requestSignal,cache:"no-store"
  });
  if(response.status===204)return "";
  const data=await response.json().catch(()=>null);
  requestSignal.throwIfAborted();
  if(!response.ok)throw new Error(data?.error||(response.status===413?"Résumé file must be 3 MB or smaller.":"The résumé request failed. Please try again."));
  if(typeof data?.text!=="string")throw new Error("Could not load your résumé. Please try again.");
  return data.text;
 },[authHeaders]);
 useEffect(()=>{
  if(view!=="voice"||!activeId||!accessToken||mockResumeMutation)return;
  const controller=new AbortController();
  const requestSignal=AbortSignal.any([signal,controller.signal]);
  requestMockResume(activeId,"GET",requestSignal).then(text=>{
   if(!requestSignal.aborted)setMockResume({workspaceId:activeId,text});
  }).catch(error=>{
   if(!requestSignal.aborted)setMockResume({workspaceId:activeId,text:"",error:error.message});
  });
  return()=>controller.abort();
 },[view,activeId,accessToken,signal,requestMockResume,mockResumeMutation,mockResumeRetry]);
 const changeMockResume=async(workspaceId:string,file?:File)=>{
  if(mockResumeLock.current)return;
  mockResumeLock.current=true;
  setMockResumeMutation(file?"upload":"delete");
  setError("");
  try{
   const text=await requestMockResume(workspaceId,file?"POST":"DELETE",signal,file);
   signal.throwIfAborted();
   setMockResume({workspaceId,text});
   notice(file?"Résumé saved for mock interviews.":"Saved résumé removed.");
  }catch(e){
   if(!signal.aborted)setError(e instanceof Error?e.message:"The résumé request failed. Please try again.");
  }finally{
   mockResumeLock.current=false;
   if(!signal.aborted)setMockResumeMutation(null);
  }
 };
 const uploadResume=async(file:File)=>{
  setResumeLoading(true);setError("");setResumeFileName("");
  try{
   const fd=new FormData();fd.set('resume',file);
   const hdr=await authHeaders();delete hdr['Content-Type'];
   const response=await fetch('/api/resume',{method:'POST',headers:hdr,body:fd,signal});
   const data=await response.json();signal.throwIfAborted();if(!response.ok)throw new Error(data.error||'Unable to read résumé');
   setForm(f=>({...f,background:String(data.text||'').slice(0,4500)}));
   setResumeFileName(file.name);notice(data.truncated?'Résumé imported. The first 4,500 characters were used.':'Résumé text imported for personalized preparation.');
  }catch(e){if(!signal.aborted)setError(e instanceof Error?e.message:'Unable to read the selected file.');}
  finally{if(!signal.aborted)setResumeLoading(false);}
 };
 const createSelfGuided=()=>{
  if(form.company.trim().length<2||form.role.trim().length<2){setError("Enter the company name and job role to begin.");return;}
  const workspace=makeSelfGuidedWorkspace(form);
  setWorkspaces(previous=>[workspace,...previous]);setActiveId(workspace.id);go("overview");
  notice("Your self-guided interview plan is ready.");
 };
 const runGenerate=async()=>{
  if(!form.company.trim()||!form.role.trim()){setError("Enter the company name and job role to begin.");return;}
  setPending(true);setError("");setQueryStage(0);
  try{
   const response=await fetch("/api/generate",{method:"POST",headers:await authHeaders(),body:JSON.stringify({profile:form}),signal});
   const result=await response.json();signal.throwIfAborted();if(response.status===401&&supabase&&!session)setShowAuth(true);if(!response.ok)throw new Error(result.error||"Research failed.");
   const now=new Date().toISOString();
   const w:PrepWorkspace={id:crypto.randomUUID(),profile:result.profile,research:result.research,data:result.data,createdAt:now,updatedAt:now,completed:{},bookmarks:{},answers:{},feedbacks:{}};
   setWorkspaces(prev=>[w,...prev]);setActiveId(w.id);go("overview");notice(result.limitedPack?"Research complete. Your low-cost starter pack is ready; add targeted questions in My interview builder.":"Research and personalized interview packet generated.");
  }catch(e){if(!signal.aborted)setError(e instanceof Error?e.message:"Unable to prepare the interview.");}
  finally{if(!signal.aborted)setPending(false);}
 };
 const askFeedback=async(q:Question)=>{
  if(!active)return;
  const answer=(active.answers[q.id]||"").trim();
  if(answer.length<10){notice("Write your answer before requesting feedback.");return;}
  setGrading(true);setError("");
  try{
   const response=await fetch("/api/feedback",{method:"POST",headers:await authHeaders(),body:JSON.stringify({question:q,answer,role:active.profile.role,company:active.profile.company}),signal});
   const result=await response.json();signal.throwIfAborted();if(!response.ok)throw new Error(result.error||"Feedback unavailable.");
   patchCurrent(w=>({...w,feedbacks:{...w.feedbacks,[q.id]:result.feedback as Feedback}}));
   notice("Feedback ready. Compare your answer with the rubric below.");
  }catch(e){if(!signal.aborted)setError(e instanceof Error?e.message:"Feedback failed.");}
  finally{if(!signal.aborted)setGrading(false);}
 };
 const copy=async(text:string)=>{try{await navigator.clipboard.writeText(text);notice("Copied to clipboard.");}catch{notice("Copy failed. Try selecting the text manually.");}};
 const onGoogleLogin=async()=>{
  if(!supabase||!googleSignInAvailable||authLoading)return;
  setAuthLoading(true);setAuthNotice("");
  try{
   const {error}=await supabase.auth.signInWithOAuth({provider:"google",options:{redirectTo:`${window.location.origin}/auth/callback`}});
   if(error)throw error;
  }catch{
   setAuthNotice("Google sign-in is unavailable. Please try again.");
  }finally{
   setAuthLoading(false);
  }
 };
 const deleteCurrent=async()=>{
  if(!active||mockResumeLock.current||!confirm(`Delete ${active.profile.company}, its saved résumé and all saved answers? This cannot be undone.`))return;
  const id=active.id;
  if(signal.aborted)return;
  if(workspaceClient){
   mockResumeLock.current=true;
   try{
    await requestMockResume(id,"DELETE",signal);
    signal.throwIfAborted();
    setMockResume(prev=>prev?.workspaceId===id?null:prev);
    const {error}=await workspaceClient.from('workspaces').delete().eq('id',id).eq('user_id',ownerKey).abortSignal(signal);
    signal.throwIfAborted();
    if(error)throw new Error("Could not delete the workspace. You can try again.");
   }catch(e){
    if(!signal.aborted)setError(e instanceof Error?e.message:"Could not delete the workspace. Please try again.");
    return;
   }finally{mockResumeLock.current=false;}
  }
  setWorkspaces(prev=>prev.filter(w=>w.id!==id));setActiveId("");go("create");
  notice("Workspace deleted.");
 };
 const importWorkspaces=async(file:File)=>{
  try{
   const text=await file.text();signal.throwIfAborted();const value=JSON.parse(text);const records:Array<PrepWorkspace>=Array.isArray(value)?value:[value];
   const valid=records.filter(w=>w&&typeof w.id==="string"&&w.profile?.company&&Array.isArray(w.data?.questions));
   if(!valid.length)throw new Error("No valid Prep Studio workspaces found.");
   setWorkspaces(prev=>{const m=new Map(prev.map(w=>[w.id,w]));for(const w of valid)m.set(w.id,w);return [...m.values()];});
   setActiveId(valid[0].id);go("overview");notice(`Imported ${valid.length} workspace(s).`);
  }catch(e){if(!signal.aborted)notice(e instanceof Error?e.message:"Import failed.");}
 };
 const filteredQuestions=useMemo(()=>{
  if(!active)return [];
  return active.data.questions.filter(q=>(filter==="all"||(filter==="saved"?active.bookmarks[q.id]:q.category===filter))&&
    `${q.topic} ${q.question} ${q.scenario}`.toLowerCase().includes(search.toLowerCase()));
 },[active,filter,search]);
 const currentPractice=active?.data.questions.find(q=>q.id===practiceId)||active?.data.questions[0];
 const showWorkspace=Boolean(active&&view!=="create"&&view!=="settings");
 const authModal=showAuth&&supabase&&<div className="modal-backdrop" onClick={()=>setShowAuth(false)}>
  <div className="modal" role="dialog" aria-modal="true" aria-label="Account" onClick={event=>event.stopPropagation()}>
   <button className="modal-close" onClick={()=>setShowAuth(false)} aria-label="Close"><X size={20}/></button>
   <Brand/><h2>{session?'Your Prep Studio account':'Sign in to Prep Studio'}</h2>
   {session?<><p>Signed in as <strong>{session.user.email}</strong>. Your workspaces sync to your account.</p>
    <button className="secondary-btn" onClick={async()=>{
     const result=await supabase?.auth.signOut({ scope: 'local' });
     if(result?.error){setAuthNotice('Sign-out was unavailable. Please try again.');return;}
     setShowAuth(false);
    }}><LogOut size={16}/> Sign out</button></>:googleSignInAvailable?
    <button type="button" className="google-auth-btn" disabled={authLoading} onClick={onGoogleLogin}>
     {authLoading?<LoaderCircle size={17} className="spin" aria-hidden="true"/>:<span className="google-letter" aria-hidden="true">G</span>}
     {authLoading?'Opening Google…':'Continue with Google'}
    </button>:<p>Google sign-in is unavailable.</p>}
   {authNotice&&<div className="info-strip" role="status">{authNotice}</div>}
  </div>
 </div>;

 if(hydrated && (!workspaces.length || forceOnboarding) && !onboardingDone && view==="create") return <>
   <OnboardingExperience accountKey={ownerKey} signal={signal} signedIn={!!session} email={session?.user.email} authReady={googleSignInAvailable}
    onSignIn={()=>googleSignInAvailable?setShowAuth(true):notice("Sign-in is unavailable. You can still use the free demo.")}
    onExploreDemo={loadDemo}
    onPrepare={(p)=>{setForm(p);completeOnboarding();go("create");}}
    onLater={()=>{completeOnboarding();go("create");}}
   />
   {authModal}
  </>;
 return <div className="shell">
  {mobileMenu&&<div className="mobile-backdrop" onClick={()=>setMobileMenu(false)} />}
  <aside className={`sidebar ${mobileMenu?"sidebar-open":""}`}>
   <div className="sidebar-top"><Brand/><button className="icon-btn mobile-close" aria-label="Close menu" onClick={()=>setMobileMenu(false)}><X size={19}/></button></div>
   <button className="new-workspace" onClick={()=>{setForm(initialProfile);go("create");}}><Plus size={17}/> New research <span>⌘ + N</span></button>
   <div className="sidebar-section">WORKSPACE</div>
   <nav className="sidebar-nav">
    {NAV.map(item=>{const Icon=item.icon;const selected=view===item.id;return <button key={item.id} disabled={!active} className={`nav-item ${selected?"nav-active":""}`} onClick={()=>go(item.id)}><Icon size={18}/><span>{item.label}</span>{item.id==="bank"&&active&&<small>{active.data.questions.length}</small>}</button>;})}
   </nav>
   <div className="sidebar-section sidebar-recents">YOUR COMPANIES <span>{workspaces.length}</span></div>
   <div className="workspace-list">
    {workspaces.length?workspaces.slice(0,10).map(w=><button key={w.id} title={w.profile.role} className={`workspace-shortcut ${w.id===activeId?"selected":""}`} onClick={()=>pickWorkspace(w.id)}><span className="workspace-avatar">{w.profile.company.replace(/\(DEMO\)/gi,"").trim()[0]?.toUpperCase()}</span><span><strong>{excerpt(w.profile.company,22)}</strong><small>{excerpt(w.profile.role,24)}</small></span>{w.id===activeId&&<span className="selected-dot"/>}</button>):<p className="sidebar-empty">Your company research will appear here.</p>}
   </div>
   <div className="sidebar-footer">
    <div className="sidebar-guide"><span className="guide-icon"><Sparkles size={17}/></span><strong>Built around your role.</strong><p>Research the company, practice your answers, and build your next interview plan.</p><button onClick={()=>go("create")}>Start preparing <ArrowRight size={14}/></button></div>
    <button className={`nav-item ${view==="settings"?"nav-active":""}`} onClick={()=>go("settings")}><Settings2 size={18}/> <span>Settings & data</span></button>
   </div>
  </aside>

  <div className="main-frame">
   <header className="topbar">
    <div className="topbar-left"><button className="icon-btn mobile-hamburger" aria-label="Open navigation" onClick={()=>setMobileMenu(true)}><Menu size={21}/></button><span className="breadcrumbs">Workspace <ChevronRight size={14}/> <strong>{TITLE[view]}</strong></span></div>
    <div className="topbar-right"><span className="topbar-status"><span className={`status-dot ${api?.configured?"on":"off"}`}/>{api?.configured?"AI connected":"Setup needed"}</span>{supabase?<button className="profile-control" onClick={()=>setShowAuth(true)}><span className="user-avatar">{session?.user.email?.charAt(0).toUpperCase()||<LogIn size={17}/>}</span><span>{session?.user.email?excerpt(session.user.email.split("@")[0],16):"Sign in"}</span>{session&&isAdminRole(accountRole)&&<span className="account-role-tag">{accountRole==='super_admin'?'Super admin':'Admin'}</span>}<ChevronDown size={14}/></button>:<button className="icon-btn" aria-label="Settings" onClick={()=>go("settings")}><Settings2 size={19}/></button>}</div>
   </header>
   <main className="main-content">
    {error&&<div role="alert" className="error-banner"><CircleHelp size={18}/><span>{error}</span><button aria-label="Dismiss" onClick={()=>setError("")}><X size={16}/></button></div>}
    {view==="create"&&<>
     <div className="hero-create"><div className="hero-copy"><div className="eyebrow"><span className="eyebrow-dot"/> A BETTER WAY TO PREPARE</div><h1>Build a plan for your next interview.</h1><p>Tell us the company and role. We’ll bring together relevant research, interview questions and realistic practice sessions.</p><div className="hero-features"><span><CheckCircle2 size={16}/> Research with sources</span><span><CheckCircle2 size={16}/> Practice that feels real</span><span><CheckCircle2 size={16}/> Useful feedback</span></div></div><div className="rr-create-steps" aria-label="Preparation steps"><span><b>01</b> Company research</span><span><b>02</b> Interview questions</span><span><b>03</b> Practice and feedback</span></div></div>
     <div className="create-grid">
      <section className="panel form-panel"><div className="panel-header"><div><div className="section-kicker">01 / INPUTS</div><h2>Create your interview workspace</h2><p>Tell us where you&apos;re interviewing. We&apos;ll take it from there.</p></div><span className="panel-step">1 of 2</span></div>
       <form onSubmit={e=>{e.preventDefault();runGenerate();}} className="research-form">
        <div className="two-fields"><label>Company name <span className="required">*</span><input required autoFocus value={form.company} onChange={e=>setForm(f=>({...f,company:e.target.value}))} placeholder="e.g. Dynamics Inc., Microsoft, or Nintendo" maxLength={120}/></label><label>Job title <span className="required">*</span><input required value={form.role} onChange={e=>setForm(f=>({...f,role:e.target.value,roleFamily:inferRoleFamily(e.target.value)}))} placeholder="e.g. Junior Software Engineer" maxLength={120}/></label></div>
        <div className="two-fields"><label>Career field<select value={form.roleFamily||inferRoleFamily(form.role)} onChange={e=>setForm(f=>({...f,roleFamily:e.target.value as Profile["roleFamily"]}))}>{ROLE_FAMILIES.map(f=><option key={f.id} value={f.id}>{f.label}</option>)}</select></label><label>Question format<select value={form.questionStyle||"mixed"} onChange={e=>setForm(f=>({...f,questionStyle:e.target.value as Profile["questionStyle"]}))}><option value="mixed">Mix quick Q&A and scenarios</option><option value="short">Short-answer Q&A</option><option value="scenario">Deeper scenario questions</option></select></label></div>
        <p className="pc-role-hint">Relevant topics: {roleFamilyDetails(form.roleFamily||inferRoleFamily(form.role)).topics.slice(0,4).join(" · ")}. Customize these through your job description.</p>
        <div className="two-fields"><label>Experience level<select value={form.level} onChange={e=>setForm(f=>({...f,level:e.target.value as Profile["level"]}))}>{["Intern","Junior","Mid-level","Senior","Staff / Lead"].map(t=><option key={t}>{t}</option>)}</select></label><label>Interview date <span className="muted-label">(optional)</span><input type="date" value={form.interviewDate} onChange={e=>setForm(f=>({...f,interviewDate:e.target.value}))}/></label></div>
        <div className="form-divider"/>
        <label>Relevant tools and skills <span className="muted-label">— optional for every career field</span><div className="stack-box"><div className="selected-stacks">{form.stack.map(s=><span className="stack-chip" key={s}>{s}<button type="button" aria-label={`Remove ${s}`} onClick={()=>setForm(f=>({...f,stack:f.stack.filter(x=>x!==s)}))}><X size={12}/></button></span>)}<input aria-label="Add technology" value={stackInput} onChange={e=>setStackInput(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"||e.key===","){e.preventDefault();addStack(stackInput);}}} onBlur={()=>addStack(stackInput)} placeholder="e.g. ArcGIS Pro, Terraform, SIEM"/></div></div></label>
        <div className="chip-suggestions">{[...roleFamilyDetails(form.roleFamily||inferRoleFamily(form.role)).skills,...STACK_SUGGESTIONS].filter((s,i,a)=>a.indexOf(s)===i&&!form.stack.some(t=>t.toLowerCase()===s.toLowerCase())).slice(0,12).map(s=><button key={s} type="button" onClick={()=>addStack(s)}>+ {s}</button>)}</div>
        <div className="two-fields"><label>Company website <span className="muted-label">(optional)</span><input type="url" value={form.companyUrl} onChange={e=>setForm(f=>({...f,companyUrl:e.target.value}))} placeholder="https://company.com"/></label><label>Job posting URL <span className="muted-label">(optional)</span><input type="url" value={form.jobUrl} onChange={e=>setForm(f=>({...f,jobUrl:e.target.value}))} placeholder="https://company.com/careers/..."/></label></div>
        <label>Job description <span className="muted-label">(recommended)</span><textarea rows={4} maxLength={9000} value={form.jobDescription} onChange={e=>setForm(f=>({...f,jobDescription:e.target.value}))} placeholder="Paste the job description here. The more precise it is, the more relevant your practice questions will be."/></label>
        <div className="two-fields"><label>Expected interview format <span className="muted-label">(used to prioritize your roadmap)</span><select value={form.interviewStyle||'mixed'} onChange={e=>setForm(f=>({...f,interviewStyle:e.target.value as Profile['interviewStyle']}))}>{INTERVIEW_STYLES.map(s=><option key={s.value} value={s.value}>{s.label}</option>)}</select></label><label>Your relevant background <span className="muted-label">(optional)</span><textarea rows={3} maxLength={4500} value={form.background} onChange={e=>setForm(f=>({...f,background:e.target.value}))} placeholder="Paste résumé highlights or relevant experience…"/></label></div>
        <div className="pc-resume-upload"><div><strong><FileText size={16}/> Add your application résumé</strong><p>Optional. Upload the résumé used for this application, or paste highlights above. Extracted text helps personalize behavioral practice and your roadmap. No original file is retained by the extraction service.</p>{resumeFileName&&<small>Imported: {resumeFileName} · You can edit the extracted text above.</small>}</div><label className="secondary-btn">{resumeLoading?<LoaderCircle size={15} className="spin"/>:<UploadCloud size={15}/>} {resumeLoading?'Reading résumé…':'Upload résumé'}<input type="file" accept=".pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain" hidden disabled={resumeLoading} onChange={e=>{const file=e.target.files?.[0];if(file)uploadResume(file);e.target.value='';}}/></label></div>
        <div className="form-footer"><div><span className="footer-label">Research depth</span><div className="segmented"><button type="button" className={form.depth==="focused"?"selected":""} onClick={()=>setForm(f=>({...f,depth:"focused"}))}>Focused · 24 Qs</button><button type="button" className={form.depth==="comprehensive"?"selected":""} onClick={()=>setForm(f=>({...f,depth:"comprehensive"}))}>Comprehensive · 36 Qs</button></div><small className="small-muted">Free-tier providers may return a shorter starter pack; expand it by topic afterward.</small></div><button className="primary-btn generate-btn" disabled={pending} type="submit">{pending?<><LoaderCircle size={18} className="spin"/> Researching…</>:<><WandSparkles size={18}/> Build my interview plan <ArrowRight size={17}/></>}</button></div>
        <button className="secondary-btn" type="button" disabled={pending} onClick={createSelfGuided}>Create a self-guided plan</button>
        {pending&&<div className="progress-note"><span className="pulse-loader"/><div><strong>Building your research-backed preparation</strong><p>{["Searching public company and job sources…","Checking relevant technical and hiring signals…","Preparing contextual interview questions…","Assembling practice questions and study plan…"][queryStage]}</p></div></div>}
       </form>
      </section>
      <aside className="side-column"><section className="panel process-panel"><div className="section-kicker">02 / YOUR OUTPUT</div><h3>Everything in one workspace.</h3><p>A complete, personalized preparation kit—not just a list of AI-generated questions.</p><div className="output-steps">{[
       [Globe2,"Company intelligence","Products, engineering, hiring insights & sources"],
       [BookOpen,"Contextual question bank","Real-world scenarios with model answers"],
       [Code2,"Live answer practice","Write, review and improve with AI feedback"],
       [ClipboardCheck,"Timed mock assessment","Multiple choice, score and full answer key"],
       [MessageCircleQuestion,"Questions for your panel","Thoughtful questions to ask the interviewer"],
       [CalendarDays,"Personal study roadmap","A realistic seven-day preparation plan"],
      ].map(([Icon,name,desc],i)=>{const C=Icon as typeof Globe2;return <div className="output-step" key={i}><span><C size={18}/></span><div><strong>{name as string}</strong><small>{desc as string}</small></div><Check size={15}/></div>;})}</div></section>
      <section className="demo-prompt"><div className="demo-icon"><Play size={18}/></div><div><strong>Explore before connecting an API</strong><p>Open a sample workspace with realistic questions and a working mock test.</p><button onClick={loadDemo}>Explore interactive demo <ArrowRight size={15}/></button></div></section>
      <section className="safety-note"><ShieldCheck size={19}/><span>Research findings link to public sources. Unverified interview questions are labeled as practice—not leaked company questions.</span></section>

      </aside>
     </div>
    </>}

    {showWorkspace&&active&&<>
     <div className="workspace-heading"><div><div className="section-kicker"><span className="status-dot on"/> ACTIVE WORKSPACE · {fmtDate(active.createdAt)}</div><h1>{view==="overview"?`Ready for ${active.profile.company.replace(" (DEMO)","")}?`:TITLE[view]}</h1><p>{active.profile.role} <span className="dot-separator">·</span> {active.profile.level} <span className="dot-separator">·</span> {active.profile.stack.slice(0,5).join(" / ")||"Custom preparation"}</p></div><div className="heading-actions"><button className="secondary-btn" onClick={()=>DownloadText(`${active.profile.company.replace(/\W+/g,"_")}_Interview_Prep.md`,toMarkdown(active))}><FileDown size={17}/> Export packet</button><button className="secondary-btn small-secondary" onClick={()=>go("create")}><Plus size={17}/> New company</button></div></div>
     {view==="overview"&&<>
      <section className="workspace-hero"><div><div className="eyebrow light"><Sparkles size={15}/> YOUR INTERVIEW BRIEFING</div><h2>From research to <em>ready.</em></h2><p>{active.data.overview}</p><div className="workspace-hero-actions"><button onClick={()=>go("practice")} className="light-primary"><Play size={16}/> Start practicing <ArrowRight size={16}/></button><button className="hero-secondary" onClick={()=>go("research")}>Explore research <ArrowUpRight size={16}/></button></div></div><div className="hero-stat-card"><span>PREPARED FOR</span><strong>{active.profile.company.replace(" (DEMO)","")}</strong><small>{safeDate(active.profile.interviewDate)}</small><div className="hero-stat-line"/><div className="hero-mini-stat"><span>{active.data.questions.length}</span><small>interview scenarios</small></div><div className="hero-mini-stat"><span>{active.data.quiz.length}</span><small>mock questions</small></div></div></section>
      <div className="stats-grid">{[
       [BookOpen,active.data.questions.length,"Practice questions","Questions with real context"],
       [CheckCircle2,answeredCount,"Topics mastered","Marked confident"],
       [Globe2,active.research.sources.length,"Research sources","Public links gathered"],
       [Target,tasksCount?Math.round(100*completedTasks/tasksCount)+"%":"0%","Study plan","Tasks completed"],
      ].map(([Icon,num,label,desc],i)=>{const C=Icon as typeof Globe2;return <div className="stat-card" key={i}><span className={`stat-icon stat-${i}`}><C size={18}/></span><strong>{num as string|number}</strong><span className="stat-label">{label as string}</span><small>{desc as string}</small></div>;})}</div>
      <div className="overview-grid"><section className="panel overview-findings"><div className="panel-title-row"><div><div className="section-kicker">COMPANY INTELLIGENCE</div><h3>What the research says</h3></div><button className="text-action" onClick={()=>go("research")}>View full report <ArrowRight size={16}/></button></div><div className="findings-list">{active.data.keyFindings.slice(0,6).map((point,i)=><div key={i}><span className="findings-num">{String(i+1).padStart(2,"0")}</span><p>{point}</p></div>)}</div>{!active.research.searchPerformed&&<div className="info-strip">{active.research.verification==='self-guided'?"This practice plan is based on your inputs. Company research has not been run.":"This sample workspace contains illustrative practice."}</div>}{active.research.verification==='limited-provider'&&<div className="info-strip">This provider did not return source annotations. The research is preliminary; check each cited URL manually before relying on it.</div>}</section>
      <section className="panel focus-card"><div className="section-kicker">TOP PREPARATION AREAS</div><h3>Where to focus</h3><div className="focus-bars">{active.data.techSignals.slice(0,5).map((s,i)=><div key={i}><div><strong>{s}</strong><span>{i<2?"Priority":"Relevant"}</span></div><div className="fake-meter"><span style={{width:`${94-i*13}%`}}/></div></div>)}</div><p className="footnote">Illustrative focus order, not an employer-provided interview weighting.</p><button className="outline-wide" onClick={()=>go("bank")}>Browse all questions <ArrowRight size={15}/></button></section></div>
      <div className="quick-grid">{[
       ["Company report","Read the evidence, tech signals and unknowns.",Globe2,"research"],
       ["Question library","Study answers grounded in workplace scenarios.",BookOpen,"bank"],
       ["Practice with feedback","Answer aloud or in writing and get evaluated.",BrainCircuit,"practice"],
       ["Timed mock interview","See where you stand under timed conditions.",Timer,"mock"],
      ].map(([label,desc,Icon,to],i)=>{const C=Icon as typeof Globe2;return <button className="quick-card" key={i} onClick={()=>go(to as View)}><span><C size={20}/></span><strong>{label as string}</strong><p>{desc as string}</p><ArrowUpRight className="quick-arrow" size={19}/></button>;})}</div>
     </>}

     {view==="research"&&<div className="research-grid"><div className="panel research-main"><div className="panel-title-row"><div><div className="section-kicker">PUBLIC-WEB RESEARCH · {fmtDate(active.research.searchedAt)}</div><h2>Company intelligence briefing</h2></div><Pill tone={active.research.verification==='source-linked'?"green":"amber"}>{active.research.verification==='source-linked'?"Citation-backed research":active.research.verification==='limited-provider'?"Unverified link list":active.research.verification==='self-guided'?"Self-guided plan":"Sample / unverified"}</Pill></div><div className="research-callout"><ShieldCheck size={19}/><p>Links and interview reports are surfaced from public information. If a claim is not supported by a visible source, treat it as a research lead rather than a confirmed fact.</p></div>{active.research.verification==='limited-provider'&&<div className="info-strip">This lower-cost provider returns URLs as text, not validated provider citation annotations. Treat the report as preliminary research and check each source yourself. No question is labeled as previously asked.</div>}
      {active.research.agentTrace&&<section className="pc-evidence-ledger" aria-label="Agent handoff summary"><div className="section-kicker">MANAGER-LED WORKFLOW · v{active.research.agentTrace.version}</div><h3>How your preparation was built</h3><p>Each specialist reports to the Prep Studio manager. Completed means the stage passed its automated checks, not that an external hiring process has been independently verified.</p><div className="pc-agent-timeline">{active.research.agentTrace.stages.map((stage,i)=><article className="pc-evidence-item" key={stage.name}><div><span className="pc-evidence-category">{String(i+1).padStart(2,'0')} · {stage.status}</span><strong>{stage.name.replace(/-/g,' ')}</strong><p>{stage.summary}</p></div><small>{(stage.durationMs/1000).toFixed(1)}s</small></article>)}</div></section>}
      {active.research.verification==='source-linked'&&<section className="pc-evidence-ledger"><div className="section-kicker">EVIDENCE REVIEW · {active.research.agentVersion||'1.0'}</div><h3>What the sources actually support</h3><p>These findings have links to cited public passages. A citation is not independent confirmation of the underlying claim; review the original page for the current details.</p>{(active.research.findings||[]).length?(active.research.findings||[]).map(f=><article key={f.id} className="pc-evidence-item"><div><span className="pc-evidence-category">{f.category.replace('-', ' ')}</span><p>{f.statement}</p></div><div className="pc-evidence-links">{(active.research.evidence||[]).filter(e=>f.evidenceIds.includes(e.id)).map(e=><a href={e.url} key={e.id} title={e.excerpt} target="_blank" rel="noopener noreferrer"><ExternalLink size={13}/> {excerpt(e.title,60)}</a>)}</div></article>):<p>No source-linked findings passed the audit.</p>}</section>}
      <ResearchText research={active.research}/></div>
      <aside className="research-aside"><section className="panel"><div className="section-kicker">RESEARCH TRAIL</div><h3>Sources consulted <span className="count-badge">{active.research.sources.length}</span></h3><div className="source-list">{active.research.sources.length?active.research.sources.map((s,i)=><SourceLink key={`${s.url}-${i}`} {...s}/>):<p className="small-muted">No sources in this demo. Generate a new workspace with live research enabled to see source links.</p>}</div></section>
      <section className="panel"><div className="section-kicker">OPEN QUESTIONS</div><h3>What we couldn&apos;t verify</h3><div className="unknown-list">{active.data.unknowns.map((s,i)=><div key={i}><CircleHelp size={17}/><p>{s}</p></div>)}</div></section>
      <section className="panel"><div className="section-kicker">ROLE SKILLS & SIGNALS</div><div className="tag-wrap">{active.data.techSignals.map((s,i)=><span className="tag-plain" key={i}>{s}</span>)}</div></section></aside></div>}

     {view==="bank"&&<><div className="panel library-bar"><div><h2>Questions built for this role</h2><p>Short Q&A and realistic scenarios focused on {active.profile.role}, including practical workflows, domain knowledge and behavioral judgment.</p></div><div className="library-count">{filteredQuestions.length} / {active.data.questions.length}</div></div><div className="filter-row"><div className="searchbox"><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search topics, scenarios, or questions…" aria-label="Search interview questions"/></div><div className="filter-scroller">{(["all",...CATEGORIES,"saved"] as const).map(category=><button key={category} onClick={()=>setFilter(category)} className={`filter-pill ${filter===category?"active":""}`}>{category==="all"?"All topics":category==="saved"?`★ Saved (${bookmarked})`:categoryLabel[category]}</button>)}</div></div><div className="question-grid">{filteredQuestions.length?filteredQuestions.map((q,i)=><article className="panel question-card" key={q.id}><div className="question-top"><div className="question-meta"><Pill tone={q.category==="behavioral"?"violet":q.category==="coding"?"green":"default"}>{CAT_LABEL[q.category]}</Pill><span className="difficulty-label">{q.format==="short"?"Quick Q&A":q.format==="scenario"?"Scenario":q.difficulty}</span><span className="dot-separator">·</span><span>{q.topic}</span></div><button className="icon-btn" title="Bookmark question" aria-label="Bookmark question" onClick={()=>patchCurrent(w=>({...w,bookmarks:{...w.bookmarks,[q.id]:!w.bookmarks[q.id]}}))}>{active.bookmarks[q.id]?<BookmarkCheck size={19} className="bookmarked"/>:<Bookmark size={19}/>}</button></div><span className="scenario-kicker">REAL-WORLD CONTEXT</span><p className="scenario-text">{q.scenario}</p><h3>{q.question}</h3><div className="pc-question-provenance"><span>{q.confidence==='publicly reported'?'Direct public interview report':'Deep-research-inspired practice'}</span>{(q.supportingSources||[]).length>0?<span>{(q.supportingSources||[]).slice(0,2).map((url,i)=><a key={url} href={url} target="_blank" rel="noopener noreferrer">Related source {i+1} ↗</a>)}</span>:<small>Not a confirmed employer interview question</small>}</div><div className="question-actions"><button className="text-action" onClick={()=>setOpenAnswer(v=>({...v,[q.id]:!v[q.id]}))}>{openAnswer[q.id]?<EyeOff size={16}/>:<Eye size={16}/>} {openAnswer[q.id]?"Hide model answer":"Reveal model answer"} <ChevronDown size={14}/></button><div><button className="subtle-action" onClick={()=>patchCurrent(w=>({...w,completed:{...w.completed,[q.id]:!w.completed[q.id]}}))}>{active.completed[q.id]?<CheckCircle2 size={16}/>:<Check size={16}/>} {active.completed[q.id]?"Confident":"Mark confident"}</button><button className="subtle-action" onClick={()=>{setPracticeId(q.id);go("practice");}}><Play size={15}/> Practice</button></div></div>{openAnswer[q.id]&&<div className="answer-panel"><div className="answer-kicker"><CheckCircle2 size={16}/> REFERENCE ANSWER</div><p className="answer-text">{q.answer}</p><h4>Why it matters for this role</h4><p>{q.why}</p><h4>What interviewers look for</h4><ul>{q.signals.map((s,j)=><li key={j}>{s}</li>)}</ul><h4>Likely follow-ups</h4><ul>{q.followUps.map((s,j)=><li key={j}>{s}</li>)}</ul><div className="confidence-note">{q.confidence==="publicly reported"&&q.sourceUrl?<a href={q.sourceUrl} target="_blank" rel="noopener noreferrer">Publicly reported question · View source <ExternalLink size={13}/></a>:"Role-aligned practice question — not a confirmed employer interview question"}</div></div>}</article>):<EmptyStatus icon={Search} title="No questions found" description="Try another search term or filter." action={<button className="secondary-btn" onClick={()=>{setSearch("");setFilter("all");}}>Clear filters</button>}/>}</div></>}

     {view==="practice"&&<div className="practice-layout"><aside className="panel practice-list"><div className="section-kicker">PRACTICE QUEUE</div><h3>Choose a scenario</h3><p className="small-muted">Write out your answer. The AI coach evaluates your reasoning and communication.</p><div className="practice-options">{active.data.questions.map((q,i)=><button key={q.id} className={`practice-option ${currentPractice?.id===q.id?"selected":""}`} onClick={()=>{setPracticeId(q.id);setError("");}}><span className="p-index">{String(i+1).padStart(2,"0")}</span><span><small>{q.topic} · {CAT_LABEL[q.category]}</small><strong>{excerpt(q.question,75)}</strong></span>{active.feedbacks[q.id]&&<CheckCircle2 className="practice-done" size={16}/>}</button>)}</div></aside><div className="practice-main">{currentPractice?<>
      <section className="panel workspace-ticket"><div className="ticket-head"><span className="scenario-kicker"><Flag size={14}/> ENGINEERING / INTERVIEW TICKET</span><Pill tone={currentPractice.category==="behavioral"?"violet":"default"}>{CAT_LABEL[currentPractice.category]}</Pill></div><h2>{currentPractice.question}</h2><p className="ticket-context">{currentPractice.scenario}</p><div className="pc-question-provenance"><span>{currentPractice.confidence==='publicly reported'?'Publicly reported':'Research-inspired practice'}</span>{(currentPractice.supportingSources||[]).slice(0,2).map((url,i)=><a key={url} href={url} target="_blank" rel="noopener noreferrer">Topic source {i+1} ↗</a>)}</div><div className="ticket-bottom"><span><Clock3 size={15}/> Suggested: {currentPractice.estimatedMinutes||4} min</span><span><Target size={15}/> {currentPractice.difficulty}</span></div></section>
      <section className="panel answer-workspace"><div className="panel-title-row"><div><div className="section-kicker">YOUR RESPONSE</div><h3>Explain it like you&apos;re in the interview</h3></div><span className="auto-saved"><Save size={14}/> Auto-saved</span></div><textarea className={currentPractice.category==="coding"?"code-editor":"response-editor"} rows={currentPractice.category==="coding"?15:11} placeholder={currentPractice.category==="coding"?"Write your solution here, then explain edge cases, complexity, and how you would test it…":"Start with your approach. Explain your reasoning, trade-offs, and how you would apply this in a real software project…"} value={active.answers[currentPractice.id]||""} onChange={e=>patchCurrent(w=>({...w,answers:{...w.answers,[currentPractice.id]:e.target.value}}))}/><div className="editor-footer"><span>{(active.answers[currentPractice.id]||"").trim().split(/\s+/).filter(Boolean).length} words · {currentPractice.category==="coding"?"Code is reviewed, not executed":"Be specific and concrete"}</span><div><button className="secondary-btn" onClick={()=>setOpenAnswer(v=>({...v,[currentPractice.id]:!v[currentPractice.id]}))}><Eye size={16}/> {openAnswer[currentPractice.id]?"Hide solution":"Reference answer"}</button><button className="primary-btn" disabled={grading||!(active.answers[currentPractice.id]||"").trim()} onClick={()=>askFeedback(currentPractice)}>{grading?<><LoaderCircle className="spin" size={16}/> Evaluating</>:<><Sparkles size={16}/> Get AI feedback</>}</button></div></div>{openAnswer[currentPractice.id]&&<div className="reference-box"><strong>MODEL ANSWER</strong><p>{currentPractice.answer}</p><ul>{currentPractice.signals.map((s,i)=><li key={i}>{s}</li>)}</ul></div>}</section>
      {active.feedbacks[currentPractice.id]&&<section className="panel feedback-panel"><div className="feedback-title"><div><div className="section-kicker">COACHING REPORT</div><h3>Actionable feedback</h3></div><span className="feedback-score">{active.feedbacks[currentPractice.id].score}<small>/100</small></span></div><p className="feedback-verdict">{active.feedbacks[currentPractice.id].verdict}</p><div className="feedback-columns"><div><h4><CheckCircle2 size={16}/> What went well</h4><ul>{active.feedbacks[currentPractice.id].strengths.map((s,i)=><li key={i}>{s}</li>)}</ul></div><div><h4 className="needs-work"><Target size={16}/> What to strengthen</h4><ul>{active.feedbacks[currentPractice.id].improvements.map((s,i)=><li key={i}>{s}</li>)}</ul></div></div><div className="improved-answer"><strong>STRONGER SAMPLE RESPONSE</strong><p>{active.feedbacks[currentPractice.id].betterAnswer}</p></div><div className="next-challenge"><strong>Follow-up to practice:</strong> {active.feedbacks[currentPractice.id].nextChallenge}</div><small className="small-muted">AI feedback is an estimate based on a rubric; it is not real code execution or an employer assessment.</small></section>}
      </>:<EmptyStatus icon={BookOpen} title="No practice questions" description="Generate a workspace first."/>}</div></div>}

     {view==="lab"&&<CodingStudio active={active} onChange={patchCurrent} authHeaders={authHeaders}/>}
     {view==="voice"&&<VoiceInterview key={active.id} active={active} onChange={patchCurrent} authHeaders={authHeaders}
      resumeContext={selectedResume?.text}
      resumeUpload={<section className="pc-resume-upload" aria-label="Résumé for mock interviews">
       <div>
        <strong><FileText size={16}/> Résumé for mock interviews</strong>
        <p>PDF, DOCX, TXT or Markdown up to 3 MB. Prep Studio saves the file privately for this workspace. The behavioral interviewer can use an excerpt when you start a conversation.</p>
        {session&&<small role="status">{mockResumeMutation==="upload"?"Saving résumé…":mockResumeMutation==="delete"?"Removing résumé…":!selectedResume?"Checking for a saved résumé…":selectedResume.error||(selectedResume.text?"Résumé saved for this workspace.":"")}</small>}
       </div>
       <div className="settings-buttons">
        {session?<>
         <input ref={mockResumeInput} type="file" accept=".pdf,.docx,.txt,.md" hidden onChange={e=>{
          const file=e.target.files?.[0];
          if(file)void changeMockResume(active.id,file);
          e.target.value="";
         }}/>
         <button type="button" className="secondary-btn" disabled={!!mockResumeMutation||!selectedResume} onClick={()=>mockResumeInput.current?.click()}>
          <UploadCloud size={16}/> {selectedResume?.text?"Replace résumé":"Upload résumé"}
         </button>
         {selectedResume?.error&&<button type="button" className="secondary-btn" disabled={!!mockResumeMutation} onClick={()=>{
          setMockResume(null);
          setMockResumeRetry(n=>n+1);
         }}>Retry status check</button>}
         {!!(selectedResume?.text||selectedResume?.error)&&<button type="button" className="secondary-btn" disabled={!!mockResumeMutation} onClick={()=>void changeMockResume(active.id)}>
          <Trash2 size={16}/> Remove résumé
         </button>}
        </>:supabase&&<button type="button" className="secondary-btn" onClick={()=>setShowAuth(true)}><LogIn size={16}/> Sign in to upload</button>}
       </div>
      </section>}/>}

     {view==="mock"&&<div className="mock-layout"><section className="panel mock-main"><div className="section-kicker">TIMED INTERVIEW READINESS TEST</div><div className="panel-title-row mock-title"><div><h2>Put your knowledge to the test.</h2><p>Scenario-based multiple choice. The answer key stays hidden until you submit.</p></div>{quizStarted&&<span className="timer"><Timer size={18}/>{String(Math.floor(quizElapsed/60)).padStart(2,"0")}:{String(quizElapsed%60).padStart(2,"0")}</span>}</div>
      {active.data.quiz.length===0?<div className="test-intro"><h3>No quiz in this workspace yet</h3><p>Use your practice questions to rehearse your answers.</p><button className="secondary-btn" onClick={()=>go("practice")}>Open practice questions <ArrowRight size={16}/></button></div>:null}
      {active.data.quiz.length>0&&!quizStarted&&!active.quizAttempt?<div className="test-intro"><div className="test-illustration"><ClipboardCheck size={46}/></div><h3>Ready to simulate the technical round?</h3><p>{active.data.quiz.length} questions · Real-world scenarios · Graded instantly after you submit · Answers at the end</p><button className="primary-btn" onClick={()=>{setQuizStarted(true);setQuizDraft({});setQuizStartAt(Date.now());setQuizElapsed(0);}}>Start mock assessment <ArrowRight size={17}/></button></div>:null}
      {quizStarted&&<><div className="mock-progress"><span>{Object.keys(quizDraft).length}/{active.data.quiz.length} answered</span><div><span style={{width:`${100*Object.keys(quizDraft).length/Math.max(1,active.data.quiz.length)}%`}}/></div></div><div className="test-questions">{active.data.quiz.map((q,i)=><div key={q.id} className="test-question"><div className="test-number"><span>{String(i+1).padStart(2,"0")}</span><Pill>{q.topic}</Pill></div><p className="scenario-text">{q.scenario}</p><h3>{q.question}</h3><div className="pc-question-provenance"><span>{q.confidence==='publicly reported'?'Direct public interview report':'Deep-research-inspired practice'}</span>{(q.supportingSources||[]).length>0?<span>{(q.supportingSources||[]).slice(0,2).map((url,i)=><a key={url} href={url} target="_blank" rel="noopener noreferrer">Related source {i+1} ↗</a>)}</span>:<small>Not a confirmed employer interview question</small>}</div><div className="options-grid">{q.options.map((o,j)=><button key={j} className={`option ${quizDraft[q.id]===j?"chosen":""}`} onClick={()=>setQuizDraft(d=>({...d,[q.id]:j}))}><span>{"ABCD"[j]}</span>{o}{quizDraft[q.id]===j&&<CheckCircle2 size={17}/>}</button>)}</div></div>)}</div><button className="primary-btn submit-test" onClick={()=>{const right=active.data.quiz.filter(q=>quizDraft[q.id]===q.correctIndex).length;patchCurrent(w=>({...w,quizAttempt:{answers:quizDraft,score:Math.round(100*right/Math.max(1,active.data.quiz.length)),finishedAt:new Date().toISOString(),elapsedSeconds:quizElapsed}}));setQuizStarted(false);notice("Assessment submitted. Answer key is now available.");}}>Submit test <ArrowRight size={17}/></button></>}
      {!quizStarted&&active.quizAttempt&&<><div className="result-hero"><div><div className="section-kicker">YOUR LATEST RESULT</div><h2>{active.quizAttempt.score}% <span>correct</span></h2><p>{active.data.quiz.filter(q=>q.correctIndex===active.quizAttempt?.answers[q.id]).length} of {active.data.quiz.length} correct · Completed {fmtDate(active.quizAttempt.finishedAt)}</p><button className="secondary-btn" onClick={()=>{patchCurrent(w=>({...w,quizAttempt:undefined}));setQuizDraft({});}}>Retake assessment <RotateCcw size={16}/></button></div><span className="result-icon"><BadgeCheck size={48}/></span></div><h3 className="answer-key-title">Complete answer key & explanations</h3><div className="answer-key">{active.data.quiz.map((q,i)=>{const chosen=active.quizAttempt?.answers[q.id];const correct=chosen===q.correctIndex;return <article key={q.id} className="answer-key-row"><span className={`answer-status ${correct?"correct":"incorrect"}`}>{correct?<Check size={16}/>:<X size={16}/>}</span><div><strong>{i+1}. {q.question}</strong><p>Your answer: {chosen===undefined?"Not answered":`${"ABCD"[chosen]}. ${q.options[chosen]}`}</p><p className="correct-answer">Correct: {"ABCD"[q.correctIndex]}. {q.options[q.correctIndex]}</p><small>{q.explanation}</small></div></article>;})}</div></>}
      </section><aside className="mock-side"><section className="panel"><div className="section-kicker">ASSESSMENT GUIDE</div><h3>What to expect</h3><div className="mock-guide"><div><Timer size={19}/><span><strong>Self-paced timer</strong><small>Track your elapsed time</small></span></div><div><ShieldCheck size={19}/><span><strong>Answers hidden</strong><small>Explanations appear after submission</small></span></div><div><Target size={19}/><span><strong>Practical scenarios</strong><small>Apply concepts, not definitions alone</small></span></div></div></section><section className="panel hint-card"><Lightbulb size={19}/><h3>Interview tip</h3><p>Explain your assumptions out loud. Interviewers often care about your reasoning and trade-offs as much as the final answer.</p></section></aside></div>}

     {view==="builder"&&<PrepPlanBuilder active={active} onChange={fn=>patchCurrent(fn)} authHeaders={authHeaders} onPractice={id=>{setPracticeId(id);go("practice");}} onCoding={()=>go("lab")}/>}

     {view==="interviewer"&&<><div className="panel interviewer-intro"><div className="eyebrow-on-white"><MessageSquareText size={17}/> THE OTHER HALF OF THE INTERVIEW</div><h2>Ask questions that create a real conversation.</h2><p>Thoughtful questions show curiosity, signal seniority, and help you decide whether the team is right for you.</p><button className="secondary-btn" onClick={()=>copy(active.data.askInterviewer.map((q,i)=>`${i+1}. ${q.question}`).join("\n"))}><Copy size={16}/> Copy all questions</button></div><div className="interviewer-grid">{active.data.askInterviewer.map((q,i)=><section key={q.id} className="panel interviewer-card"><div className="card-number"><span>{String(i+1).padStart(2,"0")}</span><Pill tone="violet">{q.theme}</Pill></div><h3>{q.question}</h3><div className="why-row"><Lightbulb size={16}/><span><strong>Why ask:</strong> {q.why}</span></div><div className="followup-row"><strong>Follow-up</strong><p>{q.followUp}</p></div><button className="text-action" onClick={()=>copy(q.question)}><Copy size={14}/> Copy question</button></section>)}</div></>}

     {view==="plan"&&<RoadmapStudio active={active} onChange={patchCurrent} authHeaders={authHeaders} onPractice={id=>{if(id)setPracticeId(id);go('practice');}} onCoding={()=>go('lab')}/>}
    </>}

    {view==="settings"&&<div className="settings-grid"><div><div className="section-kicker">YOUR ACCOUNT & DATA</div><h1 className="settings-title">Settings & preferences</h1><p className="settings-desc">Manage how research runs and keep your prep work safe.</p><section className="panel settings-card"><h3>AI connection</h3><p>Research and feedback are processed securely on Vercel server functions. API keys are never sent to visitors.</p><div className="settings-row"><span><Globe2 size={18}/> AI research provider</span><Pill tone={api?.configured?"green":"amber"}>{api?.configured?"Connected":"Not configured"}</Pill></div><div className="settings-row"><span><ShieldCheck size={18}/> Distributed rate limiting</span><Pill tone={api?.rateLimitConfigured?"green":"amber"}>{api?.rateLimitConfigured?"Enabled":"Not configured"}</Pill></div>{api?.accessCodeRequired&&<div className="code-setting"><label>Site access code <span className="small-muted">(stored for this browser session only)</span></label><div className="access-row"><input type={showAccess?"text":"password"} value={accessCode} onChange={e=>setAccessCode(e.target.value)} placeholder="Enter access code"/><button className="icon-btn" title="Toggle visibility" onClick={()=>setShowAccess(!showAccess)}>{showAccess?<EyeOff size={17}/>:<Eye size={17}/>}</button><button className="primary-btn" onClick={()=>{sessionStorage.setItem("roleready:access-code",accessCode);notice("Access code saved for this session.");}}>Save</button></div></div>}{!api?.publicEnabled&&<div className="info-strip">AI access is unavailable until sign-in or a site access code and shared request limits are configured.</div>}</section>
     <section className="panel settings-card"><h3>First-time experience</h3><p>Replay the introductory tour, free practice exercise and interview setup.</p><button className="secondary-btn" onClick={()=>{localStorage.removeItem(onboardingKey);localStorage.setItem(`roleready:onboarding-stage:${session?.user.id||"guest"}`,"welcome");setOnboardingDone(false);setForceOnboarding(true);go("create");}}><Play size={16}/> Replay onboarding</button></section><section className="panel settings-card"><h3>Account & cloud sync</h3><p>{supabase?"Sign in to back up and sync your workspaces across devices.":"Workspaces are saved in this browser. Add Supabase credentials to enable user accounts and cross-device cloud sync."}</p><div className="settings-row"><span><LockKeyhole size={18}/> Account status</span><Pill tone={session?"green":"default"}>{session?session.user.email:"Local only"}</Pill></div>{supabase&&<button className="secondary-btn" onClick={()=>setShowAuth(true)}>{session?<><LogOut size={16}/> Account options</>:<><LogIn size={16}/> Sign in</>}</button>}</section>
     {session&&<section className="panel settings-card"><h3>Account role</h3><div className="settings-row"><span><ShieldCheck size={18}/> Current role</span><Pill tone={isAdminRole(accountRole)?'green':'default'}>{accountRole==='super_admin'?'Super administrator':accountRole==='admin'?'Administrator':accountRole==='user'?'Regular user':'Verifying role…'}</Pill></div></section>}{isAdminRole(accountRole)&&<section className="panel settings-card"><h3>Administrator tools</h3><p>Review accounts and sign-in activity.</p><a className="secondary-btn" href="/admin">Open admin dashboard <ArrowUpRight size={15}/></a></section>}
     <section className="panel settings-card"><h3>Export & recover</h3><p>Download your complete prep packets or back up all saved workspaces. Exports may contain your personal notes.</p><div className="settings-buttons"><button className="secondary-btn" onClick={()=>DownloadText("prepstudio_backup.json",JSON.stringify(workspaces,null,2),"application/json")}><ArrowDownToLine size={16}/> Export all data</button><button className="secondary-btn" onClick={()=>importRef.current?.click()}><UploadCloud size={16}/> Import backup</button><input ref={importRef} style={{display:"none"}} type="file" accept=".json,application/json" onChange={e=>{const file=e.target.files?.[0];if(file)importWorkspaces(file);e.target.value="";}}/></div></section>
     {active&&<section className="panel settings-card danger-card"><h3>Danger zone</h3><p>Permanently delete the current workspace and its practice history.</p><button className="danger-btn" onClick={deleteCurrent}><Trash2 size={16}/> Delete {active.profile.company}</button></section>}</div><aside className="panel privacy-side"><ShieldCheck size={28}/><h3>Your data, your control.</h3><p>Company research uses publicly available information. Questions, answers, and your background may be sent to the configured AI provider when you request generation or feedback.</p><p>If Supabase is enabled, workspaces are saved with per-user row-level access policies. Without it, data stays in your browser.</p><small>No real interviews or employer hiring decisions are accessed. Generated questions are practice unless explicitly sourced.</small></aside></div>}

   </main><footer className="footer"><span><Brand compact/> Prep Studio <span className="footer-dot">·</span> Research smarter. Interview stronger.</span><span><a href="/privacy">Privacy</a> <span className="footer-dot">·</span> <a href="/terms">Terms</a> <span className="footer-dot">·</span> Not affiliated with employers</span></footer>
  </div>
  {toast&&<div role="status" className="toast"><CheckCircle2 size={17}/>{toast}<button onClick={()=>setToast("")} aria-label="Dismiss notification"><X size={14}/></button></div>}
  {authModal}
 </div>;
}
