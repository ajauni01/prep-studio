import { authorize, checkLimit, respondError } from '@/lib/server';
import { AUDIO_UPLOAD_TOO_LARGE, MAX_AUDIO_UPLOAD_BYTES } from '@/lib/audio-limits';

export const runtime='nodejs';
export const maxDuration=65;
const supported=/^(audio\/(webm|ogg|mp4|mpeg|mp3|wav|x-wav|flac)|video\/webm)(;.*)?$/i;

/** Transcribe a validated recording for an authorized caller without storing the upload in Prep Studio. */
export async function POST(request:Request){
 const auth=await authorize(request);
 if(!auth.ok)return respondError(auth.message,auth.status);
 if(!process.env.OPENAI_API_KEY&&!process.env.GROQ_API_KEY)return respondError('Voice transcription needs GROQ_API_KEY or OPENAI_API_KEY.',503);
 // Check the multipart request size early, then check the recording itself once parsed.
 const headerBytes=Number(request.headers.get('content-length')||0);
 if(headerBytes>MAX_AUDIO_UPLOAD_BYTES+20000)return respondError(AUDIO_UPLOAD_TOO_LARGE,413);
 let form:FormData;
 try{form=await request.formData();}catch{return respondError('Invalid audio upload.');}
 const audio=form.get('audio');
 if(!(audio instanceof File)||audio.size===0)return respondError('No audio recording was provided.');
 if(audio.size>MAX_AUDIO_UPLOAD_BYTES)return respondError(AUDIO_UPLOAD_TOO_LARGE,413);
 if(!supported.test(audio.type))return respondError('Unsupported audio format. Record using WebM, MP4, OGG, WAV, or MP3.');
 if(!await checkLimit(auth.identifier,'audio',request))return respondError('Daily voice transcription limit reached.',429);
 // Both providers accept multipart transcription requests with a model and a named audio file.
 const body=new FormData();
 body.append('model',process.env.OPENAI_API_KEY?(process.env.OPENAI_TRANSCRIPTION_MODEL||'gpt-4o-mini-transcribe'):(process.env.GROQ_TRANSCRIPTION_MODEL||'whisper-large-v3-turbo'));
 const extension=audio.type.includes('mp4')?'mp4':audio.type.includes('ogg')?'ogg':audio.type.includes('wav')?'wav':audio.type.includes('mpeg')?'mp3':'webm';
 body.append('file',audio,`interview-answer.${extension}`);
 try{
  const response=await fetch(process.env.OPENAI_API_KEY?'https://api.openai.com/v1/audio/transcriptions':'https://api.groq.com/openai/v1/audio/transcriptions',{
   method:'POST',headers:{Authorization:`Bearer ${process.env.OPENAI_API_KEY||process.env.GROQ_API_KEY}`},
   body,cache:'no-store',signal:AbortSignal.timeout(56000)
  });
  if(!response.ok)return respondError(`Transcription provider could not complete the request (HTTP ${response.status}).`,502);
  const result=await response.json() as {text?:string};
  if(typeof result.text!=='string'||!result.text.trim()){return respondError('No speech detected. Try speaking clearly and recording again.',422);}
  return Response.json({text:result.text.slice(0,10000)},{headers:{'Cache-Control':'no-store'}});
 }catch{return respondError('Transcription service is unavailable. You can type your answer instead.',502);}
}
