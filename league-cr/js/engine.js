// Stronger Together scoring engine. Pure functions: records in, points out.
// The ledger explains every point, including why something earned nothing.
import { DAY, CATS, SET } from './rules.js';

// The crag's grade scale: 5.7, 5.8, 5.9, 5.10-, 5.10, 5.10+, 5.11- and so on. One "grade" is one step on it.
export const GRADES = ['5.7', '5.8', '5.9', ...[10, 11, 12, 13, 14, 15].flatMap(n => [`5.${n}-`, `5.${n}`, `5.${n}+`])];

// Position on that scale. Letter grades from other apps still read: a is minus, b and c are plain, d is plus.
export function gi(g) {
  const m = /^5\.(\d+)([a-d]|[-+])?$/.exec(String(g || '').trim());
  if (!m) return -1;
  const n = +m[1]; if (n < 10) return Math.max(0, n - 7);
  return 3 + (n - 10) * 3 + ({ '-': 0, a: 0, '+': 2, d: 2 }[m[2]] ?? 1);
}
// The flash grade a climber knows: the hardest they've flashed in finished sessions, or what they told us at sign-up. It never uses
// this session's routes, whose grades are secret, so it can be shown anytime.
export function flashGrade(db, st, u, n) {
  const U = db.users[u], own = gi(U.flash), start = own >= 0 ? own : Math.max(0, gi(U.start) - 1);
  return st[u].sends.reduce((m, s) => (s.o === 'flash' && !s.hid && s.n < n ? Math.max(m, s.i) : m), start);
}
export const gname = i => GRADES[Math.max(0, Math.min(GRADES.length - 1, Math.floor(i)))];
export function division(grade, rules) {
  const i = gi(grade), k = rules.divisions.findIndex(d => i <= gi(d.to));
  return k < 0 ? rules.divisions.length - 1 : k;
}
export const roundAt = (db, ts) => db.rounds.find(r => ts >= r.start && ts < r.end) || null;
export const rulesFor = (db, r) => (db.rules.find(x => x.v === r.rv) || db.rules[db.rules.length - 1]).data;
export const latestRules = db => db.rules[db.rules.length - 1].data;
export const dayOf = ts => Math.floor(ts / DAY);
// Week 2 starts partway through a session. That's when week 1 flash grades kick in.
export const week2 = (db, R) => R.start + (db.season?.revealDay ?? SET.revealDay) * DAY;
// Grades stay secret until the whole two-week session is over (staff can choose the end of week 1 instead). In code, a league session is a "round".
export const revealAt = (db, R) => (R.reveal === false || db.season?.revealAfter !== 'week1' ? R.end : week2(db, R));
export const hiddenGrade = (db, r, t = db.now ?? Infinity) => { const R = r && db.rounds.find(x => x.n === r.lr); return !(!R || R.reveal === true || db.season?.hide === false) && t < revealAt(db, R); };
export const rname = (db, r) => (r ? `Route ${r.no}` : 'Another route');
export const pair = (a, b) => (a < b ? a + '|' + b : b + '|' + a);

export function diversity(db, team, rules) {
  const n = new Set(team.m.map(u => division(db.users[u].start, rules))).size;
  return { n, pct: rules.diversity[Math.min(n, rules.diversity.length - 1)] || 0 };
}

const blankStats = () => ({ climbs: 0, feet: 0, partners: new Set(), cross: new Set(), repeat: new Set(), yoga: 0, fit: 0, mentor: 0, helped: new Set(), hfGot: 0, hfFrom: new Set(), hfGave: 0, days: new Set(), pbs: [], best: -1, projects: 0, wins: 0, tried: {}, triedMax: 0, tries: {}, att: 0, flashes: 0, laps: 0, sends: [], last: 0, photos: 0, sessions: 0 });

// Best Photo weeks run Tuesday to Monday, like the sessions. Ties share the win. Only finished weeks have winners.
export const weekOf = (db, ts) => Math.floor((ts - db.rounds[0].start) / (7 * DAY)) + 1;
export function photoWinners(db, w) {
  if (w < 1 || w >= weekOf(db, db.now ?? Infinity)) return [];
  const n = {}; for (const v of Object.values(db.votes?.[w] || {})) for (const id of v) n[id] = (n[id] || 0) + 1;
  const youth = p => !!db.users[p.ids[0]]?.yo; // adults and youth each have their own winner
  return [false, true].flatMap(y => { const ok = db.photos.filter(p => p.st === 'ok' && n[p.id] && youth(p) === y), top = Math.max(0, ...ok.map(p => n[p.id])); return ok.filter(p => n[p.id] === top).map(p => ({ p, n: top })); });
}

// One route's points. goes = every logged go on it, oldest first. F = flash grade. w2 = when week 2 starts.
export function routeScore(R, g, F, w2, goes) {
  const n = goes.reduce((s, a) => s + (a.n || 1), 0), s = goes.find(a => a.o !== 'attempt'), sent = s?.o; let v = R[sent || 'attempt'], note = '';
  if (F >= 0) {
    if (g > F && s && s.ts >= w2) { v += R.harder; note = `+${R.harder} for sending above your week 1 flash`; }
    else if (g <= F && goes.some(a => a.ts >= w2 && (a.o === 'attempt' || (a.o === 'clean' && ((a.n || 1) > 1))))) { v -= R.fall; note = `−${R.fall} for a fall at or below your week 1 flash`; }
  }
  return { v: Math.max(0, Math.min(R.perRoute, v)), note, n, sent };
}

// opts.asOf: score as things stood at that time. Used for ranking movement.
export function compute(db, opts = {}) {
  const asOf = opts.asOf ?? Infinity, T = Math.min(asOf, db.now ?? Infinity);
  const L = [], cat = {}, st = {}, seenId = new Set();
  const per = (u, n) => ((cat[u] ??= {})[n] ??= { climb: 0, improve: 0, connect: 0, tech: 0, fit: 0, adj: 0, total: 0 });
  for (const u in db.users) st[u] = blankStats();
  const add = (u, r, c, pts, src, ts, label, zero) => {
    const p = per(u, r.n), cap = rulesFor(db, r).caps[c];
    const got = zero ? 0 : Math.max(0, Math.min(pts, cap - p[c]));
    p[c] += got;
    L.push({ u, n: r.n, cat: c, pts: got, max: zero ? 0 : pts, src, ts, label, why: zero || (got < pts ? `${CATS.find(x => x.id === c).name} is capped at ${cap} points this session` : '') });
  };
  // One record can only ever count once, whatever is submitted again.
  const acts = db.acts.filter(a => a.ts <= asOf && !a.void && !seenId.has(a.id) && seenId.add(a.id)).sort((a, b) => a.ts - b.ts || (a.id < b.id ? -1 : 1));
  const met = {}, best = {}, wk1 = {}, chal = {}, hfWeek = {}, hfPair = {}, proj = {}, sessions = [], teamFit = [], adj = [];
  const crossRound = {}, projDone = {}, unique = { pairs: 0, cross: 0, repeat: 0 }, feed = [];
  const teamOf = u => db.users[u]?.team;
  const doneChal = (u, r, ch, ts, src) => {
    const C = db.challenges[ch]; if (!C) return;
    const k = `${u}|${C.once ? 'all' : r.n}|${ch}`, count = (chal[k] = (chal[k] || 0) + 1);
    const c = C.cat === 'fit' ? 'fit' : C.cat === 'tech' ? 'tech' : 'connect';
    const pts = C.steps ? C.steps[Math.min(count, C.steps.length) - 1] : C.pts;
    add(u, r, c, pts, src, ts, C.name, !C.on ? 'This challenge isn’t active yet' : count > C.max ? C.once ? 'Counts once for the whole league' : `Counts ${C.max === 1 ? 'once' : C.max + ' times'} per session` : '');
  };

  const lap = {};
  for (const a of acts) {
    const r = roundAt(db, a.ts);
    if (a.t === 'lap') { const s = st[a.u]; if (s && r && db.routes[a.r]?.lr === r.n) { s.days.add(dayOf(a.ts)); s.last = a.ts; ((lap[a.u] ??= {})[r.n] ??= []).push(a); } continue; }
    if (a.t === 'climb') {
      const s = st[a.u], rt = db.routes[a.r]; if (!s || !rt) continue;
      const sent = a.o === 'clean' || a.o === 'flash', b = r && ((best[a.u] ??= {})[r.n] ??= {});
      s.days.add(dayOf(a.ts)); s.last = a.ts; if (sent) { s.climbs++; s.feet += rt.ft; }
      const n = a.n || 1; s.att += n; s.tries[a.r] = (s.tries[a.r] || 0) + n; if (a.o === 'flash') s.flashes++;
      if (sent) {
        const g = gi(rt.g), hid = hiddenGrade(db, rt, T);
        s.sends.push(hid ? { r: a.r, hid, i: 1 + (rt.no - 1) * 8 / 7, o: a.o, ts: a.ts, n: r?.n } : { r: a.r, g: rt.g, i: g, o: a.o, ts: a.ts, n: r?.n });
        if (!hid) { if (g > Math.max(s.best, gi(db.users[a.u].start))) { s.pbs.push({ g: rt.g, ts: a.ts, src: a.id }); feed.push({ k: 'pb', u: a.u, g: rt.g, ts: a.ts, src: a.id }); } s.best = Math.max(s.best, g); }
        if (a.o === 'flash' && r && rt.lr === r.n && a.ts < week2(db, r)) { const w = (wk1[a.u] ??= {}); w[r.n] = Math.max(w[r.n] ?? -1, g); }
      }
      if (!r) continue;
      if (rt.lr !== r.n) { add(a.u, r, 'climb', 0, a.id, a.ts, rname(db, rt), `That route belongs to Session ${rt.lr}`); continue; }
      (b[a.r] ??= []).push(a); const k = (s.tried[r.n] ??= new Set()); k.add(rt.no); s.triedMax = Math.max(s.triedMax, k.size);
      const p = db.projects.find(p => p.u === a.u && p.r === a.r && !p.off && a.ts >= p.ts); // bonus points start when you star it
      if (p) {
        const q = ((proj[a.u] ??= {})[r.n] ??= { day0: 0, got: {} }), I = rulesFor(db, r).improve, d = dayOf(a.ts);
        const once = (k, label) => { if (!q.got[k]) { q.got[k] = 1; add(a.u, r, 'improve', I[k], a.id, a.ts, label); } };
        if (!q.day0) { q.day0 = d; once('progress', 'Worked your project'); } else if (d !== q.day0) once('return', 'Came back to your project');
        if (sent) { once('achieve', 'Sent your project'); (projDone[r.n] ??= new Set()).add(a.u); }
      }
    } else if (a.t === 'meet') {
      const ids = [...new Set(a.ids)].filter(u => st[u]);
      if (a.st !== 'ok') { if (r) ids.forEach(u => add(u, r, 'connect', 0, a.id, a.ts, 'Climbed together', 'Waiting for everyone to confirm')); continue; }
      const d = dayOf(a.ts);
      sessions.push({ ids, n: r?.n, a });
      ids.forEach(u => { const s = st[u]; s.days.add(d); s.last = a.ts; s.sessions++; if (a.ph) s.photos++; });
      for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
        const [x, y] = [ids[i], ids[j]], k = pair(x, y), days = (met[k] ??= []), other = teamOf(x) !== teamOf(y) || !teamOf(x);
        let kind = days.includes(d) ? 'same' : ['first', 'second'][days.length] || 'more';
        if (kind !== 'same') days.push(d);
        if (kind === 'first') {
          unique.pairs++; st[x].partners.add(y); st[y].partners.add(x);
          if (other) { unique.cross++; st[x].cross.add(y); st[y].cross.add(x); }
          feed.push({ k: 'meet', ids: [x, y], ts: a.ts, src: a.id, cross: other });
        } else if (kind === 'second') { unique.repeat++; st[x].repeat.add(y); st[y].repeat.add(x); }
        if (r && other) { (crossRound[r.n] ??= new Set()).add(x).add(y); }
        if (r) for (const [me, you] of [[x, y], [y, x]]) {
          const nm = db.users[you].dn, C = rulesFor(db, r).connect;
          if (kind === 'first') add(me, r, 'connect', C.first, a.id, a.ts, `First climb with ${nm}`);
          else if (kind === 'second') add(me, r, 'connect', C.second, a.id, a.ts, `Second climb with ${nm}`);
          else add(me, r, 'connect', 0, a.id, a.ts, `Climbed with ${nm}`, kind === 'same' ? 'Already counted today' : 'Two climbs together score. More build your friendship badges');
        }
      }
      if (a.mentor && st[a.mentor]) {
        const s = st[a.mentor]; s.mentor++; ids.filter(u => u !== a.mentor).forEach(u => s.helped.add(u));
        if (r) add(a.mentor, r, 'tech', rulesFor(db, r).tech.mentor, a.id, a.ts, 'Helped another climber');
      }
    } else if (a.t === 'chal') {
      const C = db.challenges[a.ch], s = st[a.u]; if (!C || !s) continue;
      if (a.st !== 'ok') { if (r) add(a.u, r, C.cat === 'fit' ? 'fit' : C.cat === 'tech' ? 'tech' : 'connect', 0, a.id, a.ts, C.name, 'Waiting for confirmation'); continue; }
      const who = [a.u, ...(a.w || [])];
      for (const u of who) {
        if (!st[u]) continue;
        st[u].days.add(dayOf(a.ts)); st[u].last = a.ts;
        if (a.ch === 'yoga') st[u].yoga++; else if (C.cat === 'fit') st[u].fit++;
        if (r) doneChal(u, r, a.ch, a.ts, a.id);
      }
      if (C.cat === 'fit' && r) teamFit.push({ n: r.n, who });
    } else if (a.t === 'hf') {
      const s = st[a.to], f = st[a.u]; if (!s || !f || a.to === a.u) continue;
      s.hfGot++; s.hfFrom.add(a.u); f.hfGave++;
      feed.push({ k: 'hf', u: a.u, to: a.to, ts: a.ts, src: a.id });
      if (!r) continue;
      const R = rulesFor(db, r), wk = `${a.u}|${Math.floor((a.ts - db.rounds[0].start) / (7 * DAY))}`, pk = `${a.u}|${a.to}|${r.n}`;
      const why = a.free ? 'Appreciation without points' : (hfWeek[wk] || 0) >= R.highFive.perWeek ? 'The sender had used their scoring High Fives this week' : (hfPair[pk] || 0) >= R.highFive.samePairPerRound ? 'One scoring High Five per pair each session' : '';
      if (!why) { hfWeek[wk] = (hfWeek[wk] || 0) + 1; hfPair[pk] = (hfPair[pk] || 0) + 1; }
      add(a.to, r, 'tech', R.tech.highFive, a.id, a.ts, `High Five from ${db.users[a.u].dn}`, why);
    } else if (a.t === 'adj' && r) adj.push({ a, r });
  }

  // Flash grade: your hardest flash in week 1 sets the bar for week 2 of the same session. Older ones are kept for reference only,
  // because comparing them with a secret grade would give it away.
  const level = {};
  for (const u in db.users) { let g = gi(db.users[u].flash), from = 'signup'; for (const r of db.rounds) { if (r.start > T) break; const w = wk1[u]?.[r.n]; if (w != null) { g = w; from = 'week1'; } else if (from === 'week1') from = 'before'; (level[u] ??= {})[r.n] = { g, from }; } }
  // Best climbs per session
  for (const u in best) for (const n in best[u]) {
    const r = db.rounds.find(x => x.n === +n), R = rulesFor(db, r).climb, F = level[u][n]?.from === 'week1' ? level[u][n].g : -1, w2 = week2(db, r);
    const top = Object.entries(best[u][n]).map(([k, v]) => {
      const x = routeScore(R, gi(db.routes[k].g), F, w2, v), a = v.find(a => a.o !== 'attempt') || v.at(-1);
      return { v: x.v, a, sent: x.sent, tries: x.n, label: `${rname(db, db.routes[k])}: ${x.sent ? (x.sent === 'flash' ? 'flash' : `sent in ${x.n} attempts`) : `${x.n} attempt${x.n > 1 ? 's' : ''}`}`, note: x.note };
    }).sort((a, b) => b.v - a.v || a.a.ts - b.a.ts);
    // Remixes, judged against your own flash grade, which you know. A send always beats a lap.
    const taken = new Set(), mine = lap[u]?.[n] ? flashGrade(db, st, u, +n) : 0;
    for (const p of lap[u]?.[n] || []) {
      const x = top.find(x => x.a.r === p.r), rt = db.routes[p.r], why = !x || taken.has(p.r) ? 'One remix per route you’ve tried' : x.sent ? 'You sent it, which is worth more' : x.tries < (R.lapAfter || 0) ? `Opens after ${R.lapAfter} attempts` : taken.size >= (R.lapMax || 0) ? `${R.lapMax} remixes count each session` : p.k === 'open' ? (mine <= gi(R.openTo) ? '' : `Open holds is for flash grades up to ${R.openTo}`) : gi(p.g) < mine - R.lapWithin ? `${p.g} is more than ${R.lapWithin} grades below your flash grade, ${gname(mine)}` : '';
      if (!why) taken.add(p.r);
      if (why) add(u, r, 'climb', 0, p.id, p.ts, `Remix for ${rname(db, rt)}`, why);
      else { x.v = Math.min(R.clean - 1, x.v + R.lap); x.label += ', plus a remix'; st[u].laps++; }
    }
    top.sort((a, b) => b.v - a.v || a.a.ts - b.a.ts);
    let used = 0;
    top.forEach(x => { const ok = used < R.bestOf; if (ok) used++; add(u, r, 'climb', x.v, x.a.id, x.a.ts, x.label, ok ? '' : `Only your best ${R.bestOf} climbs count`); L.at(-1).note = x.note; });
    if (R.tryAll && (st[u].tried[n]?.size || 0) >= SET.count) add(u, r, 'climb', R.tryAll, 'all8', Math.max(...top.map(x => x.a.ts)), 'Tried all eight');
  }
  const chose = new Set();
  for (const p of db.projects) if (st[p.u] && !p.off) for (const r of db.rounds) if (db.routes[p.r]?.lr === r.n && p.ts <= asOf && r.start <= T)
    if (!chose.has(p.u + r.n) && chose.add(p.u + r.n)) add(p.u, r, 'improve', rulesFor(db, r).improve.choose, 'choose', Math.max(p.ts, r.start), 'Starred a project');
  for (const p of db.projects) if (p.done && p.done <= asOf) { // staff-approved goals that aren't a send
    const r = roundAt(db, p.done); if (!r || projDone[r.n]?.has(p.u)) continue;
    (projDone[r.n] ??= new Set()).add(p.u); add(p.u, r, 'improve', rulesFor(db, r).improve.achieve, p.id, p.done, 'Reached your project goal');
  }
  for (const n in projDone) for (const u of projDone[n]) st[u].projects++;
  for (const { a, r } of adj) if (a.u) { const p = per(a.u, r.n); const pts = Math.max(a.pts, -CATS.reduce((s, c) => s + p[c.id], p.adj)); p.adj += pts; L.push({ u: a.u, n: r.n, cat: 'adj', pts, max: pts, src: a.id, ts: a.ts, label: `Staff adjustment: ${a.why}`, why: '' }); }
  if (asOf === Infinity && db.photos) for (let w = 1; w < weekOf(db, db.now); w++) for (const { p } of photoWinners(db, w)) for (const u of new Set([p.by, ...p.ids])) if (st[u]) st[u].wins++;
  const mem = {};
  for (const u in db.users) { const m = (mem[u] = { rounds: cat[u] || {}, total: 0 }); for (const n in m.rounds) { const p = m.rounds[n]; p.total = CATS.reduce((s, c) => s + p[c.id], p.adj); m.total += p.total; } }

  // Teams
  const team = {};
  for (const id in db.teams) {
    const t = db.teams[id], out = (team[id] = { rounds: {}, total: 0 });
    for (const r of db.rounds) {
      if (r.start > Math.min(asOf, db.now ?? Infinity)) continue;
      const R = rulesFor(db, r), T = R.team, full = t.m.length === T.size, has = s => ids => ids.filter(u => s.includes(u)).length;
      const inTeam = has(t.m), S = sessions.filter(s => s.n === r.n);
      const bonus = [
        { id: 'allTogether', name: 'All four climb together', pts: T.allTogether, n: Math.max(0, ...S.map(s => inTeam(s.ids))), of: T.size },
        { id: 'allProjects', name: 'Everyone reaches a project goal', pts: T.allProjects, n: t.m.filter(u => projDone[r.n]?.has(u)).length, of: T.size },
        { id: 'allCross', name: 'Everyone connects with another team', pts: T.allCross, n: t.m.filter(u => crossRound[r.n]?.has(u)).length, of: T.size },
        { id: 'fitness', name: 'Team class or workout', pts: T.fitness, n: Math.min(T.fitnessMin, Math.max(0, ...teamFit.filter(f => f.n === r.n).map(f => inTeam(f.who)))), of: T.fitnessMin },
        { id: 'joint', name: 'Joint climb with another team', pts: T.joint, n: S.some(s => inTeam(s.ids) >= T.jointMin && Object.values(s.ids.reduce((m, u) => { const k = teamOf(u); if (k && k !== id) m[k] = (m[k] || 0) + 1; return m; }, {})).some(x => x >= T.jointMin)) ? 1 : 0, of: 1 },
      ].map(b => ({ ...b, done: full && b.n >= b.of }));
      const ind = t.m.reduce((s, u) => s + (cat[u]?.[r.n]?.total || 0), 0);
      const bp = Math.min(T.cap, bonus.reduce((s, b) => s + (b.done ? b.pts : 0), 0)), dv = diversity(db, t, R);
      const ad = adj.filter(x => x.a.team === id && x.r.n === r.n).reduce((s, x) => s + x.a.pts, 0);
      const total = Math.max(0, Math.round((ind + bp) * (1 + dv.pct / 100)) + ad);
      out.rounds[r.n] = { ind, bonus, bp, div: dv, adj: ad, total }; out.total += total;
    }
  }
  const tot = Object.values(st), sum = f => tot.reduce((s, x) => s + f(x), 0);
  const totals = { climbs: sum(s => s.climbs), feet: sum(s => s.feet), pairs: unique.pairs, cross: unique.cross, repeat: unique.repeat, pbs: sum(s => s.pbs.length), hf: sum(s => s.hfGot), yoga: sum(s => s.yoga), fit: sum(s => s.fit), mentor: sum(s => s.mentor), visits: sum(s => s.days.size), active: tot.filter(s => s.days.size).length };
  return { ledger: L, mem, team, st, met, totals, feed, sessions, projDone, level };
}

// ---------- Leaderboards ----------
export const BOARDS = {
  teams: { name: 'Team Champions', of: 'team', unit: 'pts', about: 'Combined team score, with bonuses and the diversity multiplier.' },
  power: { name: 'Power Rankings', of: 'user', unit: 'power', about: 'Your ten hardest sends. Flashes count 20% more. No handicap.' },
  improved: { name: 'Most Improved', of: 'user', unit: 'pts', about: 'Grade steps above your starting level, plus project goals reached.' },
  rising: { name: 'Rising Together', of: 'team', unit: 'pts', about: 'The improvement of all four teammates added up.' },
  community: { name: 'Community Champions', of: 'user', unit: 'pts', about: 'Different partners, people from other teams, and climbing together again.' },
  mentor: { name: 'The Mentor', of: 'user', unit: 'helps', about: 'Confirmed sessions helping other climbers.' },
  heart: { name: 'Heart of ÜG', of: 'user', unit: 'people', about: 'How many different people sent you a High Five.' },
  rookie: { name: 'Rookie of the Year', of: 'user', unit: 'pts', about: 'Individual points for climbers who started at 5.8 or below.' },
};

export function board(db, calc, id, f = {}) {
  const R = latestRules(db), n = f.round || null;
  const inR = ts => !n || roundAt(db, ts)?.n === n;
  const user = {
    power: u => { const by = {}; for (const s of calc.st[u].sends) if (inR(s.ts)) { const v = R.power.base * R.power.growth ** s.i * (s.o === 'flash' ? R.power.flash : 1); by[s.r] = Math.max(by[s.r] || 0, v); } return Math.round(Object.values(by).sort((a, b) => b - a).slice(0, R.power.top).reduce((a, b) => a + b, 0)); },
    improved: u => { const s0 = gi(db.users[u].start), b = Math.max(s0, ...calc.st[u].sends.filter(s => inR(s.ts) && !s.hid).map(s => s.i)); const pr = Object.entries(calc.projDone).filter(([k, v]) => (!n || +k === n) && v.has(u)).length; return Math.round((b - s0) * R.improved.step + pr * R.improved.project); },
    community: u => { const s = calc.st[u]; if (!n) return s.partners.size * R.community.unique + s.cross.size * R.community.cross + s.repeat.size * R.community.repeat; return calc.ledger.filter(e => e.u === u && e.n === n && e.cat === 'connect').reduce((a, e) => a + (/^First|^Second/.test(e.label) ? 10 : 0), 0); },
    mentor: u => calc.sessions.filter(s => s.a.mentor === u && (!n || s.n === n)).length,
    heart: u => (n ? new Set(db.acts.filter(a => a.t === 'hf' && a.to === u && !a.void && inR(a.ts)).map(a => a.u)).size : calc.st[u].hfFrom.size),
    rookie: u => (n ? calc.mem[u].rounds[n]?.total || 0 : calc.mem[u].total),
  };
  let rows;
  if (BOARDS[id].of === 'team') {
    rows = Object.values(db.teams).filter(t => t.m.length && (f.yo == null || !!t.yo === f.yo) && (!f.loc || t.loc === f.loc)).map(t => ({
      id: t.id, name: t.name,
      v: id === 'teams' ? (n ? calc.team[t.id].rounds[n]?.total || 0 : calc.team[t.id].total) : t.m.reduce((s, u) => s + user.improved(u), 0),
      tie: t.m.reduce((s, u) => s + calc.st[u].partners.size, 0), days: t.m.reduce((s, u) => s + calc.st[u].days.size, 0),
    }));
  } else {
    rows = Object.values(db.users).filter(u => !u.staff && (f.yo == null || !!u.yo === f.yo) && (!f.loc || u.loc === f.loc) && (f.div == null || division(u.start, R) === f.div) && (id !== 'rookie' || division(u.start, R) === 0))
      .map(u => ({ id: u.id, name: u.dn, v: user[id](u.id), tie: calc.st[u.id].partners.size, days: calc.st[u.id].days.size })).filter(r => r.v > 0);
  }
  // Ties: more different climbing partners, then more climbing days, then alphabetical.
  rows.sort((a, b) => b.v - a.v || b.tie - a.tie || b.days - a.days || a.name.localeCompare(b.name));
  rows.forEach((r, i) => { r.rank = i + 1; });
  return rows;
}

// ---------- Marketplace matching ----------
const share = (a, b) => (a.length && b.length ? a.filter(x => b.includes(x)).length / Math.min(a.length, b.length) : 0);
export const MATCH = { schedule: 50, ability: 25, interests: 15, style: 10 };
export function matchTeam(db, u, team) {
  const R = latestRules(db), M = db.match || MATCH, mates = team.m.filter(x => x !== u.id).map(x => db.users[x]);
  const sch = mates.length ? mates.reduce((s, m) => s + share(u.avail, m.avail), 0) / mates.length : 0;
  const before = diversity(db, { m: mates.map(m => m.id) }, R), after = diversity(db, { m: [...mates.map(m => m.id), u.id] }, R);
  const abl = after.n > before.n ? 1 : 0.35, int = mates.length ? mates.reduce((s, m) => s + share(u.int, m.int), 0) / mates.length : 0;
  const sty = 1 - Math.abs(u.comp - mates.reduce((s, m) => s + m.comp, 0) / (mates.length || 1)) / 2;
  return { pct: Math.round(sch * M.schedule + abl * M.ability + int * M.interests + sty * M.style), before, after, common: u.avail.filter(a => mates.every(m => m.avail.includes(a))), some: u.avail.filter(a => mates.some(m => m.avail.includes(a))) };
}
export function matchUser(db, a, b) {
  const R = latestRules(db), M = db.match || MATCH, gap = Math.abs(division(a.start, R) - division(b.start, R));
  return { pct: Math.round(share(a.avail, b.avail) * M.schedule + (gap ? 0.6 + gap * 0.13 : 0.4) * M.ability + share(a.int, b.int) * M.interests + (1 - Math.abs(a.comp - b.comp) / 2) * M.style), common: a.avail.filter(x => b.avail.includes(x)), gap };
}

// ---------- Badges ----------
export const BADGES = [
  ['first-connection', 'First Connection', 'Climb with someone new', s => [s.partners.size, 1], 'link'],
  ['first-pb', 'First Personal Best', 'Send above your starting grade', s => [s.pbs.length, 1], 'peak'],
  ['five-friends', 'Five New Friends', 'Meet 5 climbing partners', s => [s.partners.size, 5], 'five'],
  ['ten-friends', 'Ten New Friends', 'Meet 10 climbing partners', s => [s.partners.size, 10], 'ten'],
  ['butterfly', 'Social Butterfly', 'Climb with 8 people from other teams', s => [s.cross.size, 8], 'butterfly'],
  ['connector', 'The Connector', 'Climb with 3 friends a second time', s => [s.repeat.size, 3], 'rope'],
  ['mentor', 'The Mentor', 'Help 3 different climbers', s => [s.helped.size, 3], 'hand'],
  ['zen', 'Finding Zen', 'Take 3 yoga or fitness classes', s => [s.yoga, 3], 'lotus'],
  ['iron', 'Iron Grip', 'Complete 4 workouts', s => [s.fit, 4], 'bell'],
  ['triple', 'Triple Threat', 'Climb, take a class and work out', s => [+(s.climbs > 0) + +(s.yoga > 0) + +(s.fit > 0), 3], 'three'],
  ['heart', 'Heart of ÜG', 'High Fives from 5 different people', s => [s.hfFrom.size, 5], 'heart'],
  ['project', 'Redemption', 'Send 2 projects', s => [s.projects, 2], 'flag'],
  ['mile', 'Mile High Finisher', 'Climb 5,280 vertical feet', s => [s.feet, 5280], 'mountain'],
  ['eight', 'All Eight', 'Try all 8 routes in one session', s => [s.triedMax, 8], 'eight'],
  ['grit', 'Never Quit', 'Complete 3 remixes', s => [s.laps || 0, 3], 'rope'],
  ['photo', 'Best Photo', 'Win a week of photo voting', s => [s.wins, 1], 'cam'],
  ['generous', 'Community Builder', 'Give 8 High Fives', s => [s.hfGave, 8], 'five5', true],
  ['regular', 'Part of the Rock', 'Climb on 12 different days', s => [s.days.size, 12], 'sun', true],
].map(([id, name, how, f, art, hidden]) => ({ id, name, how, f, art, hidden: !!hidden }));
export const TH = {}; // thresholds changed by admins
export const badgesFor = s => BADGES.map(b => { let [n, of] = b.f(s); of = TH[b.id] || of; return { ...b, n: Math.min(n, of), of, got: n >= of }; });
