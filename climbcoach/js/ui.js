/* Small UI helpers shared by the climber app and the staff console. */
(function (root) {
  'use strict';
  const esc = root.CJ.MD.esc;
  const P = {
    thumbup: 'M7 21H4a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1h3M7 11v10h9.6a2 2 0 0 0 2-1.6l1.4-7A2 2 0 0 0 18 10h-5V5.5A2.5 2.5 0 0 0 10.5 3z', thumbdown: 'M17 3h3a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1h-3M17 13V3H7.4a2 2 0 0 0-2 1.6L4 11.6A2 2 0 0 0 6 14h5v4.5a2.5 2.5 0 0 0 2.5 2.5z',
    home: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z', book: 'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 21V5M8 7h7',
    plus: 'M12 5v14M5 12h14', chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2', award: 'M12 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM8.5 14 7 22l5-3 5 3-1.5-8',
    user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0', close: 'M6 6l12 12M18 6 6 18', back: 'M15 18l-6-6 6-6', next: 'M9 18l6-6-6-6',
    peak: 'M3 20 9.5 8l4 6 2.5-4 5 10z M8 11.5l1.5 1.5 1.5-1.5', calendar: 'M4 6h16v14H4zM4 10h16M9 3v4M15 3v4', check: 'M5 12.5l4.5 4.5L19 7',
    foot: 'M8 3c2 0 3 2 3 5s-1 5-1 8-1 5-3 5-3-2-3-4 1-4 1-7 1-7 3-7zM15 6a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM18 9a1.2 1.2 0 1 0 0-2.4A1.2 1.2 0 0 0 18 9z',
    hand: 'M7 11V5a1.5 1.5 0 0 1 3 0v5M10 10V3.5a1.5 1.5 0 0 1 3 0V10M13 10V4.5a1.5 1.5 0 0 1 3 0V11M16 11V7a1.5 1.5 0 0 1 3 0v7a7 7 0 0 1-7 7c-3 0-5-2-6.5-4L3 14a1.5 1.5 0 0 1 2.5-1.6L7 14',
    balance: 'M12 3v18M5 21h14M4 9h16M4 9l-2 5a2 2 0 0 0 4 0zM20 9l-2 5a2 2 0 0 0 4 0z', breath: 'M3 8h11a3 3 0 1 0-3-3M3 12h15a3 3 0 1 1-3 3M3 16h7',
    eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', wave: 'M2 12c3-5 5-5 8 0s5 5 8 0 3-3 4-2',
    puzzle: 'M4 7h4a2 2 0 1 1 4 0h4v4a2 2 0 1 1 0 4v4h-4a2 2 0 1 0-4 0H4v-4a2 2 0 1 0 0-4z', compass: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM15.5 8.5l-2 5-5 2 2-5z',
    lotus: 'M12 20c-4 0-8-2-9-6 3 0 6 1 9 4 3-3 6-4 9-4-1 4-5 6-9 6zM12 18c-2-3-2-8 0-12 2 4 2 9 0 12z', moon: 'M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z',
    return: 'M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3', circle: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v10M7 12h10', flag: 'M5 21V4M5 4h12l-2 4 2 4H5',
    medal: 'M12 21a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM8 9 5 3h4l3 5 3-5h4l-3 6M12 13v4', star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z',
    lock: 'M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4', clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2', edit: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4',
    trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13', sun: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 1v2M12 21v2M4 4l1.5 1.5M18.5 18.5 20 20M1 12h2M21 12h2M4 20l1.5-1.5M18.5 5.5 20 4',
    dumbbell: 'M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12', flame: 'M12 22c4 0 7-3 7-7 0-4-3-6-4-10-2 2-3 4-3 6-1-1-2-2-2-4-2 2-5 5-5 8 0 4 3 7 7 7zM12 22c-2 0-3-1.5-3-3.5S11 15 12 13c1 2 3 3.5 3 5.5S14 22 12 22z',
    target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM12 12.6a.6.6 0 1 0 0-1.2.6.6 0 0 0 0 1.2z', calplus: 'M4 6h16v14H4zM4 10h16M9 3v4M15 3v4M12 12.5v5M9.5 15h5', bookopen: 'M2 5.5c3.5-1.5 7-1 10 1.5 3-2.5 6.5-3 10-1.5V19c-3.5-1.5-7-1-10 1.5C9 18 5.5 17.5 2 19zM12 7v13.5',
    help: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.6 9.3a2.5 2.5 0 1 1 3.6 2.3c-.8.4-1.2 1-1.2 1.9v.5M12 17h.01', send: 'M4 12l16-8-6 16-3-7z', chevdown: 'M6 9l6 6 6-6',
    play: 'M6 4l14 8-14 8z', pause: 'M7 4h3v16H7zM14 4h3v16h-3z', shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z', gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z'
  };
  const iconPath = (n) => P[n] || P.star;
  const icon = (n, label) => `<svg class="i" viewBox="0 0 24 24" ${label ? `role="img" aria-label="${esc(label)}"` : 'aria-hidden="true"'}><path d="${P[n] || P.star}"/></svg>`;

  const layer = () => document.getElementById('layer');
  let onClose = null;
  function sheet(title, html, opts = {}) {
    layer().innerHTML = `<div class="sheet-bg" data-act="sheet-bg"><div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="sheet-head"><h2>${esc(title)}</h2><button class="icon-btn" data-act="close-sheet" aria-label="Close">${icon('close')}</button></div><div id="sheet-body">${html}</div></div></div>`;
    onClose = opts.onClose || null;
    const f = layer().querySelector('.sheet [autofocus], .sheet button:not([data-act=close-sheet])'); if (f) setTimeout(() => f.focus(), 30);
  }
  function setSheet(html) { const b = document.getElementById('sheet-body'); if (b) b.innerHTML = html; }
  function closeSheet() { layer().innerHTML = ''; const cb = onClose; onClose = null; if (cb) cb(); }
  function confirmDialog(title, text, okLabel, onOk, danger) {
    sheet(title, `<p>${esc(text)}</p><div class="row"><button class="btn ${danger ? 'accent' : ''}" id="cfm-ok">${esc(okLabel)}</button><button class="btn ghost" data-act="close-sheet">Cancel</button></div>`);
    document.getElementById('cfm-ok').onclick = () => { closeSheet(); onOk(); };
  }
  function copyDialog(title, text, note) {
    sheet(title, `${note ? `<p class="muted small">${esc(note)}</p>` : ''}<textarea class="t" id="copy-area" style="min-height:240px;font-size:13px" readonly>${esc(text)}</textarea><div class="row" style="margin-top:12px"><button class="btn" id="copy-btn">Copy</button></div>`);
    document.getElementById('copy-btn').onclick = async () => { try { await navigator.clipboard.writeText(text); toast('Copied'); } catch (e) { const a = document.getElementById('copy-area'); a.select(); toast('Select all and copy'); } };
  }
  let tt;
  function toast(msg) { let t = document.querySelector('.toast'); if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); } t.textContent = msg; clearTimeout(tt); tt = setTimeout(() => t.remove(), 3200); }

  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const fmtDate = (d, withYear) => { if (!d) return ''; const [y, m, dd] = d.split('-').map(Number); return `${MONTHS[m - 1]} ${dd}${withYear ? ', ' + y : ''}`; };
  const weekday = (d) => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(d + 'T12:00:00').getDay()];
  const plural = (n, w, p) => `${n} ${n === 1 ? w : (p || w + 's')}`;
  const bar = (have, need, cls = '') => `<div class="bar ${cls}" role="progressbar" aria-valuemin="0" aria-valuemax="${need}" aria-valuenow="${Math.min(have, need)}"><i style="width:${need ? Math.min(100, Math.round(have / need * 100)) : 0}%"></i></div>`;
  const pressed = (on) => `aria-pressed="${on ? 'true' : 'false'}"`;

  // Global delegated click handling: elements with data-act="name" call handlers[name](el, event).
  const handlers = {};
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]'); if (!el) return;
    const act = el.dataset.act;
    if (act === 'sheet-bg' && e.target !== el) return;
    if (act === 'close-sheet' || act === 'sheet-bg') { closeSheet(); return; }
    if (handlers[act]) { e.preventDefault(); handlers[act](el, e); }
  });
  // Selects and other inputs use data-chg="name" so their handler runs on change, not on click.
  document.addEventListener('change', (e) => { const el = e.target.closest && e.target.closest('[data-chg]'); if (el && handlers[el.dataset.chg]) handlers[el.dataset.chg](el, e); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && layer().innerHTML) closeSheet(); });

  /* Place words: text can say {{place}} / {{Place}} and each facility decides the word. Übergrippen is a "crag";
     other facilities are "gyms" (gyms.json → placeTerm). Replaced in what's shown on screen, never inside editors. */
  let placeTerm = 'gym';
  const PLACE_RE = /\{\{(place|Place|PLACE)\}\}/g;
  const placeText = (t) => String(t).replace(PLACE_RE, (_, w) => w === 'PLACE' ? placeTerm.toUpperCase() : w === 'Place' ? placeTerm[0].toUpperCase() + placeTerm.slice(1) : placeTerm);
  const PLACE_ATTRS = ['aria-label', 'placeholder', 'title', 'alt'];
  function fixPlace(node) {
    if (!node) return;
    if (node.nodeType === 3) { if (node.nodeValue.includes('{{') && !(node.parentElement && node.parentElement.closest('.rte, textarea, [data-raw]'))) node.nodeValue = placeText(node.nodeValue); return; }
    if (node.nodeType !== 1 || node.closest('.rte, [data-raw]')) return;
    PLACE_ATTRS.forEach(a => { const v = node.getAttribute(a); if (v && v.includes('{{')) node.setAttribute(a, placeText(v)); });
    const w = document.createTreeWalker(node, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT); let n;
    while ((n = w.nextNode())) { if (n.nodeType === 1) { if (n.matches('.rte, textarea, [data-raw]')) continue; PLACE_ATTRS.forEach(a => { const v = n.getAttribute(a); if (v && v.includes('{{')) n.setAttribute(a, placeText(v)); }); } else if (n.nodeValue.includes('{{') && !n.parentElement.closest('.rte, textarea, [data-raw]')) n.nodeValue = placeText(n.nodeValue); }
  }
  if (typeof MutationObserver !== 'undefined') new MutationObserver(ms => ms.forEach(m => { if (m.type === 'characterData') fixPlace(m.target); else m.addedNodes.forEach(fixPlace); })).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  function setPlace(term) { placeTerm = term || 'gym'; fixPlace(document.body); }

  root.CJ.UI = { esc, icon, iconPath, sheet, setSheet, closeSheet, confirmDialog, copyDialog, toast, fmtDate, weekday, plural, bar, pressed, handlers, setPlace, placeText };
})(window);
