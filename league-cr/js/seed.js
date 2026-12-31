// The demo community. Every person, team, message and score in here is fictional.
// Same seed, same league: "Reset demo" always brings back exactly this.
import { DAY, at, DEFAULT_RULES, ROUNDS, CHALLENGES, SET } from './rules.js';
import { gi, gname } from './engine.js';
import { ROPES } from './map.js';

export const SESSION1 = at(2027, 3, 4, 18, 15); // Session 3, week 1 (a Thursday)
export const DEMO_NOW = at(2027, 3, 9, 18, 15); // Session 3, week 2 (a Tuesday)
export const DB_VERSION = 28;

const FIRST = 'Jessica Marcus Ryan Sarah Theo Priya Elena Dan Maya Chris Nadia Owen Tessa Luis Hannah Kofi Bree Jonah Mei Andre Lena Sam Imani Cole Rosa Finn Aisha Grant Zoe Mateo Kira Ben Talia Hugo Noor Eli Paige Ravi June Drew Sofia Kai Megan Omar Ivy Trent Leila Nick Dana Pavel Quinn Rosie Amir Holly Jude Carmen Wes Yuki Bella Ike Farah Gabe Nina Rhys Olive Tomas Cleo Dev Marta Shane Vera Abel Joy Curtis Anya Reid Lola Miles Greta Niko Tara Boone Selma Ellis Wren Hector Dahlia Seth Mina Knox Fern Rafael Ada Colin Bianca Otis Leigh Emil Skye Tyrell Hope Ansel Rhea Dustin Lark Silas Petra Dominic Opal Vance Celia Arlo Suki Brock Thea Jamal Edie Lars Pilar Gus Maren Tobias Odessa Flynn Inez Rory Calla Stefan Birdie Lionel Esme Quincy Marisol Hollis Juno Bram Saffron Teddy Viola Percy'.split(' ');
const TEAMS = ['Dyno Might', 'Slab Happy', 'Beta Late Than Never', 'The Send Off', 'Chalk Talk', 'Crux Control', 'Belay It On Me', 'Jug Life', 'Crimp Daddies', 'Off Belay Cafe', 'Smear Campaign', 'High Gravity Day', 'Flash Mob', 'Rope Dopes', 'Edge Case', 'Knot Today', 'Pinch Hitters', 'Sloper Squad', 'Gaston Station', 'Heel Yeah', 'Peak Performance', 'Rock Bottom', 'Hang Time', 'Mantle Pieces', 'The Undercling Crew', 'Arete Franklin', 'Whip It Good', 'Quickdraw Quartet', 'Take! Take! Take!', 'Mostly Harmless'];
const TCOL = ['#DB6F1F', '#ECAA20', '#3FA7B8', '#E4572E', '#7FB069', '#B388EB', '#F28482', '#4EA8DE', '#F6BD60', '#80CED7', '#E07A5F', '#A3B18A', '#F4A261', '#9D8DF1', '#56CFE1'];
export const SLOTS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].flatMap(d => [`${d}-day`, `${d}-eve`]);
const GOALS = ['Send my first {g}', 'Trust my feet on slab', 'Stop over-gripping', 'Climb three days a week', 'Feel calm at the top of the wall', 'Learn to rest on route', 'Flash a {g}', 'Climb with more people'];
const BIOS = ['Usually found on the North Wall with too much chalk.', 'New to town and looking for people to climb with.', 'Happy to belay all night.', 'Back on the wall after a long break.', 'Here for the laughs and the forearm pump.', 'I like slab. Yes, really.', 'Climbing twice a week and loving it.', 'Yoga first, then ropes.', 'Always up for one more lap.', 'Quiet at first, loud when you send.'];
const MSG = {
  welcome: ['My first night here and {to} came right over to say hi. Made my week!', 'I didn’t know anyone tonight. {to} fixed that in about two minutes.'],
  improve: ['I was struggling on my first 5.10 and {to} helped me figure out my footwork. I finally got it!', '{to} told me to look at my feet, and the whole route changed.', 'That hip turn you showed me works on everything.'],
  encourage: ['I wanted to come down at the roof. {to} talked me through one more move, then another.', 'Best belay cheering section at the crag.', 'Thanks for staying late while I tried it one more time.'],
  introduce: ['{to} introduced me to half of my new climbing friends.', 'Because of {to}, I have a Thursday climbing crew.'],
  celebrate: ['{to} was more excited about my send than I was!', 'Thanks for the loudest cheer on the East Wall.'],
  beyond: ['{to} gave up a whole session to help me on my project.', 'Lent me a harness, a belay and a pep talk. Legend.'],
};

// Demo ability numbers are finer than the grade scale: this squeezes them onto it.
const sc = i => (i < 3 ? 0 : i < 5 ? i - 2 : 3 + Math.floor((i - 5) / 4) * 3 + [0, 1, 1, 2][(i - 5) % 4]);

export function seed(n = 59, sess = 2) {
  let s = n; // mulberry32
  const rnd = () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const pick = a => a[Math.floor(rnd() * a.length)], int = (a, b) => a + Math.floor(rnd() * (b - a + 1)), chance = p => rnd() < p;
  const some = (a, k) => { const c = [...a], o = []; while (o.length < k && c.length) o.push(c.splice(Math.floor(rnd() * c.length), 1)[0]); return o; };
  let nid = 0; const id = p => p + (++nid).toString(36);

  // ---- Routes: the league's eight, at each crag, for the rounds that have started. Map spots are made up. ----
  const routes = {}, L = {};
  for (const loc of ['C', 'D']) for (const r of ROUNDS.filter(r => r.start <= DEMO_NOW)) { const got = [], all = Object.entries(ROPES[loc]); while (got.length < 8) { const [k, p] = pick(all); if (got.every(q => Math.hypot(q[1][0] - p[0], q[1][1] - p[1]) > 215)) got.push([+k, p]); } got.forEach(([sta], i) => { const k = `L${r.n}${loc}${i + 1}`; (L[r.n + loc] ??= []).push(routes[k] = { id: k, lr: r.n, no: i + 1, loc, sta, g: SET.grades[i], ft: 40 }); }); }

  // ---- People ----
  const users = {}, dist = [3, 3, 3, 2, 1, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 10, 10, 11, 12, 13];
  const person = (i, o = {}) => {
    const u = 'u' + (i + 1), dn = FIRST[i % FIRST.length], idx = o.idx ?? pick(dist), loc = o.loc || 'C', start = gname(sc(idx));
    const base = some(SLOTS.filter(x => x.endsWith('eve') || /Sat|Sun/.test(x)), int(2, 5));
    return (users[u] = {
      id: u, first: dn, last: 'ABCDEFGHJKLMNPRSTVW'[int(0, 18)], dn, loc, exp: idx < 4 ? 'New to climbing' : idx < 7 ? '1–2 years' : idx < 10 ? '3–5 years' : 'More than 5 years', start, typ: start, flash: gname(sc(idx - 2)),
      rope: idx < 8 ? 'Top rope' : 'Top rope and lead', avail: base, comp: int(0, 2), int: some(['yoga', 'strength', 'technique', 'projects', 'social'], int(1, 3)), mentor: idx > 7 && chance(0.6), learn: idx < 7,
      goal: pick(GOALS).replace('{g}', gname(sc(idx + 1))), bio: pick(BIOS), shirt: pick(['S', 'M', 'L', 'XL']), team: null, look: Array.from({ length: 6 }, () => int(0, 999)), joined: at(2027, 1, 10 + int(0, 18)),
      priv: { market: true, profile: true, connect: true, tv: chance(0.86), photo: chance(0.84), mkt: chance(0.35) }, ...o.x,
    });
  };
  const teams = {}; const slotsOf = [];
  TEAMS.forEach((name, t) => {
    const loc = t % 10 < 7 ? 'C' : 'D', slot = some(SLOTS.filter(x => x.endsWith('eve') || /Sat|Sun/.test(x)), 2), m = []; slotsOf.push(slot);
    for (let k = 0; k < 4; k++) {
      const i = t * 4 + k, fix = t === 0 ? [{ idx: 3 }, { idx: 5 }, { idx: 11 }, { idx: 7 }][k] : t === 1 && !k ? { idx: 13 } : k === 0 && t % 3 ? { idx: int(2, 4) } : {};
      const u = person(i, { loc, ...fix }); u.avail = [...new Set([...slot, ...u.avail])].slice(0, 5); u.team = 't' + (t + 1); m.push(u.id);
    }
    teams['t' + (t + 1)] = { id: 't' + (t + 1), name, loc, color: TCOL[t % TCOL.length], emblem: t % 8, m, cap: m[t === 0 ? 1 : int(0, 3)], pref: pick(['Recreational', 'Recreational', 'Competitive']), want: '', created: at(2027, 1, 20 + (t % 10)) };
  });
  const fix = (u, o) => Object.assign(users[u], o);
  fix('u1', { flash: '5.8', last: 'M', bio: 'Started climbing in January. Slowly learning to trust my feet!', goal: 'Send my first 5.10-', avail: ['Tue-eve', 'Thu-eve', 'Sat-day'], comp: 0, learn: true, int: ['yoga', 'social'], priv: { market: true, profile: true, connect: true, tv: true, photo: true, mkt: true } });
  fix('u2', { last: 'H', bio: 'Captain of Dyno Might. I bring the snacks.', avail: ['Tue-eve', 'Thu-eve'], comp: 1, int: ['strength', 'social'] });
  fix('u3', { last: 'C', bio: 'Climbing since college. Ask me about footwork.', avail: ['Tue-eve', 'Thu-eve', 'Sun-day'], mentor: true, comp: 2, int: ['technique', 'projects'] });
  fix('u4', { last: 'L', bio: 'Yoga first, then ropes.', avail: ['Tue-eve', 'Thu-eve', 'Wed-eve'], int: ['yoga', 'projects'] });
  fix('u5', { bio: 'Loves long, steep routes and helping people read them.', mentor: true, comp: 2, goal: 'Send 5.12' });
  const LOOK = { u1: [3, 0, 2, 1, 0, 0], u2: [4, 6, 0, 3, 2, 1], u3: [1, 5, 1, 0, 0, 3], u4: [0, 1, 6, 8, 1, 4], u5: [5, 0, 3, 7, 0, 2] };
  const BEARD = 'Marcus Dan Chris Owen Luis Jonah Cole Finn Grant Mateo Hugo Ravi Drew Omar Trent Nick Pavel Amir Wes Ike Gabe Rhys Tomas Dev Shane Abel Curtis Reid Miles Niko Boone Ellis Hector Seth Knox Rafael Colin Otis Emil Tyrell Ansel Dustin Silas Dominic Vance Brock Lars Gus Tobias Flynn Stefan Lionel Bram Teddy'.split(' ');
  for (const u of Object.values(users)) { if (LOOK[u.id]) u.look = LOOK[u.id]; else if (u.look[4] % 7 === 2 && !BEARD.includes(u.dn)) u.look[4]++; if (u.look[3] % 9 === 6 && !BEARD.includes(u.dn)) u.look[3]++; }
  ['u1', 'u2', 'u3', 'u4', 'u5'].forEach(u => { users[u].priv.tv = users[u].priv.photo = true; });
  // Teams still forming, and free agents
  [['Second Wind', ['Tue-eve', 'Thu-eve'], 3, 'One more climber for Tuesday nights. All levels, really.'], ['Chalk Is Cheap', ['Mon-eve', 'Wed-eve'], 2, 'Two spots open. We’d love a newer climber or two.'], ['Weekend Worriers', ['Sat-day', 'Sun-day'], 3, 'Saturday mornings, then breakfast.']].forEach(([name, slot, n, want], t) => {
    const tid = 't' + (31 + t), m = [];
    for (let k = 0; k < n; k++) { const u = person(120 + t * 3 + k, { loc: 'C', idx: [6, 8, 12][k] ?? 6 }); u.avail = [...slot]; u.team = tid; m.push(u.id); }
    teams[tid] = { id: tid, name, loc: 'C', color: TCOL[(t * 4 + 2) % TCOL.length], emblem: (t + 3) % 8, m, cap: m[0], pref: 'Recreational', want, created: at(2027, 3, 2 + t) };
  });
  for (let i = 0; i < 11; i++) person(129 + i, { loc: i % 4 === 3 ? 'D' : 'C', idx: [3, 5, 9, 4, 7, 2, 10, 6, 3, 8, 12][i] });
  fix('u130', { bio: 'Just moved here and don’t know anyone yet. Hoping to find a team!', avail: ['Tue-eve', 'Thu-eve', 'Sat-day'], int: ['yoga', 'social'], comp: 0, goal: 'Find my climbing people' });
  const free = Object.values(users).filter(u => !u.team);

  // ---- Projects: one of the eight, a little above your level ----
  const projects = [];
  for (const u of Object.values(users)) for (const r of ROUNDS.filter(r => r.start <= DEMO_NOW)) {
    const op = L[r.n + u.loc].filter(x => gi(x.g) > gi(u.start)).slice(0, 2); if (u.id === 'u1' ? r.n === 3 : (chance(0.72) || u.id <= 'u5') && op.length) projects.push({ id: id('p'), u: u.id, r: u.id === 'u1' ? 'L3C3' : pick(op).id, goal: '', ts: r.start + int(0, 3) * DAY + 12 * 36e5, help: u.avail[0] });
  }

  projects.splice(0, projects.length, ...projects.filter(p => p.u !== 'u1')); // Jessica hasn't starred one yet, so the demo can suggest it

  // ---- Activity ----
  const acts = [], photos = [], hour = () => int(17, 20) * 36e5 + int(0, 59) * 6e4;
  const capt = { meet: ['Met tonight. Already planning Thursday.', 'Traded belays and beta.', 'New climbing friends!', 'First climb together.', 'Two teams, one rope.'], team: ['All four of us, finally on the same night!', 'Team night.', 'We came for the points and stayed for the laughs.'], yoga: ['Yoga before ropes.', 'Finding our balance.'] };
  const photo = (ids, ts, scene, cap, st = 'ok') => { const ok = ids.every(u => users[u].priv.photo); if (!ok && ts < at(2027, 3, 6)) return undefined; const p = { id: id('f'), scene, ids, ts, cap, st: st === 'ok' && !ok ? 'pending' : st, by: ids[0], ask: 'tv', yes: ids.filter(u => users[u].priv.photo), v: int(0, 99) }; p.tv = p.st === 'ok' && ids.every(u => users[u].priv.tv); p.mkt = p.st === 'ok' && ids.every(u => users[u].priv.mkt); photos.push(p); return p.id; };
  // How a go turns out: d = how many grade steps above your level
  const outcome = (d, fresh) => { const x = rnd(), F = d <= -2 ? 0.85 : d <= -1 ? 0.62 : d <= 0 ? 0.34 : d <= 1 ? 0.1 : 0.01, S = d <= -1 ? 0.97 : d <= 0 ? 0.72 : d <= 1 ? 0.42 : d <= 2 ? 0.16 : 0.03; return fresh && x < F ? ['flash', 1] : x < S ? ['clean', fresh ? int(2, 4) : int(1, 3)] : ['attempt', int(1, 3)]; };
  const prog = {}; // who has sent what
  const skill = Object.fromEntries(Object.values(users).map(u => [u.id, 0]));
  const T = Object.values(teams), last = Math.floor((DEMO_NOW - ROUNDS[0].start) / DAY);
  for (let d = 0; d <= last; d++) {
    const day = ROUNDS[0].start + d * DAY, wd = d % 7; // 0 = Tuesday
    for (const t of T) {
      if (t.created > day) continue;
      const k = +t.id.slice(1), keen = 0.62 + ((k * 37) % 40) / 100, slot = slotsOf[k - 1] || users[t.m[0]].avail, on = slot.some(x => x.startsWith(['Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun', 'Mon'][wd]));
      if (d === last && k > 6) continue;
      const here = t.m.filter(() => chance(on ? keen : 0.09)); if (!here.length) continue;
      const t0 = day + (d === last ? 16.6 * 36e5 + int(0, 50) * 6e4 : hour());
      if (here.length > 1 && chance(0.5)) { const ph = here.length > 2 && chance(0.3) ? photo(here, t0, 'crag', pick(capt.team)) : undefined; acts.push({ id: id('m'), t: 'meet', ids: here, by: here[0], k: 'Team climb', ts: t0, st: 'ok', ph }); }
      for (const u of here) {
        const U = users[u], i = gi(U.start) + skill[u]; if (chance(0.045) && u !== 'u1') skill[u]++;
        const nR = Math.floor(d / 14) + 1, set = L[nR + U.loc], mineP = projects.find(p => p.u === u && routes[p.r].lr === nR && p.ts < t0);
        const go = r => { const k = u + r.id; if (prog[k] === 'sent' || (u === 'u1' && (nR === 3 || r.no > 2))) return; let [o, n] = outcome(gi(r.g) - i, !prog[k]); if (r.id === 'L3C8' && o !== 'attempt') [o, n] = ['attempt', int(1, 3)]; prog[k] = o === 'attempt' ? 'try' : 'sent'; acts.push({ id: id('c'), t: 'climb', u, r: r.id, o, n, ts: t0 + int(5, 100) * 6e4 }); };
        some(set.filter(r => gi(r.g) <= i + (chance(0.35) ? 6 : 2) && prog[u + r.id] !== 'sent'), int(1, 3)).forEach(go); if (mineP && chance(0.6)) go(routes[mineP.r]);
        if (chance(0.15)) { // meet someone from outside the team
          const o = pick(Object.values(users).filter(x => x.loc === U.loc && x.team !== U.team && !(x.team && teams[x.team].created > day))), ids = [u, o.id], m = chance(0.35) ? ids.reduce((a, b) => (gi(users[a].start) > gi(users[b].start) ? a : b)) : undefined;
          acts.push({ id: id('m'), t: 'meet', ids, by: u, k: m ? pick(['Help solve a tricky sequence', 'Teach a movement technique']) : 'Trade belays with someone new', mentor: m, ts: t0 + int(10, 90) * 6e4, st: 'ok', ph: chance(0.42) ? photo(ids, t0 + 36e5, pick(['crag', 'crag', 'top']), pick(capt.meet)) : undefined });
          if (chance(0.55)) { const k2 = pick(Object.keys(MSG)); acts.push({ id: id('h'), t: 'hf', u, to: o.id, k: k2, msg: pick(MSG[k2]).replaceAll('{to}', o.dn), ts: t0 + 2.2 * 36e5, tv: chance(0.7) && U.priv.tv && o.priv.tv }); }
        }
        if (chance(0.05)) { const mate = pick(t.m.filter(x => x !== u)); if (mate) acts.push({ id: id('h'), t: 'hf', u, to: mate, k: 'encourage', msg: pick(MSG.encourage).replaceAll('{to}', users[mate].dn), ts: t0 + 2.4 * 36e5, tv: chance(0.5) && U.priv.tv && users[mate].priv.tv }); }
        if (chance(0.02) && !acts.some(a => a.ch === 'technique-class' && a.u === u)) acts.push({ id: id('x'), t: 'chal', u, ch: 'technique-class', ts: t0 - 2 * 36e5, st: 'ok' });
        if (chance(0.2)) acts.push({ id: id('x'), t: 'chal', u, ch: U.int.includes('yoga') || chance(0.4) ? 'yoga' : 'strength', ts: t0 - 36e5, st: 'ok' });
      }
      if (chance(0.045)) { const w = t.m.slice(1); acts.push({ id: id('x'), t: 'chal', u: t.m[0], w, ch: 'yoga', ts: t0 - 2 * 36e5, st: 'ok' }); photo(t.m, t0, 'yoga', pick(capt.yoga)); }
      if (chance(0.035)) { const o = pick(T.filter(x => x !== t && x.loc === t.loc && x.created < day)); acts.push({ id: id('m'), t: 'meet', ids: [...some(t.m, 2), ...some(o.m, 2)], by: t.m[0], k: 'Organize a joint team climb', ts: t0 + 5 * 6e4, st: 'ok' }); }
    }
  }
  // Jessica's story: flashed 1, sent 2, and seven goes at Route 3, her first 5.10-
  [['L3C1', 'flash', 1, 2, 18], ['L3C2', 'clean', 3, 2, 19], ['L3C3', 'attempt', 2, 4, 17], ['L3C3', 'attempt', 2, 6, 15], ['L3C3', 'attempt', 3, 7, 14]].forEach(([r, o, n, d, h]) => acts.push({ id: id('c'), t: 'climb', u: 'u1', r, o, n, ts: at(2027, 3, d, h, 20) }));
  acts.push({ id: id('h'), t: 'hf', u: 'u1', to: 'u3', k: 'improve', msg: 'I was stuck on Route 3 and Ryan helped me figure out my footwork. So close now!', ts: at(2027, 3, 7, 15), tv: true });
  acts.push({ id: id('h'), t: 'hf', u: 'u3', to: 'u1', k: 'beyond', msg: 'Seven tries and you smile every time. That send is coming.', ts: at(2027, 3, 8, 9, 5), tv: true });
  acts.push({ id: id('m'), t: 'meet', ids: ['u1', 'u3'], by: 'u3', mentor: 'u3', k: 'Help on a teammate’s project', ts: at(2027, 3, 7, 14), st: 'ok' });
  // Waiting for a confirmation right now
  const ready = { u1: 'u9', u2: 'u13', u3: 'u17', u5: 'u21', u130: 'u122' };
  for (const [a, b] of Object.entries(ready)) acts.push({ id: id('m'), t: 'meet', ids: [b, a], by: b, k: 'Trade belays with someone new', ts: at(2027, 3, 9, 17, 40), st: 'wait', ok: [b] });
  for (const u of free) { if (!chance(0.7) && u.id !== 'u130') continue; const i = gi(u.start), f = L['3' + u.loc].filter(r => r.no < 8 && gi(r.g) <= i + 1).slice(-3); f.forEach((r, k) => { const [o, n] = outcome(gi(r.g) - i, true); acts.push({ id: id('c'), t: 'climb', u: u.id, r: r.id, o, n, ts: at(2027, 3, int(2, 8), 18, k * 12) }); }); }
  photo(['u1', 'u3'], at(2027, 3, 7, 15, 10), 'crag', 'So close to sending Route 3!');
  photo(['u1', 'u2', 'u3', 'u4'], at(2027, 3, 3, 20), 'crag', 'Dyno Might, full strength.');
  const pend = photos.filter(p => p.ts > at(2027, 3, 5)).slice(0, 5); pend.forEach(p => { p.st = 'pending'; p.tv = p.mkt = false; }); if (pend[1]) pend[1].yes = pend[1].ids.slice(0, 1);

  // Tonight's photos, and votes for the weeks that are done
  [['u2', 'u3', 'belay', 'Belayers of the year.'], ['u10', 'u22', 'crag', 'Best forearm pump face wins.'], ['u7', 'u11', 'top', 'We made it to the top!'], ['u14', 'u18', 'crag', 'Chalk everywhere. Worth it.'], ['u26', 'u30', 'yoga', 'Tree pose, sort of.']].forEach(([a, b, sc, cap], i) => { [a, b].forEach(u => { users[u].priv.photo = users[u].priv.tv = true; if (i < 3) users[u].priv.mkt = true; }); photos.push({ id: 'pv' + i, scene: sc, ids: [a, b], ts: DEMO_NOW - (10 + i * 9) * 6e4, cap, st: 'ok', by: a, ask: 'tv', yes: [a, b], v: i * 13 + 2, tv: true, mkt: i < 3, star: i === 0 || i === 2 }); });
  const votes = {};
  Object.values(teams).forEach(t => { const p = photos.filter(p => p.st === 'ok' && p.ids.length > 1 && p.ids.every(u => t.m.includes(u))).sort((a, b) => b.ids.length - a.ids.length || b.ts - a.ts)[0]; if (p) t.photo = p.id; });
  for (let w = 1; w <= Math.floor(last / 7); w++) { const c = photos.filter(p => p.tv && Math.floor((p.ts - ROUNDS[0].start) / DAY / 7) + 1 === w); if (!c.length) continue; const fav = pick(c); votes[w] = {}; for (const u of Object.keys(users)) if (chance(0.4)) votes[w][u] = [...new Set([chance(0.4) ? fav.id : pick(c).id, pick(c).id])].filter(id => !c.find(p => p.id === id).ids.includes(u)); }

  const scenes = [['teams', 15], ['eight', 14], ['connection', 10], ['pb', 10], ['power', 15], ['community', 15], ['wall', 20], ['best', 12], ['spotlight', 15], ['agent', 10], ['impact', 12], ['challenge', 10], ['highfive', 12], ['events', 12], ['map', 20], ['youth', 12]];
  const playlist = () => scenes.map(([sc, dur]) => ({ sc, dur, on: true, every: 1 }));
  // ---- Youth league (18 and under): kept separate from adults, never named or pictured on a TV ----
  const YN = 'Nia Otto Pippa Arjun Tilly Caden Luz Emmett Hazel Idris Poppy Soren Winnie Malik Freya Beck Daisy Kenji Mabel Ruben Ivory Oskar Penny Rashad Clover Enzo'.split(' '), YT = ['Gecko Gang', 'Tiny Crimpers', 'Chalk Ness Monsters', 'Send It Squad', 'Sticky Fingers', 'Up and Up'], BAND = ['12 and under', '13 to 15', '16 to 18'];
  YN.forEach((dn, i) => {
    const idx = i ? int(1, 8) : 2, u = 'y' + (i + 1), t = i < 23 ? Math.floor(i / 4) : -1, look = Array.from({ length: 6 }, () => int(0, 999)); if (look[4] % 7 === 2) look[4]++; if (look[3] % 9 === 6) look[3]++;
    users[u] = { id: u, yo: true, band: t < 0 ? pick(BAND) : BAND[t % 3], guard: { name: 'Demo parent', ok: true }, first: dn, last: 'ABCDEFGHJKLMNPRSTVW'[int(0, 18)], dn, loc: 'C', exp: 'New to climbing', start: gname(sc(idx)), typ: gname(sc(idx)), flash: gname(sc(idx - 2)), rope: 'Top rope', avail: some(SLOTS.filter(x => /eve|Sat|Sun/.test(x)), 3), comp: int(0, 1), int: some(['strength', 'technique', 'projects', 'social'], 2), mentor: false, learn: true, goal: '', bio: '', shirt: pick(['S', 'M', 'L']), team: t < 0 ? null : 'yt' + (t + 1), look, joined: at(2027, 1, 20), priv: { market: true, profile: true, connect: true, tv: false, photo: chance(0.7), mkt: chance(0.3) } };
    if (t >= 0) (teams['yt' + (t + 1)] ??= { id: 'yt' + (t + 1), yo: true, name: YT[t], loc: 'C', color: TCOL[(t * 3 + 1) % TCOL.length], emblem: (t * 3 + 1) % 8, m: [], cap: u, pref: 'Recreational', want: t === 5 ? 'One more climber, any level.' : '', created: at(2027, 1, 25) }).m.push(u);
  });
  ['y1', 'y2', 'y3', 'y4'].forEach(u => { users[u].priv.photo = true; }); ['y1', 'y2'].forEach(u => { users[u].priv.mkt = true; });
  const YTM = Object.values(teams).filter(t => t.yo);
  for (let d = 0; d <= last; d++) for (const t of YTM) {
    if (!chance(0.36)) continue; const here = t.m.filter(() => chance(0.75)), t0 = ROUNDS[0].start + d * DAY + 15.5 * 36e5 + int(0, 60) * 6e4, nR = Math.floor(d / 14) + 1; if (!here.length) continue;
    if (here.length > 1) acts.push({ id: id('m'), t: 'meet', ids: here, by: here[0], k: 'Team climb', ts: t0, st: 'ok' });
    for (const u of here) {
      const i = gi(users[u].start); some(L[nR + 'C'].filter(r => gi(r.g) <= i + 3 && prog[u + r.id] !== 'sent' && !(u === 'y1' && nR === 3 && r.no > 2)), int(1, 2)).forEach(r => { const [o, n] = outcome(gi(r.g) - i, !prog[u + r.id]); prog[u + r.id] = o === 'attempt' ? 'try' : 'sent'; acts.push({ id: id('c'), t: 'climb', u, r: r.id, o, n, ts: t0 + int(5, 80) * 6e4 }); });
      if (chance(0.16)) { const o = pick(pick(YTM.filter(x => x !== t)).m); acts.push({ id: id('m'), t: 'meet', ids: [u, o], by: u, k: 'Climb with another team', ts: t0 + int(10, 80) * 6e4, st: 'ok' }); if (chance(0.6)) acts.push({ id: id('h'), t: 'hf', u, to: o, k: pick(['welcome', 'encourage', 'improve']), msg: '', ts: t0 + 2 * 36e5 }); }
      if (chance(0.08)) acts.push({ id: id('x'), t: 'chal', u, ch: 'strength', ts: t0, st: 'ok' });
    }
  }
  acts.push({ id: id('m'), t: 'meet', ids: ['y5', 'y1'], by: 'y5', k: 'Trade belays with someone new', ts: at(2027, 3, 9, 17, 10), st: 'wait', ok: ['y5'] });
  [[['y1', 'y2'], 3, 'crag', 'We stuck to the wall like geckos.'], [['y1', 'y2', 'y3', 'y4'], 2, 'crag', 'Gecko Gang, assembled.']].forEach(([ids, d, sc, cap]) => { const p = photo(ids, at(2027, 3, d, 17), sc, cap); if (p && ids.length === 4) teams.yt1.photo = p; });

  acts.push({ id: id('c'), t: 'climb', u: 'u1', r: 'L2C3', o: 'attempt', n: 4, ts: at(2027, 2, 25, 18, 30) });
  // Challenge laps, for some of the routes people tried hard and couldn't send
  const hard = {}; for (const a of acts) if (a.t === 'climb') { const h = (hard[a.u + a.r] ??= { u: a.u, r: a.r, n: 0 }); h.n += a.n || 1; h.ts = Math.max(h.ts || 0, a.ts); if (a.o !== 'attempt') h.sent = 1; }
  const lapN = {}; Object.values(hard).filter(h => h.n > 2 && !h.sent && !(h.u === 'u1' && routes[h.r].lr === 3)).forEach((h, i) => { const k = h.u + routes[h.r].lr; if ((i % 2 && h.u !== 'u1') || lapN[k] > 1) return; lapN[k] = (lapN[k] || 0) + 1; acts.push({ id: id('l'), t: 'lap', u: h.u, r: h.r, k: i % 4 ? 'short' : 'hover', g: h.u === 'u1' ? '5.9' : gname(Math.max(0, gi(users[h.u].flash) + 1 + (i % 2))), ts: h.ts + 20 * 6e4 }); });

  // Who may use the league app. Sales happen in Redpoint; staff add the paid email here. One row = one paid spot.
  const mail = u => (u.yo ? `parent.of.${u.dn}` : `${u.dn}.${u.last}${u.id.slice(1)}`).toLowerCase() + '@example.com';
  const access = [...Object.values(users).map(u => ({ id: 'a' + u.id, email: mail(u), yo: !!u.yo, loc: u.loc, st: 'in', u: u.id, ts: u.joined })), ...[['newclimber@example.com', false, 'C'], ['parent@example.com', true, 'C'], ['parent@example.com', true, 'C'], ['denver@example.com', false, 'D']].map(([email, yo, loc], i) => ({ id: 'aw' + i, email, yo, loc, st: 'open', u: null, ts: at(2027, 3, 3, 12 + i) }))];

  const db = {
    access,
    v: DB_VERSION, demo: true, sess, now: DEMO_NOW, base: DEMO_NOW, madeReal: null, season: { id: 's27', name: 'Winter Climbing League 2027', goal: 1000, photoVotes: 3, hide: true, revealDay: 7, revealAfter: 'session', fee: null, teamsOpen: true },
    rounds: ROUNDS.map(r => ({ ...r })), rules: [{ v: 1, ts: at(2027, 1, 15), by: 'Demo admin', note: 'Season rules', data: JSON.parse(JSON.stringify(DEFAULT_RULES)) }],
    challenges: Object.fromEntries(CHALLENGES.map(c => [c.id, { ...c }])), routes, users, teams, projects, acts: acts.filter(a => a.ts <= DEMO_NOW), photos: photos.filter(p => p.ts <= DEMO_NOW),
    invites: [{ id: 'i1', k: 'req', u: 'u133', t: 't31', st: 'open', ts: at(2027, 3, 9, 12) }, { id: 'i2', k: 'inv', u: 'u130', t: 't32', st: 'open', ts: at(2027, 3, 9, 13) }],
    posts: [
      { id: 'b1', u: 'u10', text: 'Looking for a partner tonight! Happy to climb with beginners.', when: at(2027, 3, 9, 19), len: 2, loc: 'C', type: 'Top rope', lo: '5.8', hi: '5.11-', cap: 2, in: [] },
      { id: 'b2', u: 'u18', text: 'Easy laps and good company. New climbers welcome.', when: at(2027, 3, 16, 18), len: 2, loc: 'C', type: 'Top rope', lo: '5.7', hi: '5.9', cap: 3, in: ['u22'], rep: 'Every Tuesday' },
      { id: 'b3', u: 'u7', text: 'Working the hard end of the eight. Could use a patient belayer.', when: at(2027, 3, 11, 18, 30), len: 2, loc: 'C', type: 'Top rope or lead', lo: '5.10', hi: '5.12-', cap: 1, in: [] },
      { id: 'b4', u: 'u31', text: 'Sunday afternoon climbing in Denver.', when: at(2027, 3, 14, 14), len: 3, loc: 'D', type: 'Top rope', lo: '5.8', hi: '5.10+', cap: 4, in: ['u30'] },
    ],
    sessions: [{ id: 'n1', t: 't1', when: at(2027, 3, 10, 18), in: ['u2', 'u3', 'u4'], text: 'Team night' }, { id: 'n2', t: 't1', when: at(2027, 3, 11, 18), in: ['u1', 'u3'], text: 'Dyno Might climbing night' }],
    events: [{ id: 'e1', name: 'Yoga', when: at(2027, 3, 10, 18), k: 'yoga' }, { id: 'e2', name: 'Climbing Technique Class', when: at(2027, 3, 10, 19), k: 'class' }, { id: 'e3', name: 'Group fitness class', when: at(2027, 3, 11, 17, 30), k: 'fit' }, { id: 'e4', name: 'Ladies’ Climbing Night', when: at(2027, 3, 11, 18), k: 'social' }, { id: 'e5', name: 'Session 4 begins: Better Together', when: at(2027, 3, 16, 6), k: 'round' }],
    notes: [{ id: 'z1', to: 'all', text: 'Session 3 is on: Power & Endurance. It ends Monday, March 15.', ts: at(2027, 3, 2, 8), k: 'round', go: 'climb' }, { id: 'z2', to: 'u1', text: 'Ryan is in for Thursday’s climbing night.', ts: at(2027, 3, 9, 16, 30), k: 'team', go: 'team' }],
    votes, seen: {}, dismiss: {}, blocks: {}, reports: [], announce: [{ id: 'q1', text: 'Meet someone new tonight. It’s worth 50 points each.', on: true }],
    tv: { displays: [['d1', 'Castle Rock Lobby', 'C'], ['d2', 'Castle Rock Climbing Floor', 'C'], ['d3', 'Castle Rock Fitness Room', 'C'], ['d4', 'Denver Lobby', 'D']].map(([i, name, loc]) => ({ id: i, name, loc: '', home: loc, list: playlist(), paused: false, skip: 0, pin: null, seen: 0, key: true })), queue: [], shown: {}, cool: 20, perHour: 30 },
    audit: [{ ts: at(2027, 1, 15), by: 'Demo admin', text: 'Published season rules, version 1' }],
  };
  return sess === 1 ? rewind(db) : db;
}
// The same league, five days earlier: later activity is dropped, and tonight's items move to that night.
function rewind(db) {
  const T = SESSION1, back = DEMO_NOW - T;
  db.acts.forEach(a => { if (a.st === 'wait') a.ts -= back; }); db.acts = db.acts.filter(a => a.ts <= T);
  db.photos.forEach(p => { if (p.st === 'pending' || p.id.startsWith('pv')) p.ts -= back; }); db.photos = db.photos.filter(p => p.ts <= T);
  db.projects = db.projects.filter(p => p.ts <= T);
  for (const x of [...db.notes, ...db.invites]) if (x.ts > T) x.ts -= back;
  db.posts[0].when -= back; delete db.votes[5];
  for (const t of Object.values(db.teams)) { t.created = Math.min(t.created, T); if (!db.photos.some(p => p.id === t.photo)) delete t.photo; }
  db.now = db.base = T; return db;
}
