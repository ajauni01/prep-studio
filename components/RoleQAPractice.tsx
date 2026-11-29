'use client';

import {useId,useMemo,useState,type FormEvent} from 'react';
import {ArrowLeft,ArrowRight,BookOpen,CheckCircle2,ChevronDown,Lightbulb,LoaderCircle,Sparkles} from 'lucide-react';
import type {Category,PrepWorkspace,Question} from '@/lib/types';
import {roleFamilyDetails,inferRoleFamily} from '@/lib/role-families';
import styles from './role-questions.module.css';

type Props={
 active:PrepWorkspace;
 onChange:(fn:(w:PrepWorkspace)=>PrepWorkspace)=>void;
 authHeaders:()=>Promise<Record<string,string>>;
};
type Format='short'|'scenario';
type Filter='all'|Format;

const questionTypes:Record<Category,string>={
 technical:'Role knowledge',
 behavioral:'Behavioral',
 system_design:'Design and workflows',
 coding:'Coding concepts',
};

const answerHints:Record<Category,string>={
 technical:'Explain the main concept in plain language, then give one example of when you would use it.',
 behavioral:'Pick one real example. Describe what happened, what you did, and the result.',
 system_design:'Start with the goal and constraints. Explain one trade-off and how you would check your approach.',
 coding:'Use a small example. Explain what goes in, what should come out, and one edge case.',
};

/** Offers guided short-answer practice and an optional builder for more role questions. */
export default function RoleQAPractice({active,onChange,authHeaders}:Props){
 const guideId=useId();
 const family=roleFamilyDetails(active.profile.roleFamily||inferRoleFamily(active.profile.role));
 const [topic,setTopic]=useState('');
 const [format,setFormat]=useState<Format>('short');
 const [category,setCategory]=useState<Category>('technical');
 const [generating,setGenerating]=useState(false);
 const [error,setError]=useState('');
 const [message,setMessage]=useState('');
 const [selectedId,setSelectedId]=useState('');
 const [hintFor,setHintFor]=useState<string|null>(null);
 const [exampleFor,setExampleFor]=useState<string|null>(null);
 const [filter,setFilter]=useState<Filter>('all');
 // Older questions without an explicit format still appear as scenarios.
 const pool=useMemo(()=>active.data.questions.filter(q=>filter==='all'||(q.format||'scenario')===filter),[active.data.questions,filter]);
 const index=Math.max(0,pool.findIndex(q=>q.id===selectedId));
 const current=pool[index];
 const answerKey=current?`qa:${current.id}`:'';
 const answer=active.answers[answerKey]??'';
 const practiced=!!active.completed[answerKey];
 const hintVisible=!!current&&hintFor===current.id;
 const exampleVisible=!!current&&exampleFor===current.id;

 // Save drafts to the existing workspace key so changing practice modes keeps the latest text.
 const saveDraft=(value:string)=>onChange(w=>({...w,answers:{...w.answers,[answerKey]:value}}));

 // Completion also works for answers rehearsed out loud. Opening a hint or example keeps it unchanged.
 const markPracticed=()=>onChange(w=>({...w,completed:{...w.completed,[answerKey]:true}}));

 // Require a fresh reveal each time the reader moves to another prompt.
 const selectQuestion=(id:string)=>{
  setSelectedId(id);
  setHintFor(null);
  setExampleFor(null);
 };

 const changeFilter=(next:Filter)=>{
  setFilter(next);
  selectQuestion('');
 };

 // Append generated questions to the existing set and open the first newly added prompt.
 const addQuestions=async(event:FormEvent<HTMLFormElement>)=>{
  event.preventDefault();
  if(topic.trim().length<2){setError('Choose a topic or select a suggested skill.');return;}
  setGenerating(true);
  setError('');
  setMessage('');
  try{
   const response=await fetch('/api/questions/expand',{
    method:'POST',
    headers:await authHeaders(),
    body:JSON.stringify({
     company:active.profile.company,
     role:active.profile.role,
     roleFamily:active.profile.roleFamily,
     level:active.profile.level,
     topic:topic.trim(),
     category,
     count:4,
     format,
     context:active.profile.jobDescription||active.research.narrative.slice(0,2500),
     existing:active.data.questions.slice(-20).map(q=>q.question).join('\n'),
    }),
   });
   const data=await response.json();
   if(!response.ok)throw new Error(data.error||'Could not generate interview questions');
   const added=(data.questions||[]) as Question[];
   if(!added.length)throw new Error('No questions were returned.');
   onChange(w=>({...w,data:{...w.data,questions:[...w.data.questions,...added]}}));
   setFilter(format);
   selectQuestion(added[0].id);
   setMessage(`${added.length} new ${format==='short'?'short-answer':'scenario'} questions added.`);
  }catch(err){
   setError(err instanceof Error?err.message:'Question generation failed.');
  }finally{
   setGenerating(false);
  }
 };

 return (
  <section className={`pc-qa ${styles.shortAnswers}`} aria-label="Short answers">
   <div className="pc-qa-workspace">
    <div className="pc-qa-rail">
     <span aria-live="polite">{current?`Question ${index+1} of ${pool.length}`:'No questions'}</span>
     <label>Filter
      <select value={filter} onChange={e=>changeFilter(e.target.value as Filter)}>
       <option value="all">All questions</option>
       <option value="short">Short Q&A</option>
       <option value="scenario">Workplace scenario</option>
      </select>
     </label>
    </div>
    {current?(
     <article className="pc-qa-question" key={current.id}>
      <span className="pc-qa-meta">{current.topic} · {(current.format||'scenario')==='short'?'Short Q&A':'Scenario'}</span>
      <h3>{current.question}</h3>
      {current.scenario&&<p className="pc-qa-scenario">{current.scenario}</p>}
      <div className={styles.answerInput}>
       <label htmlFor={`${guideId}-draft`}>Your answer</label>
       <span className={styles.tryPrompt} id={`${guideId}-try`}>Try answering first. Say it aloud or write it here.</span>
       <textarea id={`${guideId}-draft`} rows={4} value={answer} aria-describedby={`${guideId}-try`} onChange={e=>saveDraft(e.target.value)}/>
      </div>
      <div className={`pc-qa-controls ${styles.revealControls}`}>
       <button type="button" aria-expanded={hintVisible} aria-controls={`${guideId}-hint`} onClick={()=>setHintFor(hintVisible?null:current.id)}>
        <Lightbulb size={16} aria-hidden="true"/> {hintVisible?'Hide hint':'Show hint'}
       </button>
       <button type="button" className="pc-qa-reveal" aria-expanded={exampleVisible} aria-controls={`${guideId}-example`} onClick={()=>setExampleFor(exampleVisible?null:current.id)}>
        <BookOpen size={16} aria-hidden="true"/> {exampleVisible?'Hide answer':'Reveal answer'}
       </button>
      </div>
      <div id={`${guideId}-hint`} hidden={!hintVisible}>
       {hintVisible&&<div className={styles.hint}><strong>Hint</strong><p>{answerHints[current.category]??answerHints.technical}</p></div>}
      </div>
      <div id={`${guideId}-example`} hidden={!exampleVisible}>
       {exampleVisible&&(
        <div className={`pc-qa-answer ${styles.example}`}>
         <strong>Example answer</strong>
         <p>{current.answer}</p>
         {current.why&&<><strong>Why it matters</strong><p>{current.why}</p></>}
         {!!current.signals?.length&&<><strong>What to include</strong><ul>{current.signals.map((signal,i)=><li key={i}>{signal}</li>)}</ul></>}
         {!!current.followUps?.length&&<><strong>Follow-up questions</strong><ul>{current.followUps.map((question,i)=><li key={i}>{question}</li>)}</ul></>}
        </div>
       )}
      </div>
      {current.confidence==='publicly reported'&&current.sourceUrl?
       <a className="pc-qa-source" href={current.sourceUrl} target="_blank" rel="noopener noreferrer">Public interview report</a>:
       <p className="pc-qa-uncited">Role-aligned practice{(current.supportingSources||[]).slice(0,2).map((url,i)=><span key={url}> · <a className="pc-qa-source" href={url} target="_blank" rel="noopener noreferrer">Topic source {i+1} ↗</a></span>)}</p>
      }
      <div className={`pc-qa-controls ${styles.questionControls}`}>
       <button type="button" disabled={index===0} onClick={()=>selectQuestion(pool[index-1].id)}><ArrowLeft size={15} aria-hidden="true"/> Previous</button>
       <button type="button" disabled={practiced} onClick={markPracticed}>{practiced&&<CheckCircle2 size={15} aria-hidden="true"/>}{practiced?'Practiced':'Mark practiced'}</button>
       <button type="button" disabled={index===pool.length-1} onClick={()=>selectQuestion(pool[index+1].id)}>Next <ArrowRight size={15} aria-hidden="true"/></button>
      </div>
     </article>
    ):(
     <p className="pc-qa-empty">{active.data.questions.length?'Try another filter to find more questions.':`Add a topic below to practice for ${active.profile.role}.`}</p>
    )}
   </div>
   {message&&<p className="pc-qa-success" role="status"><CheckCircle2 size={16} aria-hidden="true"/>{message}</p>}
   <details className={`pc-qa-builder ${styles.builder}`} open={!active.data.questions.length}>
    <summary><span>Add questions</span><ChevronDown size={15} aria-hidden="true"/></summary>
    <form className={styles.generator} onSubmit={addQuestions}>
     <div className="pc-qa-fields">
      <label>Topic<input value={topic} onChange={e=>setTopic(e.target.value)} placeholder="e.g. map projections, IAM, CI/CD" maxLength={130}/></label>
      <label>Format<select value={format} onChange={e=>setFormat(e.target.value as Format)}><option value="short">Short Q&A</option><option value="scenario">Workplace scenario</option></select></label>
      <label>Question type<select value={category} onChange={e=>setCategory(e.target.value as Category)}>{Object.entries(questionTypes).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
     </div>
     <div className="pc-qa-topics">{family.topics.slice(0,6).map(t=><button key={t} type="button" onClick={()=>setTopic(t)}>{t}</button>)}</div>
     <button type="submit" className="pc-qa-generate" disabled={generating}>
      {generating?<LoaderCircle size={16} className="spin" aria-hidden="true"/>:<Sparkles size={16} aria-hidden="true"/>}
      {generating?'Generating…':'Generate 4 questions'}
     </button>
     <small>Uses your AI provider and allowance.</small>
     {error&&<p className="pc-qa-error" role="alert">{error}</p>}
    </form>
   </details>
  </section>
 );
}
