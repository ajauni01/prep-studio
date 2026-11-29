"use client";
import {useEffect,useMemo,useState} from 'react';
import {ArrowDown,ArrowUp,BookOpen,Check,CheckCircle2,Code2,Clock3,LoaderCircle,Plus,RotateCcw,Sparkles,Trash2} from 'lucide-react';
import type {PrepWorkspace} from '@/lib/types';
import {INTERVIEW_STYLES, PRESET_DAYS,addRoadmapTopic,countRoadmap,makeRoadmap,mergeRefinedDays,roadmapEvidence,roadmapKey,type InterviewStyle,type Roadmap,type RoadmapKind} from '@/lib/roadmap';

type Props={active:PrepWorkspace;onChange:(fn:(w:PrepWorkspace)=>PrepWorkspace)=>void;authHeaders:()=>Promise<Record<string,string>>;onPractice:(id?:string)=>void;onCoding:()=>void};
const formatNames:Record<InterviewStyle,string>={
 mixed:'Mixed or unsure',
 technical:'Technical questions',
 behavioral:'Behavioral questions',
 coding:'Coding or practical test',
 scenario:'Case study',
};

/** Displays editable study schedules and their progress for the active interview workspace. */
export default function RoadmapStudio({active,onChange,authHeaders,onPractice,onCoding}:Props){
 const initial=active.roadmaps?.[active.activeRoadmapId||''];
 const [customDays,setCustomDays]=useState(initial?.kind==='custom'?initial.totalDays:2);
 const [newTopics,setNewTopics]=useState<Record<number,string>>({});
 const [error,setError]=useState('');
 const [notice,setNotice]=useState('');
 const [loading,setLoading]=useState(false);
 // Generate a seven-day starter plan from the workspace's interview format and prep material.
 const fallback=useMemo(()=>makeRoadmap(active,7,active.profile.interviewStyle||'mixed'),[active.id,active.data,active.profile.interviewStyle]);
 const activePlan:Roadmap=active.roadmaps?.[active.activeRoadmapId||'']||fallback;
 const evidence=roadmapEvidence(active);
 const stats=countRoadmap(activePlan);
 const pct=stats.total?Math.round(100*stats.done/stats.total):0;
 const nextDay=activePlan.days.find(day=>day.items.some(item=>!item.completed));
 // Save the default schedule the first time a workspace opens without a selected roadmap.
 useEffect(()=>{
  if(active.roadmaps?.[active.activeRoadmapId||''])return;
  onChange(w=>({...w,roadmaps:{...w.roadmaps,[fallback.id]:fallback},activeRoadmapId:fallback.id}));
 },[active.id,active.activeRoadmapId,active.roadmaps,fallback,onChange]);
 // Switching a duration/format restores the last edited version of that particular roadmap.
 function select(kind:RoadmapKind,n:number,interviewStyle:InterviewStyle=activePlan.interviewStyle){
  const days=Math.min(30,Math.max(1,Math.round(n)||1));
  const id=roadmapKey(kind,days,interviewStyle);
  onChange(w=>({...w,roadmaps:w.roadmaps?.[id]?w.roadmaps:{...w.roadmaps,[id]:makeRoadmap(w,days,interviewStyle,kind)},activeRoadmapId:id}));
  setError('');setNotice('');
 }
 /** Applies updates to the captured roadmap ID without switching away from a newly selected plan. */
 function patchPlan(update:(p:Roadmap)=>Roadmap){
  onChange(w=>{const id=activePlan.id;const current=w.roadmaps?.[id]||activePlan;
   const next=update(current);return {...w,roadmaps:{...w.roadmaps,[id]:{...next,updatedAt:new Date().toISOString()}},activeRoadmapId:w.activeRoadmapId||id};
  });
 }
 // Apply a focused transformation to a single topic on the specified day.
 const mutateItem=(day:number,id:string,fn:(item:Roadmap['days'][number]['items'][number])=>Roadmap['days'][number]['items'][number])=>patchPlan(p=>({...p,days:p.days.map(d=>d.day===day?{...d,items:d.items.map(item=>item.id===id?fn(item):item)}:d)}));
 // Swap a topic with another in the same day if the destination index is valid.
 const move=(day:number,id:string,offset:number)=>patchPlan(p=>({...p,days:p.days.map(d=>{if(d.day!==day)return d;const from=d.items.findIndex(t=>t.id===id),to=from+offset;if(from<0||to<0||to>=d.items.length)return d;const items=[...d.items];[items[from],items[to]]=[items[to],items[from]];return {...d,items};})}));
 // Add a trimmed custom topic and clear the corresponding day’s input.
 const addTopic=(day:number)=>{const title=(newTopics[day]||'').trim();if(!title)return;patchPlan(p=>addRoadmapTopic(p,day,title));setNewTopics(a=>({...a,[day]:''}));};
 /** Sends the current roadmap and bounded research context for refinement, then merges the returned days. */
 async function refineWithAI(){
  setLoading(true);setError('');setNotice('');
  try{
   const response=await fetch('/api/roadmap',{method:'POST',headers:await authHeaders(),body:JSON.stringify({profile:active.profile,research:active.research.narrative.slice(0,5500),companySignals:active.data.techSignals.slice(0,12),researchSources:active.research.sources.slice(0,12),researchVerified:active.research.searchPerformed,questions:active.data.questions.slice(0,35).map(q=>({topic:q.topic,category:q.category,question:q.question})),plan:activePlan})});
   const data=await response.json();if(!response.ok)throw new Error(data.error||'Could not update this plan. Try again.');
   patchPlan(p=>mergeRefinedDays(p,data.days));setNotice('Plan updated. Your added topics are still saved.');
  }catch(e){setError(e instanceof Error?e.message:'Could not update this plan. Try again.');}
  finally{setLoading(false);}
 }
 return <div className="pc-roadmap">
  <section className="panel pc-rm-hero">
   <div>
    <h2>Your study plan</h2>
    <p><strong>{active.profile.role}</strong> at <strong>{active.profile.company}</strong></p>
    <p>{activePlan.totalDays} {activePlan.totalDays===1?'day':'days'} · {formatNames[activePlan.interviewStyle]}</p>
    {nextDay?<a href="#next-study-day" className="primary-btn"><ArrowDown size={16}/> {stats.done?'Continue':'Start'} day {nextDay.day}</a>:
     <button className="primary-btn" onClick={()=>onPractice()}><BookOpen size={16}/> Practice a question</button>}
   </div>
   <div className="pc-rm-meter">
    <strong>{pct}%</strong>
    <span>{stats.done} of {stats.total} topics done</span>
    <div className="pc-rm-bar" role="progressbar" aria-label="Study plan completion" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><span style={{width:`${pct}%`}}/></div>
    <small>About {Math.round(stats.minutes/60*10)/10} hours total</small>
   </div>
  </section>
  <section className="panel pc-rm-controls">
   <div className="pc-rm-control-heading">
    <h3>Set your schedule</h3>
    <label>Interview format<select value={activePlan.interviewStyle} onChange={e=>select(activePlan.kind,activePlan.totalDays,e.target.value as InterviewStyle)}>{INTERVIEW_STYLES.map(t=><option key={t.value} value={t.value}>{formatNames[t.value]}</option>)}</select></label>
   </div>
   <div className="pc-rm-presets" role="group" aria-label="Plan length">{PRESET_DAYS.map(n=>{
    const selected=activePlan.kind==='recommended'&&activePlan.totalDays===n;
    return <button type="button" key={n} className={selected?'active':''} aria-pressed={selected} onClick={()=>select('recommended',n)}>{n} {n===1?'day':'days'}</button>;
   })}</div>
   <form className="pc-rm-custom" onSubmit={e=>{e.preventDefault();select('custom',customDays)}}>
    <label>Custom roadmap <span>(1–30 days)</span><input type="number" min={1} max={30} required value={customDays} onChange={e=>setCustomDays(Math.max(1,Math.min(30,Number(e.target.value)||1)))}/></label>
    <button type="submit" className="secondary-btn"><Plus size={16}/> Use {customDays} {customDays===1?'day':'days'}</button>
   </form>
   <div className="pc-rm-toolbar">
    <span>Each plan keeps its own edits and progress.</span>
    <button className="secondary-btn" onClick={refineWithAI} disabled={loading}>{loading?<LoaderCircle size={16} className="spin"/>:<Sparkles size={16}/>} {loading?'Updating plan…':'Update with AI'}</button>
   </div>
   {error&&<p role="alert" className="pc-rm-error">{error}</p>}
   {notice&&<p role="status" className="pc-rm-message">{notice}</p>}
  </section>
  <details className="panel pc-rm-evidence">
   <summary>How we chose these topics</summary>
   <p>{activePlan.source==='AI refined'?'AI helped update this plan.':evidence.evidenceAvailable?'The job description and available sources help prioritize topics.':'This plan starts with practice for your role.'}</p>
   <div className="pc-rm-evidence-chips"><span>{evidence.jobDescription?'Job description included':'No job description yet'}</span><span>{evidence.sourceCount} public research sources</span><span>{evidence.reportedQuestions} public interview reports</span></div>
  </details>
  <div className="pc-rm-steps">{activePlan.days.map((d,index)=>{const finished=d.items.filter(t=>t.completed).length;return <section className="panel pc-rm-day" id={d.day===nextDay?.day?"next-study-day":undefined} tabIndex={d.day===nextDay?.day?-1:undefined} key={`${activePlan.id}-${d.day}`}><div className="pc-rm-day-head"><div className="pc-rm-node">{finished===d.items.length&&d.items.length?<Check size={20}/>:String(d.day).padStart(2,'0')}</div><div className="pc-rm-day-title"><span>DAY {d.day} OF {activePlan.totalDays} · {finished}/{d.items.length} COMPLETE</span><input aria-label={`Title for day ${d.day}`} value={d.title} maxLength={100} onChange={e=>patchPlan(p=>({...p,days:p.days.map(x=>x.day===d.day?{...x,title:e.target.value}:x)}))}/><input className="pc-rm-focus" aria-label={`Focus for day ${d.day}`} value={d.focus} maxLength={250} onChange={e=>patchPlan(p=>({...p,days:p.days.map(x=>x.day===d.day?{...x,focus:e.target.value}:x)}))}/></div><div className="pc-rm-day-time"><Clock3 size={14}/>{d.items.reduce((n,t)=>n+t.minutes,0)} min</div></div><div className="pc-rm-topic-list">{d.items.map((item,i)=><div className={`pc-rm-topic ${item.completed?'done':''}`} key={item.id}><label className="pc-rm-checkbox"><input type="checkbox" aria-label={`Complete ${item.title}`} checked={item.completed} onChange={e=>mutateItem(d.day,item.id,x=>({...x,completed:e.target.checked}))}/><CheckCircle2 size={18}/></label><div className="pc-rm-topic-main"><input aria-label={`Edit topic ${i+1} on day ${d.day}`} value={item.title} maxLength={400} onChange={e=>mutateItem(d.day,item.id,x=>({...x,title:e.target.value,origin:'added',reason:'Edited by you.',evidenceType:'custom',evidenceUrl:undefined}))}/><div className="pc-rm-topic-meta"><span>{item.category}</span><label><Clock3 size={12}/><input aria-label={`Minutes for ${item.title}`} type="number" min={5} max={240} value={item.minutes} onChange={e=>mutateItem(d.day,item.id,x=>({...x,minutes:Math.max(5,Math.min(240,Number(e.target.value)||5))}))}/> min</label></div>{item.reason&&<div className="pc-rm-why"><strong>{item.evidenceType||"Role practice"}</strong><span>{item.reason}</span>{item.evidenceUrl&&<a href={item.evidenceUrl} rel="noopener noreferrer" target="_blank">View source ↗</a>}</div>}</div><div className="pc-rm-topic-actions"><button title="Move up" aria-label="Move topic up" disabled={i===0} onClick={()=>move(d.day,item.id,-1)}><ArrowUp size={16}/></button><button title="Move down" aria-label="Move topic down" disabled={i===d.items.length-1} onClick={()=>move(d.day,item.id,1)}><ArrowDown size={16}/></button><button title="Remove topic" aria-label="Remove topic" onClick={()=>patchPlan(p=>({...p,days:p.days.map(x=>x.day===d.day?{...x,items:x.items.filter(t=>t.id!==item.id)}:x)}))}><Trash2 size={16}/></button></div></div>)}</div><form className="pc-rm-add" onSubmit={e=>{e.preventDefault();addTopic(d.day)}}><input aria-label={`Add topic to day ${d.day}`} placeholder="Add a study topic" maxLength={400} value={newTopics[d.day]||''} onChange={e=>setNewTopics(a=>({...a,[d.day]:e.target.value}))}/><button type="submit" disabled={!newTopics[d.day]?.trim()}><Plus size={16}/> Add topic</button></form>{index===activePlan.days.length-1&&<div className="pc-rm-last"><CheckCircle2 size={16}/> After your last day, try a mock interview.</div>}</section>;})}</div>
  <div className="pc-rm-bottom"><button className="primary-btn" onClick={()=>onPractice()}><BookOpen size={16}/> Practice questions</button><button className="secondary-btn" onClick={onCoding}><Code2 size={16}/> Practice coding</button><button className="secondary-btn" onClick={()=>{if(window.confirm('Replace this roadmap with a fresh recommended sequence? Your edits to this duration and format will be lost.')){patchPlan(_=>makeRoadmap(active,activePlan.totalDays,activePlan.interviewStyle,activePlan.kind));}}}><RotateCcw size={16}/> Reset this plan</button></div>
  <p className="pc-rm-disclaimer">Use these topics to practice. Follow the source links for published reports.</p>
 </div>;
}
