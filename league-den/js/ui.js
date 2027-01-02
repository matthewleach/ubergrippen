// Small shared helpers
import { HOME } from './home.js';
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const num = n => Math.round(n).toLocaleString('en-US');
const f = o => { const d = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', ...o }); return ts => d.format(ts); };
export const fDay = f({ weekday: 'short', month: 'short', day: 'numeric' }), fDate = f({ month: 'short', day: 'numeric' }), fTime = f({ hour: 'numeric', minute: '2-digit' }), fWd = f({ weekday: 'long' });
export const ago = (ts, now) => { const m = Math.max(0, Math.round((now - ts) / 6e4)); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' hr ago' : m < 2880 ? 'yesterday' : Math.floor(m / 1440) + ' days ago'; };
export const when = (ts, now) => { const a = Math.floor(ts / 864e5), b = Math.floor(now / 864e5); return (a === b ? 'Tonight' : a === b + 1 ? 'Tomorrow' : fDay(ts)) + ', ' + fTime(ts); };
export const slot = s => { const [d, t] = s.split('-'); return ({ Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday', Sun: 'Sunday' })[d] + (t === 'eve' ? ' evening' : ' daytime'); };
export const slotS = s => s.replace('-eve', ' eve').replace('-day', ' day');
// Each crag has its own league (js/home.js says which one this is), so everyone and everything here is at one crag
export const LOC = { [HOME]: HOME === 'D' ? 'Denver' : 'Castle Rock' };
export const list = a => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' & ' + a.at(-1));
export const pl = (n, one, many) => `${num(n)} ${n === 1 ? one : many || one + 's'}`;
export const ord = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
export const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
export const crag = () => HOME;
// Demo controls are for My Apps Admins only. The league admin dashboard is for all crag staff (assets/demo/demo-access.js).
export const demoOK = () => !!(window.UGDEMO_ADMIN && window.UGDEMO_ADMIN());
// The person signed in to My Apps, and whether they're in the league. Staff see the app through a sample climber.
export const hub = () => { const a = window.UG_ACCOUNT ? window.UG_ACCOUNT() : null; return { on: !!window.UG_ACCOUNT, a, x: a ? window.UG_ACCESS(HOME === 'D' ? 'league-den' : 'league') : { ok: false, state: 'signedout' }, crew: !!a && window.UG_ACCESS_RULE.STAFF.includes(a.type) || demoOK() }; };
export const staffOK = () => !!(window.UGDEMO_STAFF && window.UGDEMO_STAFF());
export function toast(text, kind = '') { const t = document.createElement('div'); t.className = 'toast ' + kind; t.setAttribute('role', 'status'); t.textContent = text; const box = document.getElementById('toasts'); while (box.children.length > 1) box.firstChild.remove(); box.append(t); setTimeout(() => t.remove(), 3800); }
// A brushed-gold ring (assets/gold-ring.webp is the metal). The app draws only as much of it as is left.
let ringNo = 0;
export const ring = (v, max, big, small, cls = '') => {
  const p = Math.max(0, Math.min(1, v / max)), c = 2 * Math.PI * 52, id = 'rg' + ++ringNo;
  const arc = (stroke, w, y = 0) => `<circle cx="60" cy="${60 + y}" r="52" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-dasharray="${c * p} ${c}" transform="rotate(-90 60 ${60 + y})"/>`;
  return `<div class="ring ${cls}"><svg viewBox="0 0 120 120" aria-hidden="true"><defs><linearGradient id="${id}t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b808b"/><stop offset="1" stop-color="#1f6470"/></linearGradient><mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="120" height="120">${arc('#fff', 11)}</mask></defs><circle cx="60" cy="60.7" r="52" stroke="#0b4450" stroke-width="12"/><circle cx="60" cy="60" r="52" stroke="url(#${id}t)" stroke-width="11.6"/>${p ? `<g class="v">${arc('#a85c06', 12, 0.8)}${arc('#ffd557', 12)}<image href="assets/gold-ring.webp" x="0" y="0" width="120" height="120" mask="url(#${id})"/></g>` : ''}</svg><div><b>${big}</b><span>${small}</span></div></div>`;
};
export const bar = (v, max, c) => `<i class="bar" style="--p:${Math.min(100, (v / max) * 100)}%${c ? ';--c:' + c : ''}"></i>`;
export const move = d => (d > 0 ? `<span class="mv up" aria-label="Up ${d}">▲ ${d}</span>` : d < 0 ? `<span class="mv dn" aria-label="Down ${-d}">▼ ${-d}</span>` : '<span class="mv" aria-label="No change">–</span>');
