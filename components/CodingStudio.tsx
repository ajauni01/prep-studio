'use client';
import {useCallback,useEffect,useMemo,useRef,useState,type CSSProperties,type PointerEvent as ReactPointerEvent} from 'react';
import dynamic from 'next/dynamic';
import {BookOpen,BrainCircuit,Check,CheckCircle2,ChevronDown,ChevronRight,Clock3,FileCode2,Keyboard,Lightbulb,LoaderCircle,Maximize2,Minimize2,PanelBottom,PanelLeftClose,PanelLeftOpen,Pause,Play,RotateCcw,Send,ShieldCheck,Terminal,TimerReset,XCircle} from 'lucide-react';
import {JUDGE_CHALLENGES,LANGUAGES,PRACTICE_TRACKS,isPracticeTrack,type RunLanguage,type PracticeTrack} from '@/lib/code-challenges';
import {SQL_CHALLENGES,SQL_SEED} from '@/lib/sql-challenges';
import {REACT_CHALLENGES} from '@/lib/react-challenges';
import JsLab from '@/components/JsLab';
import RoleQAPractice from '@/components/RoleQAPractice';
import LiveCodingCoach from '@/components/LiveCodingCoach';
import VisualConceptGuide from '@/components/VisualConceptGuide';
import type {PrepWorkspace} from '@/lib/types';

// Load Monaco in the browser because it requires the DOM and editor workers.
// The loading callback keeps an editor-sized placeholder visible until Monaco is ready.
const Editor=dynamic(()=>import('@monaco-editor/react'),{ssr:false,loading:()=> <div className="rride-editor-loading"><LoaderCircle size={18} className="spin"/> Loading code editor…</div>});
// Load the React sandbox on demand so other practice modes do not initialize it.
// The loading callback shows progress while the sandbox bundle downloads.
const ReactPlayground=dynamic(()=>import('@/components/ReactPlayground'),{ssr:false,loading:()=> <div className="rride-editor-loading"><LoaderCircle size={18} className="spin"/> Loading React preview…</div>});
type Tab='compiler'|'sql'|'react'|'javascript'|'qa';
type CodingStudioProps={
 active:PrepWorkspace;
 onChange:(fn:(w:PrepWorkspace)=>PrepWorkspace)=>void;
 authHeaders:()=>Promise<Record<string,string>>;
 initialEnvironment?:Exclude<Tab,'qa'>;
 showShortAnswers?:boolean;
};
type ConsoleTab='results'|'input'|'review';
type TestResult={label:string;hidden:boolean;passed:boolean;input?:string;expected?:string;actual?:string;status:string;stderr:string;compileOutput:string;time?:string;memory?:number|null};
type Execution={mode:'custom'|'tests';passed?:number;total?:number;results?:TestResult[];result?:{stdout:string;stderr:string;compileOutput:string;message:string;status:string;time:string;memory:number|null}};
type Review={score:number;summary:string;strengths:string[];issues:string[];improvedCode:string;followUp:string};
type SqlOutput={columns:string[];values:(string|number|null)[][]};
type CustomTicket={id:string;track:PracticeTrack;language:RunLanguage;title:string;scenario:string;goal:string;starter:string;hint:string;sampleInput:string;sampleOutput:string;explanation:string};
/** Restores valid custom tickets, including the legacy single-ticket entry, and keeps the most recent twelve. */
function readSavedTickets(answers:Record<string,string>):CustomTicket[]{
 try{
  const list=JSON.parse(answers['pro:custom-tickets']||'null');
  const fallback=JSON.parse(answers['pro:custom-ticket']||'null');
  return (Array.isArray(list)?list:fallback?[fallback]:[]).filter((t):t is CustomTicket=>!!t&&typeof t.id==='string'&&typeof t.starter==='string'&&LANGUAGES.some(l=>l.id===t.language)).map(t=>({...t,track:isPracticeTrack(t.track)?t.track:'problem-solving'})).slice(-12);
 }catch{return [];}
}


// The worker loads the SQLite runtime, rebuilds the sample database, and returns the final result set.
// The caller owns the worker's timeout and cleanup.
const sqlWorkerCode=`self.onmessage=async ({data})=>{try{importScripts(data.base+'/sql-wasm.js');const SQL=await self.initSqlJs({locateFile:(f)=>data.base+'/'+f});const db=new SQL.Database();db.run(data.seed);const batches=db.exec(data.query);const last=batches[batches.length-1]||{columns:[],values:[]};self.postMessage({ok:true,columns:last.columns,values:last.values});db.close();}catch(error){self.postMessage({ok:false,error:String(error)});}};`;
const SUITES:[Tab,string,string][]=[['compiler','Coding challenges','</>'],['sql','SQL playground','▤'],['react','React preview','◈'],['javascript','JS quick drills','JS'],['qa','Short Q&A','?']];
// Format elapsed seconds for the practice timer.
const displayTime=(s:number)=>`${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`;

/** Hosts the coding, SQL, React, JavaScript, and short-answer practice modes for one workspace. */
export default function CodingStudio({active,onChange,authHeaders,initialEnvironment='compiler',showShortAnswers=true}:CodingStudioProps){
 const [tab,setTab]=useState<Tab>(initialEnvironment);
 const suites=showShortAnswers?SUITES:SUITES.filter(([id])=>id!=='qa');
 const [practiceTrack,setPracticeTrack]=useState<PracticeTrack>(()=>isPracticeTrack(active.answers['pro:practice-track'])?active.answers['pro:practice-track'] as PracticeTrack:'problem-solving');
 const [taskId,setTaskId]=useState(JUDGE_CHALLENGES[0].id);
 const [customTickets,setCustomTickets]=useState<CustomTicket[]>(()=>readSavedTickets(active.answers));
 const [customTopic,setCustomTopic]=useState('Dependency injection in ASP.NET Core');
 const [customLanguage,setCustomLanguage]=useState<RunLanguage>('csharp');
 const [generatingTicket,setGeneratingTicket]=useState(false);
 const [sqlId,setSqlId]=useState(SQL_CHALLENGES[0].id);
 const [reactId,setReactId]=useState(REACT_CHALLENGES[0].id);
 const [stdin,setStdin]=useState(JUDGE_CHALLENGES[0].samples[0]?.input||'');
 const [execution,setExecution]=useState<Execution|null>(null);
 const [sqlOutput,setSqlOutput]=useState<SqlOutput|null>(null);
 const [sqlPass,setSqlPass]=useState<boolean|null>(null);
 const [running,setRunning]=useState(false);
 const [reviewing,setReviewing]=useState(false);
 const [review,setReview]=useState<Review|null>(null);
 const [error,setError]=useState('');
 const [compilerReady,setCompilerReady]=useState<boolean|null>(null);
 const [consoleTab,setConsoleTab]=useState<ConsoleTab>('results');
 const [focus,setFocus]=useState(false);
 const [problemOpen,setProblemOpen]=useState(true);
 const [hintVisible,setHintVisible]=useState(false);
 const [split,setSplit]=useState(38);
 const [theme,setTheme]=useState<'dark'|'light'>('dark');
 const [timerActive,setTimerActive]=useState(false);
 const [elapsed,setElapsed]=useState(0);
 const [feedbackOpen,setFeedbackOpen]=useState<number|null>(null);
 const [recentSaved,setRecentSaved]=useState(false);
 const workspaceRef=useRef<HTMLDivElement|null>(null);
 const workerRef=useRef<Worker|null>(null);
 const dragRef=useRef<{x:number;initial:number;width:number}|null>(null);
 const changedRef=useRef(0);
 const customTicket=customTickets.find(t=>t.id===taskId)||null;
 const customActive=!!customTicket;
 const generatedChallenges=customTickets.map(t=>({id:t.id,track:t.track,language:t.language,title:t.title,scenario:t.scenario,goal:t.goal,starter:t.starter,hint:t.hint,samples:[{input:t.sampleInput,output:t.sampleOutput}]}));
 const compilerTasks=[...JUDGE_CHALLENGES,...generatedChallenges];
 const visibleCompilerTasks=compilerTasks.filter(t=>t.track===practiceTrack);
 const challenge=compilerTasks.find(t=>t.id===taskId)||JUDGE_CHALLENGES[0];
 const sql=SQL_CHALLENGES.find(t=>t.id===sqlId)||SQL_CHALLENGES[0];
 const react=REACT_CHALLENGES.find(t=>t.id===reactId)||REACT_CHALLENGES[0];
 const tasks=tab==='compiler'?visibleCompilerTasks:tab==='sql'?SQL_CHALLENGES:REACT_CHALLENGES;
 const selectedId=tab==='compiler'?taskId:tab==='sql'?sqlId:reactId;
 const currentTask=tasks.find(t=>t.id===selectedId)||tasks[0];
 const key=tab==='compiler'?`pro:${taskId}`:tab==='sql'?`sql:${sqlId}`:`react:${reactId}`;
 const starter=tab==='compiler'?challenge.starter:tab==='sql'?sql.starter:react.code;
 const code=active.answers[key]??starter;
 const language=tab==='compiler'?challenge.language:tab==='sql'?'sql':tab==='react'?'react':'javascript';
 const scenario=tab==='compiler'?challenge.scenario:tab==='sql'?sql.scenario:react.scenario;
 const goal=tab==='compiler'?challenge.goal:tab==='sql'?sql.goal:react.goal;
 const hint=tab==='compiler'?challenge.hint:tab==='sql'?sql.hint:react.hint;
 const syntax=tab==='compiler'?LANGUAGES.find(t=>t.id===challenge.language)?.monaco||'plaintext':tab==='sql'?'sql':'typescript';
 const solved=!customActive&&!!active.completed[tab==='compiler'?`pro-solved:${taskId}`:`sql-solved:${sqlId}`];
 const sampleCount=tab==='compiler'?challenge.samples.length:0;
 const trackTasks=JUDGE_CHALLENGES.filter(t=>t.track===practiceTrack);
 const savedCount=trackTasks.filter(t=>active.completed[`pro-solved:${t.id}`]).length;
 // Update the current challenge draft in workspace state and refresh the save indicator.
 const setCode=useCallback((value:string)=>{changedRef.current=Date.now();setRecentSaved(true);onChange(w=>({...w,answers:{...w.answers,[key]:value}}));},[onChange,key]);

 useEffect(()=>{
  // Check whether remote execution is configured, restore editor preferences, and release SQL workers on exit.
  fetch('/api/code/run',{cache:'no-store'}).then(x=>x.json()).then(x=>setCompilerReady(!!x.configured)).catch(()=>setCompilerReady(false));
  try{const n=Number(localStorage.getItem('roleready:code-split'));if(n>=25&&n<=65)setSplit(n);if(localStorage.getItem('roleready:code-theme')==='light')setTheme('light');}catch{}
  return()=>workerRef.current?.terminate();
 },[]);
 // Restore the incoming workspace’s generated tickets and choose the first task in its saved practice track.
 useEffect(()=>{setCustomTickets(readSavedTickets(active.answers));const saved=active.answers['pro:practice-track'];const track=isPracticeTrack(saved)?saved:'problem-solving';setPracticeTrack(track);setTaskId(JUDGE_CHALLENGES.find(t=>t.track===track)?.id||JUDGE_CHALLENGES[0].id);},[active.id]);
 // Advance the elapsed timer only while it is running.
 useEffect(()=>{if(!timerActive)return;const tick=setInterval(()=>setElapsed(x=>x+1),1000);return()=>clearInterval(tick);},[timerActive]);
 // Clear the transient save indicator after the editor stops changing.
 useEffect(()=>{if(!recentSaved)return;const t=setTimeout(()=>setRecentSaved(false),1100);return()=>clearTimeout(t);},[recentSaved,code]);
 // Bind the handler to the current tab and execution state. It handles focus-mode escape and run shortcuts.
 useEffect(()=>{const handler=(e:KeyboardEvent)=>{if(!focus)return;if(e.key==='Escape'){setFocus(false);return;}if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();if(tab==='compiler'&&compilerReady&&!running)void doRun(e.shiftKey?'tests':'custom');if(tab==='sql'&&!running)runSql();}};document.addEventListener('keydown',handler);return()=>document.removeEventListener('keydown',handler);});

 // Reset console results, review, and open details when their previous task context no longer applies.
 const clearOutputs=()=>{setExecution(null);setSqlOutput(null);setSqlPass(null);setReview(null);setError('');setConsoleTab('results');setFeedbackOpen(null);setHintVisible(false);};
 // Change the practice environment and discard its predecessor’s transient output.
 const switchTab=(next:Tab)=>{setTab(next);clearOutputs();};
 // Select the track’s first built-in challenge, apply its language constraints, and save the selection.
 const changePracticeTrack=(track:PracticeTrack)=>{if(track===practiceTrack)return;setPracticeTrack(track);const first=JUDGE_CHALLENGES.find(t=>t.track===track);if(first){setTaskId(first.id);setStdin(first.samples[0]?.input||'');}clearOutputs();if(track==='dotnet')setCustomLanguage('csharp');onChange(w=>({...w,answers:{...w.answers,'pro:practice-track':track}}));};
 // Select a challenge in the current environment, using its first example as compiler input where applicable.
 const switchTask=(id:string)=>{if(tab==='compiler'){setTaskId(id);setStdin(compilerTasks.find(t=>t.id===id)?.samples[0]?.input||'');}else if(tab==='sql')setSqlId(id);else if(tab==='react')setReactId(id);clearOutputs();};
 // Request remote execution for one custom input or the built-in test suite.
 // Generated tickets use custom-input mode and cannot earn built-in completion credit.
 const doRun=async(mode:'custom'|'tests')=>{
  if(running)return;
  setRunning(true);setError('');setExecution(null);setConsoleTab('results');
  try{const response=await fetch('/api/code/run',{method:'POST',headers:await authHeaders(),body:JSON.stringify({mode:customActive?'custom':mode,taskId:customActive?'freeform':taskId,language:challenge.language,code,stdin})});
   const data=await response.json();if(!response.ok)throw new Error(data.error||'Execution failed.');setExecution(data);
   if(data.mode==='tests'&&data.total&&data.passed===data.total)onChange(w=>({...w,completed:{...w.completed,[`pro-solved:${taskId}`]:true}}));
  }catch(e){setError(e instanceof Error?e.message:'Execution failed');}finally{setRunning(false);}
 };
 // Request a challenge for the selected topic and track, then open it and persist its starter draft.
 // Save the current workspace's ticket list so generating a challenge keeps the other recent tickets.
 const generateTicket=async()=>{
  if(generatingTicket||customTopic.trim().length<3){setError('Enter a practice topic of at least 3 characters.');return;}
  setGeneratingTicket(true);setError('');
  try{
   const response=await fetch('/api/code/challenge',{method:'POST',headers:await authHeaders(),body:JSON.stringify({topic:customTopic.trim(),track:practiceTrack,language:practiceTrack==='dotnet'?'csharp':customLanguage,company:active.profile.company,role:active.profile.role,context:active.profile.jobDescription})});
   const data=await response.json();if(!response.ok)throw new Error(data.error||'Could not generate the topic challenge.');
   const ticket={...(data.ticket as CustomTicket),track:practiceTrack};
   setCustomTickets(p=>[...p,ticket].slice(-12));setTaskId(ticket.id);setTab('compiler');setStdin(ticket.sampleInput||'');clearOutputs();
   onChange(w=>({...w,answers:{...w.answers,'pro:custom-tickets':JSON.stringify([...readSavedTickets(w.answers),ticket].slice(-12)),[`pro:${ticket.id}`]:ticket.starter}}));
  }catch(e){setError(e instanceof Error?e.message:'Custom exercise generation failed.');setConsoleTab('results');}finally{setGeneratingTicket(false);}
 };
 // Execute the query against a fresh seeded database in a browser worker and compare the result with the exercise.
 const runSql=()=>{
  if(running)return;
  workerRef.current?.terminate();setRunning(true);setError('');setSqlOutput(null);setSqlPass(null);setConsoleTab('results');
  const blob=new Blob([sqlWorkerCode],{type:'text/javascript'}),url=URL.createObjectURL(blob);
  let worker:Worker;
  try{worker=new Worker(url);}catch{setRunning(false);setError('Web Workers are unavailable in this browser.');URL.revokeObjectURL(url);return;}
  workerRef.current=worker;
  // Recover when the query does not return in time by terminating the worker and releasing its URL.
  const stop=setTimeout(()=>{worker.terminate();setError('SQL execution exceeded the 4-second limit.');setRunning(false);URL.revokeObjectURL(url);workerRef.current=null;},4000);
  // Clean up a completed run, display the returned rows, and save successful completion.
  worker.onmessage=(e:MessageEvent<{ok:boolean;columns?:string[];values?:(string|number|null)[][];error?:string}>)=>{
   clearTimeout(stop);worker.terminate();URL.revokeObjectURL(url);workerRef.current=null;setRunning(false);
   if(!e.data.ok){setError(e.data.error||'SQL execution failed');return;}
   const out={columns:e.data.columns||[],values:e.data.values||[]};setSqlOutput(out);
   const pass=JSON.stringify(out)===JSON.stringify(sql.expected);setSqlPass(pass);
   if(pass)onChange(w=>({...w,completed:{...w.completed,[`sql-solved:${sqlId}`]:true}}));
  };
  // Clean up resources and show errors that prevented the worker from completing the query.
  worker.onerror=e=>{clearTimeout(stop);worker.terminate();URL.revokeObjectURL(url);workerRef.current=null;setRunning(false);setError(e.message||'SQL worker failed to load');};
  worker.postMessage({base:location.origin,seed:SQL_SEED,query:code});
 };
 // Request static feedback on the current solution and display it separately from execution results.
 const askReview=async()=>{
  if(code.trim().length<15){setError('Write a solution first, then request a review.');return;}
  setReviewing(true);setReview(null);setError('');setConsoleTab('review');
  try{const response=await fetch('/api/code/review',{method:'POST',headers:await authHeaders(),body:JSON.stringify({language,scenario,goal,code})});const data=await response.json();if(!response.ok)throw new Error(data.error||'Review failed');setReview(data.review);}
  catch(e){setError(e instanceof Error?e.message:'Review failed');}finally{setReviewing(false);}
 };
 // Capture the starting width and pointer so resizing continues across panel boundaries.
 const startResize=(e:ReactPointerEvent<HTMLDivElement>)=>{if(!workspaceRef.current)return;dragRef.current={x:e.clientX,initial:split,width:workspaceRef.current.getBoundingClientRect().width};e.currentTarget.setPointerCapture(e.pointerId);};
 // Translate pointer movement to a pane percentage and keep both panes usable.
 const moveResize=(e:ReactPointerEvent<HTMLDivElement>)=>{if(!dragRef.current)return;const {x,initial,width}=dragRef.current;const next=Math.min(65,Math.max(25,initial+((e.clientX-x)/width)*100));setSplit(next);};
 // End resizing and remember the resulting split for future visits.
 const stopResize=()=>{if(dragRef.current){dragRef.current=null;try{localStorage.setItem('roleready:code-split',String(split));}catch{}}};
 // Switch the editor between light and dark themes and remember the choice locally.
 const toggleTheme=()=>{const next=theme==='dark'?'light':'dark';setTheme(next);try{localStorage.setItem('roleready:code-theme',next);}catch{}};
 // Ask before replacing the saved draft with starter code, then clear outdated results.
 const reset=()=>{if(typeof window!=='undefined'&&!window.confirm('Reset this solution to the starter code? Your changes will be replaced.'))return;setCode(starter);clearOutputs();};
 const allResults=execution?.results||[];
 const status=running?'Running':error?'Error':execution?.mode==='tests'?`${execution.passed}/${execution.total} passed`:sqlPass===true?'Passed':execution||sqlOutput?'Completed':'Not run';

 return <div className={`rride ${focus?'rride-focus':''} ${theme==='light'?'rride-light':''}`}>
  <div className="rride-heading">
   <div><span className="rride-eyebrow"><Terminal size={14}/> PREP STUDIO / PRACTICE</span><h2>{showShortAnswers?'Interview practice studio':'Coding sandbox'}</h2><p>{showShortAnswers?'Choose coding, SQL, or short-answer Q&A for your profession. Work through challenges and save your progress.':'Edit code and run tests in the browser, or choose a coding, SQL, or React challenge.'}</p></div>
   <div className="rride-head-buttons"><LiveCodingCoach company={active.profile.company} role={active.profile.role} topic={tab==='qa'?`${active.profile.role} interview Q&A`:currentTask?.title||'Coding challenge'} language={tab==='qa'?'spoken interview':language} scenario={tab==='qa'?active.profile.jobDescription||`${active.profile.role} role-specific interview`:scenario} goal={tab==='qa'?'Answer role-specific short interview questions with concise guidance.':goal} code={tab==='qa'?'':code} authHeaders={authHeaders}/><span className="rride-saved"><Check size={14}/> {recentSaved?'Saving…':'Autosaved'}</span><button className="rride-minimal" onClick={()=>setFocus(!focus)} title={focus?'Exit focus mode (Esc)':'Open fullscreen assessment workspace'}>{focus?<Minimize2 size={17}/>:<Maximize2 size={17}/>} {focus?'Exit focus':'Focus mode'}</button></div>
  </div>
  <div className="rride-appbar">
   <div className="rride-suite-tabs" role="tablist" aria-label="Practice environment">
    {suites.map(([id,label,symbol])=><button role="tab" aria-selected={tab===id} key={id} className={tab===id?'active':''} onClick={()=>switchTab(id)}><span className="rride-suite-symbol">{symbol}</span>{label}</button>)}
   </div>
   <span className="rride-session"><span className="rride-session-dot"/> {tab==='compiler'?`${savedCount}/${trackTasks.length} ${practiceTrack==='dotnet'?'.NET':practiceTrack==='dsa'?'DSA':'problem-solving'} labs solved`:'Practice workspace'}</span>
  </div>
  {tab==='compiler'&&<div className="rride-practice-tracks" aria-label="Coding practice track"><div className="rride-track-heading"><strong>Choose your interview practice</strong><span>{/dynamics?/i.test(active.profile.company)?'General problem solving is recommended for your Dynamics plan; DSA and .NET remain optional.':'Choose based on the role and interview format. These are practice exercises, not confirmed company questions.'}</span></div><div className="rride-track-options">{PRACTICE_TRACKS.map(track=><button key={track.id} className={practiceTrack===track.id?'active':''} aria-pressed={practiceTrack===track.id} onClick={()=>changePracticeTrack(track.id)}><strong>{track.label}</strong><small>{track.description}</small></button>)}</div></div>}
  {tab==='compiler'&&<div className="rride-topic-builder"><label htmlFor="rride-topic">Generate a {practiceTrack==='dotnet'?'.NET interview':practiceTrack==='dsa'?'DSA':'problem-solving'} challenge</label><input id="rride-topic" value={customTopic} onChange={e=>setCustomTopic(e.target.value)} placeholder="e.g. dependency injection, retry policies, caching" maxLength={120}/><select aria-label="Language for custom lab" value={practiceTrack==='dotnet'?'csharp':customLanguage} disabled={practiceTrack==='dotnet'} onChange={e=>setCustomLanguage(e.target.value as RunLanguage)}>{LANGUAGES.filter(l=>practiceTrack!=='dotnet'||l.id==='csharp').map(l=><option key={l.id} value={l.id}>{l.label}</option>)}</select><button disabled={generatingTicket||customTopic.trim().length<3} onClick={()=>void generateTicket()}>{generatingTicket?<LoaderCircle size={15} className="spin"/>:<BrainCircuit size={15}/>} {generatingTicket?'Building…':'Generate ticket'}</button><small>Original AI scenarios · Run code and request feedback · verified hidden tests only for built-in problems</small></div>}
  {tab==='javascript'?<div className="rride-quick-drills"><JsLab active={active} onChange={onChange}/></div>:tab==='qa'?<RoleQAPractice active={active} onChange={onChange} authHeaders={authHeaders}/>:<>
   <div className="rride-toolbar">
    <div className="rride-toolbar-left">
     <label className="rride-picker-label" htmlFor="rride-task-picker">Challenge</label>
     <select id="rride-task-picker" className="rride-challenge-select" value={selectedId} onChange={e=>switchTask(e.target.value)}>{tasks.map((t,i)=><option key={t.id} value={t.id}>{i+1}. {t.title}</option>)}</select>
     <span className="rride-language-tag">{tab==='compiler'?`${LANGUAGES.find(t=>t.id===challenge.language)?.label}${customActive?' · AI ticket':''}`:tab==='sql'?'SQLite':'React + TypeScript'}</span>
     {solved&&<span className="rride-solved"><CheckCircle2 size={14}/> Solved</span>}
    </div>
    <div className="rride-toolbar-right"><button className="rride-icon-btn" onClick={()=>setProblemOpen(v=>!v)} title={problemOpen?'Hide the problem panel':'Show the problem panel'} aria-label={problemOpen?'Hide problem panel':'Show problem panel'}>{problemOpen?<PanelLeftClose size={17}/>:<PanelLeftOpen size={17}/>}</button><button className="rride-timer" onClick={()=>setTimerActive(!timerActive)} title={timerActive?'Pause practice timer':'Start practice timer'}>{timerActive?<Pause size={14}/>:<Clock3 size={14}/>} {displayTime(elapsed)}</button><button className="rride-icon-btn" onClick={()=>{setTimerActive(false);setElapsed(0);}} title="Reset timer" aria-label="Reset timer"><TimerReset size={16}/></button></div>
   </div>
   <div className={`rride-workspace ${!problemOpen?'rride-problem-hidden':''}`} ref={workspaceRef} style={problemOpen?{'--problem-width':`${split}%`} as CSSProperties:undefined}>
    {problemOpen&&<><aside className="rride-problem" aria-label="Problem statement">
      <div className="rride-panel-header"><span><BookOpen size={15}/> PROBLEM</span><span>{tasks.findIndex(t=>t.id===selectedId)+1} / {tasks.length}</span></div>
      <div className="rride-problem-body">
       <div className="rride-case-type"><span className="rride-difficulty">{tab==='compiler'?PRACTICE_TRACKS.find(t=>t.id===practiceTrack)?.label.toUpperCase():'PRACTICE CHALLENGE'}</span><span>{tab==='compiler'?language.toUpperCase():tab==='sql'?'DATABASE':'COMPONENT'}</span></div>
       <h3>{currentTask.title}</h3>
       <p className="rride-section-label">THE SITUATION</p><p>{scenario}</p>
       <p className="rride-section-label">YOUR TASK</p><p>{goal}</p>
       {tab==='compiler'&&<><p className="rride-section-label">{customActive?'ILLUSTRATIVE INPUT / OUTPUT':'EXAMPLE TESTS'}</p>{challenge.samples.map((t,i)=><div className="rride-example" key={i}><span>EXAMPLE {i+1}</span><small>Input</small><pre>{t.input}</pre><small>Expected output</small><pre>{t.output}</pre><button onClick={()=>{setStdin(t.input);setConsoleTab('input');}}>Use as custom input <ChevronRight size={13}/></button></div>)}</>}
       {customActive&&customTicket&&<div className="rride-schema"><p className="rride-section-label">ENGINEERING CONTEXT</p><p>{customTicket.explanation}</p><p>AI-generated practice only: example outputs are not independently verified; compare your results and request a static code review.</p></div>}
       {tab==='sql'&&<div className="rride-schema"><p className="rride-section-label">SEEDED TABLES</p><code>customers · orders · inventory · bookings</code><p>A new in-browser SQLite database is created for each run.</p></div>}
       {tab==='react'&&<div className="rride-schema"><p className="rride-section-label">LIVE COMPONENT PREVIEW</p><p>Change your React code to see the rendered result. Sandpack uses an isolated preview and may contact an external bundler.</p></div>}
       <button className="rride-hint-button" onClick={()=>setHintVisible(!hintVisible)} aria-expanded={hintVisible}><Lightbulb size={16}/>{hintVisible?'Hide hint':'Need a hint?'}<ChevronDown size={14}/></button>
       {hintVisible&&<div className="rride-hint" role="note">{hint}</div>}
       <VisualConceptGuide topic={currentTask?.title||''} scenario={scenario}/>
      </div>
      <div className="rride-problem-foot"><ShieldCheck size={15}/> Real-world scenarios; solutions saved to your workspace.</div>
     </aside><div className="rride-resizer" role="separator" aria-label="Resize problem and editor panels" aria-orientation="vertical" tabIndex={0} onPointerDown={startResize} onPointerMove={moveResize} onPointerUp={stopResize} onPointerCancel={stopResize} onKeyDown={e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();const n=Math.min(65,Math.max(25,split+(e.key==='ArrowLeft'?-3:3)));setSplit(n);try{localStorage.setItem('roleready:code-split',String(n));}catch{}}}}><span/></div></>}
    <section className="rride-right" aria-label="Code editor and execution results">
     <div className="rride-editor-bar"><div className="rride-file-title"><FileCode2 size={16}/><strong>{tab==='sql'?'solution.sql':tab==='react'?'App.tsx':`solution.${({javascript:'js',typescript:'ts',python:'py',csharp:'cs',java:'java',cpp:'cpp'} as Record<RunLanguage,string>)[challenge.language]}`}</strong><span className="rride-modified">●</span></div><div className="rride-editor-actions"><button onClick={toggleTheme} title="Toggle editor theme">{theme==='dark'?'Light':'Dark'} editor</button><button onClick={reset} title="Reset to starter solution"><RotateCcw size={14}/> Reset</button></div></div>
     <div className="rride-editor">
      {tab==='react'?<ReactPlayground key={reactId} id={reactId} code={code} onChange={setCode}/>:<Editor height="100%" theme={theme==='dark'?'vs-dark':'vs'} language={syntax} value={code} onChange={value=>setCode(value??'')} options={{fontSize:14,lineHeight:23,minimap:{enabled:false},wordWrap:'on',automaticLayout:true,scrollBeyondLastLine:false,tabSize:2,renderLineHighlight:'line',fontFamily:'"IBM Plex Mono", "SFMono-Regular", Menlo, monospace',padding:{top:14,bottom:12}}}/>}
     </div>
     <div className="rride-runbar"><div className="rride-run-status"><span className={`rride-state-dot ${error?'red':solved?'green':running?'pulsing':''}`}/><span>{status}</span><span className="rride-shortcut"><Keyboard size={14}/> Ctrl / ⌘ + Enter</span></div><div className="rride-run-actions">
      {tab==='compiler'&&<><button className="rride-run-secondary" disabled={running||!compilerReady} onClick={()=>void doRun('custom')}><Play size={15}/> Run code</button>{!customActive&&<button className="rride-run-primary" disabled={running||!compilerReady} onClick={()=>void doRun('tests')}>{running?<LoaderCircle size={15} className="spin"/>:<Send size={15}/>} Submit tests</button>}{customActive&&<span className="rride-react-hint">Generated ticket · Run code and request AI review</span>}</>}
      {tab==='sql'&&<button className="rride-run-primary" disabled={running} onClick={runSql}>{running?<LoaderCircle size={15} className="spin"/>:<Play size={15}/>} Run SQL</button>}
      {tab==='react'&&<span className="rride-react-hint"><CheckCircle2 size={15}/> Preview updates as you type</span>}
     </div></div>
     <div className="rride-console">
      <div className="rride-console-tabs" role="tablist" aria-label="Output panel"><button role="tab" aria-selected={consoleTab==='results'} className={consoleTab==='results'?'active':''} onClick={()=>setConsoleTab('results')}><PanelBottom size={15}/> Test results{execution?.mode==='tests'?` (${execution.passed}/${execution.total})`:''}</button>{tab==='compiler'&&<button role="tab" aria-selected={consoleTab==='input'} className={consoleTab==='input'?'active':''} onClick={()=>setConsoleTab('input')}><Terminal size={15}/> Input</button>}<button role="tab" aria-selected={consoleTab==='review'} className={consoleTab==='review'?'active':''} onClick={()=>setConsoleTab('review')}><BrainCircuit size={15}/> AI review</button></div>
      {consoleTab==='input'&&tab==='compiler'&&<div className="rride-output-body"><label className="rride-input-label" htmlFor="rride-stdin">Custom stdin</label><textarea id="rride-stdin" value={stdin} onChange={e=>setStdin(e.target.value)} spellCheck={false} rows={4}/><p className="rride-note">Use Run code to test your input. Built-in tickets have predefined hidden tests. Custom topic tickets use illustrative examples and do not have verified test cases.</p></div>}
      {consoleTab==='results'&&<div className="rride-output-body" role="status" aria-live="polite">
       {error&&<div className="rride-output-error"><XCircle size={16}/>{error}</div>}
       {running&&<div className="rride-empty"><LoaderCircle size={18} className="spin"/><span>Executing in a sandbox…</span></div>}
       {!running&&!error&&execution?.mode==='custom'&&execution.result&&<div className="rride-custom-output"><div className="rride-result-summary"><strong>{execution.result.status}</strong><span>{execution.result.time||'—'} seconds · {execution.result.memory??'—'} KB memory</span></div><pre>{execution.result.stdout||'(No standard output)'}</pre>{(execution.result.stderr||execution.result.compileOutput||execution.result.message)&&<pre className="rride-error-output">{execution.result.compileOutput||execution.result.stderr||execution.result.message}</pre>}</div>}
       {!running&&!error&&execution?.mode==='tests'&&<><div className="rride-result-summary"><strong>{execution.passed===execution.total?'All test cases passed':`${execution.passed}/${execution.total} tests passed`}</strong><span>Sample and hidden test inputs executed by the remote compiler</span></div><div className="rride-test-items">{allResults.map((t,i)=><div key={i} className="rride-test-case"><button onClick={()=>setFeedbackOpen(feedbackOpen===i?null:i)} aria-expanded={feedbackOpen===i}><span className={t.passed?'rride-test-passed':'rride-test-failed'}>{t.passed?<CheckCircle2 size={17}/>:<XCircle size={17}/>}</span><strong>{t.label}</strong><span>{t.status} {t.time?`· ${t.time}s`:''}</span><ChevronDown size={14}/></button>{feedbackOpen===i&&<div className="rride-test-details">{t.hidden?<p>Hidden test inputs and expected outputs are intentionally withheld.</p>:<><small>Input</small><pre>{t.input||'(empty)'}</pre><small>Expected</small><pre>{t.expected||'(empty)'}</pre><small>Actual</small><pre>{t.actual??'(none)'}</pre></>}{t.compileOutput&&<pre className="rride-error-output">{t.compileOutput}</pre>}{t.stderr&&<pre className="rride-error-output">{t.stderr}</pre>}</div>}</div>)}</div></>}
       {!running&&!error&&sqlOutput&&<><div className="rride-result-summary"><strong>{sqlPass?'Expected results match':'SQL executed — results differ from expected'}</strong><span>{sqlOutput.values.length} rows · expected columns: {sql.expected.columns.join(', ')}</span></div>{sqlOutput.columns.length?<div className="rride-sql-table"><table><thead><tr>{sqlOutput.columns.map((c,i)=><th key={i}>{c}</th>)}</tr></thead><tbody>{sqlOutput.values.slice(0,100).map((r,i)=><tr key={i}>{r.map((v,j)=><td key={j}>{v===null?'NULL':String(v)}</td>)}</tr>)}</tbody></table>{sqlOutput.values.length>100&&<p>Showing first 100 rows.</p>}</div>:<p>No rows returned.</p>}</>}
       {!running&&!error&&!execution&&!sqlOutput&&<div className="rride-empty"><Terminal size={20}/><strong>No results yet</strong><span>{tab==='compiler'?compilerReady===false?'Connect a Judge0-compatible execution service to run compiled code.':'Run your code or submit tests to see output here.':tab==='sql'?'Execute your query to inspect the returned rows.':'React renders in the live preview above.'}</span></div>}
      </div>}
      {consoleTab==='review'&&<div className="rride-output-body rride-ai-pane" role="status" aria-live="polite"><div className="rride-ai-head"><div><strong>Senior engineer review</strong><p>Static AI feedback on correctness, maintainability and complexity. This is not executable testing.</p></div><button className="rride-run-secondary" disabled={reviewing} onClick={()=>void askReview()}>{reviewing?<LoaderCircle size={15} className="spin"/>:<BrainCircuit size={15}/>} {review?'Review again':'Review my code'}</button></div>{error&&<div className="rride-output-error"><XCircle size={15}/>{error}</div>}{!review&&<div className="rride-ai-placeholder"><Lightbulb size={18}/>{reviewing?'Analyzing your solution…':'Finish a solution, then request actionable feedback.'}</div>}{review&&<div className="rride-ai-result"><div className="rride-score"><strong>{review.score}/100</strong><span>{review.summary}</span></div><h4>Strengths</h4><ul>{review.strengths.map((s,i)=><li key={i}>{s}</li>)}</ul><h4>Improvements</h4><ul>{review.issues.map((s,i)=><li key={i}>{s}</li>)}</ul><h4>Suggested approach</h4><pre>{review.improvedCode}</pre><h4>Likely follow-up</h4><p>{review.followUp}</p></div>}</div>}
     </div>
     <div className="rride-workspace-footer"><span><ShieldCheck size={13}/> {tab==='compiler'?'External sandbox; code is not run inside Vercel.':tab==='sql'?'In-browser SQLite runtime.':'Live preview sandbox.'}</span><span>Focus mode · Esc to exit</span></div>
    </section>
   </div>
  </>}
 </div>;
}
