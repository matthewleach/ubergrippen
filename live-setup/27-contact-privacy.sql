-- Contact info: hidden from other climbers unless they choose to show it. DRAFT: not yet run on the live project.
-- Back up first and try it on a copy.
alter table public.profiles add column if not exists show_email boolean not null default false;
alter table public.profiles add column if not exists show_phone boolean not null default false;
alter table public.profiles add column if not exists pw_is_phone boolean;   -- true while a Jüggerknots family still uses their phone number as their password

-- Other climbers read profile_cards, never profiles. Compare this with the current view first (Database -> Views) and keep any extra columns it has.
drop view if exists public.profile_cards;
create view public.profile_cards with (security_invoker = off, security_barrier = true) as
  select id, name, photo_url, home_gym, type,
         case when show_email then email end as email,
         case when show_phone and pw_is_phone is not true then phone end as phone
  from public.profiles;
revoke all on public.profile_cards from anon, public;
grant select on public.profile_cards to authenticated;

-- Check: people may only read their own row in profiles, and staff may read all. This lists the current rules:
select policyname, cmd, qual from pg_policies where schemaname = 'public' and tablename = 'profiles';
