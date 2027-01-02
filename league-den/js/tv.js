// League Live: a 1920 x 1080 broadcast that scales to any screen. Reads only what members agreed to show.
import * as S from './store.js';
import { U, T, now, calc, ranks, round, soft } from './store.js';
import { DAY, HF } from './rules.js';
import { gi, badgesFor, latestRules, revealAt, division, pair, diversity } from './engine.js';
import { avatar, teamPic, photo, icon, qr, badge } from './art.js';
import { mapSVG } from './map.js';
import { HOME } from './home.js';
import { esc, num, fDay, fTime, fDate, when, list, pl, ord, LOC, slotS, calm } from './ui.js';

const db = () => S.db, on = u => !!U(u)?.priv.tv && !U(u).yo, // youth are never named or pictured on a TV
   pic = p => p.st === 'ok' && p.tv && p.ids.every(on),
   tpic = t => teamPic(t, db().users, db().photos.find(p => p.id === t.photo && pic(p)), on);
const wallP = () => db().photos.filter(p => pic(p) && (db().tv.photos !== 'star' || p.star));
const base = () => (/claude|usercontent|localhost|127\./.test(location.host) ? 'https://matthewleach.github.io/League/' : location.href.split('#')[0]);
const link = h => qr(base() + '#' + h);
const least = (a, f) => a.slice().sort((x, y) => (db().tv.shown[f(x)] || 0) - (db().tv.shown[f(y)] || 0))[0];
const count = (n, cls = '') => `<b class="cn ${cls}" data-n="${n}">0</b>`;
const at = (d, l) => (l ? { loc: l } : {});
const qrBox = (h, t) => `<div class="tq">${link(h)}<p>${t}</p></div>`;

export const SCENES = {
  teams: { name: 'Team leaderboard', cls: 'sTe', html: (c) => {
    const all = ranks('teams', at(0, c.loc)), pages = Math.ceil(all.length / 8), pg = c.n % 2 ? 1 + (Math.floor(c.n / 2) % Math.max(1, pages - 1)) : 0, rows = all.slice(pg * 8, pg * 8 + 8), max = all[0]?.v || 1;
    c.seen(rows.slice(0, 3).flatMap(r => T(r.id).m));
    const was = rows.slice().sort((a, b) => (a.was ?? 99) - (b.was ?? 99)).map(r => r.id);
    return `<div class="hd"><h1>Team standings</h1><p>${pg ? `Places ${rows[0].rank} to ${rows.at(-1).rank}` : 'Season so far'}</p></div><div class="lbx">${rows.map((r, i) => { const t = T(r.id); return `<div class="lr ${r.rank < 4 ? 't3' : ''}" data-id="${r.id}" style="--y:${was.indexOf(r.id) * 101}px;--to:${i * 101}px;--c:${t.color};--w:${30 + (r.v / max) * 70}%"><span class="rk">${r.rank}</span><div class="lb2"><i></i>${tpic(t)}<b class="nm">${esc(t.name)}</b><span class="fc">${t.m.filter(on).map(u => avatar(U(u))).join('')}</span></div><span class="mvx ${r.mv > 0 ? 'up' : r.mv < 0 ? 'dn' : ''}">${r.mv > 0 ? '▲ ' + r.mv : r.mv < 0 ? '▼ ' + -r.mv : '–'}</span>${count(r.v)}</div>`; }).join('')}</div>`;
  }, run: (el, c) => c.later(() => el.querySelectorAll('.lr').forEach(r => r.classList.add('go')), 1500) },

  eight: { name: 'This session’s eight', cls: 'sEi', ok: c => eights(c).length, html: c => {
    const old = S.revealed()[0], past = c.n % 3 === 2 && old && S.theEight(old.n, eights(c)[0].loc), L = past?.length ? past : eights(c), hid = S.secret(L[0]), l = L[0].loc, R = S.rules().climb, st = L.map(S.setStats), max = Math.max(1, ...st.map(s => s.tried)), end = db().rounds.find(r => r.n === L[0].lr), hd = `<div class="hd"><h1>${past?.length ? `Session ${old.n} grades are out` : hid ? 'What’s your flash grade?' : 'Grades are up!'}</h1><p>${past?.length ? 'See what you really climbed' : !hid ? 'Send above your flash grade for bonus points' : S.isWeek2() ? 'Week 2: send above your week 1 flash for bonus points' : 'Week 1: your hardest flash sets the bar for week 2'}</p></div>`;
    if (c.n % 2 && L.every(r => r.sta)) return `${hd}<div class="em8">${mapSVG(l, L, { r: 74 })}</div><div class="ek"><h2>Find them<br>on the wall</h2>${L.map(r => `<p><b>${r.no}</b>${hid ? '' : r.g}</p>`).join('')}</div>`;
    return `${hd}<div class="e8">${L.map((r, i) => `<div style="--d:${i * 0.12}s;--h:${18 + (st[i].tried / max) * 40}%"><i></i><span class="hold">${r.no}</span><b class="gr">${hid ? '?' : r.g}</b><p class="ts"><strong>${st[i].flash}</strong> flashed<br><strong>${st[i].sent}</strong> sent<br><strong>${st[i].tried}</strong> tried</p></div>`).join('')}</div><p class="e8f">${past?.length ? 'New set, new secrets. ' : ''}Every try earns ${R.attempt}. A flash earns ${R.flash}. ${hid ? `Grades come out ${fDate(revealAt(db(), end))}.` : `Send something harder for +${R.harder}.`}</p>`;
  } },

  connection: { name: 'New connection', cls: 'sCo', ok: () => meets().length, html: c => {
    const m = least(meets().slice(0, 14), x => x.ids[0]), p = db().photos.find(p => p.id === m.a?.ph && pic(p)), [a, b] = m.ids.map(U); c.seen(m.ids);
    return `<div class="cw"><p class="kick">Better together</p><h1>${esc(a.dn)} & ${esc(b.dn)}</h1><p class="ld">${dayWord(m.ts)} Climbed together.<br>Made a new climbing friend.</p><p class="big2">+${S.rules().connect.first} points each</p></div>${p ? `<div class="pl big">${photo(p, db().users, true)}<p>${esc(p.cap)}</p></div>` : `<div class="duo">${avatar(a)}<svg viewBox="0 0 400 200"><path d="M0 100C90 0 130 200 200 100S310 0 400 100" pathLength="1"/></svg>${avatar(b)}</div>`}`;
  } },

  pb: { name: 'Personal best', cls: 'sPb', ok: () => pbs().length, html: c => { const p = least(pbs().slice(-12), x => x.u); c.seen([p.u]); return pbHTML({ u: p.u, g: p.g, from: U(p.u).start, helpers: [] }); } },

  power: { name: 'Power rankings', cls: 'sPo', html: c => {
    const D = latestRules(db()).divisions, k = c.n % (D.length + 1), div = k ? D.length - k : null, r = ranks('power', { ...at(0, c.loc), div }).filter(x => on(x.id)).slice(0, 5); c.seen(r.map(x => x.id));
    return `<div class="hd"><h1>Power rankings</h1><p>${div == null ? 'All climbers' : D[div].name + ' division'}</p></div><div class="pw">${r.map((x, i) => { const s = calc().st[x.id], b = s.sends.filter(q => !q.hid).reduce((m, q) => (q.i > (m?.i ?? -1) ? q : m), null), f = s.sends.filter(q => q.o === 'flash').length; return `<div class="pc" style="--h:${[620, 545, 490, 440, 400][i]}px;--d:${(4 - i) * 0.18}s"><div class="pa">${avatar(U(x.id))}</div><div class="pk"><span class="no">${i + 1}</span><b>${esc(U(x.id).dn)}</b><span class="gr">${b?.g || '?'}</span><small>hardest send<br>${pl(f, 'flash', 'flashes')}</small></div></div>`; }).join('')}</div>`;
  } },

  community: { name: 'Community champions', cls: 'sCm', html: c => {
    const r = ranks('community', at(0, c.loc)).filter(x => on(x.id)).slice(0, 7), P = r.map(x => calc().st[x.id].partners.size), lo = Math.min(...P), hi = Math.max(...P, lo + 1); c.seen(r.map(x => x.id));
    return `<div class="hd"><h1>Community champions</h1><p>The higher the rope, the more people they’ve climbed with</p></div><div class="ropes">${r.map((x, i) => { const s = calc().st[x.id]; return `<div style="--h:${22 + ((P[i] - lo) / (hi - lo)) * 34 + (6 - i) * 1.2}%;--d:${i * 0.14}s"><i></i><div class="cl">${avatar(U(x.id))}<b>${esc(U(x.id).dn)}</b><span>${pl(s.partners.size, 'partner')}</span></div></div>`; }).join('')}</div>`;
  } },

  wall: { name: 'Community photo wall', cls: 'sWa', ok: () => wallP().length > (db().tv.photos === 'star' ? 0 : 3), html: c => {
    const all = wallP().sort((a, b) => (c.pics[a.id] || 0) - (a.star ? 1 : 0) - (c.pics[b.id] || 0) + (b.star ? 1 : 0) || b.ts - a.ts), pin = db().photos.find(p => p.id === c.disp?.pin && pic(p)), ps = [...(pin ? [pin] : []), ...all.filter(p => p !== pin)].slice(0, 8); ps.forEach(p => { c.pics[p.id] = (c.pics[p.id] || 0) + 1; }); c.seen([...new Set(ps.flatMap(p => p.ids))]);
    const L = [[[60, 40], [505, 95], [960, 30], [1400, 80], [230, 440], [690, 400], [1130, 455], [1480, 470], [-60, 500]], [[1380, 30], [900, 70], [430, 35], [20, 100], [1480, 430], [1050, 460], [600, 415], [170, 480], [820, 250]]][c.n % 2], R = [-6, 4, -3, 7, 5, -4, 3, -7, 8];
    return ps.map((p, i) => `<div class="pl" style="left:${L[i][0]}px;top:${L[i][1]}px;--r:${R[(i + c.n) % 9]}deg;--d:${i * 0.45}s;z-index:${i + 1}">${photo(p, db().users, true)}<p>${esc(p.cap)}<small>${esc(list(p.ids.map(u => U(u).dn)))}</small></p></div>`).join('') + '<div class="wcap"></div>';
  }, run: (el, c) => { const a = [...el.querySelectorAll('.pl')], f = a[c.n % Math.min(4, a.length)]; c.later(() => { el.classList.add('dim'); f.classList.add('feat'); const w = el.querySelector('.wcap'); w.textContent = f.querySelector('p').firstChild.textContent; }, 7000); c.later(() => { el.classList.remove('dim'); f.classList.remove('feat'); }, 13500); } },

  best: { name: 'Best Photo', cls: 'sBe', ok: () => S.winners(S.week() - 1).some(x => pic(x.p)) || S.contest().filter(pic).length > 2, html: c => {
    const w = S.week(), b = S.winners(w - 1).filter(x => pic(x.p)), now3 = S.contest(w).filter(pic).slice(0, 3);
    if (b.length && !(c.n % 2 && now3.length > 2)) { const { p, n } = b[Math.floor(c.n / 2) % b.length]; c.seen(p.ids); return `<div class="pl big">${photo(p, db().users, true)}<p>&nbsp;</p></div><div class="cw"><p class="kick">Best Photo of week ${w - 1}</p><h1>“${esc(p.cap)}”</h1><p class="ld">${esc(list(p.ids.slice(0, 4).map(u => U(u).dn)))}<br>${pl(n, 'vote')}. Think you can top it?</p>${qrBox('community', 'Vote for this week’s best')}</div>`; }
    c.seen(now3.flatMap(p => p.ids)); return `<div class="hd"><h1>Which one’s your favorite?</h1><p>Voting ends Monday night</p></div>${now3.map((p, i) => `<div class="pl v3" style="left:${70 + i * 600}px;--r:${[-3, 2, -2][i]}deg;--d:${i * 0.25}s">${photo(p, db().users, true)}<p>${esc(p.cap)}</p></div>`).join('')}<div class="vq">${qrBox('community', 'Scan to vote for Best Photo')}</div>`;
  } },

  spotlight: { name: 'Team spotlight', cls: 'sSp', html: c => {
    const full = Object.values(db().teams).filter(t => !t.wait && t.m.length === 4 && t.m.filter(on).length > 2 && (!c.loc || t.loc === c.loc)), t = least(full, x => 't:' + x.id); c.seen(['t:' + t.id, ...t.m]); const st = t.m.map(u => calc().st[u]), sum = f => st.reduce((s, x) => s + f(x), 0), mates = t.m.filter(on);
    const facts = [[new Set(st.flatMap(s => [...s.cross])).size, 'friends made on other teams'], [sum(s => s.pbs.length), 'personal bests'], [sum(s => s.helped.size), 'climbers helped'], [sum(s => s.yoga), 'classes'], [sum(s => s.hfGot), 'High Fives received'], [sum(s => s.projects), 'projects finished']].filter(x => x[0]).sort((a, b) => b[0] - a[0]).slice(0, 4);
    return `<div class="tp" style="--c:${t.color}">${mates.map((u, i) => `<div style="--d:${0.3 + i * 0.15}s">${avatar(U(u))}<b>${esc(U(u).dn)}</b></div>`).join('')}</div><div class="sx"><p class="kick">Team spotlight</p><h1>${esc(t.name)}</h1>${facts.map(([n, l], i) => `<p class="fa" style="--d:${0.7 + i * 0.2}s">${count(n)}<span>${l}</span></p>`).join('')}</div>`;
  } },

  agent: { name: 'Free agent spotlight', cls: 'sAg', ok: () => free().length, html: c => {
    const a = free().sort((x, y) => (db().tv.shown[x.id] || 0) - (db().tv.shown[y.id] || 0)).slice(0, 3); c.seen(a.map(u => u.id));
    return `<div class="ax"><h1>Climb with us!</h1><p class="ld">These climbers are looking for a team. No experience needed, just say hi.</p>${qrBox('market', 'Scan to find a team')}</div><div class="ac">${a.map((u, i) => `<div class="agc" style="--d:${0.3 + i * 0.2}s">${avatar(u)}<div><h2>${esc(u.dn)}</h2><p>${esc(u.bio)}</p><p class="tg">Climbs ${u.avail.slice(0, 3).map(slotS).join(', ')}</p></div></div>`).join('')}</div>`;
  } },

  youth: { name: 'Youth league', cls: 'sYo', ok: () => Object.values(db().teams).filter(t => t.yo).length > 2, html: () => {
    const r = ranks('teams', { yo: true }).slice(0, 5), g = S.groupTotals(true), max = r[0]?.v || 1;
    return `<div class="hd"><h1>Youth league</h1><p>18 and under</p></div><div class="yl">${r.map((x, i) => `<div style="--d:${i * 0.14}s;--w:${35 + (x.v / max) * 65}%;--c:${T(x.id).color}"><i></i>${tpic(T(x.id))}<b>${esc(x.name)}</b>${count(x.v)}</div>`).join('')}</div><div class="yn">${[[g.climbers, 'climbers'], [g.sends, 'sends'], [g.pairs, 'new friendships']].map(([n, l]) => `<p>${count(n)}<span>${l}</span></p>`).join('')}</div>`;
  } },

  impact: { name: 'Community impact', cls: 'sIm', html: () => {
    const t = calc().totals, g = db().season.goal, k = Math.min(1, t.pairs / g);
    return `<div class="mt"><svg viewBox="0 0 900 760" aria-hidden="true"><defs><clipPath id="mclip"><path d="M20 740 330 170l95 120 105-190 350 640z"/></clipPath></defs><path d="M20 740 330 170l95 120 105-190 350 640z" fill="#0b3d4c"/><g clip-path="url(#mclip)"><rect class="fill" x="0" y="${740 - 640 * k}" width="900" height="${640 * k + 20}" fill="#ECAA20"/><path d="M530 100l350 640H640L500 330z" fill="rgba(7,26,32,.2)"/></g><path d="M20 740 330 170l95 120 105-190 350 640z" fill="none" stroke="#F4F8F8" stroke-width="7" stroke-linejoin="round"/><path d="M530 100V20l74 24-74 26" fill="#DB6F1F" stroke="#F4F8F8" stroke-width="7" stroke-linejoin="round"/></svg><p class="mq"><b>${num(t.pairs)}</b> of ${num(g)}</p></div><div class="ix"><h1>Can we make ${num(g)} new connections this winter?</h1><div class="ig">${[[t.climbs, 'sends'], [t.feet, 'vertical feet'], [t.pbs, 'personal bests'], [t.hf, 'High Fives'], [t.yoga, 'classes'], [t.fit, 'workouts']].map(([n, l]) => `<div>${count(n)}<span>${l}</span></div>`).join('')}</div></div>`;
  } },

  challenge: { name: 'Tonight’s challenge', cls: 'sCh', html: c => {
    const o = [['Don’t leave without meeting someone new!', 'Trade belays with someone outside your team.', S.rules().connect.first, 'each', 'connect'], ['Take a class this week!', `Yoga, fitness or a workout. Each one you do this session is worth more: ${db().challenges.yoga.steps.join(', then ')}.`, db().challenges.yoga.steps[0], 'to start', 'climb'], ['Who helped you this week?', 'Send them a High Five. It takes ten seconds and makes their day.', S.rules().tech.highFive, 'for them', 'community']][c.n % 3], an = db().announce.filter(a => a.on)[0];
    return `<div class="chx"><p class="kick">Tonight’s challenge</p><h1>${o[0]}</h1><p class="ld">${o[1]}</p></div><div class="chp"><b>+${o[2]}</b><span>points ${o[3]}</span>${qrBox(o[4], 'Scan to join in')}</div>`;
  } },

  highfive: { name: 'High Five spotlight', cls: 'sHf', ok: () => hfs().length, html: c => { const a = least(hfs().slice(-24), x => x.to); c.seen([a.to, a.u]); return hfHTML(a); } },

  events: { name: 'Upcoming events', cls: 'sEv', html: () => `<div class="hd"><h1>Coming up</h1>${window.UGDEMO_ADMIN?.() ? '<p>Demo schedule</p>' : ''}</div><div class="ev">${db().events.filter(e => e.when > now()).slice(0, 5).map((e, i) => `<div style="--d:${i * 0.14}s"><span class="dt"><b>${new Date(e.when).getUTCDate()}</b>${fDay(e.when).split(',')[0]}</span><h2>${esc(e.name)}</h2><span class="tm">${e.k === 'round' ? 'All day' : fTime(e.when)}</span></div>`).join('')}</div>` },

  map: { name: 'Connection map', cls: 'sMa', html: () => { const t = calc().totals; return `<canvas width="1920" height="930"></canvas><div class="mc"><h1>This is us</h1><p>Every line is two people who climbed together.</p><p class="mw"></p></div><div class="mn"><div>${count(t.active)}<span>climbers</span></div><div><b class="mk">0</b><span>connections</span></div><div><b class="mx">0</b><span>across teams</span></div></div>`; }, run: (el, c) => drawMap(el, c) },
};
const eights = c => S.theEight(round().n, c?.loc || c?.disp?.home || HOME);
const dayWord = ts => (Math.floor(ts / DAY) === Math.floor(now() / DAY) ? 'Met today.' : `Met ${fDay(ts)}.`);
const meets = () => calc().feed.filter(f => f.k === 'meet' && f.cross && f.ids.every(on)).reverse().map(f => ({ ...f, a: db().acts.find(a => a.id === f.src) })).sort((a, b) => !!db().photos.find(p => p.id === b.a?.ph && pic(p)) - !!db().photos.find(p => p.id === a.a?.ph && pic(p)));
const pbs = () => calc().feed.filter(f => f.k === 'pb' && on(f.u)), hfs = () => db().acts.filter(a => a.t === 'hf' && a.tv && !a.void && a.msg && on(a.u) && on(a.to)), free = () => Object.values(db().users).filter(u => !u.yo && !u.team && u.priv.market && u.priv.tv);
const pbHTML = d => `<svg class="ln" viewBox="0 0 1920 930" aria-hidden="true"><path d="M1690 930C1560 700 1660 600 1560 420S1500 160 1580 0" pathLength="1"/></svg><p class="kick">New personal best!</p><p class="hg">${d.g}</p><div class="pf">${avatar(U(d.u))}</div><div class="pn"><div><h1>${esc(U(d.u).dn)}</h1><p class="ld">Started the league climbing ${d.from}.${d.first ? '<br>First 5.10 ever!' : ''}</p>${d.helpers?.length ? `<p class="hp">With help from ${esc(list(d.helpers.map(u => U(u).dn)))}</p>` : ''}</div></div>`;
const hfHTML = a => `<div class="hx"><p class="kick">${esc(U(a.u).dn)} gave ${esc(U(a.to).dn)} a High Five</p><h1 class="${a.msg.length > 90 ? 'lg' : ''}">“${esc(a.msg)}”</h1><p class="ld">${HF[a.k]}</p></div><div class="hh"><div>${avatar(U(a.u))}<b>${esc(U(a.u).dn)}</b></div><div>${avatar(U(a.to))}<b>${esc(U(a.to).dn)}</b></div></div>`;

// ---------- Interruptions ----------
const CEL = {
  proj: d => ['sPb', on(d.u) && `<svg class="ln" viewBox="0 0 1920 930" aria-hidden="true"><path d="M1690 930C1560 700 1660 600 1560 420S1500 160 1580 0" pathLength="1"/></svg><p class="kick">Project sent!</p><p class="hg" style="font-size:270px;margin-top:36px">Route ${d.no}</p><div class="pf">${avatar(U(d.u))}</div><div class="pn"><div><h1>${esc(U(d.u).dn)}</h1><p class="ld">${d.tries > 1 ? `Sent in ${d.tries} attempts` : 'Flashed it'}</p>${d.helpers?.length ? `<p class="hp">With help from ${esc(list(d.helpers.map(u => U(u).dn)))}</p>` : ''}</div></div>`, 11, [d.u]],
  pb: d => ['sPb', on(d.u) && pbHTML(d), 11, [d.u]],
  hf: d => { const a = db().acts.find(a => a.id === d.a); return ['sHf', a?.tv && on(a.u) && on(a.to) && hfHTML(a), 11, a ? [a.to] : []]; },
  meet: d => { const [a, b] = d.ids.map(U); return ['sCo', d.ids.every(on) && `<div class="cw"><p class="kick">Just now</p><h1>${esc(a.dn)} & ${esc(b.dn)}</h1><p class="ld">Climbed together for the first time.</p><p class="big2">+${S.rules().connect.first} points each</p></div><div class="duo">${avatar(a)}<svg viewBox="0 0 400 200"><path d="M0 100C90 0 130 200 200 100S310 0 400 100" pathLength="1"/></svg>${avatar(b)}</div>`, 9, d.ids]; },
  lead: d => { const t = T(d.t); return ['sLe', t && `<div class="le">${tpic(t)}<p class="kick">New team in first place</p><h1>${esc(t.name)}</h1><div class="lf">${t.m.filter(on).map(u => `<span>${avatar(U(u))}<b>${esc(U(u).dn)}</b></span>`).join('')}</div><p class="big2">${count(ranks('teams').find(r => r.id === t.id)?.v || d.n)} points</p></div>`, 11, t ? t.m : []]; },
  milestone: d => ['sMi', `<div class="le"><p class="kick">We did it together</p><p class="hg">${count(d.n)}</p><h1>connections made this winter</h1></div>`, 11, []],
  team: d => { const t = T(d.t); return ['sLe', t && `<div class="le">${tpic(t)}<p class="kick">Team bonus earned</p><h1>${esc(t.name)}</h1><p class="ld">${esc(d.name)}</p><p class="big2">+${d.n} points</p></div>`, 9, t ? t.m : []]; },
  formed: d => { const t = T(d.t); return ['sLe', t && `<div class="le">${tpic(t)}<p class="kick">A brand-new team</p><h1>${esc(t.name)}</h1><div class="lf">${t.m.filter(on).map(u => `<span>${avatar(U(u))}<b>${esc(U(u).dn)}</b></span>`).join('')}</div><p class="ld">They found each other in the marketplace.</p></div>`, 10, t ? t.m : []]; },
  mile: d => ['sPb', on(d.u) && `<svg class="ln" viewBox="0 0 1920 930"><path d="M1690 930C1560 700 1660 600 1560 420S1500 160 1580 0" pathLength="1"/></svg><p class="kick">One vertical mile!</p><p class="hg">5,280</p><div class="pf">${avatar(U(d.u))}</div><div class="pn"><div><h1>${esc(U(d.u).dn)}</h1><p class="ld">feet climbed this season</p></div></div>`, 10, [d.u]],
  ten: d => ['sHf', on(d.u) && `<div class="hx"><p class="kick">Ten High Fives</p><h1>${esc(U(d.u).dn)} makes this place better</h1></div><div class="hh"><div>${avatar(U(d.u))}</div></div>`, 9, [d.u]],
  first: () => ['sMi', '<div class="le"><p class="kick">And we’re off</p><h1>The first route of the season is climbed!</h1></div>', 9, []],
};

export function mountTV(host, o = {}) {
  let dead = false, timers = new Set(), raf = 0, idx = -1, cur = null, endAt = 0, lastCmd, counts = {}, paused = false, lastCel = 0, hour = [], pausedLeft = 0;
  const mineDone = new Set(), wasShown = q => (o.full ? q.shown[dispId()] : mineDone.has(q.id)); // an admin preview never uses up a real screen's celebrations
  const dispId = () => o.display || (() => { try { return sessionStorage.getItem('ugst-tv'); } catch { return null; } })() || 'd1', disp = () => db().tv.displays.find(d => d.id === dispId()) || db().tv.displays[0];
  host.innerHTML = `<div class="tv" tabindex="-1"><div class="stage"><div class="scene"></div><div class="wipe"><i></i><i></i><i></i></div><header class="tt"><img src="assets/ubergrippen-logo-light.png" alt="Übergrippen Indoor Climbing Crag"><b>Stronger Together</b><span class="trd"></span><span class="tck"></span></header><footer class="tf"><b>League Live</b><div class="tk"><p></p></div></footer></div>${o.full ? `<div class="ctl"><select id="tvsel" aria-label="Display"></select><button data-t="pause" aria-label="Pause">${icon('pause')}</button><button data-t="next" aria-label="Next scene">${icon('next')}</button><button data-t="full">Full screen</button><button data-t="exit">Exit</button></div>` : ''}</div>`;
  const tv = host.firstElementChild, stage = tv.querySelector('.stage'), sc = tv.querySelector('.scene'), wipe = tv.querySelector('.wipe'), tick = tv.querySelector('.tk p');
  const fit = () => { const w = tv.clientWidth, h = tv.clientHeight, k = Math.min(w / 1920, h / 1080); stage.style.transform = `translate(${(w - 1920 * k) / 2}px,${(h - 1080 * k) / 2}px) scale(${k})`; };
  const ro = new ResizeObserver(fit); ro.observe(tv); fit();
  const later = (f, ms) => { const t = setTimeout(() => { timers.delete(t); dead || f(); }, ms); timers.add(t); };
  const clear = () => { timers.forEach(clearTimeout); timers.clear(); cancelAnimationFrame(raf); };
  const seen = ids => { if (o.full) soft(d => { ids.forEach(u => { d.tv.shown[u] = (d.tv.shown[u] || 0) + 1; }); }); };
  const runCounts = el => { const N = [...el.querySelectorAll('.cn')], t0 = performance.now(), f = t => { const k = Math.min(1, Math.max(0, (t - t0 - 500) / 1700)), e = 1 - (1 - k) ** 3; N.forEach(n => { n.textContent = num(n.dataset.n * e); }); if (k < 1 && !dead) requestAnimationFrame(f); }; if (calm()) N.forEach(n => { n.textContent = num(n.dataset.n); }); else requestAnimationFrame(f); };
  const pics = {};
  function head() {
    const r = round(), left = Math.ceil((r.end - now()) / DAY); tv.querySelector('.trd').textContent = `Session ${r.n}: ${r.name}. ${left === 1 ? 'Last day' : left + ' days left'}`; tv.querySelector('.tck').textContent = fTime(now());
    const lead = ranks('teams')[0], f = calc().feed.filter(f => f.k === 'pb' && on(f.u)).slice(-4).reverse(), t = calc().totals;
    const msg = [...db().announce.filter(a => a.on).map(a => a.text), `${lead.name} leads with ${num(lead.v)} points`, ...f.map(x => `${U(x.u).dn} set a new personal best: ${x.g}`), `${num(t.pairs)} new connections this winter`, `${num(t.climbs)} sends this winter`].map(esc).join('<i></i>');
    if (tick.dataset.m !== msg) { tick.dataset.m = msg; tick.innerHTML = msg + '<i></i>' + msg + '<i></i>'; }
    if (o.full) { const s = tv.querySelector('#tvsel'); if (!s.options.length) s.innerHTML = db().tv.displays.filter(d => d.key).map(d => `<option value="${d.id}" ${d.id === dispId() ? 'selected' : ''}>${esc(d.name)}</option>`).join(''); }
  }
  function show(cls, html, dur, run, tag) {
    clear(); wipe.className = 'wipe'; void wipe.offsetWidth; const first = !cur; cur = tag; pausedLeft = dur * 1e3; endAt = Date.now() + dur * 1e3 + 450;
    const put = () => { sc.className = 'scene ' + cls; sc.innerHTML = html; runCounts(sc); run?.(sc, { ...ctx(tag), later }); };
    if (first || calm()) put(); else { wipe.classList.add('go'); later(put, 430); }
    o.onscene?.(tag);
  }
  const ctx = k => ({ n: counts[k] || 0, loc: disp().loc, disp: disp(), seen, later, pics, dead: () => dead });
  function scene(k, dur) { const s = SCENES[k]; if (!s || (s.ok && !s.ok(ctx(k)))) return false; const html = s.html(ctx(k)); show(s.cls, html, dur || disp().list.find(x => x.sc === k)?.dur || 12, s.run, k); counts[k] = (counts[k] || 0) + 1; return true; }
  function celebrate(q, force) {
    const [cls, html, dur, ids] = CEL[q.kind]?.(q.data) || []; if (o.full) soft(d => { const x = d.tv.queue.find(x => x.id === q.id); if (x) x.shown[dispId()] = now(); }); else mineDone.add(q.id); if (!html) return false;
    lastCel = Date.now(); hour.push(lastCel); seen(ids); show(cls + ' cel', (calm() ? '' : `<div class="conf">${Array.from({ length: 46 }, (_, i) => `<i style="left:${(i * 53) % 100}%;--c:${['#DB6F1F', '#ECAA20', '#fff', '#3FA7B8'][i % 4]};animation-delay:${0.4 + (i % 11) * 0.13}s"></i>`).join('')}</div>`) + html, dur, null, 'live:' + q.kind); return true;
  }
  function next(force) {
    if (dead) return; hour = hour.filter(t => t > Date.now() - 36e5);
    if (!o.only && hour.length < db().tv.perHour && Date.now() - lastCel > db().tv.cool * 1e3) { const q = db().tv.queue.filter(q => q.st === 'ready' && !wasShown(q) && now() - q.ts < 36e5).sort((a, b) => a.pri - b.pri || a.ts - b.ts)[0]; if (q && celebrate(q)) return; }
    if (o.only) return scene(o.only, 20);
    const L = disp().list; for (let i = 0; i < L.length * 4; i++) { idx = (idx + 1) % L.length; const x = L[idx]; x._k = x._k || 0; if (!x.on) continue; const turn = (counts['~' + x.sc] = (counts['~' + x.sc] || 0) + 1); if ((turn - 1) % (x.every || 1)) continue; if (scene(x.sc, x.dur)) return; }
    endAt = Date.now() + 5e3;
  }
  const loop = setInterval(() => { if (dead) return; const p = paused || (!o.only && disp().paused); if (p) { endAt = Date.now() + Math.max(2e3, pausedLeft / 2); } else if (Date.now() > endAt) next(); }, 250);
  const clock = setInterval(head, 15e3), beat = o.full ? setInterval(() => soft(d => { const x = d.tv.displays.find(x => x.id === dispId()); if (x) x.seen = Date.now(); }), 2e4) : 0;
  const un = S.subscribe(k => {
    if (dead) return; head(); const c = disp().cmd;
    if (o.only) return; if (!disp().key) { clear(); sc.className = 'scene sMi'; sc.innerHTML = '<div class="le"><h1>This display is signed out</h1><p class="ld">Turn it back on under TV Management.</p></div>'; cur = 'off'; endAt = Infinity; return; } if (endAt === Infinity) endAt = 0;
    if (c && c.id !== lastCmd) { lastCmd = c.id; if (c.k === 'skip') return next(); if (c.k === 'scene') { scene(c.v); return; } if (c.k === 'cel') { const q = db().tv.queue.find(q => q.id === c.v); if (q) celebrate(q, true); return; } }
    const hot = db().tv.queue.find(q => q.st === 'ready' && q.pri === 1 && !wasShown(q) && now() - q.ts < 6e4); if (hot && !String(cur).startsWith('live:') && Date.now() - lastCel > db().tv.cool * 1e3) return celebrate(hot);
    if (cur === 'teams') { const L = ranks('teams', at(0, disp().loc)); sc.querySelectorAll('.lr').forEach(r => { const x = L.find(q => q.id === r.dataset.id), i = [...sc.querySelectorAll('.lr')].map(e => L.findIndex(q => q.id === e.dataset.id)).sort((a, b) => a - b).indexOf(x.rank - 1); r.style.setProperty('--to', i * 101 + 'px'); r.classList.add('go'); r.querySelector('.rk').textContent = x.rank; r.querySelector('.cn').textContent = num(x.v); }); }
  });
  lastCmd = disp().cmd?.id;
  let hide; const wake = () => { tv.classList.add('awake'); clearTimeout(hide); hide = setTimeout(() => tv.classList.remove('awake'), 3e3); };
  if (o.full) {
    tv.addEventListener('mousemove', wake); tv.addEventListener('touchstart', wake, { passive: true }); wake(); document.title = 'League Live | ÜG Stronger Together';
    tv.querySelector('.ctl').addEventListener('click', e => { const k = e.target.closest('[data-t]')?.dataset.t; if (k === 'next') next(); if (k === 'exit') { document.fullscreenElement && document.exitFullscreen(); o.exit(); } if (k === 'full') (document.fullscreenElement ? document.exitFullscreen() : tv.requestFullscreen?.())?.catch?.(() => {}); if (k === 'pause') { paused = !paused; e.target.closest('button').innerHTML = icon(paused ? 'play' : 'pause'); } });
    tv.querySelector('#tvsel').addEventListener('change', e => { try { sessionStorage.setItem('ugst-tv', e.target.value); } catch {} idx = -1; next(); });
    navigator.wakeLock?.request('screen').catch(() => {});
  }
  const key = e => { if (!o.full) return; if (e.key === 'ArrowRight') next(); if (e.key === ' ') { e.preventDefault(); paused = !paused; } if (e.key === 'f') tv.requestFullscreen?.().catch(() => {}); }; addEventListener('keydown', key);
  head(); o.start ? scene(o.start) || next() : next();
  return { stop() { dead = true; clear(); clearInterval(loop); clearInterval(clock); clearInterval(beat); un(); ro.disconnect(); removeEventListener('keydown', key); clearTimeout(hide); host.innerHTML = ''; }, next, scene, get current() { return cur; } };
}

// Animated connection map with a season replay
function drawMap(el, c) {
  const cv = el.querySelector('canvas'), x = cv.getContext('2d'), k = el.querySelector('.mk'), kx = el.querySelector('.mx'), wk = el.querySelector('.mw');
  const P = {}, teams = Object.values(db().teams).filter(t => t.m.length && !t.yo && !t.wait), n = teams.length;
  teams.forEach((t, i) => { const r = Math.sqrt((i + 0.6) / n), a = i * 2.39996, cx = 1130 + Math.cos(a) * r * 660, cy = 470 + Math.sin(a) * r * 385; t.m.forEach((u, j) => { const b = a + (j / t.m.length) * 6.283; P[u] = { x: cx + Math.cos(b) * 31, y: cy + Math.sin(b) * 31, c: on(u) ? t.color : '#5f7a83', d: 0, s: j }; }); });
  Object.values(db().users).filter(u => !u.team && !u.yo).forEach((u, i) => { P[u.id] = { x: 1130 + Math.cos(i * 0.62) * 745, y: 470 + Math.sin(i * 0.62) * 428, c: on(u.id) ? '#F4F8F8' : '#5f7a83', d: 0, s: i }; });
  const E = calc().feed.filter(f => f.k === 'meet' && f.ids.every(on)).map(f => ({ a: P[f.ids[0]], b: P[f.ids[1]], ts: f.ts, cross: f.cross })), s0 = db().rounds[0].start, span = now() - s0, T0 = performance.now(), dur = calm() ? 1 : 13000, tot = calc().totals, step = calm() ? 0 : 1;
  const fr = t => {
    if (c.dead() || !el.contains(cv)) return; const g = Math.min(1, (t - T0) / dur), tm = s0 + span * g; x.clearRect(0, 0, 1920, 930); x.lineCap = 'round'; let shown = 0, crs = 0;
    for (const e of E) { if (e.ts > tm) continue; shown++; if (e.cross) crs++; const age = ((tm - e.ts) / span) * dur, q = Math.min(1, age / 500 + (g === 1 ? 1 : 0)), hot = Math.max(0, 1 - age / 1800) * (g < 1 ? 1 : 0), mx = (e.a.x + e.b.x) / 2 + (e.b.y - e.a.y) * 0.16, my = (e.a.y + e.b.y) / 2 - (e.b.x - e.a.x) * 0.16; e.a.d = Math.max(e.a.d, 1); e.b.d = Math.max(e.b.d, 1); x.beginPath(); x.moveTo(e.a.x, e.a.y); if (q < 1) x.setLineDash([900 * q, 2000]); x.quadraticCurveTo(e.cross ? mx : (e.a.x + e.b.x) / 2, e.cross ? my : (e.a.y + e.b.y) / 2, e.b.x, e.b.y); x.strokeStyle = e.cross ? (hot ? '#ECAA20' : 'rgba(236,170,32,.34)') : 'rgba(244,248,248,.5)'; x.lineWidth = e.cross ? 1.8 + hot * 5 : 3; x.stroke(); x.setLineDash([]); }
    for (const u in P) { const p = P[u], r = p.d ? 11 + Math.sin(t / 700 + p.s) * step : 5; x.beginPath(); x.arc(p.x, p.y, r, 0, 7); x.fillStyle = p.d ? p.c : 'rgba(244,248,248,.3)'; x.fill(); if (p.d) { x.lineWidth = 2.5; x.strokeStyle = '#071a20'; x.stroke(); } }
    k.textContent = num(g < 1 ? shown : tot.pairs); kx.textContent = num(g < 1 ? crs : tot.cross); wk.textContent = g < 1 ? 'Week ' + (1 + Math.floor((tm - s0) / (7 * DAY))) : 'Today'; requestAnimationFrame(fr);
  }; requestAnimationFrame(fr);
  const ph = db().photos.filter(p => pic(p) && p.ids.length === 2 && P[p.ids[0]]).slice(0, 2); ph.forEach((p, i) => c.later(() => { const a = P[p.ids[0]], d = document.createElement('div'); d.className = 'pl pop'; d.style.cssText = `left:${Math.min(1480, Math.max(640, a.x - 160))}px;top:${Math.min(500, Math.max(20, a.y - 130))}px;--r:${i ? 4 : -4}deg`; d.innerHTML = photo(p, db().users, true) + `<p>${esc(list(p.ids.map(u => U(u).dn)))}</p>`; el.append(d); c.later(() => d.remove(), 3600); }, 13400 + i * 3000));
}
