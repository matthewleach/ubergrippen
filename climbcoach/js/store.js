/* Demo data layer. Shaped like the production Supabase API (auth + table access
   with row-level rules) but stored in this browser's localStorage. Nothing here is
   secure: it exists so the whole app can be tried before the database is connected.
   Production replaces this file with js/store.supabase.js exposing the same methods. */
(function (root) {
  'use strict';
  const KEY = 'cj-demo-v2';
  const E = root.CJ.Engine;
  let mem = null;

  const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  const hash = (s) => { let h = 5381; for (const c of String(s)) h = ((h << 5) + h + c.charCodeAt(0)) | 0; return 'demo$' + (h >>> 0).toString(16); };
  function load() {
    if (mem) return mem;
    try { const raw = localStorage.getItem(KEY); if (raw) mem = JSON.parse(raw); } catch (e) { /* storage unavailable: memory only */ }
    if (!mem || mem.schema !== 2) mem = seed();
    ensureOwners(mem); ensureCasey(mem); dropGrades(mem); sampleFeedback(mem);
    return mem;
  }
  // Grades are not tracked (beta decision, Dec 28, 2026, with Matt's OK to delete them): remove any grades saved
  // in this browser — grade settings and goals, grades on logged climbs, the grades answer and benchmark grades.
  function dropGrades(db) {
    let changed = false;
    Object.values(db.climbers || {}).forEach(c => {
      if (!c) return;
      if ('grades' in c) { delete c.grades; changed = true; }
      (c.logs || []).forEach(l => { ['comfortGrade', 'highGrade'].forEach(k => { if (k in l) { delete l[k]; changed = true; } }); });
      (c.benchmarks || []).forEach(b => { if ('grade' in b) { delete b.grade; changed = true; } });
      const a = c.prefs && c.prefs.answers; if (a && 'grades' in a) { delete a.grades; changed = true; }
      // Questions removed Dec 28, 2026 (favorite climbing, visit length, what feels hardest, partners, recovery).
      if (a) ['enjoy', 'visitLength', 'hardest', 'partner', 'dayAfter'].forEach(k => { if (k in a) { delete a[k]; changed = true; } });
      if (c.prefs && Array.isArray(c.prefs.skipped)) { const keep = c.prefs.skipped.filter(x => !['grades', 'enjoy', 'visitLength', 'hardest', 'partner', 'dayAfter'].includes(x)); if (keep.length !== c.prefs.skipped.length) { c.prefs.skipped = keep; changed = true; } }
    });
    if (changed) try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { /* memory only */ }
  }
  // Lesson feedback from the made-up sample members, added once so the staff dashboard has something to show.
  function sampleFeedback(db) {
    if (db.feedbackSeeded) return; db.feedbackSeeded = true; let n = 0;
    const GOOD = ['The short practice at the end made it click.', 'Loved this one. I tried it the same night.', 'Easy to follow, even as a beginner.'], BAD = ['I wanted a picture of what this looks like on the wall.', 'A bit long. I lost track halfway through.'];
    db.users.filter(u => /@sample\.ugclimbing\.com$/.test(u.email) && db.climbers[u.id]).forEach((u, i) => {
      const c = db.climbers[u.id]; c.lessonFeedback = c.lessonFeedback || {};
      Object.entries(c.lessonProgress || {}).forEach(([id, p], k) => { if (!p.completedAt || p.completedAt > E.localToday(0) || (i + k) % 3 === 2) return; const no = (i * 5 + k * 7) % 6 === 0, note = (i + k * 2) % 5 === 0 ? (no ? BAD : GOOD)[n++ % (no ? 2 : 3)] : ''; c.lessonFeedback[id] = { helpful: !no, note, date: p.completedAt, version: p.version || 1 }; });
    });
    try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { /* memory only */ }
  }
  // Permanent gym admins. Added to every browser's demo data (new or existing) so they can always sign in.
  // Only a hash of the password is stored here. Demo sign-in is not secure; real accounts arrive with Supabase.
  const OWNERS = [{ email: 'matt@ugclimbing.com', pw: 'demo$b60f35d2', firstName: 'Matt', lastName: '', gymId: 'ubergrippen', role: 'admin' }];
  // Demo climber Casey: a copy of Linda's journey whose last week fell short, to show the welcome-back week.
  function ensureCasey(db) {
    if (db.users.some(u => u.email === 'casey@demo.ugclimbing.com')) return;
    const lu = db.users.find(u => u.email === 'linda@demo.ugclimbing.com'); if (!lu || !db.climbers[lu.id] || !db.climbers[lu.id].enrollment) return;
    const id = uid(); const day = E.localToday((db.settings || {}).demoOffset || 0); const src = JSON.parse(JSON.stringify(db.climbers[lu.id]));
    const start = src.enrollment.startDate; const week = Math.floor(E.dayDiff(start, day) / 7) + 1; const prevStart = E.addDays(start, (week - 2) * 7);
    src.logs = src.logs.filter(l => l.date < prevStart); src.earned = {}; src.checkins = src.checkins.filter(x => x.week < week - 1);
    db.users.push({ id, email: 'casey@demo.ugclimbing.com', pw: hash('climbing1'), createdAt: day, sample: true });
    db.profiles[id] = { ...db.profiles[lu.id], firstName: 'Casey', lastName: 'Morgan', createdAt: day }; db.climbers[id] = src;
    try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { /* memory only */ }
  }
  // Demo "New climber": wiped back to a brand-new account each time it's chosen, to try sign-up from the start.
  const NEW_DEMO = 'new@demo.ugclimbing.com';
  function resetNewDemo() {
    const db = load(); const day = E.localToday((db.settings || {}).demoOffset || 0); let u = db.users.find(x => x.email === NEW_DEMO);
    if (!u) { u = { id: uid(), email: NEW_DEMO, pw: hash('climbing1'), createdAt: day, sample: true }; db.users.push(u); }
    const gymId = (db.profiles[db.users.find(x => x.email === 'linda@demo.ugclimbing.com')?.id] || {}).gymId || 'ubergrippen';
    db.profiles[u.id] = { firstName: 'Taylor', lastName: 'Brooks', gymId, ageRange: null, photo: null, createdAt: day, notifications: { inApp: true, email: false } };
    db.climbers[u.id] = blankClimber();
    db.buddies = (db.buddies || []).filter(b => b.from !== u.id && b.to !== u.id); db.cheers = (db.cheers || []).filter(c => c.from !== u.id && c.to !== u.id);
    save(); return NEW_DEMO;
  }
  function ensureOwners(db) {
    let changed = false; const day = E.localToday((db.settings || {}).demoOffset || 0);
    for (const o of OWNERS) {
      let u = db.users.find(x => x.email === o.email);
      if (!u) { u = { id: uid(), email: o.email, pw: o.pw, createdAt: day }; db.users.push(u); changed = true; }
      if (u.pw !== o.pw) { u.pw = o.pw; changed = true; }
      if (!db.profiles[u.id]) { db.profiles[u.id] = { firstName: o.firstName, lastName: o.lastName, gymId: o.gymId, ageRange: null, photo: null, createdAt: day, notifications: { inApp: true, email: false } }; changed = true; }
      if (!db.climbers[u.id]) { db.climbers[u.id] = blankClimber(); changed = true; }
      const r = db.staff.find(x => x.userId === u.id && x.gymId === o.gymId);
      if (!r) { db.staff.push({ userId: u.id, gymId: o.gymId, role: o.role }); changed = true; } else if (r.role !== o.role) { r.role = o.role; changed = true; }
    }
    if (changed) try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { /* memory only */ }
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) { /* memory only */ } }
  const today = () => E.localToday(load().settings.demoOffset || 0);

  class AuthError extends Error {}
  class AccessDenied extends Error { constructor(m) { super(m || 'Access denied'); this.code = 'RLS_DENIED'; } }

  /* ---------- simulated row-level security ---------- */
  function session() { const db = load(); return db.session ? db.users.find(u => u.id === db.session) || null : null; }
  function requireUser() { const u = session(); if (!u) throw new AuthError('Please sign in.'); return u; }
  function staffRole(user, gymId) { return load().staff.find(s => s.userId === user.id && s.gymId === gymId) || null; }
  function requireStaff(gymId, roles = ['admin', 'coach']) {
    const u = requireUser(); const r = staffRole(u, gymId);
    if (!r || !roles.includes(r.role)) { audit(u.id, gymId, 'denied', `Blocked request for ${gymId} data`); save(); throw new AccessDenied(`Your account has no staff role at this {{place}}.`); }
    return { user: u, role: r.role };
  }
  function audit(actor, gymId, action, detail) { load().audit.unshift({ id: uid(), at: new Date().toISOString(), actor, gymId, action, detail }); }

  /* ---------- public API ---------- */
  const auth = {
    session,
    signUp({ email, password, firstName, lastName, gymId }) {
      const db = load(); email = String(email || '').trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new AuthError('Please enter a valid email address.');
      if (String(password || '').length < 8) throw new AuthError('Use at least 8 characters for your password.');
      if (!firstName) throw new AuthError('Please enter your first name.');
      if (db.users.some(u => u.email === email)) throw new AuthError('An account with that email already exists. Try signing in.');
      const u = { id: uid(), email, pw: hash(password), createdAt: today() };
      db.users.push(u);
      db.profiles[u.id] = { firstName, lastName: lastName || '', gymId: gymId || 'ubergrippen', ageRange: null, photo: null, createdAt: today(), notifications: { inApp: true, email: false } };
      db.climbers[u.id] = blankClimber();
      db.session = u.id; save(); return u;
    },
    signIn(email, password) {
      const db = load(); const u = db.users.find(x => x.email === String(email || '').trim().toLowerCase());
      if (!u || u.pw !== hash(password)) throw new AuthError('That email and password don\'t match.');
      db.session = u.id; save(); return u;
    },
    signOut() { load().session = null; save(); },
    // One account for every app: sign in as the person who is signed in to My Apps, making their climber profile the first time
    hub(a) {
      const db = load(); let u = db.users.find(x => x.email === a.email); const [first, ...rest] = String(a.name || '').trim().split(/\s+/);
      if (!u) { u = { id: uid(), email: a.email, pw: '', createdAt: today() }; db.users.push(u); }
      if (!db.profiles[u.id]) db.profiles[u.id] = { firstName: first || 'Climber', lastName: rest.join(' '), gymId: 'ubergrippen', ageRange: null, photo: null, createdAt: today(), notifications: { inApp: true, email: false } };
      if (!db.climbers[u.id]) db.climbers[u.id] = blankClimber();
      const r = db.staff.find(x => x.userId === u.id && x.gymId === 'ubergrippen');
      if (a.type === 'Admin' && !r) db.staff.push({ userId: u.id, gymId: 'ubergrippen', role: 'admin' });
      if (r && a.type !== 'Admin' && (r.role === 'admin' || !['Manager', 'Setter', 'Staff'].includes(a.type))) db.staff = db.staff.filter(x => x !== r);   // no longer staff
      db.session = u.id; save(); return u;
    },
    requestPasswordReset(email) { return { demo: true, message: `In the live app, a reset link is emailed to ${email}.` }; }
  };
  function blankClimber() { return { answers: null, answersHistory: [], prefs: { answers: {}, skipped: [], askedOn: {}, level: null }, enrollment: null, logs: [], lessonProgress: {}, checkins: [], assessments: [], benchmarks: [], earned: {}, notifications: [], privacy: { shareProgressWithStaff: true } }; }

  const me = {
    profile() { const u = requireUser(); return { ...load().profiles[u.id], id: u.id, email: u.email }; },
    updateProfile(patch) { const u = requireUser(); Object.assign(load().profiles[u.id], patch); save(); },
    data() { const u = requireUser(); return load().climbers[u.id]; },
    update(fn) { const u = requireUser(); const c = load().climbers[u.id]; fn(c); save(); return c; },
    staffRoles() { const u = session(); return u ? load().staff.filter(s => s.userId === u.id) : []; },
    exportAll() { const u = requireUser(); const db = load(); return { profile: db.profiles[u.id], email: u.email, ...db.climbers[u.id] }; },
    deleteAccount() { const u = requireUser(); const db = load(); db.users = db.users.filter(x => x.id !== u.id); delete db.profiles[u.id]; delete db.climbers[u.id]; db.staff = db.staff.filter(s => s.userId !== u.id); db.session = null; save(); }
  };

  /* ---------- climbing buddies (demo: lives in this browser; in the live app it becomes a table with RLS) ----------
     A buddy sees only your first name, which days you were active in the last two weeks and your weekly goal.
     Both people must agree; either can remove the link at any time. */
  const isoWeekStart = (d) => { const x = new Date(d + 'T12:00:00'); const k = (x.getDay() + 6) % 7; x.setDate(x.getDate() - k); return x.toISOString().slice(0, 10); };
  function buddyView(id) {
    const db = load(); const p = db.profiles[id]; const c = db.climbers[id]; if (!p || !c) return null; const t = E.localToday(db.settings.demoOffset || 0);
    const since = E.addDays(t, -13); const days = [...new Set(c.logs.filter(l => l.date >= since && l.date <= t).map(l => l.date))].sort();
    const ws = isoWeekStart(t); const plan = (c.enrollment && c.enrollment.weeklyPlans || []).slice().sort((a, b) => a.fromWeek - b.fromWeek).pop();
    return { id, firstName: p.firstName, activeDays: days, thisWeek: days.filter(d => d >= ws).length, goal: plan ? plan.targets.activityDays : null };
  }
  const buddies = {
    list() { const u = requireUser(); const db = load(); return (db.buddies || []).filter(b => b.status === 'accepted' && (b.from === u.id || b.to === u.id)).map(b => ({ linkId: b.id, ...buddyView(b.from === u.id ? b.to : b.from) })).filter(x => x.firstName); },
    incoming() { const u = requireUser(); const db = load(); return (db.buddies || []).filter(b => b.status === 'pending' && b.to === u.id).map(b => ({ linkId: b.id, firstName: (db.profiles[b.from] || {}).firstName || 'A climber' })); },
    outgoing() { const u = requireUser(); const db = load(); return (db.buddies || []).filter(b => b.status === 'pending' && b.from === u.id).map(b => ({ linkId: b.id, email: (db.users.find(x => x.id === b.to) || {}).email })); },
    invite(email) {
      const u = requireUser(); const db = load(); db.buddies = db.buddies || []; const e = String(email || '').trim().toLowerCase();
      const other = db.users.find(x => x.email.toLowerCase() === e);
      // Same message whether or not the address exists, so invites can't be used to find out who is a member.
      const generic = 'If that address belongs to a climber at your {{place}}, they\'ll see your invite next time they open the app.';
      if (!other || other.id === u.id || !db.profiles[other.id] || db.profiles[other.id].gymId !== db.profiles[u.id].gymId || db.staff.some(s => s.userId === other.id)) return generic;
      if (db.buddies.some(b => (b.from === u.id && b.to === other.id) || (b.from === other.id && b.to === u.id))) return generic;
      db.buddies.push({ id: uid(), from: u.id, to: other.id, status: 'pending', createdAt: new Date().toISOString() }); save(); return generic;
    },
    respond(linkId, accept) { const u = requireUser(); const db = load(); const b = (db.buddies || []).find(x => x.id === linkId && x.to === u.id && x.status === 'pending'); if (!b) return; if (accept) b.status = 'accepted'; else db.buddies = db.buddies.filter(x => x !== b); save(); },
    remove(linkId) { const u = requireUser(); const db = load(); db.buddies = (db.buddies || []).filter(x => !(x.id === linkId && (x.from === u.id || x.to === u.id))); db.cheers = (db.cheers || []); save(); },
    cheer(toId, text) { const u = requireUser(); const db = load(); const ok = (db.buddies || []).some(b => b.status === 'accepted' && ((b.from === u.id && b.to === toId) || (b.to === u.id && b.from === toId))); if (!ok) return false;
      db.cheers = db.cheers || []; db.cheers.push({ id: uid(), from: u.id, to: toId, text: String(text).slice(0, 80), at: new Date().toISOString(), seen: false }); save(); return true; },
    cheers() { const u = requireUser(); const db = load(); return (db.cheers || []).filter(c => c.to === u.id && !c.seen).map(c => ({ ...c, fromName: (db.profiles[c.from] || {}).firstName || 'Your buddy' })); },
    seen(id) { const u = requireUser(); const db = load(); const c = (db.cheers || []).find(x => x.id === id && x.to === u.id); if (c) { c.seen = true; save(); } }
  };
  /* ---------- community: monthly gym challenge (aggregate counts only, never names) ---------- */
  const community = {
    month(gymId) {
      requireUser(); const db = load(); const t = E.localToday(db.settings.demoOffset || 0); const m = t.slice(0, 7);
      let climbDays = 0; const climbers = new Set(); const CL = ['climb', 'rope', 'boulder', 'instruction'];
      Object.keys(db.profiles).forEach(id => { if (db.profiles[id].gymId !== gymId || !db.climbers[id] || db.staff.some(s => s.userId === id)) return;
        const ds = new Set(db.climbers[id].logs.filter(l => l.date.slice(0, 7) === m && CL.includes(l.type)).map(l => l.date)); if (ds.size) { climbers.add(id); climbDays += ds.size; } });
      const ch = ((db.gymOverrides[gymId] || {}).challenges || {})[m] || null;
      return { month: m, climbDays, climbers: climbers.size, challenge: ch };
    }
  };

  // Staff see engagement data only. Onboarding considerations, notes, reflections and check-in body reports are never returned.
  function redact(id) {
    const db = load(); const p = db.profiles[id]; const c = db.climbers[id]; const u = db.users.find(x => x.id === id);
    return {
      id, firstName: p.firstName, lastName: p.lastName, email: u ? u.email : '', gymId: p.gymId, createdAt: p.createdAt, ageRange: p.ageRange,
      goals: c.answers ? (c.answers.goals || []) : [], stage: c.answers ? c.answers.stage || null : null,
      enrollment: c.enrollment ? { startDate: c.enrollment.startDate, status: c.enrollment.status, pauses: c.enrollment.pauses, restWeeks: c.enrollment.restWeeks || [], weeklyPlans: c.enrollment.weeklyPlans } : null,
      logs: c.logs.map(l => ({ id: l.id, date: l.date, type: l.type, techniques: l.techniques || [], duration: l.duration || null })),
      lessonProgress: Object.fromEntries(Object.entries(c.lessonProgress).map(([k, v]) => [k, { completedAt: v.completedAt, challengeAt: v.challengeAt }])),
      assessmentKinds: c.privacy.shareProgressWithStaff ? c.assessments.map(a => a.kind) : [], sharesProgress: !!c.privacy.shareProgressWithStaff, earnedCount: Object.keys(c.earned).length
    };
  }
  const admin = {
    climbers(gymId) { requireStaff(gymId); const db = load(); return Object.keys(db.profiles).filter(id => db.profiles[id].gymId === gymId && db.climbers[id] && !db.staff.some(s => s.userId === id)).map(redact); },
    correctLog(gymId, climberId, logId, patch, reason) {
      const { user } = requireStaff(gymId, ['admin']); const db = load();
      if (!db.profiles[climberId] || db.profiles[climberId].gymId !== gymId) throw new AccessDenied('That climber is not a member of this {{place}}.');
      const log = db.climbers[climberId].logs.find(l => l.id === logId); if (!log) throw new Error('Log not found');
      const before = { date: log.date, type: log.type }; Object.assign(log, patch);
      audit(user.id, gymId, 'correct-log', `${db.profiles[climberId].firstName} ${db.profiles[climberId].lastName}: ${before.type} on ${before.date} → ${log.type} on ${log.date}. Reason: ${reason || 'not given'}`); save();
    },
    // Was this lesson helpful? Climbers are told staff see their answer and note with their name. Reflections stay private.
    // Staff who try a lesson are included and marked, so they can test it.
    lessonFeedback(gymId) {
      requireStaff(gymId); const db = load();
      return Object.keys(db.profiles).filter(id => db.profiles[id].gymId === gymId && db.climbers[id]).flatMap(id => Object.entries(db.climbers[id].lessonFeedback || {}).map(([lessonId, f]) =>
        ({ lessonId, helpful: !!f.helpful, note: f.note || '', date: f.date, version: f.version || 1, climberId: id, name: `${db.profiles[id].firstName} ${db.profiles[id].lastName || ''}`.trim(), staff: db.staff.some(s => s.userId === id) }))).sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : 0);
    },
    gymOverrides(gymId) { return load().gymOverrides[gymId] || {}; },
    setBranding(gymId, branding) { const { user } = requireStaff(gymId, ['admin']); const db = load(); db.gymOverrides[gymId] = { ...(db.gymOverrides[gymId] || {}), branding }; audit(user.id, gymId, 'branding', `Colors set to ${branding.primary} / ${branding.accent}`); save(); },
    setClassStatus(gymId, classId, status) { const { user } = requireStaff(gymId, ['admin']); const db = load(); const o = db.gymOverrides[gymId] = db.gymOverrides[gymId] || {}; o.classStatus = { ...(o.classStatus || {}), [classId]: status }; audit(user.id, gymId, 'class', `${classId} marked ${status}`); save(); },
    setChallenge(gymId, month, challenge) { const { user } = requireStaff(gymId, ['admin']); const db = load(); const o = db.gymOverrides[gymId] = db.gymOverrides[gymId] || {}; o.challenges = o.challenges || {};
      if (challenge) o.challenges[month] = { title: String(challenge.title || '').slice(0, 60), goal: Math.max(1, Math.round(Number(challenge.goal) || 0)) }; else delete o.challenges[month];
      audit(user.id, gymId, 'challenge', challenge ? `${month} challenge: ${o.challenges[month].title} (${o.challenges[month].goal} climbing days)` : `${month} challenge removed`); save(); },
    auditLog(gymId) { requireStaff(gymId, ['admin']); return load().audit.filter(a => a.gymId === gymId).map(a => ({ ...a, actorName: (load().profiles[a.actor] || {}).firstName || 'Unknown' })); },
    staff(gymId) { requireStaff(gymId, ['admin']); const db = load(); return db.staff.filter(s => s.gymId === gymId).map(s => ({ ...s, name: `${db.profiles[s.userId].firstName} ${db.profiles[s.userId].lastName}`, email: db.users.find(u => u.id === s.userId).email })); },
    setStaffRole(gymId, userId, role) { const { user } = requireStaff(gymId, ['admin']); const db = load(); const s = db.staff.find(x => x.userId === userId && x.gymId === gymId); if (s) { s.role = role; audit(user.id, gymId, 'staff-role', `${db.profiles[userId].firstName} is now ${role}`); save(); } }
  };

  const settings = {
    get: () => load().settings,
    set(patch) { Object.assign(load().settings, patch); save(); },
    resetDemo() { try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ } mem = null; load(); save(); }
  };

  /* ---------- sample development data (kept apart from any real data) ---------- */
  function seed() {
    const base = E.localToday(0);
    const db = { schema: 2, seededOn: base, session: null, users: [], profiles: {}, climbers: {}, staff: [], audit: [], gymOverrides: {}, settings: { demoOffset: 0 } };
    let s = 48271; const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
    const pick = (a) => a[Math.floor(rnd() * a.length)];
    const add = (email, pw, first, last, gymId, ageRange) => { const id = uid(); db.users.push({ id, email, pw: hash(pw), createdAt: base, sample: true }); db.profiles[id] = { firstName: first, lastName: last, gymId, ageRange, photo: null, createdAt: base, notifications: { inApp: true, email: false } }; db.climbers[id] = blankClimber(); return id; };
    const techByWeek = ['footwork', 'silent-feet', 'grip', 'straight-arms', 'hips', 'breathing', 'route-reading', 'flow', 'hold-types', 'pacing', 'projecting', 'recovery', 'footwork'];
    const lessonIds = ['climb-with-your-feet', 'silent-feet', 'relax-your-grip', 'straight-arms-and-resting', 'move-your-hips', 'remember-to-breathe', 'read-before-you-climb', 'find-your-flow', 'understand-your-grip', 'pace-yourself', 'become-a-problem-solver', 'climb-for-life', 'look-how-far-youve-come'];

    function journey(id, o) {
      const c = db.climbers[id]; const start = E.addDays(base, -(o.day - 1));
      c.answers = o.answers; c.answersHistory = [{ at: start, answers: o.answers }];
      c.prefs = { answers: o.prefs || {}, skipped: [], askedOn: {}, level: null, answeredOn: {}, answerLog: [] };
      Object.keys(c.prefs.answers).forEach(k => { c.prefs.answeredOn[k] = start; });
      (o.answerLog || []).forEach(x => { const date = E.addDays(start, x.dayN - 1); c.prefs.answerLog.push({ q: x.q, from: x.from, to: x.to, date, why: x.why }); c.prefs.answeredOn[x.q] = date; });
      c.enrollment = { programId: '90-day-foundations', startDate: start, pauses: o.pauses || [], restWeeks: o.restWeeks || [], status: 'active', approvedAt: start, weeklyPlans: [{ fromWeek: 1, targets: o.targets, createdAt: start }] };
      const weeks = Math.ceil(o.day / 7);
      for (let w = 1; w <= weeks; w++) {
        const wStart = E.addDays(start, (w - 1) * 7); const daysAvail = Math.min(7, o.day - (w - 1) * 7);
        const adherence = o.adherence(w); const t = o.targets;
        const slots = [1, 3, 5, 6, 2, 4, 0].filter(d => d < daysAvail);
        let climbN = rnd() < adherence ? t.climbing : Math.max(0, t.climbing - 1);
        let compN = rnd() < adherence ? t.complementary : Math.max(0, t.complementary - 1);
        if (w === weeks && daysAvail < 7) { climbN = Math.min(climbN, Math.ceil(daysAvail / 3)); compN = Math.min(compN, daysAvail > 4 ? 1 : 0); }
        slots.slice(0, climbN + compN).forEach((d, k) => {
          const date = E.addDays(wStart, d); const isClimb = k < climbN;
          const type = isClimb ? pick(o.climbTypes) : pick(o.compTypes);
          const log = { id: uid(), date, type, duration: pick(isClimb ? [60, 60, 90, 45] : [45, 60]), intensity: isClimb ? pick(['easy', 'moderate', 'moderate', 'challenging']) : 'easy', createdAt: date };
          if (isClimb) {
            if (rnd() < 0.75) log.techniques = [techByWeek[Math.min(w, 13) - 1]];
            log.climbs = 5 + Math.floor(rnd() * 8);
            log.satisfaction = pick([4, 4, 5, 3]);
          }
          c.logs.push(log);
        });
        if (w <= o.lessonsThrough && w <= 13) c.lessonProgress[lessonIds[w - 1]] = { completedAt: E.addDays(wStart, 1), version: 2, challengeAt: rnd() < 0.85 ? E.addDays(wStart, 5) : null };
        if (w < weeks && rnd() < 0.7) c.checkins.push({ week: w, at: E.addDays(wStart, 6), feel: pick(['great', 'good', 'good', 'okay']), confidence: Math.min(5, 2 + Math.floor(w / 4) + (rnd() < 0.5 ? 1 : 0)), body: pick(['good', 'good', 'tired']), win: '' });
      }
      (o.assess || []).forEach(([kind, dayN, r]) => c.assessments.push({ id: uid(), kind, date: E.addDays(start, dayN), ratings: { technique: r[0], confidence: r[1], fitness: r[2], knowledge: r[3] }, selfReported: true }));
      (o.bench || []).forEach(b => c.benchmarks.push({ id: uid(), ...b, date: E.addDays(start, b.dayN) }));
    }
    const plan = (days, climbing) => ({ activityDays: days, climbing, complementary: Math.max(0, days - climbing), practice: 1, lesson: 1 });

    // Linda: Day 38, 3-day plan
    const linda = add('linda@demo.ugclimbing.com', 'climbing1', 'Linda', 'Morales', 'ubergrippen', '50-59');
    journey(linda, {
      day: 38, targets: plan(3, 2),
      answers: { stage: 'starting', goals: ['confidence', 'technique', 'fitness', 'harder'], weeklyDays: 3, activities: ['rope', 'boulder', 'yoga'] },
      prefs: { pace: 'steady', heights: 'uneasy' },
      answerLog: [{ q: 'pace', from: null, to: 'steady', dayN: 1 }, { q: 'heights', from: null, to: 'afraid', dayN: 1 }, { q: 'heights', from: 'afraid', to: 'nervous', dayN: 15, why: 'Stepping on and off the wall a few times every visit' }, { q: 'heights', from: 'nervous', to: 'uneasy', dayN: 29, why: 'The breathing lesson, and getting lowered off the auto belay over and over' }],
      climbTypes: ['rope', 'boulder'], compTypes: ['yoga', 'yoga', 'mobility'], adherence: (w) => w === 3 ? 0 : 1, lessonsThrough: 5,
      assess: [['initial', 0, [2, 3, 2, 2]], ['day30', 30, [3, 4, 3, 3]]],
      bench: [{ dayN: 1, route: 'Blue tape, Wall 4', angle: 'Vertical', completed: true, falls: 1, difficulty: 7, forearm: 7, confidence: 5, notes: 'Pumped at the top', comparable: false }, { dayN: 31, route: 'Blue tape, Wall 4', angle: 'Vertical', completed: true, falls: 0, difficulty: 5, forearm: 5, confidence: 7, notes: 'Felt much smoother', comparable: false }]
    });
    // Ray: returning climber, finished Day 90 with one rest week
    const ray = add('ray@demo.ugclimbing.com', 'climbing1', 'Ray', 'Okafor', 'ubergrippen', '60+');
    journey(ray, {
      day: 92, targets: plan(2, 2), restWeeks: [6],
      answers: { stage: 'returning', goals: ['habit', 'technique', 'fitness'], weeklyDays: 2, activities: ['rope', 'mobility'] },
      prefs: { pace: 'gentle', awayLength: 60, heights: 'fine' },
      climbTypes: ['rope'], compTypes: ['mobility'], adherence: (w) => w === 6 ? 0 : 1, lessonsThrough: 13,
      assess: [['initial', 0, [2, 3, 2, 3]], ['day30', 30, [3, 3, 3, 3]], ['day60', 60, [3, 4, 3, 4]], ['day90', 89, [4, 4, 4, 5]]],
      bench: [{ dayN: 2, route: 'Green tape, Wall 2', angle: 'Slightly overhanging', completed: false, falls: 2, difficulty: 8, forearm: 8, confidence: 4, notes: '', comparable: false }, { dayN: 88, route: 'Green tape, Wall 7', angle: 'Slightly overhanging', completed: true, falls: 0, difficulty: 5, forearm: 4, confidence: 8, notes: 'Original route was reset', comparable: true }]
    });
    // Sample "I am proud that I..." notes for the demo personas (fictional demo data only)
    const proud = (id, notes) => { const ls = db.climbers[id].logs.filter(l => E.CLIMB.includes(l.type)); notes.forEach(([i, t]) => { const l = ls[i]; if (l) l.accomplishment = t; }); };
    proud(linda, [[1, 'I am proud that I made it to the top of the auto belay without stopping.'], [6, 'I am proud that I finally trusted my feet instead of pulling myself up the wall.'], [11, 'I am proud that I let go at the top and enjoyed the ride down.']]);
    proud(ray, [[2, 'I am proud that I came back after so many years away.'], [14, 'I am proud that I climbed slowly and quietly the whole session.'], [22, 'I am proud that I finished all 13 lessons.']]);
    db.climbers[ray].logs.filter(l => l.type === 'rope').slice(-6).forEach(l => { l.techniques = [...new Set([...(l.techniques || []), 'pacing'])]; });

    // Additional sample members so the staff dashboard has something to show
    const firsts = ['Dana', 'Marcus', 'Priya', 'Tom', 'Grace', 'Luis', 'Beth', 'Andre', 'Kim', 'Sam', 'Nora', 'Pete', 'Ivy', 'Raj', 'Carla', 'Ben'];
    const lasts = ['Fischer', 'Hale', 'Nair', 'Brooks', 'Lindqvist', 'Ortega', 'Whitaker', 'Moreau', 'Tanaka', 'Reyes', 'Doyle', 'Kowalski', 'Chen', 'Patel', 'Silva', 'Novak'];
    const goalsPool = ['fun', 'confidence', 'technique', 'fitness', 'habit', 'meet', 'ropes', 'harder'];
    firsts.forEach((f, i) => {
      const id = add(`${f.toLowerCase()}@sample.ugclimbing.com`, 'sample-' + i, f, lasts[i], 'ubergrippen', pick(['40-49', '50-59', '60+', '30-39']));
      const days = 3 + Math.floor(rnd() * 110); const wd = pick([1, 2, 2, 3, 3, 4]);
      const drop = rnd() < 0.3 ? 2 + Math.floor(rnd() * 6) : 99;
      journey(id, {
        day: days, targets: plan(wd, Math.min(wd, 2)), answers: { stage: pick(['new', 'starting', 'returning', 'regular', 'experienced']), goals: [pick(goalsPool), pick(goalsPool), pick(goalsPool)].filter((v, k, a) => a.indexOf(v) === k), weeklyDays: wd, activities: ['rope', 'boulder', 'yoga'] },
        climbTypes: ['rope', 'boulder'], compTypes: ['yoga', 'strength', 'mobility', 'cardio'], adherence: (w) => w > drop ? 0 : 0.7, lessonsThrough: Math.min(Math.ceil(days / 7), drop, 13), assess: rnd() < 0.6 ? [['initial', 0, [2, 2, 2, 2]]] : []
      });
      if (drop < 99) db.climbers[id].logs = db.climbers[id].logs.filter(l => E.dayDiff(db.climbers[id].enrollment.startDate, l.date) < drop * 7);
    });
    // Staff accounts
    const jordan = add('jordan@demo.ugclimbing.com', 'climbing1', 'Jordan', 'Reese', 'ubergrippen', null);
    db.staff.push({ userId: jordan, gymId: 'ubergrippen', role: 'admin' });
    const coach = add('sam.coach@demo.ugclimbing.com', 'climbing1', 'Sam', 'Ellery', 'ubergrippen', null);
    db.staff.push({ userId: coach, gymId: 'ubergrippen', role: 'coach' });
    // A second, fictional gym to demonstrate data isolation
    const alex = add('alex@demo.granitepeak.example', 'climbing1', 'Alex', 'Burke', 'granite-peak-demo', null);
    db.staff.push({ userId: alex, gymId: 'granite-peak-demo', role: 'admin' });
    ['Morgan', 'Quinn', 'Avery'].forEach((f, i) => { const id = add(`${f.toLowerCase()}@sample.granitepeak.example`, 'sample-gp' + i, f, 'Sample', 'granite-peak-demo', '40-49'); journey(id, { day: 20 + i * 15, targets: plan(2, 2), answers: { stage: 'new', goals: ['fun'], weeklyDays: 2, activities: ['boulder'] }, climbTypes: ['boulder'], compTypes: ['yoga'], adherence: () => 0.8, lessonsThrough: 2 }); });
    return db;
  }

  root.CJ.Store = { auth, me, admin, settings, buddies, community, today, resetNewDemo, AuthError, AccessDenied, _db: load };
})(window);
