# Übergrippen Apps – Setup Guide

Dec 30, 2026 · Adam Thielk

Everything for the Übergrippen apps in one place. One GitHub repo (`ugapps`), one Netlify site (ubergrippen.netlify.app), one Supabase project (**UG-Apps**), and one login for every app. This guide replaces the older SETUP-GUIDE, BACKUP-SETUP, route-setting-BACKUP-SETUP, route-setting-NOTIFICATIONS-SETUP, route-setting-RESTORE and README-DEMO documents.

**Never** put the Supabase secret (service_role) key, the database password, the VAPID private key or the backup passphrase in any file, in GitHub or in a chat. They only go in Netlify environment variables and GitHub secrets (table in section 3).

---

## 1. Put the Dec 30 update live

What changed:

- **My Apps dashboard:** a simple app list is now everyone's main dashboard. People see only their home crag's apps, can reorder and hide apps (**Edit my dashboard**), and Coming soon apps always sit at the bottom. Admins get a Castle Rock / Denver toggle. The Accounts, Apps and Profile screens open from the button at the bottom. It fits phones, tablets and laptops. Every app now shows the **‹ Apps** back button.
- **CragChat** (`/crag-chat-cr/`) is one app for both gyms for now, with channels per gym: "Castle Rock · General", "Denver · Find a partner", and so on. Alerts go to that gym's people, and it opens on your home gym's General.
- **League** has a separate app for each crag: `/league-cr/` (Castle Rock) and `/league-den/` (Denver), each with its own climbers, teams, routes, rankings and TVs. One Access setting covers both, like Jüggerknots.
- The Denver copy of CragChat (`crag-chat-den/`) is in the folder but hidden. It's ready for when each gym gets its own (section 4b).
- **AI Ideas** is renamed **Tasks** (`/tasks/`).
- **ClimbCoach** is updated to the owner's newest version and uses the same light look as the other apps.
- **League** is updated to the owner's newest version. Its "Climb tonight" partner board is replaced by a button that opens that gym's CragChat in **Find a partner**, so there's only one place to message.
- **Mile High** (`/mile-high/`), the Mile High Climbing Challenge, is added for both gyms. It starts as Admins only + Coming soon, like League, and uses the family look with an orange accent.
- **ÜG Route Setting:** the zoom buttons on the wall map are gone. Pinch to zoom on phones; on a laptop, pinch the trackpad or hold ⌘/Ctrl and scroll.
- **Weekly backup fix:** the backup now really runs on Sunday at midnight. Before this fix, the scheduled runs were skipped.
- Old links (`/crag-chat/`, `/league/`, `/ai-ideas/`) still work and forward to the right place.

Steps, in this order:

1. **Back up first:** GitHub → `ugapps` → **Actions → Weekly backup → Run workflow** (manual). Wait for the green check.
2. **Run the SQL:** Supabase → UG-Apps → **SQL Editor → New query**, paste all of `supabase/24-split-apps.sql`, click **Run**. It ends with "Success". Do the same with `supabase/25-mile-high.sql`. Both are safe to run twice.
3. **Upload to GitHub:** in the repo, **Add file → Upload files**, drag in everything inside the UG Apps folder (not the folder itself), and **Commit changes**. Then delete the old folders `crag-chat`, `league` and `ai-ideas` in the repo: open each folder, then **··· → Delete directory** and commit. Netlify only deploys when the newest commit message contains `[live]`, so make your last commit message say something like `Dec 30 update [live]`.
4. **Check:** open ubergrippen.netlify.app on your phone and use the checklist in section 7.

---

### Dec 31: app names and Coming soon

Climbers pick their apps the first time they sign in, once there's more than one to choose from. Only Jüggerknots and ÜG Route Setting are available; every other app is a grayed-out Coming soon tile. Staff (Admin, Manager, Setter, Staff) can still open those to see the progress; members and parents can't. The demo already has this. For the live site, run this once in Supabase → **SQL Editor** when the new `index.html` goes live:

```sql
update public.apps set name = 'Jüggerknots' where id in ('juggerknot-cr', 'juggerknot-den');
update public.apps set name = 'ÜG Route Setting' where id = 'setting';
update public.apps set coming_soon = id not in ('juggerknot-cr', 'juggerknot-den', 'setting');
update public.apps set description = 'View routes and report issues' where id = 'setting';
update public.apps set description = 'Sign up, check scores and see leaderboards' where id = 'juggerknot-cr';
update public.apps set description = 'Sign up, check scores and see school rankings' where id = 'juggerknot-den';
update public.apps set name = 'CampGrippen' where id in ('camp', 'camp-den');
update public.apps a set sort = v.sort from (values ('setting',10),('league',40),('climbcoach',50),('mile-high',60),('crag-chat',70),('juggerknot-cr',74),('juggerknot-den',75),('camp',80),('camp-den',81),('ai-ideas',90)) as v(id, sort) where a.id = v.id;
```

**Admins control the Coming soon list:** My Apps → **Edit this list** (next to Coming soon). Move apps up or down, hide or show them, or mark one ready. On the live site this changes it for everyone; in the demo it only changes that browser.

---

### Dec 31: one account for every app, and app access

Everyone signs in once, on My Apps. **Manage → Access** is where staff decide who can use the season and paid apps.

| App | Who can use it |
| --- | --- |
| ÜG Route Setting, ClimbCoach, CragChat, CampGrippen | Free for every climber |
| Jüggerknots | Off until staff turn a family on after they pay. Then it appears on their home screen, until the end date: **Castle Rock May 16, 2027; Denver May 17, 2027**. After that they can view past scores but can't make changes. Other climbers only find it under Edit, with results to look at |
| League, Mile High | Off until staff turn a person on after they pay in Redpoint. Now set to end **April 12, 2027** (League at both crags, the last day of session 5) and **December 31, 2027** (Mile High, a placeholder) |

- **New accounts confirm their email** before they can sign in. The app shows **Check your email** with a **Send it again** button. Accounts an Admin or Manager makes under Accounts don't need it.
- **Jüggerknots uses regular accounts.** Parents join in My Apps like everyone else, then staff turn on Jüggerknots after they pay. Phone numbers can't be passwords; anyone still using one picks a new password the next time they sign in.
- **Ask a Coach** can be answered only by Admin, Manager, Setter and Staff accounts. The server checks the account on every request (`netlify/functions/lib/coach-core.mjs`). Admins and Managers also see its settings.
- **Admins, Managers and Staff** can turn people on or off, set dates and paste emails from Redpoint. Only **Admins** set the apps' end dates and choose which apps are free, season or paid (Apps screen).
- **End dates:** every paid app has one, under Access → the app → **End date** (Jüggerknots and League have one per crag). Everyone who's on follows it, so moving the date moves it for all of them.
- **Override:** Access → **Edit** next to a person → **Their own date**. They show an **Own date** label, and changes to the app's date don't affect them until you switch them back to **Same as everyone**.
- **New season:** once an end date has passed, set the new one. You'll be asked whether last season's people come back on, or stay off until they pay.
- **Categories:** everyone who joins is a **Climber** (this replaces Member) with the free apps. Paid apps turn on by themselves if staff already added that email under Access → **Add people by email**, or can be turned on later. Parent, Staff, Setter, Manager and Admin are only set by an Admin or Manager.
- **Contact info** is for signing in and account help. It's hidden from other climbers unless a person shows their email or phone under Profile → **Contact info and privacy**; then it appears on their card in CragChat. Staff lists cover hidden details until you open Edit. For the live site, also run `live-setup/27-contact-privacy.sql`.
- **Staying signed in:** people stay signed in on each device until they sign out there. Signing out on one device leaves the others alone; Profile also has **Sign out on all my devices**. On the live project, keep Supabase → Authentication → **Sessions** at no time limit and no inactivity timeout.
- **Saving to a phone:** the first time someone signs in on a phone, the app suggests saving it to their home screen and shows the steps. If they choose Not now, a reminder appears in the bell the next time they sign in or open the app on another day, until they save the app or tap Dismiss. The home screen also has an **Add this app to your phone** (or computer) note with an X; the X removes the note and the bell reminder on that device. The pop-up and the bell reminder are only for phones.
- **Profile photos:** the home screen and Profile encourage a clear photo of the person's face, with tips and a preview before it's saved. The X hides the home screen note for 30 days on that device.
- **Available apps** in Profile lists every app that's open now. People add an app to their home page or remove it there; the home page's Edit button does the same.
- **App headers:** `assets/ug-shell.js` gives every app the same top-left corner: the back button to My Apps, the app's icon from `assets/app-icons/` (44px) and its name. To change an icon, replace its file there and it updates in My Apps and in the app.
- **ClimbCoach lesson feedback:** every lesson ends with **This lesson was helpful** and **Not helpful**, plus an optional note. Staff see the results in the ClimbCoach staff console, on Overview and under **Lesson feedback**. The code is in `climbcoach/js/` (`app.js`, `store.js`, `admin.js`, `ui.js`); keep it when a new ClimbCoach version comes in.
- **Pictures in ClimbCoach lessons**: put the file in `climbcoach/assets/lessons/` and add `![description](assets/lessons/name.webp)` on its own line in the lesson. The first lesson, `train-to-keep-climbing.md`, is an example.
- **Notifications** are on for every active app unless someone turns that app off in their Profile. Coming soon apps, and apps a person can't use, don't show any.
- An email with no account yet waits in the list and starts when that person signs up.
- The rule is in `assets/ug-access.js`.

**Before this goes live:** run a backup, then `live-setup/26-app-access.sql` in Supabase. It adds the tables, gives families who have climbers in Jüggerknots access until each crag's end date, and makes the database itself refuse Jüggerknots changes after access ends. It has **not been run or tested on the live project yet**, so try it on a copy first. League, Mile High and ClimbCoach still keep their data in each browser; they need their own tables before access can protect them on the live site.

**Jüggerknots passwords:** run `live-setup/30-one-account.sql` after 27. **Ask a Coach:** copy this folder's `netlify/functions/` (coach.mjs and lib) over the old ones, and delete `COACH_ADMIN_KEY` in Netlify. Test with `node netlify/tests/coach-staff.test.mjs`. The function needs the `@netlify/blobs` package, as before.

---

## 2. What's in the folder

| Folder / file | What it is |
| --- | --- |
| `index.html` | My Apps dashboard: sign-in, app list, Edit my dashboard, Accounts, Apps, Profile, bell |
| `juggerknot-cr/`, `juggerknot-den/` | Jüggerknots youth comps, Castle Rock and Denver |
| `camp-cr/`, `camp-den/` | CampGrippen camp check-in (parents at `/camp-cr/`, staff at `/camp-cr/#admin`) |
| `crag-chat-cr/` | CragChat for both gyms (for now). `crag-chat-den/` is the Denver copy for later; the two `index.html` files are the same and `config.js` says which gym (blank = both) |
| `league-cr/`, `league-den/` | League (Stronger Together) for Castle Rock and Denver. The code is identical except `js/home.js` and the page title, so change both together. Still the owner's demo: data lives in each browser |
| `setting/` | ÜG Route Setting |
| `tasks/` | Tasks (Admins only; formerly AI Ideas; its table is still `ai_ideas`) |
| `mile-high/` | Mile High Climbing Challenge. Still the owner's demo: data lives in each browser. Built from the owner's `Mile-High` repo |
| `climbcoach/` | ClimbCoach (My Climbing Journey). Its lessons and its own guide are in `climbcoach/README.md` |
| `assets/` | Logos and the shared look (`ug-shell.css`, `ug-shell.js`). `ug-mark-color.png` and `ug-mark-white.png` are Übergrippen's logo icon: use these instead of a generic graphic. `app-icons/` holds the picture icon for each app on the dashboard |
| `assets/ug-crag.js` | The Castle Rock / Denver menu on My Apps: the chosen crag is where every app opens |
| `supabase/` | The SQL files (section 4) and the CragChat clean-up function |
| `scripts/make-config.js` | Netlify runs this on each deploy to write every app's `config.js` from two variables |
| `scripts/backup/`, `.github/workflows/` | Weekly encrypted backup to Google Drive, plus the nightly CragChat photo copy |
| `scripts/move-app.sh` | Only for the original move from the old Supabase projects (appendix) |
| `netlify/functions/` | ÜG Route Setting notifications, the Back Up Now button, ClimbCoach's Ask a Coach |
| `redirect-old-sites/` | Forwarding pages for the old Netlify sites (appendix) |
| `demos/` | Older single-page demos. The **UG Apps Demo** folder (section 8) replaces them |

**Updating one app later:** upload just its folder's files on GitHub, with `[live]` in the commit message.

**When the owner sends a new version of ClimbCoach, League or Mile High** (the `ClimbCoach-main`, `League-main` and `Mile-High-main` downloads), copy in the new app files but keep these Übergrippen additions. The easiest way is to ask Claude to "update the apps from the new folders", which is how the Dec 30 versions were done.

| App | Keep |
| --- | --- |
| ClimbCoach | `climbcoach/css/ug-family.css`; in `index.html`: the always-light line, `maximum-scale=1`, and the three lines linking `ug-shell.css`, `css/ug-family.css`, `ug-shell.js` |
| League (both gyms) | `css/ug-family.css`; in `index.html`: the `ug-shell` and `ug-family` links, white theme colour; in `js/member.js`: the Climb tonight → CragChat card; Denver only: `js/store.js` saves under `ugst-demo-den` |
| Mile High | `mile-high/css/ug-family.css` and its two links in `index.html` (use the owner's built `index.html`, not `src/`) |

---

## 3. Every key and setting in one place

**Netlify** → the ugapps site → **Site configuration → Environment variables**. After changing any of these: **Deploys → Trigger deploy**.

| Name | What it is | Used by |
| --- | --- | --- |
| `SUPABASE_URL` | Supabase → Project Settings → API Keys → Project URL | every app |
| `SUPABASE_ANON_KEY` | the **publishable** (anon) key | every app |
| `SUPABASE_SERVICE_ROLE_KEY` | the **secret** key (tick "Contains secret values") | ÜG Route Setting notifications |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | made in ÜG Route Setting → Admin → Notifications (section 6) | ÜG Route Setting notifications |
| `GITHUB_BACKUP_TOKEN`, `GITHUB_REPO` | fine-grained token with **Actions: Read and write** on `ugapps` only; repo as `username/ugapps` | Back Up Now button |
| `RESEND_API_KEY`, `COACH_FROM_EMAIL` | Resend email key and sender address, only if you want emails about new questions | ClimbCoach's Ask a Coach |

**GitHub** → `ugapps` → **Settings → Secrets and variables → Actions**:

| Name | What it is | Used by |
| --- | --- | --- |
| `SUPABASE_DB_URL` | Supabase → **Connect → Session pooler** URI, with the database password in place of `[YOUR-PASSWORD]` | backup, photo copy |
| `BACKUP_PASSPHRASE` | 5–6 random words. Keep it in your password manager **and** on paper | backup |
| `GDRIVE_TOKEN` | from `rclone authorize "drive"` (section 5) | backup, photo copy |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | same values as in Netlify | photo copy |
| `HEALTHCHECK_URL` (optional) | a healthchecks.io ping URL, for an email if a backup is missed | backup |
| Variable `BACKUP_ROOT` (optional, Variables tab) | Drive folder name, default **UG Apps Backups** | backup, photo copy |

**Supabase** (UG-Apps project):

- **Exposed schemas** (Integrations → Data API → Settings): `public`, `camp`, `camp_den`, `juggerknot_cr`, `juggerknot_den`, `setting`. Never add `migrate`.
- **Sign-in** (Authentication → Sign In / Providers): Email on, **Confirm email on**, new sign-ups on, password minimum 8 or more, Phone off. Set up Email below first, or new people won't get their link.
- **URL Configuration:** Site URL `https://ubergrippen.netlify.app`, Redirect URLs `https://ubergrippen.netlify.app/**`.
- **Extensions:** `pg_cron` and `pg_net` on.
- **Email (needed for sign-up):** Authentication → Emails → SMTP, using Brevo (`smtp-relay.brevo.com`, port 587, sender `no-reply@ugclimbing.com`). Confirmation and password reset links go out through it. Send yourself both before launch.

---

## 4. The SQL files

Run in Supabase → **SQL Editor**, one file per query, in this order. Every file is safe to run again.

| File | What it sets up |
| --- | --- |
| `01-shared-accounts.sql` | Shared accounts, profile types, dashboard apps, photos, notifications |
| `02-crag-chat.sql` | CragChat |
| `03-schedule-cleanup.sql` | Deletes chat photos and videos after 7 days. Needs the `expire-chat-media` function first (below) |
| `10-camp.sql`, `16-camp-denver.sql`, `17-camp-cr-link.sql` | CampGrippen Castle Rock and Denver |
| `11-juggerknot-cr.sql`, `12-juggerknot-den.sql` | Jüggerknots |
| `13-setting.sql`, `22-setting-ambassadors.sql` | ÜG Route Setting, and its Ambassador role |
| `14-setting-starting-routes.sql` | **Only** for a brand-new ÜG Route Setting with no data |
| `15-ai-ideas.sql` | Tasks (formerly AI Ideas) |
| `18-coming-soon.sql` | "Coming soon" tiles |
| `19-climbcoach.sql` | ClimbCoach tile |
| `23-league-app.sql` | League tile |
| `24-split-apps.sql` | Dec 30: CragChat channels per gym, one CragChat and League for both gyms, Tasks rename |
| `later-split-per-gym.sql` | **Only at go-live:** separate CragChat and League per gym (section 4b) |
| `25-mile-high.sql` | Mile High tile |
| `90-move-tools.sql` | Only for the original move (appendix) |

### 4b. Later: separate CragChat per gym

League is already split (`live-setup/29-league-per-crag.sql` for the live site). When you're ready for each gym to have its own CragChat (**check the script first: it was written to add Denver's League too**):

1. In `scripts/make-config.js`, change `gym: ''` to `gym: 'Castle Rock'` on the `crag-chat-cr` line.
2. Run `supabase/later-split-per-gym.sql`. It adds the Denver apps to the dashboard with the same roles, pins and alert settings, and points Denver chat alerts to `/crag-chat-den/`.
3. Upload to GitHub with `[live]` in the commit message.
4. In the demo, do the same in `crag-chat-cr/config.js`, and add the Denver rows back to `assets/demo/seed.js` (or ask Claude to "split CragChat and League per gym in the demo").

**CragChat photo clean-up** (once): make up a long random password (the cron secret). Supabase → **Edge Functions → Secrets** → add `CRON_SECRET`. **Deploy a new function → Via editor**, name it `expire-chat-media`, paste `supabase/functions/expire-chat-media/index.ts`, deploy, and turn **Verify JWT** off. Then put your project ref and the cron secret into `03-schedule-cleanup.sql` and run it.

---

## 5. Backups

**What runs, all free on GitHub:**

- **Weekly backup:** every Sunday at midnight Mountain time. The whole database (every app and all logins) is encrypted with your passphrase and saved to Google Drive, then checked after upload. The new copy is also test-restored into a throwaway database to prove it works. Copies are kept for 2 weeks.
- **CragChat photos to Drive:** every night, new chat photos and videos are copied to **CragChat Media/YYYY-MM/<gym and channel>/** before the app deletes them after 7 days.

```
UG Apps Backups/
  Everything/      Weekly/ Manual/   ← the full copy. Use this after a disaster.
  Route Setting/   Juggerknot Castle Rock/   Juggerknot Denver/   Campgrippen/   Campgrippen Denver/
  CragChat/       Accounts/          ← one app's tables each, handy for looking something up
  CragChat Media/                    ← chat photos and videos (not encrypted)
```

**Set it up (about 30 minutes, once):**

1. Get `SUPABASE_DB_URL` (section 3). If the password has symbols like `@ # / ? :`, reset it to letters and numbers (Project Settings → Database). The apps never use it, so nobody is affected.
2. Pick `BACKUP_PASSPHRASE`. Without it, nobody can open a backup.
3. On your Mac, in Terminal: `brew install rclone`, then `rclone authorize "drive"`. Sign in with the Google account that should own the backups and click **Allow**. Copy the whole `{"access_token": … }` line: that's `GDRIVE_TOKEN`.
4. Add the GitHub secrets (section 3).
5. Make sure both workflow files are on GitHub: `.github/workflows/backup.yml` and `.github/workflows/chat-media.yml`. Drag-and-drop can skip folders starting with a dot. If they're missing, use **Add file → Create new file**, type the name with the slashes, and paste in the file's contents.
6. **Actions → Weekly backup → Run workflow** (manual). Wait about 5 minutes for a green check; if it's red, the last red line says why. Check Drive for **UG Apps Backups**. Then run it again with **restore-test**: it should end with **Restore test passed.**
7. Optional: for healthchecks.io, set the check's Period to **7 days** and Grace to **6 hours**.
8. Optional **Back Up Now** button in ÜG Route Setting → Admin: add `GITHUB_BACKUP_TOKEN` and `GITHUB_REPO` in Netlify, then redeploy.

**Before any database change** (a new SQL file): run a manual backup first and wait for the green check.

| You see | Do this |
| --- | --- |
| Missing GitHub secret … | A secret name is misspelled (`RCLONE_CONFIG_GDRIVE_TOKEN` means `GDRIVE_TOKEN`) |
| database export failed | `SUPABASE_DB_URL` must be the **Session pooler** URI with the real password |
| upload to Google Drive failed | Redo step 3 and update `GDRIVE_TOKEN` |
| Back Up Now couldn't start | Check `GITHUB_BACKUP_TOKEN` / `GITHUB_REPO` in Netlify; the token may have expired |

---

## 6. ÜG Route Setting notifications

New climbs go to everyone except guests (for the crags they pick). Reports go to setters, Head Setters and admins. Ambassadors get new climbs first.

1. Add `SUPABASE_SERVICE_ROLE_KEY` to Netlify.
2. ÜG Route Setting → **Admin → Notifications → Make notification keys**. Add `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and `VAPID_SUBJECT` (`mailto:you@ugclimbing.com`) to Netlify, then redeploy. The card then says **Set up ✓**. Don't change these keys later: everyone would have to turn notifications on again.
3. Each person, on each device:
   - **iPhone or iPad:** add the app to the Home Screen and open it from there (iOS 16.4 or newer), then **Account → Notifications → Turn on → Allow**.
   - **Android or a computer:** open the app in the browser, then **Account → Notifications → Turn on → Allow**.

| You see | Do this |
| --- | --- |
| "Notifications aren't switched on for the gym yet" | The Netlify variables are missing, or the site wasn't redeployed |
| iPhone shows no Turn on button | Open the app from its Home Screen icon, not Safari |
| Test says failed: database … | Check `SUPABASE_SERVICE_ROLE_KEY` |

---

## 7. Test checklist

Use one account of each kind, on a phone and a computer.

- [ ] Sign in on My Apps. You see only your home crag's apps, with no "· Castle Rock / · Denver" after the names. Tapping an app opens it signed in, and **‹ Apps** comes back.
- [ ] **Edit my dashboard:** move an app, hide one, add it back, then reload. The order is kept.
- [ ] Admin: the Castle Rock / Denver toggle switches the list. **Accounts, apps & profile** opens Accounts and Apps.
- [ ] Staff: CampGrippen opens on its admin page (`#admin`).
- [ ] CragChat at each gym shows only that gym's channels. A post shows up live for someone else and rings their bell.
- [ ] Old links `/crag-chat/`, `/league/` and `/ai-ideas/` land in the right place.
- [ ] ÜG Route Setting: walls and maps; pinch to zoom on a phone.
- [ ] Jüggerknots: a family signs in with email + phone number. CampGrippen: a parent's phone number works.
- [ ] Tasks: add a task. ClimbCoach looks light like the rest.
- [ ] A Staff account can't open Accounts. A Manager can't edit an Admin.

---

## 8. The demo folder (UG Apps Demo)

A play copy of every app with made-up people and data, saved only in your browser. It never touches Supabase. **Don't upload it to GitHub or Netlify.**

- **Start it:** double-click **Start Demo.command**, and your browser opens http://localhost:8123. The first time, if macOS blocks it, right-click → Open.
- **On your phone:** use the "On your phone" address the window shows (same Wi-Fi), and click **Allow** if the Mac asks about python3. Each device keeps its own demo data.
- **Demo options are for Admins only.** Sign in to My Apps as an Admin (`matt@ugclimbing.com`, `adam@ugclimbing.com` or `admin@ug.demo`, any password) to see them. On the live site, run `live-setup/28-admin-matt.sql` after Matt creates his account. Everyone else sees the apps with no demo buttons, demo accounts or demo controls. The League admin dashboard is open to all staff (Admin, Manager, Setter, Staff), without the demo buttons inside it. The rule is in `assets/demo/demo-access.js`.
- **The DEMO button** (top of the page on computers, above the bottom bar on phones) lets an Admin be someone else (Adam Admin, Maya Manager, Sam Setter, Fiona Front Desk, Pat Parent, Mel Member (a climber) and two more), sign out, or **Reset demo data**. The button stays while an Admin previews another person, with **Back to** at the top. Any password works.
- **Try:** CampGrippen with phone **303-555-0144**. Jüggerknots as Pat Parent (kids Ava and Leo) or Adam Admin. ÜG Route Setting has its own demo accounts (password **climb**).
- **How it works:** `assets/demo/mock-supabase.js` stands in for Supabase and `assets/demo/seed.js` holds the made-up data. Push notifications, emails and Google sign-in are off.

**Put the demo online with GitHub Pages** (free; open it on any phone, anywhere):

1. Install **GitHub Desktop** (desktop.github.com) and sign in. The GitHub website only takes 100 files per upload, and the demo has about 400.
2. GitHub Desktop → **File → Add Local Repository** → choose the **UG Apps Demo** folder → **create a repository** → name it `ug-apps-demo` → **Create repository**. The demo's `.gitignore` leaves out your real setup files (SQL, Netlify functions, backup scripts and workflows), so they never go online.
3. Click **Publish repository**. On a free GitHub plan, untick **Keep this code private** (GitHub Pages needs a public repo unless you pay for GitHub Pro). Everything in the demo is made up.
4. On github.com, open the repo → **Settings → Pages** → Source **Deploy from a branch** → Branch **main**, folder **/ (root)** → **Save**.
5. After a minute or two, the demo is at `https://<your-github-name>.github.io/ug-apps-demo/`.
6. **Updating it:** change files in the folder, then in GitHub Desktop write a short summary, click **Commit to main**, then **Push origin**.

All the demo's links are relative, so it works at that address. After copying updated apps into the demo, run `python3 scripts/demo-for-github-pages.py` in the folder (Terminal) to fix any new links that start with `/`. Then commit and push.

---

## 9. Getting data back

Start with the smallest fix. Before restoring anything into the live database, make a fresh manual backup.

1. **A route or comment was deleted in the last 30 days:** ÜG Route Setting → Admin → **Recently deleted → Restore**.
2. **Just need to look something up:** ÜG Route Setting → Admin → **Export All Data (CSV)**, or an app's folder in **UG Apps Backups**.
3. **Data is wrong or missing:** restore into a **new, empty** Supabase project first. Never restore on top of the live one.
   - Once, on the Mac: `brew install postgresql@17 gnupg`
   - Download the backup from **Everything/Weekly**. Make a new Supabase project and copy its **Connect → Session pooler** URI. Then, in the UG Apps folder:
     ```
     export BACKUP_PASSPHRASE='your passphrase'
     bash scripts/backup/restore.sh ~/Downloads/ug-apps-2026-…-nightly.tar.gz.gpg 'postgresql://postgres.NEWREF:PASSWORD@…pooler.supabase.com:5432/postgres'
     ```
   - Type `RESTORE` when asked. The row counts at the end should match.
4. **Switch to the restored project:** in that project, set the URL Configuration and exposed schemas (section 3). Update `SUPABASE_URL` and `SUPABASE_ANON_KEY` in Netlify and redeploy, and update `SUPABASE_DB_URL` in GitHub. Logins come back with the backup.
5. **Drive token broken:** redo section 5 step 3. **Passphrase lost:** old backups can't be opened; set a new `BACKUP_PASSPHRASE` and run a manual backup right away.

To open a single backup file by hand: `gpg -d file.sql.gz.gpg | gunzip > file.sql` (asks for the passphrase).

---

## Appendix: the original move to one project (done Nov 2026)

Kept for reference. Each old app's users and data were moved into UG-Apps with `scripts/move-app.sh` (ÜG Route Setting, then Jüggerknots CR, Jüggerknots Denver, CampGrippen), followed by `select migrate.finish()`. Each old Netlify site got the matching folder from `redirect-old-sites/` dragged onto **Deploys**, so old links and the printed camp QR code forward to ubergrippen.netlify.app. After 30 days, the old Supabase projects can be downloaded one last time and then paused.
