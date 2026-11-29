'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const Module = require('node:module');
const path = require('node:path');
const ts = require('typescript');

const alice = '00000000-0000-4000-a000-000000000001';
const bob = '00000000-0000-4000-a000-000000000002';
const workspace = '12345678-1234-4abc-a123-123456789abc';
const sample = 'Synthetic résumé for a mock interview about data engineering and reliability.';
const noResume = { text: '', characters: 0, truncated: false };

// Load the real résumé route with isolated in-memory authorization and Storage dependencies.
function routeWithMocks() {
  const objects = new Map();
  const calls = [];
  const client = { fail: false, blocked: false };
  // Use the fixture’s bearer value to select one of the two test accounts.
  const identityFor = request => request.headers.get('Authorization')?.slice('Bearer '.length);
  const storageError = { data: null, error: { status: 503, statusCode: '503', message: 'Internal storage error' } };
  const dependencies = {
    '@/lib/server': {
      // Model pilot eligibility and the separate local text extraction path.
      authorize: async request => {
        const identity = identityFor(request);
        if (identity === 'dev') return { ok: true, identifier: 'dev:local' };
        if (client.blocked && identity === alice) return { ok: false, status: 403, message: 'Pilot access is unavailable' };
        if (identity === alice || identity === bob) return { ok: true, identifier: `user:${identity}` };
        return { ok: false, status: 401, message: 'Please sign in' };
      },
      // Return the usual JSON error envelope without loading unrelated server services.
      respondError: (message, status) => Response.json({ error: message }, { status }),
    },
    '@/lib/supabase-server': {
      // Keep fixture account ID validation compatible with the route helper.
      isAccountUuid: value => /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value),
      // Return a signed-in identity only for the configured fixture accounts.
      getAuthenticatedUser: async request => {
        const id = identityFor(request);
        return [alice, bob].includes(id) ? { id } : null;
      },
      // Enforce account-scoped object paths through a Storage client tied to the test caller.
      createSupabaseUserClient: request => {
        const identity = identityFor(request);
        assert([alice, bob].includes(identity), 'Storage uses a signed-in caller');
        // Check that every Storage operation targets the designated résumé bucket.
        return { storage: { from: bucket => {
          assert.equal(bucket, 'Resume');
          return {
            // Record an upload, assert replacement is enabled, and store the bytes with their content type.
            async upload(objectPath, bytes, options) {
              calls.push('upload');
              assert.equal(objectPath, `${identity}/${workspace}/resume`);
              assert.equal(options.upsert, true);
              if (client.fail) return storageError;
              objects.set(objectPath, new Blob([bytes], { type: options.contentType }));
              return { data: { path: objectPath }, error: null };
            },
            // Return a stored object or model the missing-object response from Supabase.
            async download(objectPath) {
              calls.push('download');
              assert.equal(objectPath, `${identity}/${workspace}/resume`);
              if (client.fail) return storageError;
              const data = objects.get(objectPath);
              return data ? { data, error: null } : {
                data: null,
                error: { status: 400, statusCode: '404', message: 'Object not found' },
              };
            },
            // Remove only objects at the caller’s workspace path and allow repeated removal requests.
            async remove(objectPaths) {
              calls.push('remove');
              assert.deepEqual(objectPaths, [`${identity}/${workspace}/resume`]);
              if (client.fail) return storageError;
              for (const objectPath of objectPaths) objects.delete(objectPath);
              return { data: [], error: null };
            },
          };
        } } };
      },
    },
  };

  const filename = path.join(__dirname, '../app/api/resume/route.ts');
  const compiled = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    fileName: filename,
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true },
  }).outputText;
  const route = new Module(filename, module);
  route.filename = filename;
  route.paths = module.paths;
  // Use the local fixtures for authorization and Storage while leaving the parsing libraries real.
  route.require = name => dependencies[name] ?? require(name);
  route._compile(compiled, filename);
  return { ...route.exports, objects, calls, client };
}

// Create a Request with optional caller identity, workspace scope, and multipart file data.
function request(method, { identity = alice, workspaceId = workspace, file } = {}) {
  const url = new URL('https://prep-studio.test/api/resume');
  if (workspaceId !== null) url.searchParams.set('workspaceId', workspaceId);
  const headers = new Headers();
  if (identity) headers.set('Authorization', `Bearer ${identity}`);
  const body = method === 'POST' ? new FormData() : undefined;
  if (file && body) body.set('resume', file);
  return new Request(url, { method, headers, body });
}

// Build a minimal text PDF with byte offsets so the test exercises the real PDF parser.
function textPdf(text) {
  const stream = `BT /F1 12 Tf 54 700 Td (${text}) Tj ET\n`;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}endstream`,
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = ['0000000000 65535 f \n'];
  for (const [index, object] of objects.entries()) {
    offsets.push(`${String(Buffer.byteLength(pdf)).padStart(10, '0')} 00000 n \n`);
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  }
  const xref = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${offsets.length}\n${offsets.join('')}trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new File([pdf], 'resume.pdf', { type: 'application/pdf' });
}

// Verify extraction and account isolation, then check that failed operations leave files intact.
async function main() {
  const { POST, GET, DELETE, objects, calls, client } = routeWithMocks();
  const textFile = new File([sample], 'application.TXT', { type: 'application/octet-stream' });
  const extracted = { text: sample, characters: sample.length, truncated: false };

  const legacy = await POST(request('POST', { identity: 'dev', workspaceId: null, file: textFile }));
  assert.equal(legacy.status, 200);
  assert.deepEqual(await legacy.json(), extracted);
  assert.equal(calls.length, 0);

  assert.equal((await POST(request('POST', { identity: null, file: textFile }))).status, 401);
  assert.equal((await POST(request('POST', { identity: 'dev', file: textFile }))).status, 401);
  assert.equal((await POST(request('POST', { workspaceId: '../another-user', file: textFile }))).status, 400);
  assert.equal((await POST(request('POST'))).status, 400);
  assert.equal((await POST(request('POST', { file: new File([sample], 'resume.exe') }))).status, 415);
  assert.equal((await POST(request('POST', { file: new File([sample], 'resume.pdf') }))).status, 415);
  assert.equal((await POST(request('POST', { file: new File(['Too short'], 'resume.txt') }))).status, 422);
  const tooLarge = new File([Buffer.alloc(3 * 1024 * 1024 + 1)], 'large.txt');
  assert.equal((await POST(request('POST', { file: tooLarge }))).status, 413);
  assert.equal(calls.length, 0, 'Rejected requests must not access the bucket');

  const uploaded = await POST(request('POST', { file: textFile, workspaceId: workspace.toUpperCase() }));
  assert.equal(uploaded.status, 200);
  assert.match(uploaded.headers.get('Cache-Control'), /no-store/);
  assert.deepEqual(await uploaded.json(), extracted);
  const stored = objects.get(`${alice}/${workspace}/resume`);
  assert.equal(stored.type, 'text/plain');
  assert.equal(await stored.text(), sample);

  const downloaded = await GET(request('GET'));
  assert.equal(downloaded.status, 200);
  assert.match(downloaded.headers.get('Cache-Control'), /no-store/);
  assert.deepEqual(await downloaded.json(), extracted);
  assert.equal((await GET(request('GET', { identity: null }))).status, 401);
  assert.equal((await DELETE(request('DELETE', { identity: null }))).status, 401);
  assert.deepEqual(await (await GET(request('GET', { identity: bob }))).json(), noResume);
  assert((await DELETE(request('DELETE', { identity: bob }))).ok);
  assert.equal(objects.size, 1, 'Another account cannot delete the existing object');

  const pdfText = 'Synthetic resume for a mock interview about data engineering and reliability.';
  const extractedPdf = { text: pdfText, characters: pdfText.length, truncated: false };
  const pdfUpload = await POST(request('POST', { file: textPdf(pdfText) }));
  assert.equal(pdfUpload.status, 200);
  assert.deepEqual(await pdfUpload.json(), extractedPdf);
  assert.equal(objects.get(`${alice}/${workspace}/resume`).type, 'application/pdf');
  const pdfDownload = await GET(request('GET'));
  assert.equal(pdfDownload.status, 200);
  assert.deepEqual(await pdfDownload.json(), extractedPdf);

  const replacement = `# Example background\n\n${sample.repeat(65)}`;
  const replacementResult = await POST(request('POST', { file: new File([replacement], 'resume.md') }));
  assert.equal(replacementResult.status, 200);
  assert.deepEqual(await replacementResult.json(), {
    text: replacement.slice(0, 4500), characters: replacement.length, truncated: true,
  });
  assert.equal(objects.size, 1, 'Replacement uses the same object');
  assert.equal(objects.get(`${alice}/${workspace}/resume`).type, 'text/markdown');

  client.fail = true;
  assert.equal((await POST(request('POST', { file: textFile }))).status, 502);
  assert.equal((await GET(request('GET'))).status, 502);
  assert.equal((await DELETE(request('DELETE'))).status, 502);
  assert.equal(objects.size, 1);
  client.fail = false;

  client.blocked = true;
  assert.equal((await POST(request('POST', { workspaceId: null, file: textFile }))).status, 403);
  assert((await GET(request('GET'))).ok, 'Signed-in users can read saved context without AI access');
  assert((await POST(request('POST', { file: textFile }))).ok, 'Signed-in users can save a résumé without AI access');
  assert((await DELETE(request('DELETE'))).ok, 'Signed-in users can remove a résumé without AI access');
  client.blocked = false;
  assert((await DELETE(request('DELETE'))).ok, 'Deletion is safe to retry');
  assert.deepEqual(await (await GET(request('GET'))).json(), noResume);
  assert.equal(objects.size, 0);
  console.log('PASS: résumé validation, extract-only setup, private storage context, replacement and removal.');
}

main().catch(error => { console.error(error); process.exitCode = 1; });
