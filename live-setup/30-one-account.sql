-- Jüggerknots uses regular Übergrippen accounts. DRAFT: not yet run on the live project.
-- Back up first and try it on a copy. Run 27-contact-privacy.sql before this. Safe to run twice.

-- 1. Phone numbers can't be set as passwords any more. (Accounts are made in My Apps; Jüggerknots admins can still fix an email.)
do $$ declare s text; begin
  foreach s in array array['juggerknot_cr','juggerknot_den'] loop
    execute format($f$create or replace function %I.phone_password(p text) returns text language plpgsql immutable set search_path = '' as $b$
      begin raise exception 'Families make their own account in My Apps. Turn on Jüggerknots for them there.'; end $b$ $f$, s);
  end loop; end $$;

-- 2. Anyone whose password is still the phone number on their account picks a new one the next time they sign in.
--    (My Apps also catches it at sign-in when the number isn't on their profile.)
update public.profiles p set must_change_password = true, pw_is_phone = true, show_phone = false
  from auth.users u
 where u.id = p.id and length(regexp_replace(coalesce(p.phone, ''), '\D', '', 'g')) in (10, 11)
   and u.encrypted_password = extensions.crypt(right(regexp_replace(p.phone, '\D', '', 'g'), 10), u.encrypted_password);

-- Check: how many people will be asked for a new password.
select count(*) as will_choose_a_new_password from public.profiles where pw_is_phone;
