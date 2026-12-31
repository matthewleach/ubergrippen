// Original illustrated artwork: portraits, "photos", badges, emblems, icons, QR codes.
import { esc } from './ui.js';
const SK = ['#F6D3B8', '#EBB990', '#D79B6E', '#B97A4E', '#8D5A3A', '#6A4029'], HC = ['#2A1D18', '#4A2F22', '#7A4A2A', '#B5793A', '#D9B26A', '#A33B20', '#1B1B22', '#8C8C90'];
const SH = ['#DB6F1F', '#00586F', '#ECAA20', '#2F7F93', '#E4572E', '#5B7F95', '#7FB069', '#B0578D'], BG = ['#0E6F88', '#F3C566', '#E98F4C', '#2B8CA3', '#C9D6DA', '#F0B79A', '#16495A', '#F7DDA4'];

// Head and shoulders in a 100 x 100 box
export function bust(u, open) {
  const L = u.look || [0, 0, 0, 0, 0, 0], sk = SK[L[0] % SK.length], hc = HC[L[1] % HC.length], sh = SH[L[2] % SH.length], hs = L[3] % 9, x = L[4] % 7, dark = 'rgba(0,0,0,.13)';
  const back = { 1: `<path d="M27 46q-4 30 2 42h42q6-12 2-42z" fill="${hc}"/>`, 2: `<path d="M26 44q-7 18-1 30 7 6 11 0V44zM74 44q7 18 1 30-7 6-11 0V44z" fill="${hc}"/>`, 5: `<circle cx="50" cy="13" r="10" fill="${hc}"/>`, 7: `<circle cx="50" cy="38" r="30" fill="${hc}"/>`, 8: `<path d="M68 30q20 6 14 34-4 8-9 2 3-20-9-26z" fill="${hc}"/>` }[hs] || '';
  const top = {
    0: `<path d="M27 42q-3-26 23-26t23 26q-5-12-13-13-14 5-26 0-5 4-7 13z"/>`, 1: `<path d="M26 50q-3-34 24-34t24 34q-3-15-15-21-14 11-29 8-3 5-4 13z"/>`, 2: `<path d="M26 50q-2-34 24-34t24 34q-4-17-24-21-20 4-24 21z"/>`,
    3: `<path d="M27 40q0-24 23-24t23 24q-4-9-8-10H35q-5 2-8 10z"/>`, 4: `<path d="M28 41q-4-22 12-24 10-8 24 0 12 5 8 24-3-10-9-12-15 2-22-3-8 3-13 15z"/>`, 5: `<path d="M27 43q-2-26 23-26t23 26q-6-15-23-15t-23 15z"/>`,
    6: '', 7: `<path d="M28 42q0-22 22-22t22 22q-7-12-22-12t-22 12z"/>`, 8: `<path d="M27 43q-2-27 23-27t23 27q-8-14-23-14t-23 14z"/>` }[hs];
  const extra = x === 1 ? `<g fill="none" stroke="#1c2b30" stroke-width="2"><circle cx="41" cy="46" r="7"/><circle cx="59" cy="46" r="7"/><path d="M48 45h4"/></g>` : x === 2 ? `<path d="M31 53q2 23 19 23t19-23q-4 9-10 8-9-4-18 0-6 1-10-8z" fill="${hc}"/>` : x === 3 ? `<path d="M25 37q0-24 25-24t25 24z" fill="${SH[(L[2] + 2) % 8]}"/><path d="M24 33h52v8H24z" fill="${SH[(L[2] + 2) % 8]}"/><path d="M24 33h52v8H24z" fill="${dark}"/>` : x === 4 ? `<path d="M26 35q24-9 48 0v5q-24-9-48 0z" fill="${SH[(L[2] + 3) % 8]}"/>` : '';
  return `${back}<path d="M14 100q1-22 24-26h24q23 4 24 26z" fill="${sh}"/><path d="M62 74q23 4 24 26H64q4-12-2-26z" fill="${dark}"/><path d="M41 62h18v13q-9 9-18 0z" fill="${sk}"/><path d="M41 67q9 8 18 0v3q-9 9-18 0z" fill="${dark}"/><circle cx="28" cy="47" r="5" fill="${sk}"/><circle cx="72" cy="47" r="5" fill="${sk}"/><path d="M29 38q0-20 21-20t21 20v9q0 23-21 23T29 47z" fill="${sk}"/><g fill="${hc}">${top}</g><g fill="#1c2226"><ellipse cx="41" cy="46" rx="2.5" ry="3"/><ellipse cx="59" cy="46" rx="2.5" ry="3"/></g><path d="M36 39q5-3 9 0M55 39q4-3 9 0" stroke="${hs === 6 ? '#3b2a20' : hc}" stroke-width="2.2" fill="none" stroke-linecap="round"/>${x === 2 ? extra : ''}${open || L[5] % 3 ? `<path d="M41 56q9 ${open ? 12 : 9} 18 0z" fill="#fff" stroke="#7a2f26" stroke-width="1.4" stroke-linejoin="round"/>` : `<path d="M42 57q8 6 16 0" stroke="#7a2f26" stroke-width="2.2" fill="none" stroke-linecap="round"/>`}<g fill="#e0593b" opacity=".18"><circle cx="35" cy="54" r="4.5"/><circle cx="65" cy="54" r="4.5"/></g>${x === 2 ? '' : extra}`;
}
export function avatar(u, cls = '') {
  if (!u) return `<span class="av ${cls} ghost" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg></span>`;
  return `<span class="av ${cls}" title="${esc(u.dn)}">${u.pic ? `<img src="${esc((cls !== 'hero' && u.pth) || u.pic)}" alt="${esc(u.dn)}">` : `<svg viewBox="0 0 100 100" role="img" aria-label="${esc(u.dn)}"><rect width="100" height="100" fill="${BG[(u.look?.[5] || 0) % BG.length]}"/>${bust(u)}</svg>`}</span>`;
}

const HOLD = ['#DB6F1F', '#ECAA20', '#E4572E', '#3FA7B8', '#7FB069', '#F5F1E6', '#B0578D'];
const blob = (x, y, r, c, k) => `<g transform="translate(${x} ${y}) rotate(${k * 47})"><path d="M${-r} 0q0-${r} ${r * 0.9}-${r * 0.8}t${r * 1.1} ${r * 0.7}q0 ${r}-${r} ${r}T${-r} 0z" fill="${c}"/><circle r="${r * 0.18}" fill="rgba(0,0,0,.35)"/></g>`;
export function photoSVG(p, users) {
  const v = p.v || 0, n = p.ids.length, W = 400, H = 300, yoga = p.scene === 'yoga', top = p.scene === 'top';
  const wall = [['#C7D3D3', '#AFBFC0'], ['#E4D5BC', '#D2BF9F'], ['#8FB0B5', '#769CA2'], ['#D9C1A8', '#C6A98B']][v % 4];
  let bg;
  if (yoga) bg = `<rect width="400" height="300" fill="#F2DFBE"/><rect y="215" width="400" height="85" fill="#B9824F"/><g fill="#CFE6E8"><rect x="30" y="35" width="90" height="120" rx="45"/><rect x="155" y="35" width="90" height="120" rx="45"/><rect x="280" y="35" width="90" height="120" rx="45"/></g><g stroke="#A66F3E" stroke-width="2"><path d="M0 240h400M0 270h400"/></g><path d="M352 215q-8-50 14-70 10 34-4 70z" fill="#5E8D5A"/><path d="M362 215q14-40 32-46 0 32-26 46z" fill="#79A773"/>`;
  else {
    bg = `<rect width="400" height="300" fill="${wall[0]}"/><path d="${['M0 0h150L90 300H0z', 'M400 0H240l70 300h90z', 'M120 0h160l-40 300H150z', 'M0 0h230L140 170 0 210z'][v % 4]}" fill="${wall[1]}"/>`;
    if (top) bg += `<rect width="400" height="46" fill="#23343a"/><g stroke="#E7ECEC" stroke-width="5"><path d="M130 46v254M285 46v254" opacity=".85"/></g><g fill="#ECAA20"><circle cx="130" cy="46" r="10"/><circle cx="285" cy="46" r="10"/></g>`; else bg += `<path d="M${90 + (v * 31) % 220} 0q18 150-6 300" stroke="#F7F3E8" stroke-width="5" fill="none" opacity=".9"/>`;
    for (let i = 0; i < 19; i++) bg += blob(18 + (i * 83 + v * 29) % 372, 24 + (i * 57 + v * 17) % 225, 9 + ((i * 7 + v) % 5) * 3, HOLD[(i + v) % HOLD.length], i + v);
  }
  const sz = n > 3 ? 165 : n === 3 ? 195 : 235, step = n > 1 ? (W - sz * 0.92) / (n - 1) * (n === 2 ? 0.72 : 1) : 0, x0 = (W - (step * (n - 1) + sz)) / 2;
  const who = p.ids.map((id, i) => { const u = users[id]; if (!u) return ''; const y = H - sz + (n > 2 && i % 2 ? -26 : 4); return [i % 2 && n > 2 ? 0 : 1, `<g transform="translate(${x0 + i * step} ${y}) rotate(${n === 2 ? (i ? -5 : 5) : 0} ${sz / 2} ${sz}) scale(${sz / 100})">${bust(u, true)}</g>`]; }).filter(Boolean).sort((a, b) => a[0] - b[0]).map(a => a[1]).join('');
  return `<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Demo illustration: ${esc(p.ids.map(i => users[i]?.dn).join(', '))}">${bg}${who}<rect width="400" height="300" fill="#DB6F1F" opacity=".05"/></svg>`;
}
// Caption styles for marketing. Each returns a PNG address, 1080 x 1350 (portrait social size).
export const CAPS = [['bold', 'Bold'], ['tape', 'Instant photo'], ['split', 'Headline']];
// Marketing graphic made of totals only: no names, no photos.
export async function statArt(title, sub, rows) {
  await Promise.all(['900 100px Archivo', '700 40px Archivo'].map(f => document.fonts.load(f)));
  const W = 1080, H = 1350, c = document.createElement('canvas'), x = c.getContext('2d'); c.width = W; c.height = H; const logo = new Image(); logo.src = 'assets/ubergrippen-logo-light.png'; await logo.decode().catch(() => {});
  x.fillStyle = '#00586F'; x.fillRect(0, 0, W, H); x.fillStyle = '#DB6F1F'; x.beginPath(); x.moveTo(0, 0); x.lineTo(W, 0); x.lineTo(W, 300); x.lineTo(0, 390); x.fill();
  const st = v => { if ('fontStretch' in x) x.fontStretch = v; }, fit = (t, w, z) => { do { x.font = `900 ${z}px Archivo`; z -= 4; } while (x.measureText(t).width > w && z > 30); };
  x.fillStyle = '#071a20'; st('extra-condensed'); fit(title, W - 140, 170); x.fillText(title, 70, 200); st('normal'); x.font = '700 40px Archivo'; x.fillText(sub, 74, 268);
  rows.forEach(([n, l], i) => { const y = 560 + i * 195; x.fillStyle = '#ECAA20'; st('extra-condensed'); x.font = '900 170px Archivo'; const t = Number(n).toLocaleString('en-US'); x.fillText(t, 70, y); const w = x.measureText(t).width; st('normal'); x.fillStyle = '#fff'; x.font = '700 48px Archivo'; x.fillText(l, 100 + w, y - 6); });
  logo.naturalWidth && x.drawImage(logo, 70, H - 125, 370, 72); return c.toDataURL('image/jpeg', 0.92);
}
export async function captionArt(p, users, style) {
  await Promise.all(['900 100px Archivo', '700 40px Archivo'].map(f => document.fonts.load(f)));
  const load = async src => { const i = new Image(); i.src = src; await i.decode(); return i; }, W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'), im = await load(p.src || 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(photoSVG(p, users).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1200" '))), logo = await load('assets/ubergrippen-logo-light.png').catch(() => null), icon = await load('assets/ubergrippen-icon.png').catch(() => null);
  const cover = (a, b, w, h) => { const k = Math.max(w / im.width, h / im.height); x.save(); x.beginPath(); x.rect(a, b, w, h); x.clip(); x.drawImage(im, a + (w - im.width * k) / 2, b + (h - im.height * k) / 2, im.width * k, im.height * k); x.restore(); };
  if ('fontStretch' in x) x.fontStretch = 'extra-condensed';
  // biggest size where the caption fits the box
  const fit = (t, w, h, max) => { for (let z = max; z > 40; z -= 4) { x.font = `900 ${z}px Archivo`; const L = []; let l = ''; for (const q of t.split(/\s+/)) { const n = l ? l + ' ' + q : q; if (x.measureText(n).width > w && l) { L.push(l); l = q; } else l = n; } L.push(l); if (L.length * z * 0.98 <= h && L.every(a => x.measureText(a).width <= w)) return { z, L }; } return { z: 40, L: [t] }; };
  const say = ({ z, L }, a, b) => { x.font = `900 ${z}px Archivo`; L.forEach((t, i) => x.fillText(t, a, b + i * z * 0.98)); }, cap = p.cap || 'Climb. Connect. Grow.';
  if (style === 'bold') {
    cover(0, 0, W, H); const g = x.createLinearGradient(0, H * 0.4, 0, H); g.addColorStop(0, 'rgba(7,26,32,0)'); g.addColorStop(0.55, 'rgba(7,26,32,.82)'); g.addColorStop(1, 'rgba(7,26,32,.96)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    const f = fit(cap, W - 140, 400, 190); x.fillStyle = '#fff'; say(f, 70, H - 170 - (f.L.length - 1) * f.z * 0.98); x.fillStyle = '#ECAA20'; x.fillRect(70, H - 128, 150, 12); logo && x.drawImage(logo, W - 390, H - 122, 320, 62);
  } else if (style === 'tape') {
    x.fillStyle = '#00586F'; x.fillRect(0, 0, W, H); x.fillStyle = '#ECAA20'; x.beginPath(); x.moveTo(0, 0); x.lineTo(W, 0); x.lineTo(W, 300); x.lineTo(0, 620); x.fill();
    x.save(); x.translate(W / 2, 590); x.rotate(-0.045); x.shadowColor = 'rgba(0,14,20,.45)'; x.shadowBlur = 46; x.shadowOffsetY = 22; x.fillStyle = '#FBF8F1'; x.fillRect(-440, -480, 880, 1010); x.shadowColor = 'transparent'; cover(-400, -440, 800, 640);
    const f = fit(cap, 780, 250, 130), top = 200 + (330 - f.L.length * f.z * 0.98) / 2 + f.z * 0.8; x.fillStyle = '#071a20'; x.textAlign = 'center'; say(f, 0, top); x.restore(); x.textAlign = 'left'; logo && x.drawImage(logo, (W - 400) / 2, H - 135, 400, 78);
  } else {
    cover(0, 0, W, 800); x.fillStyle = '#DB6F1F'; x.beginPath(); x.moveTo(0, 790); x.lineTo(W, 660); x.lineTo(W, H); x.lineTo(0, H); x.fill();
    const f = fit(cap, W - 140, 370, 200); x.fillStyle = '#071a20'; say(f, 70, 850 + f.z * 0.8); icon && x.drawImage(icon, 70, H - 122, 78, 78 * icon.height / icon.width); x.font = '700 38px Archivo'; if ('fontStretch' in x) x.fontStretch = 'normal'; x.fillText('Übergrippen Indoor Climbing Crag', 168, H - 70);
  }
  return c.toDataURL('image/jpeg', 0.92);
}
// big = the full-size copy. Feeds use the small one.
export const photo = (p, users, big) => (p.src ? `<img loading="lazy" src="${esc((!big && p.th) || p.src)}" alt="${esc(p.cap || 'Community photo')}">` : photoSVG(p, users));

const EM = ['M8 50 26 18l10 16 6-9 16 25z', 'M32 8l7 15 17 2-12 12 3 17-15-8-15 8 3-17L8 25l17-2z', 'M10 32a22 22 0 0144 0 22 22 0 01-44 0zm12 0a10 10 0 0020 0 10 10 0 00-20 0z', 'M36 6 14 36h14l-4 22 24-32H33z', 'M32 56C8 40 8 14 22 12q8 0 10 8 2-8 10-8c14 2 14 28-10 44z', 'M12 14h40v12q0 22-20 32-20-10-20-32z', 'M32 8q6 14 22 14-4 22-22 34Q14 44 10 22q16 0 22-14z', 'M14 46q-6-26 18-34 24 8 18 34-8-10-18-10T14 46z'];
export const emblem = (t, cls = '') => `<span class="em ${cls}" style="--c:${esc(t.color)}">${t.pic ? `<img src="${esc(t.pic)}" alt="">` : `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="${EM[t.emblem % 8]}" fill="currentColor" fill-rule="evenodd"/></svg>`}</span>`;
export const EMBLEMS = EM.length;

// Badge medallions: a hold-shaped coin with a small scene
const BA = {
  link: '<path d="M34 50a11 11 0 0111-11h7M66 50a11 11 0 01-11 11h-7M42 50h16" stroke="#fff" stroke-width="6" fill="none" stroke-linecap="round"/>', peak: '<path d="M24 66 44 32l9 15 6-8 17 27z" fill="#fff"/><path d="M44 32l9 15-6 5-4-5-5 4z" fill="#ECAA20"/>',
  five: '<text x="50" y="64" text-anchor="middle" font-size="42" font-weight="900" fill="#fff" font-family="Archivo,sans-serif">5</text>', ten: '<text x="50" y="63" text-anchor="middle" font-size="36" font-weight="900" fill="#fff" font-family="Archivo,sans-serif">10</text>',
  eight: '<text x="50" y="64" text-anchor="middle" font-size="42" font-weight="900" fill="#fff" font-family="Archivo,sans-serif">8</text>',
  cam: '<path d="M27 40h10l4-7h18l4 7h10v28H27z" fill="#fff"/><circle cx="50" cy="53" r="9" fill="#071a20"/><circle cx="50" cy="53" r="4" fill="#ECAA20"/>',
  butterfly: '<path d="M50 50q-6-24-24-20-4 18 14 22-12 4-8 16 14 4 18-12 4 16 18 12 4-12-8-16 18-4 14-22-18-4-24 20z" fill="#fff"/><path d="M50 36v32" stroke="#071a20" stroke-width="4" stroke-linecap="round"/>', rope: '<g fill="none" stroke="#fff" stroke-width="5"><circle cx="42" cy="46" r="13"/><circle cx="58" cy="46" r="13"/><path d="M50 58v14" stroke-linecap="round"/></g>',
  hand: '<path d="M30 60V46l8-4v-9a4 4 0 018 0v7l2-12a4 4 0 018 1v11l3-8a4 4 0 017 2l-3 20q-3 14-17 14-10 0-16-8z" fill="#fff"/>', lotus: '<path d="M50 30q10 14 0 32-10-18 0-32zM30 42q14 2 18 20-18 0-18-20zM70 42q-14 2-18 20 18 0 18-20z" fill="#fff"/><path d="M30 70h40" stroke="#fff" stroke-width="4" stroke-linecap="round"/>',
  bell: '<path d="M38 44a12 12 0 1124 0l6 14q2 12-10 12H42q-12 0-10-12z" fill="#fff"/><circle cx="50" cy="42" r="5.5" fill="#071a20"/>', three: '<g fill="#fff"><circle cx="50" cy="36" r="10"/><circle cx="37" cy="58" r="10"/><circle cx="63" cy="58" r="10"/></g>',
  shoe: '<path d="M28 60q2-20 6-28l14 4q2 12 14 16 14 4 12 12-22 6-46-4z" fill="#fff"/><path d="M28 60q24 10 46 4v5H29z" fill="#071a20"/>', heart: '<path d="M50 70C24 54 26 32 38 32q9 0 12 9 3-9 12-9c12 0 14 22-12 38z" fill="#fff"/>',
  flag: '<path d="M36 28v44" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path d="M39 30l28 9-28 12z" fill="#fff"/>', mountain: '<path d="M20 68 42 30l12 20 7-9 19 27z" fill="#fff"/><path d="M20 74h60" stroke="#ECAA20" stroke-width="4"/>',
  five5: '<path d="M50 28l6 13 14 2-10 10 2 15-12-7-12 7 2-15-10-10 14-2z" fill="#fff"/>', sun: '<circle cx="50" cy="50" r="12" fill="#fff"/><g stroke="#fff" stroke-width="5" stroke-linecap="round"><path d="M50 26v5M50 69v5M26 50h5M69 50h5M33 33l4 4M63 63l4 4M67 33l-4 4M37 63l-4 4"/></g>',
};
const BC = ['#DB6F1F', '#00809F', '#C98A0C', '#B4472A', '#4A8A55', '#7A5BB0', '#1D6F8A', '#B0578D'];
export function badge(b, i = 0) {
  const c = b.got ? BC[i % BC.length] : '#3b5560';
  return `<svg class="badge ${b.got ? 'got' : ''}" viewBox="0 0 100 100" aria-hidden="true"><path d="M50 4q20 0 32 12 14 14 14 34t-14 34Q70 96 50 96T18 84Q4 70 4 50t14-34Q30 4 50 4z" fill="${b.got ? '#ECAA20' : '#54707b'}"/><circle cx="50" cy="50" r="39" fill="${c}"/><path d="M50 11a39 39 0 010 78z" fill="rgba(0,0,0,.14)"/><g ${b.got ? '' : 'opacity=".38"'}>${b.hidden && !b.got ? '<text x="50" y="64" text-anchor="middle" font-size="40" font-weight="900" fill="#fff" font-family="Archivo,sans-serif">?</text>' : BA[b.art]}</g></svg>`;
}

const I = {
  home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', climb: 'M3 20 10 6l4 7 2-3 5 10zM10 6V3l4 1.5L10 6', connect: 'M8 11a3 3 0 100-6 3 3 0 000 6zm8 0a3 3 0 100-6 3 3 0 000 6zM3 19c0-3 2-5 5-5 2 0 3 1 4 2 1-1 2-2 4-2 3 0 5 2 5 5', team: 'M12 3l8 3v6c0 5-3.5 7.5-8 9-4.5-1.5-8-4-8-9V6zM9 12l2 2 4-4', rank: 'M5 20v-7h4v7M10 20V5h4v15M15 20v-10h4v10M3 20h18',
  bell: 'M6 16V11a6 6 0 0112 0v5l2 2H4zM10 21h4', scan: 'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M4 12h16', hand: 'M7 13V7.500a1.5 1.5 0 013 0V11V5a1.5 1.5 0 013 0v6-5a1.5 1.5 0 013 0v6-3a1.5 1.5 0 013 0v6c0 4-3 6-6 6s-4-1-6-4l-3-5c0-1.5 2-2 3 0z', back: 'M15 5l-7 7 7 7', plus: 'M12 5v14M5 12h14', x: 'M6 6l12 12M18 6L6 18', check: 'M5 13l4 4L19 7', tv: 'M3 5h18v12H3zM9 21h6', cog: 'M12 9a3 3 0 100 6 3 3 0 000-6zM12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.600l2 2M16.4 16.400l2 2M18.4 5.600l-2 2M7.6 16.400l-2 2',
  cam: 'M4 8h4l1.5-2.500h5L16 8h4v11H4zM12 10a3.5 3.5 0 100 7 3.5 3.5 0 000-7z', cal: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4', search: 'M10.5 4a6.5 6.5 0 100 13 6.5 6.5 0 000-13zM15.5 15.500L20 20', next: 'M9 5l7 7-7 7', pause: 'M8 5v14M16 5v14', play: 'M7 5l12 7-12 7z', up: 'M12 19V5M6 11l6-6 6 6', down: 'M12 5v14M6 13l6 6 6-6', pin: 'M9 4h6l-1 6 4 4H6l4-4zM12 14v7', shop: 'M4 10l1.5-5h13L20 10M4 10v9h16v-9M4 10h16M9 19v-5h6v5', photo: 'M4 5h16v14H4zM4 16l5-5 4 4 3-2 4 4M15.5 9h.01', star: 'M12 4l2.5 5 5.5.8-4 4 1 5.5-5-2.7-5 2.7 1-5.5-4-4 5.5-.800z', flag: 'M6 21V4M6 5l12 3.500L6 13', more: 'M5 12h.01M12 12h.01M19 12h.01', user: 'M12 11a4 4 0 100-8 4 4 0 000 8zM4 21c0-4.5 3.5-7 8-7s8 2.5 8 7', yoga: 'M12 7a2 2 0 100-4 2 2 0 000 4zM12 8v6M12 10l-6 5M12 10l6 5M5 19q7-6 14 0z',
};
export const icon = (n, c = '') => `<svg class="ic ${c}" viewBox="0 0 24 24" aria-hidden="true"><path d="${I[n] || I.star}"/></svg>`;

export function qr(text, cls = '') { // vendor/qrcode.js (MIT)
  const q = window.qrcode(0, 'M'); q.addData(text); q.make(); const n = q.getModuleCount(); let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + 2} ${y + 2}h1v1h-1z`;
  return `<svg class="qr ${cls}" viewBox="0 0 ${n + 4} ${n + 4}" role="img" aria-label="QR code" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#071a20"/></svg>`;
}
