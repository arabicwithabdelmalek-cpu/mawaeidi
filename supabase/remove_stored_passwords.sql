-- مواعيدي: إيقاف تخزين كلمات مرور المستخدمين نهائيًا.
-- Mawaeidi: stop storing users' passwords anywhere the administrator can read them.
--
-- Run in Supabase → SQL Editor. The two parts can be run separately.
--
-- PART 1 (safe, reversible): closes access right away. After it, no one — including
-- the admin page — can read a stored password. The rows still exist, so this can be
-- undone by re-running the old managed_account_credentials.sql from git history.
--
-- PART 2 (permanent): deletes the stored passwords and the tables that held them.
-- There is no undo. Run it once you are happy with Part 1 (e.g. after a day).
--
-- Not touched: Supabase Auth itself (sign-in, "forgot password", admin password reset
-- through the mawaeidi-admin-accounts function) and password_change_events (stores
-- only WHEN a user changed their password, never the password).

-- ===================== PART 1: close access =====================
begin;

-- Safe to run more than once.
do $$
begin
  if to_regprocedure('public.mawaeidi_admin_credentials(text,uuid,text,text,text)') is not null then
    revoke all on function public.mawaeidi_admin_credentials(text,uuid,text,text,text)
      from public, anon, authenticated;
    drop function public.mawaeidi_admin_credentials(text,uuid,text,text,text);
  end if;
  -- Browser-encrypted vault (older approach, no longer used by the site).
  if to_regclass('public.mawaeidi_admin_vault_entries') is not null then
    revoke all on public.mawaeidi_admin_vault_entries from public, anon, authenticated;
  end if;
  if to_regclass('public.mawaeidi_admin_vault_config') is not null then
    revoke all on public.mawaeidi_admin_vault_config from public, anon, authenticated;
  end if;
end $$;

commit;

-- ===================== PART 2: delete permanently =====================
-- Uncomment and run when ready. Deleting rows from private.mawaeidi_admin_password_entries
-- fires its trigger, which removes each matching secret from vault.secrets.
--
-- begin;
-- delete from private.mawaeidi_admin_password_entries;
-- drop table if exists private.mawaeidi_admin_password_entries;
-- drop function if exists private.mawaeidi_remove_password_secret();
-- drop table if exists public.mawaeidi_admin_vault_entries;
-- drop table if exists public.mawaeidi_admin_vault_config;
-- commit;
--
-- Check afterwards (all three should be null):
-- select to_regclass('private.mawaeidi_admin_password_entries'),
--        to_regclass('public.mawaeidi_admin_vault_entries'),
--        to_regclass('public.mawaeidi_admin_vault_config');
