/* My Climbing Journey: rules engine.
   Pure functions only: no DOM, no storage. Everything configurable comes in as
   cfg = { rules, achievements, program, questions } loaded from /content.
   Climber state = { answers, prefs, enrollment, logs, lessonProgress, checkins, assessments, earned }.
   Runs in the browser (window.CJ.Engine) and in Node for tests. */
(function (root) {
  'use strict';

  // Three activity categories (Dec 3). Historical detailed types keep their original value and are aggregated:
  // rope, bouldering, climbing classes → Climbing; yoga, mobility → Yoga; strength, cardio → Strength; 'other' counts as an active day only.
  const CLIMB = ['climb', 'rope', 'boulder', 'instruction'];
  const YOGA = ['yoga', 'mobility'];
  const STRENGTH = ['strength', 'cardio'];
  const COMPLEMENTARY = [...YOGA, ...STRENGTH];
  const categoryOf = (t) => CLIMB.includes(t) ? 'climbing' : YOGA.includes(t) ? 'yoga' : STRENGTH.includes(t) ? 'strength' : null;
  const TECHNIQUE_TYPES = ['instruction'];

  /* ---------- dates ('YYYY-MM-DD', compared in UTC so DST never shifts a day) ---------- */
  const toUTC = (d) => { const [y, m, dd] = d.split('-').map(Number); return Date.UTC(y, m - 1, dd); };
  const dayDiff = (a, b) => Math.round((toUTC(b) - toUTC(a)) / 86400000);
  const addDays = (d, n) => new Date(toUTC(d) + n * 86400000).toISOString().slice(0, 10);
  const localToday = (offsetDays = 0) => {
    const n = new Date(); n.setDate(n.getDate() + offsetDays);
    return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;
  };
  const mondayOf = (d) => { const wd = (new Date(toUTC(d)).getUTCDay() + 6) % 7; return addDays(d, -wd); };

  /* ---------- program calendar with pauses ---------- */
  function inPause(enr, date) { return (enr.pauses || []).some(p => date >= p.from && (p.to == null || date < p.to)); }
  function programDayAt(enr, date) {
    if (!enr || !enr.startDate || date < enr.startDate) return 0;
    let day = dayDiff(enr.startDate, date) + 1;
    for (const p of enr.pauses || []) {
      if (p.from > date) continue;
      const end = p.to == null || p.to > date ? addDays(date, 1) : p.to;
      day -= Math.max(0, dayDiff(p.from, end));
    }
    return Math.max(day, inPause(enr, date) ? day : 1);
  }
  function weekOf(enr, date) {
    if (!enr || !enr.startDate || date < enr.startDate || inPause(enr, date)) return null;
    return Math.floor((programDayAt(enr, date) - 1) / 7) + 1;
  }
  function phaseFor(program, day) {
    const d = Math.min(Math.max(day, 1), program.lengthDays);
    return program.phases.find(p => d >= p.fromDay && d <= p.toDay) || program.phases[program.phases.length - 1];
  }
  const releasedWeeks = (program, day) => day <= 0 ? 1 : Math.min(program.weeks.length, Math.ceil(day / 7));
  const programWeek = (program, w) => program.weeks.find(x => x.week === w) || null;
  // Lessons in curriculum order. Weeks hold one or more lessons; the count is never assumed.
  // Prefers loaded lesson content (cfg.lessons, published only); falls back to program.json ids.
  function lessonList(cfg) {
    if (cfg.lessons && cfg.lessons.length) return cfg.lessons.filter(Boolean).slice().sort((a, b) => a.week - b.week || (a.order || 0) - (b.order || 0));
    return cfg.program.weeks.flatMap(w => (w.lessons || (w.lessonId ? [{ id: w.lessonId }] : [])).map((l, i) => ({ id: l.id, week: w.week, order: i + 1 })));
  }
  const weekLessons = (cfg, w) => lessonList(cfg).filter(l => l.week === w);

  /* ---------- what the app has learned about the climber ---------- */
  // Merges the effects of every progressive answer (questions.json) into one object.
  function effects(cfg, state) {
    const out = { cautious: false, defaultMinutes: null, preferredClimb: null, classGoals: [], tips: [] };
    const pa = (state.prefs || {}).answers || {};
    for (const q of (cfg.questions || {}).progressive || []) {
      if (!(q.id in pa)) continue;
      const opt = q.options.find(o => String(o.value) === String(pa[q.id])); if (!opt) continue;
      const e = opt.effects || {};
      if (e.cautious) out.cautious = true;
      if (e.defaultMinutes) out.defaultMinutes = e.defaultMinutes;
      if (e.preferredClimb) out.preferredClimb = e.preferredClimb;
      (e.classGoals || []).forEach(g => out.classGoals.push(g));
      if (opt.tip) out.tips.push({ questionId: q.id, text: opt.tip });
    }
    return out;
  }
  function isCautious(cfg, state) {
    const a = state.answers || {};
    return cfg.rules.cautiousProfiles.stages.includes(a.stage) || effects(cfg, state).cautious;
  }
  // Rope climbing is the recommended starting point; bouldering stays easy for newer and cautious climbers.
  function ropeFirst(cfg, state) {
    const rf = cfg.rules.ropeFirst; if (!rf) return false;
    return rf.stages.includes((state.answers || {}).stage) || isCautious(cfg, state);
  }
  const lessonLevel = (cfg, state) => ((state.prefs || {}).level) || cfg.rules.levelFromStage[(state.answers || {}).stage] || 'developing';

  // The next progressive question for a moment in the app, or null. Never repeats an answered or skipped question,
  // and asks at most `maxProgressivePerDay` per day.
  function nextQuestion(cfg, state, where, info, today) {
    const Q = cfg.questions; const prefs = state.prefs || {}; const pa = prefs.answers || {}; const skipped = prefs.skipped || [];
    const askedToday = (prefs.askedOn || {})[today] || 0;
    if (askedToday >= (Q.maxProgressivePerDay || 1)) return null;
    const enr = state.enrollment; const week = enr ? Math.max(1, Math.ceil(programDayAt(enr, today) / 7)) : 0;
    const logs = state.logs || [];
    // Re-check: an answer older than recheckWeeks comes back once in the weekly check-in ("Still the same?").
    const on = prefs.answeredOn || {};
    const re = where === 'checkin' && Q.progressive.find(q => q.recheckWeeks && q.id in pa && (!q.whenStage || q.whenStage.includes((state.answers || {}).stage))
      && dayDiff(on[q.id] || (enr && enr.startDate) || today, today) >= q.recheckWeeks * 7);
    if (re) return { ...re, recheck: true, current: pa[re.id] };
    return Q.progressive.find(q => {
      if (q.id in pa || skipped.includes(q.id) || !q.where.includes(where)) return false;
      if (q.minWeek && week < q.minWeek) return false;
      if (q.minLogs && logs.length < q.minLogs) return false;
      if (q.afterTypes && !logs.some(l => q.afterTypes.includes(l.type))) return false;
      if (q.whenStage && !q.whenStage.includes((state.answers || {}).stage)) return false;
      if (q.afterLesson && !((state.lessonProgress || {})[q.afterLesson] || {}).completedAt) return false;
      if (q.afterLesson && where === 'lesson' && info && info.lessonId && info.lessonId !== q.afterLesson) return false;
      return true;
    }) || null;
  }

  /* ---------- plan ---------- */
  function buildPlan(cfg, state) {
    const rules = cfg.rules; const a = state.answers || {};
    const days = Math.max(1, Math.min(Number(a.weeklyDays) || 2, 5));
    const row = rules.weeklyPlans[String(days)];
    const cautious = isCautious(cfg, state);
    let climbing = row.climbing;
    if (!cautious && rules.experiencedStages.includes(a.stage) && row.climbingExperienced) climbing = row.climbingExperienced;
    if (cautious) climbing = Math.min(climbing, 2);
    climbing = Math.min(climbing, days);
    const complementary = Math.max(0, days - climbing);
    const acts = a.activities || [];
    const split = splitComplementary(complementary, acts);
    const targets = { activityDays: days, climbing, complementary, yoga: split.yoga, strength: split.strength, practice: rules.weeklyObjectives.practiceSessions, lesson: 1 };
    const compNames = ['yoga', 'strength', 'cardio', 'mobility'].filter(x => acts.includes(x));
    const compLabel = compNames.length ? compNames.map(x => ({ yoga: 'yoga', strength: 'strength training', cardio: 'cardio', mobility: 'stretching' }[x])).join(' or ') : 'yoga, fitness or an easy walk';
    const notes = [];
    if (cautious && days >= 3) notes.push('We\'ve kept climbing to two days a week to start, with recovery in between. You can change this any time.');
    if (ropeFirst(cfg, state) && (a.activities || []).includes('boulder')) notes.push(rules.ropeFirst.planNote);
    if (complementary) notes.push(complementary === 1 ? `Your other day is for ${compLabel}. It supports your climbing and rests your fingers.` : `Your other ${complementary} days are for ${compLabel}. They support your climbing and rest your fingers.`);
    return { targets, notes, cautious, compLabel };
  }
  // Split "other activity" days between yoga and strength based on chosen activities (yoga first). No interest → no ring.
  function splitComplementary(n, acts) {
    const y = (acts || []).some(x => YOGA.includes(x)); const st = (acts || []).some(x => STRENGTH.includes(x));
    if (y && st) return { yoga: Math.ceil(n / 2), strength: Math.floor(n / 2) };
    return { yoga: y ? n : 0, strength: st ? n : 0 };
  }
  // Ring targets for a week; older plans without yoga/strength targets are derived the same way.
  function ringTargets(t, answers) {
    if (!t) return { climbing: 0, yoga: 0, strength: 0, activityDays: 0 };
    const sp = t.yoga != null ? { yoga: t.yoga, strength: t.strength || 0 } : splitComplementary(t.complementary || 0, (answers || {}).activities);
    return { climbing: t.climbing || 0, yoga: sp.yoga, strength: sp.strength, activityDays: t.activityDays };
  }
  function targetsForWeek(enr, week) {
    const plans = (enr.weeklyPlans || []).filter(p => p.fromWeek <= week).sort((x, y) => x.fromWeek - y.fromWeek);
    return plans.length ? plans[plans.length - 1].targets : null;
  }

  /* ---------- counting ---------- */
  function statsFor(logs) {
    const days = new Set(), climb = new Set(), comp = new Set(), tech = new Set(), techniques = new Set(), yoga = new Set(), strength = new Set();
    for (const l of logs) {
      days.add(l.date);
      if (CLIMB.includes(l.type)) climb.add(l.date);
      if (COMPLEMENTARY.includes(l.type)) comp.add(l.date);
      if (YOGA.includes(l.type)) yoga.add(l.date);
      if (STRENGTH.includes(l.type)) strength.add(l.date);
      if ((l.techniques && l.techniques.length) || TECHNIQUE_TYPES.includes(l.type)) tech.add(l.date);
      (l.techniques || []).forEach(t => techniques.add(t));
    }
    return { activityDays: days.size, climbing: climb.size, complementary: comp.size, yoga: yoga.size, strength: strength.size, technique: tech.size, activities: logs.length, techniques };
  }
  const showedUp = (s, t) => !!t && s.activityDays >= t.activityDays;
  // Show Up / Learn / Practice for each program week so far.
  function weeksSummary(cfg, state, today) {
    const enr = state.enrollment; if (!enr || !enr.startDate) return [];
    const day = programDayAt(enr, today); const cur = Math.max(1, Math.ceil(day / 7));
    const byWeek = {};
    for (const l of state.logs || []) { const w = weekOf(enr, l.date); if (w) (byWeek[w] = byWeek[w] || []).push(l); }
    const lp = state.lessonProgress || {}; const rest = enr.restWeeks || [];
    const need = cfg.rules.weeklyObjectives.practiceSessions || 1;
    const out = [];
    for (let w = 1; w <= cur; w++) {
      const logs = byWeek[w] || []; const t = targetsForWeek(enr, w); const s = statsFor(logs);
      const pw = programWeek(cfg.program, w); const wl = weekLessons(cfg, w);
      const lesson = wl.map(l => lp[l.id] || {}).find(p => p.completedAt) || {};
      const tech = pw ? pw.technique : null;
      const practiceCount = logs.filter(l => (l.techniques || []).length && (!tech || l.techniques.includes(tech))).length;
      const challengeThisWeek = wl.some(l => (lp[l.id] || {}).challengeAt && weekOf(enr, lp[l.id].challengeAt) === w);
      const showUp = showedUp(s, t);
      // LEARN: this week's curriculum lesson is done, any lesson was completed this week, or the curriculum is finished.
      const learnedThisWeek = Object.values(lp).some(p => p.completedAt && weekOf(enr, p.completedAt) === w);
      const allDone = lessonList(cfg).every(x => (lp[x.id] || {}).completedAt);
      const learn = wl.length ? (!!lesson.completedAt || learnedThisWeek || allDone) : (learnedThisWeek || null);
      const practice = practiceCount >= need || challengeThisWeek;
      out.push({ week: w, stats: s, targets: t, showUp, learn, practice, practiceCount, full: showUp && learn !== false,
        met: showUp, rest: rest.includes(w), finished: w < cur,
        balanced: !!t && t.complementary > 0 && s.climbing >= t.climbing && s.complementary >= t.complementary });
    }
    return out;
  }
  function climbingDaySet(logs) { return new Set((logs || []).filter(l => CLIMB.includes(l.type)).map(l => l.date)); }

  /* ---------- completion ---------- */
  function completion(cfg, state, today) {
    const enr = state.enrollment; const c = cfg.program.completionCriteria; const rw = cfg.rules.weeklyObjectives.restWeeksCountTowardCompletion || 0;
    const weeks = weeksSummary(cfg, state, today).filter(w => w.week <= cfg.program.weeks.length);
    const shown = weeks.filter(w => w.showUp).length + Math.min(rw, weeks.filter(w => w.rest && !w.showUp).length);
    const all = lessonList(cfg); const lessons = Object.values(state.lessonProgress || {}).filter(p => p.completedAt).length;
    const techniques = statsFor(state.logs || []).techniques.size;
    const reflected = (state.assessments || []).some(x => x.kind === 'day90');
    const day = enr ? programDayAt(enr, today) : 0;
    const items = [
      { id: 'show-up', label: `Show up for your weekly goal in ${c.showUpWeeks} weeks`, have: shown, need: c.showUpWeeks, note: rw ? `Up to ${rw} rest weeks count.` : '' },
      { id: 'learn', label: `Complete ${c.lessonsCompleted} of ${all.length} lessons`, have: lessons, need: c.lessonsCompleted },
      { id: 'practice', label: `Practice ${c.techniquesPracticed} different techniques`, have: techniques, need: c.techniquesPracticed },
      { id: 'reflect', label: 'Complete your Day 90 reflection', have: reflected ? 1 : 0, need: 1 }
    ];
    return { day, reachedDay90: day >= cfg.program.lengthDays, items, allMet: items.every(i => i.have >= i.need) };
  }

  /* ---------- achievements ---------- */
  const RULES = {
    climbingDays: (r, x) => ({ have: x.climbDays.size, need: r.count }),
    climbingDaysInWeek: (r, x) => ({ have: x.maxClimbInWeek, need: r.count }),
    showUpWeeks: (r, x) => ({ have: x.weeks.filter(w => w.showUp).length, need: r.count }),
    weeksMet: (r, x) => ({ have: x.weeks.filter(w => w.showUp).length, need: r.count }),
    fullWeeks: (r, x) => ({ have: x.weeks.filter(w => w.full).length, need: r.count }),
    practiceWeeks: (r, x) => ({ have: x.weeks.filter(w => w.practice).length, need: r.count }),
    restWeek: (r, x) => ({ have: x.weeks.some(w => w.rest) ? 1 : 0, need: 1 }),
    challenge: (r, x) => ({ have: x.lp[r.lessonId] && x.lp[r.lessonId].challengeAt ? 1 : 0, need: 1 }),
    lessonsCompleted: (r, x) => ({ have: Object.values(x.lp).filter(p => p.completedAt).length, need: r.count }),
    techniquesPracticed: (r, x) => ({ have: x.stats.techniques.size, need: r.count }),
    activityAny: (r, x) => ({ have: x.logs.filter(l => r.types.includes(l.type)).length, need: r.count }),
    activityGroups: (r, x) => ({ have: r.groups.filter(g => x.logs.some(l => g.includes(l.type))).length, need: r.groups.length }),
    balancedWeek: (r, x) => ({ have: x.weeks.some(w => w.balanced) ? 1 : 0, need: 1 }),
    returnAfterGap: (r, x) => { const d = [...x.climbDays].sort(); let ok = 0; for (let i = 1; i < d.length; i++) if (dayDiff(d[i - 1], d[i]) >= r.days) ok = 1; return { have: ok, need: 1 }; },
    programDay: (r, x) => ({ have: Math.min(x.day, r.day), need: r.day }),
    programComplete: (r, x) => ({ have: x.completion.allMet ? 1 : 0, need: 1 }),
    questionsAnswered: (r, x) => ({ have: Object.keys(x.pa).length, need: r.count }),
    journeyStarted: (r, x) => ({ have: x.day >= 1 ? 1 : 0, need: 1 }),
    streakWeeks: (r, x) => ({ have: x.streak.longest, need: r.count })
  };
  function maxClimbInWeek(state) {
    const enr = state.enrollment; const byWeek = {};
    for (const d of climbingDaySet(state.logs)) { const w = enr && weekOf(enr, d); const key = w ? 'p' + w : 'm' + mondayOf(d); byWeek[key] = (byWeek[key] || 0) + 1; }
    return Math.max(0, ...Object.values(byWeek));
  }
  function evaluateAchievements(cfg, state, today) {
    const x = { logs: state.logs || [], climbDays: climbingDaySet(state.logs), lp: state.lessonProgress || {}, pa: (state.prefs || {}).answers || {},
      weeks: weeksSummary(cfg, state, today), stats: statsFor(state.logs || []), maxClimbInWeek: maxClimbInWeek(state),
      day: state.enrollment ? programDayAt(state.enrollment, today) : 0, completion: completion(cfg, state, today), streak: consistency(cfg, state, today) };
    return cfg.achievements.achievements.map(def => {
      const fn = RULES[def.rule.type];
      if (!fn) return { def, have: 0, need: 1, earned: false, unknownRule: true };
      const p = fn(def.rule, x);
      return { def, have: Math.min(p.have, p.need), need: p.need, earned: p.have >= p.need };
    });
  }
  function reconcileEarned(prev, evals, today) {
    const next = {}; const fresh = [];
    for (const e of evals) if (e.earned) { next[e.def.id] = prev[e.def.id] || today; if (!prev[e.def.id]) fresh.push(e.def.id); }
    return { earned: next, fresh, revoked: Object.keys(prev).filter(k => !next[k]) };
  }

  /* ---------- What should I do today? ---------- */
  function todaySession(cfg, state, today, minutes, feeling, lessonTitle) {
    const r = cfg.rules.readiness[feeling || 'normal'] || cfg.rules.readiness.normal;
    if (r.mode === 'stop' || r.mode === 'recovery') return { mode: r.mode, message: r.message, blocks: r.mode === 'recovery' ? [['10–20', 'Gentle walk or easy cycling'], ['10', 'Easy, comfortable stretching'], ['', 'Rest, hydrate and sleep well']] : [] };
    const m = Number(minutes) || effects(cfg, state).defaultMinutes || 60;
    const key = m <= 45 ? '30' : m <= 75 ? '60' : '90';
    let blocks = cfg.rules.sessionTemplates[key].map(([t, txt]) => [t, txt.replace("this week's technique", lessonTitle ? `"${lessonTitle}"` : "this week's technique")]);
    const notes = [];
    if (r.mode === 'light') { notes.push(r.message); blocks = blocks.map(([t, txt]) => [t, txt.replace('Comfortable to moderately challenging', 'Comfortable').replace('Focused climbing', 'Easy, comfortable climbing')]); }
    if (m > 120) notes.push('On longer visits, add more rest and variety rather than more intensity.');
    const yesterday = addDays(today, -1);
    if ((state.logs || []).some(l => l.date === yesterday && CLIMB.includes(l.type) && l.intensity === 'challenging')) notes.push('You had a challenging session yesterday, so keep today comfortable, or choose yoga or mobility instead.');
    const enr = state.enrollment; const w = enr && weekOf(enr, today); const t = enr && w && targetsForWeek(enr, w);
    if (t) {
      const s = statsFor((state.logs || []).filter(l => weekOf(enr, l.date) === w));
      if (s.climbing >= t.climbing && t.complementary > s.complementary) notes.push('You\'ve climbed as much as planned this week. Yoga, fitness or mobility would round out your week nicely.');
      else if (s.activityDays >= t.activityDays) notes.push('You\'ve already shown up for this week. Anything today is a bonus, so keep it enjoyable.');
    }
    if (ropeFirst(cfg, state)) notes.push(cfg.rules.ropeFirst.sessionNote);
    if (isCautious(cfg, state)) notes.push('Rest a few minutes between climbs. Climbing time isn\'t continuous.');
    return { mode: r.mode, blocks, notes, minutes: m };
  }

  /* ---------- adaptive suggestions after a check-in (never applied automatically) ---------- */
  function adaptiveSuggestions(cfg, state, today, checkin) {
    const out = []; const ad = cfg.rules.adaptive;
    const done = weeksSummary(cfg, state, today).filter(w => w.finished && !w.rest);
    const missed = done.slice(-ad.missedWeeksBeforeSuggestingSmaller);
    if (missed.length >= ad.missedWeeksBeforeSuggestingSmaller && missed.every(w => !w.showUp)) {
      const cur = targetsForWeek(state.enrollment, Math.max(1, Math.ceil(programDayAt(state.enrollment, today) / 7)));
      if (cur && cur.activityDays > 1) out.push({ id: 'smaller', tone: 'support', text: `Life gets busy. Would ${cur.activityDays - 1} day${cur.activityDays - 1 > 1 ? 's' : ''} a week feel more manageable for now? Showing up regularly matters more than how often.`, action: 'reduce' });
    }
    const met = done.slice(-ad.metWeeksBeforeCelebrating);
    if (met.length >= ad.metWeeksBeforeCelebrating && met.every(w => w.showUp)) out.push({ id: 'celebrate', tone: 'celebrate', text: `${ad.metWeeksBeforeCelebrating} weeks in a row of showing up. That's a habit forming! For a bonus, try an earlier technique on a slightly steeper wall.` });
    if (checkin) {
      if (checkin.body === 'tired') out.push({ id: 'fatigue', tone: 'care', text: 'You mentioned feeling tired. Keep next week\'s sessions comfortable, or take a rest week. It won\'t count against you.', action: 'rest' });
      if (checkin.body === 'sore-pain') out.push({ id: 'pain', tone: 'care', text: 'If discomfort is persistent or getting worse, avoid activities that aggravate it and check in with a qualified health professional. A rest week won\'t count against you.', action: 'rest' });
      if ((checkin.confidence || 3) <= 2) out.push({ id: 'confidence', tone: 'support', text: 'Confidence grows on climbs that feel comfortable. Spend more time on easier routes this week.' });
    }
    return out;
  }

  /* ---------- engagement: streaks, breaks, next best action, recaps, session summary ---------- */
  // Consistency streaks: a successful week = SHOW UP met. Planned breaks pause the streak; a finished,
  // unsuccessful, unplanned week ends the current streak. Lifetime and longest are always kept.
  function consistency(cfg, state, today) {
    let run = 0, longest = 0, lifetime = 0, paused = 0, breaks = 0;
    for (const w of weeksSummary(cfg, state, today)) {
      if (w.showUp) { lifetime++; run++; longest = Math.max(longest, run); continue; }
      if (w.rest) { breaks++; if (run) paused++; continue; }
      if (!w.finished) continue;
      run = 0; paused = 0;
    }
    return { current: run, longest, lifetime, pausedInStreak: paused, breakWeeks: breaks };
  }
  const lastLogDate = (state) => (state.logs || []).reduce((a, l) => l.date > a ? l.date : a, '');
  function recentReadiness(cfg, state, today) {
    const win = (cfg.engagement || {}).recentReadinessDays || 3; const r = (state.prefs || {}).readiness;
    const fromToday = r && r.date && dayDiff(r.date, today) < win ? r.value : null;
    const ci = [...(state.checkins || [])].sort((a, b) => (a.at || '') < (b.at || '') ? 1 : -1)[0];
    const fromCheckin = ci && ci.at && dayDiff(ci.at, today) < 7 ? ({ 'sore-pain': 'pain', tired: 'tired' }[ci.body] || null) : null;
    return fromToday || fromCheckin || null;
  }
  // Two demanding climbing days in the recent window: suggest rest rather than more exercise.
  function recentlyDemanding(cfg, state, today) {
    const win = (cfg.engagement || {}).demandingWindowDays || 2;
    const recent = (state.logs || []).filter(l => CLIMB.includes(l.type) && dayDiff(l.date, today) >= 0 && dayDiff(l.date, today) < win);
    const days = new Set(recent.map(l => l.date));
    return days.size >= 2 || recent.filter(l => l.intensity === 'challenging').length >= 2;
  }
  // One next best action, following the priority order in engagement-rules.json.
  function nextAction(cfg, state, today) {
    const enr = state.enrollment; if (!enr) return null;
    const eng = cfg.engagement || {}; const day = programDayAt(enr, today); const cur = Math.max(1, Math.ceil(day / 7));
    const weeks = weeksSummary(cfg, state, today); const w = weeks[weeks.length - 1];
    const readiness = recentReadiness(cfg, state, today); const last = lastLogDate(state);
    const prevWeek = cur - 1;
    const checks = {
      paused: () => (enr.pauses || []).some(p => p.to == null) && { id: 'paused', act: 'resume' },
      recovery: () => (readiness === 'pain' || readiness === 'fatigued') && { id: 'recovery', readiness },
      welcomeBack: () => day > (eng.absenceDays || 21) && (!last || dayDiff(last, today) >= (eng.absenceDays || 21)) && !(((state.prefs || {}).welcomeBackSeen || '') > last) && { id: 'welcomeBack', daysAway: last ? dayDiff(last, today) : null },
      quickStart: () => !(state.logs || []).length && { id: 'quickStart' },
      checkin: () => prevWeek >= 1 && !(state.checkins || []).some(c => c.week === prevWeek) && !(state.checkinSkipped || []).includes(prevWeek) && !(enr.restWeeks || []).includes(prevWeek) && { id: 'checkin', week: prevWeek },
      goalsMet: () => w && !w.rest && w.showUp && w.learn !== false && { id: 'goalsMet' },
      restAfterDemanding: () => recentlyDemanding(cfg, state, today) && { id: 'rest' },
      lesson: () => w && w.learn === false && recommendedLesson(cfg, state) && { id: 'lesson', week: recommendedLesson(cfg, state).week },
      practice: () => w && !w.rest && !w.practice && { id: 'practice', technique: (programWeek(cfg.program, cur) || {}).technique || null, showUpMet: !!w.showUp },
      showUp: () => w && !w.rest && !w.showUp && { id: 'showUp', remaining: w.targets ? w.targets.activityDays - w.stats.activityDays : null },
      explore: () => ({ id: 'explore' })
    };
    if (w && w.rest && !readiness) return { id: 'onBreak', week: cur };
    for (const k of eng.nextActionOrder || Object.keys(checks)) { const r = checks[k] && checks[k](); if (r) return r; }
    return { id: 'explore' };
  }
  // Recap of one program week, built only from recorded data.
  function weeklyRecap(cfg, state, week, today) {
    const w = weeksSummary(cfg, state, today).find(x => x.week === week); if (!w) return null;
    const enr = state.enrollment; const logs = (state.logs || []).filter(l => weekOf(enr, l.date) === week);
    const count = (types) => new Set(logs.filter(l => types.includes(l.type)).map(l => l.date)).size;
    const lessons = Object.entries(state.lessonProgress || {}).filter(([, p]) => p.completedAt && weekOf(enr, p.completedAt) === week).map(([id]) => id);
    const techniques = [...new Set(logs.flatMap(l => l.techniques || []))];
    const pw = programWeek(cfg.program, week); const next = programWeek(cfg.program, week + 1);
    const practiceVisits = pw && pw.technique ? logs.filter(l => (l.techniques || []).includes(pw.technique)).length : 0;
    let celebrate = null;
    if (w.showUp) celebrate = 'You reached your personal activity goal.';
    else if (practiceVisits >= 2) celebrate = `You practiced this week's technique on ${practiceVisits} visits.`;
    else if (techniques.length) celebrate = `You practiced ${techniques.length === 1 ? 'a technique' : techniques.length + ' techniques'} this week.`;
    else if (lessons.length) celebrate = 'You completed a lesson this week.';
    else if (w.stats.activityDays) celebrate = `You made time to be active on ${w.stats.activityDays === 1 ? 'one day' : w.stats.activityDays + ' days'}.`;
    return { week, rest: w.rest, reason: ((enr.breakReasons || {})[week]) || null, showUp: w.showUp, learn: w.learn, practice: w.practice,
      climbingDays: count(CLIMB), yoga: count(['yoga', 'mobility']), fitness: count(['strength', 'cardio']), activityDays: w.stats.activityDays,
      target: w.targets ? w.targets.activityDays : null, lessons, techniques, focusLessonId: (weekLessons(cfg, week).find(l => lessonStatus(state, l.id) !== 'completed') || weekLessons(cfg, week)[0] || {}).id || null, nextLessonId: next ? ((weekLessons(cfg, week + 1)[0] || {}).id || null) : null, celebrate };
  }
  // What to say right after a log is saved. Only facts supported by the recorded data.
  function sessionSummary(cfg, state, log, today) {
    const enr = state.enrollment; const logs = state.logs || []; const before = logs.filter(l => l.id !== log.id);
    const label = (t) => (cfg.program.techniques.find(x => x.id === t) || {}).label || t;
    const out = []; const firsts = [];
    const w = enr ? weekOf(enr, log.date) : null;
    const nth = (n) => ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh'][n - 1] || `${n}th`;
    if (CLIMB.includes(log.type)) {
      if (w) { const n = new Set(logs.filter(l => CLIMB.includes(l.type) && weekOf(enr, l.date) === w && l.date <= log.date).map(l => l.date)).size; out.push({ id: 'week-climb', text: `That's your ${nth(n)} climbing day this week.` }); }
      out.push({ id: 'lifetime', text: `You've logged ${climbingDaySet(logs).size} climbing day${climbingDaySet(logs).size === 1 ? '' : 's'} in total.` });
    } else if (COMPLEMENTARY.includes(log.type)) {
      const n = new Set(logs.filter(l => COMPLEMENTARY.includes(l.type)).map(l => l.date)).size; out.push({ id: 'lifetime-comp', text: `${n} yoga, fitness or mobility day${n === 1 ? '' : 's'} logged so far.` });
    }
    if ((log.techniques || []).length) out.push({ id: 'technique', text: `You practiced ${log.techniques.map(label).join(' and ')}.` });
    if (w) {
      const t = targetsForWeek(enr, w); const upTo = (arr) => arr.filter(l => weekOf(enr, l.date) === w && l.date <= log.date); const prevStats = statsFor(upTo(before)); const nowStats = statsFor(upTo(logs));
      if (t && showedUp(nowStats, t) && !showedUp(prevStats, t)) out.push({ id: 'goal', text: 'You\'ve reached this week\'s activity goal.' });
    }
    if (!before.length) firsts.push('First activity logged');
    if (CLIMB.includes(log.type) && !before.some(l => CLIMB.includes(l.type))) firsts.push('First climbing day');
    if ((log.techniques || []).length && !before.some(l => (l.techniques || []).length)) firsts.push('First technique practiced');
    if (['yoga', 'mobility'].includes(log.type) && !before.some(l => ['yoga', 'mobility'].includes(l.type))) firsts.push('First yoga or mobility session');
    const last = before.filter(l => l.date < log.date).reduce((a, l) => l.date > a ? l.date : a, '');
    if (last && dayDiff(last, log.date) >= ((cfg.engagement || {}).absenceDays || 21)) firsts.push('First activity back after a break');
    return { bullets: out, firsts };
  }
  // Learn It in Person: one or two classes that fit this climber, from each class's configurable suggestWhen rules.
  function recommendClasses(gym, state, lessonTechnique, max = 2) {
    const a = (state && state.answers) || {}; const has = (arr, v) => (arr || []).some(x => (Array.isArray(v) ? v : [v]).includes(x));
    return ((gym && gym.classes) || []).filter(k => k.status === 'available' && k.suggestWhen).map(k => {
      const w = k.suggestWhen; let why = null;
      if (w.belay && has(w.belay, a.belay || [])) why = 'belay';
      else if (w.stage && w.stage.includes(a.stage)) why = 'stage';
      else if (w.lessonTechniques && w.lessonTechniques.includes(lessonTechnique)) why = 'lesson';
      else if (w.activities && has(w.activities, a.activities || [])) why = 'activities';
      else if (w.goals && has(w.goals, a.goals || [])) why = 'goals';
      return why ? { cls: k, why, score: (w.priority || 0) + (why === 'goals' ? 0 : 5) } : null;
    }).filter(Boolean).sort((x, y) => y.score - x.score).slice(0, max);
  }
  // "A Moment to Remember": one of the climber's own past "proud" notes, never from today, rotating daily.
  // Personal "proud" notes: older ones saved on activity logs, newer ones saved from FOCUS ("A Moment to Be Proud Of").
  function proudMoments(state) {
    const fromLogs = ((state && state.logs) || []).filter(l => l.accomplishment && String(l.accomplishment).trim()).map(l => ({ id: l.id, kind: 'log', date: l.date, text: l.accomplishment, type: l.type, createdAt: l.createdAt || '' }));
    const fromFocus = ((state && state.reflections) || []).filter(x => x.text && String(x.text).trim()).map(x => ({ id: x.id, kind: 'reflection', date: x.date, text: x.text, focusTitle: x.focusTitle || null, createdAt: x.createdAt || '' }));
    return fromLogs.concat(fromFocus).sort((a, b) => a.date === b.date ? (a.createdAt < b.createdAt ? -1 : 1) : a.date < b.date ? -1 : 1);
  }
  function pickMoment(state, today) {
    const list = proudMoments(state).filter(m => m.date < today).map(m => ({ ...m, accomplishment: m.text }));
    if (!list.length) return null; const n = Math.round(Date.parse(today + 'T12:00:00Z') / 864e5);
    return list[n % list.length];
  }
  // Short contextual greeting category (calm, never guilt-driven, never claims accomplishments).
  function greetingCategory(cfg, state, today) {
    const e = state.enrollment; if (!e) return 'greetFirst';
    const logs = state.logs || []; const last = logs.map(l => l.date).filter(d => d <= today).sort().pop();
    if (!logs.length) return 'greetFirst';
    if (last && dayDiff(last, today) >= 14) return 'greetWelcomeBack';
    if (programDayAt(e, today) > 90) return 'greetDone';
    return new Date(today + 'T12:00:00Z').getUTCDay() === 1 ? 'greetNewWeek' : 'greetReady';
  }
  // Home: which THIS WEEK button gets the orange highlight. A suggestion only; nothing is locked.
  function homeHighlight(cfg, state, today) {
    const logged = (state.logs || []).some(l => l.date === today);
    const lessonToday = Object.values(state.lessonProgress || {}).some(p => p && p.completedAt === today);
    if (lessonToday && logged) return 'focus';
    if (!logged) return lessonToday ? 'focus' : 'showup';
    return recommendedLesson(cfg, state) ? 'learn' : 'focus';
  }
  function pickMessage(cfg, category, seed) {
    const list = ((cfg.messages || {}).categories || {})[category] || [];
    if (!list.length) return '';
    let h = 0; for (const ch of category) h = (h * 31 + ch.charCodeAt(0)) | 0;
    return list[Math.abs((seed || 0) + h) % list.length];
  }

  /* ---------- LEARN: open catalog, recommended next lesson, learning history ---------- */
  function lessonStatus(state, lessonId) {
    const p = (state.lessonProgress || {})[lessonId] || {};
    return p.completedAt ? 'completed' : p.visitedAt ? 'in-progress' : 'not-started';
  }
  // First unfinished lesson in curriculum order; completed lessons (in any order) are skipped.
  function recommendedLesson(cfg, state) {
    const list = lessonList(cfg); const i = list.findIndex(x => lessonStatus(state, x.id) !== 'completed');
    return i >= 0 ? { week: list[i].week, lessonId: list[i].id, index: i, status: lessonStatus(state, list[i].id) } : null;
  }
  // Actual chronological completion order (curriculum order is never rewritten).
  function learningHistory(cfg, state) {
    const week = (id) => (lessonList(cfg).find(l => l.id === id) || {}).week || 99;
    return Object.entries(state.lessonProgress || {}).filter(([, p]) => p.completedAt)
      .map(([id, p]) => ({ lessonId: id, week: week(id), completedAt: p.completedAt, ts: p.completedTs || p.completedAt }))
      .sort((a, b) => a.ts < b.ts ? -1 : a.ts > b.ts ? 1 : a.week - b.week);
  }

  /* ---------- FOCUS (formerly LET'S CLIMB; internal name "climb"): rules-based technique recommendations ---------- */
  const allTechniques = (cfg) => [...cfg.program.techniques, ...(cfg.drills || []).filter(d => !cfg.program.techniques.some(t => t.id === d.id)).map(d => ({ id: d.id, label: d.title }))];
  function practicedOn(state) { const m = {}; for (const l of state.logs || []) for (const t of l.techniques || []) if (!m[t] || l.date > m[t]) m[t] = l.date; return m; }
  // Familiar = introduced in a completed lesson, or already practiced. Guides recommendations; never locks content.
  function familiarDrills(cfg, state) {
    const doneL = lessonList(cfg).concat(cfg.trackLessons || []).filter(l => lessonStatus(state, l.id) === 'completed'); const pr = practicedOn(state);
    const fromLessons = new Set(doneL.flatMap(l => l.relatedDrills || []));
    const doneTags = cfg.lessons && cfg.lessons.length ? new Set() : new Set(doneL.map(l => 'week-' + String(l.week).padStart(2, '0')));
    return new Set((cfg.drills || []).filter(d => fromLessons.has(d.id) || (d.introducedInLessons || []).some(x => doneTags.has(x)) || pr[d.id]).map(d => d.id));
  }
  // Lesson ↔ focus relationships come from content metadata: the lesson's `focuses` list (in order),
  // plus any focus whose `relatedLessons` names the lesson. Nothing lesson-specific is hard-coded here.
  function lessonFocusIds(cfg, key) {
    const ls = (cfg.lessons || []).filter(Boolean).concat(cfg.trackLessons || []);
    const l = ls.find(x => x.id === key) || (typeof key === 'number' || /^\d+$/.test(String(key)) ? ls.filter(x => x.week === Number(key)).sort((a, b) => (a.order || 0) - (b.order || 0)).find(x => (x.focuses || []).length) : null); if (!l) return [];
    const own = (l.focuses || []).filter(id => (cfg.combinations || []).some(c => c.id === id));
    const extra = (cfg.combinations || []).filter(c => (c.relatedLessons || []).includes(l.id) && !own.includes(c.id)).map(c => c.id);
    return own.concat(extra);
  }
  function recommendClimb(cfg, state, today, opts = {}) {
    const LC = cfg.letsClimb; const W = LC.weights; const drills = cfg.drills || []; const byId = (id) => drills.find(d => d.id === id);
    const readiness = recentReadiness(cfg, state, today);
    if (readiness === 'pain') return { mode: 'stop', message: cfg.rules.readiness.pain.message };
    if (readiness === 'fatigued') return { mode: 'recovery', message: cfg.rules.readiness.fatigued.message };
    const light = readiness === 'tired' || recentlyDemanding(cfg, state, today);
    const cautious = isCautious(cfg, state); const level = lessonLevel(cfg, state);
    const fam = familiarDrills(cfg, state); const pr = practicedOn(state);
    const newClimber = fam.size === 0;
    const recent = ((state.prefs || {}).recentRecs || []).slice(-LC.recentWindow).map(r => r.id);
    const favs = new Set(((state.prefs || {}).favorites || []));
    const goals = (state.answers || {}).goals || [];
    const enr = state.enrollment; const cw = enr ? Math.max(1, Math.ceil(programDayAt(enr, today) / 7)) : 1;
    const curTag = 'week-' + String(Math.min(cw, cfg.program.weeks.length)).padStart(2, '0');
    let pool = (cfg.combinations || []).slice();
    // Lesson-only focuses (like the warm-up routine) appear after their lesson or when chosen, not as a daily pick.
    if (!opts.lesson && !opts.comboId) pool = pool.filter(c => !c.lessonOnly);
    const maxT = (LC.maxTechniques || {})[level] || 3;
    const doneLessons = lessonList(cfg).map(l => ({ l, p: (state.lessonProgress || {})[l.id] || {} })).filter(x => x.p.completedAt).sort((a, b) => ((a.p.completedTs || a.p.completedAt) < (b.p.completedTs || b.p.completedAt) ? -1 : (a.p.completedTs || a.p.completedAt) > (b.p.completedTs || b.p.completedAt) ? 1 : a.l.week - b.l.week || (a.l.order || 0) - (b.l.order || 0)));
    const recentLesson = doneLessons.length ? doneLessons[doneLessons.length - 1].l : null;
    const recentLessonCombos = recentLesson ? lessonFocusIds(cfg, recentLesson.id) : [];
    // Lesson → FOCUS: reviewed focuses for that lesson, then a single drill the lesson introduced.
    if (opts.lesson) {
      const ids = lessonFocusIds(cfg, opts.lesson); const L = lessonList(cfg).find(x => x.id === opts.lesson) || (cfg.trackLessons || []).find(x => x.id === opts.lesson) || lessonList(cfg).find(x => x.week === Number(opts.lesson));
      const hit = ids.map(id => pool.find(c => c.id === id)).filter(Boolean);
      const lessonDrills = ((L && L.relatedDrills) || []).map(byId).filter(Boolean);
      pool = hit.concat(lessonDrills.map(d => ({ id: 'drill-' + d.id, title: d.title, description: d.summary, requiredFamiliarity: [], featuredDrills: [d.id], supportingDrills: [], primarySkills: d.primarySkills || [], goals: [], physicalDemand: d.physicalDemand, beginnerFriendly: true, preferredDiscipline: 'rope' })));
      if (!pool.length) pool = (cfg.combinations || []).slice();
    }
    if (opts.drill) {
      const hit = pool.filter(c => c.featuredDrills.includes(opts.drill));
      const d = byId(opts.drill);
      pool = hit.length ? hit : d ? [{ id: 'drill-' + d.id, title: d.title, description: d.summary, requiredFamiliarity: [d.id], featuredDrills: [d.id], supportingDrills: [], primarySkills: d.primarySkills || [], goals: [], physicalDemand: d.physicalDemand, beginnerFriendly: true, preferredDiscipline: 'rope' }] : pool;
    }
    if (opts.comboId) { const f = pool.filter(c => c.id === opts.comboId); if (f.length) pool = f; }
    else if (opts.focus) { const f = pool.filter(c => (c.primarySkills || []).includes(opts.focus)); if (f.length) pool = f; }
    else if (!opts.drill && !opts.comboId && !opts.lesson) pool = pool.filter(c => !(c.primarySkills || []).includes('fun'));
    // Saved practice level shapes demand; readiness can make today gentler without changing the level.
    const allowed = (c) => !(c.physicalDemand === 'high' && level !== 'experienced') && !((light || cautious || level === 'getting-started') && ['moderate', 'high'].includes(c.physicalDemand)) && !(light && c.physicalDemand === 'adjustable' && (cautious || level === 'getting-started'));
    pool = pool.filter(allowed);
    // Technique count follows the saved level; combinations of several techniques only once each one is familiar.
    const fitsLevel = (c) => (!c.supportedLevels || !c.supportedLevels.length || c.supportedLevels.includes(level)) && (c.featuredDrills || []).length <= maxT && ((c.featuredDrills || []).length <= 1 || (c.featuredDrills || []).every(d => fam.has(d)));
    if (!opts.comboId && !opts.drill) {
      let f = pool.filter(fitsLevel);
      // Nothing fits the level (e.g. a lesson whose focuses all combine techniques): offer each focus's first technique on its own.
      if (!f.length) { const seen = new Set(); f = pool.map(c => (c.featuredDrills || [])[0]).filter(id => id && !seen.has(id) && seen.add(id)).map(id => drills.find(d => d.id === id)).filter(Boolean).filter(allowed).map(d => ({ id: 'drill-' + d.id, title: d.title, description: d.summary, requiredFamiliarity: [], featuredDrills: [d.id], supportingDrills: [], primarySkills: d.primarySkills || [], goals: [], physicalDemand: d.physicalDemand, beginnerFriendly: true, preferredDiscipline: 'rope' })); }
      if (!f.length) f = (cfg.combinations || []).filter(allowed).filter(fitsLevel);
      if (f.length) pool = f;
    }
    if (newClimber && !opts.focus && !opts.drill && !opts.comboId && !opts.lesson) { const f = pool.filter(c => c.beginnerFriendly); if (f.length) pool = f; }
    let cands = pool.filter(c => !(opts.exclude || []).includes(c.id));
    if (!cands.length) cands = pool;
    if (!cands.length) cands = (cfg.combinations || []).filter(c => c.beginnerFriendly);
    const scored = cands.map(c => {
      const feat = c.featuredDrills || []; const req = (c.requiredFamiliarity || []).length ? c.requiredFamiliarity : (newClimber ? [] : feat);
      let s = 0;
      s += W.goal * (c.goals || []).filter(g => goals.includes(g)).length / Math.max(1, (c.goals || []).length);
      if (level === 'getting-started' && c.beginnerFriendly) s += 1;
      if (level === 'experienced' && !c.beginnerFriendly) s += 0.5;
      if (favs.has('combo:' + c.id)) s += W.favorite;
      s += req.length ? W.familiarRequired * req.filter(r => fam.has(r)).length / req.length : (newClimber ? W.familiarRequired : 0);
      s -= W.unfamiliarPenalty * req.filter(r => !fam.has(r)).length;
      s += W.reinforce * feat.filter(d => fam.has(d) && (!pr[d] || dayDiff(pr[d], today) >= LC.reinforceAfterDays)).length / Math.max(1, feat.length);
      if (feat.length >= 2 && feat.every(a => feat.every(b => a === b || ((byId(a) || {}).compatibleDrills || []).includes(b) || ((byId(b) || {}).compatibleDrills || []).includes(a)))) s += W.compatible;
      if (recent.includes(c.id)) s -= W.recentPenalty;
      if (recentLessonCombos.includes(c.id) && !recent.includes(c.id)) s += (W.recentLesson || 0) - recentLessonCombos.indexOf(c.id);
      if (opts.lesson) s += 20 - 3 * pool.indexOf(c);
      if (opts.lesson && c.lessonOnly) s += 100; // a focus made just for this lesson always comes first
      // Experienced climbers still get a single-technique focus now and then.
      if (level === 'experienced' && feat.length === 1 && recent.slice(-2).length === 2 && recent.slice(-2).every(id => (((cfg.combinations || []).find(x => x.id === id) || {}).featuredDrills || []).length > 1)) s += W.singleVariety || 0;
      if (feat.some(d => ((byId(d) || {}).introducedInLessons || []).includes(curTag))) s += W.currentLesson;
      // Ties go to the more foundational combination (authoring order); variety comes from the recent-penalty and "Suggest something different".
      return { c, s: s - 0.01 * Math.max(0, (cfg.combinations || []).indexOf(c)) };
    }).sort((a, b) => b.s - a.s);
    let combo = scored[0].c;
    // Build up over the program: one technique early on, then pair today's focus with 1–2 techniques the climber has
    // already learned (weeks 5–8: two, week 9 on: three), never more than their level allows, never on a light day.
    const stepUp = Math.min(cw <= 4 ? 1 : cw <= 8 ? 2 : 3, maxT);
    if (!light && !opts.drill && !opts.comboId && fam.size > 1 && doneLessons.length >= 2 && (combo.featuredDrills || []).length && (combo.featuredDrills || []).length < stepUp && combo.featuredDrills.every(d => fam.has(d))) {
      const have = new Set(combo.featuredDrills); const fits = (d) => byId(d) && allowed(byId(d));
      const compat = (d) => combo.featuredDrills.some(f => ((byId(f) || {}).compatibleDrills || []).includes(d) || ((byId(d) || {}).compatibleDrills || []).includes(f));
      const extra = [...fam].filter(d => !have.has(d) && fits(d)).sort((a, b) => (compat(b) - compat(a)) || ((pr[a] || '') < (pr[b] || '') ? -1 : (pr[a] || '') > (pr[b] || '') ? 1 : 0)).slice(0, stepUp - combo.featuredDrills.length);
      if (extra.length) combo = { ...combo, featuredDrills: [...combo.featuredDrills, ...extra], combinedWith: extra };
    }
    const alternatives = scored.slice(1).map(x => x.c).filter(c => !c.id.startsWith('drill-')).slice(0, 5).map(c => c.id);
    const minutes = LC.durations.includes(Number(opts.minutes)) ? Number(opts.minutes) : (effects(cfg, state).defaultMinutes && LC.durations.includes(effects(cfg, state).defaultMinutes) ? effects(cfg, state).defaultMinutes : LC.defaultMinutes);
    const feat = (combo.featuredDrills || []).map(byId).filter(Boolean); const sup = (combo.supportingDrills || []).map(byId).filter(Boolean);
    const rope = ropeFirst(cfg, state) || combo.preferredDiscipline === 'rope';
    const blocks = LC.sessionTemplates[String(minutes)].map(([kind, mins]) => {
      let text = '';
      if (kind === 'warmup') text = level === 'getting-started' || newClimber || (state.answers || {}).stage === 'new' ? LC.warmup.new : LC.warmup.regular;
      if (kind === 'focus') text = feat.length ? feat.map(d => `${d.title}: ${d.summary}`).join(' ') : 'No drills today. Climb what looks fun and keep it comfortable.';
      if (kind === 'explore') text = `Climb comfortable routes and experiment${feat.length ? ` with ${feat.map(d => d.title).join(' and ')}` : ''}. Rest between climbs; a few moves of practice count as much as a whole route.${sup.length ? ` Supporting cue: ${sup.map(d => d.title).join(', ')}.` : ''}`;
      if (kind === 'reflect') text = 'Easy movement or stretching, then notice what felt better today.';
      return { kind, minutes: mins, title: LC.stepText[kind], text };
    });
    const goal = combo.goal || (feat.length ? `Explore how ${feat[0].title} changes the way you move. A few moves are enough.` : 'Enjoy moving on the wall and notice one thing that felt good.');
    return { mode: light ? 'light' : 'climb', level, combo, goal, alternatives, fromLesson: opts.lesson || null, featured: feat.map(d => d.id), supporting: sup.map(d => d.id), unfamiliar: feat.filter(d => !fam.has(d.id)).map(d => d.id), minutes, blocks, newClimber,
      discipline: rope || !(state.prefs || {}).bouldersOk ? 'On the auto belays or top rope' : 'On ropes, or easy bouldering if you prefer',
      note: light ? 'Keep it light today: comfortable climbs, extra rest, and stop while it still feels good.' : null };
  }

  const API = { lessonList, weekLessons, proudMoments, lessonFocusIds, homeHighlight, recommendClasses, pickMoment, greetingCategory, CLIMB, YOGA, STRENGTH, categoryOf, splitComplementary, ringTargets, COMPLEMENTARY, dayDiff, addDays, localToday, mondayOf, inPause, programDayAt, weekOf, phaseFor, releasedWeeks, programWeek,
    effects, isCautious, ropeFirst, lessonLevel, nextQuestion,
    buildPlan, targetsForWeek, statsFor, weeksSummary, completion, consistency, recentReadiness, recentlyDemanding, nextAction, lessonStatus, recommendedLesson, learningHistory, allTechniques, familiarDrills, recommendClimb, weeklyRecap, sessionSummary, pickMessage, evaluateAchievements, reconcileEarned, todaySession, adaptiveSuggestions, RULES };
  root.CJ = root.CJ || {}; root.CJ.Engine = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
