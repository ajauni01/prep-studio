'use client';

import {useCallback,useEffect,useMemo,useRef,useState,type ReactNode} from 'react';
import {ArrowRight,AudioLines,BrainCircuit,CheckCircle2,Clock3,Download,Info,Lightbulb,LoaderCircle,MessageCircleQuestion,Mic,MicOff,Square,Star,Volume2,VolumeX,XCircle} from 'lucide-react';
import type {AskQuestion,Feedback,MockInterviewMode,MockInterviewSession,PrepWorkspace,Question,VoiceAttempt} from '@/lib/types';
import {AUDIO_UPLOAD_TOO_LARGE,MAX_AUDIO_UPLOAD_BYTES} from '@/lib/audio-limits';
import LiveCodingCoach from '@/components/LiveCodingCoach';
import CodingStudio from '@/components/CodingStudio';
import { recordPrepStudioEvent } from '@/lib/analytics-client';

type Mode=MockInterviewMode;
type Format='answer'|'live';
type Pending='transcribe'|'feedback'|null;
type AskReview={score:number;verdict:string;strengths:string[];improvements:string[];betterQuestion:string;simulatedResponse:string;followUp:string};
type LiveSessionEnd={startedAt:string;endedAt:string;transcript:string;outcome:'completed'|'interrupted'|'abandoned'};
type SessionItem={id:string;topic:string;prompt:string;scenario?:string;question?:Question;ask?:AskQuestion};
/** Find the most recent unfinished staged mock so a candidate can continue after leaving this view. */
function resumableMockRun(sessions:MockInterviewSession[],stageCount:number,planType:'standard'|'cram'){
 if(!stageCount)return null;
 const groups=new Map<string,MockInterviewSession[]>();
 for(const session of sessions){
  if(!session||typeof session.runId!=='string'||!Number.isInteger(session.stageIndex)||session.stageIndex!<0||
   session.stageIndex!>=stageCount||!['completed','interrupted'].includes(session.status)||
   !Number.isFinite(Date.parse(session.startedAt))||!Number.isFinite(Date.parse(session.endedAt))||
   (session.planType==='cram')!==(planType==='cram'))continue;
  const group=groups.get(session.runId)||[];
  group.push(session);groups.set(session.runId,group);
 }
 const latestRun=[...groups.entries()].sort((a,b)=>
  Math.max(...b[1].map(session=>Date.parse(session.startedAt)))-Math.max(...a[1].map(session=>Date.parse(session.startedAt)))
 )[0];
 if(!latestRun)return null;
 const latestStage=[...latestRun[1]].sort((a,b)=>
  (a.stageIndex||0)-(b.stageIndex||0)||a.endedAt.localeCompare(b.endedAt)
 ).at(-1);
 if(!latestStage)return null;
 const nextStage=(latestStage.stageIndex||0)+(latestStage.status==='completed'?1:0);
 return nextStage<stageCount?{runId:latestRun[0],stageIndex:nextStage}:null;
}
function scoresForRun(sessions:MockInterviewSession[],runId:string|undefined,stageCount:number):(number|undefined)[]{
 const scores:(number|undefined)[]=Array.from({length:stageCount},()=>undefined);
 if(!runId)return scores;
 for(const session of sessions)if(session.runId===runId&&session.status==='completed'&&typeof session.score==='number'&&
  Number.isInteger(session.stageIndex)&&session.stageIndex!>=0&&session.stageIndex!<stageCount)scores[session.stageIndex!]=session.score;
 return scores;
}
const MAX_SECONDS=120;
const modeLabels:Record<Mode,string>={introduction:'Introduction',technical:'Technical round',behavioral:'Behavioral round',coding:'Coding round',ask:'Final candidate Q&A'};
const rounds=[
 {id:'technical',label:'Technical',description:'Explain how you solve problems.',icon:BrainCircuit},
 {id:'behavioral',label:'Behavioral',description:'Tell stories from your experience.',icon:Star},
 {id:'ask',label:'Ask the panel',description:'Practice the questions you want to ask.',icon:MessageCircleQuestion},
] as const;
const CRAM_ROUNDS:Mode[]=['introduction','behavioral','technical','coding','ask'];

/** Builds role-aware queues, with neutral prompts only as a cram-mode fallback for an empty category. */
function assembleQueue(workspace:PrepWorkspace,mode:Mode,allowFallback=false):SessionItem[]{
 if(mode==='introduction'){
  const question:Question={id:'cram-introduction',category:'behavioral',topic:'Introduction',difficulty:'Foundation',
   scenario:`A concise introduction for a ${workspace.profile.role} interview at ${workspace.profile.company}.`,
   question:`Tell me about yourself and why your experience is a strong fit for this ${workspace.profile.role} role.`,
   answer:'Connect your relevant experience, one concrete achievement, and what interests you about this role. Keep it focused and use only facts from your own background.',
   why:'Interviewers use this opening to understand your relevant experience and motivation.',signals:['Relevant experience','Specific achievement','Clear role motivation'],followUps:[],
   confidence:'role-aligned practice',estimatedMinutes:3,format:'short'};
  return [{id:question.id,topic:question.topic,prompt:question.question,scenario:question.scenario,question}];
 }
 if(mode==='coding'){
  const question=workspace.data.questions.find(item=>item.category==='coding');
  if(question)return [{id:question.id,topic:question.topic,prompt:question.question,scenario:question.scenario,question}];
  if(!allowFallback)return [];
  return [{id:'cram-coding',topic:'Role-relevant coding exercise',prompt:`Work through a coding problem relevant to the ${workspace.profile.role} role, explain your approach, and discuss edge cases.`,scenario:'Use the integrated Judge0 coding workspace for this round.'}];
 }
 if(mode==='ask'){
  const questions=workspace.data.askInterviewer.slice(0,allowFallback?1:8);
  if(questions.length)return questions.map(q=>({id:q.id,topic:q.theme,prompt:`We are wrapping up your ${workspace.profile.role} interview at ${workspace.profile.company}. What would you like to ask us about ${q.theme.toLowerCase()}?`,ask:q}));
  return allowFallback?[{id:'cram-panel-question',topic:'Role success',prompt:`What would you like to ask the panel about how success is measured for a ${workspace.profile.role}?`,ask:{id:'cram-panel-question',theme:'Role success',question:`How do you measure success for this ${workspace.profile.role}?`,why:'This invites the panel to clarify expectations without assuming internal company facts.',followUp:'What would strong performance look like in the first few months?'}}]:[];
 }
 const questions=workspace.data.questions.filter(q=>mode==='behavioral'?q.category==='behavioral':q.category==='technical'||q.category==='system_design');
 if(questions.length)return questions.slice(0,allowFallback?1:10).map(q=>({id:q.id,topic:q.topic,prompt:q.question,scenario:q.scenario,question:q}));
 if(!allowFallback)return [];
 const behavioral=mode==='behavioral';
 const question:Question={id:`cram-${mode}`,category:behavioral?'behavioral':'technical',topic:behavioral?'Behavioral example':'Role-specific fundamentals',
  difficulty:'Foundation',scenario:`A hypothetical ${workspace.profile.role} interview question. No employer-specific practice is implied.`,
  question:behavioral?'Tell me about a time you handled a challenging project or disagreement. What did you do and what changed?':`What are the most important technical considerations when performing the ${workspace.profile.role} role effectively?`,
  answer:behavioral?'Describe the situation, your responsibility, the actions you took, and the result. Replace this generic prompt with a real example from your experience.':'Explain the key concepts relevant to the supplied job description, state your assumptions, and describe practical trade-offs.',
  why:'This is a general role-aligned practice prompt, not a confirmed company interview question.',
  signals:['Clear reasoning','Specific evidence','Practical trade-offs'],followUps:[],confidence:'role-aligned practice',estimatedMinutes:3,format:'short'};
 return [{id:question.id,topic:question.topic,prompt:question.question,scenario:question.scenario,question}];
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
 const currentPlan=active.roadmaps?.[active.activeRoadmapId||''];
 const cramMode=currentPlan?.totalDays===1;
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
 const queue=useMemo(()=>assembleQueue(active,mode,cramMode),[active.data.questions,active.data.askInterviewer,active.profile.company,active.profile.role,mode,cramMode]);
 const item=queue[index]||queue[0];
 const fullMockModes=useMemo<Mode[]>(()=>cramMode?CRAM_ROUNDS:rounds.filter(round=>assembleQueue(active,round.id).length>0).map(round=>round.id),[active.data.questions,active.data.askInterviewer,active.profile.company,active.profile.role,cramMode]);
 const resumableRun=useMemo(()=>resumableMockRun(active.mockInterviewSessions||[],fullMockModes.length,cramMode?'cram':'standard'),[active.mockInterviewSessions,fullMockModes.length,cramMode]);
 const [fullMockRunId,setFullMockRunId]=useState<string|null>(()=>resumableRun?.runId||null);
 const [fullMockStage,setFullMockStage]=useState(()=>resumableRun?.stageIndex||0);
 const [fullMockComplete,setFullMockComplete]=useState(false);
 const [fullMockScores,setFullMockScores]=useState<(number|undefined)[]>(()=>scoresForRun(active.mockInterviewSessions||[],resumableRun?.runId,fullMockModes.length));
 const [stageStartedAt,setStageStartedAt]=useState(()=>new Date().toISOString());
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

 useEffect(()=>{
  if(!resumableRun)return;
  setFullMockRunId(resumableRun.runId);setFullMockStage(resumableRun.stageIndex);
  setMode(fullMockModes[resumableRun.stageIndex]);setFormat('live');
  setFullMockScores(scoresForRun(active.mockInterviewSessions||[],resumableRun.runId,fullMockModes.length));
  setStageStartedAt(new Date().toISOString());
 },[active.id,active.mockInterviewSessions,fullMockModes,resumableRun]);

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
  if(next===mode||answerInProgress||requestingMicrophone.current||fullMockRunId)return;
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
  if(answerInProgress||requestingMicrophone.current||next===format||(fullMockRunId&&next!=='live'))return;
  stopSpeech();
  setFormat(next);
 };
 /** Start a full multi-round mock using only stages with available workspace prompts. */
 const startFullMock=()=>{
  if(!fullMockModes.length||answerInProgress)return;
  recordPrepStudioEvent('mock_started');
  const runId=crypto.randomUUID();
  setFullMockRunId(runId);setFullMockStage(0);setFullMockComplete(false);setFullMockScores([]);
  setMode(fullMockModes[0]);setFormat('live');setIndex(0);setStageStartedAt(new Date().toISOString());setFeedback(null);setError('');setStatus('');
 };
 const advanceFullMock=()=>{
  const nextStage=fullMockStage+1;
  if(nextStage<fullMockModes.length){
   setFullMockStage(nextStage);setMode(fullMockModes[nextStage]);setIndex(0);setFormat('live');setStageStartedAt(new Date().toISOString());setFeedback(null);
   setStatus(`Round ${nextStage+1} of ${fullMockModes.length} is ready. Start the next round when you are ready.`);
  }else{
   setFullMockComplete(true);setFullMockRunId(null);setFullMockStage(fullMockModes.length);
   setStatus('Full mock interview complete. Review your round scores below.');
  }
 };
 const finishCodingRound=()=>{
  if(!cramMode||!fullMockRunId||mode!=='coding')return;
  const endedAt=new Date().toISOString();
  const record:MockInterviewSession={id:crypto.randomUUID(),runId:fullMockRunId,stageIndex:fullMockStage,mode:'coding',planType:'cram',startedAt:stageStartedAt,endedAt,status:'completed'};
  onChange(workspace=>({...workspace,mockInterviewSessions:[...(workspace.mockInterviewSessions||[]),record].slice(-100),completed:{...workspace.completed,[`cram-coding:${fullMockRunId}`]:true}}));
  setStatus('Coding round saved. Continue to final candidate Q&A.');
  advanceFullMock();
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
 /** Grade a completed live round and persist its result without retaining its raw transcript. */
 const reviewLiveSession=async(session:LiveSessionEnd)=>{
  const sessionId=crypto.randomUUID();
  const answer=session.transcript.trim().slice(0,10000);
  const signal=voiceScope.current?.signal;
  const base={id:sessionId,runId:fullMockRunId||sessionId,stageIndex:fullMockRunId?fullMockStage:undefined,mode,planType:cramMode?'cram' as const:'standard' as const,startedAt:session.startedAt,endedAt:session.endedAt};
  const saveIncomplete=()=>{
   const record:MockInterviewSession={...base,status:'interrupted'};
   onChange(w=>({...w,mockInterviewSessions:[...(w.mockInterviewSessions||[]),record].slice(-100)}));
   if(!signal?.aborted)setStatus('This round was not completed, so it was not counted in your mock interview progress.');
  };
  if(session.outcome!=='completed'||answer.length<10){saveIncomplete();return;}
  if(!signal||signal.aborted){saveIncomplete();return;}
  setBusy('feedback');setError('');setStatus('Reviewing your mock interview round…');
  try{
   const url=mode==='ask'?'/api/voice/ask':'/api/feedback';
   const input=mode==='ask'?
    {answer,company:active.profile.company,role:active.profile.role,theme:item?.ask?.theme,reference:item?.ask?.question,research:active.research.narrative}:
    {answer,company:active.profile.company,role:active.profile.role,question:item?.question};
   const res=await fetch(url,{method:'POST',headers:await authHeaders(),body:JSON.stringify(input),signal});
   const json=await res.json();signal.throwIfAborted();if(!res.ok)throw new Error(json.error||'AI evaluation failed.');
   const result=json.feedback as Feedback|AskReview;
   const record:MockInterviewSession={...base,status:'completed',score:result.score,feedbackSummary:result.verdict.slice(0,400)};
   onChange(w=>({...w,
    mockInterviewSessions:[...(w.mockInterviewSessions||[]),record].slice(-100),
    completed:{...w.completed,[`voice:${mode}:${item?.id??sessionId}`]:true}
   }));
   setFeedback(result);setStatus('Mock interview round complete. The result is saved to this workspace.');
   if(fullMockRunId){
    const scores=[...fullMockScores];scores[fullMockStage]=result.score;setFullMockScores(scores);
    advanceFullMock();
   }
  }catch(e){
   if(!signal.aborted){saveIncomplete();setError(e instanceof Error?e.message:'Could not review this mock interview round.');}
  }finally{if(!signal.aborted)setBusy(null);}
 };
 // Download the current prompt, answer, and feedback as a plain-text transcript.
 const saveTranscript=()=>{
  const text=[`# ${active.profile.company} — ${active.profile.role}`,`Mode: ${modeLabels[mode]}`,`Question: ${item?.prompt||''}`,`Context: ${item?.scenario||''}`,`Answer: ${transcript}`,`Feedback: ${feedback?.verdict||'Not graded'}`,`Score: ${feedback?.score??'Not graded'}`].join('\n\n');
  const blob=new Blob([text],{type:'text/plain;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='prepstudio-voice-interview.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);
 };
 const questionSpeech=item?[item.scenario,item.prompt].filter(Boolean).join(' '):'';
 const scoredRounds=fullMockScores.filter((score):score is number=>typeof score==='number');
 const fullMockAverage=scoredRounds.length?Math.round(scoredRounds.reduce((total,score)=>total+score,0)/scoredRounds.length):0;
 const cramResearch=cramMode&&active.research.verification==='source-linked'?
  (active.research.findings||[]).slice(0,5).map(finding=>finding.statement).join('\n'):'';
 const liveScenario=cramMode?
  [item?.scenario||item?.prompt,`JOB DESCRIPTION (candidate supplied): ${active.profile.jobDescription.slice(0,1200)}`,
   cramResearch?`SOURCE-LINKED COMPANY RESEARCH:\n${cramResearch}`:''].filter(Boolean).join('\n\n'):
  item?.scenario||item?.prompt||'';
 const liveResumeContext=cramMode?(resumeContext||active.profile.background).slice(0,2000):behavioralResume;
 return <div className="voice-studio">
  {!fullMockRunId&&!fullMockComplete&&<button type="button" className="primary-btn" disabled={!fullMockModes.length||answerInProgress} onClick={startFullMock}>
  <AudioLines size={17} aria-hidden="true"/> {cramMode?'Start five-round cram mock':'Start full mock'} ({fullMockModes.length} rounds)
  </button>}
  {fullMockRunId&&<section className="panel voice-chooser" aria-label="Full mock interview progress">
  <div className="voice-question-head"><span>{cramMode?'FIVE-ROUND CRAM MOCK':'FULL MOCK INTERVIEW'}</span><span>Round {fullMockStage+1} of {fullMockModes.length}</span></div>
   <h3>{modeLabels[fullMockModes[fullMockStage]]}</h3>
   <progress aria-label="Full mock interview progress" max={fullMockModes.length} value={fullMockStage}/>
  <p>{mode==='coding'?'Use the Judge0-enabled IDE for this round.':`Audio rounds are personalized with your ${cramMode?'résumé, job description, and verified company research':'role and interview questions'}.`} Leave this view to pause; completed rounds are saved so you can resume.</p>
  </section>}
  {fullMockComplete&&<section className="panel voice-chooser" aria-live="polite">
   <div className="section-kicker">FULL MOCK INTERVIEW COMPLETE</div>
   <h2>Round-by-round results</h2>
   <p>Average score: <strong>{fullMockAverage}/100</strong></p>
   <ol>{fullMockModes.map((round,i)=><li key={round}>{modeLabels[round]}: {fullMockScores[i]===undefined?'Not scored':`${fullMockScores[i]}/100`}</li>)}</ol>
   <button type="button" className="secondary-btn" onClick={startFullMock}>Start another full mock</button>
  </section>}
  <section className="panel voice-chooser" aria-labelledby="voice-round-heading">
   <h2 id="voice-round-heading">Choose a round</h2>
   <div className="voice-options" role="group" aria-label="Interview round">
    {rounds.map(({id,label,description,icon:Icon})=><button
     key={id} type="button" className="voice-option" aria-label={label} aria-describedby={`voice-round-${id}-description`}
     aria-pressed={mode===id} disabled={answerInProgress||!!fullMockRunId} onClick={()=>switchMode(id)}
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
     aria-pressed={format==='answer'} disabled={answerInProgress||!!fullMockRunId} onClick={()=>switchFormat('answer')}>
     <Mic size={19} aria-hidden="true"/><span><strong>Practice one answer</strong><small id="voice-format-answer-description">Record or type a response and get feedback.</small></span>
    </button>
    <button type="button" className="voice-option" aria-label="Live mock" aria-describedby="voice-format-live-description"
     aria-pressed={format==='live'} disabled={answerInProgress} onClick={()=>switchFormat('live')}>
     <AudioLines size={19} aria-hidden="true"/><span><strong>Live mock</strong><small id="voice-format-live-description">Talk with an interviewer who asks follow-ups.</small></span>
    </button>
   </div>
  </section>}
  {resumeUpload}
  {item&&fullMockRunId&&mode==='coding'?<section className="panel voice-coding-stage" aria-label="Cram mock coding round">
   <div className="voice-question-head"><span>CODING ROUND · JUDGE0 IDE</span><span>{item.topic}</span></div>
   <h2>{item.prompt}</h2>
   {item.scenario&&<p className="voice-context">{item.scenario}</p>}
   <CodingStudio key={`${active.id}:${fullMockRunId}:coding`} active={active} onChange={onChange} authHeaders={authHeaders} initialEnvironment="compiler" showShortAnswers={false}/>
   <button type="button" className="primary-btn" onClick={finishCodingRound}><CheckCircle2 size={16}/> Finish coding round and continue</button>
  </section>:!item?<section className="panel voice-empty">
   <h3>No questions in this round</h3>
   <p>Choose another round or open the question bank.</p>
  </section>:format==='live'?<div role="group" aria-label="Live interviewer conversation">
   <LiveCodingCoach
    key={`${active.id}:${mode}`}
    candidateName={active.profile.candidateName} company={active.profile.company} role={active.profile.role} topic={modeLabels[mode]} language=""
    scenario={liveScenario}
    goal={mode==='ask'?`You are the candidate: ask the interview panel questions about ${item.topic}, with thoughtful follow-ups.`:item.prompt}
    code="" authHeaders={authHeaders} resumeContext={liveResumeContext} cramMode={cramMode} maxMinutes={cramMode?5:8} onSessionEnd={session=>void reviewLiveSession(session)}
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
  {format==='live'&&error&&<p className="voice-message voice-error" role="alert">{error}</p>}
  {format==='live'&&status&&<p className="voice-message voice-status" role="status">{status}</p>}
  {format==='live'&&feedback&&<section className="panel voice-feedback">
   <div className="voice-feedback-head"><h3>Round feedback</h3><strong>{feedback.score}<small>/100</small></strong></div>
   <p>{feedback.verdict}</p>
   <div className="voice-feedback-columns">
    <div><h4>What worked</h4><ul>{feedback.strengths.map((strength,i)=><li key={i}>{strength}</li>)}</ul></div>
    <div><h4>What to improve</h4><ul>{feedback.improvements.map((improvement,i)=><li key={i}>{improvement}</li>)}</ul></div>
   </div>
  </section>}
 </div>;
}
