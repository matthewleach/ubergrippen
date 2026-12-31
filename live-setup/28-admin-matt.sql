-- Makes Matthew Stone (matt@ugclimbing.com) an Admin. DRAFT: not yet run on the live project.
-- Create the account in My Apps first and confirm the email, so the address is really Matt's. Then run this.
update public.profiles set type = 'Admin', name = 'Matthew Stone'
 where lower(email) = 'matt@ugclimbing.com';

-- Check: this should show one row with type Admin.
select id, name, email, type from public.profiles where lower(email) = 'matt@ugclimbing.com';

-- Jüggerknots, CampGrippen and ÜG Route Setting keep their own admin lists. Turn Matt on there from each app's own
-- admin screen (or My Apps -> Accounts), and check each one opens as an admin.
