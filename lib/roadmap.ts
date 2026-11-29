import type {PrepWorkspace,Question} from './types';
import {safePublicUrl} from './company-links';
import {JUDGE_CHALLENGES} from './code-challenges';
import {SQL_CHALLENGES} from './sql-challenges';

export type InterviewStyle = 'mixed'|'technical'|'behavioral'|'coding'|'scenario';
export type RoadmapKind = 'recommended'|'custom';
export type EvidenceType = 'job description'|'company research'|'reported interview'|'your skills'|'role practice'|'custom';
export type RoadmapPriority='Must Know'|'Should Know'|'Good to Know';
export type PreparationTargets={technical:number;behavioral:number;coding:number};
export type CramScheduleBlock={id:string;title:string;minutes:number;description:string};
export type RoadmapItem = {
 id:string;title:string;minutes:number;category:string;completed:boolean;origin:'suggested'|'added';
 reason?:string;evidenceType?:EvidenceType;evidenceUrl?:string;sourceId?:string;priority?:RoadmapPriority;
};
export type RoadmapDay = {day:number;title:string;focus:string;items:RoadmapItem[]};
export type RoadmapBranchId='technical'|'behavioral'|'coding'|'mock-interview'|'company-intelligence';
export type RoadmapTreeNode={id:string;title:string;sourceId:string;completed:boolean;questionId?:string;day?:number;url?:string};
export type RoadmapBranch={id:RoadmapBranchId;title:string;description:string;nodes:RoadmapTreeNode[]};
export type Roadmap = {
 id:string;kind:RoadmapKind;totalDays:number;interviewStyle:InterviewStyle;title:string;days:RoadmapDay[];
 updatedAt:string;availableMinutes?:number;source:'research-based adaptation'|'company-specific adaptation'|'AI refined';
};
export const PRESET_DAYS=[1,3,7,14,30] as const;
const TARGETS:Record<number,PreparationTargets>={
 1:{technical:15,behavioral:10,coding:5},
 3:{technical:25,behavioral:25,coding:25},
 7:{technical:50,behavioral:50,coding:50},
 14:{technical:100,behavioral:100,coding:100},
 30:{technical:200,behavioral:200,coding:200},
};
export function preparationTargets(days:number):PreparationTargets{
 const preset=TARGETS[days];
 if(preset)return {...preset};
 const scale=Math.min(30,Math.max(1,days))/7;
 return {technical:Math.round(50*scale),behavioral:Math.round(50*scale),coding:Math.round(50*scale)};
}
export const CRAM_SCHEDULE:{id:string;title:string;minutes:number;description:string}[]=[
 {id:'company-intelligence',title:'Company Intelligence',minutes:30,description:'Review verified company sources, role priorities, and any reported interview questions.'},
 {id:'technical',title:'Technical Questions',minutes:120,description:'Focus on role-specific concepts, job requirements, and must-know technical questions.'},
 {id:'behavioral',title:'Behavioral Questions',minutes:60,description:'Prepare concise STAR examples grounded in your own experience.'},
 {id:'coding',title:'Coding Practice',minutes:90,description:'Solve high-priority problems in the coding workspace and review edge cases.'},
 {id:'mock-interview',title:'Full Mock Interview',minutes:45,description:'Run the condensed introduction, behavioral, technical, coding, and panel Q&A stages.'},
 {id:'final-review',title:'Final Review',minutes:15,description:'Revisit must-know topics, your questions for the panel, and interview logistics.'},
];
/** Scale the recommended six-hour cram agenda to the candidate's available time. */
export function cramSchedule(availableMinutes=360):CramScheduleBlock[]{
 const total=Math.min(720,Math.max(60,Math.round(availableMinutes/30)*30));
 let assigned=0;
 return CRAM_SCHEDULE.map((block,index)=>{
  const minutes=index===CRAM_SCHEDULE.length-1?total-assigned:Math.floor(total*block.minutes/360/5)*5;
  assigned+=minutes;
  return {...block,minutes};
 });
}
export const INTERVIEW_STYLES:{value:InterviewStyle;label:string}[]=[
 {value:'mixed',label:'Mixed / not sure'},
 {value:'technical',label:'Technical Q&A'},
 {value:'coding',label:'Coding / practical test'},
 {value:'behavioral',label:'Behavioral / STAR'},
 {value:'scenario',label:'Case study / scenarios'},
];
/** Key saved plans by kind, duration, and interview format so their progress stays separate. */
export const roadmapKey=(kind:RoadmapKind,days:number,style:InterviewStyle)=>`${kind}:${days}:${style}`;
/** Create a new topic ID in the browser, including contexts without randomUUID support. */
const uid=()=>typeof crypto!=='undefined'&&crypto.randomUUID?crypto.randomUUID():`rm-${Date.now()}-${Math.random().toString(36).slice(2)}`;
/** Normalize comparison text while keeping letters and numbers from any language. */
const normalize=(s:string)=>s.toLowerCase().trim().replace(/[^\p{L}\p{N}]+/gu,' ');
const STOP=new Set('a an and the or of by for with from to into in on at through build learn review prepare practice complete explain compare using use basic basics key core how what why concepts questions interview company employer technical behavioral scenario project role task fundamental fundamentals exercise day'.split(' '));
/** Extract the distinct topic words used for evidence matching. Common study vocabulary is excluded. */
const terms=(text:string)=>[...new Set(normalize(text).split(/\s+/).filter(w=>w.length>=2&&!STOP.has(w)))];
/** Count distinct topic words that also appear in the supplied evidence or profile text. */
function overlap(title:string,reference:string){
 const titleTerms=terms(title),hay=new Set(terms(reference));
 return titleTerms.filter(w=>hay.has(w)).length;
}
/** Give format-specific practice a ranking boost alongside its evidence score. */
const styleWeight=(s:string,style:InterviewStyle)=>{
 const t=s.toLowerCase();
 if(style==='behavioral')return /behavio|star|communicat|team|lead|conflict|story|stakeholder|project|collaborat|feedback|motivat/.test(t)?7:0;
 if(style==='coding')return /implement|problem solv|debug|algorithm|code|api|database|sql|query|dependency injection|unit test|practice/.test(t)?7:0;
 if(style==='scenario')return /scenario|case|trade.off|incident|workflow|situation|business|design|decision|troubleshoot/.test(t)?7:0;
 if(style==='technical')return /technical|architecture|system|database|sql|net|security|gis|cloud|framework|api|network|workflow/.test(t)?5:0;
 return 0;
};
/** Assign a display category and time-budget input to topics that have only a text description. */
const categoryOf=(s:string)=>/behavio|star|communicat|lead|conflict|collaborat/i.test(s)?'behavioral':/code|debug|sql|program|implement|algorithm|api/i.test(s)?'coding':/scenario|trade.off|incident|case|troubleshoot/i.test(s)?'scenario':'technical';
/** Normalize HTTPS source links and omit invalid links from roadmap evidence. */
const validHttp=(value:string|undefined)=>value?safePublicUrl(value)||undefined:undefined;
const identity=(value:string)=>{let hash=2166136261;for(const char of value){hash^=char.charCodeAt(0);hash=Math.imul(hash,16777619);}return `rm-${(hash>>>0).toString(36)}`;};
export const sourceUrlKey=(value:string)=>safePublicUrl(value)||'';
const taskCategory=(value:string):RoadmapBranchId=>/company|interviewer|research|culture/i.test(value)?'company-intelligence':categoryOf(value)==='behavioral'?'behavioral':categoryOf(value)==='coding'?'coding':'technical';
const branchDetails:Record<RoadmapBranchId,{title:string;description:string}>={
 technical:{title:'Technical',description:'Concepts and role-specific technical questions'},
 behavioral:{title:'Behavioral',description:'Stories, collaboration and past experience'},
 coding:{title:'Coding',description:'Practical implementation and problem solving'},
 'mock-interview':{title:'Mock interview',description:'Completed and interrupted saved mock interview sessions'},
 'company-intelligence':{title:'Company intelligence',description:'Unique company research sources you have opened'},
};

/** Build the roadmap branches from workspace material and the built-in coding practice catalog. */
export function buildRoadmapTree(workspace:PrepWorkspace,plan?:Roadmap):RoadmapBranch[]{
 const items=Object.values(workspace.roadmaps||{}).flatMap(saved=>saved.days.flatMap(day=>day.items));
 const itemDone=(sourceId:string,title:string)=>items.some(item=>item.completed&&(item.sourceId===sourceId||normalize(item.title)===normalize(title)));
 const branches=new Map<RoadmapBranchId,RoadmapTreeNode[]>(Object.keys(branchDetails).map(key=>[key as RoadmapBranchId,[]]));
 const add=(branch:RoadmapBranchId,node:RoadmapTreeNode)=>{const list=branches.get(branch)!;if(!list.some(item=>item.id===node.id))list.push(node);};
 for(const question of workspace.data.questions||[]){
  const branch=question.category==='behavioral'?'behavioral':question.category==='coding'?'coding':'technical';
  const title=question.question.trim();if(!title)continue;
  const id=`question:${question.id}`;
  const matching=plan?.days.flatMap(d=>d.items).find(item=>item.sourceId===id);
  add(branch,{id,title,sourceId:id,questionId:question.id,
   day:matching?plan?.days.find(d=>d.items.some(item=>item.id===matching.id))?.day:undefined,
   completed:!!workspace.completed?.[question.id]||!!workspace.completed?.[`qa:${question.id}`]||
    !!workspace.completed?.[`voice:${question.category==='behavioral'?'behavioral':'technical'}:${question.id}`]||
    !!workspace.answers?.[question.id]?.trim()||!!workspace.answers?.[`qa:${question.id}`]?.trim()||
    !!workspace.feedbacks?.[question.id]||itemDone(id,title)});
 }
 for(const day of workspace.data.studyPlan||[])for(const title of day.tasks||[]){
  const clean=title.trim();if(!clean)continue;
  const sourceId=`task:${normalize(clean)}`,branch=taskCategory(clean);
  const matching=plan?.days.flatMap(d=>d.items).find(item=>item.sourceId===sourceId||normalize(item.title)===normalize(clean));
  add(branch,{id:sourceId,title:clean,sourceId,day:matching?plan?.days.find(d=>d.items.some(item=>item.id===matching.id))?.day:undefined,
   completed:!!matching?.completed||itemDone(sourceId,clean)});
 }
 for(const challenge of JUDGE_CHALLENGES){
  const sourceId=`coding-lab:${challenge.id}`;
  add('coding',{id:sourceId,title:challenge.title,sourceId,completed:!!workspace.completed?.[`pro-solved:${challenge.id}`]});
 }
 for(const challenge of SQL_CHALLENGES){
  const sourceId=`coding-lab:${challenge.id}`;
  add('coding',{id:sourceId,title:challenge.title,sourceId,completed:!!workspace.completed?.[`sql-solved:${challenge.id}`]});
 }
 for(const session of workspace.mockInterviewSessions||[]){
  const mode=session.mode==='ask'?'question practice':`${session.mode} mock interview`;
  const title=`${mode} · ${session.startedAt.slice(0,10)}`;
  add('mock-interview',{id:`mock-session:${session.id}`,title,sourceId:`mock-session:${session.id}`,completed:session.status==='completed'});
 }
 const interactions=new Set((workspace.companyInsightInteractions||[]).map(sourceUrlKey).filter(Boolean));
 const sourceTitles=new Map<string,string>();
 for(const source of workspace.research.sources||[]){
  const url=sourceUrlKey(source.url);if(url&&!sourceTitles.has(url))sourceTitles.set(url,source.title||url);
 }
 for(const url of interactions)if(!sourceTitles.has(url))sourceTitles.set(url,url);
 for(const [url,title] of sourceTitles)add('company-intelligence',{id:`company-source:${url}`,title,sourceId:`company-source:${url}`,url,completed:interactions.has(url)});
 return (Object.keys(branchDetails) as RoadmapBranchId[]).map(id=>({id,...branchDetails[id],nodes:branches.get(id)!}));
}

/** Evidence summary for the learner. Never equate a company's general technical stack with a confirmed interview question. */
export function roadmapEvidence(workspace:PrepWorkspace){
 const {profile,research,data}=workspace;
 const backed=!!research?.searchPerformed&&!!research.sources?.length&&research.verification!=='limited-provider';
 const refs=new Set((research?.sources||[]).map(s=>validHttp(s.url)));
 const reported=(data.questions||[]).filter(q=>q.confidence==='publicly reported'&&!!validHttp(q.sourceUrl)&&refs.has(validHttp(q.sourceUrl)));
 return {company:profile.company,jobDescription:!!profile.jobDescription?.trim(),sourceCount:backed?research.sources.length:0,
  signals:backed?(data.techSignals||[]).slice(0,6):[],reportedQuestions:reported.length,
  evidenceAvailable:!!profile.jobDescription?.trim()||backed};
}
/** Select the strongest available evidence for a topic and explain the resulting ranking to the learner. */
function evidenceFor(title:string,workspace:PrepWorkspace,matchedQuestion?:Question){
 const {profile,research,data}=workspace;
 const hasResearch=!!research?.searchPerformed&&!!research.sources?.length&&research.verification!=='limited-provider';
 const evidenceText=[title,matchedQuestion?.topic,matchedQuestion?.scenario].filter(Boolean).join(' ');
 const refs=new Set((research?.sources||[]).map(s=>validHttp(s.url)));
 const report=matchedQuestion?.confidence==='publicly reported'&&validHttp(matchedQuestion.sourceUrl)&&refs.has(validHttp(matchedQuestion.sourceUrl));
 if(report)return {score:22,evidenceType:'reported interview' as EvidenceType,
  reason:'A publicly reported interview question addresses this topic. It is not a guarantee of a future question.',evidenceUrl:validHttp(matchedQuestion?.sourceUrl)};
 const jdHits=profile.jobDescription?overlap(evidenceText,profile.jobDescription):0;
 if(jdHits)return {score:11+Math.min(8,jdHits*2),evidenceType:'job description' as EvidenceType,
  reason:'This topic matches requirements in the job description you supplied.',evidenceUrl:validHttp(profile.jobUrl)};
 const auditedTopic=hasResearch?(research.topics||[]).find(t=>overlap(evidenceText,t.topic)>=1):undefined;
 if(auditedTopic){
  const supporting=(research.evidence||[]).find(e=>auditedTopic.evidenceIds.includes(e.id));
  return {score:14,evidenceType:'company research' as EvidenceType,
   reason:`Source-linked research highlights ${auditedTopic.topic}: ${auditedTopic.reason}`,
   evidenceUrl:validHttp(supporting?.url)};
 }
 const researchHits=hasResearch?(data.techSignals||[]).reduce((sum,signal)=>Math.max(sum,overlap(evidenceText,signal)),0):0;
 if(researchHits)return {score:7+Math.min(7,researchHits*2),evidenceType:'company research' as EvidenceType,
  reason:'This topic matches a technical signal in the company research briefing; check the linked sources for context.'};
 const stackHits=profile.stack.reduce((sum,s)=>Math.max(sum,overlap(evidenceText,s)),0);
 if(stackHits)return {score:5+Math.min(4,stackHits),evidenceType:'your skills' as EvidenceType,
  reason:'This topic aligns with the technology stack you selected for this interview.'};
 const resumeHits=profile.background?overlap(evidenceText,profile.background):0;
 if(resumeHits)return {score:3,evidenceType:'your skills' as EvidenceType,
  reason:'This topic connects to experience in your résumé or background; prepare a concrete example.'};
 return {score:0,evidenceType:'role practice' as EvidenceType,
  reason:'Role-aligned preparation based on the question bank and interview format; not confirmed by employer sources.'};
}
/** Prioritize verified reports, direct résumé matches, and role-critical topics in one-day cram mode. */
function cramScore(candidate:{title:string;category:string;question?:Question},evidenceScore:number,evidenceType:EvidenceType,workspace:PrepWorkspace){
 const question=candidate.question;
 const context=[candidate.title,question?.topic,question?.scenario].filter(Boolean).join(' ');
 const resumeMatch=workspace.profile.background?overlap(context,workspace.profile.background):0;
 const roleWeight=question?.category==='technical'?26:question?.category==='system_design'?23:
  question?.category==='behavioral'?18:question?.category==='coding'?15:
  candidate.category==='company intelligence'?13:9;
 return (evidenceType==='reported interview'?10000:0)+Math.min(8,resumeMatch)*100+evidenceScore*4+roleWeight;
}

/** Distribute only saved workspace topics across a schedule, carrying completion forward between durations. */
export function makeRoadmap(workspace:PrepWorkspace,totalDays:number,interviewStyle:InterviewStyle='mixed',kind:RoadmapKind='recommended'):Roadmap{
 const days=Math.min(30,Math.max(1,Math.round(totalDays)||7));
 const {profile,data}=workspace;
 type Candidate={title:string;category:string;sourceId:string;question?:Question;day?:number;completed?:boolean;saved?:RoadmapItem};
 const priorItems=Object.values(workspace.roadmaps||{}).flatMap(saved=>saved.days.flatMap(day=>day.items));
 const candidates:Candidate[]=[];
 const seenTitles=new Set<string>(),seenSources=new Set<string>();
 const add=(candidate:Candidate)=>{
  const titleKey=normalize(candidate.title);
  if(!titleKey||seenTitles.has(titleKey)||seenSources.has(candidate.sourceId))return;
  seenTitles.add(titleKey);seenSources.add(candidate.sourceId);candidates.push(candidate);
 };
 const addSavedAware=(candidate:Candidate)=>{
  const saved=priorItems.find(item=>item.sourceId===candidate.sourceId&&item.origin==='added')||priorItems.find(item=>item.sourceId===candidate.sourceId);
  add(saved?{...candidate,title:saved.title,category:saved.category,completed:saved.completed,saved}:candidate);
 };
 for(const day of data.studyPlan||[])for(const title of day.tasks||[])addSavedAware({title,category:categoryOf(title),sourceId:`task:${normalize(title)}`,day:day.day});
 for(const question of data.questions||[])if(question.question?.trim()){
  const title=question.topic&&!question.question.toLowerCase().includes(question.topic.toLowerCase())?
   `${question.topic}: ${question.question}`:question.question;
  addSavedAware({title,category:question.category,sourceId:`question:${question.id}`,question});
 }
 for(const topic of workspace.research.topics||[])addSavedAware({title:topic.topic,category:'company intelligence',sourceId:`research-topic:${normalize(topic.topic)}`});
 for(const finding of workspace.research.findings||[])addSavedAware({title:finding.statement,category:'company intelligence',sourceId:`finding:${normalize(finding.statement)}`});
 for(const text of [...(data.techSignals||[]),...(data.culturalSignals||[]),...(data.keyFindings||[])])addSavedAware({title:text,category:'company intelligence',sourceId:`signal:${normalize(text)}`});
 for(const question of data.askInterviewer||[])addSavedAware({title:`Ask the panel: ${question.question}`,category:'company intelligence',sourceId:`panel-question:${question.id}`});
 for(const item of priorItems)if(item.origin==='added')add({title:item.title,category:item.category,sourceId:item.sourceId||`custom:${item.id}`,completed:item.completed,saved:item});
 const ranked=candidates.map((x,i)=>({x,i,evidence:evidenceFor(x.title,workspace,x.question),style:styleWeight(x.title+' '+x.category,interviewStyle)}))
 .sort((a,b)=>(days===1?
  cramScore(b.x,b.evidence.score,b.evidence.evidenceType,workspace)-cramScore(a.x,a.evidence.score,a.evidence.evidenceType,workspace):
  ((b.evidence.score*2+b.style)-(a.evidence.score*2+a.style)))||((a.x.day||0)-(b.x.day||0))||a.i-b.i);
 const mustKnowCount=Math.ceil(ranked.length*0.3),shouldKnowCount=Math.ceil(ranked.length*0.7);
 const result:RoadmapDay[]=Array.from({length:days},(_,i)=>({day:i+1,title:days===1?'Interview day essentials':`Day ${i+1}`,focus:'',items:[]}));
 ranked.forEach(({x,evidence},i)=>{
  const idx=Math.min(days-1,Math.floor(i*days/Math.max(1,ranked.length)));
  const id=identity(x.sourceId),previous=x.saved||priorItems.find(item=>item.id===id||item.sourceId===x.sourceId||normalize(item.title)===normalize(x.title));
  const completed=!!x.completed||!!previous?.completed||(x.question?!!workspace.completed?.[x.question.id]||
   !!workspace.completed?.[`qa:${x.question.id}`]||!!workspace.answers?.[x.question.id]?.trim()||
   !!workspace.answers?.[`qa:${x.question.id}`]?.trim()||!!workspace.feedbacks?.[x.question.id]:false);
  const priority=days===1?(i<mustKnowCount?'Must Know':i<shouldKnowCount?'Should Know':'Good to Know'):undefined;
  result[idx].items.push({id,title:x.title.slice(0,400),minutes:previous?.minutes??(x.category==='behavioral'?20:x.category==='coding'?40:25),
   category:x.category,completed,origin:previous?.origin||'suggested',sourceId:x.sourceId,reason:previous?.reason||evidence.reason,
   evidenceType:previous?.evidenceType||evidence.evidenceType,evidenceUrl:previous?.evidenceUrl||evidence.evidenceUrl,...(priority?{priority}:{})});
  if(!result[idx].focus)result[idx].focus=x.category==='company intelligence'?'Company intelligence':x.question?.topic||x.title;
 });
 const title=kind==='custom'?`My ${days}-day roadmap`:`${days}-day ${days===1?'cram':days===3?'sprint':days===7?'focused plan':'deep preparation'}`;
 const id=roadmapKey(kind,days,interviewStyle);
 const saved=workspace.roadmaps?.[id];
 return {id,kind,totalDays:days,interviewStyle,title,days:result,updatedAt:new Date().toISOString(),...(days===1?{availableMinutes:saved?.availableMinutes??360}:{}),
  source:roadmapEvidence(workspace).evidenceAvailable?'company-specific adaptation':'research-based adaptation'};
}
/** Return the stable item identity used to connect saved topics to their roadmap nodes. */
export function roadmapItemId(sourceId:string){return identity(sourceId);}
/** Append a personal topic to the selected day and tag it so AI updates preserve it. */
export function addRoadmapTopic(plan:Roadmap,day:number,title:string):Roadmap{
 const clean=title.trim().slice(0,400);if(!clean)return plan;
 const id=uid();
 return {...plan,updatedAt:new Date().toISOString(),days:plan.days.map(d=>d.day===day?{...d,items:[...d.items,
  {id,title:clean,minutes:25,category:'custom',completed:false,origin:'added',sourceId:`custom:${id}`,reason:'Added to your personal study plan.',evidenceType:'custom'}]}:d)};
}
/** Aggregate completion counts and estimated study time for the progress display. */
export function countRoadmap(plan:Roadmap){const items=plan.days.flatMap(d=>d.items);return {done:items.filter(t=>t.completed).length,total:items.length,minutes:items.reduce((n,i)=>n+i.minutes,0)};}
/** Merge revised suggestions by day while preserving personal topics and progress on matching suggestions. */
export function mergeRefinedDays(current:Roadmap,refined:{title:string;focus:string;tasks:string[]}[]):Roadmap{
 const days=current.days.map((d,i)=>{
  const next=refined[i];if(!next)return d;
  const oldMap=new Map(d.items.filter(x=>x.origin==='suggested').map(x=>[normalize(x.title),x]));
  // Reuse the previous ID and completion flag when a suggestion's normalized title matches.
  const items=next.tasks.slice(0,8).map(t=>{
   const prior=oldMap.get(normalize(t));return {...(prior||{id:uid(),minutes:25,category:categoryOf(t),completed:false,origin:'suggested' as const,
     reason:'AI-proposed topic for this employer and interview format; verify against the research briefing.',evidenceType:'role practice' as EvidenceType}),title:t.slice(0,400)};
  });
  const added=d.items.filter(x=>x.origin==='added');
  return {...d,title:next.title.slice(0,100),focus:next.focus.slice(0,250),items:[...items,...added]};
 });
 return {...current,days,source:'AI refined',updatedAt:new Date().toISOString()};
}
