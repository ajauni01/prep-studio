-- Keep the existing hosted bucket and its objects while enforcing upload limits.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('Resume', 'Resume', false, 3145728, array[
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
  'text/markdown'
])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Each signed-in account can manage the résumé in its own workspace folder.
drop policy if exists "Read own workspace resumes" on storage.objects;
create policy "Read own workspace resumes" on storage.objects for select to authenticated
using (
  bucket_id = 'Resume'
  and (select auth.jwt()->>'is_anonymous') is distinct from 'true'
  and (storage.foldername(name))[1] = (select auth.uid()::text)
);

drop policy if exists "Upload own workspace resumes" on storage.objects;
create policy "Upload own workspace resumes" on storage.objects for insert to authenticated
with check (
  bucket_id = 'Resume'
  and (select auth.jwt()->>'is_anonymous') is distinct from 'true'
  and (storage.foldername(name))[1] = (select auth.uid()::text)
  and name ~ '^[^/]+/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/resume$'
);

drop policy if exists "Replace own workspace resumes" on storage.objects;
create policy "Replace own workspace resumes" on storage.objects for update to authenticated
using (
  bucket_id = 'Resume'
  and (select auth.jwt()->>'is_anonymous') is distinct from 'true'
  and (storage.foldername(name))[1] = (select auth.uid()::text)
)
with check (
  bucket_id = 'Resume'
  and (select auth.jwt()->>'is_anonymous') is distinct from 'true'
  and (storage.foldername(name))[1] = (select auth.uid()::text)
  and name ~ '^[^/]+/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/resume$'
);

drop policy if exists "Delete own workspace resumes" on storage.objects;
create policy "Delete own workspace resumes" on storage.objects for delete to authenticated
using (
  bucket_id = 'Resume'
  and (select auth.jwt()->>'is_anonymous') is distinct from 'true'
  and (storage.foldername(name))[1] = (select auth.uid()::text)
);
