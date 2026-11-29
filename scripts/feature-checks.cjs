const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
// Open a tracked source file using a path relative to the repository root.
const file=p=>fs.readFileSync(path.join(root,p),'utf8');
// Assert that each feature contract is still present and identify its source file if it is missing.
const check=(path,snippets)=>{const src=file(path);for(const word of snippets)assert(src.includes(word),`${path}: missing ${word}`);};
check('components/PrepPlanBuilder.tsx',['Save round','Generate questions','Timed mock','questions:[...w.data.questions,q]','Time left','YOUR MOCK REVIEW']);
check('components/CodingStudio.tsx',['rride-topic-builder','/api/code/challenge','pro:custom-tickets','LiveCodingCoach','Submit tests','Run code']);
check('app/api/code/challenge/route.ts',['authorize(request)','checkLimit(auth.identifier,\'feedback\',request)','sampleOutput','Run code']);
check('app/api/code/run/route.ts',["body.taskId==='freeform'&&mode==='custom'", "if(!task)return respondError('AI-generated tickets support Run code only"]);
check('components/LiveCodingCoach.tsx',['AudioContext','getUserMedia','new WebSocket','contextUpdate','getChannelData','realtimeInput','mute']);
check('app/api/voice/live-token/route.ts',['authorize(request)',"checkLimit(auth.identifier,'audio',request)",'auth_tokens','uses:1','liveConnectConstraints']);
check('components/VoiceInterview.tsx',['LiveCodingCoach','Live interviewer conversation']);
check('components/VoiceInterview.tsx',['reviewLiveSession','mockInterviewSessions','feedbackSummary']);
check('components/VoiceInterview.tsx',['Start full mock','Round-by-round results','resumableMockRun','stageIndex']);
check('components/LiveCodingCoach.tsx',['onSessionEnd','sessionRef','stop(\'completed\')']);
check('components/Studio.tsx',['onClickCapture={trackCompanyInsight}','companyInsightInteractions']);
check('app/api/questions/expand/route.ts',["confidence:'role-aligned practice'",'Never present invented interview questions']);
check('lib/tavily-research.ts',['search_depth','include_answer: false','auditTavilyCompanySources']);
check('app/api/generate/route.ts',['writeCompactPack','limitedPack: true']);
console.log('PASS: custom builder, topic coding, Gemini Live, and low-cost provider integration.');
