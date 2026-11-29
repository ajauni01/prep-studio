import type {Roadmap,InterviewStyle} from "./roadmap";
import type {RoleFamilyId} from "./role-families";
export type QuestionStyle = "mixed" | "short" | "scenario";
export type Category = "technical" | "behavioral" | "coding" | "system_design";
export type Difficulty = "Foundation" | "Intermediate" | "Advanced";
export type RoleLevel = "Intern" | "Junior" | "Mid-level" | "Senior" | "Staff / Lead";

export interface PrepPreferences { technical:boolean; behavioral:boolean; spokenMock:boolean; panelQuestions:boolean; }

export interface Profile {
  candidateName?: string;
  company: string;
  role: string;
  roleFamily?: RoleFamilyId;
  questionStyle?: QuestionStyle;
  interviewStyle?: InterviewStyle;
  companyUrl: string;
  jobUrl: string;
  level: RoleLevel;
  stack: string[];
  jobDescription: string;
  background: string;
  interviewDate: string;
  depth: "focused" | "comprehensive";
  preferences?: PrepPreferences;
}
export interface Source {
  title: string;
  url: string;
  publisher?: string;
}
export interface Question {
  id: string;
  category: Category;
  topic: string;
  difficulty: Difficulty;
  scenario: string;
  question: string;
  answer: string;
  why: string;
  signals: string[];
  followUps: string[];
  confidence: "role-aligned practice" | "publicly reported";
  sourceUrl?: string;
  supportingSources?:string[];
  estimatedMinutes: number;
  format?: "short" | "scenario";
}
export interface QuizQuestion {
  id: string;
  topic: string;
  scenario: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  confidence?: Question["confidence"];
  supportingSources?: string[];
}
export interface AskQuestion {
  id: string;
  theme: string;
  question: string;
  why: string;
  followUp: string;
}
export interface StudyDay {
  day: number;
  title: string;
  focus: string;
  tasks: string[];
}
export interface GeneratedPack {
  overview: string;
  keyFindings: string[];
  techSignals: string[];
  culturalSignals: string[];
  unknowns: string[];
  questions: Question[];
  quiz: QuizQuestion[];
  askInterviewer: AskQuestion[];
  studyPlan: StudyDay[];
}
export interface ResearchEvidence {
  id:string;
  url:string;
  title:string;
  excerpt:string;
  kind:'source-citation';
}
export interface ResearchFinding {
  id:string;
  statement:string;
  category:'company'|'role'|'technology'|'culture'|'interview'|'recent-news';
  evidenceIds:string[];
  status:'source-linked';
}
export interface AgentPipelineStage {
  name:'company-research'|'evidence-verification'|'roadmap-strategy'|'assessment-writing'|'quality-review';
  status:'completed'|'failed';
  durationMs:number;
  summary:string;
}
export interface AgentPipelineTrace {
  manager:string;
  version:string;
  totalDurationMs:number;
  stages:AgentPipelineStage[];
}
export interface Research {
  narrative: string;
  sources: Source[];
  searchedAt: string;
  searchPerformed: boolean;
  citations?: { startIndex:number;endIndex:number;url:string;title:string }[];
  /** A source link is provider-supplied, NOT a guarantee that each claim is true. */
  verification?:'source-linked'|'limited-provider'|'demo'|'self-guided';
  agentVersion?:string;
  agentTrace?:AgentPipelineTrace;
  evidence?:ResearchEvidence[];
  findings?:ResearchFinding[];
  topics?:{topic:string;reason:string;evidenceIds:string[]}[];
  reportedQuestions?:{question:string;sourceUrl:string;evidenceId:string}[];
  unknowns?:string[];
  identityConfirmed?:boolean;
  identitySummary?:string;
}
export interface Feedback {
  score: number;
  verdict: string;
  strengths: string[];
  improvements: string[];
  betterAnswer: string;
  nextChallenge: string;
  source: "AI assessment" | "self-check";
}
export interface VoiceAttempt {
 id:string;
 mode:MockInterviewMode;
 questionId:string;
 prompt:string;
 answer:string;
 createdAt:string;
 score?:number;
 feedbackSummary?:string;
}
export type MockInterviewMode="technical"|"behavioral"|"ask"|"introduction"|"coding";
export interface MockInterviewSession {
 id:string;
 runId:string;
 mode:MockInterviewMode;
 planType?:"standard"|"cram";
 stageIndex?:number;
 startedAt:string;
 endedAt:string;
 status:"completed"|"interrupted";
 score?:number;
 feedbackSummary?:string;
}
/** User-owned preparation tracks. Never claim custom questions were reported by the employer. */
export interface PrepSection {
  id: string;
  title: string;
  description: string;
  questionIds: string[];
  kind: "practice" | "mock";
  minutes: number;
  createdAt: string;
}
export interface PrepWorkspace {
  id: string;
  profile: Profile;
  research: Research;
  data: GeneratedPack;
  createdAt: string;
  updatedAt: string;
  completed: Record<string,boolean>;
  bookmarks: Record<string,boolean>;
  answers: Record<string,string>;
  feedbacks: Record<string,Feedback>;
  voiceAttempts?: VoiceAttempt[];
  mockInterviewSessions?: MockInterviewSession[];
  companyInsightInteractions?: string[];
  communityInsightBookmarks?: string[];
  interviewChecklist?: Record<string,boolean>;
  sections?: PrepSection[];
  roadmaps?: Record<string, Roadmap>;
  activeRoadmapId?: string;
  quizAttempt?: { answers:Record<string,number>; score:number; finishedAt:string; elapsedSeconds:number };
}
export const initialProfile: Profile = {
  candidateName:"", company:"", role:"", roleFamily:"custom", questionStyle:"mixed", interviewStyle:"mixed", companyUrl:"", jobUrl:"", level:"Junior", stack:[],
  jobDescription:"", background:"", interviewDate:"", depth:"focused"
};
export const CATEGORIES: Category[] = ["technical", "behavioral", "coding", "system_design"];
export const categoryLabel: Record<Category,string> = {
  technical:"Technical",behavioral:"Behavioral",coding:"Coding",system_design:"System design"
};
export const STACK_SUGGESTIONS = ["React","TypeScript","JavaScript","C#",".NET","SQL","Python","Java","Node.js","AWS","Azure","Docker","Kubernetes","PostgreSQL","System Design","REST APIs","Angular","Go","MongoDB","Next.js"];
