// Demo data layer. Every write goes through an action here; scores are never written, only recomputed.
// In production these actions become Supabase functions (see supabase/23-league.sql), so the screens don't change.
import { seed, DB_VERSION } from './seed.js';
import { compute, board, roundAt, latestRules, rulesFor, pair, dayOf, badgesFor, gi, matchTeam, diversity, BOARDS, TH, rname, hiddenGrade, flashGrade, gname, week2, revealAt, weekOf, photoWinners } from './engine.js';
import { HOME } from './home.js';
import { DAY, LAPS } from './rules.js';
import { list, num } from './ui.js';

const KEY = HOME === 'D' ? 'ugst-demo-den' : 'ugst-demo', chan = 'BroadcastChannel' in self ? new BroadcastChannel(KEY) : null;
let memOnly = null, subs = new Set(), cache = {}, calcNow = null, uid = 0;
const real = () => Date.now();
const load = () => { try { const d = JSON.parse(localStorage.getItem(KEY)); return d && d.v === DB_VERSION ? d : null; } catch { return null; } };
export let db = load() || fresh();
function fresh(sess = 1) { const d = seed(undefined, sess); d.madeReal = real(); return d; }
const syncTH = () => { for (const k in TH) delete TH[k]; Object.assign(TH, db.badgeTh || {}); }; syncTH();
let badSave = false;
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); badSave = false; } catch { badSave = true; } };
// The demo clock starts on Thursday, March 4, 2027 (week 1 of Session 3) or Tuesday, March 9 (week 2) at 6:15 PM, and runs for up to three hours.
export const now = () => db.base + Math.min(3 * 36e5, Math.max(0, real() - db.madeReal));
export const newId = p => p + real().toString(36) + (uid++).toString(36);
export const calc = () => (calcNow ??= compute(Object.assign(db, { now: now() })));
// Movement compares with a week ago for the season, two days ago within a round.
export const before = d => (cache['b' + d] ??= compute(db, { asOf: now() - d * DAY }));
// Adults and youth are ranked separately. Adults unless you ask for { yo: true }.
export const ranks = (id, f = {}) => { f = { yo: false, ...f }; return (cache[id + JSON.stringify(f)] ??= (() => { const a = board(db, calc(), id, f), b = {}, d = f.round ? 2 : 7; board({ ...db, acts: db.acts.filter(x => x.ts <= now() - d * DAY) }, before(d), id, f).forEach(r => { b[r.id] = r.v ? r.rank : null; }); return a.map(r => ({ ...r, was: b[r.id] ?? null, mv: b[r.id] ? b[r.id] - r.rank : 0 })); })()); };
export const round = () => roundAt(db, now()) || db.rounds.at(-1);
export const rules = () => rulesFor(db, round());
// ---------- League access: paid in Redpoint, added here by staff ----------
const cleanMail = e => String(e || '').trim().toLowerCase(), okMail = e => /^[^\s@,;<>]+@[^\s@,;<>]+\.[a-z]{2,}$/.test(e);
export const spots = email => db.access.filter(a => a.email === cleanMail(email) && a.st !== 'off');
// My Apps decides who is in the league and how many adult and youth spots each account has. This keeps the league's own list in step.
export const syncHub = (a, ok) => {
  const email = cleanMail(a.email), row = ok.row || {}, want = ok.ok ? { a: row.adult === false ? 0 : 1, y: row.youth || 0 } : { a: 0, y: 0 }, mine = db.access.filter(x => x.email === email);
  const plan = [];
  for (const [yo, n] of [[false, want.a], [true, want.y]]) {
    const L = mine.filter(x => !!x.yo === yo).sort((x, y) => (y.u ? 1 : 0) - (x.u ? 1 : 0)); // people already set up keep their spot first
    L.forEach((x, i) => { const st = i < n ? (x.u ? 'in' : 'open') : 'off'; if (x.st !== st) plan.push(d => { const t = d.access.find(q => q.id === x.id); if (t.u || st !== 'off') t.st = st; else d.access = d.access.filter(q => q !== t); }); });
    for (let i = L.length; i < n; i++) plan.push(d => d.access.push({ id: newId('a'), email, yo, loc: HOME, st: 'open', u: null, hub: true, ts: now() }));
  }
  if (plan.length) commit(d => { plan.forEach(f => f(d)); }, true);
  return db.access.filter(x => x.email === email && x.st !== 'off');
};
export const lockedOut = u => db.access.some(a => a.u === u) && !db.access.some(a => a.u === u && a.st === 'in');
export const giveAccess = (text, yo, loc) => {
  const all = String(text || '').split(/[\s,;]+/).map(cleanMail).filter(Boolean), bad = all.filter(e => !okMail(e)); if (!all.length) return no('Paste at least one email.'); if (bad.length) return no(`Check this one: ${bad[0]}`);
  const add = [], dup = []; // an adult has one spot; a parent can have one per child
  all.forEach(e => (!yo && (spots(e).some(a => !a.yo) || add.includes(e)) ? dup : add).push(e)); if (!add.length) return no(dup.length === 1 ? `${dup[0]} already has access.` : 'They all have access already.');
  return commit(d => { add.forEach(email => d.access.push({ id: newId('a'), email, yo: !!yo, loc, st: 'open', u: null, ts: now() })); audit(`Gave league access to ${num(add.length)} ${add.length === 1 ? 'email' : 'emails'}`); return { ok: true, n: add.length, dup: dup.length }; }, true);
};
export const setAccess = (id, on) => commit(d => { const a = d.access.find(a => a.id === id); if (!a) return no('That one is gone.'); if (!on && !a.u) d.access = d.access.filter(x => x !== a); else a.st = on ? 'in' : 'off'; audit(`${on ? 'Restored' : 'Removed'} league access for ${a.u ? U(a.u).dn : 'an email that hadn’t joined'}`); }, true);

// The wall between groups: youth (18 and under) and adults can't see, search, message, team up or connect with each other in the app.
export const isY = id => !!db.users[id]?.yo;
// Totals only, for reports and marketing. Never names.
export const groupTotals = yo => { const us = Object.values(db.users).filter(u => !!u.yo === yo), c = calc(), sum = f => us.reduce((s, u) => s + f(c.st[u.id]), 0); return { climbers: us.length, teams: Object.values(db.teams).filter(t => !!t.yo === yo && t.m.length).length, sends: sum(s => s.climbs), tries: sum(s => s.att), feet: sum(s => s.feet), pairs: sum(s => s.partners.size) / 2, cross: sum(s => s.cross.size) / 2, repeat: sum(s => s.repeat.size) / 2, hf: sum(s => s.hfGot), classes: sum(s => s.yoga + s.fit) }; };
export const U = id => db.users[id], T = id => db.teams[id], teamOf = id => db.teams[db.users[id]?.team];
export const subscribe = f => (subs.add(f), () => subs.delete(f));
const tell = x => { syncTH(); cache = {}; calcNow = null; subs.forEach(f => f(x)); };
chan && (chan.onmessage = e => { if (e.data?.v === DB_VERSION) { db = e.data; tell('remote'); } });
export const audit = (text, by = 'Demo admin') => { db.audit.unshift({ ts: now(), by, text }); db.audit.length = Math.min(db.audit.length, 200); };
export const notify = (to, text, k, go) => { db.notes.unshift({ id: newId('z'), to, text, k, go, ts: now() }); };

// Runs a change, rescores, and works out what is worth celebrating on the TVs.
export function commit(fn, quiet) {
  const c0 = calc(), lead0 = ranks('teams')[0]?.id, b0 = quiet ? null : c0;
  const out = fn(db); if (out && out.ok === false) return out;
  db.photos.sort((a, b) => b.ts - a.ts); syncTH(); cache = {}; calcNow = null;
  const c1 = calc();
  if (!quiet) {
    const Q = (kind, data, pri) => { const key = kind + JSON.stringify([data.u, data.t, data.n, data.g, data.ids]); if (!db.tv.queue.some(q => q.key === key)) db.tv.queue.push({ id: newId('q'), key, kind, data, pri, ts: now(), st: 'ready', shown: {} }); };
    for (const u in db.users) {
      const a = b0.st[u], b = c1.st[u]; if (!a || !b) continue; const vis = U(u).priv.tv;
      if (b.pbs.length > a.pbs.length) { const g = b.pbs.at(-1).g; notify(u, `New personal best: ${g}!`, 'project', 'achievements'); vis && Q('pb', { u, g, from: U(u).start, first: gi(g) >= 5 && gi(U(u).start) < 5 && !a.pbs.some(p => gi(p.g) >= 5), helpers: helpersOf(u).filter(x => U(x).priv.tv) }, 1); }
      if (b.projects > a.projects) { const p = project(u); if (p) { notify(u, `You sent your project: Route ${db.routes[p.r].no}!`, 'project', 'achievements'); vis && Q('proj', { u, no: db.routes[p.r].no, tries: standing(u, p.r).n, helpers: helpersOf(u).filter(x => U(x).priv.tv) }, 1); } }
      if (vis && b.feet >= 5280 && a.feet < 5280) Q('mile', { u }, 1);
      if (vis && b.hfGot >= 10 && a.hfGot < 10) Q('ten', { u }, 3);
      const was = badgesFor(a), is = badgesFor(b); is.forEach((x, i) => { if (x.got && !was[i].got) notify(u, `Badge unlocked: ${x.name}`, 'badge', 'achievements'); });
    }
    const lead = ranks('teams')[0]; if (lead && lead.id !== lead0) Q('lead', { t: lead.id, n: lead.v }, 1);
    let tq = 0;
    for (const t in db.teams) { if (T(t).yo) continue; const a = b0.team[t]?.rounds[round().n], b = c1.team[t]?.rounds[round().n]; if (a && b) b.bonus.forEach((x, i) => { if (x.done && !a.bonus[i].done) { tq++ < 2 && Q('team', { t, name: x.name, n: x.pts }, 2); T(t).m.forEach(u => notify(u, `${T(t).name} earned ${x.pts} bonus points: ${x.name}`, 'team', 'team')); } }); }
    const step = 100, m = Math.floor(c1.totals.pairs / step) * step; if (m > b0.totals.pairs) Q('milestone', { n: m }, 1);
    const f1 = c1.feed.filter(f => f.k === 'meet' && f.cross).slice(b0.feed.filter(f => f.k === 'meet' && f.cross).length); f1.slice(0, 1).forEach(f => f.ids.every(u => U(u).priv.tv) && Q('meet', { ids: f.ids }, 2));
    if (c1.totals.climbs && !b0.totals.climbs) Q('first', {}, 3);
    db.tv.queue = db.tv.queue.slice(-30);
  }
  save(); chan?.postMessage(db); subs.forEach(f => f('local'));
  return out || { ok: true };
}
export const soft = fn => { fn(db); save(); chan?.postMessage(db); }; // no rescoring (read marks, TV heartbeats)
export const reset = (sess = db.sess) => { db = fresh(sess); save(); chan?.postMessage(db); tell('reset'); };
export const unsaved = () => badSave;
const no = msg => ({ ok: false, msg });
const helpersOf = u => [...new Set(db.acts.filter(a => a.t === 'meet' && a.mentor && a.ids.includes(u) && a.mentor !== u && a.ts > now() - 14 * DAY && a.st === 'ok').map(a => a.mentor))].slice(0, 2);

// ---------- Climbing ----------
// Set where you stand on a route: 'flash', 'clean' (sent) or 'attempt', with total attempts. 'none' clears it.
// Each day's goes are kept, so the app knows what happened in Session 1 and what happened in Session 2.
export function setRoute(u, r, o, n = 1) {
  const R = db.routes[r]; if (!R) return no('That route isn’t up.');
  n = o === 'flash' ? 1 : Math.max(1, Math.min(99, Math.round(+n) || 1)); if (o === 'clean' && n < 2) return no('Sent it first try? That’s a flash!');
  const mine = goes(u, r), day = dayOf(now()), old = mine.filter(a => dayOf(a.ts) !== day), base = old.reduce((s, a) => s + (a.n || 1), 0), res = mine.find(a => a.o !== 'attempt')?.o || (mine.length ? 'attempt' : 'none'), tot = mine.reduce((s, a) => s + (a.n || 1), 0);
  if (o === res && (o === 'none' || n === tot)) return { ok: true, same: true };
  return commit(d => {
    const add = !old.some(a => a.o !== 'attempt') && n > base && o !== 'none' && !(o === 'flash' && base); // new goes today, or a correction?
    d.acts.filter(a => a.t === 'climb' && a.u === u && a.r === r && !a.void && (!add || dayOf(a.ts) === day)).forEach(a => { a.void = true; });
    if (o !== 'none') d.acts.push({ id: newId('c'), t: 'climb', u, r, o, n: add ? n - base : n, ts: add ? now() : mine.at(-1).ts });
  });
}
export const goes = (u, r) => db.acts.filter(a => a.t === 'climb' && a.u === u && a.r === r && !a.void).sort((a, b) => a.ts - b.ts);
export const standing = (u, r) => { const g = goes(u, r); return { o: g.find(a => a.o !== 'attempt')?.o || (g.length ? 'attempt' : 'none'), n: g.reduce((s, a) => s + (a.n || 1), 0) }; };
// Remixes: the ones logged this session, and what each came to once grades are out.
export const lapsOf = (u, n = round().n) => db.acts.filter(a => a.t === 'lap' && a.u === u && !a.void && db.routes[a.r]?.lr === n);
export const myFlash = (u, n = round().n) => flashGrade(db, calc().st, u, n);
export const openOk = u => myFlash(u) <= gi(rulesFor(db, round()).climb.openTo);
export const lapWhy = a => calc().ledger.find(e => e.src === a.id)?.why || '';
export const addLap = (u, r, k, g) => { const R = rulesFor(db, round()).climb, s = standing(u, r), L = lapsOf(u); const open = k === 'open'; if (!R.lap || !LAPS[k] || (!open && gi(g) < 0) || db.routes[r]?.lr !== round().n) return no('Pick what you did and the grade.'); if (open && !openOk(u)) return no(`Open holds is for flash grades up to ${R.openTo}.`); if (!open && gi(g) < myFlash(u) - R.lapWithin) return no(`Pick something within ${R.lapWithin} grades of your flash grade, ${gname(myFlash(u))}, or harder.`); if (s.o !== 'attempt') return no('Remixes are for routes you’ve tried and haven’t sent.'); if (s.n < R.lapAfter) return no(`Give it ${R.lapAfter} good tries first.`); if (L.some(a => a.r === r)) return no('You already remixed that route.'); if (L.length >= R.lapMax) return no(`${R.lapMax} remixes count each session.`); return commit(d => { d.acts.push({ id: newId('l'), t: 'lap', u, r, k, g: open ? '' : g, ts: now() }); }); };
export const dropLap = (u, r) => commit(d => { const a = lapsOf(u).find(a => a.r === r); if (!a) return no('Nothing to undo.'); a.void = true; }, true);
export const voidAct = (id, by, why) => commit(d => { const a = d.acts.find(a => a.id === id); if (!a) return no('Already removed.'); a.void = true; audit(`Reversed a ${a.t === 'climb' ? 'climb' : 'record'} for ${U(a.u || a.by || a.ids?.[0])?.dn}: ${why}`, by); }, true);
export const setProject = (u, r, goal) => { const p = project(u), sent = x => /flash|clean/.test(standing(u, x).o); if (p?.r === r) return no('That’s already your project.'); if (sent(r)) return no('You already sent that one. Star something you’re still working on.'); if (p && sent(p.r)) return no('You sent your project! Star a new one next session.'); return commit(d => { d.projects.filter(p => p.u === u && !p.off && d.routes[p.r].lr === d.routes[r].lr).forEach(p => { p.off = true; }); d.projects.push({ id: newId('p'), u, r, goal: goal || '', ts: now(), help: U(u).avail[0] }); }, true); };
// A suggested project. In week 1 it comes from last session: one step past your hardest send. Once you've climbed into week 2 it follows this set:
// the closest route you've tried and not sent, or the next one up. Works on route numbers only, so it never hints at a grade.
export const suggestProject = (u, loc = U(u).loc) => {
  const L = theEight(round().n, loc).map(r => ({ r, ...standing(u, r.id) })), sent = L.filter(x => /flash|clean/.test(x.o)), top = Math.max(0, ...sent.map(x => x.r.no)), open = L.filter(x => x.o === 'attempt');
  const now2 = isWeek2() && (sent.length || open.length), old = !now2 && theEight(round().n - 1, loc).map(r => ({ r, ...standing(u, r.id) })).filter(x => x.o !== 'none');
  if (old?.length) { const t = Math.max(0, ...old.filter(x => x.o !== 'attempt').map(x => x.r.no)), aim = Math.max(t, top) + 1, x = L.find(x => x.r.no >= aim && !/flash|clean/.test(x.o)); return x ? { r: x.r, n: x.n, last: true, first: !t } : null; }
  if (!now2) return null;
  const x = open.find(x => x.r.no > top) || L.find(x => x.r.no > top && x.o === 'none') || open.at(-1); return x ? { r: x.r, n: x.n } : null;
};
export const project = u => db.projects.find(p => p.u === u && !p.off && db.routes[p.r].lr === round().n);
// Checklist: classes and workouts. One tap checks it off, another tap takes it back.
export const checks = (u, ch) => { const all = db.challenges[ch]?.once, r = round(); return db.acts.filter(a => a.t === 'chal' && a.ch === ch && !a.void && (a.u === u || a.w?.includes(u)) && (all || (a.ts >= r.start && a.ts < r.end))); };
export const check = (u, ch) => { const C = db.challenges[ch]; if (!C?.on) return no('Staff have turned that one off.'); if (checks(u, ch).length >= C.max) return no(C.once ? 'That one counts once for the whole league.' : 'That’s all that counts this session.'); return commit(d => { d.acts.push({ id: newId('x'), t: 'chal', u, ch, ts: now(), st: 'ok' }); }); };
export const uncheck = (u, ch) => { const a = checks(u, ch).filter(a => a.u === u).at(-1); if (!a) return no('A teammate logged this one for the team.'); if (a.ts < round().start) return no('That’s from an earlier round. Ask staff to change it.'); return commit(d => { d.acts.find(x => x.id === a.id).void = true; }, true); };
export const theEight = (n, loc) => Object.values(db.routes).filter(r => r.lr === n && r.loc === loc).sort((a, b) => a.no - b.no);
export const setStats = r => { const P = {}; db.acts.forEach(a => { if (a.t === 'climb' && a.r === r.id && !a.void) P[a.u] = a.o === 'attempt' ? P[a.u] || 'attempt' : a.o; }); const v = Object.values(P); return { tried: v.length, sent: v.filter(x => x !== 'attempt').length, flash: v.filter(x => x === 'flash').length }; };
export const isWeek2 = () => now() >= week2(db, round());
// The two-week session we're in: which week, and days left (today counts).
export const session = () => { const r = round(); return { week: isWeek2() ? 2 : 1, end: r.end, left: Math.max(1, Math.ceil((r.end - now()) / DAY)), days: Math.round((r.end - r.start) / DAY) }; };
// Finished sessions whose grades are out, newest first.
export const revealed = () => db.rounds.filter(r => r.end <= now()).reverse();
export const gradesUp = (r = round()) => revealAt(db, r);
export const nameOf = r => rname(Object.assign(db, { now: now() }), r), secret = r => hiddenGrade(Object.assign(db, { now: now() }), r);

// ---------- Community ----------
export function startMeet(u, { ids, k, mentor, ph }) {
  ids = [...new Set([u, ...ids])]; if (ids.length < 2) return no('Pick at least one other climber.');
  if (ids.some(x => blocked(u, x))) return no('You can’t connect with this member.');
  const same = db.acts.find(a => a.t === 'meet' && !a.void && dayOf(a.ts) === dayOf(now()) && a.k === k && a.ids.length === ids.length && ids.every(x => a.ids.includes(x)));
  if (same) return no(same.st === 'ok' ? 'You already logged this together today.' : 'You already sent this one. It’s waiting for confirmation.');
  return commit(d => { const id = newId('m'); d.acts.push({ id, t: 'meet', ids, by: u, k, mentor, ts: now(), st: 'wait', ok: [u], ph }); ids.filter(x => x !== u).forEach(x => notify(x, `${U(u).dn} says you climbed together. Confirm to share the points.`, 'connect', 'connect')); return { ok: true, id }; }, true);
}
export function confirmMeet(u, id) {
  const a = db.acts.find(a => a.id === id); if (!a || a.st !== 'wait' || a.void) return no('This one is already settled.');
  if (!a.ids.includes(u) || a.by === u) return no('Someone else in the session needs to confirm.');
  const pre = calc().met[pair(a.by, u)]?.length || 0;
  const res = commit(() => { a.ok = [...new Set([...(a.ok || [a.by]), u])]; if (a.ids.every(x => a.ok.includes(x))) { a.st = 'ok'; const p = db.photos.find(p => p.id === a.ph); if (p) p.yes = [...a.ids]; } });
  const mine = calc().ledger.filter(e => e.src === id && e.u === u), theirs = calc().ledger.filter(e => e.src === id && e.u === a.by);
  return { ...res, done: a.st === 'ok', first: !pre, pts: mine.reduce((s, e) => s + e.pts, 0), other: theirs.reduce((s, e) => s + e.pts, 0), a };
}
export const declineMeet = (u, id) => commit(d => { const a = d.acts.find(a => a.id === id); if (a) { a.void = true; } }, true);
export const hfLeft = u => { const wk = Math.floor((now() - db.rounds[0].start) / (7 * DAY)); return Math.max(0, latestRules(db).highFive.perWeek - db.acts.filter(a => a.t === 'hf' && a.u === u && !a.free && !a.void && Math.floor((a.ts - db.rounds[0].start) / (7 * DAY)) === wk).length); };
export const highFive = (u, to, k, msg) => (u === to ? no('High Fives are for other people.') : isY(u) !== isY(to) ? no('You can’t send that one.') : commit(d => { d.acts.push({ id: newId('h'), t: 'hf', u, to, k, msg: isY(u) ? '' : String(msg || '').slice(0, 200), free: hfLeft(u) < 1 || undefined, ts: now(), tv: false, pend: true }); notify(to, `${U(u).dn} gave you a High Five!`, 'hf', 'community'); }));
export const blocked = (a, b) => isY(a) !== isY(b) || (db.blocks[a] || []).includes(b) || (db.blocks[b] || []).includes(a);
export const block = (u, x) => commit(d => { (d.blocks[u] ??= []).push(x); d.reports.unshift({ u, x, ts: now() }); audit(`${U(u).dn} blocked and reported a member`, U(u).dn); }, true);

// ---------- Best Photo: everyone gets a few votes each week. Votes never touch league points. ----------
export const week = (ts = now()) => weekOf(db, ts);
export const votesFor = (u, w = week()) => (db.votes[w]?.[u] || []);
export const contest = (w = week(), yo = false) => db.photos.filter(p => p.st === 'ok' && isY(p.ids[0]) === yo && p.scene !== 'none' && weekOf(db, p.ts) === w);
export const winners = (w, yo = false) => photoWinners(db, w).filter(x => isY(x.p.ids[0]) === yo);
export const vote = (u, id) => {
  const p = db.photos.find(p => p.id === id), w = week(); if (!p || p.st !== 'ok' || weekOf(db, p.ts) !== w || blocked(u, p.ids[0])) return no('Voting for that week is closed.');
  if (p.ids.includes(u) || p.by === u) return no('That’s you! Vote for someone else’s photo.');
  const v = votesFor(u, w), has = v.includes(id); if (!has && v.length >= db.season.photoVotes) return no(`You’ve used your ${db.season.photoVotes} votes. Tap one of your picks to take it back.`);
  return commit(d => { (d.votes[w] ??= {})[u] = has ? v.filter(x => x !== id) : [...v, id]; }, true);
};

// ---------- Teams and marketplace. Each check and write happens together, so a team can't overfill. ----------
function place(d, u, t) {
  const size = latestRules(d).team.size, team = d.teams[t]; if (!team) return no('That team no longer exists.'); if (!!team.yo !== isY(u)) return no('Youth and adult teams are separate.'); if (isY(u) && !d.users[u].guard?.ok) return no('A parent or guardian needs to say yes first.');
  if (d.users[u].team) return no(`${d.users[u].dn} is already on a team.`); if (team.m.length >= size) return no(`${team.name} is full.`);
  team.m.push(u); d.users[u].team = t; d.invites.forEach(i => { if (i.st === 'open' && (i.u === u || (i.t === t && team.m.length >= size))) i.st = i.u === u && i.t === t ? 'yes' : 'closed'; });
  team.m.filter(x => x !== u).forEach(x => notify(x, `${d.users[u].dn} joined ${team.name}!`, 'team', 'team')); notify(u, `Welcome to ${team.name}!`, 'team', 'team');
  if (team.m.length === size && !d.firstTeam) { d.firstTeam = t; d.tv.queue.push({ id: newId('q'), key: 'formed' + t, kind: 'formed', data: { t }, pri: 1, ts: now(), st: 'ready', shown: {} }); }
  return { ok: true };
}
export const ask = (k, u, t) => { if (db.invites.some(i => i.st === 'open' && i.k === k && i.u === u && i.t === t)) return no('Already sent.'); if (!!T(t).yo !== isY(u)) return no('Youth and adult teams are separate.'); if (U(u).team) return no(`${U(u).dn} is already on a team.`); if (T(t).m.length >= latestRules(db).team.size) return no('That team is full.'); return commit(d => { d.invites.push({ id: newId('i'), k, u, t, st: 'open', ts: now() }); if (k === 'req') notify(T(t).cap, `${U(u).dn} asked to join ${T(t).name}`, 'team', 'market'); else notify(u, `${T(t).name} invited you to join`, 'team', 'market'); }, true); };
export const answer = (id, yes) => { const i = db.invites.find(i => i.id === id); if (!i || i.st !== 'open') return no('That one is closed.'); return commit(d => { if (!yes) { i.st = 'no'; return; } return place(d, i.u, i.t); }); };
export const staffPlace = (u, t) => commit(d => { const r = place(d, u, t); if (r.ok) audit(`Placed ${U(u).dn} on ${T(t).name}`); return r; });
export const makeTeam = (u, name, color, emblem, want) => { name = name.trim().slice(0, 28); if (!name) return no('Give your team a name.'); if (U(u).team) return no('You’re already on a team.'); if (Object.values(db.teams).some(t => t.name.toLowerCase() === name.toLowerCase())) return no('That name is taken.'); return commit(d => { const id = newId('t'); d.teams[id] = { id, name, yo: isY(u) || undefined, loc: U(u).loc, color, emblem, m: [u], cap: u, pref: 'Recreational', want: want || 'Looking for teammates of any level.', created: now() }; d.users[u].team = id; d.invites.forEach(i => { if (i.u === u && i.st === 'open') i.st = 'closed'; }); }, true); };
export const leaveTeam = u => commit(d => { const t = teamOf(u); if (!t) return no('You’re not on a team.'); t.m = t.m.filter(x => x !== u); d.users[u].team = null; if (!t.m.length) delete d.teams[t.id]; else if (t.cap === u) t.cap = t.m[0]; }, true);

// ---------- Demo simulator: writes real records, so scores and TVs react on their own ----------
export const SIM = {
  jess: ['Jessica stars Route 3 and sends it', () => { if (/flash|clean/.test(standing('u1', `L3${HOME}3`).o)) return no('Jessica already sent it. Reset the demo to see it again.'); if (!project('u1')) setProject('u1', `L3${HOME}3`); return setRoute('u1', `L3${HOME}3`, 'clean', standing('u1', `L3${HOME}3`).n + 1); }],
  meet: ['Two members make a new connection', () => { const c = calc(), us = Object.values(db.users).filter(u => u.priv.tv && u.team); for (let i = 0; i < 300; i++) { const a = us[Math.floor(Math.random() * us.length)], b = us[Math.floor(Math.random() * us.length)]; if (a.team === b.team || a.loc !== b.loc || c.met[pair(a.id, b.id)]) continue; return commit(d => { const ph = { id: newId('f'), scene: 'crag', ids: [a.id, b.id], ts: now(), cap: 'Met tonight!', st: 'ok', by: a.id, yes: [a.id, b.id], tv: true, mkt: false, v: i * 7 }; d.photos.unshift(ph); d.acts.push({ id: newId('m'), t: 'meet', ids: [a.id, b.id], by: a.id, k: 'Trade belays with someone new', ts: now(), st: 'ok', ph: ph.id }); return { ok: true, msg: `${a.dn} and ${b.dn} just met` }; }); } return no('Everyone has met!'); }],
  lead: ['A new team takes first place', () => {
    const [a, b] = ranks('teams'), t = T(b.id), rn = round().n, us = Object.values(db.users);
    return commit(d => {
      const push = x => d.acts.push({ id: newId('s'), ts: now() - 6e4, st: 'ok', ...x }), over = () => { const c = compute(d); return c.team[t.id].total > c.team[a.id].total; };
      const steps = [() => push({ t: 'meet', ids: [...t.m], by: t.m[0], k: 'Team climb' }), () => push({ t: 'chal', u: t.m[0], w: t.m.slice(1), ch: 'yoga' }), ...t.m.map(u => () => { const mine = calc().met; us.filter(o => !o.yo && o.team && o.team !== t.id && o.team !== a.id && o.loc === U(u).loc && !mine[pair(u, o.id)]).slice(0, 3).forEach(o => push({ t: 'meet', ids: [u, o.id], by: u, k: 'Climb with another team' })); }), ...t.m.map(u => () => theEight(rn, t.loc).slice(0, 5).filter(r => !goes(u, r.id).some(a => a.o !== 'attempt')).forEach(r => push({ t: 'climb', u, r: r.id, o: 'clean', n: 2 }))), ...t.m.map(u => () => ['yoga', 'strength'].forEach(ch => push({ t: 'chal', u, ch })))];
      for (const s of steps) { if (over()) break; s(); }
      return over() ? { ok: true, msg: `${t.name} takes the lead` } : { ok: true, msg: `${t.name} closed the gap. Try again once more teams have climbed.` };
    });
  }],
  yoga: ['A team takes a class together', () => { const c = calc(), n = round().n, t = Object.values(db.teams).find(t => t.m.length === 4 && !c.team[t.id].rounds[n]?.bonus.find(b => b.id === 'fitness').done && t.m.every(u => U(u).priv.tv)); if (!t) return no('Every team has done this one this session!'); return commit(d => { d.acts.push({ id: newId('x'), t: 'chal', u: t.m[0], w: t.m.slice(1), ch: 'yoga', ts: now(), st: 'ok' }); return { ok: true, msg: `${t.name} took a class together` }; }); }],
  mile: ['The league reaches the next 100 connections', () => commit(d => { let c = calc().totals.pairs, goal = Math.max(500, (Math.floor(c / 100) + 1) * 100), met = { ...calc().met }, us = Object.values(d.users).filter(u => u.team && !u.yo); outer: for (const a of us) for (const b of us) { if (c >= goal) break outer; const k = pair(a.id, b.id); if (a.team === b.team || a.loc !== b.loc || met[k] || (us.indexOf(a) + us.indexOf(b)) % 5) continue; met[k] = [1]; d.acts.push({ id: newId('m'), t: 'meet', ids: [a.id, b.id], by: a.id, k: 'Climb with another team', ts: now(), st: 'ok' }); c++; } return { ok: true, msg: `${num(c)} connections!` }; })],
  hf: ['A High Five message is approved for TV', () => commit(d => { d.acts.push({ id: newId('h'), t: 'hf', u: 'u4', to: 'u2', k: 'beyond', msg: 'Marcus drove across town on his night off to belay my project. That’s a captain.', ts: now(), tv: true }); d.tv.queue.push({ id: newId('q'), key: newId('k'), kind: 'hf', data: { a: d.acts.at(-1).id }, pri: 2, ts: now(), st: 'ready', shown: {} }); })],
};
export { matchTeam, diversity, board, BOARDS, list };
