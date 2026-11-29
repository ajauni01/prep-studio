'use client';
import {useMemo,useState} from 'react';
import {ArrowLeft,ArrowRight,BookOpen,CheckCircle2,ChevronDown,LoaderCircle,Sparkles} from 'lucide-react';
import type {Category,PrepWorkspace,Question} from '@/lib/types';
import {roleFamilyDetails,inferRoleFamily} from '@/lib/role-families';

type Props={active:PrepWorkspace;onChange:(fn:(w:PrepWorkspace)=>PrepWorkspace)=>void;authHeaders:()=>Promise<Record<string,string>>};
const categoryOptions:Category[]=['technical','behavioral','system_design','coding'];

/** Lets candidates generate and answer short prompts and scenarios inside the practice studio. */
export default function RoleQAPractice({active,onChange,authHeaders}:Props){
 const family=roleFamilyDetails(active.profile.roleFamily||inferRoleFamily(active.profile.role));
 const [topic,setTopic]=useState('');
 const [format,setFormat]=useState<'short'|'scenario'>('short');
 const [category,setCategory]=useState<Category>('technical');
 const [generating,setGenerating]=useState(false);
 const [error,setError]=useState('');
 const [message,setMessage]=useState('');
 const [index,setIndex]=useState(0);
 const [revealed,setRevealed]=useState(false);
 const [filter,setFilter]=useState<'all'|'short'|'scenario'>('all');
 // Treat older questions without a format as scenarios so they remain visible under that filter.
 const pool=useMemo(()=>active.data.questions.filter(q=>filter==='all'||(q.format||'scenario')===filter),[active.data.questions,filter]);
 const current=pool[Math.min(index,Math.max(0,pool.length-1))];
 const [drafts,setDrafts]=useState<Record<string,string>>({});
 const answer=current?drafts[current.id]??active.answers[`qa:${current.id}`]??'':'';
 // Persist a short-answer draft and completion marker under the Q&A-specific key.
 const save=(q:Question)=>onChange(w=>({...w,answers:{...w.answers,[`qa:${q.id}`]:drafts[q.id]??w.answers[`qa:${q.id}`]??''},completed:{...w.completed,[`qa:${q.id}`]:true}}));
 // Request original practice questions, append them to the workspace, then jump to the new set.
 const addQuestions=async()=>{
  if(topic.trim().length<2){setError('Choose a topic or select a suggested skill.');return;}
  setGenerating(true);setError('');setMessage('');
  try{
   const response=await fetch('/api/questions/expand',{method:'POST',headers:await authHeaders(),body:JSON.stringify({company:active.profile.company,role:active.profile.role,roleFamily:active.profile.roleFamily,level:active.profile.level,topic,category,count:4,format,context:active.profile.jobDescription||active.research.narrative.slice(0,2500),existing:active.data.questions.slice(-20).map(q=>q.question).join('\n')})});
   const data=await response.json();if(!response.ok)throw new Error(data.error||'Could not generate interview questions');
   const added=(data.questions||[]) as Question[];
   if(!added.length)throw new Error('No questions were returned.');
   onChange(w=>({...w,data:{...w.data,questions:[...w.data.questions,...added]}}));
   setFilter(format);setIndex(Math.max(0,active.data.questions.filter(q=>(q.format||'scenario')===format).length));
   setRevealed(false);setMessage(`${added.length} new ${format==='short'?'quick Q&A':'scenario'} questions saved to your workspace. These are role-aligned practice, not verified employer questions.`);
  }catch(err){setError(err instanceof Error?err.message:'Question generation failed.');}finally{setGenerating(false);}
 };
 // Save the current answer before moving within the filtered set and hide the prior reference answer.
 const next=(direction:number)=>{if(current)save(current);setIndex(i=>Math.min(Math.max(0,i+direction),Math.max(0,pool.length-1)));setRevealed(false);};
 return <section className="pc-qa" aria-label="Short answers and role-specific interview Q&A">
  <div className="pc-qa-intro"><span className="rride-eyebrow"><BookOpen size={14}/> NON-CODING INTERVIEW PRACTICE</span><h3>Quick questions. Strong answers.</h3><p>Practice knowledge checks and workplace scenarios for <strong>{active.profile.role}</strong> in {family.label}. No coding required.</p></div>
  <div className="pc-qa-panel"><div className="pc-qa-builder"><div className="pc-qa-fields"><label>Topic<input value={topic} onChange={e=>setTopic(e.target.value)} placeholder="e.g. map projections, IAM, CI/CD" maxLength={130}/></label><label>Format<select value={format} onChange={e=>setFormat(e.target.value as 'short'|'scenario')}><option value="short">Short Q&A</option><option value="scenario">Workplace scenario</option></select></label><label>Question type<select value={category} onChange={e=>setCategory(e.target.value as Category)}>{categoryOptions.map(c=><option key={c} value={c}>{c==='system_design'?'Design / workflows':c==='technical'?'Role knowledge':c==='behavioral'?'Behavioral':'Hands-on coding'}</option>)}</select></label></div>
   <div className="pc-qa-topics">{family.topics.slice(0,6).map(t=><button key={t} type="button" onClick={()=>setTopic(t)}>{t}</button>)}</div>
   <button type="button" className="pc-qa-generate" disabled={generating} onClick={()=>void addQuestions()}>{generating?<LoaderCircle size={16} className="spin"/>:<Sparkles size={16}/>} {generating?'Generating…':'Generate 4 questions'}</button><small>AI generation uses your configured provider and allowance. Manually saved questions remain available without it.</small>
  </div>
  {message&&<p className="pc-qa-success" role="status"><CheckCircle2 size={16}/>{message}</p>}{error&&<p className="pc-qa-error" role="alert">{error}</p>}
  <div className="pc-qa-workspace"><div className="pc-qa-rail"><span>{pool.length} available questions</span><label>Filter <select value={filter} onChange={e=>{setFilter(e.target.value as typeof filter);setIndex(0);setRevealed(false);}}><option value="all">All questions</option><option value="short">Short Q&A</option><option value="scenario">Scenario questions</option></select><ChevronDown size={14}/></label></div>
    {current?<article className="pc-qa-question" key={current.id}><span className="pc-qa-meta">QUESTION {Math.min(index+1,pool.length)} OF {pool.length} · {current.topic} · {(current.format||'scenario')==='short'?'QUICK Q&A':'SCENARIO'}</span><h3>{current.question}</h3><p className="pc-qa-scenario">{current.scenario}</p><label>Your answer<textarea rows={5} placeholder="Type a concise answer or practice explaining it aloud…" value={answer} onChange={e=>setDrafts(d=>({...d,[current.id]:e.target.value}))}/></label><div className="pc-qa-controls"><button onClick={()=>next(-1)} disabled={index===0}><ArrowLeft size={15}/> Previous</button><button className="pc-qa-reveal" onClick={()=>{save(current);setRevealed(r=>!r);}}>{revealed?'Hide':'Reveal'} reference answer</button><button onClick={()=>next(1)} disabled={index===pool.length-1}>Save & next <ArrowRight size={15}/></button></div>{revealed&&<div className="pc-qa-answer"><strong>Reference answer · self-check</strong><p>{current.answer}</p><small>Assess: {current.signals.join(' · ')}</small></div>}{current.confidence==='publicly reported'&&current.sourceUrl?<a className="pc-qa-source" href={current.sourceUrl} target="_blank" rel="noopener noreferrer">Public interview report source</a>:<p className="pc-qa-uncited">Deep-research-inspired practice · not confirmed as asked by {active.profile.company}{(current.supportingSources||[]).length>0&&<> · {(current.supportingSources||[]).slice(0,2).map((url,i)=><a className="pc-qa-source" key={url} href={url} target="_blank" rel="noopener noreferrer">Topic source {i+1} ↗</a>)}</>}</p>}</article>:<div className="pc-qa-empty">No questions in this filter yet. Choose a topic and generate a short-answer set above, or add questions in the interview builder.</div>}
  </div></div>
 </section>;
}
