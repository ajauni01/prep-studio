-- PrepCanvas v10 role-based access control.
-- Apply the matching versioned migration through Supabase CLI.
-- Set PREPCANVAS_ADMIN_USER_IDS to your verified Supabase auth.user UUID for the initial admin.
-- DB roles are only managed by privileged server-side service_role requests.
CREATE TABLE IF NOT EXISTS public.user_roles (
 user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
 role text NOT NULL DEFAULT 'user' CHECK(role IN ('admin','user')),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS user_roles_role_idx ON public.user_roles(role);
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.user_roles FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE ON public.user_roles TO service_role;
GRANT SELECT ON public.user_roles TO authenticated;
DROP POLICY IF EXISTS "Read own account role" ON public.user_roles;
CREATE POLICY "Read own account role" ON public.user_roles FOR SELECT TO authenticated
 USING (auth.uid()=user_id);
-- In particular, no INSERT/UPDATE/DELETE grants or policies exist for authenticated users.
-- Provision a regular user role after Auth creates an account. Keep any existing assignment on conflict.
CREATE OR REPLACE FUNCTION public.assign_default_account_role()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 INSERT INTO public.user_roles(user_id,role) VALUES(NEW.id,'user')
 ON CONFLICT (user_id) DO NOTHING;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.assign_default_account_role() FROM PUBLIC, anon, authenticated, service_role;
DROP TRIGGER IF EXISTS on_auth_user_created_assign_role ON auth.users;
CREATE TRIGGER on_auth_user_created_assign_role
 AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.assign_default_account_role();
-- Backfill existing accounts without overwriting any existing assignments.
INSERT INTO public.user_roles(user_id,role)
 SELECT id,'user' FROM auth.users ON CONFLICT (user_id) DO NOTHING;
-- Role assignment/revocation is performed only by the server service role.
-- Do not expose SUPABASE_SERVICE_ROLE_KEY in NEXT_PUBLIC_* variables.
