'use client';

import {useState,type ComponentProps} from 'react';
import {Code2,MessageSquareText} from 'lucide-react';
import CodingStudio from './CodingStudio';
import RoleQAPractice from './RoleQAPractice';
import styles from './role-questions.module.css';

type Mode='short'|'technical';
const modes=[
 {id:'short',label:'Short answers',description:'Try a question, then check your answer.',Icon:MessageSquareText},
 {id:'technical',label:'Technical practice',description:'Write and run code in a sandbox.',Icon:Code2},
] as const;

/** Puts role prompts and coding environments behind two clearly named practice modes. */
export default function RoleQuestions(props:ComponentProps<typeof RoleQAPractice>){
 const [mode,setMode]=useState<Mode>('short');

 return (
  <div className={styles.workspace}>
   <div className={styles.modes} role="group" aria-label="Practice format">
    {modes.map(({id,label,description,Icon})=>(
     <button key={id} type="button" className={styles.mode} aria-pressed={mode===id} onClick={()=>setMode(id)}>
      <span className={styles.modeIcon}><Icon size={19} aria-hidden="true"/></span>
      <span><strong>{label}</strong><small>{description}</small></span>
     </button>
    ))}
   </div>
   {mode==='short'?
    <RoleQAPractice key={props.active.id} {...props}/>:
    <CodingStudio key={props.active.id} {...props} initialEnvironment="javascript" showShortAnswers={false}/>
   }
  </div>
 );
}
