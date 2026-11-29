'use client';
import {ArrowDown,Blocks,Workflow} from 'lucide-react';

type Concept={name:string;steps:[string,string,string];meaning:string;check:string};
const DI:Concept={name:'Dependency injection',steps:['HTTP request','Service resolved by container','Business logic → database'],meaning:'In a .NET API, controllers consume interfaces while the DI container chooses concrete services and manages their lifetimes.',check:'Ask: should this dependency be Scoped, Singleton or Transient? Why?'};
const SQL:Concept={name:'Database reliability',steps:['User action','Transaction / query','Committed data or rollback'],meaning:'A real application needs predictable updates even when two requests arrive together or one write fails.',check:'Ask: what changes under a concurrent request or a failed transaction?'};
const API:Concept={name:'API workflow',steps:['Client sends input','Endpoint validates & processes','Result / error returned'],meaning:'A production endpoint checks input, applies the business rule, handles failures and returns a clear result.',check:'Ask: how would you test invalid input, authorization and timeouts?'};
const GENERAL:Concept={name:'Problem-solving workflow',steps:['Understand requirements','Solve & check edge cases','Explain trade-offs'],meaning:'An interview exercise models a real product task: a requirement must become correct behavior that survives unexpected inputs.',check:'Ask: what breaks with empty data, large inputs, or two users at once?'};
/** Selects a concept by matching the topic and scenario, with a general workflow as the fallback. */
export function getVisualConcept(topic:string,scenario:string):Concept{
 const text=`${topic} ${scenario}`.toLowerCase();
 if(/dependency injection|\bdi\b|service lifetime|singleton|scoped|transient|asp\.net/.test(text))return DI;
 if(/sql|database|transaction|join|index|query|sqlite|postgres/.test(text))return SQL;
 if(/api|endpoint|rest|http|controller|middleware/.test(text))return API;
 return GENERAL;
}
/** Shows an optional illustration of the concept behind a practice question. */
export default function VisualConceptGuide({topic,scenario}:{topic:string;scenario:string}){
 const guide=getVisualConcept(topic,scenario);
 return <details className="pc-visual-guide"><summary><Workflow size={16}/> See the real-world connection</summary>
  <div className="pc-visual-guide-content"><div className="pc-visual-guide-title"><Blocks size={17}/><strong>{guide.name}</strong><span>Illustrative workflow</span></div>
   <div className="pc-visual-flow" role="img" aria-label={guide.steps.join(' then ')}>{guide.steps.map((step,i)=><div key={i} className="pc-visual-step"><span className="pc-visual-num">{i+1}</span><strong>{step}</strong>{i<2&&<ArrowDown className="pc-visual-arrow" aria-hidden="true" size={16}/>}</div>)}</div>
   <p>{guide.meaning}</p><p className="pc-visual-check"><strong>Think like an engineer:</strong> {guide.check}</p>
   <small>Concept illustration only; not a claim about the target employer's internal systems.</small>
  </div>
 </details>;
}
