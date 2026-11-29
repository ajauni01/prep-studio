"use client";
import {useEffect,useMemo,useState} from 'react';
import {ArrowDown,ArrowRight,ArrowUp,AudioLines,BookOpen,Check,CheckCircle2,Code2,Clock3,LoaderCircle,Plus,RotateCcw,Sparkles,Trash2} from 'lucide-react';
import type {PrepWorkspace,Question} from '@/lib/types';
import {INTERVIEW_STYLES,PRESET_DAYS,addRoadmapTopic,buildRoadmapTree,cramSchedule,countRoadmap,makeRoadmap,mergeRefinedDays,preparationTargets,roadmapEvidence,roadmapKey,sourceUrlKey,type InterviewStyle,type Roadmap,type RoadmapBranchId,type RoadmapKind,type RoadmapTreeNode} from '@/lib/roadmap';

type Props={active:PrepWorkspace;onChange:(fn:(w:PrepWorkspace)=>PrepWorkspace)=>void;authHeaders:()=>Promise<Record<string,string>>;onPractice:(id?:string)=>void;onCoding:()=>void;onSection:(section:RoadmapBranchId)=>void};
const formatNames:Record<InterviewStyle,string>={
 mixed:'Mixed or unsure',
 technical:'Technical questions',
 behavioral:'Behavioral questions',
 coding:'Coding or practical test',
 scenario:'Case study',
};
const durationNames:Record<number,{title:string;subtitle:string}>={
 1:{title:'1 Day',subtitle:'Cram Mode'},
 3:{title:'3 Days',subtitle:'Focused sprint'},
  7:{title:'7 Days',subtitle:'Default'},
 14:{title:'14 Days',subtitle:'Steady preparation'},
 30:{title:'1 Month',subtitle:'Deep preparation'},
};
type TargetCategory='technical'|'behavioral'|'coding';
const targetCategories:{id:TargetCategory;label:string}[]=[
 {id:'technical',label:'Technical'},
 {id:'behavioral',label:'Behavioral'},
 {id:'coding',label:'Coding'},
];
const normalizeQuestion=(value:string)=>value.toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
function isGeneratedQuestion(value:unknown,category:TargetCategory):value is Question{
 if(!value||typeof value!=='object')return false;
 const item=value as Record<string,unknown>;
 return typeof item.id==='string'&&item.category===category&&typeof item.topic==='string'&&typeof item.question==='string'&&item.question.trim().length>0&&
  typeof item.scenario==='string'&&typeof item.answer==='string'&&typeof item.why==='string'&&
  Array.isArray(item.signals)&&item.signals.every(signal=>typeof signal==='string')&&
  Array.isArray(item.followUps)&&item.followUps.every(followUp=>typeof followUp==='string');
}

/** Displays editable study schedules and their progress for the active interview workspace. */
export default function RoadmapStudio({active,onChange,authHeaders,onPractice,onCoding,onSection}:Props){
 const [newTopics,setNewTopics]=useState<Record<number,string>>({});
 const [expandedBranch,setExpandedBranch]=useState<RoadmapBranchId|null>('technical');
 const [selectedNode,setSelectedNode]=useState('');
 const [error,setError]=useState('');
 const [notice,setNotice]=useState('');
 const [loading,setLoading]=useState(false);
 const [generatingCategory,setGeneratingCategory]=useState<TargetCategory|null>(null);
 // Generate a seven-day starter plan from the workspace's interview format and prep material.
 const fallback=useMemo(()=>makeRoadmap(active,7,active.profile.interviewStyle||'mixed'),[active.id,active.data,active.profile.interviewStyle,active.research,active.roadmaps,active.completed,active.answers,active.feedbacks,active.mockInterviewSessions]);
 const activePlan:Roadmap=active.roadmaps?.[active.activeRoadmapId||'']||fallback;
 const evidence=roadmapEvidence(active);
 const stats=countRoadmap(activePlan);
 const targets=preparationTargets(activePlan.totalDays);
 const questionCounts={
  technical:active.data.questions.filter(question=>question.category==='technical'||question.category==='system_design').length,
  behavioral:active.data.questions.filter(question=>question.category==='behavioral').length,
  coding:active.data.questions.filter(question=>question.category==='coding').length,
 };
 const branches=buildRoadmapTree(active,activePlan);
 const treeStats=branches.reduce((total,branch)=>({done:total.done+branch.nodes.filter(node=>node.completed).length,total:total.total+branch.nodes.length}),{done:0,total:0});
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
 function focusNode(node:RoadmapTreeNode,branch:RoadmapBranchId){
  setSelectedNode(node.id);
  if(node.url){
   const url=sourceUrlKey(node.url);
   if(url){
    onChange(w=>{const interactions=w.companyInsightInteractions||[];return interactions.some(saved=>sourceUrlKey(saved)===url)?w:{...w,companyInsightInteractions:[...interactions,url]};});
    window.open(url,'_blank','noopener,noreferrer');
   }
   return;
  }
  if(branch==='behavioral'||branch==='coding'||branch==='mock-interview'){onSection(branch);return;}
  if(node.questionId&&branch==='technical'){onPractice(node.questionId);return;}
  const day=node.day||activePlan.days.find(d=>d.items.some(item=>item.sourceId===node.sourceId))?.day;
  requestAnimationFrame(()=>document.getElementById(day?`roadmap-day-${day}`:'roadmap-schedule')?.scrollIntoView({behavior:'smooth',block:'start'}));
 }
 /** Applies updates to the captured roadmap ID without switching away from a newly selected plan. */
 function patchPlan(update:(p:Roadmap)=>Roadmap){
  onChange(w=>{const id=activePlan.id;const current=w.roadmaps?.[id]||activePlan;
   const next=update(current);return {...w,roadmaps:{...w.roadmaps,[id]:{...next,updatedAt:new Date().toISOString()}},activeRoadmapId:w.activeRoadmapId||id};
  });
 }
 // Apply a focused transformation to a single topic on the specified day.
 const mutateItem=(day:number,id:string,fn:(item:Roadmap['days'][number]['items'][number])=>Roadmap['days'][number]['items'][number])=>patchPlan(p=>({...p,days:p.days.map(d=>d.day===day?{...d,items:d.items.map(item=>item.id===id?fn(item):item)}:d)}));
 const toggleItem=(day:number,id:string,completed:boolean)=>{
  const current=activePlan.days.find(d=>d.day===day)?.items.find(item=>item.id===id);
  if(!current)return;
  onChange(w=>{
   const roadmaps={...(w.roadmaps||{})};
   for(const [key,plan] of Object.entries(roadmaps)){
    const matches=(item:Roadmap['days'][number]['items'][number])=>item.id===id||(!!current.sourceId&&item.sourceId===current.sourceId);
    if(!plan.days.some(d=>d.items.some(matches)))continue;
    roadmaps[key]={...plan,updatedAt:new Date().toISOString(),days:plan.days.map(d=>({...d,items:d.items.map(item=>matches(item)?{...item,completed}:item)}))};
   }
   return {...w,roadmaps};
  });
 };
 // Swap a topic with another in the same day if the destination index is valid.
 const move=(day:number,id:string,offset:number)=>patchPlan(p=>({...p,days:p.days.map(d=>{if(d.day!==day)return d;const from=d.items.findIndex(t=>t.id===id),to=from+offset;if(from<0||to<0||to>=d.items.length)return d;const items=[...d.items];[items[from],items[to]]=[items[to],items[from]];return {...d,items};})}));
 // Add a trimmed custom topic and clear the corresponding day’s input.
 const addTopic=(day:number)=>{const title=(newTopics[day]||'').trim();if(!title)return;patchPlan(p=>addRoadmapTopic(p,day,title));setNewTopics(a=>({...a,[day]:''}));};
 async function generateQuestions(category:TargetCategory){
  if(generatingCategory)return;
  const missing=Math.max(0,targets[category]-questionCounts[category]);
  const requested=Math.min(8,missing||8);
  setGeneratingCategory(category);setError('');setNotice('');
  try{
   const context=[
    `JOB DESCRIPTION\n${active.profile.jobDescription}`,
    `CANDIDATE RÉSUMÉ / EXPERIENCE\n${active.profile.background}`,
    `COMPANY RESEARCH\n${active.research.narrative.slice(0,1400)}`,
   ].join('\n\n').slice(0,3000);
   const existing=active.data.questions.filter(question=>category==='technical'?
    question.category==='technical'||question.category==='system_design':question.category===category);
   const response=await fetch('/api/questions/expand',{method:'POST',headers:await authHeaders(),body:JSON.stringify({
    company:active.profile.company,role:active.profile.role,level:active.profile.level,topic:
     category==='technical'?`${active.profile.role} technical and system-design interview priorities`:
     category==='behavioral'?'high-frequency behavioral interview questions grounded in candidate experience':
     `${active.profile.role} role-relevant coding interview problems`,
    category,count:requested,format:activePlan.totalDays===1||active.profile.questionStyle==='short'?'short':'scenario',
    roleFamily:active.profile.roleFamily,context,
    existing:existing.slice(-20).map(question=>question.question).join('\n'),
   })});
   const result=await response.json();
   if(!response.ok)throw new Error(result.error||'Could not generate questions. Try again.');
   if(!Array.isArray(result.questions))throw new Error('The question generator returned an invalid response.');
   const knownQuestions=new Set(active.data.questions.map(question=>normalizeQuestion(question.question)));
   const knownIds=new Set(active.data.questions.map(question=>question.id));
   const generated=(result.questions as unknown[]).filter((question):question is Question=>isGeneratedQuestion(question,category))
    .filter(question=>{const key=normalizeQuestion(question.question);if(!key||knownQuestions.has(key)||knownIds.has(question.id))return false;knownQuestions.add(key);knownIds.add(question.id);return true;});
   if(!generated.length)throw new Error('The generator returned only duplicate or unusable questions. Try again with a more specific role topic.');
   onChange(workspace=>{
    const saved=new Set(workspace.data.questions.map(question=>normalizeQuestion(question.question)));
    const savedIds=new Set(workspace.data.questions.map(question=>question.id));
    const additions=generated.filter(question=>{
     const key=normalizeQuestion(question.question);
     if(!key||saved.has(key)||savedIds.has(question.id))return false;
     saved.add(key);savedIds.add(question.id);return true;
    });
    return additions.length?{...workspace,data:{...workspace.data,questions:[...workspace.data.questions,...additions]}}:workspace;
   });
   setNotice(`Added ${generated.length} ${category} ${generated.length===1?'question':'questions'}. Existing answers and progress were preserved.`);
  }catch(error){setError(error instanceof Error?error.message:'Could not generate questions. Try again.');}
  finally{setGeneratingCategory(null);}
 }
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
    return <button type="button" key={n} className={selected?'active':''} aria-pressed={selected} onClick={()=>select('recommended',n)}>
     <strong>{durationNames[n].title}</strong><small>{durationNames[n].subtitle}</small>
    </button>;
   })}</div>
   <section className="pc-rm-targets" aria-label="Preparation question targets">
    <div className="pc-rm-targets-heading"><div><strong>Recommended question targets</strong><span>Changing duration never removes questions, answers, or saved progress.</span></div><small>{activePlan.totalDays===1?'Cram Mode':'For this duration'}</small></div>
    <div className="pc-rm-target-grid">{targetCategories.map(({id,label})=>{
     const count=questionCounts[id],target=targets[id],remaining=Math.max(0,target-count);
     return <article className="pc-rm-target" key={id}>
      <div><strong>{label}</strong><span>{count} / {target}</span></div>
      <progress aria-label={`${label} question target`} max={target} value={Math.min(count,target)}/>
      <button type="button" className="secondary-btn" disabled={!!generatingCategory} onClick={()=>void generateQuestions(id)}>
       {generatingCategory===id?<><LoaderCircle size={14} className="spin"/> Generating…</>:remaining?`Generate up to ${Math.min(8,remaining)} more`:'Generate more questions'}
      </button>
     </article>;
    })}</div>
   </section>
   <div className="pc-rm-toolbar">
    <span>Choose a focus plan; saved answers and completed work stay in your workspace.</span>
    <button className="secondary-btn" onClick={refineWithAI} disabled={loading}>{loading?<LoaderCircle size={16} className="spin"/>:<Sparkles size={16}/>} {loading?'Updating plan…':'Update with AI'}</button>
   </div>
   {error&&<p role="alert" className="pc-rm-error">{error}</p>}
   {notice&&<p role="status" className="pc-rm-message">{notice}</p>}
  </section>
  {activePlan.totalDays===1&&<section className="panel pc-rm-cram" aria-labelledby="cram-schedule-heading">
   <div className="pc-rm-cram-heading"><div><span className="section-kicker">INTERVIEW IMMINENT</span><h3 id="cram-schedule-heading">Cram Mode · Intensive schedule</h3><p>High-yield preparation first: verified reports, role priorities, your experience, and essential practice.</p></div>
    <label>Available preparation time<select aria-label="Available preparation time" value={(activePlan.availableMinutes||360)/60} onChange={event=>{
     const minutes=Number(event.target.value)*60;
     patchPlan(plan=>({...plan,availableMinutes:minutes}));
    }}>{Array.from({length:23},(_,index)=>1+index/2).map(hours=><option key={hours} value={hours}>{hours%1?`${Math.floor(hours)} hr 30 min`:`${hours} ${hours===1?'hour':'hours'}`}</option>)}</select></label>
   </div>
   <div className="pc-rm-cram-blocks">{cramSchedule(activePlan.availableMinutes||360).map(block=><article key={block.id}>
    <span><Clock3 size={15}/>{block.minutes} min</span><strong>{block.title}</strong><p>{block.description}</p>
   </article>)}</div>
   <div className="pc-rm-priority-legend"><strong>Roadmap priorities</strong><span className="must">Must Know</span><span className="should">Should Know</span><span className="good">Good to Know</span></div>
   <div className="pc-rm-cram-cta"><p>Run a personalized audio mock with an introduction, behavioral and technical rounds, a Judge0 coding round, and final panel Q&A.</p><button type="button" className="primary-btn" onClick={()=>onSection('mock-interview')}><AudioLines size={16}/> Start five-round cram mock <ArrowRight size={15}/></button></div>
  </section>}
  <section className="panel pc-rm-tree" aria-label="Roadmap topic tree">
   <div className="pc-rm-tree-root"><span className="pc-rm-tree-root-mark"><Sparkles size={19}/></span><div><span className="section-kicker">YOUR PREP PATH</span><h3>Interview readiness</h3><p>{treeStats.done} of {treeStats.total} practice topics completed</p></div><strong>{treeStats.total?Math.round(treeStats.done*100/treeStats.total):0}%</strong></div>
   <div className="pc-rm-branches">{branches.map(branch=>{
    const expanded=expandedBranch===branch.id,done=branch.nodes.filter(node=>node.completed).length;
    return <section className={`pc-rm-branch ${expanded?'expanded':''}`} key={branch.id}>
     <div className="pc-rm-branch-head">
      <button type="button" className="pc-rm-branch-node" onClick={()=>onSection(branch.id)} aria-label={`Open ${branch.title}`}>
       <span className={`pc-rm-branch-dot ${branch.nodes.length&&done===branch.nodes.length?'complete':''}`}>{branch.nodes.length&&done===branch.nodes.length?<Check size={15}/>:String(branch.nodes.length).padStart(2,'0')}</span>
       <span className="pc-rm-branch-copy"><strong>{branch.title}</strong><small>{branch.description}</small></span><span className="pc-rm-branch-count">{done}/{branch.nodes.length}</span>
      </button>
      <button type="button" className="pc-rm-branch-toggle" aria-label={`${expanded?'Hide':'Show'} ${branch.title} topics`} aria-expanded={expanded} onClick={()=>setExpandedBranch(expanded?null:branch.id)}>{expanded?'−':'+'}</button>
     </div>
     {expanded&&<div className="pc-rm-branch-topics">{branch.nodes.length?branch.nodes.map(node=><button type="button" key={node.id} className={`pc-rm-tree-topic ${node.completed?'done':''} ${selectedNode===node.id?'selected':''}`} onClick={()=>focusNode(node,branch.id)}>
      <span>{node.completed?<Check size={13}/>:<span className="pc-rm-topic-dot"/>}</span><span>{node.title}</span>{node.day&&<small>Day {node.day}</small>}
     </button>):<p className="pc-rm-tree-empty">No saved {branch.title.toLowerCase()} material yet.</p>}</div>}
    </section>;
   })}</div>
  </section>
  <details className="panel pc-rm-evidence">
   <summary>How we chose these topics</summary>
   <p>{activePlan.source==='AI refined'?'AI helped update this plan.':evidence.evidenceAvailable?'The job description and available sources help prioritize topics.':'This plan starts with practice for your role.'}</p>
   <div className="pc-rm-evidence-chips"><span>{evidence.jobDescription?'Job description included':'No job description yet'}</span><span>{evidence.sourceCount} public research sources</span><span>{evidence.reportedQuestions} public interview reports</span></div>
  </details>
  <section id="roadmap-schedule" className="pc-rm-schedule">
   <div className="pc-rm-schedule-heading"><div><span className="section-kicker">DAILY SCHEDULE</span><h3>Your {activePlan.totalDays}-day plan</h3></div><p>{stats.total} saved topics · {Math.round(stats.minutes/60*10)/10} hours</p></div>
   <div className="pc-rm-steps">{activePlan.days.map((d,index)=>{const finished=d.items.filter(t=>t.completed).length;return <section className={`panel pc-rm-day ${d.items.length?'':'pc-rm-day-empty'}`} id={d.day===nextDay?.day?"next-study-day":`roadmap-day-${d.day}`} tabIndex={d.day===nextDay?.day?-1:undefined} key={`${activePlan.id}-${d.day}`}><div className="pc-rm-day-head"><div className="pc-rm-node">{finished===d.items.length&&d.items.length?<Check size={20}/>:String(d.day).padStart(2,'0')}</div><div className="pc-rm-day-title"><span>DAY {d.day} OF {activePlan.totalDays} · {finished}/{d.items.length} COMPLETE</span><input aria-label={`Title for day ${d.day}`} value={d.title} maxLength={100} onChange={e=>patchPlan(p=>({...p,days:p.days.map(x=>x.day===d.day?{...x,title:e.target.value}:x)}))}/><input className="pc-rm-focus" aria-label={`Focus for day ${d.day}`} value={d.focus} placeholder="Add a focus for this day" maxLength={250} onChange={e=>patchPlan(p=>({...p,days:p.days.map(x=>x.day===d.day?{...x,focus:e.target.value}:x)}))}/></div><div className="pc-rm-day-time"><Clock3 size={14}/>{d.items.reduce((n,t)=>n+t.minutes,0)} min</div></div>{d.items.length>0&&<div className="pc-rm-topic-list">{d.items.map((item,i)=><div className={`pc-rm-topic ${item.completed?'done':''} ${selectedNode===item.sourceId?'selected':''}`} key={item.id}><label className="pc-rm-checkbox"><input type="checkbox" aria-label={`Complete ${item.title}`} checked={item.completed} onChange={e=>toggleItem(d.day,item.id,e.target.checked)}/><CheckCircle2 size={18}/></label><div className="pc-rm-topic-main"><input aria-label={`Edit topic ${i+1} on day ${d.day}`} value={item.title} maxLength={400} onChange={e=>mutateItem(d.day,item.id,x=>({...x,title:e.target.value,origin:'added',reason:'Edited by you.',evidenceType:'custom',evidenceUrl:undefined}))}/><div className="pc-rm-topic-meta"><span>{item.category}</span>{item.priority&&<span className={`pc-rm-priority ${item.priority.toLowerCase().replaceAll(' ','-')}`}>{item.priority}</span>}<label><Clock3 size={12}/><input aria-label={`Minutes for ${item.title}`} type="number" min={5} max={240} value={item.minutes} onChange={e=>mutateItem(d.day,item.id,x=>({...x,minutes:Math.max(5,Math.min(240,Number(e.target.value)||5))}))}/> min</label></div>{item.reason&&<div className="pc-rm-why"><strong>{item.evidenceType||"Role practice"}</strong><span>{item.reason}</span>{item.evidenceUrl&&<a href={item.evidenceUrl} rel="noopener noreferrer" target="_blank">View source ↗</a>}</div>}</div><div className="pc-rm-topic-actions"><button title="Move up" aria-label="Move topic up" disabled={i===0} onClick={()=>move(d.day,item.id,-1)}><ArrowUp size={16}/></button><button title="Move down" aria-label="Move topic down" disabled={i===d.items.length-1} onClick={()=>move(d.day,item.id,1)}><ArrowDown size={16}/></button><button title="Remove topic" aria-label="Remove topic" onClick={()=>patchPlan(p=>({...p,days:p.days.map(x=>x.day===d.day?{...x,items:x.items.filter(t=>t.id!==item.id)}:x)}))}><Trash2 size={16}/></button></div></div>)}</div>}{d.items.length===0&&<p className="pc-rm-no-topics">No saved topics scheduled for this day.</p>}<form className="pc-rm-add" onSubmit={e=>{e.preventDefault();addTopic(d.day)}}><input aria-label={`Add topic to day ${d.day}`} placeholder="Add a study topic" maxLength={400} value={newTopics[d.day]||''} onChange={e=>setNewTopics(a=>({...a,[d.day]:e.target.value}))}/><button type="submit" disabled={!newTopics[d.day]?.trim()}><Plus size={16}/> Add topic</button></form>{index===activePlan.days.length-1&&<div className="pc-rm-last"><CheckCircle2 size={16}/> Review your completed topics and revisit anything you missed.</div>}</section>;})}</div>
  </section>
  <div className="pc-rm-bottom"><button className="primary-btn" onClick={()=>onPractice()}><BookOpen size={16}/> Practice questions</button><button className="secondary-btn" onClick={onCoding}><Code2 size={16}/> Practice coding</button><button className="secondary-btn" onClick={()=>{if(window.confirm('Replace this roadmap with a fresh recommended sequence? Your edits to this duration and format will be lost.')){patchPlan(_=>makeRoadmap(active,activePlan.totalDays,activePlan.interviewStyle,activePlan.kind));}}}><RotateCcw size={16}/> Reset this plan</button></div>
  <p className="pc-rm-disclaimer">Use these topics to practice. Follow the source links for published reports.</p>
 </div>;
}
