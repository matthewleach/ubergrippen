/* Gym staff console. Every read goes through CJ.Store.admin, which enforces gym-level access. */
(function (root) {
  'use strict';
  const { Engine: E, Store: S, UI, MD } = root.CJ;
  const { esc, icon, sheet, toast, fmtDate, plural, bar, handlers: H } = UI;
  let tab = 'overview'; let q = ''; let filter = 'all'; let env = null;

  /* Metric definitions are shown next to each number in the console. */
  const DEF = {
    active: 'Logged any activity in the last 14 days.',
    retention: 'Of climbers who started at least N days ago, the share who logged an activity during program days N−6 to N. App activity only, not paid membership retention.',
    weekly: 'Average across active participants over their last 4 completed program weeks.',
    goals: 'Share of completed program weeks (last 4, active participants, rest weeks excluded) where the climber hit the objective.',
    returning: 'Climbers with a gap of 21+ days between activities who then logged again.'
  };

  function metrics(C, list, today) {
    const enrolled = list.filter(m => m.enrollment);
    const last = (m) => m.logs.reduce((a, l) => l.date > a ? l.date : a, '');
    const active = enrolled.filter(m => last(m) && E.dayDiff(last(m), today) <= 14);
    const summ = (m) => E.weeksSummary(C, { enrollment: m.enrollment, logs: m.logs, lessonProgress: m.lessonProgress }, today);
    let wc = 0, wa = 0, wn = 0, met = 0, learn = 0, prac = 0;
    for (const m of active) { const ws = summ(m).filter(w => w.finished && !w.rest).slice(-4); ws.forEach(w => { wc += w.stats.climbing; wa += w.stats.activityDays; wn++; if (w.showUp) met++; if (w.learn) learn++; if (w.practice) prac++; }); }
    const retention = [30, 60, 90].map(N => { const cohort = enrolled.filter(m => E.programDayAt(m.enrollment, today) >= N); const kept = cohort.filter(m => m.logs.some(l => { const d = E.programDayAt(m.enrollment, l.date); return d >= N - 6 && d <= N; })); return { N, cohort: cohort.length, kept: kept.length }; });
    const newEnroll = enrolled.filter(m => E.dayDiff(m.enrollment.startDate, today) < 30).length;
    const completions = enrolled.filter(m => E.programDayAt(m.enrollment, today) >= 90).length;
    const returning = enrolled.filter(m => { const d = [...new Set(m.logs.map(l => l.date))].sort(); return d.some((x, i) => i && E.dayDiff(d[i - 1], x) >= 21); }).length;
    const lessonCounts = C.lessons.filter(Boolean).map(l => ({ l, n: enrolled.filter(m => (m.lessonProgress[l.id] || {}).completedAt).length }));
    const goalCounts = {}; enrolled.forEach(m => (m.goals || []).forEach(g => { goalCounts[g] = (goalCounts[g] || 0) + 1; }));
    const cohorts = {}; enrolled.forEach(m => { const k = E.mondayOf(m.enrollment.startDate); const c = cohorts[k] = cohorts[k] || { n: 0, active: 0 }; c.n++; if (active.includes(m)) c.active++; });
    const old7 = enrolled.filter(m => E.programDayAt(m.enrollment, today) >= 7);
    const climb7 = old7.filter(m => m.logs.some(l => E.CLIMB.includes(l.type) && l.date >= m.enrollment.startDate && E.dayDiff(m.enrollment.startDate, l.date) < 7)).length;
    const lesson1 = enrolled.filter(m => Object.values(m.lessonProgress).some(p => p.completedAt)).length;
    const past90 = enrolled.filter(m => E.programDayAt(m.enrollment, today) > 97);
    const post90 = past90.filter(m => m.logs.some(l => E.programDayAt(m.enrollment, l.date) > 90)).length;
    const activation = { onboarded: list.length ? enrolled.length / list.length : 0, climb7: old7.length ? climb7 / old7.length : 0, climb7n: old7.length, lesson1: enrolled.length ? lesson1 / enrolled.length : 0, post90: past90.length ? post90 / past90.length : 0, post90n: past90.length };
    return { activation, total: list.length, enrolled: enrolled.length, active: active.length, newEnroll, completions, returning, avgClimb: wn ? wc / wn : 0, avgAct: wn ? wa / wn : 0, goalPct: wn ? met / wn : 0, learnPct: wn ? learn / wn : 0, pracPct: wn ? prac / wn : 0, retention, lessonCounts, goalCounts, cohorts, last, summ };
  }
  const GOALS = { fun: 'Have fun, try something new', confidence: 'Confidence on the wall', technique: 'Better technique', fitness: 'Fitter and stronger', habit: 'Make climbing a habit', meet: 'Meet other climbers', ropes: 'Learn to belay or lead', harder: 'Climb harder routes' };
  const pct = (x) => `${Math.round(x * 100)}%`;
  const kpi = (n, label, def) => `<div class="stat"><b>${n}</b><span>${label}</span>${def ? `<span class="tiny" style="display:block;margin-top:4px">${esc(def)}</span>` : ''}</div>`;

  function render(e) {
    env = e; const { C, roles, gym } = e; const role = roles[0]; const g = gym(role.gymId); const today = S.today();
    let list; let err = null;
    try { list = S.admin.climbers(g.id); } catch (x) { err = x.message; list = []; }
    const M = metrics(C, list, today); const isAdmin = role.role === 'admin';
    const tabs = [['overview', 'Overview'], ['participants', 'Participants'], ['feedback', 'Lesson feedback'], ['content', 'Content'], ['classes', 'Classes & events'], ['coaching', 'Ask a Coach'], ...(isAdmin ? [['lessons', 'Lessons'], ['branding', 'Branding'], ['staff', 'Staff & audit log'], ['security', 'Data access']] : [])];
    if (!tabs.some(t => t[0] === tab)) tab = 'overview';
    const views = { overview, feedback, participants, content, classes, coaching, branding, staff, security, lessons: (x) => root.CJ.LessonAdmin.render(x) };
    document.getElementById('app').innerHTML = `<div class="shell wide" style="padding-bottom:40px">
      <div class="apphead"><span class="brandlink" data-ug-sub="Staff console"></span></div>
      ${isAdmin ? '<div class="banner" style="margin-top:12px"><b>Demo mode.</b> Staff console with sample members. Access rules are simulated in the browser until the database is connected.</div>' : ''}
      <header class="top"><div class="grow"><div class="muted small">Staff console · ${esc(role.role)}</div><h1 style="margin:0">${esc(g.fullName)}</h1></div><div class="row nw" style="gap:8px"><button class="btn sm" data-act="staff-app">Open the app</button><button class="btn ghost sm" data-act="adm-signout">Sign out</button></div></header>
      <div class="adm"><nav aria-label="Staff sections">${tabs.map(([k, l]) => `<button data-act="adm-tab" data-t="${k}" aria-current="${tab === k}">${l}</button>`).join('')}<button class="navout" data-act="staff-app">${icon('next')} Open the climber app</button><button class="navout" data-act="adm-signout" style="margin-top:0;border-top:0">${icon('return')} Sign out</button></nav>
      <main>${err ? `<div class="card"><p>${esc(err)}</p></div>` : views[tab]({ C, g, list, M, today, isAdmin })}</main></div></div>`;
  }

  // Climbers who may need a personal nudge: in the program, started 10+ days ago, and nothing logged for 10+ days.
  function nudgeList(list, today) {
    return list.filter(cl => cl.enrollment && cl.enrollment.status !== 'paused' && E.dayDiff(cl.enrollment.startDate, today) >= 10 && E.dayDiff(cl.enrollment.startDate, today) < 100)
      .map(cl => { const last = cl.logs.map(l => l.date).sort().pop() || null; return { cl, last, gap: last ? E.dayDiff(last, today) : E.dayDiff(cl.enrollment.startDate, today) }; })
      .filter(x => x.gap >= 10).sort((a, b) => a.gap - b.gap);
  }
  function nudgeCard(list, today, g) {
    const n = nudgeList(list, today);
    return `<section class="card"><div class="row sb"><h3 style="margin:0">Needs a nudge</h3><span class="small muted">${plural(n.length, 'climber')}</span></div>
      <p class="small muted" style="margin:4px 0 10px">In the program, with nothing logged for 10 days or more. A short personal note from a coach often brings people back. Nearest to returning first.</p>
      ${n.length ? n.slice(0, 8).map(({ cl, last, gap }) => `<div class="hbar" style="grid-template-columns:1fr auto auto"><span><b>${esc(cl.firstName)} ${esc(cl.lastName)}</b> <span class="tiny muted">${last ? `last active ${esc(fmtDate(last))}` : 'no activity logged yet'}</span></span><span class="small">${gap} days</span><a class="btn ghost sm" href="mailto:${esc(cl.email)}?subject=${encodeURIComponent('We miss you on the wall!')}&body=${encodeURIComponent(`Hi ${cl.firstName},\n\nWe haven't seen you at ${g.name} in a little while. No pressure at all — whenever you're ready, a short session is a great way to get back into it. Your journey is right where you left it.\n\nSee you soon!`)}">Email</a></div>`).join('') + (n.length > 8 ? `<p class="tiny muted">and ${n.length - 8} more in Participants.</p>` : '') : '<p class="small">Everyone in the program has been active in the last 10 days.</p>'}</section>`;
  }
  function overview({ C, M, today, list, g, isAdmin }) {
    const coh = Object.entries(M.cohorts).sort().slice(-10); const maxC = Math.max(1, ...coh.map(c => c[1].n));
    const goals = Object.entries(M.goalCounts).sort((a, b) => b[1] - a[1]).slice(0, 6); const maxG = Math.max(1, ...goals.map(x => x[1]));
    const les = [...M.lessonCounts].sort((a, b) => b.n - a.n).slice(0, 6); const maxL = Math.max(1, ...les.map(x => x.n));
    return `<h2>${M.active} of ${M.enrolled} climbers active in the last two weeks</h2><p class="muted">As of ${esc(fmtDate(today, true))}. Sample data.</p>
      <div class="kpis">${kpi(M.enrolled, 'Enrolled climbers')}${kpi(M.active, 'Active participants', DEF.active)}${kpi(M.newEnroll, 'New enrollments, last 30 days')}${kpi(M.completions, 'Reached Day 90')}${kpi(M.avgClimb.toFixed(1), 'Avg weekly climbing days', DEF.weekly)}${kpi(M.avgAct.toFixed(1), 'Avg weekly activity days', DEF.weekly)}${kpi(pct(M.goalPct), 'Weeks SHOW UP met', DEF.goals)}${kpi(pct(M.learnPct), 'Weeks LEARN met')}${kpi(pct(M.pracPct), 'Weeks PRACTICE met')}${kpi(M.returning, 'Returned after inactivity', DEF.returning)}</div>
      <h3>Activation</h3><div class="kpis">${kpi(pct(M.activation.onboarded), 'Finished onboarding', 'Share of registered climbers who completed the four questions and started a journey.')}${kpi(pct(M.activation.climb7), 'First climb within 7 days', `Of ${M.activation.climb7n} climbers who started at least 7 days ago, the share who logged a climbing day in their first week.`)}${kpi(pct(M.activation.lesson1), 'Completed a lesson', 'Share of enrolled climbers who have completed at least one lesson.')}${kpi(M.activation.post90n ? pct(M.activation.post90) : '–', 'Active after Day 90', `Of ${M.activation.post90n} climbers more than a week past Day 90, the share who logged activity after Day 90.`)}</div>
      <p class="tiny muted" style="margin-top:-6px">All activity is self-reported in the app. It isn't verified {{place}} check-ins or paid membership retention.</p>
      <div class="grid2" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr))">${nudgeCard(list, today, g)}${feedbackCard(C, g)}</div>
      <div class="grid2" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr))">
        <section class="card"><h3>Program retention</h3>${M.retention.map(r => `<div class="hbar"><span>Day ${r.N} <span class="tiny muted">(${r.cohort} eligible)</span></span>${bar(r.kept, r.cohort || 1)}<span>${r.cohort ? pct(r.kept / r.cohort) : '–'}</span></div>`).join('')}<p class="tiny muted">${esc(DEF.retention)}</p></section>
        <section class="card"><h3>Enrollment by start week</h3><div class="vbars">${coh.map(([k, c]) => `<div title="${esc(fmtDate(k))}: ${c.n} started, ${c.active} active"><span>${c.n}</span><i style="height:${c.n / maxC * 100}%"></i><span>${esc(fmtDate(k))}</span></div>`).join('')}</div></section>
        <section class="card"><h3>Most completed lessons</h3>${les.map(x => `<div class="hbar"><span>Wk ${x.l.week} · ${esc(x.l.title)}</span>${bar(x.n, maxL)}<span>${x.n}</span></div>`).join('')}</section>
        <section class="card"><h3>Most common goals</h3>${goals.map(([gk, n]) => `<div class="hbar"><span>${esc(GOALS[gk] || gk)}</span>${bar(n, maxG, 'ac')}<span>${n}</span></div>`).join('')}</section></div>
      <div class="row"><button class="btn ghost sm" data-act="adm-csv">Export participants (CSV)</button></div>`;
  }

  /* Lesson feedback: "This lesson was helpful / Not helpful" from the end of each lesson, with optional notes */
  let fb = { show: 'notes', lesson: '' };
  const lessonOf = (C, id) => C.lessons.concat(C.trackLessons || []).find(l => l && l.id === id) || { id, title: id, version: 1 };
  function fbByLesson(C, F) {
    const by = {}; F.forEach(f => { const x = by[f.lessonId] = by[f.lessonId] || { l: lessonOf(C, f.lessonId), yes: 0, no: 0, notes: 0 }; if (f.helpful) x.yes++; else x.no++; if (f.note) x.notes++; });
    return Object.values(by).map(x => ({ ...x, n: x.yes + x.no, pct: x.yes / (x.yes + x.no) })).sort((a, b) => a.pct - b.pct || b.n - a.n);
  }
  const fbNoteRow = (C, f) => { const l = lessonOf(C, f.lessonId); return `<div class="list-item" style="align-items:flex-start"><span class="pill ${f.helpful ? 'ok' : 'warn'}">${icon(f.helpful ? 'thumbup' : 'thumbdown')}${f.helpful ? 'Helpful' : 'Not helpful'}</span><div style="flex:1;min-width:0">${f.note ? `<p style="margin:0 0 4px;overflow-wrap:anywhere">${esc(f.note).replace(/\n/g, '<br>')}</p>` : ''}<div class="tiny muted"><b>${esc(l.title)}</b> · ${esc(f.name)}${f.staff ? ' (staff)' : ''} · ${esc(fmtDate(f.date))}${f.version < l.version ? ' · on an earlier version' : ''}</div></div></div>`; };
  function feedbackCard(C, g) {
    const F = S.admin.lessonFeedback(g.id); const yes = F.filter(f => f.helpful).length; const notes = F.filter(f => f.note).slice(0, 3);
    return `<section class="card"><div class="row sb"><h3 style="margin:0">Lesson feedback</h3><button class="link small" data-act="adm-tab" data-t="feedback">See all</button></div>${F.length ? `<p style="margin:6px 0 2px"><b style="font-size:24px">${pct(yes / F.length)}</b> found their lesson helpful</p><p class="small muted" style="margin:0 0 6px">${plural(yes, 'helpful', 'helpful')}, ${F.length - yes} not helpful</p>${notes.map(f => fbNoteRow(C, f)).join('')}` : '<p class="small muted">No feedback yet. Climbers see the buttons at the end of every lesson.</p>'}</section>`;
  }
  function feedback({ C, g }) {
    const F = S.admin.lessonFeedback(g.id); const L = fbByLesson(C, F); const yes = F.filter(f => f.helpful).length;
    const inL = F.filter(f => !fb.lesson || f.lessonId === fb.lesson); const T = { notes: ['With notes', f => f.note], no: ['Not helpful', f => !f.helpful], yes: ['Helpful', f => f.helpful], all: ['All', () => true] };
    const shown = inL.filter(T[fb.show][1]);
    return `<h2>Lesson feedback</h2><p class="muted">From the buttons at the end of each lesson. Each climber has one answer per lesson and can change it. Lessons with the lowest share of helpful answers come first.</p>
      ${F.length ? `<div class="kpis">${kpi(pct(yes / F.length), 'Found it helpful')}${kpi(yes, 'Helpful')}${kpi(F.length - yes, 'Not helpful')}${kpi(F.filter(f => f.note).length, 'Notes')}</div>
      <div class="card scroll" style="padding:6px 12px"><table class="data stack"><thead><tr><th>Lesson</th><th class="n">Helpful</th><th class="n">Not helpful</th><th class="n">Share helpful</th><th class="n">Notes</th></tr></thead><tbody>${L.map(x => `<tr class="click" data-act="adm-fb-lesson" data-id="${esc(x.l.id)}" tabindex="0"><td><b>${esc(x.l.title)}</b></td><td class="n">${x.yes}</td><td class="n">${x.no}</td><td class="n">${pct(x.pct)}</td><td class="n">${x.notes}</td></tr>`).join('')}</tbody></table></div>
      <div class="row" id="fb-list" style="margin:18px 0 12px"><div class="chips">${Object.entries(T).map(([k, [t, fn]]) => `<button class="chip" data-act="adm-fb-show" data-v="${k}" aria-pressed="${fb.show === k}">${t} (${inL.filter(fn).length})</button>`).join('')}</div>
        <label class="sr" for="fb-lesson">Lesson</label><select class="t" id="fb-lesson" data-chg="adm-fb-pick" style="max-width:320px"><option value="">All lessons</option>${[...L].sort((a, b) => (a.l.week || 99) - (b.l.week || 99)).map(x => `<option value="${esc(x.l.id)}" ${fb.lesson === x.l.id ? 'selected' : ''}>${esc(x.l.title)}</option>`).join('')}</select></div>
      <div class="card">${shown.map(f => fbNoteRow(C, f)).join('') || '<p class="muted" style="margin:0">Nothing here yet.</p>'}</div>
      <button class="btn ghost sm" data-act="adm-fb-csv">Export feedback (CSV)</button>` : '<div class="card"><p style="margin:0">No feedback yet.</p></div>'}`;
  }
  H['adm-fb-show'] = (el) => { fb.show = el.dataset.v; render(env); };
  H['adm-fb-pick'] = (el) => { fb.lesson = el.value; render(env); };
  H['adm-fb-lesson'] = (el) => { fb = { show: 'all', lesson: el.dataset.id }; render(env); document.getElementById('fb-list').scrollIntoView({ block: 'start' }); };
  H['adm-fb-csv'] = () => { const q1 = (v) => { let s = String(v == null ? '' : v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
    UI.copyDialog('Lesson feedback (CSV)', [['Date', 'Lesson', 'Lesson version', 'Answer', 'Note', 'Name'], ...S.admin.lessonFeedback(env.roles[0].gymId).map(f => [f.date, lessonOf(env.C, f.lessonId).title, f.version, f.helpful ? 'Helpful' : 'Not helpful', f.note, f.name])].map(r => r.map(q1).join(',')).join('\n'), 'Copy this into a spreadsheet.'); };

  function rows(C, list, M, today) {
    return list.map(m => { const day = m.enrollment ? E.programDayAt(m.enrollment, today) : 0; const last = M.last(m); const ws = m.enrollment ? M.summ(m) : [];
      const status = !m.enrollment ? 'Not enrolled' : m.enrollment.pauses.some(p => p.to == null) ? 'Paused' : day >= 90 ? 'Reached Day 90' : last && E.dayDiff(last, today) <= 14 ? 'Active' : 'Inactive';
      return { m, day, last, status, weeksMet: ws.filter(w => w.showUp).length, weeks: ws.length, lessons: Object.values(m.lessonProgress).filter(p => p.completedAt).length, sessions: new Set(m.logs.filter(l => E.CLIMB.includes(l.type)).map(l => l.date)).size }; });
  }
  function participants({ C, list, M, today }) {
    let r = rows(C, list, M, today);
    if (q) r = r.filter(x => `${x.m.firstName} ${x.m.lastName} ${x.m.email}`.toLowerCase().includes(q.toLowerCase()));
    if (filter !== 'all') r = r.filter(x => x.status === filter);
    r.sort((a, b) => (b.last || '').localeCompare(a.last || ''));
    return `<h2>Participants</h2><div class="row" style="margin-bottom:12px"><input class="t" id="adm-q" placeholder="Search name or email" value="${esc(q)}" style="max-width:320px" aria-label="Search participants">
      <div class="chips">${['all', 'Active', 'Inactive', 'Paused', 'Reached Day 90'].map(f => `<button class="chip" data-act="adm-filter" data-f="${f}" aria-pressed="${filter === f}">${f === 'all' ? 'All' : f}</button>`).join('')}</div></div>
      <div class="card scroll" style="padding:6px 12px"><table class="data stack"><thead><tr><th>Climber</th><th>Started</th><th class="n">Day</th><th>Last activity</th><th class="n">Sessions</th><th class="n">Weeks showed up</th><th class="n">Lessons</th><th>Status</th></tr></thead><tbody>
      ${r.map(x => `<tr class="click" data-act="adm-climber" data-id="${esc(x.m.id)}" tabindex="0"><td><b>${esc(x.m.firstName)} ${esc(x.m.lastName)}</b><div class="tiny muted">${esc(x.m.email)}</div></td><td>${x.m.enrollment ? esc(fmtDate(x.m.enrollment.startDate)) : '–'}</td><td class="n">${x.day || '–'}</td><td>${x.last ? esc(fmtDate(x.last)) : 'None yet'}</td><td class="n">${x.sessions}</td><td class="n">${x.weeksMet} / ${x.weeks}</td><td class="n">${x.lessons}</td><td><span class="pill ${x.status === 'Active' ? 'ok' : x.status === 'Reached Day 90' ? 'ac' : ''}">${esc(x.status)}</span></td></tr>`).join('') || '<tr><td colspan="8" class="muted">No climbers match.</td></tr>'}
      </tbody></table></div><p class="tiny muted">Staff see engagement and lesson feedback only. Activity notes, reflections, health answers and check-in body reports are never shared.</p>`;
  }
  H['adm-climber'] = (el) => {
    const { C, roles } = env; const gid = roles[0].gymId; const m = S.admin.climbers(gid).find(x => x.id === el.dataset.id); if (!m) return;
    const today = S.today(); const ws = m.enrollment ? E.weeksSummary(C, { enrollment: m.enrollment, logs: m.logs, lessonProgress: m.lessonProgress }, today) : [];
    const recent = [...m.logs].sort((a, b) => a.date < b.date ? 1 : -1).slice(0, 8); const isAdmin = roles[0].role === 'admin';
    sheet(`${m.firstName} ${m.lastName}`, `<p class="muted small">${esc(m.email)} · ${m.enrollment ? `Day ${E.programDayAt(m.enrollment, today)}` : 'Not enrolled'}${m.ageRange ? ' · ' + esc(m.ageRange) : ''}</p>
      <p><b>Goals:</b> ${(m.goals || []).map(g => esc(GOALS[g] || g)).join(', ') || '–'}</p>
      <p><b>Journey stage:</b> ${esc(m.stage || 'not given')} · <b>Weeks showed up:</b> ${ws.filter(w => w.showUp).length} of ${ws.length} · <b>Assessments shared:</b> ${m.sharesProgress ? (m.assessmentKinds.join(', ') || 'none yet') : 'climber has not opted in'}</p>
      <h3>Recent activity</h3>${recent.map(l => `<div class="list-item"><div style="flex:1">${esc(fmtDate(l.date))} · ${esc(l.type)}${l.duration ? ` · ${l.duration} min` : ''}</div>${isAdmin ? `<button class="btn ghost sm" data-act="adm-fix" data-c="${esc(m.id)}" data-l="${esc(l.id)}" data-d="${esc(l.date)}">Correct</button>` : ''}</div>`).join('') || '<p class="muted">No activity yet.</p>'}
      <p class="tiny muted" style="margin-top:12px">Corrections are for genuine errors (for example a duplicate or a wrong date), are recorded in the audit log, and recalculate the climber's goals.</p>`);
  };
  H['adm-fix'] = (el) => {
    sheet('Correct an activity', `<label class="f" for="fx-date" style="margin-top:0">Date</label><input class="t" type="date" id="fx-date" value="${esc(el.dataset.d)}" max="${S.today()}">
      <label class="f" for="fx-type">Activity type</label><select class="t" id="fx-type">${['climb', 'rope', 'boulder', 'yoga', 'strength', 'cardio', 'mobility', 'instruction', 'other'].map(t => `<option>${t}</option>`).join('')}</select>
      <label class="f" for="fx-why">Reason (required)</label><input class="t" id="fx-why" maxlength="160" placeholder="e.g. Member asked us to fix the date">
      <button class="btn block" style="margin-top:16px" id="fx-save">Save correction</button>`);
    document.getElementById('fx-save').onclick = () => { const why = document.getElementById('fx-why').value.trim(); if (!why) { toast('Please give a reason'); return; }
      try { S.admin.correctLog(env.roles[0].gymId, el.dataset.c, el.dataset.l, { date: document.getElementById('fx-date').value, type: document.getElementById('fx-type').value }, why); UI.closeSheet(); toast('Corrected and logged in the audit trail'); render(env); } catch (x) { toast(x.message); } };
  };

  function content({ C }) {
    return `<h2>Lesson content</h2><p class="muted">Lessons live as Markdown files in <code>/content/programs/</code>. {{Place}} admins can edit, add, hide and reorder them in the <b>Lessons</b> tab. Completion history is tied to each lesson's stable id, so edits never erase it.</p>
      ${C.problems.length ? `<div class="card" style="border:2px solid var(--accent)"><h3>${C.problems.length} content issue${C.problems.length > 1 ? 's' : ''}</h3>${C.problems.map(p => `<p class="small"><b>${esc(p.file)}</b>: ${esc(p.msg)}</p>`).join('')}</div>` : '<div class="card tint"><p style="margin:0">All lesson files passed validation.</p></div>'}
      <div class="card scroll" style="padding:6px 12px"><table class="data stack"><thead><tr><th class="n">Week</th><th>Title</th><th>File</th><th>Status</th><th class="n">Version</th><th>Sources</th></tr></thead><tbody>${C.lessons.filter(Boolean).map(l => `<tr class="click" data-act="adm-preview" data-id="${esc(l.id)}"><td class="n">${l.week}</td><td><b>${esc(l.title)}</b></td><td><code>${esc(l.file)}</code></td><td><span class="pill ${l.reviewStatus === 'published' ? 'ok' : 'warn'}">${esc(l.reviewStatus)}</span></td><td class="n">${l.version}</td><td>${(l.sourceIds || []).length}</td></tr>`).join('')}</tbody></table></div>
      <h3 style="margin-top:20px">Achievements</h3><p class="small muted">Rules in <code>content/configuration/achievements.json</code>.</p>
      <div class="card scroll" style="padding:6px 12px"><table class="data stack"><thead><tr><th>Award</th><th>Category</th><th>Rule</th></tr></thead><tbody>${C.achievements.achievements.map(a => `<tr><td><b>${esc(a.title)}</b><div class="tiny muted">${esc(a.description)}</div></td><td>${esc(a.category)}</td><td><code>${esc(JSON.stringify(a.rule))}</code></td></tr>`).join('')}</tbody></table></div>
      <h3 style="margin-top:20px">Research library</h3>${C.refs.references.map(r => `<p class="small"><a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">${esc(r.title)}</a> <span class="pill ${r.verified ? 'ok' : 'warn'}">${r.verified ? 'verified' : 'not yet verified'}</span></p>`).join('')}
      `;
  }
  H['adm-preview'] = (el) => { const l = env.C.lessons.find(x => x.id === el.dataset.id); if (!l) return; sheet(`Week ${l.week}: ${l.title}`, `<div class="lesson"><div class="callout"><b>Key message:</b> ${esc(l.keyMessage)}</div>${MD.render(l.body)}</div>`); };

  function classes({ g, isAdmin }) {
    return `<h2>Classes & events</h2><p class="muted">Configured per gym in <code>content/gyms/gyms.json</code>. The app recommends them to climbers based on their goals and current lesson. Schedules stay on the {{place}} website.</p>
      ${g.classes.map(k => `<div class="card row nw"><div style="flex:1"><b>${esc(k.title)}</b>${k.memberPrice ? ` <span class="pill ok">${esc(k.memberPrice)}</span>` : ''}<div class="small muted">${esc(k.description)}</div>${k.bookingUrl ? `<a class="tiny" href="${esc(k.bookingUrl)}" target="_blank" rel="noopener">${esc(k.bookingUrl)}</a>` : ''}<div class="tiny muted" style="margin-top:4px">Shown for goals: ${k.goals.map(x => esc(GOALS[x] || x)).join(', ') || '–'}${k.weeks.length ? ` · lesson weeks ${k.weeks.join(', ')}` : ''}</div></div>
        ${isAdmin ? `<button class="btn ${k.status === 'available' ? 'ghost' : ''} sm" data-act="adm-class" data-id="${esc(k.id)}" data-s="${k.status === 'available' ? 'hidden' : 'available'}">${k.status === 'available' ? 'Hide' : 'Show'}</button>` : `<span class="pill">${esc(k.status)}</span>`}</div>`).join('')}`;
  }
  H['adm-class'] = (el) => { S.admin.setClassStatus(env.roles[0].gymId, el.dataset.id, el.dataset.s); render(env); };

  function branding({ g }) {
    return `<h2>Branding</h2><p class="muted">Each gym gets its own colors and name. Changes apply to every climber at this {{place}}.</p>
      <div class="card"><div class="grid2"><div><label class="f" for="br-p" style="margin-top:0">Primary color</label><input type="color" id="br-p" value="${esc(g.branding.primary)}" style="width:100%;height:52px;border:0;background:none"></div><div><label class="f" for="br-a" style="margin-top:0">Accent color</label><input type="color" id="br-a" value="${esc(g.branding.accent)}" style="width:100%;height:52px;border:0;background:none"></div></div>
        <div class="card brand" style="margin-top:14px"><b>Preview</b><p class="small" style="margin:6px 0 10px">Day 38 of 90 · Development phase</p><span class="btn accent sm">What should I do today?</span></div>
        <div class="row"><button class="btn" data-act="adm-brand">Save colors</button><button class="btn ghost" data-act="adm-brand-reset">Restore defaults</button></div><p class="tiny muted">Check that white text stays readable on your primary color.</p></div>`;
  }
  document.addEventListener('input', (e) => { if (e.target.id === 'br-p' || e.target.id === 'br-a') { document.documentElement.style.setProperty(e.target.id === 'br-p' ? '--brand' : '--accent', e.target.value); } if (e.target.id === 'adm-q') { q = e.target.value; const pos = e.target.selectionStart; render(env); const i = document.getElementById('adm-q'); i.focus(); i.setSelectionRange(pos, pos); } });
  H['adm-brand'] = () => { S.admin.setBranding(env.roles[0].gymId, { primary: document.getElementById('br-p').value, accent: document.getElementById('br-a').value }); toast('Branding saved'); env.go('home'); render(env); };
  H['adm-brand-reset'] = () => { const base = env.C.gyms.gyms.find(x => x.id === env.roles[0].gymId).branding; S.admin.setBranding(env.roles[0].gymId, { primary: base.primary, accent: base.accent }); render(env); };

  function staff({ g }) {
    const st = S.admin.staff(g.id); const log = S.admin.auditLog(g.id);
    return `<h2>Staff</h2><div class="card scroll" style="padding:6px 12px"><table class="data stack"><thead><tr><th>Name</th><th>Email</th><th>Role</th></tr></thead><tbody>${st.map(s => `<tr><td>${esc(s.name)}</td><td>${esc(s.email)}</td><td><select class="t" style="min-height:40px" data-staff="${esc(s.userId)}" aria-label="Role for ${esc(s.name)}"><option ${s.role === 'admin' ? 'selected' : ''}>admin</option><option ${s.role === 'coach' ? 'selected' : ''}>coach</option></select></td></tr>`).join('')}</tbody></table></div>
      <p class="small muted">Coaches see participants and content. Admins can also correct records, change branding, manage staff and view the audit log.</p>
      <h2 style="margin-top:24px">Audit log</h2><div class="card">${log.length ? log.slice(0, 40).map(a => `<div class="list-item"><div style="flex:1"><b>${esc(a.action)}</b> · ${esc(a.detail)}<div class="tiny muted">${esc(a.actorName)} · ${esc(new Date(a.at).toLocaleString())}</div></div></div>`).join('') : '<p class="muted" style="margin:0">No administrative changes yet.</p>'}</div>`;
  }
  document.addEventListener('change', (e) => { if (e.target.dataset && e.target.dataset.staff) { S.admin.setStaffRole(env.roles[0].gymId, e.target.dataset.staff, e.target.value); toast('Role updated'); render(env); } });

  function security({ C, g }) {
    const other = C.gyms.gyms.find(x => x.id !== g.id);
    return `<h2>Data access</h2><p class="muted">Each gym's data is isolated. In production this is enforced by row-level security in the database. Here the same rules run in the browser so you can see them work.</p>
      <div class="card"><h3>Try to open another gym's members</h3><p class="small">Requests data for <b>${esc(other.fullName)}</b> using your staff account.</p><button class="btn" data-act="adm-cross" data-g="${esc(other.id)}">${icon('shield')}Request ${esc(other.name)} data</button><p id="cross-out" class="small" role="status" style="margin-top:12px"></p></div>
      <div class="card flat"><h3>What staff can never see</h3><ul style="padding-left:20px;margin:0"><li>Personalization answers (pace, recovery, comfort with height and so on)</li><li>Lesson reflections and activity notes</li><li>Check-in answers about pain, soreness or fatigue</li><li>Snapshot ratings, unless the climber opts in</li></ul></div>`;
  }
  H['adm-cross'] = (el) => { const out = document.getElementById('cross-out'); try { const r = S.admin.climbers(el.dataset.g); out.textContent = `Unexpected: returned ${r.length} records.`; } catch (x) { out.innerHTML = `<span class="pill ok">Blocked</span> ${esc(x.message)} The attempt was recorded in the audit log.`; } };

  /* Ask a Coach: staff inbox and settings. Everything lives server-side (/api/coach/staff and /api/coach/admin).
     Staff sign in to the inbox with the owner key (COACH_ADMIN_KEY) or a personal coach access code created by the owner or
     a head coach. Each answer records which coach wrote it. The credential stays in this browser tab only. */
  const AUTH_KEY = 'cj-coach-staff-auth';
  let coach = { auth: null, gym: null, me: null, list: null, counts: null, filter: 'unanswered', cat: '', sel: null, thread: null, settings: null, provider: null, log: null, draft: null, err: null, busy: false, view: 'inbox', redraw: null };
  try { coach.auth = sessionStorage.getItem(AUTH_KEY); } catch (e) { /* storage unavailable */ }
  const CATS = { technique: 'Climbing technique', lesson: 'Understanding a lesson', confidence: 'Climbing confidence', strength: 'Strength and fitness', yoga: 'Yoga and mobility', 'getting-started': 'Getting started', belay: 'Belaying and instruction', app: 'Using the app', other: 'Other' };
  const STAT = { submitted: 'Unanswered', answered: 'Answered', closed: 'Closed' };
  const redraw = () => coach.redraw && coach.redraw();
  async function api(method, path, body) {
    const res = await fetch('/api/coach' + path + (path.includes('?') ? '&' : '?') + 'gym=' + encodeURIComponent(coach.gym), { method, headers: { Authorization: coach.auth, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    const j = await res.json().catch(() => ({}));
    if (res.status === 401) { coach.auth = null; coach.me = null; try { sessionStorage.removeItem(AUTH_KEY); } catch (e) { /* ignore */ } }
    if (!res.ok) throw new Error(j.error || `Request failed (${res.status})`); return j;
  }
  const run = async (fn) => { coach.busy = true; coach.err = null; redraw(); try { await fn(); } catch (e) { coach.err = e.message; } coach.busy = false; redraw(); };
  const loadList = () => api('GET', `/staff/threads?filter=${coach.filter}${coach.cat ? '&category=' + coach.cat : ''}`).then(j => { coach.list = j.threads; coach.counts = j.counts; });
  const loadSettings = () => api('GET', '/admin').then(j => { coach.settings = j.settings; coach.provider = j.provider; coach.log = j.log; coach.draft = JSON.parse(JSON.stringify(j.settings)); });
  async function boot() { await run(async () => { coach.me = await api('GET', '/staff/me'); await loadList(); }); }
  const when = (iso) => new Date(iso).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  const staffName = (id) => ((coach.me && coach.me.staff) || []).find(x => x.id === id)?.name || '';

  // TEMPORARY until Supabase sign-in: any app coach or admin for this gym goes straight in (the server can turn this off).
  function appAdminAuth(gymId) {
    try {
      if (!S.me.staffRoles().some(r => r.gymId === gymId && ['admin', 'coach'].includes(r.role))) return null;
      const p = S.me.profile(); const name = [p.firstName, p.lastName].filter(Boolean).join(' ') || 'ÜG coach';
      const b = btoa(unescape(encodeURIComponent(JSON.stringify({ id: p.id, name })))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      return 'AppAdmin ' + b;
    } catch (e) { return null; }
  }
  function coachInbox(g) {
    coach.gym = g.id;
    if (!coach.auth && !coach.declinedAdmin) { const a = appAdminAuth(g.id); if (a) { coach.auth = a; coach.me = null; } }
    if (!location.protocol.startsWith('http')) return '<section class="card"><h2>Ask a Coach</h2><p>Open the app from the website to answer coaching questions.</p></section>';
    if (!coach.auth) return `<section class="card" style="max-width:520px"><h2>Ask a Coach · staff sign-in</h2><p class="small">Answer climbers' questions for ${esc(g.name)}. Use your personal coach access code, or the owner key. {{Place}} coaches and admins signed in to the app go straight in.</p>
      <label class="f" for="coach-cred">Access code or owner key</label><input class="t" id="coach-cred" type="password" autocomplete="off" spellcheck="false"><button class="btn" style="margin-top:10px" data-act="coach-signin">Sign in</button>
      ${coach.err ? `<p class="small" role="alert" style="color:var(--accentInk)">${esc(coach.err)}</p>` : ''}
      <p class="tiny muted">Access codes are created by the owner or a head coach. The owner key is set in Netlify (COACH_ADMIN_KEY). Your sign-in stays in this browser tab only.</p></section>`;
    if (!coach.me) { if (!coach.busy && !coach.err) setTimeout(boot, 0); return `<section class="card"><h2>Ask a Coach</h2><p>${coach.err ? esc(coach.err) : 'Loading…'}</p>${coach.err ? '<button class="btn ghost sm" data-act="coach-retry">Try again</button> <button class="btn ghost sm" data-act="coach-signout">Sign out</button>' : ''}</section>`; }
    const me = coach.me; const C2 = coach.counts || {};
    const head = `<div class="row sb" style="margin-bottom:10px"><div><h2 style="margin:0">Ask a Coach</h2><div class="small muted">Signed in as <b>${esc(me.name)}</b> · ${me.role === 'owner' ? 'Owner' : me.role === 'head' ? 'Head coach' : me.id && me.id.startsWith('admin-') ? '{{Place}} admin' : 'Coach'}</div></div>
      <div class="row">${me.canManage ? `<button class="btn ghost sm" data-act="coach-view" data-v="${coach.view === 'settings' ? 'inbox' : 'settings'}">${coach.view === 'settings' ? 'Back to inbox' : 'Settings & coaches'}</button>` : ''}<button class="btn ghost sm" data-act="coach-refresh">Refresh</button><button class="btn ghost sm" data-act="coach-signout">Sign out</button></div></div>
      ${coach.err ? `<p class="small" role="alert" style="color:var(--accentInk)">${esc(coach.err)}</p>` : ''}`;
    if (coach.view === 'settings' && me.canManage) return head + coachSettings(g);
    if (coach.sel) return head + threadView();
    const F = [['unanswered', `Unanswered (${C2.unanswered || 0})`], ['open', `Open (${C2.open || 0})`], ['mine', 'Assigned to me'], ['shared', `Shared (${C2.shared || 0})`], ['faq', 'Useful questions'], ['closed', 'Closed']];
    return `${head}<section class="card"><div class="chips scrollchips">${F.map(([v, l]) => `<button class="chip" data-act="coach-filter" data-v="${v}" aria-pressed="${coach.filter === v}">${esc(l)}</button>`).join('')}</div>
      <label class="sr" for="coach-cat">Category</label><select class="t" id="coach-cat" data-chg="coach-cat" style="margin-top:10px;max-width:320px"><option value="">All categories</option>${Object.entries(CATS).map(([v, l]) => `<option value="${v}" ${coach.cat === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
      ${coach.list === null ? '<p>Loading…</p>' : coach.list.length ? coach.list.map(t => `<button class="qrow ${t.unreadForStaff ? 'unread' : ''}" data-act="coach-open-thread" data-id="${esc(t.id)}"><span style="flex:1;min-width:0"><span class="row" style="gap:6px"><b>${esc(t.climberName)}</b><span class="pill ${t.status === 'submitted' ? 'ac' : t.status === 'answered' ? 'ok' : ''}">${STAT[t.status]}</span>${t.unreadForStaff ? '<span class="pill ac">New</span>' : ''}${t.faq ? '<span class="pill">Useful</span>' : ''}${t.sample ? '<span class="pill">Sample</span>' : t.shared ? '<span class="pill ok">Shared</span>' : ''}</span>
          <span class="small clamp2" style="display:block;margin-top:4px">${esc(t.preview)}</span><span class="tiny muted">${esc(when(t.updatedAt))}${t.category ? ' · ' + esc(CATS[t.category]) : ''}${t.context ? ' · ' + esc(t.context.title) : ''}${t.assignedTo ? ' · ' + esc(staffName(t.assignedTo) || 'assigned') : ' · unassigned'} · ${plural(t.messages, 'message')}</span></span></button>`).join('')
        : `<p class="muted">${coach.filter === 'unanswered' ? 'No unanswered questions. Nice work.' : 'Nothing here.'}</p>`}</section>
      <p class="tiny muted">Climbers see their own questions, plus the answers you choose to share. A question can be shared only if the climber agreed, and their name is never shown. Coaches see questions for this {{place}} only.</p>`;
  }
  function threadView() {
    const t = coach.thread; if (!t) return '<section class="card"><p>Loading…</p></section>';
    const staff = coach.me.staff || [];
    return `<section class="card"><button class="link small" data-act="coach-back">← All questions</button>
      <div class="row sb" style="margin-top:8px"><h3 style="margin:0">${esc(t.climberName)}</h3><span class="pill ${t.status === 'submitted' ? 'ac' : t.status === 'answered' ? 'ok' : ''}">${STAT[t.status]}</span></div>
      <p class="small muted" style="margin:4px 0 12px">${t.categoryLabel ? esc(t.categoryLabel) : 'No category'}${t.context ? ` · About ${esc(t.context.kind)}: <b>${esc(t.context.title)}</b>` : ''} · asked ${esc(when(t.createdAt))}${t.emailUpdates ? ' · climber asked for an email when you reply' : ''}</p>
      <div class="thread">${t.messages.map(m => `<div class="msg ${m.from}"><div class="tiny muted">${m.from === 'coach' ? esc(m.coachName || 'Coach') : esc(t.climberName)} · ${esc(when(m.at))}</div><p>${esc(m.text).replace(/\n/g, '<br>')}</p></div>`).join('')}</div>
      ${t.sample ? '<div class="banner">A sample question to start Answers for Everyone. Climbers see it, with your answer, as soon as you reply. To leave it out, turn off sharing below.</div>' : ''}
      <label class="f" for="coach-reply">Your reply</label><textarea class="t" id="coach-reply" rows="5" maxlength="4000" placeholder="Write a helpful, encouraging answer. For anything medical or safety-related, point them to staff in person or a professional."></textarea>
      <div class="row" style="margin-top:10px"><button class="btn" data-act="coach-reply" ${coach.busy ? 'disabled' : ''}>Send reply</button><button class="btn ghost" data-act="coach-reply" data-close="1" ${coach.busy ? 'disabled' : ''}>Send and close</button></div>
      <p class="tiny muted">${t.sample ? 'Climbers see your name with your answer.' : 'The climber sees your name with your answer.'}</p>
      <label class="row nw small" style="gap:10px;margin-top:12px;cursor:${t.shareOk ? 'pointer' : 'default'};align-items:flex-start"><input type="checkbox" data-act="coach-share" ${t.shared ? 'checked' : ''} ${t.shareOk ? '' : 'disabled'} style="width:20px;height:20px;flex:none"><span><b>Show in Answers for Everyone</b><br><span class="muted">${t.shareOk ? (t.answered ? 'All climbers can read this question and the coach answers. The climber\'s name is hidden.' : 'Shown to all climbers once it has an answer. The climber\'s name is hidden.') : 'This climber didn\'t agree to share, so it stays private.'}</span></span></label>
      <div class="grid2" style="margin-top:14px"><div><label class="f" for="coach-assign">Assigned to</label><select class="t" id="coach-assign" data-chg="coach-assign"><option value="">Unassigned</option>${staff.map(x => `<option value="${esc(x.id)}" ${t.assignedTo === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></div>
        <div><label class="f" for="coach-status">Status</label><select class="t" id="coach-status" data-chg="coach-status">${Object.entries(STAT).map(([v, l]) => `<option value="${v}" ${t.status === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        <div><label class="f" for="coach-tcat">Category</label><select class="t" id="coach-tcat" data-chg="coach-tcat"><option value="">No category</option>${Object.entries(CATS).map(([v, l]) => `<option value="${v}" ${t.category === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        <div style="align-self:end"><label class="row nw small" style="gap:8px;cursor:pointer;min-height:44px"><input type="checkbox" data-act="coach-faq" ${t.faq ? 'checked' : ''} style="width:20px;height:20px">Useful recurring question</label></div></div>
      <details style="margin-top:12px"><summary class="small">History</summary>${(t.history || []).map(h => `<p class="tiny" style="margin:4px 0">${esc(when(h.at))} · ${esc(h.what)}${h.by ? ' · ' + esc(h.by) : ''}</p>`).join('')}</details></section>`;
  }
  function coachSettings(g) {
    if (!coach.draft) { if (!coach.busy) setTimeout(() => run(loadSettings), 0); return '<section class="card"><p>Loading…</p></section>'; }
    const D = coach.draft; const P = coach.provider || {}; const isOwner = coach.me.role === 'owner';
    return `<section class="card"><h3 style="margin-top:0">Ask a Coach for ${esc(g.name)}</h3>
        <label class="row nw" style="gap:10px;margin:8px 0;cursor:pointer"><input type="checkbox" id="cs-enabled" ${D.enabled ? 'checked' : ''} style="width:22px;height:22px"><span><b>Ask a Coach is ${D.enabled ? 'on' : 'off'}</b><br><span class="small muted">${D.enabled ? 'Climbers can ask questions from the ? at the top of the app.' : 'Climbers see a note to ask staff at the front desk instead.'}</span></span></label>
        <label class="f" for="cs-owner">Your name on answers</label><input class="t" id="cs-owner" maxlength="60" value="${esc(D.ownerName || '')}" ${isOwner ? '' : 'disabled'}>
      </section>
      <section class="card"><h3 style="margin-top:0">Coaches</h3><p class="small muted">Each coach gets a personal access code to sign in to this inbox. Codes are shown once; reset one if it's lost. ${isOwner ? 'Head coaches can also manage coaches.' : ''}</p>
        ${(D.coaches || []).map((x, i) => `<div class="list-item"><div style="flex:1;display:grid;gap:6px"><input class="t" data-cc="${i}" data-cf="name" value="${esc(x.name)}" aria-label="Coach name"><div class="row" style="gap:10px"><select class="t" data-cc="${i}" data-cf="role" style="max-width:180px" ${isOwner ? '' : 'disabled'} aria-label="Role"><option value="coach" ${x.role !== 'head' ? 'selected' : ''}>Coach</option><option value="head" ${x.role === 'head' ? 'selected' : ''}>Head coach</option></select><label class="small row nw" style="gap:6px"><input type="checkbox" data-cc="${i}" data-cf="active" ${x.active !== false ? 'checked' : ''}>Can answer</label><label class="small row nw" style="gap:6px"><input type="checkbox" data-cc="${i}" data-cf="resetCode" ${x.resetCode ? 'checked' : ''}>New code on save</label></div></div></div>`).join('') || '<p class="small muted">No coaches yet. Until you add some, answers come from you.</p>'}
        <div class="row" style="margin-top:10px"><input class="t" id="cs-newcoach" maxlength="60" placeholder="Coach name, e.g. Lauren K." style="flex:1" aria-label="New coach name"><button class="btn ghost sm" data-act="coach-add-coach">Add coach</button></div></section>
      <section class="card"><h3 style="margin-top:0">Email notifications (optional)</h3>
        ${P.configured ? `<p class="small">${icon('check')} Email service connected. Sending from ${esc(P.from)}.</p>` : '<div class="banner">Email isn\'t connected yet (RESEND_API_KEY and COACH_FROM_EMAIL in Netlify). Ask a Coach still works in the app; only the emails are off.</div>'}
        <label class="row nw small" style="gap:10px;margin:8px 0;cursor:pointer"><input type="checkbox" id="cs-nstaff" ${D.notifyStaffEmail ? 'checked' : ''} style="width:20px;height:20px">Email the addresses below when a question arrives</label>
        <label class="row nw small" style="gap:10px;margin:8px 0;cursor:pointer"><input type="checkbox" id="cs-nclimber" ${D.notifyClimberEmail ? 'checked' : ''} style="width:20px;height:20px">Let climbers choose an email when a coach replies (the email says to open the app; it doesn't contain the answer)</label>
        <h4>Notification emails (shared inbox)</h4><p class="tiny muted">Never shown to climbers. Routing by category can be added later.</p>
        ${D.recipients.map((x, i) => `<div class="list-item"><div style="flex:1;display:grid;gap:6px"><input class="t" data-ci="${i}" data-cf="email" value="${esc(x.email)}" aria-label="Email ${i + 1}"><input class="t" data-ci="${i}" data-cf="name" value="${esc(x.name || '')}" placeholder="Name (optional)" aria-label="Name ${i + 1}"></div><div style="display:grid;gap:6px;justify-items:end"><label class="small row nw" style="gap:6px"><input type="checkbox" data-ci="${i}" data-cf="active" ${x.active ? 'checked' : ''}>Active</label><button class="btn ghost sm" data-act="coach-rm" data-i="${i}">${icon('trash')}Remove</button></div></div>`).join('') || '<p class="small muted">No notification emails yet.</p>'}
        <div class="row" style="margin-top:10px"><input class="t" id="coach-new" type="email" placeholder="desk@example.com" style="flex:1" aria-label="New notification email"><button class="btn ghost sm" data-act="coach-add">Add</button></div></section>
      <div class="row" style="margin:6px 0 16px"><button class="btn" data-act="coach-save" ${coach.busy ? 'disabled' : ''}>Save settings</button><button class="btn ghost" data-act="coach-test" ${coach.busy ? 'disabled' : ''}>Send a test email</button></div>
      <section class="card"><h3 style="margin-top:0">Recent email activity</h3>${(coach.log || []).length ? coach.log.slice(0, 15).map(x => `<div class="list-item"><span style="flex:1"><b>${{ test: 'Test email', 'staff-notify': 'New question notice', 'climber-notify': 'Reply notice to climber' }[x.kind] || esc(x.kind)}</b><span class="small muted" style="display:block">${esc(when(x.at))}</span>${x.error ? `<span class="tiny" style="color:var(--accentInk)">${esc(x.error)}</span>` : ''}</span><span class="pill ${x.status === 'accepted' ? 'ok' : 'warn'}">${x.status === 'accepted' ? 'Accepted' : 'Failed'}</span></div>`).join('') : '<p class="small muted">Nothing yet.</p>'}</section>`;
  }
  const settingsRead = () => { const D = coach.draft; if (!D) return; const v = (id) => document.getElementById(id);
    if (v('cs-enabled')) D.enabled = v('cs-enabled').checked; if (v('cs-owner')) D.ownerName = v('cs-owner').value.trim(); if (v('cs-nstaff')) D.notifyStaffEmail = v('cs-nstaff').checked; if (v('cs-nclimber')) D.notifyClimberEmail = v('cs-nclimber').checked;
    document.querySelectorAll('[data-ci]').forEach(el => { const x = D.recipients[Number(el.dataset.ci)]; if (!x) return; if (el.dataset.cf === 'active') x.active = el.checked; else x[el.dataset.cf] = el.value.trim(); });
    document.querySelectorAll('[data-cc]').forEach(el => { const x = D.coaches[Number(el.dataset.cc)]; if (!x) return; if (el.type === 'checkbox') x[el.dataset.cf] = el.checked; else x[el.dataset.cf] = el.value.trim(); }); };
  function coaching({ g }) { coach.redraw = () => render(env); return coachInbox(g); }
  // Standalone inbox (#coach-inbox) for coaches who don't use the staff console.
  function inboxPage({ C, gym, draw }) {
    const gyms = C.gyms.gyms; const g = gym((gyms.find(x => x.id === coach.gym) || gyms[0]).id); coach.redraw = draw;
    return `<div class="shell wide" style="padding-bottom:40px"><header class="top"><div class="grow"><img src="assets/climbcoach-logo.svg" alt="ClimbCoach" style="height:28px;display:block;margin-bottom:6px"><div class="muted small">My Climbing Journey · staff</div><h1 style="margin:0">${esc(g.fullName || g.name)}</h1></div><a class="btn ghost sm" href="#home">Back to the app</a></header>
      ${gyms.length > 1 && !coach.me ? `<label class="f" for="coach-gym">Gym</label><select class="t" id="coach-gym" data-chg="coach-gym" style="max-width:320px">${gyms.map(x => `<option value="${esc(x.id)}" ${x.id === g.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>` : ''}
      ${coachInbox(g)}</div>`;
  }
  H['coach-signin'] = () => { const v = (document.getElementById('coach-cred').value || '').trim(); if (!v) return; coach.auth = /^[a-z0-9]{4,40}\.[A-Za-z0-9_-]{8,}$/.test(v) ? 'Coach ' + v : 'Bearer ' + v; coach.err = null; coach.me = null; try { sessionStorage.setItem(AUTH_KEY, coach.auth); } catch (e) { /* ignore */ } redraw(); };
  H['coach-signout'] = () => { coach.declinedAdmin = !!(coach.auth && coach.auth.startsWith('AppAdmin ')); coach.auth = null; coach.me = null; coach.list = null; coach.sel = null; coach.thread = null; coach.draft = null; coach.err = null; coach.view = 'inbox'; try { sessionStorage.removeItem(AUTH_KEY); } catch (e) { /* ignore */ } redraw(); };
  H['coach-retry'] = () => { coach.err = null; coach.me = null; redraw(); };
  H['coach-gym'] = (el) => { coach.gym = el.value; redraw(); };
  H['coach-refresh'] = () => run(async () => { await loadList(); if (coach.sel) coach.thread = (await api('GET', '/staff/thread?id=' + coach.sel)).thread; if (coach.view === 'settings') await loadSettings(); });
  H['coach-view'] = (el) => { coach.view = el.dataset.v; coach.sel = null; if (coach.view === 'settings') coach.draft = null; redraw(); };
  H['coach-filter'] = (el) => { coach.filter = el.dataset.v; coach.list = null; run(loadList); };
  H['coach-cat'] = (el) => { coach.cat = el.value; coach.list = null; run(loadList); };
  H['coach-open-thread'] = (el) => { coach.sel = el.dataset.id; coach.thread = null; run(async () => { coach.thread = (await api('GET', '/staff/thread?id=' + coach.sel)).thread; await loadList(); }); };
  H['coach-back'] = () => { coach.sel = null; coach.thread = null; run(loadList); };
  H['coach-reply'] = (el) => { const v = (document.getElementById('coach-reply').value || '').trim(); if (v.length < 2) { coach.err = 'Write a reply first.'; redraw(); return; }
    run(async () => { const j = await api('POST', '/staff/reply', { id: coach.sel, text: v, close: !!el.dataset.close }); coach.thread = j.thread; await loadList(); toast(j.climberEmailed ? 'Reply sent. The climber was emailed to check the app.' : 'Reply sent. The climber will see it in the app.'); }); };
  const upd = (body) => run(async () => { coach.thread = (await api('POST', '/staff/update', { id: coach.sel, ...body })).thread; await loadList(); });
  H['coach-assign'] = (el) => { upd({ assignedTo: el.value || null }); };
  H['coach-status'] = (el) => { upd({ status: el.value }); };
  H['coach-tcat'] = (el) => { upd({ category: el.value || null }); };
  H['coach-faq'] = (el) => upd({ faq: el.checked });
  H['coach-share'] = (el) => run(async () => { coach.thread = (await api('POST', '/staff/update', { id: coach.sel, shared: el.checked })).thread; await loadList(); toast(el.checked ? (coach.thread.answered ? 'Shared with all climbers' : 'Will be shared once it has an answer') : 'Hidden from other climbers'); });
  H['coach-add-coach'] = () => { settingsRead(); const n = document.getElementById('cs-newcoach').value.trim(); if (!n) return; coach.draft.coaches.push({ name: n, role: 'coach', active: true }); redraw(); };
  H['coach-add'] = () => { settingsRead(); const el = document.getElementById('coach-new'); const v = el.value.trim().toLowerCase(); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) { coach.err = 'Enter a valid email address.'; redraw(); return; } coach.err = null; if (!coach.draft.recipients.some(x => x.email === v)) coach.draft.recipients.push({ email: v, name: '', active: true }); redraw(); };
  H['coach-rm'] = (el) => { settingsRead(); coach.draft.recipients.splice(Number(el.dataset.i), 1); redraw(); };
  H['coach-save'] = () => { settingsRead(); run(async () => { const j = await api('PUT', '/admin', coach.draft); coach.settings = j.settings; coach.draft = JSON.parse(JSON.stringify(j.settings)); coach.me = await api('GET', '/staff/me');
    if ((j.newCodes || []).length) UI.copyDialog('New coach access codes', j.newCodes.map(x => `${x.name}: ${x.code}`).join('\n'), 'Share each code privately with that coach. They\'re shown only now; you can reset a code any time.'); else toast('Settings saved'); }); };
  H['coach-test'] = () => run(async () => { const j = await api('POST', '/admin/test'); toast(`Test email accepted for ${plural(j.recipients, 'address', 'addresses')}. Check the inbox.`); await loadSettings(); });
  H['adm-tab'] = (el) => { tab = el.dataset.t; render(env); };
  H['adm-filter'] = (el) => { filter = el.dataset.f; render(env); };
  H['adm-signout'] = () => { try { sessionStorage.removeItem('cj-staff-view'); } catch (e) { /* ignore */ } if (root.CJ.App.signOutAll()) return; tab = 'overview'; location.hash = ''; root.CJ.App.render(); };
  H['adm-csv'] = () => { const { C, roles } = env; const today = S.today(); const list = S.admin.climbers(roles[0].gymId); const M = metrics(C, list, today);
    const cell = (v) => { const s = String(v ?? ''); return /[",\n]/.test(s) || /^[=+\-@]/.test(s) ? `"${s.replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"` : s; };
    const csv = ['first_name,last_name,email,start_date,program_day,last_activity,climbing_sessions,weeks_showed_up,weeks,lessons_completed,status', ...rows(C, list, M, today).map(x => [x.m.firstName, x.m.lastName, x.m.email, x.m.enrollment ? x.m.enrollment.startDate : '', x.day, x.last, x.sessions, x.weeksMet, x.weeks, x.lessons, x.status].map(cell).join(','))].join('\n');
    UI.copyDialog('Participants CSV', csv, 'Copy and paste into a spreadsheet. The hosted app downloads this as a file.'); };

  root.CJ.Admin = { render, inboxPage };
})(window);
