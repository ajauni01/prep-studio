"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, Code2, Eye, LoaderCircle, Play, RotateCcw, Terminal, XCircle } from "lucide-react";
import { CODE_LABS, type CodeCase } from "@/lib/labs";
import type { PrepWorkspace } from "@/lib/types";

type Result={pass:boolean;expected:unknown;actual?:unknown;error?:string;note?:string};
// The worker resolves the exercise function once, then clones each case's arguments before calling it.
// It compares JSON-normalized results so each case ends with a pass, a mismatch, or a reported error.
const workerCode = `
  self.fetch = () => { throw new Error('Network unavailable in code lab'); };
  self.XMLHttpRequest = undefined;
  self.WebSocket = undefined;
  self.onmessage = async ({data}) => {
    try {
      const {source,functionName,tests} = data;
      // Execute candidate-owned code only in an ephemeral Web Worker; never on the server.
      const fn = new Function('"use strict";\\n' + source + '\\nreturn ' + functionName + ';')();
      if (typeof fn !== 'function') throw new Error('Expected a function named ' + functionName);
      const results = [];
      for(const t of tests){
        const args = JSON.parse(JSON.stringify(t.args));
        try{
          const actual = await fn(...args);
          const norm = v => JSON.stringify(v,(_,x)=>x===undefined?null:x);
          results.push({pass:norm(actual)===norm(t.expected),actual:actual===undefined?'undefined':actual,expected:t.expected,note:t.note});
        } catch(err){ results.push({pass:false,error:String(err),expected:t.expected,note:t.note}); }
      }
      self.postMessage({ok:true,results});
    } catch(err){self.postMessage({ok:false,error:String(err)});}
  };
`;
/** Runs short JavaScript exercises and records successful test runs on the workspace. */
export default function JsLab({active,onChange}:{active:PrepWorkspace;onChange:(fn:(w:PrepWorkspace)=>PrepWorkspace)=>void}){
 const [taskId,setTaskId]=useState(CODE_LABS[0].id);
 const [running,setRunning]=useState(false);
 const [results,setResults]=useState<Result[]|null>(null);
 const [error,setError]=useState("");
 const [showSolution,setShowSolution]=useState(false);
 const workerRef=useRef<Worker|null>(null);
 // Resolve the selected exercise and fall back to the first one if the selection is unavailable.
 const task=useMemo(()=>CODE_LABS.find(t=>t.id===taskId)||CODE_LABS[0],[taskId]);
 const key=`lab:${task.id}`;
 const code=active.answers[key]??task.starter;
 const codeKey=`lab-complete:${task.id}`;
 // Save the draft under the current exercise key without affecting other exercises.
 const saveCode=(value:string)=>onChange(w=>({...w,answers:{...w.answers,[key]:value}}));
 // Terminate an active worker when the exercise view unmounts.
 useEffect(()=>()=>{workerRef.current?.terminate();},[]);
 // Stop the previous test run and reset the visible output before showing another exercise.
 const switchTask=(id:string)=>{workerRef.current?.terminate();setTaskId(id);setResults(null);setError("");setShowSolution(false);setRunning(false);};
 // Start a fresh worker for one test run and impose a two-second execution limit.
 const run=()=>{
  workerRef.current?.terminate();setRunning(true);setResults(null);setError("");
  const blob=new Blob([workerCode],{type:"text/javascript"});
  const url=URL.createObjectURL(blob);
  let w:Worker;
  try{w=new Worker(url);}catch{URL.revokeObjectURL(url);setError("This browser blocks Web Workers.");setRunning(false);return;}
  workerRef.current=w;
  // Stop and release an unresponsive worker so a stalled test does not leave the editor busy.
  const timeout=setTimeout(()=>{w.terminate();URL.revokeObjectURL(url);setError("Execution stopped after 2 seconds. Check for infinite loops.");setRunning(false);},2000);
  // Release the worker and record completion only when every returned test passed.
  w.onmessage=(event:MessageEvent<{ok:boolean;results?:Result[];error?:string}>)=>{
   clearTimeout(timeout);w.terminate();URL.revokeObjectURL(url);workerRef.current=null;setRunning(false);
   if(!event.data.ok){setError(event.data.error||"Execution failed");return;}
   const outcome=event.data.results||[];setResults(outcome);
   if(outcome.length&&outcome.every(t=>t.pass))onChange(p=>({...p,completed:{...p.completed,[codeKey]:true}}));
  };
  // Release worker resources and report failures that prevented the test harness from responding.
  w.onerror=(event)=>{clearTimeout(timeout);w.terminate();URL.revokeObjectURL(url);workerRef.current=null;setRunning(false);setError(event.message||"Worker failed");};
  const name=task.signature.split("(")[0];
  w.postMessage({source:code,functionName:name,tests:task.tests satisfies CodeCase[]});
 };
 return <div className="lab-grid"><aside className="panel lab-nav"><div className="section-kicker">BROWSER CODE LAB</div><h3>Real JavaScript tests</h3><p className="small-muted">Short production-style challenges with deterministic pass/fail checks.</p>{CODE_LABS.map((t,i)=><button className={`practice-option ${t.id===task.id?"selected":""}`} key={t.id} onClick={()=>switchTask(t.id)}><span className="p-index">{String(i+1).padStart(2,"0")}</span><span><small>{t.concept} · {t.difficulty}</small><strong>{t.name}</strong></span>{active.completed[`lab-complete:${t.id}`]&&<CheckCircle2 className="practice-done" size={16}/>}</button>)}</aside><div className="lab-main"><section className="panel workspace-ticket"><div className="ticket-head"><span className="scenario-kicker"><Terminal size={15}/> PRACTICAL CODE CHALLENGE</span><span className="pill">{task.difficulty}</span></div><h2>{task.name}</h2><p className="ticket-context">{task.context}</p><h4>Acceptance criteria</h4><p className="scenario-text">{task.objective}</p><div className="ticket-bottom"><span><Code2 size={15}/> JavaScript / ES2022</span><span>{task.tests.length} tests</span></div></section><section className="panel answer-workspace"><div className="panel-title-row"><div><div className="section-kicker">EDIT & RUN</div><h3>Implement {task.signature}</h3></div><span className="auto-saved">Browser worker</span></div><textarea spellCheck={false} className="code-editor lab-code-editor" value={code} onChange={e=>saveCode(e.target.value)} aria-label="JavaScript code editor"/><div className="editor-footer"><span>Runs locally in a short-lived browser Worker. Never executes on our server.</span><div><button className="secondary-btn" onClick={()=>{saveCode(task.starter);setResults(null);setError("");}}><RotateCcw size={16}/> Reset</button><button className="primary-btn" disabled={running} onClick={run}>{running?<><LoaderCircle size={16} className="spin"/> Running</>:<><Play size={16}/> Run {task.tests.length} tests</>}</button></div></div>{error&&<div role="alert" className="lab-error"><XCircle size={16}/>{error}</div>}{results&&<div className="lab-results"><div className="lab-result-head"><h3>{results.filter(r=>r.pass).length}/{results.length} tests passed</h3><span className="pill">{results.every(r=>r.pass)?"All tests passed":"Keep iterating"}</span></div>{results.map((r,i)=><div key={i} className="lab-test-row"><span className={r.pass?"test-good":"test-bad"}>{r.pass?<CheckCircle2 size={17}/>:<XCircle size={17}/>}</span><div><strong>Test {i+1}: {r.pass?"Passed":"Failed"}</strong><code>Expected: {JSON.stringify(r.expected)}</code>{!r.pass&&<code>{r.error||`Received: ${JSON.stringify(r.actual)}`}</code>}</div></div>)}</div>}{!results&&<div className="lab-help"><strong>Hint:</strong> {task.hint}</div>}<button className="text-action" onClick={()=>setShowSolution(v=>!v)}><Eye size={15}/> {showSolution?"Hide reference solution":"Reveal reference solution"}</button>{showSolution&&<pre className="lab-solution"><code>{task.reference}</code></pre>}</section></div></div>;
}
