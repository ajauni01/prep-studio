# Prep Studio admin dashboard

Users sign in from Prep Studio using the configured email link or Google option. After Supabase confirms the session, Prep Studio routes regular users to the workspace and administrators to `/admin`. Administrators can return to the workspace and reopen the dashboard from Settings.

| Action | User | Admin | Super admin |
| --- | --- | --- | --- |
| Manage their own workspace | Yes | Yes | Yes |
| View the account directory and sign-in analytics |  | Yes | Yes |
| Grant or revoke admin access for an existing account |  |  | Yes |

## Setup

1. Apply the migrations in `supabase/migrations`, including `20261128000100_admin_dashboard.sql`. The existing `user_roles` table stores delegated roles.
2. Set `PREP_STUDIO_SUPER_ADMIN_EMAIL` to the intended account email and `SUPABASE_SECRET_KEY` to the project's secret key. Use server-only environment variables in Vercel for a deployed app, or `.env.local` for local development. Also set the Supabase URL and publishable key described in the [hosted setup guide](README.md#hosted-setup).
3. Redeploy or restart the app. Sign in with the configured email using a Supabase email link or Google. The server verifies the current Supabase account, email confirmation and sign-in method before granting super-admin access.
4. In **Users**, search for an account that already exists and select **Make admin**. Select **Revoke admin** to return it to the regular user role.

The dashboard reports registrations, each account's latest successful sign-in, and aggregate account activity. The last sign-in time is recorded by Supabase Auth. The dashboard SQL function returns these fields and counts to the server's service role.

Every admin API checks the current role. Regular users can read their own role through row-level security. The super-admin account and legacy bootstrap IDs configured through `PREP_STUDIO_ADMIN_USER_IDS` are protected from dashboard role changes.
