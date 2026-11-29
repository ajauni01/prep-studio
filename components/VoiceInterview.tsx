'use client';

import {useCallback,useEffect,useMemo,useRef,useState,type ReactNode} from 'react';
import {ArrowRight,AudioLines,BrainCircuit,CheckCircle2,Clock3,Download,Info,Lightbulb,LoaderCircle,MessageCircleQuestion,Mic,MicOff,Square,Star,Volume2,VolumeX,XCircle} from 'lucide-react';
import type {AskQuestion,Feedback,PrepWorkspace,Question,VoiceAttempt} from '@/lib/types';
import {AUDIO_UPLOAD_TOO_LARGE,MAX_AUDIO_UPLOAD_BYTES} from '@/lib/audio-limits';
import LiveCodingCoach from '@/components/LiveCodingCoach';

type Mode='technical'|'behavioral'|'ask';
type Format='answer'|'live';
type Pending='transcribe'|'feedback'|null;
type AskReview={score:number;verdict:string;strengths:string[];improvements:string[];betterQuestion:string;simulatedResponse:string;followUp:string};
type SessionItem={id:string;topic:string;prompt:string;scenario?:string;question?:Question;ask?:AskQuestion};
const MAX_SECONDS=120;
const modeLabels:Record<Mode,string>={technical:'Technical round',behavioral:'Behavioral round',ask:'Questions for the panel'};
const rounds=[
 {id:'technical',label:'Technical',description:'Explain how you solve problems.',icon:BrainCircuit},
 {id:'behavioral',label:'Behavioral',description:'Tell stories from your experience.',icon:Star},
 {id:'ask',label:'Ask the panel',description:'Practice the questions you want to ask.',icon:MessageCircleQuestion},
] as const;

/** Builds a bounded question queue for the selected round, including prompts for questions the candidate asks the panel. */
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

/** Runs spoken mock rounds, from choosing a prompt to recording, reviewing feedback, or starting a live conversation. */
export default function VoiceInterview({active,onChange,authHeaders,resumeContext,resumeUpload}:Props){
 const [mode,setMode]=useState<Mode>(()=>rounds.find(round=>assembleQueue(active,round.id).length)?.id??'technical');
 const [format,setFormat]=useState<Format>('answer');
 const [index,setIndex]=useState(0);
 const [drafts,setDrafts]=useState<Record<string,string>>({});
 const [feedback,setFeedback]=useState<Feedback|AskReview|null>(null);
 const [busy,setBusy]=useState<Pending>(null);
 const [recording,setRecording]=useState(false);
 const [microphonePending,setMicrophonePending]=useState(false);
 const [seconds,setSeconds]=useState(0);
 const [error,setError]=useState('');
 const [status,setStatus]=useState('');
 const [showReference,setShowReference]=useState(false);
 const [reading,setReading]=useState(false);
 const [clip,setClip]=useState<string|null>(null);
 const [pace,setPace]=useState(1);
 const recorder=useRef<MediaRecorder|null>(null);
 const mediaStream=useRef<MediaStream|null>(null);
 const voiceScope=useRef<AbortController|null>(null);
 const requestingMicrophone=useRef(false);
 const chunks=useRef<Blob[]>([]);
 const startTime=useRef(0);
 const clipUrlRef=useRef<string|null>(null);
 // Rebuild the interview queue when the round or its source questions and role context change.
 const queue=useMemo(()=>assembleQueue(active,mode),[active.data.questions,active.data.askInterviewer,active.profile.company,active.profile.role,mode]);
 const item=queue[index]||queue[0];
 const draftKey=`${mode}:${item?.id??''}`;
 const transcript=drafts[draftKey]??'';
 // Store a draft under the current round and question so users can return to it.
 const setTranscript=(text:string)=>setDrafts(previous=>({...previous,[draftKey]:text}));
 const answerInProgress=recording||microphonePending||!!busy;
 // Only the behavioral live coach receives the optional résumé context.
 const behavioralResume=mode==='behavioral'?resumeContext:undefined;
 const history=(active.voiceAttempts||[]).filter(a=>a.mode===mode).slice(-6).reverse();
 const supportsRecorder=typeof window!=='undefined'&&!!navigator.mediaDevices?.getUserMedia&&typeof MediaRecorder!=='undefined';
 const speechSupported=typeof window!=='undefined'&&'speechSynthesis' in window;

 // Revoke the browser-only playback URL before forgetting the recorded clip.
 const clearClip=useCallback(()=>{
  if(clipUrlRef.current){URL.revokeObjectURL(clipUrlRef.current);clipUrlRef.current=null;}
  setClip(null);
 },[]);
 // Cancel browser speech and clear the speaking indicator.
 const stopSpeech=useCallback(()=>{if(typeof window!=='undefined'&&'speechSynthesis' in window)window.speechSynthesis.cancel();setReading(false);},[]);
 // Stop an active recorder so its normal completion handler can assemble the recording.
 const stopRecorder=useCallback(()=>{if(recorder.current?.state==='recording')recorder.current.stop();},[]);
 useEffect(()=>{
  // Scope requests and media resources to the mounted interview view.
  const controller=new AbortController();
  voiceScope.current=controller;
  // Cancel pending requests and detach recorder callbacks before releasing microphone and playback resources.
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
  // Update the display from elapsed wall time and stop at the recording limit.
  if(!recording)return;
  const timer=setInterval(()=>{
   const n=Math.floor((Date.now()-startTime.current)/1000);
   setSeconds(n);
   if(n>=MAX_SECONDS)stopRecorder();
  },350);
  return()=>clearInterval(timer);
 },[recording,stopRecorder]);

 // Choose a different round, reset transient presentation state, and leave the saved drafts intact.
 const switchMode=(next:Mode)=>{
  if(next===mode||answerInProgress||requestingMicrophone.current)return;
  stopSpeech();clearClip();setMode(next);setIndex(0);setFeedback(null);setError('');setStatus('');setShowReference(false);
 };
 // Move within the current queue when idle, clearing output tied to the previous question.
 const move=(next:number)=>{
  const target=Math.max(0,Math.min(queue.length-1,next));
  if(answerInProgress||requestingMicrophone.current||!queue.length||index===target)return;
  stopSpeech();clearClip();setIndex(target);setFeedback(null);setError('');setStatus('');setShowReference(false);
 };
 // Switch between answering one prompt and a live mock session after any current work finishes.
 const switchFormat=(next:Format)=>{
  if(answerInProgress||requestingMicrophone.current||next===format)return;
  stopSpeech();
  setFormat(next);
 };
 // Read a bounded prompt aloud with the selected pace and keep the playback indicator in sync.
 const speak=(text:string)=>{
  if(!speechSupported){setError('Text-to-speech is not available in this browser. You can read the prompt on screen.');return;}
  stopSpeech();
  const spoken=new SpeechSynthesisUtterance(text.slice(0,2800));
  spoken.lang='en-US';spoken.rate=pace;spoken.pitch=1;
  // Track actual speech start and clear the indicator whether playback finishes or fails.
  spoken.onstart=()=>setReading(true);
  spoken.onend=()=>setReading(false);
  spoken.onerror=()=>setReading(false);
  setError('');window.speechSynthesis.speak(spoken);
 };
 // Keep a browser replay clip, submit a valid audio recording, and populate the editable transcript.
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
   setTranscript(json.text||'');setStatus('Transcript ready. Review it before asking for feedback.');
  }catch(e){if(!signal.aborted){setError(e instanceof Error?e.message:'Could not transcribe your recording. You can type the answer instead.');setStatus('');}}
  finally{if(!signal.aborted)setBusy(null);}
 };
 // Request microphone access, choose a supported media type, and initialize capture.
 const startRecording=async()=>{
  const signal=voiceScope.current?.signal;
  if(!signal||signal.aborted)return;
  if(!supportsRecorder){setError('This browser cannot record microphone audio. Please use a current HTTPS browser or type your answer.');return;}
  if(!item||busy||recording||requestingMicrophone.current)return;
  requestingMicrophone.current=true;
  stopSpeech();setMicrophonePending(true);setError('');setStatus('');
  try{
   const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
   if(signal.aborted){stream.getTracks().forEach(track=>track.stop());return;}
   mediaStream.current=stream;
   const mime=['audio/webm;codecs=opus','audio/webm','audio/mp4','audio/ogg'].find(t=>MediaRecorder.isTypeSupported(t));
   const next=new MediaRecorder(stream,mime?{mimeType:mime}:undefined);
   recorder.current=next;chunks.current=[];
   // Collect recorder chunks and release microphone access immediately on recording failure.
   next.ondataavailable=e=>{if(e.data.size)chunks.current.push(e.data);};
   next.onerror=()=>{setError('Recording failed. Check your microphone permissions.');setRecording(false);stream.getTracks().forEach(t=>t.stop());};
   // Release microphone tracks and pass the combined recording to transcription.
   next.onstop=()=>{
    setRecording(false);stream.getTracks().forEach(t=>t.stop());mediaStream.current=null;
    const blob=new Blob(chunks.current,{type:next.mimeType||'audio/webm'});
    chunks.current=[];void transcribeBlob(blob,signal);
   };
   next.start(500);
   clearClip();setFeedback(null);setSeconds(0);startTime.current=Date.now();setRecording(true);
  }catch(e){if(!signal.aborted){mediaStream.current?.getTracks().forEach(track=>track.stop());mediaStream.current=null;setError(e instanceof Error?`Microphone unavailable: ${e.message}`:'Microphone permission denied. You can type your answer instead.');}}
  finally{requestingMicrophone.current=false;if(!signal.aborted)setMicrophonePending(false);}
 };
 // Request feedback appropriate to the round and persist a bounded attempt history when review succeeds.
 const evaluate=async()=>{
  const signal=voiceScope.current?.signal;
  if(!signal||signal.aborted)return;
  if(!item||transcript.trim().length<10){setError('Record or type a meaningful response before requesting feedback.');return;}
  setBusy('feedback');setError('');setStatus('Reviewing your response…');
  try{
   const url=mode==='ask'?'/api/voice/ask':'/api/feedback';
   const input=mode==='ask'?
    {answer:transcript,company:active.profile.company,role:active.profile.role,theme:item.ask?.theme,reference:item.ask?.question,research:active.research.narrative}:
    {answer:transcript,company:active.profile.company,role:active.profile.role,question:item.question};
   const res=await fetch(url,{method:'POST',headers:await authHeaders(),body:JSON.stringify(input),signal});
   const json=await res.json();signal.throwIfAborted();if(!res.ok)throw new Error(json.error||'AI evaluation failed.');
   const result=json.feedback as Feedback|AskReview;
   setFeedback(result);setStatus('Feedback ready.');
   const attempt:VoiceAttempt={id:crypto.randomUUID(),mode,questionId:item.id,prompt:item.prompt,answer:transcript.trim().slice(0,10000),createdAt:new Date().toISOString(),score:result.score,feedbackSummary:result.verdict};
   onChange(w=>({...w,voiceAttempts:[...(w.voiceAttempts||[]),attempt].slice(-200),completed:{...w.completed,[`voice:${mode}:${item.id}`]:true}}));
  }catch(e){if(!signal.aborted){setStatus('');setError(e instanceof Error?e.message:'AI coaching failed.');}}
  finally{if(!signal.aborted)setBusy(null);}
 };
 // Download the current prompt, answer, and feedback as a plain-text transcript.
 const saveTranscript=()=>{
  const text=[`# ${active.profile.company} — ${active.profile.role}`,`Mode: ${modeLabels[mode]}`,`Question: ${item?.prompt||''}`,`Context: ${item?.scenario||''}`,`Answer: ${transcript}`,`Feedback: ${feedback?.verdict||'Not graded'}`,`Score: ${feedback?.score??'Not graded'}`].join('\n\n');
  const blob=new Blob([text],{type:'text/plain;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='prepstudio-voice-interview.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);
 };
 const questionSpeech=item?[item.scenario,item.prompt].filter(Boolean).join(' '):'';
 return <div className="voice-studio">
  <section className="panel voice-chooser" aria-labelledby="voice-round-heading">
   <h2 id="voice-round-heading">Choose a round</h2>
   <div className="voice-options" role="group" aria-label="Interview round">
    {rounds.map(({id,label,description,icon:Icon})=><button
     key={id} type="button" className="voice-option" aria-label={label} aria-describedby={`voice-round-${id}-description`}
     aria-pressed={mode===id} disabled={answerInProgress} onClick={()=>switchMode(id)}
    >
     <Icon size={19} aria-hidden="true"/>
     <span><strong>{label}</strong><small id={`voice-round-${id}-description`}>{description}</small></span>
    </button>)}
   </div>
  </section>
  {item&&<section className="panel voice-chooser" aria-labelledby="voice-format-heading">
   <h2 id="voice-format-heading">Choose how to practice</h2>
   <div className="voice-options voice-formats" role="group" aria-label="Practice format">
    <button type="button" className="voice-option" aria-label="Practice one answer" aria-describedby="voice-format-answer-description"
     aria-pressed={format==='answer'} disabled={answerInProgress} onClick={()=>switchFormat('answer')}>
     <Mic size={19} aria-hidden="true"/><span><strong>Practice one answer</strong><small id="voice-format-answer-description">Record or type a response and get feedback.</small></span>
    </button>
    <button type="button" className="voice-option" aria-label="Live mock" aria-describedby="voice-format-live-description"
     aria-pressed={format==='live'} disabled={answerInProgress} onClick={()=>switchFormat('live')}>
     <AudioLines size={19} aria-hidden="true"/><span><strong>Live mock</strong><small id="voice-format-live-description">Talk with an interviewer who asks follow-ups.</small></span>
    </button>
   </div>
  </section>}
  {resumeUpload}
  {!item?<section className="panel voice-empty">
   <h3>No questions in this round</h3>
   <p>Choose another round or open the question bank.</p>
  </section>:format==='live'?<div role="group" aria-label="Live interviewer conversation">
   <LiveCodingCoach
    key={`${active.id}:${mode}`}
    company={active.profile.company} role={active.profile.role} topic={modeLabels[mode]} language=""
    scenario={item.scenario||item.prompt}
    goal={mode==='ask'?`You are the candidate: ask the interview panel questions about ${item.topic}, with thoughtful follow-ups.`:item.prompt}
    code="" authHeaders={authHeaders} resumeContext={behavioralResume}
   />
  </div>:<div className="voice-layout">
   <div className="voice-primary">
    <section className="panel voice-question">
     <div className="voice-question-head">
      <span>{item.topic}</span>
      <span>Question {index+1} of {queue.length}</span>
     </div>
     <h3>{item.prompt}</h3>
     {mode!=='ask'&&item.scenario&&<p className="voice-context">{item.scenario}</p>}
     <div className="voice-controls">
      <button type="button" className="secondary-btn" onClick={()=>reading?stopSpeech():speak(questionSpeech)} disabled={!speechSupported||answerInProgress}>
       {reading?<><VolumeX size={16} aria-hidden="true"/> Stop reading</>:<><Volume2 size={16} aria-hidden="true"/> Read aloud</>}
      </button>
      {speechSupported&&<label>Reading speed <select value={pace} onChange={e=>setPace(Number(e.target.value))}>
       <option value={0.85}>Slow</option><option value={1}>Normal</option><option value={1.15}>Fast</option>
      </select></label>}
     </div>
     {mode==='ask'&&item.ask&&<div className="voice-reference">
      <button type="button" onClick={()=>setShowReference(v=>!v)} className="text-action" aria-expanded={showReference}>
       <Lightbulb size={15} aria-hidden="true"/> {showReference?'Hide example':'See an example'}
      </button>
      {showReference&&<p><strong>{item.ask.question}</strong><br/>{item.ask.why}</p>}
     </div>}
    </section>
    <section className="panel voice-recorder">
     <h3>{mode==='ask'?'Practice your question':'Practice your answer'}</h3>
     <p>Record up to two minutes or type below.</p>
     <div className="voice-controls">
      <button type="button" className={recording?'secondary-btn':'primary-btn'} disabled={!!busy||microphonePending||!supportsRecorder} onClick={recording?stopRecorder:startRecording}>
       {recording?<><Square size={16} aria-hidden="true"/> Stop recording</>:<><Mic size={16} aria-hidden="true"/> Record</>}
      </button>
      {recording&&<span className="voice-record-clock"><Clock3 size={15} aria-hidden="true"/>{String(Math.floor(seconds/60)).padStart(2,'0')}:{String(seconds%60).padStart(2,'0')} / 02:00</span>}
     </div>
     {microphonePending&&<p className="voice-message" role="status">Allow microphone access to record.</p>}
     {recording&&<p className="voice-message" role="status">Recording now.</p>}
     {!supportsRecorder&&<p className="voice-message"><MicOff size={15} aria-hidden="true"/> Microphone recording is unavailable in this browser. You can type below.</p>}
     {clip&&<div className="voice-audio-replay"><audio controls src={clip} preload="metadata" aria-label="Play your recording"/></div>}
     <label className="voice-transcript-label" htmlFor="voice-transcript">{mode==='ask'?'Your question':'Your answer'}</label>
     <textarea id="voice-transcript" value={transcript} onChange={e=>{setTranscript(e.target.value);setFeedback(null);}} rows={6} maxLength={10000}
      disabled={answerInProgress}
      placeholder={mode==='ask'?'Type your question or edit your transcript…':'Type your answer or edit your transcript…'}/>
     <div className="voice-editor-footer">
      <small>Audio is sent for transcription when you stop recording.</small>
      <div className="voice-controls">
       <button type="button" className="secondary-btn" disabled={!transcript.trim()||answerInProgress} onClick={saveTranscript}>
        <Download size={16} aria-hidden="true"/> Save transcript
       </button>
       <button type="button" className="primary-btn" disabled={answerInProgress||transcript.trim().length<10} onClick={evaluate}>
        {busy==='feedback'?<><LoaderCircle size={16} className="spin" aria-hidden="true"/> Reviewing…</>:<><BrainCircuit size={16} aria-hidden="true"/> Get feedback</>}
       </button>
      </div>
     </div>
     {error&&<p className="voice-message voice-error" role="alert"><XCircle size={16} aria-hidden="true"/>{error}</p>}
     <p className="voice-message voice-status" role="status">{!error&&status}</p>
    </section>
    {feedback&&<section className="panel voice-feedback">
     <div className="voice-feedback-head"><h3>Feedback</h3><strong>{feedback.score}<small>/100</small></strong></div>
     <p>{feedback.verdict}</p>
     <div className="voice-feedback-columns">
      <div><h4>What worked</h4><ul>{feedback.strengths.map((s,i)=><li key={i}>{s}</li>)}</ul></div>
      <div><h4>What to improve</h4><ul>{feedback.improvements.map((s,i)=><li key={i}>{s}</li>)}</ul></div>
     </div>
     {mode==='ask'?'betterQuestion'in feedback&&<>
      <div className="voice-model"><strong>Stronger question</strong><p>{feedback.betterQuestion}</p></div>
      <div className="voice-model">
       <strong>Simulated reply</strong><p>{feedback.simulatedResponse}</p>
       <button type="button" className="text-action" onClick={()=>speak(feedback.simulatedResponse)} disabled={!speechSupported||answerInProgress}>
        <Volume2 size={15} aria-hidden="true"/> Hear the reply
       </button>
      </div>
      <p><strong>Try this follow-up</strong> {feedback.followUp}</p>
     </>:'betterAnswer'in feedback&&<>
      <div className="voice-model">
       <strong>Stronger answer</strong><p>{feedback.betterAnswer}</p>
       <button type="button" className="text-action" onClick={()=>speak(feedback.betterAnswer)} disabled={!speechSupported||answerInProgress}>
        <Volume2 size={15} aria-hidden="true"/> Hear the answer
       </button>
      </div>
      <p><strong>Practice next</strong> {feedback.nextChallenge}</p>
     </>}
     <p className="voice-message"><Info size={14} aria-hidden="true"/> AI feedback is for practice.</p>
    </section>}
    <div className="voice-controls voice-bottom-nav">
     <button type="button" className="secondary-btn" disabled={index===0||answerInProgress} onClick={()=>move(index-1)}>Previous</button>
     {index<queue.length-1&&<button type="button" className="primary-btn" disabled={answerInProgress} onClick={()=>move(index+1)}>
      Next question <ArrowRight size={16} aria-hidden="true"/>
     </button>}
    </div>
   </div>
   <aside className="voice-aside">
    <section className="panel voice-side-panel">
     <h3>Questions in this round</h3>
     <div className="voice-queue">{queue.map((q,i)=>{
      const done=(active.voiceAttempts||[]).some(x=>x.mode===mode&&x.questionId===q.id);
      return <button type="button" key={q.id} aria-current={i===index?'step':undefined} disabled={answerInProgress} onClick={()=>move(i)}>
       <span>{done?<CheckCircle2 size={16} aria-label="Practiced"/>:i+1}</span><strong>{q.prompt}</strong>
      </button>;
     })}</div>
    </section>
    {history.length>0&&<section className="panel voice-side-panel">
     <h3>Recent practice</h3>
     <ul className="voice-history">{history.map(a=><li key={a.id}>
      <span>{new Date(a.createdAt).toLocaleDateString()}</span><strong>{a.score??'—'}/100</strong><small>{a.prompt}</small>
     </li>)}</ul>
    </section>}
   </aside>
  </div>}
 </div>;
}
