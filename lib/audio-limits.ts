// Reserve space for multipart metadata under Vercel's default request limit.
export const MAX_AUDIO_UPLOAD_BYTES = 4 * 1024 * 1024;
export const AUDIO_UPLOAD_TOO_LARGE = 'Recording is too large. The maximum is 4 MiB.';
