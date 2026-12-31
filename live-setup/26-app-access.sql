-- App access: who can use the season and paid apps. DRAFT: not yet run on the live UG-Apps project.
-- Back up first (SETUP-GUIDE, section 5) and try it on a copy. Safe to run twice.

alter table public.apps add column if not exists access_type text not null default 'free' check (access_type in ('free','season','paid'));
alter table public.apps add column if not exists season_name text;
alter table public.apps add column if not exists season_end date;

create table if not exists public.app_access (
  user_id uuid not null references public.profiles(id) on delete cascade,
  app_key text not null,                       -- 'juggerknot', 'league', 'mile-high' (one key for both crags)
  status text not null default 'on' check (status in ('on','off')),
  expires_on date,                             -- only for a person's own end date; empty = they follow apps.season_end
  adult boolean not null default true,         -- League only
  youth int not null default 0 check (youth between 0 and 20),
  updated_by uuid, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  primary key (user_id, app_key));

create table if not exists public.access_invites (
  email text not null check (email = lower(email)), app_key text not null, expires_on date,
  adult boolean not null default true, youth int not null default 0, updated_by uuid,
  created_at timestamptz not null default now(), primary key (email, app_key));

create or replace function public.ug_type() returns text language sql stable security definer set search_path = '' as
$$ select type from public.profiles where id = auth.uid() $$;

-- The same rule as assets/ug-access.js. Pass the app's id: Jüggerknots ends on a different day at each crag.
create or replace function public.ug_has_access(p_app text) returns boolean language sql stable security definer set search_path = '' as $$
  select case
    when auth.uid() is null then false
    when public.ug_type() in ('Admin','Manager','Setter','Staff') then true
    when a.access_type = 'free' then true
    when x.user_id is null or x.status <> 'on' then false
    else coalesce(x.expires_on, a.season_end, 'infinity'::date) >= (now() at time zone 'America/Denver')::date
  end
  from (select access_type, season_end from public.apps where id = p_app or regexp_replace(id, '-(cr|den)$', '') = p_app order by (id = p_app) desc, id limit 1) a
  left join public.app_access x on x.user_id = auth.uid() and x.app_key = regexp_replace(p_app, '-(cr|den)$', '') $$;

alter table public.app_access enable row level security;
alter table public.access_invites enable row level security;
grant select, insert, update, delete on public.app_access, public.access_invites to authenticated;
drop policy if exists "see own access" on public.app_access;
create policy "see own access" on public.app_access for select to authenticated using (user_id = auth.uid() or public.ug_type() in ('Admin','Manager','Staff'));
drop policy if exists "staff manage access" on public.app_access;
create policy "staff manage access" on public.app_access for all to authenticated using (public.ug_type() in ('Admin','Manager','Staff')) with check (public.ug_type() in ('Admin','Manager','Staff'));
drop policy if exists "staff manage invites" on public.access_invites;
create policy "staff manage invites" on public.access_invites for all to authenticated using (public.ug_type() in ('Admin','Manager','Staff')) with check (public.ug_type() in ('Admin','Manager','Staff'));

-- Access given to an email starts when that person's profile is created.
-- Check first that emails are confirmed or trusted: "Confirm email" is off today, so anyone could sign up with a paid person's address.
create or replace function public.ug_claim_access() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.app_access (user_id, app_key, expires_on, adult, youth, updated_by)
    select new.id, app_key, expires_on, adult, youth, updated_by from public.access_invites where email = lower(new.email)
    on conflict do nothing;
  delete from public.access_invites where email = lower(new.email);
  return new;
end $$;
drop trigger if exists ug_claim_access on public.profiles;
create trigger ug_claim_access after insert on public.profiles for each row execute function public.ug_claim_access();

-- The Member category is now Climber, and it's the default for everyone who joins.
-- Look first: if profiles.type has a check constraint or is an enum, allow 'Climber' there before running this,
-- and make sure the function that creates a profile at sign-up always uses 'Climber' (never a type sent by the browser).
update public.profiles set type = 'Climber' where type = 'Member';
update public.app_type_roles set type = 'Climber' where type = 'Member';
alter table public.profiles alter column type set default 'Climber';

-- Starting settings. Only fills in what isn't set yet, so running it again won't undo later changes.
update public.apps set access_type = 'season', season_name = '2026–27', season_end = '2027-05-16' where id = 'juggerknot-cr' and season_end is null;
update public.apps set access_type = 'season', season_name = '2026–27', season_end = '2027-05-17' where id = 'juggerknot-den' and season_end is null;
update public.apps set access_type = 'paid' where id in ('league','league-den','mile-high') and access_type = 'free';
update public.apps set season_name = 'Winter League 2027', season_end = '2027-04-12' where id in ('league','league-den') and season_end is null;
update public.apps set season_end = '2027-12-31' where id = 'mile-high' and season_end is null;   -- placeholder: confirm with Matt
insert into public.app_access (user_id, app_key, status)
  -- only families who have climbers in it
  select id, 'juggerknot', 'on' from public.profiles where id in (select owner_id from juggerknot_cr.climbers union select owner_id from juggerknot_den.climbers) on conflict do nothing;

-- Jüggerknots: after access ends, families can read but not change anything. These add to the existing rules.
do $$ declare s text; t text; c text; begin
  foreach s in array array['juggerknot_cr','juggerknot_den'] loop foreach t in array array['climbers','scores','schools'] loop
    foreach c in array array['insert','update','delete'] loop
      execute format('drop policy if exists %I on %I.%I', 'needs access '||c, s, t);
      execute format('create policy %I on %I.%I as restrictive for %s to authenticated %s', 'needs access '||c, s, t, c,
        case c when 'insert' then format('with check (%I.is_admin() or public.ug_has_access(%L))', s, replace(s, '_', '-'))
               else format('using (%I.is_admin() or public.ug_has_access(%L))', s, replace(s, '_', '-')) end);
    end loop; end loop; end loop; end $$;
-- find_or_create_school runs as its owner, so add this as its first line in both schemas ('juggerknot-den' in Denver's):
--   if not (is_admin() or public.ug_has_access('juggerknot-cr')) then raise exception 'Your Jüggerknots access has ended'; end if;
