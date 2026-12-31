# Editing the curriculum

Everything climbers read or practice lives in this folder as Markdown or JSON. You can rewrite, add, reorder or hide content without touching the app's code. Climbers' progress is stored by stable **ids**, so editing titles or text never erases anyone's completed lessons or awards. Change an `id` only if you mean to create a new item.

After editing, open the app → Profile → Demo tools → **Content check**. It lists any broken links between files.

All content stays marked `reviewStatus: draft` until it has had instructional review.

## Lesson manager (no code needed)

Gym admins can do all of this from the app: **Staff console → Lessons**. It lists every lesson in order (Beginner by week, then Move Better and Climb Your Best by unit), and lets you edit, add, hide, delete and reorder lessons, FOCUS combinations and drills. Edits are saved in your browser and previewed across the app. **Review & publish** shows every change and sends them to GitHub as one pull request (you paste a fine-grained GitHub token once; it stays in your browser). Merging the pull request updates GitHub Pages; Netlify updates on "Push to Live". Lessons that are on GitHub can be hidden but not deleted, and their ids are locked.

## Levels: `programs/index.json`

| Level | Folder | Ordered by |
|---|---|---|
| Beginner | `programs/90-day-foundations/` | 13 program weeks (the 90-day journey) |
| Intermediate | `programs/move-better/` | 6 units (`"unitLabel": "Unit"`) |
| Advanced | `programs/climb-your-best/` | 6 units |

Each folder has a `program.json` whose `weeks[].lessons` list sets the order, plus one Markdown file per lesson (new lessons are named `<id>.md`). Lesson ids must be unique across all levels. Only the Beginner program drives the 90-day plan; the other levels are open journeys shown on LEARN after it. Lessons with `published: false` (for example the RAVE and REST placeholders) stay hidden until they're ready.

## Rope-first content and "Boulders OK"

Lessons, drills and FOCUS are written for rope climbing (auto belays and top rope). Bouldering tips go in one of two places, and climbers only see them if they turn on **Boulders OK** in their Profile:

- a callout that starts with `> **Boulders OK:**` (the **Boulders OK** button in the lesson editor makes one), or
- a section whose heading starts with `Boulders OK:` (for example `## Boulders OK: Climbing down boulders`). The whole section, up to the next heading, is hidden.

Staff always see everything.

## How the pieces connect

**LEARN explains the how and why; FOCUS gives the action.** Lessons point to the focuses that apply them, and focuses point to the drills climbers try.

```
lesson (programs/90-day-foundations/week-NN.md)
  └─ focuses: [focus ids]                 → combinations/<id>.md
        └─ featuredDrills: [drill ids]    → drills/<id>.md
```

## Lessons: `programs/<level>/<id>.md` (older Beginner lessons keep their `week-NN.md` names)

| Field | What it does |
|---|---|
| `id` | Stable lesson id. Progress is stored against it. |
| `title`, `summary`, `readTime`, `keyMessage` | What climbers see. `keyMessage` is the Key takeaway. |
| `sequence` | Recommended position. The order actually used is the `weeks` list in `program.json`, so to reorder lessons, reorder that list. |
| `concepts` | Concepts this lesson introduces (ids from `program.json → techniques`). |
| `complementaryConcepts` | Earlier concepts that pair well with this one. |
| `focuses` | Focus ids that apply this lesson, best first. The FOCUS button at the end of the lesson uses this list. **Every lesson needs at least one.** |
| `relatedDrills` | Drill ids the lesson relates to. |
| `reviewStatus` | `draft` or `published`. |

**Body sections:**
- Headings are shown in LEARN, except the practice headings listed in `configuration/lets-climb.json → lessonPracticeSections`. By default those are "How to practice", "Drill: …", the Getting Started / Developing / Experienced variations, "Tip of the week", "This week's challenge" and "Reflect".
- LEARN hides those practice sections. FOCUS shows them as "Practice ideas from the lesson".
- Each week in `program.json → weeks` lists its lessons in order: `"lessons": [{ "id": "silent-feet", "file": "week-02.md" }]`. A week can hold several lessons; add an entry (and its Markdown file) to that week's array. The `id` must match the file's front matter. Lessons open at `#lesson-<id>`.
- Never change an existing lesson's `id`: completion history is keyed by it. A new lesson starts as not completed for everyone.
- Optional `related: [article:terrain-guide, warmup:progressive-warm-up, drill:silent-feet]` lists items shown under **Go deeper** at the end of the lesson. Until a lesson has its own list, `configuration/lets-climb.json → lessonReading` supplies one.

## Focuses: `combinations/<id>.md` (and list the file in `combinations/index.json`)

| Field | What it does |
|---|---|
| `id`, `title`, `description` | What climbers see. |
| `goal` | **Your Goal Today**: one objective about discovery or awareness. Never a grade, route count, duration or "top out". |
| `featuredDrills` | The techniques to try: 1 for Getting Started, up to 2 for Developing, up to 3 for Experienced. |
| `supportingDrills` | Optional secondary cues. |
| `requiredFamiliarity` | Drills the climber should already know. Multi-technique focuses are only suggested once every featured technique is familiar. |
| `relatedLessons` | Lesson ids this focus applies. A focus can belong to several lessons. |
| `supportedLevels` | `getting-started`, `developing`, `experienced`. |
| `physicalDemand` | `low`, `adjustable` or `moderate`, for safety filtering. Adding techniques never means more intensity. |
| `beginnerFriendly`, `preferredDiscipline` | Instructional considerations. |
| `published: false` | Hides the focus everywhere without deleting it. |

## Drills: `drills/<id>.md`

The front matter covers the summary, `physicalDemand` and `introducedInLessons` (week tags like `week-02`). **`compatibleDrills`** decides which techniques may be combined; a pair is allowed if either drill lists the other.

**Body sections:**
- "How to do it" and "Cues".
- "Make it easier" and "Make it harder" are the variations shown for each practice level.
- `published: false` hides a drill.

## Everything else

| Content | File |
|---|---|
| Warm-up | `workouts/progressive-warm-up.md`, plus the short versions in `configuration/lets-climb.json → warmup` |
| Climbing tips | `tips/tips.json`. `drills` links a tip to drills; `published: false` hides a tip. |
| Articles (concepts, terrain, recovery, complementary fitness) | `library/<id>.md`. Articles with `category: fitness` appear in FOCUS; the others are linked from lessons under **Go deeper** (there is no separate library page). |
| Recommendation weights and technique limits | `configuration/lets-climb.json` (`weights`, `maxTechniques`) |
| Images and video | `image:` (put files in `content/media/` and use e.g. `content/media/silent-feet.jpg`), `imageAlt:` and `videoUrl:` (opens in a new tab) on lessons and drills. Leave them `null` until media is ready. |
