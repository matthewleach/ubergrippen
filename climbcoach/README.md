# My Climbing Journey, powered by CraftClimbing

A mobile-first web app that guides adult recreational climbers through a 90-Day Climbing Journey and keeps going afterward. First gym: Übergrippen Indoor Climbing Crag.

**Status: interactive demo (v2).** Every screen and rule works, but data is stored in the browser and sign-in is simulated. See "What isn't real yet" below.

## Try it

Demo accounts (password `climbing1`):

| Account | What you'll see |
|---|---|
| linda@demo.ugclimbing.com | Day 38 on a 3-day plan |
| ray@demo.ugclimbing.com | Returning climber who finished Day 90 (with one rest week) |
| jordan@demo.ugclimbing.com | Übergrippen staff console (admin) |
| sam.coach@demo.ugclimbing.com | Staff console as a coach (fewer permissions) |
| alex@demo.granitepeak.example | Admin at a second, fictional gym, to show data isolation |

Or create an account to try the four-question onboarding. **Profile → Demo tools** moves the simulated date forward so you can reach Day 30, 60 and 90.

Run locally: `npx serve .` (or `python3 -m http.server`) and open http://localhost:3000. It must be served over http because lessons are loaded from `/content`.

## Structure

```
index.html            styles and app shell
js/engine.js          rules engine (pure functions): weeks, pauses, counting, plans, goal evaluation,
                      achievements, "What should I do today?", adaptive check-in suggestions
js/store.js           demo data layer, shaped like the Supabase API, with simulated row-level security
js/content.js         loads /content and validates it
js/md.js              front-matter parser and safe Markdown renderer (no raw HTML or scripts)
js/app.js             climber app      js/admin.js   staff console      js/ui.js   shared helpers
content/              ALL editable content and rules (see below)
supabase/schema.sql   draft production schema with row-level security
tests/                engine tests: `node tests/run-node.js`, or open /tests/index.html
```

## How it works (v2)

- **Onboarding is four skippable questions** (journey stage, goals, days per week, activities) and takes under a minute. "Skip to my journey" starts immediately with a 2-day week. No grade, belay or fitness questions.
- **Progressive personalization.** `content/configuration/questions.json` holds short questions the app asks now and then: after a logged session, in the weekly check-in, on a lesson or on Home. It asks at most one a day, and never asks again once a question is answered or skipped. Answers adjust tips, the default session length, class suggestions and how cautious the plan is (`effects` in the file). Climbers can see and change everything under **Profile → My goals & preferences**.
- **Weekly objectives: SHOW UP, LEARN, PRACTICE.** Show up = active days reach the weekly goal. Learn = the week's lesson is done. Practice = the week's technique was logged at least once, or its challenge marked done. Each is celebrated, and there's an award for all three in one week.
- **Rest weeks** can be taken any time. They never count as missed, and up to two count toward completion.
- **No grade tracking.** ClimbCoach tracks whether someone showed up to climb that day, not routes or grades. (Grade tracking was removed during the beta, Dec 28, 2026.)
- **Five measures**: technique, confidence, fitness and knowledge (optional 1–5 self-ratings at the start and on Days 30, 60 and 90, alongside logged facts), plus consistency (weeks showing up).
- **Rope climbing first.** Auto belays and top rope are the recommended starting point. For new, starting and returning climbers (and anyone the app has learned should go gently), the plan, today's session, the log form and Home steer bouldering to the easiest problems (VB–V1) with climbing down instead of jumping. Week 1 explains why: falls to the mat, and heavy finger loads on harder problems while tendons are still adapting (especially for adults over 40). Settings are under `ropeFirst` in `recommendation-rules.json`.
- **Every lesson has three practice variations**: Getting Started, Developing and Experienced. The default comes from journey stage, and the climber can switch on any lesson.

## Navigation: SHOW UP · LEARN · LET'S CLIMB (Dec 3 update)

- **Home starts with "This week"**: three whole-card buttons. SHOW UP opens the activity dashboard, LEARN opens the catalog and LET'S CLIMB opens today's suggested focus. Weekly activity, RECAP and Learn It in Person sit below them; milestones and awards are on Progress.
- **SHOW UP dashboard** (`#showup`, also the center Log button):
  - Big multi-select activity buttons and "Your usual" one-tap combinations. The date defaults to today.
  - Save works with nothing else filled in. Details are optional: duration, intensity, techniques, an accomplishment, notes.
  - Below: this week's day strip, weekly goal bars, streaks, recent activity (tap to edit or delete), a monthly calendar, lifetime totals, recent accomplishments and upcoming milestones.
- **LEARN is an open catalog:**
  - Every lesson can be opened at any time, with nothing locked.
  - A "Recommended next" card shows the first unfinished lesson in curriculum order, skipping lessons already done (or "Continue" for one in progress).
  - Each lesson shows a text status (not started, in progress, completed, recommended next).
  - There are two views: curriculum order and "My learning history" (actual completion order with dates).
  - A searchable, filterable library holds drills, workouts, warm-ups, concepts, terrain, fitness, recovery, tips and favorites.
- **LET'S CLIMB replaces PRACTICE.** It's an ongoing resource, not a weekly task.
  - Opening it shows a suggested focus right away, with no questionnaire.
  - You can pick a 30, 60 or 90-minute session, ask to "Suggest something different", choose a focus or a specific technique, or use a favorite workout.
  - There's an optional guided step-through. Read it from the ground, never while climbing or belaying.
  - "Log what I practiced" is optional and attaches to today's climbing log instead of duplicating it. "Just climb" skips the structure.
  - Recommendations follow `content/configuration/lets-climb.json`, in this order: readiness, goals and favorites, familiar techniques, techniques not revisited lately, compatible combinations, variety, then the current lesson. Pain or heavy fatigue means no workout.
- **Content:**
  - `content/drills/` holds 17 drills with the metadata from the spec (introducedInLessons, primarySkills, compatibleDrills, supportedDisciplines, physicalDemand and so on).
  - `content/combinations/` holds 13 authored combination workouts that reference drill ids.
  - `content/library/` holds four articles.
  - Every folder has an `index.json` listing its files, and cross-references are validated at load time.
- **Weekly success:**
  - SHOW UP means active days reach your goal.
  - LEARN means you made learning progress that week: the week's curriculum lesson is done, any lesson was finished that week, or all 13 are done.
  - LET'S CLIMB is never shown as unfinished.

## After changing anything in js/

Run `npm run stamp`. It updates the version tags on the scripts in `index.html`, so visitors get the new code without a hard refresh. `npm test` fails if this was forgotten.

## Compact Your Progress card (Dec 2026)

- A small card with the program day, next milestone, time bar and `assets/icons/progress.webp`. It replaced the large painted mountain, which felt too big. The mountain is in the history at PR #30 if it's ever wanted again.

## Illustrated Home icons (Dec 2026)

- SHOW UP, LEARN and FOCUS on Home, and the Climbing, Yoga and Strength activity rings, use artwork from `assets/icons/`. Replace a file there to change an icon (`ART` in `app.js` lists them).
- `tile-climbing`, `tile-yoga` and `tile-strength` are the square versions used on Show Up, Lifetime accomplishments and the activity history.
- All were cut from Matt's supplied images.

## Illustrated achievement medallions (Dec 2026)

- All 51 achievements have illustrated medallion artwork in `assets/achievements/<id>.webp` (256 px, transparent). Each achievement points to its art with `image` in `content/configuration/achievements.json`, so adding or replacing art is a file plus one line.
- One component, `badgeArt(def, size, locked)` in `app.js`, draws every badge (Progress, All achievements, detail and celebration sheets). Locked badges are the same art greyed out with a small lock; newly earned ones glow and pop in (no animation with reduced motion).
- A new achievement without an `image` falls back to the tier medal and icon until artwork is added.

## Dark by default; simpler Home and SHOW UP (Dec 2026)

- The app opens in the dark theme. Profile → Appearance offers Dark (default), Light or Match my device, saved per device (`localStorage cj-theme`, applied in `index.html` before the app loads). Climbing uses a lighter teal in dark mode so it stays visible.
- Consistency and Your Progress (the journey graphic) are on Progress only. Home: heading, SHOW UP / LEARN / FOCUS, weekly activity, RECAP, Learn It in Person. Milestones and lifetime accomplishments are on Progress only.
- SHOW UP is for the start of a visit: what you're doing (Climbing / Yoga / Strength), when, and Save Activity. It no longer asks "How did it feel?" or for notes; older feel values and notes stay in the data.
- SHOW UP no longer has Notes. Notes already saved on activities are kept and can still be edited in Activity history; proud moments still come from FOCUS → A Moment to Be Proud Of.

## ClimbCoach logo (Dec 2026)

- `assets/climbcoach-logo.svg` is for light backgrounds ("Coach" in teal). `assets/climbcoach-logo-dark-bg.svg` is the original colours ("Coach" in white) for dark backgrounds. `assets/climbcoach-mark.svg` is the mountain alone. `assets/climbcoach-logo-original.png` is the supplied PNG.
- The SVGs were vectorised from the PNG: the mountain mark was rebuilt from clean shapes, and the lettering was traced. Logo colours: orange #F26E21, teal #0B505B, flag yellow #FDBC37.
- The header shows the ClimbCoach logo (it switches to the white-"Coach" version in dark mode), then Coach (Ask a Coach), Progress and Profile. The gym name appears in the Home heading. The sign-in screen and the coach inbox also show it.
- The favicon, home-screen icons (`assets/icon-180/192/512.png`) and `manifest.webmanifest` use the mountain mark. The app name stays "My Climbing Journey".

## Latest application refinements (Dec 2026)

App only. Lesson and FOCUS wording is unchanged for now (the 39-lesson curriculum draft is parked on the `curriculum-draft` branch).

- **Official ÜG colours** are tokens in `index.html :root`: `--brand-teal #00586F`, `--brand-orange #DB6F1F`, `--brand-yellow #ECAA20`, `--brand-gray #979DA0`, white, black. The app uses roles (`--brand`, `--accent`, `--highlight`, `--neutral`) that each gym can override in `gyms.json → branding`. Darker derived shades keep small text readable: `--accentInk` (orange text), `--accentFill` (orange behind white text), `--highlightInk` (gold text). Climbing is teal, yoga golden yellow, strength orange. The old sage green is gone.
- **Header**: the ÜG logo (top left) goes Home. On the right are **Ask a Coach (?)**, **Progress** and **Profile**. A gym can set `branding.logo` to an image path; otherwise the logo text is drawn in orange. There is no bottom bar.
- **Home**, top to bottom:
  1. "This week: Übergrippen · Week X"
  2. SHOW UP / LEARN / FOCUS
  3. Weekly activity
  4. RECAP (last week)
  5. Learn It in Person

  Milestones (next and recent), Lifetime accomplishments, Consistency and Your Progress are on the **Progress** page only (Matt, Dec 10).
- **Learn It in Person** cards come from `gyms.json → learnInPerson`: Climbing Technique Class (formerly Intro to Climb), Learn to Belay and Yoga & Fitness. Each card expands to show more.
  - Climbing Technique Class (formerly Intro to Climb) shows its instructor block only once an approved photo path is set (no stock photos).
  - Yoga & Fitness lists the weekly schedule by day. Yoga is teal and fitness orange, and each also has a text label and icon, so colour isn't the only cue.
  - The duplicate adult-technique class is hidden.
- **SHOW UP** has:
  - the three choices (pick one or more)
  - a full-width date (today by default, no future dates; the Today button is gone)
  - optional *How did it feel?*
  - optional notes ("I am proud that I…", saved to the activity and shown in My proud moments)
  - one Save Activity button
- **LEARN**:
  - "Your Next Lesson" sits at the top.
  - "Your Learning Journey" lists collapsible weeks: "Week N — Title — X of Y completed". The week with the next lesson opens automatically.
  - Lesson statuses are Not Started, In Progress, Completed and Recommended Next. Every lesson stays open.
  - The separate library page is gone. Articles appear under **Go deeper** at the end of the lessons they support: a lesson's `related` front matter, or `lets-climb.json → lessonReading` until lessons list their own. Starred lessons and articles show under *Saved for later*.
  - Drills stay in FOCUS.
- **Lessons are addressed by id** (`#lesson-silent-feet`), so a week can hold several lessons (`program.json → weeks[].lessons[]`). Old links like `#lesson-3` still open that week's first lesson. Lesson counts come from content, never a fixed 13, and completion history is keyed by lesson id, so existing progress carries over.
- **Ask a Coach** (real, server-side; see below).

### Ask a Coach

- **Climbers** tap **?** to ask a question. Fields:
  - the question
  - an optional category
  - optional context, filled in automatically when asked from a lesson, drill or focus
  - an optional email for reply notifications

  The confirmation says the question was sent to the ÜG coaching team. **My Questions** shows each question with its date, status (Submitted / Answered / Closed), the coach's answer and name, and follow-ups. A dot on **?** means a new reply; the app checks at most every two minutes.
- **Staff** answer in the **Ask a Coach** inbox, which is in the staff console or at `#coach-inbox` (linked from the sign-in screen as "Coaches: answer climbers' questions"). Staff can:
  - filter by Unanswered, Open, Assigned to me, Useful questions or Closed, and by category
  - assign, reply, or reply and close
  - change the status or category
  - flag useful recurring questions (never published automatically)
  - tick **Show in Answers for Everyone** to share an answered question with all climbers (filter: Shared)
  - see each question's history

  Every reply records the coach who wrote it.
- **Answers for Everyone**: the Ask page lists answered questions that coaches chose to share, newest first (`GET /api/coach/community`). A question can be shared only if the climber ticked "A coach may share my question…" when asking (off by default). The shared view shows the question, context and coach replies, never the climber's name, email or history.
- **Sample questions**: the first time staff open the inbox, five sample questions (marked *Sample*) are added once per gym. They appear in Answers for Everyone as soon as a coach answers them; to leave one out, untick its share box or close it without replying.
- **Who can answer**:
  - The owner signs in with `COACH_ADMIN_KEY`.
  - The owner (or a head coach) adds coaches under *Settings & coaches*. Each coach gets a personal access code, shown once. Codes can be reset or switched off.
  - Coaches can answer but can't change settings. Only the owner can create head coaches.
- **Privacy**:
  - Questions are stored per gym in Netlify Blobs (`coach-questions` store: `t/<gym>/<id>`, an index, and a per-climber list).
  - A climber can read only questions created with their app's private token. The server keeps only a hash of that token.
  - Staff email addresses never reach the browser.
- **Email is optional**:
  - With `RESEND_API_KEY` and `COACH_FROM_EMAIL` set, the shared notification inbox gets an email for each new question.
  - Climbers who ask for it get a short "a coach answered, open the app" email. It doesn't include the answer.
  - Without email, everything still works in the app.
- **Guardrails**: honeypot, minimum fill time, rate limits (5 questions/hour per IP, 10/day per climber, 20 follow-ups/day), 24-hour duplicate protection, length limits. The question screen says Ask a Coach isn't an emergency service, isn't medical diagnosis and doesn't replace in-person instruction.
- **Current limitation (honest)**: until real accounts are connected (Supabase), a climber's questions are tied to the app on that device. Clearing the browser's data loses access to past questions, although staff still have them. Ask a Coach is off until the owner switches it on in the inbox settings.
- **Setup**: set `COACH_ADMIN_KEY` (a long random string) in Netlify → Site configuration → Environment variables, then open `#coach-inbox`, sign in with it, switch Ask a Coach on and add coaches. Add `RESEND_API_KEY` and `COACH_FROM_EMAIL` only if you want emails.

## Navigation: app header, no bottom bar (Dec 2026)

- The bottom navigation bar is gone.
- Every screen starts with a compact header:
  - The **My Climbing Journey** title on the left goes Home.
  - **Progress** and **Profile** sit on the right, each an icon with a small label; the one you're on is tinted.
- Inside SHOW UP, LEARN and FOCUS, the sticky SHOW UP · LEARN · FOCUS bar sits just under the header, and orange marks the current section.
- Home shows a small **Your progress** card: this week's activity rings, streak and journey day. Tapping it opens Progress.
- Progress and Profile have a back arrow to Home. Progress now links to **Activity history** (the former Manage activities).

## Simpler SHOW UP and FOCUS (Dec 2026)

- **SHOW UP** is just Climbing / Yoga / Strength, When? (defaults to today) and Save Activity. The Notes field is gone; existing notes on older activities are kept.
- **FOCUS**, top to bottom:
  1. The sticky bar.
  2. One Today's Focus card: title, one-line objective, each technique as a single actionable line linking to its full instructions, Your Goal, and a "Revisit" link to the related lesson. Practice ideas from that lesson are collapsed inside the card.
  3. Choose Other.
  4. Warm up first (expandable).
  5. Tip of the Week.
  6. Explore more: More Focuses, All Drills, Related lesson.
  7. **A Moment to Be Proud Of**, collapsed: an optional note saved to `reflections` (not an activity, never marks techniques practiced). It shows under Progress → My proud moments, together with older notes from activities (`Engine.proudMoments`). "Note techniques you explored" lives here too.

## Section navigation and the curriculum framework (Dec 2026)

- **Sticky SHOW UP · LEARN · FOCUS bar.** Inside the three sections (and their lessons, drills, focuses and articles) a compact version of the three buttons stays pinned at the top, and the orange button is the section you're in. Home keeps the large buttons with the orange "next step" suggestion. The bottom bar stays Home · Progress · Profile.
- **Curriculum relationships live in content, not code.** Lessons list `concepts`, `complementaryConcepts`, `focuses` and `relatedDrills`; focuses list `relatedLessons`, `supportedLevels`, `featuredDrills` and a `goal`. The engine reads these (`Engine.lessonFocusIds`); which lesson headings count as practice is in `lets-climb.json → lessonPracticeSections`. `published: false` hides drills, focuses, articles and tips. Front matter supports inline lists (`[]`, `[a, b]`).
- **How to edit content:** see [`content/README.md`](content/README.md). The in-app Content check flags broken links, including any lesson without a focus.

## LEARN vs FOCUS content, and Back (Dec 2026)

- **LEARN** shows only lessons and educational articles (concepts, terrain, recovery). Drills, focuses (combinations), the progressive warm-up, tips and exercise articles (`category: fitness`, e.g. Gentle Strength) are in **FOCUS → Explore All Drills** (`#drills`, now "Drills & practice") and **Explore More Focuses** (`#focuses`). Drill and focus pages say "FOCUS" and go back there.
- **Back returns you to where you were.** The in-app back arrow uses browser history, and returning to a screen restores its scroll position and brings the item you tapped back into view (`navStack`, `scrollMem`, `tapMem` in `app.js`). Moving forward to a new screen still starts at the top.

## Simplified learning, focus and navigation (Dec 2026)

*One visit. One useful idea. One opportunity to become a better climber.*

- **Home highlight** (`Engine.homeHighlight`): SHOW UP is orange until something is logged today, then LEARN (if a lesson is unfinished), then FOCUS after a lesson is reviewed (or straight away if all 13 are done). It resets each day and is only a suggestion; all three buttons always work.
- **SHOW UP**: Climbing / Yoga / Strength, a date that defaults to today (date picker for earlier days), optional Notes ("I am proud that I…"), Save. "How did it feel" and "Yesterday" are gone; older feel values are kept in the data.
- **LEARN is education only.** Lesson pages show the concept, why it matters, the explanation, common mistakes and a key takeaway. "How to practice", drills, level variations, the weekly challenge, "I did it" and reflection sections are no longer shown in lessons (the Markdown is unchanged and those practice sections now appear in FOCUS as "Practice ideas from the lesson"). *Mark lesson as reviewed* records completion.
- **Lesson → FOCUS**: each lesson ends with a FOCUS button that opens a focus for that lesson (`lets-climb.json → lessonFocus`, at the saved level).
- **FOCUS layout**: Today's Focus + Your Goal Today → *Choose Other* → What to try → Warm up (expand to view) → Tip of the Week → Explore more (*Explore All Drills* `#drills`, *Explore More Focuses* `#focuses`, *Review Lessons*). Session options and guided steps live under More focuses.
- **Technique count by level** (`lets-climb.json → maxTechniques`): Getting Started 1, Developing up to 2, Experienced up to 3, and multi-technique focuses only once every technique in them is familiar. The most recently reviewed lesson is reinforced first. Every authored combination pairs only drills marked compatible (tested).
- **Ask a Coach**: a button near the end of each lesson (shown only when enabled). Questions go by email through a Netlify Function (`netlify/functions/coach.mjs`) to that gym's coach list; recipients, API keys and the sender address never reach the browser. Reply-To is the climber's email. Server-side checks: honeypot, minimum fill time, length and email validation, rate limits (5/hour per IP, 8/day per email), 24-hour duplicate protection. Success is shown only after the email service accepts the message.
  - **Admin → Coaching questions**: turn on/off, add, edit, remove and pause recipients, send a test email, see recent delivery status (question text isn't stored). Settings are per gym in Netlify Blobs.
  - **Setup (Netlify → Site configuration → Environment variables):** `RESEND_API_KEY` (from resend.com, with your sending domain verified), `COACH_FROM_EMAIL` (e.g. `My Climbing Journey <coach@ugclimbing.com>`), `COACH_ADMIN_KEY` (a long random string staff enter on the Coaching questions page until staff sign-in is connected).

## FOCUS (formerly LET'S CLIMB, Dec 2026)

**SHOW UP — Build your habits. LEARN — Build your knowledge. FOCUS — Build your skills.**

- Home's THIS WEEK row is three equal buttons: SHOW UP (orange, calendar icon), LEARN (neutral, open book), FOCUS (neutral, target). Bottom navigation is Home · Progress · Profile.
- The FOCUS page ("Climb With Purpose — Make every climb an opportunity to improve.") opens straight to a recommendation at the saved practice level: Today's Focus, featured techniques with links, **Your Goal Today**, a recommended warm-up, expandable how-to, Tip of the Week, *Find Another Focus*, then the drill library.
- Each combination has a `goal` in its front matter (`content/combinations/*.md`). Goals are about discovery and awareness, never grades, route counts, duration or reaching the top.
- Five beginner-friendly focuses were added for climbers with no lessons yet: Trust Your Feet, Find Your Balance, Relax and Breathe, Get Comfortable on the Wall, Explore How Your Body Moves. The new-climber warm-up assumes one full route may be a real workout.
- Recording what you explored stays optional; opening a focus never counts as practice.
- Internals keep their names (`#climb` route, `lets-climb.json`, `recommendClimb`); `#focus` is the public route.

## Home and Progress redesign (Dec 2026)

- **Home looks forward**: short contextual greeting (`greet*` messages in `encouragement.json`, picked by `Engine.greetingCategory`), the three THIS WEEK cards, an optional *A Moment to Remember*, and one or two in-person classes.
  - SHOW UP card: "Make time for yourself." plus a compact goal row (e.g. Climbing 2 of 3). LEARN card: next lesson, summary, read time. LET'S CLIMB card: today's focus and featured techniques.
  - *A Moment to Remember* shows one of the climber's own past "I am proud that I…" notes (`Engine.pickMoment`); nothing shows if there are none, and it can be hidden.
  - Classes come from each class's `suggestWhen` rules in `gyms.json` (`Engine.recommendClasses`): belay "Not yet" → Learn to Belay, new climbers → Intro to Climb, footwork lessons or technique goals → Adult Technique, yoga → Yoga, fitness/habit → Mile High.
- **Progress looks back**: 90-day journey (a lifelong summary after Day 90), this week's rings, consistency with recent-week indicators, lifetime totals, learning progress, next and recent milestones, all achievements, and *My proud moments* (private; edit or delete notes). Snapshots, week-by-week and benchmarks sit under "More ways to look back".
- **Navigation**: Home · Learn · Show Up · Progress · Profile. Awards now live inside Progress (`#awards` still works).

## Design refinements (Dec 2026)

- **Home**: compact header, THIS WEEK cards, *Your Week* rings (Climbing #11596d, Yoga #67967d, Strength #dc6f20; a ring only appears when there's a goal), a 7-day strip, consistency, the 90-day journey, next and recent milestones, lifetime totals, and one in-person class block.
- **SHOW UP**: three big buttons (Climbing / Yoga / Strength), When?, optional feel and "I am proud that I…", one *Save Activity*. Logs are written as `climb`, `yoga` or `strength`; older types still count (`Engine.categoryOf`).
- **Manage activities** (Profile → Manage activities) edits category, date, feel and pride, or deletes. Switching back to an old log's own category keeps its original type.
- **Onboarding** adds belay experience (with the Learn to Belay card from `gyms.json → onboardingClass` when the answer is "Not yet") and a practice level suggested from stage (`rules.levelFromStage`).
- **Practice level** lives in Profile only. Lessons and LET'S CLIMB let you *view* other variations without changing it. Every third week LET'S CLIMB asks once whether the level still fits.
- **LET'S CLIMB** order: focus → warm-up → one or two techniques (how-to plus your level's variation) → Tip of the Week (tips link to drills via `tips.json → drills`) → session options → Suggest something different → drill library.

## Engagement (supplement sections 50–90)

Built in this release (the spec's "Essential" tier):
- **Next best action.** Home shows one "Your next step" card, chosen in priority order (`engagement-rules.json`): pause, then recovery (reported pain or fatigue), welcome back (21+ days away), first climb, weekly check-in, goals met (celebrate, no extra exercise), rest after two demanding days, lesson, practice, show up, then explore.
- **Simpler Home** with six things only: journey position, next step, Show Up / Learn / Practice, featured lesson, today's session, one upcoming award. Tips, classes and recent awards moved to Learn and Awards.
- **Quick start:** a welcome and suggested week (approve or adjust), the first lesson, a warm-up, then an invitation to log the first climb. Base Camp is awarded for starting; no climbing award comes before a real climb.
- **Your Mountain** map on Learn, with 13 tappable weeks and milestones from `milestones.json`. Time on the journey and lessons completed are shown separately.
- **Weekly consistency streaks:** current, longest and lifetime successful weeks. Planned breaks (with an optional private reason) pause the streak; a missed week starts a fresh one without losing anything.
- **End-of-session celebration:** facts from the log only, first-time moments, new awards and one optional private reflection.
- **Weekly recap** ("Your Week on the Wall"), built from recorded data and opened from the check-in or any week on Progress. A missed week gets supportive wording and a keep-or-adjust choice.
- **Encouragement library** in `content/messages/encouragement.json`. Messages rotate and never claim improvements the data doesn't show.
- **Achievement tiers:** Base Camp, streaks (3 and 6 weeks), successful weeks (12, 25, 50), lessons (5), techniques (5, 10) and yoga/mobility (5–50).
- **Staff activation metrics:** onboarding, first climb within 7 days, first lesson, and activity after Day 90. All labeled self-reported.

Not built yet (second and future phase): guided session player and timers, optional weekly calendar, skill passport, favorites, monthly progress stories, challenges (personal and gym), physical reward redemption, notifications, accountability partners and annual recaps.

## Editing content (no code changes)

| To change | Edit |
|---|---|
| A lesson | `content/programs/90-day-foundations/week-NN.md` |
| Program phases, completion criteria, techniques | `content/programs/90-day-foundations/program.json` |
| Achievements | `content/configuration/achievements.json` |
| Onboarding and progressive questions | `content/configuration/questions.json` |
| Encouragement messages | `content/messages/encouragement.json` |
| Journey map milestones | `content/configuration/milestones.json` |
| Next-step priority, break reasons, absence threshold | `content/configuration/engagement-rules.json` |
| Warm-up | `content/workouts/progressive-warm-up.md` |
| Technique drills | `content/drills/*.md` (+ `index.json`) |
| Combination workouts | `content/combinations/*.md` (+ `index.json`) |
| Library articles | `content/library/*.md` (+ `index.json`) |
| FOCUS rules, durations, focus options | `content/configuration/lets-climb.json` |
| Plan defaults, goal thresholds and messages, session templates | `content/configuration/recommendation-rules.json` |
| Tips | `content/tips/tips.json` |
| Gym branding, classes, rewards | `content/gyms/gyms.json` |
| Research library | `content/research/references.json` |

Lesson rules:
- Keep the `id` unchanged. Completion history is stored against it, so edits never erase anyone's progress.
- Increase `version` when you make a meaningful change.
- `reviewStatus` is `draft`, `in-review` or `published`. All 13 lessons are currently **draft** and need review by gym staff or qualified instructors.
- Every lesson must have `## Getting Started`, `## Developing` and `## Experienced` sections (the validator checks).
- Sections are `## Headings`. `> **Label:** text` makes a callout. Tables, lists, bold and https links work. HTML is shown as text, never run.
- `sourceIds` must match ids in `references.json`. Every reference is marked `verified: false` until someone checks it.

Publishing: edit the file on GitHub (pencil icon) → commit to `main` → Netlify redeploys in about a minute. Check **Profile → Demo tools → Content check** (or the staff Content tab) for validation problems.

## Key rules (all in engine.js, all tested)

- One day with climbing and yoga = 1 activity day, 2 activities. Two climbing entries on one day = 1 climbing day.
- SHOW UP uses active days only. The climbing/other split is a suggestion, not a requirement.
- Changing your commitment adds a new plan from a given week; past weeks keep their old targets.
- Pauses freeze the day count; logs during a pause count toward lifetime totals only.
- Achievements are recalculated after every edit or delete; original earned dates are kept, and nothing is awarded twice.
- Pain → no workout, just guidance to stop and get professional advice. Fatigue → recovery suggestion.
- Adaptive suggestions never change a plan without the climber's approval.

## What isn't real yet

- **Authentication and storage are simulated** (browser localStorage). Passwords aren't secure; password reset shows a message instead of emailing.
- Photo uploads, email and push notifications, file downloads (CSV and data export open a copy dialog).
- Staff Markdown editor, additional programs, multi-gym climber memberships.
- The production stack in the spec (React + TypeScript + Vite) isn't set up yet. The engine and content files carry over unchanged.

## Path to production

1. Check the existing Mile High / Basecamp Supabase project and reuse its auth and hub tables (single sign-on across CraftClimbing apps).
2. Apply `supabase/schema.sql` as a migration in a **development** project first; create a separate production project.
3. Replace `js/store.js` with a Supabase-backed store with the same methods. Move achievement reconciliation and admin corrections into database functions.
4. Environment variables (Netlify → Site settings → Environment):
   - `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`: public, safe in the browser.
   - Never put the `service_role` key in the frontend or in Netlify's public build.
5. Deploy: connect the GitHub repo in Netlify, publish directory `.` (or `dist` after the Vite build is added).

## Backups

- Supabase Pro includes daily backups; the free tier does not give production-grade backups, so evaluate usage before launch.
- Weekly: `supabase db dump -f backup-$(date +%F).sql --data-only` to off-site storage.
- Restore drill (do it once before launch): create a scratch project, `psql <conn> -f backup.sql`, sign in as a test climber and confirm their history.
- Content is in Git, so every lesson version is recoverable from history.

## Tests

`node tests/run-node.js` runs 61 tests against the real config files, covering spec scenarios A–I, the counting rules, Show Up/Learn/Practice, rest weeks, progressive questions, rope-first guidance and the engagement scenarios (streaks, breaks, next best action, recaps, session summaries), and the navigation update (out-of-order learning, open catalog, LET'S CLIMB reinforcement, variety, recovery, completed curriculum).
