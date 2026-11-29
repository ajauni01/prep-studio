"use client";

import {useEffect, useId, useRef, useState} from "react";
import {BriefcaseBusiness, CalendarDays, CheckCircle2, ClipboardCheck, Code2, FileText, LayoutPanelTop, Mic, Pause, Play, RotateCcw, Target} from "lucide-react";
import styles from "./HeroWorkflowPreview.module.css";

// Show a self-contained sample session without loading a real workspace or asking for permissions.
const scenes = [
 {
  id: "plan",
  label: "Build a plan",
  icon: CalendarDays,
  title: "A focused plan for your interview",
  preview: (
   <>
    <div className={styles.row}>
     <span className={styles.rowIcon}><BriefcaseBusiness size={18} aria-hidden="true"/></span>
     <span className={styles.rowText}><strong className={styles.rowLabel}>Junior Full-Stack Engineer</strong><small className={styles.rowMeta}>Job posting · company website</small></span>
     <span className={styles.positive}><CheckCircle2 size={16} aria-hidden="true"/> Role set</span>
    </div>
    <div className={styles.row}>
     <span className={styles.rowIcon}><FileText size={18} aria-hidden="true"/></span>
     <span className={styles.rowText}>
      <strong className={styles.rowLabel}>Your résumé</strong>
      <small className={styles.rowMeta}>Experience connected to the role</small>
      <span className={styles.uploadTrack} aria-hidden="true"><span className={styles.uploadFill}/></span>
     </span>
     <span className={styles.positive}><CheckCircle2 size={16} aria-hidden="true"/> Added</span>
    </div>
    <div className={styles.row}>
     <span className={styles.rowIcon}><CalendarDays size={18} aria-hidden="true"/></span>
     <span className={styles.rowText}><strong className={styles.rowLabel}>Your 7-day roadmap</strong><small className={styles.rowMeta}>Daily focus · questions · progress</small></span>
     <span className={styles.positive}><CheckCircle2 size={16} aria-hidden="true"/> Ready</span>
    </div>
   </>
  ),
 },
 {
  id: "focus",
  label: "Find your focus",
  icon: Target,
  title: "Practice the skills this role asks for",
  preview: (
   <>
    <div className={styles.row}>
     <span className={styles.rowIcon}><Target size={18} aria-hidden="true"/></span>
     <span className={styles.rowText}><strong className={styles.rowLabel}>Role-relevant keywords</strong><small className={styles.rowMeta}>A clear focus from your job posting</small></span>
    </div>
    <div className={styles.skillTags} aria-label="Example role skills">
     {["REST APIs","SQL","System design","Teamwork"].map(skill=><span className={styles.skillTag} key={skill}>{skill}</span>)}
    </div>
    <p className={styles.focusNote}><CheckCircle2 size={15} aria-hidden="true"/> Spend your time on what matters for this interview.</p>
   </>
  ),
 },
 {
  id: "practice",
  label: "Practice",
  icon: Mic,
  title: "Rehearse questions out loud",
  preview: (
   <>
    <div className={styles.row}>
     <span className={styles.rowIcon}><Mic size={18} aria-hidden="true"/></span>
     <span className={styles.rowText}><small className={styles.rowMeta}>Behavioral practice</small><strong className={styles.rowLabel}>How did you make a project more reliable?</strong></span>
    </div>
    <div className={styles.waveform} aria-hidden="true">
     {[9,15,12,20,29,18,34,24,13,26,36,21,30,15,24,31,18,12,21,14,8].map((height,i)=>
      <span key={i} className={styles.waveBar} style={{height,animationDelay:`${i * 42}ms`}}/>
     )}
    </div>
    <div className={styles.practiceKinds}><span>Behavioral</span><span>Technical</span><span><Code2 size={13} aria-hidden="true"/> Coding</span></div>
   </>
  ),
 },
 {
  id: "ready",
  label: "Get interview-ready",
  icon: ClipboardCheck,
  title: "Build confidence with every answer",
  preview: (
   <>
    <div className={styles.row}>
     <span className={styles.rowIcon}><CheckCircle2 size={18} aria-hidden="true"/></span>
     <span className={styles.rowText}><small className={styles.rowMeta}>What worked</small><strong className={styles.rowLabel}>You explained your approach clearly.</strong></span>
    </div>
    <div className={styles.feedback}>
     <strong className={styles.rowLabel}>One next step</strong>
     <p>Make the impact of your work measurable. Then try the next question.</p>
    </div>
    <div className={styles.progressLabel}><span>Roadmap progress</span><strong>Keep going</strong></div>
    <span className={styles.progressTrack} aria-hidden="true"><span/></span>
   </>
  ),
 },
];
const SCENE_DURATION = 2800;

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
 const playing = autoplay && motionEnabled && inView;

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
  // Keep the overview moving while visible, including looping back to the first step.
  if (!playing) return;
  const timer = window.setTimeout(()=>setIndex(current=>current===index ? (index+1)%scenes.length : current),SCENE_DURATION);
  return () => window.clearTimeout(timer);
 },[index,playing]);

 const replaying = atEnd && !autoplay;
 const playbackLabel = replaying ? "Replay preview" : autoplay ? "Pause preview" : "Play preview";
 const PlaybackIcon = replaying ? RotateCcw : autoplay ? Pause : Play;

 return (
  <figure className={styles.frame} ref={frame} aria-label="From a role-specific interview plan to confident practice" data-playing={playing}>
   <div className={styles.header}>
    <span className={styles.headerTitle}><LayoutPanelTop size={16} aria-hidden="true"/> Example workspace</span>
    {motionEnabled&&<button type="button" className={styles.playback} aria-label={playbackLabel} title={playbackLabel} onClick={()=>{
     // Replay starts at the first scene; otherwise the control toggles autoplay.
     if(replaying){
      setIndex(0);
      setAutoplay(true);
     }else{
      setAutoplay(value=>!value);
     }
    }}><PlaybackIcon size={16} aria-hidden="true"/></button>}
   </div>
   <div id={panelId} className={styles.stage}>
    <div key={scene.id} className={styles.scene}>
     <p className={styles.stageLabel}>STEP {index+1} OF {scenes.length} · {scene.label}</p>
     <h3 className={styles.title}>{scene.title}</h3>
     <div className={styles.content}>{scene.preview}</div>
    </div>
   </div>
   <div className={styles.processProgress} role="progressbar" aria-label="Platform walkthrough" aria-valuemin={1} aria-valuemax={scenes.length} aria-valuenow={index+1} aria-valuetext={`Step ${index+1} of ${scenes.length}: ${scene.label}`}>
    <span style={{width:`${((index+1)/scenes.length)*100}%`}}/>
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
