"use client";

import {useEffect, useId, useRef, useState} from "react";
import {AudioLines, BriefcaseBusiness, CalendarDays, CheckCircle2, ClipboardCheck, FileText, Globe2, LayoutPanelTop, Mic, Pause, Play, RotateCcw} from "lucide-react";
import styles from "./HeroWorkflowPreview.module.css";

// Show a self-contained sample session without loading a real workspace or asking for permissions.
const scenes = [
 {
  id: "setup",
  label: "Setup",
  icon: FileText,
  title: "Start with your target role",
  preview: (
   <>
    <div className={styles.row}>
     <span className={styles.rowIcon}><BriefcaseBusiness size={18} aria-hidden="true"/></span>
     <span className={styles.rowText}><strong className={styles.rowLabel}>Software Engineer</strong><small className={styles.rowMeta}>Example job posting</small></span>
    </div>
    <div className={styles.row}>
     <span className={styles.rowIcon}><FileText size={18} aria-hidden="true"/></span>
     <span className={styles.rowText}>
      <strong className={styles.rowLabel}>Resume.pdf</strong>
      <small className={styles.rowMeta}>Optional résumé highlights</small>
      <span className={styles.uploadTrack} aria-hidden="true"><span className={styles.uploadFill}/></span>
     </span>
     <span className={styles.positive}><CheckCircle2 size={16} aria-hidden="true"/> Imported</span>
    </div>
   </>
  ),
 },
 {
  id: "plan",
  label: "Research",
  icon: CalendarDays,
  title: "Build a focused prep plan",
  preview: (
   <>
    <div className={styles.row}>
     <span className={styles.rowIcon}><Globe2 size={18} aria-hidden="true"/></span>
     <span className={styles.rowText}><strong className={styles.rowLabel}>Company research</strong><small className={styles.rowMeta}>Public job posting and engineering blog</small></span>
     <CheckCircle2 className={styles.positive} size={17} aria-hidden="true"/>
    </div>
    <div className={styles.row}>
     <span className={styles.rowIcon}><CalendarDays size={18} aria-hidden="true"/></span>
     <span className={styles.rowText}><strong className={styles.rowLabel}>Your 7-day roadmap</strong><small className={styles.rowMeta}>Review rollout strategies and rehearse a project story</small></span>
    </div>
   </>
  ),
 },
 {
  id: "mock",
  label: "Mock interview",
  icon: Mic,
  title: "Rehearse out loud",
  preview: (
   <>
    <div className={styles.row}>
     <span className={styles.rowIcon}><Mic size={18} aria-hidden="true"/></span>
     <span className={styles.rowText}><small className={styles.rowMeta}>Behavioral round</small><strong className={styles.rowLabel}>Tell me about a time you made a release more reliable.</strong></span>
    </div>
    <div className={styles.waveform} aria-hidden="true">
     {[9,15,12,20,29,18,34,24,13,26,36,21,30,15,24,31,18,12,21,14,8].map((height,i)=>
      <span key={i} className={styles.waveBar} style={{height,animationDelay:`${i * 42}ms`}}/>
     )}
    </div>
    <p className={styles.quote}>“I introduced a staged rollout so we could catch failures earlier…”</p>
   </>
  ),
 },
 {
  id: "feedback",
  label: "Feedback",
  icon: ClipboardCheck,
  title: "Know what to improve",
  preview: (
   <>
    <div className={styles.row}>
     <span className={styles.rowIcon}><CheckCircle2 size={18} aria-hidden="true"/></span>
     <span className={styles.rowText}><small className={styles.rowMeta}>What worked</small><strong className={styles.rowLabel}>You explained your rollout clearly.</strong></span>
    </div>
    <div className={styles.feedback}>
     <strong className={styles.rowLabel}>Make the impact measurable.</strong>
     <p>Say how much the change reduced failed deployments.</p>
    </div>
   </>
  ),
 },
];
const SCENE_DURATION = 3400;

/** Plays the sample interview workflow and lets visitors inspect each scene directly. */
export default function HeroWorkflowPreview(){
 const [index,setIndex] = useState(0);
 const [autoplay,setAutoplay] = useState(true);
 const [motionEnabled,setMotionEnabled] = useState(false);
 const [inView,setInView] = useState(false);
 const frame = useRef<HTMLElement>(null);
 const panelId = useId();
 const scene = scenes[index];
 const atEnd = index === scenes.length - 1;
 const playing = autoplay && !atEnd && motionEnabled && inView;

 useEffect(()=>{
  // Subscribe to motion preference changes so the preview can stop autoplay while mounted.
  const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
  // Reflect the system motion preference in state shared by the timer and playback controls.
  const syncPreference = () => setMotionEnabled(!preference.matches);
  syncPreference();
  preference.addEventListener("change",syncPreference);
  return () => preference.removeEventListener("change",syncPreference);
 },[]);
 useEffect(()=>{
  // Only advance while at least a quarter of the preview is on screen.
  const element = frame.current;
  if (!element) return;
  const observer = new IntersectionObserver(([entry])=>setInView(entry.intersectionRatio>=.25),{threshold:.25});
  observer.observe(element);
  return () => observer.disconnect();
 },[]);
 useEffect(()=>{
  // Schedule a single advance and ignore a timer whose scene was already changed by the visitor.
  if (!playing) return;
  const timer = window.setTimeout(()=>setIndex(current=>current===index ? index+1 : current),SCENE_DURATION);
  return () => window.clearTimeout(timer);
 },[index,playing]);

 const playbackLabel = atEnd ? "Replay preview" : autoplay ? "Pause preview" : "Play preview";
 const PlaybackIcon = atEnd ? RotateCcw : autoplay ? Pause : Play;

 return (
  <figure className={styles.frame} ref={frame} aria-label="Example interview preparation workflow" data-playing={playing}>
   <div className={styles.header}>
    <span className={styles.headerTitle}><LayoutPanelTop size={16} aria-hidden="true"/> Example workspace</span>
    {motionEnabled&&<button type="button" className={styles.playback} aria-label={playbackLabel} title={playbackLabel} onClick={()=>{
     // Replay starts at the first scene. Otherwise the control simply toggles autoplay.
     if(atEnd){
      setIndex(0);
      setAutoplay(true);
     }else{
      setAutoplay(value=>!value);
     }
    }}><PlaybackIcon size={16} aria-hidden="true"/></button>}
   </div>
   <div id={panelId} className={styles.stage}>
    <div key={scene.id} className={styles.scene}>
     <h3 className={styles.title}>{scene.title}</h3>
     <div className={styles.content}>{scene.preview}</div>
    </div>
   </div>
   <div className={styles.steps} role="group" aria-label="Preview steps">
    {scenes.map(({id,label,icon:Icon},i)=>(
     <button type="button" key={id} className={styles.step} aria-controls={panelId} aria-pressed={index===i} onClick={()=>{
      // Selecting a scene pauses autoplay so it stays visible until another selection.
      setAutoplay(false);
      setIndex(i);
     }}>
      <Icon size={17} aria-hidden="true"/>
      <span className={styles.stepLabel}>{label}</span>
     </button>
    ))}
   </div>
  </figure>
 );
}
