-- A separate League for each crag, like Jüggerknots and CampGrippen. DRAFT: not yet run on the live project.
-- Back up first, run 26-app-access.sql before this, and try it on a copy. Safe to run twice.
-- One access setting (app_key 'league') covers both crags. Each crag has its own end date.
insert into public.apps (id, name, description, url, locations, color, icon, sort, hidden, coming_soon, access_type, season_name, season_end)
  select 'league-den', name, description, 'league-den/', array['Denver'], color, icon, sort + 1, hidden, coming_soon, access_type, season_name, season_end
  from public.apps where id = 'league' on conflict (id) do nothing;
update public.apps set locations = array['Castle Rock'] where id = 'league';
insert into public.app_type_roles (app_id, type, role) select 'league-den', type, role from public.app_type_roles where app_id = 'league' on conflict do nothing;
-- Anyone with League on their home page gets Denver's too; My Apps only shows the one for the crag they're looking at.
update public.dashboard_pins set app_ids = array_append(app_ids, 'league-den') where 'league' = any(app_ids) and not 'league-den' = any(app_ids);
-- Check the live url of 'league' first: if it starts with a slash, use '/league-den/' above to match.
