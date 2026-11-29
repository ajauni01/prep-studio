/**
 * Prep Studio Manager Agent v2: five bounded specialists, one authoritative handoff path.
 * Research and assessment use the selected provider; the planner and final QA are deterministic.
 * Fail closed at any stage. No chain-of-thought, résumé text, or API secrets in traces.
 */
import type {Profile,Research,GeneratedPack,AgentPipelineStage} from './types';
import type {SourcedMemo} from './company-research-agent';
import {searchCompanySources,auditCompanySources} from './company-research-agent';
import {createRoadmapStrategy,type RoadmapStrategy} from './roadmap-specialist';
import {reviewGeneratedPackage} from './quality-specialist';

export type AgentDependencies={
  source:(profile:Profile)=>Promise<SourcedMemo>;
  audit:(memo:SourcedMemo)=>Promise<Research>;
  roadmap:(profile:Profile,research:Research)=>RoadmapStrategy|Promise<RoadmapStrategy>;
  author:(profile:Profile,research:Research,strategy:RoadmapStrategy)=>Promise<GeneratedPack>;
  quality:(pack:GeneratedPack,profile:Profile,research:Research,strategy:RoadmapStrategy)=>GeneratedPack|Promise<GeneratedPack>;
};
/** Run the specialists in dependency order and attach a timing trace to the reviewed result. */
export async function runPrepStudioManager(profile:Profile, author:AgentDependencies['author'], overrides:Partial<AgentDependencies>={}) {
  const startedAt=Date.now();
  const stages:AgentPipelineStage[]=[];
  const tasks:AgentDependencies={source:searchCompanySources,audit:auditCompanySources,roadmap:createRoadmapStrategy,author,quality:reviewGeneratedPackage,...overrides};
  // Keep stage summaries independent of provider output. A failed step stops the pipeline.
  const step=async <T>(name:AgentPipelineStage['name'], description:string,fn:()=>Promise<T>|T):Promise<T>=>{
    const tick=Date.now();
    try{
      const result=await fn();
      stages.push({name,status:'completed',durationMs:Date.now()-tick,summary:description});
      return result;
    }catch(error){
      stages.push({name,status:'failed',durationMs:Date.now()-tick,summary:'Stage failed; no partial assessment was returned.'});
      console.error('[Prep Studio manager] specialist failed',{stage:name,durationMs:Date.now()-tick});
      throw error;
    }
  };
  const memo=await step('company-research','Web search retrieved public sources for evidence review.',()=>tasks.source(profile));
  const research=await step('evidence-verification','Employer identity, factual claims, and reported questions checked against cited evidence.',()=>tasks.audit(memo));
  const strategy=await step('roadmap-strategy','Evidence-backed and user-supplied study priorities kept separate.',()=>tasks.roadmap(profile,research));
  const draft=await step('assessment-writing','Questions and a seven-day study plan drafted for the target role.',()=>tasks.author(profile,research,strategy));
  const data=await step('quality-review','Duplicate questions, answer completeness, source labels and roadmap structure validated.',()=>tasks.quality(draft,profile,research,strategy));
  research.agentTrace={manager:'Prep Studio Manager',version:'2.0',totalDurationMs:Date.now()-startedAt,stages};
  console.info('[Prep Studio manager] complete',{stages:stages.length,durationMs:Date.now()-startedAt,companyIdentityConfirmed:research.identityConfirmed,sourceCount:research.sources.length});
  return {research,data,strategy};
}
