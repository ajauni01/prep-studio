'use client';
import {useEffect,useMemo,useState,type FormEvent} from 'react';
import {BookPlus,Check,ChevronLeft,ChevronRight,Clock,LoaderCircle,Play,Plus,Search,Sparkles,Trash2} from 'lucide-react';
import type {Category,PrepWorkspace,PrepSection,Question} from '@/lib/types';
import {roleFamilyDetails,inferRoleFamily} from '@/lib/role-families';

type Props={active:PrepWorkspace;onChange:(fn:(w:PrepWorkspace)=>PrepWorkspace)=>void;authHeaders:()=>Promise<Record<string,string>>;onPractice:(id:string)=>void;onCoding:()=>void};
/** Builds reusable practice rounds from the workspace question bank and runs them interactively. */
export default function PrepPlanBuilder({active,onChange,authHeaders,onPractice,onCoding}:Props){
 const [title,setTitle]=useState('My practice round'),[description,setDescription]=useState(''),[kind,setKind]=useState<'practice'|'mock'>('practice'),[minutes,setMinutes]=useState(30),[search,setSearch]=useState(''),[selected,setSelected]=useState<string[]>([]);
 const [question,setQuestion]=useState(''),[scenario,setScenario]=useState(''),[answer,setAnswer]=useState(''),[category,setCategory]=useState<Category>('technical');
 const [topic,setTopic]=useState(''),[format,setFormat]=useState<'short'|'scenario'>('short'),[count,setCount]=useState(4),[generating,setGenerating]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [running,setRunning]=useState<string|null>(null),[index,setIndex]=useState(0),[revealed,setRevealed]=useState(false),[attempts,setAttempts]=useState<Record<string,string>>({});
 const [remaining,setRemaining]=useState(0);
 const [lastMock,setLastMock]=useState<{title:string;questions:Question[];answers:Record<string,string>}|null>(null);
 // Count down to zero for an active round so timed mocks can display when their time is up.
 useEffect(()=>{if(!running||remaining<=0)return;const id=setInterval(()=>setRemaining(v=>Math.max(0,v-1)),1000);return()=>clearInterval(id);},[running,remaining>0]);
 const sections=active.sections||[];
 const role=roleFamilyDetails(active.profile.roleFamily||inferRoleFamily(active.profile.role));
 // Filter the question picker by topic or prompt and cap the rendered results.
 const choices=useMemo(()=>active.data.questions.filter(q=>`${q.topic} ${q.question}`.toLowerCase().includes(search.toLowerCase())).slice(0,100),[active.data.questions,search]);
 const activeSection=sections.find(s=>s.id===running);const activeQuestion=active.data.questions.find(q=>q.id===activeSection?.questionIds[index]);
 // Forward a workspace update to the parent for persistence.
 const patch=(fn:(w:PrepWorkspace)=>PrepWorkspace)=>onChange(fn);
 // Validate the round title and selection, save the ordered question IDs, and reset the creation form.
 const create=()=>{
  if(title.trim().length<3||!selected.length){setError('Use a name with at least 3 characters and choose a question.');return;}
  const section:PrepSection={id:crypto.randomUUID(),title:title.trim().slice(0,100),description:description.slice(0,600),kind,minutes:Math.min(180,Math.max(5,minutes)),questionIds:selected,createdAt:new Date().toISOString()};
  patch(w=>({...w,sections:[...(w.sections||[]),section]}));setSelected([]);setTitle('My practice round');setDescription('');setError('');setNotice('Round saved. Find it under Your rounds.');
 };
 // Add an original user question to the workspace and select it for the current round.
 const addQuestion=(e:FormEvent)=>{e.preventDefault();if(question.trim().length<10){setError('Enter an interview question with at least 10 characters.');return;}
  const q:Question={id:`manual-${crypto.randomUUID()}`,category,topic:topic.trim()||'Personal practice',difficulty:'Intermediate',scenario:scenario.trim()||'Candidate-added scenario; no public employer source claimed.',question:question.trim(),answer:answer.trim()||'User-added question. Add your own answer or practice with the coaching tools.',why:'Candidate-created practice item.',signals:['Explain assumptions','Give realistic trade-offs'],followUps:[],confidence:'role-aligned practice',format,estimatedMinutes:format==='short'?2:5};
  patch(w=>({...w,data:{...w.data,questions:[...w.data.questions,q]}}));setSelected(p=>[...p,q.id]);setQuestion('');setScenario('');setAnswer('');setNotice('Question added and selected for your round.');setError('');
 };
 // Request generated practice questions and save and select the returned questions for this round.
 const expand=async()=>{
  if(!topic.trim()){setError('Enter a topic or pick a suggestion.');return;}setGenerating(true);setError('');setNotice('');
  try{const response=await fetch('/api/questions/expand',{method:'POST',headers:await authHeaders(),body:JSON.stringify({company:active.profile.company,role:active.profile.role,level:active.profile.level,topic,category,count,format,roleFamily:active.profile.roleFamily,context:active.profile.jobDescription||active.research.narrative.slice(0,2500),existing:active.data.questions.slice(-24).map(q=>q.question).join('\n')})});const result=await response.json();if(!response.ok)throw new Error(result.error||'Could not generate questions. Try again.');
   const qs=result.questions as Question[];patch(w=>({...w,data:{...w.data,questions:[...w.data.questions,...qs]}}));setSelected(p=>[...p,...qs.map(q=>q.id)]);setNotice(`${qs.length} questions added and selected for your round.`);
  }catch(e){setError(e instanceof Error?e.message:'Could not generate questions. Try again.');}finally{setGenerating(false);}
 };
 // Reset progress, answer drafts, and timer when starting a saved round.
 const start=(id:string)=>{const section=sections.find(s=>s.id===id);setRunning(id);setIndex(0);setRevealed(false);setAttempts({});setLastMock(null);setError('');setNotice('');setRemaining((section?.minutes||30)*60);};
 // Continue to the next question or prepare the completed mock's review.
 // The review favors the current attempt's answers over earlier ones from the workspace.
 const next=()=>{if(!activeSection)return;if(index+1<activeSection.questionIds.length){setIndex(v=>v+1);setRevealed(false);}else{
   if(activeSection.kind==='mock')setLastMock({
    title:activeSection.title,
    questions:activeSection.questionIds.map(id=>active.data.questions.find(q=>q.id===id)).filter((q):q is Question=>!!q),
    answers:{...active.answers,...attempts},
   });
   setRunning(null);setNotice(activeSection.kind==='mock'?'Mock complete. Review your answers below.':'Round complete. Your answers are saved.');}};
 // Save the answer and mark the question complete for this round, revealing examples only in guided practice.
 const mark=(q:Question)=>{patch(w=>({...w,answers:{...w.answers,[q.id]:attempts[q.id]??w.answers[q.id]??''},completed:{...w.completed,[`section:${activeSection?.id}:${q.id}`]:true}}));if(activeSection?.kind!=='mock')setRevealed(true);};
 return <div className="pc-builder">
  <div className="pc-builder-intro"><div><h2>Build a practice round</h2><p>Choose your questions and save them as a practice round or a timed mock.</p></div><button className="secondary-btn" onClick={onCoding}><Play size={16}/> Practice coding</button></div>
  {notice&&<p className="pc-builder-notice" role="status"><Check size={16}/>{notice}</p>}
  {lastMock&&!running&&<section className="panel pc-session"><div className="section-kicker">YOUR MOCK REVIEW</div><h3>{lastMock.title}</h3><p>Compare your answers with the examples. Pick one thing to improve next time.</p>{lastMock.questions.map((q,i)=><div key={q.id} className="pc-answer-sheet"><strong>{i+1}. {q.question}</strong><p><b>Your answer</b><br/>{lastMock.answers[q.id]||'No answer saved.'}</p><p><b>Example answer</b><br/>{q.answer}</p></div>)}<button className="secondary-btn" onClick={()=>setLastMock(null)}>Close review</button></section>}
  {error&&<p className="pc-builder-error" role="alert">{error}</p>}
  {running&&activeSection&&activeQuestion?<section className="panel pc-session"><div className="pc-session-header"><button onClick={()=>setRunning(null)}><ChevronLeft size={16}/> Exit session</button><span>{activeSection.title} · {index+1}/{activeSection.questionIds.length} · {activeSection.kind==='mock'?`Time left ${Math.floor(remaining/60)}:${String(remaining%60).padStart(2,'0')}`:`${activeSection.minutes}-minute target`}</span></div><div className="section-kicker">{activeQuestion.topic} · {activeQuestion.format==='short'?'SHORT Q&A':activeQuestion.category.replace('_',' ')}</div><h2>{activeQuestion.question}</h2><p className="pc-session-context">{activeQuestion.scenario}</p><textarea aria-label="Your answer" rows={6} placeholder="Write your answer here" value={attempts[activeQuestion.id]??active.answers[activeQuestion.id]??''} onChange={e=>setAttempts(p=>({...p,[activeQuestion.id]:e.target.value}))}/>{activeSection.kind==='mock'&&remaining===0&&<p className="pc-builder-error">Time is up. Finish the round to review your answers.</p>}<div className="pc-session-controls">{activeSection.kind==='practice'&&<button className="secondary-btn" onClick={()=>mark(activeQuestion)}>Show example answer</button>}<button className="primary-btn" onClick={()=>{mark(activeQuestion);next();}}>{index+1===activeSection.questionIds.length?'Finish round':'Save and continue'} <ChevronRight size={15}/></button></div>{revealed&&<div className="pc-answer-sheet"><strong>Example answer</strong><p>{activeQuestion.answer}</p><small>What to include · {activeQuestion.signals.join(' · ')}</small></div>}</section>:<>
   <div className="pc-builder-grid">
    <section className="panel pc-builder-card">
     <div className="pc-builder-line"><h3>Choose questions</h3><span>{selected.length} selected</span></div>
     <div className="pc-search"><Search size={16} aria-hidden="true"/><input aria-label="Search questions" placeholder="Search by topic or keyword" value={search} onChange={e=>setSearch(e.target.value)}/></div>
     <div className="pc-question-picker">
      {choices.map(q=><div className="pc-builder-line" key={q.id}>
       <label className="pc-choice" style={{flex:1}}>
        <input type="checkbox" checked={selected.includes(q.id)} onChange={e=>setSelected(p=>e.target.checked?[...p,q.id]:p.filter(x=>x!==q.id))}/>
        <span><strong>{q.question}</strong><small>{q.topic} · {q.format==='short'?'Short Q&A':q.category.replace('_',' ')} · {q.confidence==='publicly reported'?'Public report':'Role practice'}</small></span>
       </label>
       <button type="button" className="pc-choice-practice" aria-label={`Practice question ${q.question}`} onClick={()=>onPractice(q.id)}>Practice</button>
      </div>)}
      {!choices.length&&(active.data.questions.length?
       <p className="pc-section-empty">No matching questions. <button type="button" className="text-action" onClick={()=>setSearch('')}>Clear search</button></p>:
       <p className="pc-section-empty">Your question bank is empty. <a className="text-action" href="#add-practice-question">Add a question</a>.</p>
      )}
     </div>
    </section>
    <form className="panel pc-builder-card" onSubmit={e=>{e.preventDefault();create();}}>
     <h3>Save your round</h3>
     <label>Round name<input value={title} onChange={e=>setTitle(e.target.value)} minLength={3} maxLength={100} required/></label>
     <div className="pc-builder-fields">
      <label>Round type<select value={kind} onChange={e=>setKind(e.target.value as 'practice'|'mock')}><option value="practice">Guided practice</option><option value="mock">Timed mock</option></select></label>
      <label>Minutes<input type="number" min={5} max={180} value={minutes} onChange={e=>setMinutes(Number(e.target.value))} required/></label>
     </div>
     <p>{kind==='practice'?'Check the example answer after each question.':'Review the example answers at the end.'}</p>
     <label>Notes (optional)<textarea rows={2} value={description} onChange={e=>setDescription(e.target.value)} maxLength={600}/></label>
     {!selected.length&&<p className="pc-selected">Choose at least one question to save.</p>}
     <button type="submit" className="primary-btn pc-fill" disabled={!selected.length}><Plus size={16}/> Save round</button>
    </form>
   </div>
   <section className="pc-section-list">
    <div className="pc-builder-line"><h3>Your rounds</h3><span>{sections.length} saved</span></div>
    {sections.length?sections.map(s=><div className="panel pc-section" key={s.id}>
     <div><div className="section-kicker">{s.kind==='mock'?'TIMED MOCK':'GUIDED PRACTICE'} · {s.questionIds.length} QUESTIONS</div><h3>{s.title}</h3>{s.description&&<p>{s.description}</p>}</div>
     <div className="pc-section-actions"><span><Clock size={14}/>{s.minutes} min</span><button className="primary-btn" onClick={()=>start(s.id)}><Play size={15}/> Start round</button><button className="pc-trash" aria-label={`Delete ${s.title}`} onClick={()=>patch(w=>({...w,sections:(w.sections||[]).filter(x=>x.id!==s.id)}))}><Trash2 size={16}/></button></div>
    </div>):<div className="panel pc-section-empty">Choose questions above to save your first round.</div>}
   </section>
   <div className="pc-builder-grid">
    <section className="panel pc-builder-card pc-question-composer" id="add-practice-question" tabIndex={-1}>
     <h3>Add a question</h3>
     <form onSubmit={addQuestion}>
      <label>Interview question<textarea value={question} onChange={e=>setQuestion(e.target.value)} placeholder="How did you handle a difficult deadline?" rows={2} required/></label>
      <div className="pc-builder-fields">
       <label>Scenario (optional)<textarea rows={2} value={scenario} onChange={e=>setScenario(e.target.value)}/></label>
       <label>Example answer (optional)<textarea rows={2} value={answer} onChange={e=>setAnswer(e.target.value)}/></label>
      </div>
      <button type="submit" className="secondary-btn"><BookPlus size={16}/> Add question</button>
     </form>
    </section>
    <section className="panel pc-builder-card">
     <h3>Generate questions with AI</h3>
     <label>Topic<input placeholder="e.g. incident response" value={topic} onChange={e=>setTopic(e.target.value)}/></label>
     <p className="pc-role-hint">Suggestions for {role.label} {role.topics.slice(0,5).map(t=><button type="button" className="pc-topic-pill" key={t} onClick={()=>setTopic(t)}>{t}</button>)}</p>
     <div className="pc-builder-fields">
      <label>Answer format<select value={format} onChange={e=>setFormat(e.target.value as 'short'|'scenario')}><option value="short">Short Q&A (2-5 sentences)</option><option value="scenario">Scenario</option></select></label>
      <label>Question type<select value={category} onChange={e=>setCategory(e.target.value as Category)}><option value="technical">Technical</option><option value="behavioral">Behavioral</option><option value="coding">Coding</option><option value="system_design">System design</option></select></label>
      <label>Questions<select value={count} onChange={e=>setCount(Number(e.target.value))}><option value={3}>3</option><option value={4}>4</option><option value={6}>6</option><option value={8}>8</option></select></label>
     </div>
     <button className="secondary-btn pc-fill" disabled={generating} onClick={()=>void expand()}>{generating?<LoaderCircle size={16} className="spin"/>:<Sparkles size={16}/>} {generating?'Generating questions…':'Generate questions'}</button>
    </section>
   </div>
  </>}
 </div>;
}
