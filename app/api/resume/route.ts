import { authorize, respondError } from '@/lib/server';
import { createSupabaseUserClient, getAuthenticatedUser, isAccountUuid } from '@/lib/supabase-server';

export const runtime = 'nodejs';
export const maxDuration = 45;

const MAX_FILE = 3 * 1024 * 1024;
const MAX_TEXT = 4500;
const BUCKET = 'Resume';
const MIME_TYPES = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  txt: 'text/plain',
  md: 'text/markdown',
} as const;
const NO_STORE = { 'Cache-Control': 'private, no-store' };
const unreadable = 'Could not read this résumé. Try a text-based PDF, DOCX, TXT or Markdown file.';

/**
 * Resolve the current account's single résumé object for a workspace.
 * Keep the user's token on storage requests so bucket policies still enforce access.
 */
async function resumeStorage(request: Request, workspaceId: string | null) {
  const user = await getAuthenticatedUser(request);
  const client = user && createSupabaseUserClient(request);
  if (!client) return respondError('Sign in to manage your mock interview résumé.', 401);
  if (!workspaceId || !isAccountUuid(workspaceId)) return respondError('Invalid workspace ID.', 400);

  return {
    bucket: client.storage.from(BUCKET),
    path: `${user.id.toLowerCase()}/${workspaceId.toLowerCase()}/resume`,
  };
}

/** Read supported documents as plain text and return a bounded excerpt with its original character count. */
async function extractResume(buffer: Buffer, mime: string) {
  let text: string;
  try {
    if (mime === MIME_TYPES.pdf) {
      if (buffer.subarray(0, 5).toString() !== '%PDF-') return respondError('The file is not a valid PDF.', 415);
      const pdf = (await import('pdf-parse')).default;
      text = (await pdf(Uint8Array.from(buffer))).text;
    } else if (mime === MIME_TYPES.docx) {
      if (buffer[0] !== 0x50 || buffer[1] !== 0x4b) return respondError('The file is not a valid DOCX.', 415);
      const mammoth = await import('mammoth');
      text = (await mammoth.extractRawText({ buffer })).value;
    } else {
      text = new TextDecoder().decode(buffer);
    }
  } catch {
    return respondError(unreadable, 422);
  }

  // Normalize whitespace for downstream prompts while keeping paragraph breaks.
  const clean = text.replace(/\u0000/g, '').replace(/\r\n/g, '\n').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  if (clean.length < 30) return respondError('Could not extract enough résumé text. If it is a scanned PDF, paste résumé highlights manually.', 422);
  return { text: clean.slice(0, MAX_TEXT), characters: clean.length, truncated: clean.length > MAX_TEXT };
}

/**
 * Extract résumé text from an upload. A workspace ID also saves or replaces the private original.
 * Reject unreadable files before attempting to replace an existing résumé.
 */
export async function POST(req: Request) {
  const workspaceId = new URL(req.url).searchParams.get('workspaceId');
  // Extraction-only requests use the existing access gate. Saved résumés require an account.
  if (workspaceId === null) {
    const auth = await authorize(req);
    if (!auth.ok) return respondError(auth.message, auth.status);
  }
  const storage = workspaceId === null ? null : await resumeStorage(req, workspaceId);
  if (storage instanceof Response) return storage;
  if (Number(req.headers.get('content-length') || 0) > MAX_FILE + 100000) return respondError('Résumé file must be 3 MB or smaller.', 413);

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return respondError('Upload a PDF, DOCX, TXT or Markdown file.', 400);
  }
  const file = form.get('resume');
  if (!(file instanceof File)) return respondError('No résumé file was selected.', 400);
  if (file.size === 0 || file.size > MAX_FILE) return respondError('Résumé file must be between 1 byte and 3 MB.', 413);
  const extension = file.name.toLowerCase().split('.').at(-1);
  if (!extension || !Object.hasOwn(MIME_TYPES, extension)) return respondError('Accepted formats are PDF, DOCX, TXT and Markdown.', 415);

  const mime = MIME_TYPES[extension as keyof typeof MIME_TYPES];
  const buffer = Buffer.from(await file.arrayBuffer());
  const result = await extractResume(buffer, mime);
  if (result instanceof Response) return result;

  if (storage) {
    const { error } = await storage.bucket.upload(storage.path, buffer, {
      contentType: mime,
      upsert: true,
      cacheControl: '0',
    });
    if (error) return respondError('Could not save your résumé. Please try again.', 502);
  }
  return Response.json(result, { headers: NO_STORE });
}

/** Return the extracted text for the caller's saved résumé, or an empty excerpt if none was saved. */
export async function GET(req: Request) {
  const storage = await resumeStorage(req, new URL(req.url).searchParams.get('workspaceId'));
  if (storage instanceof Response) return storage;

  const { data, error } = await storage.bucket.download(storage.path, {}, {
    cache: 'no-store',
    signal: AbortSignal.timeout(12000),
  });
  if (error) {
    if (error.statusCode === 'NoSuchKey' || error.message === 'Object not found') {
      return Response.json({ text: '', characters: 0, truncated: false }, { headers: NO_STORE });
    }
    return respondError('Could not load your saved résumé. Please try again.', 502);
  }
  const mime = data.type.split(';', 1)[0];
  if (data.size > MAX_FILE || !Object.values<string>(MIME_TYPES).includes(mime)) return respondError(unreadable, 422);
  const result = await extractResume(Buffer.from(await data.arrayBuffer()), mime);
  if (result instanceof Response) return result;
  return Response.json(result, { headers: NO_STORE });
}

/** Remove the caller's workspace résumé from private storage and return an empty success response. */
export async function DELETE(req: Request) {
  const storage = await resumeStorage(req, new URL(req.url).searchParams.get('workspaceId'));
  if (storage instanceof Response) return storage;

  const { error } = await storage.bucket.remove([storage.path]);
  if (error) return respondError('Could not remove your résumé. Please try again.', 502);
  return new Response(null, { status: 204, headers: NO_STORE });
}
