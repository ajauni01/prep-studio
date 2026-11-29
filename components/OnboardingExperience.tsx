"use client";

import {useEffect, useLayoutEffect, useState} from "react";
import {ArrowLeft,ArrowRight,AudioLines,BookOpen,BriefcaseBusiness,Check,CheckCircle2,ChevronDown,ChevronRight,Clock3,Code2,MessageCircleQuestion,Mic,Moon,ShieldCheck,Sun,Terminal,X} from "lucide-react";
import type {PrepPreferences, Profile} from "@/lib/types";
import {initialProfile,STACK_SUGGESTIONS} from "@/lib/types";
import {ROLE_FAMILIES,inferRoleFamily,roleFamilyDetails} from "@/lib/role-families";
import RolePractice from "./RolePractice";

type Stage="welcome"|"tour"|"exercise"|"survey"|"review";
type Theme = "light" | "dark";
const THEME_KEY = "prep-studio:theme";
const DARK_MODE_QUERY = "(prefers-color-scheme: dark)";

function savedTheme(): Theme | null {
 try {
  const value = window.localStorage.getItem(THEME_KEY);
  if (value === "light" || value === "dark") return value;
 } catch { /* Browser storage may be unavailable. */ }
 return null;
}

type Props={
  accountKey:string;signal:AbortSignal;signedIn:boolean;email?:string;authReady:boolean;
  onSignIn:()=>void;onExploreDemo:()=>void;onPrepare:(profile:Profile)=>void;onLater:()=>void;
};
const STAGES:Stage[]=["welcome","tour","exercise","survey","review"];
const STEP_NAMES:Record<Stage,string>={welcome:"Welcome",tour:"How it works",exercise:"Practice",survey:"Personalize",review:"Review"};
const DEFAULT_PREFS:PrepPreferences={technical:true,behavioral:true,spokenMock:true,panelQuestions:true};
const TOUR=[
 {number:"01",label:"Research",title:"Understand the team before you meet them.",description:"We look for relevant public information about the company, the role and the technologies you might discuss. Every factual claim should have a source.",detail:"Company research",steps:["Public company overview","Engineering and product context","Cited sources & known unknowns"]},
 {number:"02",label:"Practice",title:"Work on problems that feel like real work.",description:"Instead of memorizing a definition, explain how you would debug an incident, design an API or write a safer SQL query.",detail:"Practice workspace",steps:["Real-world scenarios","Coding and SQL exercises","AI review with next steps"]},
 {number:"03",label:"Rehearse",title:"Get comfortable in the conversation.",description:"Speak your technical and behavioral answers, receive feedback, and prepare questions worth asking the people interviewing you.",detail:"Mock interview",steps:["Technical and behavioral rounds","Audio answer rehearsal","Questions for your interviewers"]}
];
const ANSWERS=[
 {label:"Disable the purchase button after the first click",feedback:"This helps prevent double-clicks on one device, but two different users can still submit at the same time."},
 {label:"Reserve the item with an atomic database operation",feedback:"Exactly. Make the update conditional on availability, then check how many rows were changed. Add idempotency to protect against retries and duplicate charges."},
 {label:"Refresh inventory every few seconds",feedback:"Frequent refreshes help users see current stock, but they don't make simultaneous database writes safe."}
];
const TRACKS:{id:keyof PrepPreferences;name:string;sub:string;icon:typeof Code2}[]=[
 {id:"technical",name:"Role knowledge & practical skills",sub:"Tools, workflows and troubleshooting",icon:Code2},
 {id:"behavioral",name:"Behavioral",sub:"Stories, collaboration and judgment",icon:BookOpen},
 {id:"spokenMock",name:"Spoken interview",sub:"Answer out loud and get feedback",icon:Mic},
 {id:"panelQuestions",name:"Questions to ask",sub:"Prepare for the two-way conversation",icon:MessageCircleQuestion}
];

export default function OnboardingExperience({accountKey,signal,signedIn,email,authReady,onSignIn,onExploreDemo,onPrepare,onLater}:Props){
 const [stage,setStage]=useState<Stage>("welcome");
 const [preference, setPreference] = useState<Theme | null>(null);
 const [systemDark, setSystemDark] = useState(false);
 const dark = preference === null ? systemDark : preference === "dark";
 const themeAction = dark ? "Switch to light mode" : "Switch to dark mode";
 useLayoutEffect(() => {
  const media = window.matchMedia(DARK_MODE_QUERY);
  const syncSystem = () => setSystemDark(media.matches);
  const syncPreference = (event: StorageEvent) => {
   if (event.key === THEME_KEY || event.key === null) setPreference(savedTheme());
  };
  setPreference(savedTheme());
  syncSystem();
  media.addEventListener("change", syncSystem);
  window.addEventListener("storage", syncPreference);
  return () => {
   media.removeEventListener("change", syncSystem);
   window.removeEventListener("storage", syncPreference);
  };
 }, []);
 function toggleTheme() {
  const next = dark ? "light" : "dark";
  setPreference(next);
  try { window.localStorage.setItem(THEME_KEY, next); } catch { /* The current view still uses the selection. */ }
 }
 const [tour,setTour]=useState(0);
 const [answer,setAnswer]=useState<number|null>(null);
 const [profile,setProfile]=useState<Profile>({...initialProfile,preferences:{...DEFAULT_PREFS}});
 const [stackEntry,setStackEntry]=useState("");
 const [advanced,setAdvanced]=useState(false);
 const [validation,setValidation]=useState("");
 const [loaded,setLoaded]=useState(false);
 useEffect(()=>{
  try{
   const stored=localStorage.getItem(`roleready:onboarding-stage:${accountKey}`);
   if(stored==="unlock")setStage("review");
   else if(stored&&STAGES.includes(stored as Stage))setStage(stored as Stage);
   const saved=localStorage.getItem(`roleready:onboarding-profile:${accountKey}`);
   if(saved){const parsed=JSON.parse(saved);if(parsed&&typeof parsed.company==="string")setProfile({...initialProfile,...parsed,preferences:{...DEFAULT_PREFS,...parsed.preferences}});}
  }catch{}
  setLoaded(true);
 },[accountKey]);
 useEffect(()=>{
  if(!loaded||signal.aborted)return;
  try{
   localStorage.setItem(`roleready:onboarding-stage:${accountKey}`,stage);
   localStorage.setItem(`roleready:onboarding-profile:${accountKey}`,JSON.stringify(profile));
  }catch{/* Setup still works when browser storage is unavailable. */}
 },[accountKey,loaded,stage,profile,signal]);
 const step=(next:Stage)=>{setValidation("");setStage(next);window.scrollTo({top:0,behavior:"smooth"});};
 const addTech=(raw:string)=>{const value=raw.trim().replace(/,$/,"");if(value)setProfile(p=>({...p,stack:[...new Set([...p.stack,value])].slice(0,18)}));setStackEntry("");};
 const toggle=(key:keyof PrepPreferences)=>setProfile(p=>({...p,preferences:{...DEFAULT_PREFS,...p.preferences,[key]:!(p.preferences?.[key]??true)}}));
 const finalize=()=>{
  if(!profile.company.trim()||!profile.role.trim()){setValidation("Enter a company and job title to continue.");return;}
  if(!Object.values({...DEFAULT_PREFS,...profile.preferences}).some(Boolean)){setValidation("Select at least one practice mode.");return;}
  step("review");
 };
 const currentIndex=STAGES.indexOf(stage);
 const enabledTracks=TRACKS.filter(t=>profile.preferences?.[t.id]??true);
 return <div className="rr-onboarding" data-theme={dark ? "dark" : "light"}>
   <header className="rr-head">
    <button className="rr-logo" onClick={()=>step("welcome")} aria-label="Prep Studio home"><span className="rr-logo-mark">p<span>.</span></span><span>prep</span><small>studio</small></button>
    <nav className="rr-head-actions" aria-label="Welcome navigation">
      <button onClick={()=>step("tour")}>How it works</button>
      <button onClick={()=>step("exercise")}>Free practice</button>
      <button type="button" className="rr-theme-toggle" aria-label={themeAction} title={themeAction} onClick={toggleTheme}>
       {dark ? <Sun size={18} aria-hidden="true"/> : <Moon size={18} aria-hidden="true"/>}
      </button>
      {signedIn?<span className="rr-signed"><CheckCircle2 size={15}/><span>{email?.split("@")[0]||"Signed in"}</span></span>:<button className="rr-signin" onClick={onSignIn}>{authReady?"Sign in":"Sign-in setup"}<ArrowRight size={14}/></button>}
    </nav>
   </header>
   {stage!=="welcome"&&<div className="rr-steps" aria-label="Setup progress"><button className="rr-back-link" onClick={()=>step(stage==="tour"?"welcome":stage==="exercise"?"tour":stage==="survey"?"exercise":"survey")}><ArrowLeft size={15}/> Back</button><div className="rr-step-track">{["Discover","Try","Personalize","Review"].map((name,i)=><span key={name} className={i===currentIndex-1?"is-now":i<currentIndex-1?"is-done":""}><i/>{name}</span>)}</div><small>{STEP_NAMES[stage]}</small></div>}
   <main className="rr-main">
    {stage==="welcome"&&<><section className="rr-welcome">
      <div className="rr-welcome-copy"><div className="rr-overline"><span className="rr-overline-stroke"/> INTERVIEW PREPARATION, MADE YOURS</div><h1>Build an interview plan <em>that is actually yours.</em></h1><p>No one-size-fits-all question lists. Research your company, choose what to master, build your own mock rounds, and talk to a coach while you practice.</p>
       <div className="rr-cta-line"><a className="rr-btn rr-btn-primary" href="#free-practice">Try a question for your role <ArrowRight size={18}/></a><button className="rr-btn rr-btn-outline" onClick={()=>step("tour")}>Take a quick tour</button></div>
       <div className="rr-welcome-proof"><Check size={15}/> Practice without signing in.</div>
       {!signedIn&&<button className="rr-google-inline" onClick={onSignIn}>{authReady?"Or sign in to your account":"Account login available after setup"}<ArrowRight size={14}/></button>}
      </div>
      <div className="rr-window" aria-label="Preview of the real interview practice workspace">
       <div className="rr-window-bar"><span className="rr-window-dots"><i/><i/><i/></span><span>INTERVIEW / PRACTICE</span><span className="rr-window-key">⌘ K</span></div>
       <div className="rr-window-content"><aside className="rr-window-side"><div className="rr-side-title">Practice space</div><div className="rr-side-link chosen"><Terminal size={14}/> Scenario</div><div className="rr-side-link"><BookOpen size={14}/> Question bank</div><div className="rr-side-link"><Mic size={14}/> Mock interview</div><div className="rr-window-side-bottom"><span className="rr-orange-dot"/> Sample workspace</div></aside><div className="rr-window-main"><span className="rr-mini-category">SYSTEM DESIGN · BACKEND</span><h3>Two buyers. One item.</h3><p>How would you prevent an inventory race condition?</p><div className="rr-code-box"><div><span>1</span> BEGIN TRANSACTION;</div><div><span>2</span> UPDATE inventory</div><div><span>3</span> SET reserved = <b>true</b></div><div><span>4</span> WHERE item_id = <b>?</b></div><div><span>5</span> AND reserved = <b>false</b>;</div></div><div className="rr-window-result"><CheckCircle2 size={15}/> Explain the trade-off, not just the syntax.</div></div></div>
      </div>
      <div className="rr-bottom-rule"><span>RESEARCH</span><i>→</i><span>PRACTICE</span><i>→</i><span>REHEARSE</span></div>
    </section>
    <RolePractice onStart={(roleFamily)=>{setProfile((previous)=>({...previous,roleFamily}));step("survey");}}/>
    </>}
    {stage==="tour"&&<section className="rr-tour"><div className="rr-page-title"><div className="rr-overline">THE WORKFLOW</div><h1>Everything in one place.<br/><em>Nothing in your way.</em></h1><p>Research a real company, build your own question sets, and practice with live guidance for nearly any career field.</p></div><div className="rr-tour-grid"><div className="rr-tour-list">{TOUR.map((t,i)=><button key={t.number} className={`rr-tour-item ${i===tour?"active":""}`} onClick={()=>setTour(i)} aria-pressed={i===tour}><span>{t.number}</span><div><strong>{t.label}</strong><small>{i===0?"Know the team":i===1?"Solve real problems":"Speak with confidence"}</small></div><ChevronRight size={18}/></button>)}<div className="rr-tour-explainer"><div className="rr-overline">{TOUR[tour].number} / {TOUR[tour].label}</div><h2>{TOUR[tour].title}</h2><p>{TOUR[tour].description}</p></div><div className="rr-actions"><button className="rr-btn rr-btn-primary" onClick={()=>tour<2?setTour(tour+1):step("exercise")}>{tour<2?"Next step":"Try it yourself"}<ArrowRight size={16}/></button><button className="rr-btn rr-btn-text" onClick={()=>step("exercise")}>Skip tour</button></div></div><div className="rr-tour-panel"><div className="rr-tour-panel-top"><span>{TOUR[tour].detail}</span><span>EXAMPLE VIEW</span></div><div className="rr-tour-panel-main"><span className="rr-demo-tag">{tour===0?"RESEARCH BRIEF":tour===1?"ENGINEERING TICKET":"PRACTICE SESSION"}</span><h3>{tour===0?"Your company, in context.":tour===1?"A production issue, not a flashcard.":"Ready when you are."}</h3><div className="rr-tour-list-items">{TOUR[tour].steps.map((s,j)=><div key={s}><span className="rr-tour-num">0{j+1}</span>{s}<Check size={16}/></div>)}</div></div><div className="rr-tour-panel-foot">Specific to your company and role <span>↗</span></div></div></div></section>}
    {stage==="exercise"&&<section className="rr-exercise"><div className="rr-exercise-intro"><div className="rr-overline">FREE PRACTICE / 01</div><h1>Let's try one.</h1><p>Here's the kind of production situation an engineer might have to reason through. Choose what you'd do first. You'll get an explanation either way.</p><div className="rr-demo-caption"><Clock3 size={16}/> About 1 minute <span>·</span> No signup needed</div><button className="rr-quiet-link" onClick={()=>step("survey")}>Skip to personalization <ArrowRight size={14}/></button></div><div className="rr-exercise-card"><div className="rr-exercise-meta"><span>BACKEND / SQL</span><span>01 OF 01</span></div><div className="rr-situation"><strong><span className="rr-orange-dot"/> Live scenario</strong><p>Your commerce platform has one collectible left. Two customers click Buy at the same moment. Both requests reach the API before the inventory page refreshes.</p></div><h2>What would you do to prevent two successful purchases?</h2><div className="rr-answer-options">{ANSWERS.map((a,i)=><button key={a.label} onClick={()=>setAnswer(i)} className={answer===i?"selected":""} aria-pressed={answer===i}><span>{"ABC"[i]}</span><strong>{a.label}</strong>{answer===i&&<CheckCircle2 size={18}/>}</button>)}</div>{answer!==null&&<div className={`rr-answer-feedback ${answer===1?"right":"try"}`} role="status"><span>{answer===1?<CheckCircle2 size={18}/>:<BookOpen size={18}/>}</span><div><strong>{answer===1?"Good call. Here's why.":"Not quite. Here's what matters."}</strong><p>{ANSWERS[answer].feedback}</p>{answer!==1&&<button onClick={()=>setAnswer(null)}>Try a different answer ↗</button>}</div></div>}<div className="rr-exercise-footer"><span>{answer===null?"Choose an option to see the reasoning.":"Your first practice question is complete."}</span><button className="rr-btn rr-btn-primary" onClick={()=>step("survey")}>Build my plan <ArrowRight size={16}/></button></div></div></section>}
    {stage==="survey"&&<section className="rr-survey"><div className="rr-page-title"><div className="rr-overline">YOUR INTERVIEW / SETUP</div><h1>Let's make it yours.</h1><p>Tell us the company and position. Everything else is optional.</p></div><div className="rr-survey-grid"><div className="rr-form-sheet"><div className="rr-sheet-heading"><span>01</span><div><h2>The basics</h2><p>Two fields to get started.</p></div></div><div className="rr-fields"><label>Company name <strong>*</strong><input value={profile.company} maxLength={120} placeholder="e.g. Dynamics Inc." onChange={e=>setProfile(p=>({...p,company:e.target.value}))}/></label><label>Job title <strong>*</strong><input value={profile.role} maxLength={120} placeholder="e.g. Software Engineer" onChange={e=>setProfile(p=>({...p,role:e.target.value,roleFamily:inferRoleFamily(e.target.value)}))}/></label></div><div className="rr-field-split"><label>Career field<select value={profile.roleFamily||inferRoleFamily(profile.role)} onChange={e=>setProfile(p=>({...p,roleFamily:e.target.value as Profile["roleFamily"]}))}>{ROLE_FAMILIES.map(f=><option key={f.id} value={f.id}>{f.label}</option>)}</select></label><label>Question style<select value={profile.questionStyle||"mixed"} onChange={e=>setProfile(p=>({...p,questionStyle:e.target.value as Profile["questionStyle"]}))}><option value="mixed">Mix short Q&A and scenarios</option><option value="short">Short-answer Q&A</option><option value="scenario">Scenario deep dives</option></select></label></div><p className="rr-role-topics">Suggested focus: {roleFamilyDetails(profile.roleFamily||inferRoleFamily(profile.role)).topics.slice(0,4).join(" · ")}. Your job title and posting determine the final questions.</p><div className="rr-field-split"><label>Experience level<select value={profile.level} onChange={e=>setProfile(p=>({...p,level:e.target.value as Profile["level"]}))}>{["Intern","Junior","Mid-level","Senior","Staff / Lead"].map(level=><option key={level}>{level}</option>)}</select></label><label>Interview date <span>(optional)</span><input type="date" value={profile.interviewDate} onChange={e=>setProfile(p=>({...p,interviewDate:e.target.value}))}/></label></div><div className="rr-form-divider"/><div className="rr-sheet-heading rr-small-heading"><span>02</span><div><h2>Tools and skills <small>optional</small></h2><p>Include only tools relevant to your role; coding is not required.</p></div></div><div className="rr-stack-entry"><input aria-label="Add technology" value={stackEntry} placeholder="Add a relevant tool or skill" onChange={e=>setStackEntry(e.target.value)} onKeyDown={e=>{if(e.key===","||e.key==="Enter"){e.preventDefault();addTech(stackEntry);}}}/><button onClick={()=>addTech(stackEntry)} aria-label="Add technology">Add <ArrowRight size={15}/></button></div><div className="rr-stack-tags">{profile.stack.map(s=><button key={s} className="selected" onClick={()=>setProfile(p=>({...p,stack:p.stack.filter(x=>x!==s)}))}>{s} <X size={12}/></button>)}{[...roleFamilyDetails(profile.roleFamily||inferRoleFamily(profile.role)).skills,...STACK_SUGGESTIONS].filter((s,i,a)=>a.indexOf(s)===i&&!profile.stack.includes(s)).slice(0,6).map(s=><button key={s} onClick={()=>addTech(s)}>+ {s}</button>)}</div><button className="rr-advanced-trigger" aria-expanded={advanced} onClick={()=>setAdvanced(!advanced)}>{advanced?"Hide additional context":"Add job description, links or experience"}<ChevronDown size={15}/></button>{advanced&&<div className="rr-advanced"><label>Job posting link <span>optional</span><input value={profile.jobUrl} onChange={e=>setProfile(p=>({...p,jobUrl:e.target.value}))} placeholder="https://company.com/careers"/></label><label>Job description <span>optional</span><textarea rows={3} maxLength={9000} value={profile.jobDescription} onChange={e=>setProfile(p=>({...p,jobDescription:e.target.value}))}/></label><label>Your experience <span>optional</span><textarea rows={3} maxLength={4500} value={profile.background} onChange={e=>setProfile(p=>({...p,background:e.target.value}))}/></label></div>}</div><aside className="rr-track-sheet"><div className="rr-sheet-heading"><span>03</span><div><h2>Choose your practice</h2><p>Use any combination. Change it later.</p></div></div><div className="rr-tracks">{TRACKS.map(t=>{const Icon=t.icon;const enabled=profile.preferences?.[t.id]??true;return <button key={t.id} onClick={()=>toggle(t.id)} className={enabled?"enabled":""} role="checkbox" aria-checked={enabled}><Icon size={19}/><span><strong>{t.name}</strong><small>{t.sub}</small></span><i>{enabled?<Check size={14}/>:null}</i></button>;})}</div><p className="rr-track-note"><ShieldCheck size={15}/> Your answers personalize your private practice workspace.</p></aside></div>{validation&&<div className="rr-error" role="alert">{validation}</div>}<div className="rr-survey-actions"><span>Usually takes less than a minute.</span><button className="rr-btn rr-btn-primary" onClick={finalize}>Continue to my plan <ArrowRight size={17}/></button></div></section>}
    {stage==="review"&&<section className="rr-unlock"><div className="rr-unlock-intro"><div className="rr-overline">YOUR PREPARATION / READY TO BUILD</div><h1>A plan for <em>{profile.company||"your company"}.</em></h1><p>Tailored to the role, technologies and interview practice you selected. Review your setup before continuing.</p><div className="rr-plan-summary"><div><span>COMPANY</span><strong>{profile.company||"—"}</strong></div><div><span>POSITION</span><strong>{profile.role||"—"}</strong></div><div><span>PRACTICE MODES</span><strong>{enabledTracks.length} selected</strong></div></div><button className="rr-quiet-link" onClick={()=>step("survey")}><ArrowLeft size={14}/> Edit my setup</button></div><div className="rr-unlock-card">
      <div className="rr-unlock-card-head"><span>YOUR PRACTICE WORKSPACE</span></div>
      <div className="rr-plan-features">{["Company research with sources","Technical and behavioral practice","Coding labs and automated tests","Spoken mock interviews","AI feedback and interviewer questions"].map(label=><div key={label}><Check size={16}/>{label}</div>)}</div>
      <button className="rr-btn rr-btn-primary rr-wide" onClick={()=>onPrepare(profile)}>Continue to workspace <ArrowRight size={17}/></button>
      {!signedIn&&<p className="rr-plan-access">Sign in to save your work and request AI research.</p>}
      <button className="rr-free-link" onClick={onExploreDemo}>Explore a sample workspace</button>
     </div></section>}
   </main>
   <footer className="rr-foot"><span>Prep Studio © 2026</span><span><button onClick={onLater}>Go to workspace</button><a href="/privacy">Privacy</a><a href="/terms">Terms</a></span></footer>
 </div>;
}
