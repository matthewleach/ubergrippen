// Shell and router. Three experiences, one set of data: member app, #admin, #live.
import * as S from './store.js';
import * as M from './member.js';
import { V, VIEWS, ACT } from './member.js';
import { avatar, badge, icon, art } from './art.js';
import { esc, num, calm, demoOK, staffOK, hub } from './ui.js';
import * as Admin from './admin.js';
import { mountTV } from './tv.js';

const app = document.getElementById('app'), sheet = document.getElementById('sheet'), pt = document.getElementById('party');
const NAV = [['home', 'Home', 'home'], ['climb', 'Climb', 'climb'], ['connect', 'Connect', 'connect'], ['team', 'Team', 'team'], ['rankings', 'Rankings', 'rankings']];
let tv = null, last = '';
try { const m = sessionStorage.getItem('ugst-me'); if (m && S.U(m)) V.me = m; } catch {}
const path = /\/([a-z]+)\/?$/.exec(location.pathname)?.[1]; // /live works on Netlify too
const view = () => { const h = location.hash.slice(1) || (path && (VIEWS[path] || ['admin', 'live'].includes(path)) ? path : 'home'); return h === 'marketplace' ? 'market' : h; };
const go = v => { if (view() === v) draw(); else location.hash = v; };

function draw(what) {
  if (what === 'sheet') return drawSheet();
  const v = view();
  if ((v === 'admin' || v.startsWith('admin-')) && !staffOK()) { location.replace('#home'); return; }
  if (v === 'live') { if (!tv) { app.innerHTML = '<div id="tv"></div>'; const from = last && last !== 'live' ? last : 'home'; tv = mountTV(document.getElementById('tv'), { full: true, exit: () => go(from) }); } last = v; return; }
  if (tv) { tv.stop(); tv = null; }
  const y = scrollY, same = last === v, foc = document.activeElement?.id, sel = document.activeElement?.selectionStart; last = v;
  if (v === 'admin' || v.startsWith('admin-')) { Admin.draw(app, v.slice(6) || 'overview', go); document.title = 'Admin | ÜG Stronger Together'; }
  else {
    Admin.leave();
    if (!S.U(V.me)) V.me = 'u1';
    const h = hub(); if (h.on && !h.crew && (!h.x.ok || (V.pickWho && v !== 'onboarding'))) { document.title = 'ÜG Stronger Together'; app.innerHTML = `<div class="shell"><div></div><div class="col"><header class="top"><img class="logo" src="assets/ubergrippen-logo-light.png" alt="Übergrippen"></header><main>${h.x.ok ? VIEWS.signin[1]() : M.gatePage()}</main></div><div></div></div>`; if (!same) scrollTo(0, 0); return; }
    const [title, fn] = VIEWS[v] || VIEWS.home, tab = NAV.some(n => n[0] === v), u = S.U(V.me), n = M.unread();
    document.title = (title ? title + ' | ' : '') + 'ÜG Stronger Together';
    app.innerHTML = `<div class="shell"><aside class="side"><img src="assets/ubergrippen-logo-light.png" alt="Übergrippen" width="190" style="margin-bottom:18px">${demoOK() ? `<h2>Demo league</h2><p>Every person, team and score here is fictional. Changes stay in this browser.</p>${M.PERSONAS.map(([id, l]) => `<button class="who ${V.me === id ? 'on' : ''}" data-a="be" data-x="${id}">${avatar(S.U(id))}<span><b>${esc(S.U(id).dn)}</b><small>${l}</small></span></button>`).join('')}` : ''}<button class="btn p" data-a="go" data-x="live">${art('tv')}League Live TV</button>${staffOK() ? `<button class="btn" data-a="go" data-x="admin">${art('admin')}Admin</button>` : ''}</aside>
    <div class="col"><header class="top"><img class="logo" src="assets/ubergrippen-logo-light.png" alt="Übergrippen">${demoOK() ? '<button class="demo" data-a="demo">Demo</button>' : ''}<button class="tb" data-a="alerts" aria-label="Notifications${n ? `, ${n} new` : ''}">${art('bell')}${n ? `<span class="dot">${n > 9 ? '9+' : n}</span>` : ''}</button><button class="tb" data-a="go" data-x="profile" aria-label="Your profile">${avatar(u, 's')}</button></header><main>${v === 'home' || !title ? '' : `<div class="pghd">${tab ? '' : `<button class="tb" data-a="back" aria-label="Back to the last screen">${icon('back')}</button>`}<h1>${title}</h1></div>`}${S.lockedOut(V.me) && v !== 'signin' ? M.lockedPage() : fn()}</main></div><div></div>
    <nav class="nav" aria-label="Main">${NAV.map(([k, l, i]) => `<button class="${v === k ? 'on' : ''}" ${v === k ? 'aria-current="page"' : ''} data-a="go" data-x="${k}">${art(i)}${l}</button>`).join('')}</nav></div>`;
  }
  if (!same) scrollTo(0, 0); else { scrollTo(0, y); if (foc) { const e = document.getElementById(foc); e?.focus({ preventScroll: true }); try { if (sel != null) e.setSelectionRange(sel, sel); } catch {} } }
}
let opener = null;
function drawSheet() {
  const h = M.sheetHTML(), was = sheet.querySelector('.sh'), y = was?.scrollTop || 0, foc = document.activeElement?.id, sel = document.activeElement?.selectionStart, t = V.sheet?.t;
  if (h && !was) opener = document.activeElement;
  sheet.innerHTML = h ? `<div class="scrim" data-a="scrim"${was ? ' style="animation:none"' : ''}><div class="sh" role="dialog" aria-modal="true" aria-label="Details"${was && sheet.dataset.t === t ? ' style="animation:none"' : ''}>${h}</div></div>` : '';
  const now = sheet.querySelector('.sh'); document.body.style.overflow = h ? 'hidden' : '';
  if (now) { if (sheet.dataset.t === t) now.scrollTop = y; const e = foc && document.getElementById(foc); if (e && now.contains(e)) { e.focus(); try { e.setSelectionRange(sel, sel); } catch {} } else { now.tabIndex = -1; now.focus({ preventScroll: true }); now.style.outline = 'none'; } } else if (opener && document.contains(opener)) opener.focus({ preventScroll: true });
  sheet.dataset.t = h ? t : '';
}
function party(kind, d) {
  const conf = calm() ? '' : Array.from({ length: 34 }, (_, i) => `<i class="cf" style="left:${(i * 37) % 100}%;background:${['#DB6F1F', '#ECAA20', '#fff'][i % 3]};animation-delay:${(i % 9) * 0.12}s"></i>`).join('');
  const st = S.calc().st[V.me], tm = new Set([...st.partners].map(u => S.U(u).team).filter(Boolean)).size;
  pt.innerHTML = `<div class="pt" role="dialog" aria-modal="true" aria-label="Celebration">${conf}${kind === 'meet' ? `<div class="pair">${avatar(S.U(d.a))}<hr>${avatar(S.U(d.b))}</div><h2>${d.first ? 'You made a new connection!' : 'Climbing together again!'}</h2><p class="b" style="font-size:20px">${esc(S.U(d.a).dn)} + ${esc(S.U(d.b).dn)}</p><p class="n">${d.pts === d.other ? (d.pts ? `+${d.pts} points each` : 'No points this time, just a better friendship') : `+${d.pts} points for you`}</p><p>You’ve climbed with ${st.partners.size} different people from ${tm} teams.</p>` : kind === 'proj' ? `<p class="b" style="font-size:22px">You sent your project!</p><h2 style="font-size:96px;color:var(--ye)">Route ${d.no}</h2><p style="font-size:20px">${d.how}. That’s how it’s done.</p>${d.pts ? `<p class="n">+${d.pts} points</p>` : ''}` : kind === 'pb' ? `<p class="b" style="font-size:22px">New personal best!</p><h2 style="font-size:130px;color:var(--ye)">${d.g}</h2><p style="font-size:20px">You started the league at ${S.U(d.u).start}. Look at you now.</p>${d.pts ? `<p class="n">+${d.pts} points</p>` : ''}` : `${badge(d.b, d.i)}<h2>${d.b.name}</h2><p>${d.b.how}</p>`}${kind === 'badge' ? '' : `<button class="btn y" data-a="snap" data-x="${kind === 'meet' ? d.a + ',' + d.b : V.me}" style="min-width:230px;margin-top:8px">${art('camera')}Snap a photo</button><p class="sm">It could win Best Photo this week.</p>`}<button class="btn p" data-a="party" style="min-width:230px">Keep climbing</button></div>`;
  pt.querySelector('.btn.p').focus();
}
M.wire({ go, draw, party });
Object.assign(ACT, { party: () => { pt.innerHTML = ''; }, snap: x => { pt.innerHTML = ''; ACT.newphoto(x); }, scrim: () => {}, back: () => (history.length > 1 ? history.back() : go('home')), alerts: () => { go('alerts'); setTimeout(() => S.soft(d => { d.seen[V.me] = S.now(); }), 400); } });
document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const a = b.dataset.a;
  if (a === 'scrim') { if (e.target === b) ACT.close(); return; }
  const f = a.startsWith('ad:') ? Admin.ACT[a.slice(3)] : ACT[a]; f && f(b.dataset.x ?? '', b, e);
});
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('g[data-a]')) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); } if (e.key === 'Escape') { if (pt.innerHTML) ACT.party(); else if (V.sheet) ACT.close(); } if (e.key === 'Tab' && (pt.innerHTML || V.sheet)) { const f = [...(pt.innerHTML ? pt : sheet).querySelectorAll('button:not([disabled]),input,select,textarea,a')].filter(x => x.offsetParent), i = f.indexOf(document.activeElement); if (f.length && (e.shiftKey ? i <= 0 : i === f.length - 1)) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); } } });
document.addEventListener('input', e => { const t = e.target, d = t.dataset; if (d.f) { V[d.f] = d.f === 'div' ? (t.value === '' ? null : +t.value) : t.value; draw(); } else if (d.s) { V.sheet[d.s] = t.value; if (d.s === 'cap') { const v = document.getElementById('capv'); if (v) v.textContent = t.value || 'Your caption here'; } if (d.s === 'q' || t.tagName === 'SELECT') drawSheet(); } else if (d.o) V.od[d.o] = t.value; else Admin.input(t); });
document.addEventListener('change', async e => { const k = e.target.dataset.file, f = e.target.files?.[0]; if (!k || !f) return; try { if (k === 'pic') { V.od.pic = await M.shrink(f, 'face'); V.od.pth = await M.shrink(f, 'icon'); draw(); } else { V.sheet.src = await M.shrink(f); V.sheet.th = await M.shrink(f, 'small'); drawSheet(); } } catch { const { toast } = await import('./ui.js'); toast('That picture couldn’t be opened. Try a JPG or PNG.', 'bad'); } });
addEventListener('hashchange', () => { V.sheet = null; if (sheet.innerHTML) drawSheet(); draw(); });
M.hubStart();
S.subscribe(k => { if (view() !== 'live' && !(k === 'remote' && /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName))) { draw(); if (V.sheet && k === 'local') drawSheet(); } });
draw();
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && !/claude|usercontent/.test(location.host)) navigator.serviceWorker.register('sw.js').catch(() => {});
