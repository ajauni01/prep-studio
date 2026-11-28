# Prep Studio v10 — Admin & Regular User Roles

This release adds role-based access control (RBAC) to the existing Supabase Google OAuth and email-magic-link accounts.

## Access model

| Action | User | Admin |
| --- | --- | --- |
| Sign in and manage their own workspaces | Yes | Yes |
| Use roadmap, interview, coding practice | Yes, subject to normal access rules | Yes, subject to normal access rules |
| View/change another account's role | No | Yes, except their own and bootstrap administrators |
| View another person's private workspaces | No | No (RLS still isolates workspaces) |

All newly registered accounts start as `user`. Access checks are made using verified Supabase access tokens and a **server-owned database role**. Client-side claims or user-editable metadata never grant admin privileges.

## Required deployment steps

1. Configure `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and **server-only** `SUPABASE_SECRET_KEY` in Vercel. Never expose the service-role key through `NEXT_PUBLIC_*`.
2. Apply the versioned migrations in `supabase/migrations`. Existing user accounts are automatically backfilled with `user`.
3. Sign in normally and copy **your Supabase Auth user UUID** from Dashboard > Authentication > Users. Configure `PREP_STUDIO_ADMIN_USER_IDS=<your-uuid>` on Vercel and redeploy. This bootstraps your first administrator without allowing self-promotion.
4. Sign in as that administrator and open `/admin/users` to grant/revoke another account's admin access.
5. Test two separate accounts on a live Supabase project: regular-user admin API denial; admin role promotion and immediate revocation; and a regular user's inability to modify `public.user_roles` via the public Supabase client.

## Security rules

- All `/api/admin/*` handlers reverify the bearer token and server role on **every** request. A revoked admin role therefore loses API privileges without waiting for a token refresh.
- Only the server's Supabase service role can insert/update/delete `public.user_roles`. Authenticated clients may read only their own row via RLS.
- Bootstrap administrators (from `PREP_STUDIO_ADMIN_USER_IDS`) cannot be demoted from the UI. The hosting operator must remove an ID from the environment variable to revoke bootstrap access.
- Administrators cannot alter their own role via `/admin/users`, preventing accidental self-lockout.
- The UI hides admin tools from regular users, but it is the backend checks that provide the actual security boundary.

## Endpoints

- `GET /api/auth/role`: returns `guest`, `user`, or `admin` for the verified account.
- `GET /api/admin/access`: compatible administrator check for existing clients.
- `GET /api/admin/users?page=N`: paginated administrator-only list.
- `PATCH /api/admin/users/:uuid`: administrator-only update with `{"role":"admin"}` or `{"role":"user"}`.

**Testing status:** Source-level tests pass. A full production build and live Supabase Auth/RLS integration test have not yet been executed in an authenticated deployment.
