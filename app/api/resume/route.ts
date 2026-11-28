import {authorize,respondError} from '@/lib/server';
export const runtime='nodejs';
export const maxDuration=45;
const MAX_FILE=3*1024*1024;
const MAX_TEXT=4500;
/** Extract text only. Never store or log the raw uploaded file; caller elects to save its text in a workspace. */
export async function POST(req:Request){
 const auth=await authorize(req);if(!auth.ok)return respondError(auth.message,auth.status);
 if(Number(req.headers.get('content-length')||0)>MAX_FILE+100000)return respondError('Resume file must be 3 MB or smaller.',413);
 let form:FormData;
 try{form=await req.formData();}catch{return respondError('Upload a .pdf, .docx, .txt or .md file.',400);}
 const file=form.get('resume');
 if(!(file instanceof File))return respondError('No résumé file was selected.',400);
 if(file.size===0||file.size>MAX_FILE)return respondError('Resume file must be between 1 byte and 3 MB.',413);
 const extension=file.name.toLowerCase().split('.').at(-1);
 if(!['pdf','docx','txt','md'].includes(extension||''))return respondError('Accepted formats: PDF, DOCX, TXT and Markdown.',415);
 try{
  const buffer=Buffer.from(await file.arrayBuffer());
  let text='';
  if(extension==='pdf'){
   if(buffer.subarray(0,5).toString()!=='%PDF-')return respondError('The file is not a valid PDF.',415);
   const pdf= (await import('pdf-parse')).default;
   text=(await pdf(buffer)).text;
  }else if(extension==='docx'){
   if(buffer[0]!==0x50||buffer[1]!==0x4b)return respondError('The file is not a valid DOCX.',415);
   const mammoth=await import('mammoth');
   text=(await mammoth.extractRawText({buffer})).value;
  }else{
   text=new TextDecoder('utf-8',{fatal:false}).decode(buffer);
  }
  const clean=text.replace(/\u0000/g,'').replace(/\r\n/g,'\n').replace(/[ \t]+/g,' ').replace(/\n{3,}/g,'\n\n').trim();
  if(clean.length<30)return respondError('Could not extract enough résumé text. If it is a scanned PDF, paste résumé highlights manually.',422);
  return Response.json({text:clean.slice(0,MAX_TEXT),characters:clean.length,truncated:clean.length>MAX_TEXT},{headers:{'Cache-Control':'no-store'}});
 }catch{return respondError('Could not read this résumé. Please try a text-based PDF, DOCX or TXT file, or paste your experience.',422);}
}
