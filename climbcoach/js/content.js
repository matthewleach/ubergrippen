/* Loads everything under /content at start-up: config JSON and Markdown lessons.
   Edit those files (e.g. on GitHub) and the app picks up the changes on the next deploy. */
(function (root) {
  'use strict';
  const MD = root.CJ.MD;
  // Unpublished edits from the admin lesson manager live in this browser only (localStorage) and are
  // laid over the published files, so an admin can preview them before sending them to GitHub.
  const EDITS_KEY = 'cj-content-edits';
  const readEdits = () => { try { const e = JSON.parse(localStorage.getItem(EDITS_KEY) || 'null'); return e && e.files ? e : { files: {} }; } catch (x) { return { files: {} }; } };
  let edits = readEdits();
  const fetchRaw = async (p) => { const r = await fetch(p, { cache: 'no-cache' }); if (!r.ok) throw new Error(`${p}: ${r.status}`); return r.text(); };
  const getText = async (p) => { const e = edits.files[p]; if (e) { if (e.text === null) throw new Error(`${p}: removed in local edits`); return e.text; } return fetchRaw(p); };
  const getJSON = async (p) => JSON.parse(await getText(p));
  const DEFAULT_PROGRAMS = { programs: [{ id: '90-day-foundations', level: 'beginner' }] };

  async function load() {
    edits = readEdits();
    const base = 'content/';
    const [rules, achievements, program, refs, tips, gyms, questions, engagement, messages, milestones, warmupSrc] = await Promise.all([
      getJSON(base + 'configuration/recommendation-rules.json'), getJSON(base + 'configuration/achievements.json'),
      getJSON(base + 'programs/90-day-foundations/program.json'),
      getJSON(base + 'research/references.json'), getJSON(base + 'tips/tips.json'), getJSON(base + 'gyms/gyms.json'), getJSON(base + 'configuration/questions.json'),
      getJSON(base + 'configuration/engagement-rules.json'), getJSON(base + 'messages/encouragement.json'), getJSON(base + 'configuration/milestones.json'), getText(base + 'workouts/progressive-warm-up.md')
    ]);
    const refIds = refs.references.map(r => r.id); const problems = [];
    // programs/index.json lists the levels: the 90-day program (Beginner) first, then follow-on journeys.
    const progIndex = await getJSON(base + 'programs/index.json').catch(() => DEFAULT_PROGRAMS);
    // Weeks (or units) group one or more lessons (program.json → weeks[].lessons). Unpublished lessons are kept
    // in the catalog (for the admin lesson manager) but skipped everywhere climbers look.
    async function loadProgram(entry, json) {
      const dir = `${base}programs/${json.id}/`;
      const refsL = json.weeks.flatMap(w => (w.lessons || [{ id: w.lessonId, file: w.file }]).map((l, i) => ({ ...l, week: w.week, order: i + 1 })));
      const all = (await Promise.all(refsL.map(async (w) => {
        try {
          const src = await getText(dir + w.file); const parsed = MD.parseFrontMatter(src);
          problems.push(...MD.validateLesson(`${json.id}/${w.file}`, parsed, w.week, refIds));
          if (parsed.meta.id !== w.id) problems.push({ file: `${json.id}/program.json`, msg: `Lesson "${w.id}" points to ${w.file}, whose id is "${parsed.meta.id}"` });
          return { ...parsed.meta, meta: parsed.meta, file: w.file, path: dir + w.file, week: w.week, order: w.order, body: parsed.body, programId: json.id, level: entry.level || parsed.meta.level, hidden: parsed.meta.published === false };
        } catch (e) { problems.push({ file: `${json.id}/${w.file}`, msg: 'File missing or unreadable' }); return null; }
      }))).filter(Boolean);
      return { ...json, level: entry.level, path: dir + 'program.json', all, lessons: all.filter(l => !l.hidden) };
    }
    const programs = [];
    for (const entry of progIndex.programs) {
      try { const json = entry.id === program.id ? program : await getJSON(`${base}programs/${entry.id}/program.json`); programs.push(await loadProgram(entry, json)); }
      catch (e) { problems.push({ file: `programs/${entry.id}/program.json`, msg: 'File missing or unreadable' }); }
    }
    if (!programs.some(p => p.id === program.id)) programs.unshift(await loadProgram({ id: program.id, level: 'beginner' }, program));
    const main = programs.find(p => p.id === program.id);
    const lessons = main.lessons;
    // Intermediate and Advanced journeys: same lesson format, ordered by unit instead of program week.
    const tracks = programs.filter(p => p.id !== program.id);
    const trackLessons = tracks.flatMap(t => t.lessons.map(l => ({ ...l, track: t.id })));
    const ids = new Set();
    programs.flatMap(p => p.all).forEach(l => { if (ids.has(l.id)) problems.push({ file: l.file, msg: `Duplicate lesson id "${l.id}"` }); ids.add(l.id); });
    achievements.achievements.forEach(a => { if (!root.CJ.Engine.RULES[a.rule.type]) problems.push({ file: 'achievements.json', msg: `${a.id}: unknown rule type "${a.rule.type}"` }); });
    const qids = new Set(); questions.progressive.forEach(q => { if (qids.has(q.id)) problems.push({ file: 'questions.json', msg: `Duplicate question id "${q.id}"` }); qids.add(q.id); });
    // `published: false` in a file's front matter hides it everywhere without deleting it.
    const catalog = {};
    const loadSet = async (dir) => { const idx = await getJSON(`${base}${dir}/index.json`); const all = await Promise.all(idx.files.map(async f => { try { const p = MD.parseFrontMatter(await getText(`${base}${dir}/${f}`)); p.errors.forEach(e => problems.push({ file: `${dir}/${f}`, msg: e })); if (!p.meta.id || !p.meta.title) problems.push({ file: `${dir}/${f}`, msg: 'Missing id or title' }); return { ...p.meta, meta: p.meta, body: p.body, file: f, path: `${base}${dir}/${f}`, hidden: p.meta.published === false }; } catch (e) { problems.push({ file: `${dir}/${f}`, msg: 'File missing or unreadable' }); return null; } })).then(a => a.filter(Boolean)); catalog[dir] = { index: `${base}${dir}/index.json`, items: all }; return all.filter(x => !x.hidden); };
    const [drills, combinations, library, letsClimb] = await Promise.all([loadSet('drills'), loadSet('combinations'), loadSet('library'), getJSON(base + 'configuration/lets-climb.json')]);
    const dIds = new Set(drills.map(d => d.id)); const weekTags = new Set(program.weeks.map(w => 'week-' + String(w.week).padStart(2, '0')));
    drills.forEach(d => { (d.compatibleDrills || []).forEach(x => { if (!dIds.has(x)) problems.push({ file: `drills/${d.file}`, msg: `compatibleDrills: unknown drill "${x}"` }); }); (d.introducedInLessons || []).forEach(x => { if (!weekTags.has(x)) problems.push({ file: `drills/${d.file}`, msg: `introducedInLessons: unknown lesson "${x}"` }); }); });
    combinations.forEach(c => ['requiredFamiliarity', 'featuredDrills', 'supportingDrills'].forEach(k => (c[k] || []).forEach(x => { if (!dIds.has(x)) problems.push({ file: `combinations/${c.file}`, msg: `${k}: unknown drill "${x}"` }); })));
    // Lesson ↔ focus ↔ drill relationships (all in content metadata).
    const cIds = new Set(combinations.map(c => c.id)); const lIds = new Set(lessons.concat(trackLessons).map(l => l.id));
    lessons.concat(trackLessons).forEach(l => {
      const lf = `${l.programId}/${l.file}`;
      (l.focuses || []).forEach(x => { if (!cIds.has(x)) problems.push({ file: lf, msg: `focuses: unknown or unpublished focus "${x}"` }); });
      (l.relatedDrills || []).forEach(x => { if (!dIds.has(x)) problems.push({ file: lf, msg: `relatedDrills: unknown drill "${x}"` }); });
      if (!(l.focuses || []).some(x => cIds.has(x)) && !combinations.some(c => (c.relatedLessons || []).includes(l.id))) problems.push({ file: lf, msg: 'No focus applies this lesson yet (add one to focuses:)' });
    });
    combinations.forEach(c => (c.relatedLessons || []).forEach(x => { if (!lIds.has(x)) problems.push({ file: `combinations/${c.file}`, msg: `relatedLessons: unknown lesson "${x}"` }); }));
    tips.tips = tips.tips.filter(t => t.published !== false);
    const warmup = MD.parseFrontMatter(warmupSrc); warmup.errors.forEach(e => problems.push({ file: 'progressive-warm-up.md', msg: e }));
    milestones.milestones.forEach(m => { if (m.week != null && (m.week < 1 || m.week > program.weeks.length)) problems.push({ file: 'milestones.json', msg: `${m.id}: week ${m.week} is outside the program` }); if (m.day != null && (m.day < 0 || m.day > program.lengthDays)) problems.push({ file: 'milestones.json', msg: `${m.id}: day ${m.day} is outside the program` }); });
    (engagement.nextActionOrder || []).forEach(k => { if (!['paused', 'recovery', 'welcomeBack', 'quickStart', 'checkin', 'goalsMet', 'restAfterDemanding', 'lesson', 'practice', 'showUp', 'explore'].includes(k)) problems.push({ file: 'engagement-rules.json', msg: `Unknown next action "${k}"` }); });
    catalog.programs = programs;
    return { rules, achievements, program, refs, tips, gyms, questions, engagement, messages, milestones, warmup: { ...warmup.meta, body: warmup.body }, drills, combinations, library, letsClimb, lessons, tracks, trackLessons, catalog, edits, problems };
  }
  root.CJ.Content = { load, EDITS_KEY, readEdits, fetchRaw };
})(window);
