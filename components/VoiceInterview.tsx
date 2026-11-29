'use client';

import {useCallback,useEffect,useMemo,useRef,useState,type ReactNode} from 'react';
import {ArrowRight,BrainCircuit,CheckCircle2,Clock3,Download,Headphones,Info,Lightbulb,LoaderCircle,MessageCircleQuestion,Mic,MicOff,Play,RotateCcw,ShieldCheck,Square,Star,Volume2,VolumeX,AudioWaveform, XCircle} from 'lucide-react';
import type {AskQuestion,Feedback,PrepWorkspace,Question,VoiceAttempt} from '@/lib/types';
import {AUDIO_UPLOAD_TOO_LARGE,MAX_AUDIO_UPLOAD_BYTES} from '@/lib/audio-limits';
import LiveCodingCoach from '@/components/LiveCodingCoach';

type Mode='technical'|'behavioral'|'ask';
type Pending='transcribe'|'feedback'|null;
type AskReview={score:number;verdict:string;strengths:string[];improvements:string[];betterQuestion:string;simulatedResponse:string;followUp:string};
type SessionItem={id:string;topic:string;prompt:string;scenario?:string;question?:Question;ask?:AskQuestion};
const MAX_SECONDS=120;
const modeLabels:Record<Mode,string>={technical:'Technical round',behavioral:'Behavioral round',ask:'Questions for the panel'};

function assembleQueue(workspace:PrepWorkspace,mode:Mode):SessionItem[]{
 if(mode==='ask')return workspace.data.askInterviewer.slice(0,8).map(q=>({id:q.id,topic:q.theme,prompt:`We are wrapping up your ${workspace.profile.role} interview at ${workspace.profile.company}. What would you like to ask us about ${q.theme.toLowerCase()}?`,ask:q}));
 const questions=workspace.data.questions.filter(q=>mode==='behavioral'?q.category==='behavioral':q.category!=='behavioral');
 return questions.slice(0,10).map(q=>({id:q.id,topic:q.topic,prompt:q.question,scenario:q.scenario,question:q}));
}

type Props={
 active:PrepWorkspace;
 onChange:(fn:(w:PrepWorkspace)=>PrepWorkspace)=>void;
 authHeaders:()=>Promise<Record<string,string>>;
 resumeContext?:string;
 resumeUpload?:ReactNode;
};

export default function VoiceInterview({active,onChange,authHeaders,resumeContext,resumeUpload}:Props){
 const [mode,setMode]=useState<Mode>('technical');
 const [index,setIndex]=useState(0);
 const [transcript,setTranscript]=useState('');
 const [feedback,setFeedback]=useState<Feedback|AskReview|null>(null);
 const [busy,setBusy]=useState<Pending>(null);
 const [recording,setRecording]=useState(false);
 const [seconds,setSeconds]=useState(0);
 const [error,setError]=useState('');
 const [status,setStatus]=useState('');
 const [showReference,setShowReference]=useState(false);
 const [reading,setReading]=useState(false);
 const [clip,setClip]=useState<string|null>(null);
 const [pace,setPace]=useState(1);
 const [autoRead,setAutoRead]=useState(false);
 const recorder=useRef<MediaRecorder|null>(null);
 const mediaStream=useRef<MediaStream|null>(null);
 const voiceScope=useRef<AbortController|null>(null);
 const requestingMicrophone=useRef(false);
 const chunks=useRef<Blob[]>([]);
 const startTime=useRef(0);
 const clipUrlRef=useRef<string|null>(null);
 const queue=useMemo(()=>assembleQueue(active,mode),[active.data.questions,active.data.askInterviewer,active.profile.company,active.profile.role,mode]);
 const item=queue[index]||queue[0];
 const behavioralResume=mode==='behavioral'?resumeContext:undefined;
 const history=(active.voiceAttempts||[]).filter(a=>a.mode===mode).slice(-6).reverse();
 const supportsRecorder=typeof window!=='undefined'&&!!navigator.mediaDevices?.getUserMedia&&typeof MediaRecorder!=='undefined';
 const speechSupported=typeof window!=='undefined'&&'speechSynthesis' in window;

 const clearClip=useCallback(()=>{
  if(clipUrlRef.current){URL.revokeObjectURL(clipUrlRef.current);clipUrlRef.current=null;}
  setClip(null);
 },[]);
 const stopSpeech=useCallback(()=>{if(typeof window!=='undefined'&&'speechSynthesis' in window)window.speechSynthesis.cancel();setReading(false);},[]);
 const stopRecorder=useCallback(()=>{if(recorder.current?.state==='recording')recorder.current.stop();},[]);
 useEffect(()=>{
  const controller=new AbortController();
  voiceScope.current=controller;
  return()=>{
   controller.abort();
   if(recorder.current){
    recorder.current.onstop=null;
    recorder.current.ondataavailable=null;
    if(recorder.current.state==='recording')recorder.current.stop();
   }
   chunks.current=[];
   mediaStream.current?.getTracks().forEach(t=>t.stop());
   if(clipUrlRef.current)URL.revokeObjectURL(clipUrlRef.current);
   if('speechSynthesis' in window)window.speechSynthesis.cancel();
  };
 },[]);
 useEffect(()=>{
  if(!recording)return;
  const timer=setInterval(()=>{
   const n=Math.floor((Date.now()-startTime.current)/1000);
   setSeconds(n);
   if(n>=MAX_SECONDS)stopRecorder();
  },350);
  return()=>clearInterval(timer);
 },[recording,stopRecorder]);

 const switchMode=(next:Mode)=>{
  if(recording||busy)return;
  stopSpeech();clearClip();setMode(next);setIndex(0);setTranscript('');setFeedback(null);setError('');setStatus('');setShowReference(false);
 };
 const move=(next:number)=>{
  if(recording||busy||!queue.length)return;
  stopSpeech();clearClip();setIndex(Math.max(0,Math.min(queue.length-1,next)));setTranscript('');setFeedback(null);setError('');setStatus('');setShowReference(false);
 };
 const speak=(text:string)=>{
  if(!speechSupported){setError('Text-to-speech is not available in this browser. You can read the prompt on screen.');return;}
  stopSpeech();
  const spoken=new SpeechSynthesisUtterance(text.slice(0,2800));
  spoken.lang='en-US';spoken.rate=pace;spoken.pitch=1;
  spoken.onstart=()=>setReading(true);
  spoken.onend=()=>setReading(false);
  spoken.onerror=()=>setReading(false);
  setError('');window.speechSynthesis.speak(spoken);
 };
 const transcribeBlob=async(blob:Blob,signal:AbortSignal)=>{
  if(signal.aborted)return;
  if(blob.size<500){setError('The recording was too short. Please speak for a few seconds and try again.');return;}
  if(blob.size>MAX_AUDIO_UPLOAD_BYTES){setError(AUDIO_UPLOAD_TOO_LARGE);return;}
  clearClip();const url=URL.createObjectURL(blob);clipUrlRef.current=url;setClip(url);
  setBusy('transcribe');setError('');setStatus('Transcribing your response…');
  try{
   const headers=await authHeaders();delete headers['Content-Type'];
   const form=new FormData();
   const mime=blob.type||'audio/webm';
   const ext=mime.includes('mp4')?'mp4':mime.includes('ogg')?'ogg':'webm';
   form.append('audio',new File([blob],`recording.${ext}`,{type:mime}));
   const res=await fetch('/api/voice/transcribe',{method:'POST',headers,body:form,signal});
   const json=await res.json();signal.throwIfAborted();if(!res.ok)throw new Error(json.error||'Transcription failed.');
   setTranscript(json.text||'');setStatus('Transcript ready. Edit anything the microphone misheard, then request feedback.');
  }catch(e){if(!signal.aborted){setError(e instanceof Error?e.message:'Could not transcribe your recording. You can type the answer instead.');setStatus('');}}
  finally{if(!signal.aborted)setBusy(null);}
 };
 const startRecording=async()=>{
  const signal=voiceScope.current?.signal;
  if(!signal||signal.aborted)return;
  if(!supportsRecorder){setError('This browser cannot record microphone audio. Please use a current HTTPS browser or type your answer.');return;}
  if(!item||busy||recording||requestingMicrophone.current)return;
  requestingMicrophone.current=true;
  stopSpeech();clearClip();setFeedback(null);setTranscript('');setSeconds(0);setError('');setStatus('');
  try{
   const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
   if(signal.aborted){stream.getTracks().forEach(track=>track.stop());return;}
   mediaStream.current=stream;
   const mime=['audio/webm;codecs=opus','audio/webm','audio/mp4','audio/ogg'].find(t=>MediaRecorder.isTypeSupported(t));
   const next=new MediaRecorder(stream,mime?{mimeType:mime}:undefined);
   recorder.current=next;chunks.current=[];
   next.ondataavailable=e=>{if(e.data.size)chunks.current.push(e.data);};
   next.onerror=()=>{setError('Recording failed. Check your microphone permissions.');setRecording(false);stream.getTracks().forEach(t=>t.stop());};
   next.onstop=()=>{
    setRecording(false);stream.getTracks().forEach(t=>t.stop());mediaStream.current=null;
    const blob=new Blob(chunks.current,{type:next.mimeType||'audio/webm'});
    chunks.current=[];void transcribeBlob(blob,signal);
   };
   next.start(500);startTime.current=Date.now();setRecording(true);
  }catch(e){if(!signal.aborted){mediaStream.current?.getTracks().forEach(track=>track.stop());mediaStream.current=null;setError(e instanceof Error?`Microphone unavailable: ${e.message}`:'Microphone permission denied. You can type your answer instead.');}}
  finally{requestingMicrophone.current=false;}
 };
 const evaluate=async()=>{
  const signal=voiceScope.current?.signal;
  if(!signal||signal.aborted)return;
  if(!item||transcript.trim().length<10){setError('Record or type a meaningful response before requesting feedback.');return;}
  setBusy('feedback');setError('');setStatus('Evaluating your reasoning and clarity…');
  try{
   const url=mode==='ask'?'/api/voice/ask':'/api/feedback';
   const input=mode==='ask'?
    {answer:transcript,company:active.profile.company,role:active.profile.role,theme:item.ask?.theme,reference:item.ask?.question,research:active.research.narrative}:
    {answer:transcript,company:active.profile.company,role:active.profile.role,question:item.question};
   const res=await fetch(url,{method:'POST',headers:await authHeaders(),body:JSON.stringify(input),signal});
   const json=await res.json();signal.throwIfAborted();if(!res.ok)throw new Error(json.error||'AI evaluation failed.');
   const result=json.feedback as Feedback|AskReview;
   setFeedback(result);setStatus('Feedback ready. You can replay your answer or practice the next question.');
   const attempt:VoiceAttempt={id:crypto.randomUUID(),mode,questionId:item.id,prompt:item.prompt,answer:transcript.trim().slice(0,10000),createdAt:new Date().toISOString(),score:result.score,feedbackSummary:result.verdict};
   onChange(w=>({...w,voiceAttempts:[...(w.voiceAttempts||[]),attempt].slice(-200),completed:{...w.completed,[`voice:${mode}:${item.id}`]:true}}));
  }catch(e){if(!signal.aborted){setStatus('');setError(e instanceof Error?e.message:'AI coaching failed.');}}
  finally{if(!signal.aborted)setBusy(null);}
 };
 const saveTranscript=()=>{
  const text=[`# ${active.profile.company} — ${active.profile.role}`,`Mode: ${modeLabels[mode]}`,`Question: ${item?.prompt||''}`,`Context: ${item?.scenario||''}`,`Answer: ${transcript}`,`Feedback: ${feedback?.verdict||'Not graded'}`,`Score: ${feedback?.score??'Not graded'}`].join('\n\n');
  const blob=new Blob([text],{type:'text/plain;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='prepstudio-voice-interview.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);
 };
 const questionSpeech=item?[item.scenario,item.prompt].filter(Boolean).join(' '):'';
 return <div className="voice-studio">
  <section className="voice-hero"><div className="section-kicker">SPOKEN MOCK INTERVIEW</div><h2>Interview out loud.<br/><span>Improve with every answer.</span></h2><p>Hear the interviewer, speak into your microphone, review an editable transcript, and get targeted AI coaching. Choose your round to begin.</p><div className="voice-stats"><span><Headphones size={16}/> Spoken prompts</span><span><Mic size={16}/> Recorded answers</span><span><BrainCircuit size={16}/> Post-answer coaching</span></div></section>
  {resumeUpload}
  <div className="pc-live-interview">
   <div><strong>Live interviewer conversation</strong><p>Speak naturally, interrupt, ask follow-ups, or switch to text. Unlike recorded mock answers, this stays open as a two-way conversation.</p></div>
   {item&&<LiveCodingCoach
    key={behavioralResume?`behavioral:${active.id}`:'general'}
    company={active.profile.company} role={active.profile.role} topic={modeLabels[mode]} language=""
    scenario={item.scenario||item.prompt}
    goal={mode==='ask'?`You are the candidate: ask the interview panel questions about ${item.topic}, with thoughtful follow-ups.`:item.prompt}
    code="" authHeaders={authHeaders} resumeContext={behavioralResume}
   />}
  </div>
  <div className="voice-modes" role="tablist" aria-label="Interview round">
   {(['technical','behavioral','ask'] as const).map(m=><button key={m} role="tab" aria-selected={mode===m} className={mode===m?'selected':''} disabled={recording||!!busy} onClick={()=>switchMode(m)}>{m==='technical'?<BrainCircuit size={18}/>:m==='behavioral'?<Star size={18}/>:<MessageCircleQuestion size={18}/>}<span>{modeLabels[m]}</span></button>)}
  </div>
  {!item?<div className="panel voice-empty"><Info size={28}/><h3>No {modeLabels[mode].toLowerCase()} prompts yet</h3><p>Generate a company workspace containing this question category. You can still use the written question bank.</p></div>:<div className="voice-layout">
   <div className="voice-primary">
    <section className="panel voice-question"><div className="voice-question-head"><span className="section-kicker">ROUND {index+1} / {queue.length} · {item.topic}</span><span className="voice-round-count">{index+1} of {queue.length}</span></div>
     {mode!=='ask'&&item.scenario&&<p className="voice-context"><strong>Real-world scenario</strong> {item.scenario}</p>}
     <h3>{item.prompt}</h3>
     <div className="voice-read-controls"><button className="secondary-btn" onClick={()=>reading?stopSpeech():speak(questionSpeech)} disabled={!speechSupported}>{reading?<><VolumeX size={16}/> Stop reading</>:<><Volume2 size={16}/> Read question aloud</>}</button><label>Voice pace <select value={pace} onChange={e=>setPace(Number(e.target.value))}><option value={0.85}>Calm</option><option value={1}>Natural</option><option value={1.15}>Brisk</option></select></label></div>
     {mode==='ask'&&item.ask&&<div className="voice-reference"><button onClick={()=>setShowReference(v=>!v)} className="text-action"><Lightbulb size={15}/> {showReference?'Hide inspiration':'See an example question'}</button>{showReference&&<p><strong>Example:</strong> {item.ask.question}<br/><strong>Why it matters:</strong> {item.ask.why}</p>}</div>}
    </section>
    <section className="panel voice-recorder"><div className="voice-recorder-top"><div><div className="section-kicker">YOUR TURN</div><h3>Speak your answer</h3><p>Record up to two minutes, or type an answer below.</p></div><span className={`voice-indicator ${recording?'is-recording':''}`}><AudioWaveform size={24}/></span></div>
     <div className="voice-actions"><button className={`voice-record-button ${recording?'recording':''}`} disabled={!!busy||!supportsRecorder} onClick={recording?stopRecorder:startRecording}>{recording?<><Square size={19} fill="currentColor"/> Stop recording</>:<><Mic size={19}/> Start recording</>}</button><span className={`voice-record-clock ${recording?'active':''}`}><Clock3 size={16}/>{String(Math.floor(seconds/60)).padStart(2,'0')}:{String(seconds%60).padStart(2,'0')} / 02:00</span></div>
     {recording&&<p className="voice-live"><span/> Recording microphone audio. Click Stop when you finish speaking.</p>}
     {!supportsRecorder&&<p className="voice-warning"><MicOff size={15}/> Microphone recording requires browser support and HTTPS (or localhost). You can still type and get feedback.</p>}
     {clip&&<div className="voice-audio-replay"><span>Play back your recording</span><audio controls src={clip} preload="metadata" aria-label="Review your recorded answer"/></div>}
     {busy==='transcribe'&&<div className="voice-processing"><LoaderCircle className="spin" size={17}/> Transcribing your audio…</div>}
     <label className="voice-transcript-label" htmlFor="voice-transcript">Editable answer transcript</label>
     <textarea id="voice-transcript" value={transcript} onChange={e=>{setTranscript(e.target.value);setFeedback(null);}} rows={7} maxLength={10000} disabled={recording||busy==='transcribe'} placeholder={mode==='ask'?'Ask the hiring panel a meaningful question about the role, product, team, or engineering practices…':'Explain your approach, technical trade-offs, outcomes, and what you learned. A specific example is better than a memorized definition…'}/>
     <div className="voice-editor-footer"><small>{transcript.trim()?transcript.trim().split(/\s+/).length:0} words · Microphone audio is not saved to your account.</small><div><button className="secondary-btn" disabled={!transcript.trim()||!!busy} onClick={saveTranscript}><Download size={16}/> Export</button><button className="primary-btn" disabled={!!busy||recording||transcript.trim().length<10} onClick={evaluate}>{busy==='feedback'?<><LoaderCircle size={16} className="spin"/> Reviewing</>:<><BrainCircuit size={16}/> Get interview feedback</>}</button></div></div>
     {error&&<p className="voice-error" role="alert"><XCircle size={16}/>{error}</p>}
     {status&&!error&&<p className="voice-status" role="status"><CheckCircle2 size={16}/>{status}</p>}
    </section>
    {feedback&&<section className="panel voice-feedback"><div className="voice-feedback-head"><div className="section-kicker">AI COACHING REPORT</div><strong>{feedback.score}<small>/100</small></strong></div><h3>{feedback.verdict}</h3><div className="voice-feedback-columns"><div><h4>What worked</h4><ul>{feedback.strengths.map((s,i)=><li key={i}>{s}</li>)}</ul></div><div><h4>Improve next time</h4><ul>{feedback.improvements.map((s,i)=><li key={i}>{s}</li>)}</ul></div></div>
     {mode==='ask'?'betterQuestion'in feedback&&<><div className="voice-model"><strong>More effective question</strong><p>{feedback.betterQuestion}</p></div><div className="voice-model"><strong>Example interviewer response — hypothetical</strong><p>{feedback.simulatedResponse}</p><button className="text-action" onClick={()=>speak(feedback.simulatedResponse)}><Volume2 size={15}/> Hear the illustrative reply</button></div><p className="voice-followup"><strong>Useful follow-up:</strong> {feedback.followUp}</p></>: 'betterAnswer'in feedback&&<><div className="voice-model"><strong>Stronger model response</strong><p>{feedback.betterAnswer}</p><button className="text-action" onClick={()=>speak(feedback.betterAnswer)}><Volume2 size={15}/> Hear the sample response</button></div><p className="voice-followup"><strong>Next interviewer follow-up:</strong> {feedback.nextChallenge}</p></>}
     <p className="voice-caution"><Info size={14}/> AI scoring is a practice estimate, not a real employer's assessment. Interviewer replies are illustrative, not verified company statements.</p>
    </section>}
    <div className="voice-bottom-nav"><button className="secondary-btn" disabled={index===0||!!busy||recording} onClick={()=>move(index-1)}>Previous</button><button className="primary-btn" disabled={index===queue.length-1||!!busy||recording} onClick={()=>{move(index+1);}}>{index===queue.length-1?'Round complete':'Next question'} <ArrowRight size={16}/></button></div>
   </div>
   <aside className="voice-aside"><section className="panel voice-side-panel"><div className="section-kicker">SESSION PROGRESS</div><h3>{modeLabels[mode]}</h3><p>Select a question, and practice it as many times as you need.</p><div className="voice-queue">{queue.map((q,i)=>{const done=(active.voiceAttempts||[]).some(x=>x.mode===mode&&x.questionId===q.id);return <button key={q.id} className={i===index?'selected':''} disabled={!!busy||recording} onClick={()=>move(i)}><span>{done?<CheckCircle2 size={16}/>:String(i+1).padStart(2,'0')}</span><div><strong>{q.topic}</strong><small>{q.prompt}</small></div></button>;})}</div></section>
    <section className="panel voice-side-panel"><div className="section-kicker">PRACTICE SETTINGS</div><div className="voice-setting"><span>Prompt reading speed</span><select value={pace} onChange={e=>setPace(Number(e.target.value))}><option value={0.85}>0.85×</option><option value={1}>1.0×</option><option value={1.15}>1.15×</option></select></div><label className="voice-setting"><span>Read prompts automatically</span><input type="checkbox" checked={autoRead} onChange={e=>setAutoRead(e.target.checked)} /></label><p className="voice-side-note"><ShieldCheck size={16}/> Browser speech synthesis reads questions aloud. Recorded audio is uploaded for transcription only after you stop recording; it isn't stored in your workspace.</p></section>
    {history.length>0&&<section className="panel voice-side-panel"><div className="section-kicker">RECENT RESPONSES</div><div className="voice-history">{history.map(a=><div key={a.id}><span>{new Date(a.createdAt).toLocaleDateString()}</span><strong>{a.score??'—'}/100</strong><small>{a.prompt}</small></div>)}</div></section>}
   </aside>
  </div>}
 </div>;
}
