import { createClient } from '../assets/demo/supabase-esm.js';
import { SUPABASE_URL, SUPABASE_ANON_KEY, DEFAULT_COUNTRY_CODE, LOGIN_METHODS, OTP_LENGTH, GOOGLE_LOGIN, LOGIN_MODE, GYM_TIMEZONE, ALLOW_SIGNUP, SCHOOL_TOP_N } from './config.js';

const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  // PKCE keeps the Google sign-in return as ?code=… so it doesn't clash with the #/ page routes.
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' },
  db: { schema: 'juggerknot_den' },  // shared Übergrippen project
});

const $app = document.getElementById('app');
const $nav = document.getElementById('nav');
const $modal = document.getElementById('modal');
const state = { session: null, isAdmin: false };

// ---------------------------------------------------------------------------
// Category & score field definitions
// ---------------------------------------------------------------------------
const CATS = {
  elementary: { label: 'Elementary School', short: 'Elementary', grades: 'Grades K–5' },
  middle:     { label: 'Middle School',     short: 'Middle',     grades: 'Grades 6–8' },
  high:       { label: 'High School',       short: 'High',       grades: 'Grades 9–12' },
};
const CAT_ORDER = ['elementary', 'middle', 'high'];
// Gender groups for split results (as on the Denver scorecard): Woman, Man, Gender diverse.
const GENDER_ORDER = ['girls', 'boys', 'nonbinary'];
const GENDERS = { all: 'All', girls: 'Woman', boys: 'Man', nonbinary: 'Gender diverse', open: '—' };
const GENDER_LONG = { girls: 'Woman', boys: 'Man', nonbinary: 'Gender diverse', open: 'No gender set' };
const GENDER_CHOICES = [['Woman', 'Woman'], ['Man', 'Man'], ['Gender diverse', 'Gender diverse']];
function genderTabs(current, countFor, extra = '') {
  return `<div class="tabs sub">${['all', ...GENDER_ORDER].map((g) =>
    `<button data-gen="${g}" class="${g === current ? 'on' : ''}">${GENDERS[g]}<span class="count">${countFor(g)}</span></button>`).join('')}${extra}</div>`;
}
// Copy rows with "place" set to the place for the chosen view.
const placeView = (rows, gen) => rows.map((r) => ({ ...r, overall_place: r.place, place: gen === 'all' ? r.place : r.gender_place }));

const FIELDS = {
  // The app picks these from the scorecard: Elementary = best 3 routes;
  // Middle/High = best 2 routes + best 2 boulders + next-best climb.
  elementary: [
    { key: 'tr1', label: 'Route 1', short: 'R1', group: 'rope' },
    { key: 'tr2', label: 'Route 2', short: 'R2', group: 'rope' },
    { key: 'tr3', label: 'Route 3', short: 'R3', group: 'rope' },
  ],
  secondary: [
    { key: 'tr1', label: 'Route 1', short: 'R1', group: 'rope' },
    { key: 'tr2', label: 'Route 2', short: 'R2', group: 'rope' },
    { key: 'bo1', label: 'Boulder 1', short: 'B1', group: 'boulder' },
    { key: 'bo2', label: 'Boulder 2', short: 'B2', group: 'boulder' },
    { key: 'fifth', label: '5th climb', short: '5th', group: 'fifth' },
  ],
};
const ALL_SCORE_KEYS = ['tr1', 'tr2', 'tr3', 'tr4', 'tr5', 'bo1', 'bo2', 'fifth'];
const fieldsFor = (cat) => (cat === 'elementary' ? FIELDS.elementary : FIELDS.secondary);

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const qs = (sel, root = document) => root.querySelector(sel);
const qsa = (sel, root = document) => [...root.querySelectorAll(sel)];

function fmtDate(d, opts = { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }) {
  if (!d) return 'Date to be announced';
  const [y, m, dd] = d.split('-').map(Number);
  return new Date(y, m - 1, dd).toLocaleDateString(undefined, opts);
}
const ordSuffix = (n) => (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
// Score-entry window: opens/closes come from the database (entry_opens_at / entry_closes_at).
const EVENT_COLS = '*, entry_opens_at, entry_closes_at, results_visible';
function entryState(e) {
  if (e.locked) return 'locked';
  const now = Date.now();
  const o = e.entry_opens_at ? Date.parse(e.entry_opens_at) : null;
  const c = e.entry_closes_at ? Date.parse(e.entry_closes_at) : null;
  if (o && c && now >= o && now < c) return 'open';
  if (e.entry_open) return 'override';
  if (!o || now < o) return 'soon';
  return 'closed';
}
const entryIsOpen = (e) => ['open', 'override'].includes(entryState(e));
const fmtWhen = (t) => (t ? new Date(t).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: GYM_TIMEZONE || 'America/Denver' }) : '');
function entryLine(e) {
  const st = entryState(e);
  if (st === 'locked') return 'Locked';
  if (st === 'open') return `Score entry open until ${fmtWhen(e.entry_closes_at)}`;
  if (st === 'override') return 'Score entry open (opened by staff)';
  if (st === 'soon') return e.entry_opens_at ? `Score entry opens ${fmtWhen(e.entry_opens_at)}` : 'Score entry opens once the comp date is set';
  return `Score entry closed ${fmtWhen(e.entry_closes_at)}`;
}
// "3rd" → "3rd grade", "Kindergarten" stays as is
const gradeText = (label) => (/^\d/.test(String(label || '')) ? `${label} grade` : String(label || ''));
const shortDate = (d) => fmtDate(d, { month: 'short', day: 'numeric' });
const fmtTime = (t) => (t ? new Date(t).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '');
const fullName = (c) => `${c.first_name} ${c.last_name}`;
const schoolName = (c) => c.school?.name || c.school_name || c.school_other || c.school || '—';

function toast(msg, kind = 'ok') {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = `toast show ${kind}`;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => (t.className = 'toast'), 3200);
}
function errMsg(e) {
  const m = e?.message || String(e);
  if (/duplicate key.*climbers_unique/.test(m)) return 'This climber already has a profile for this season on your account.';
  if (/row-level security|permission denied/i.test(m)) return 'You don\'t have permission to do that.';
  return m;
}
function flash(msg) { sessionStorage.setItem('jk_flash', msg); }
function takeFlash() { const m = sessionStorage.getItem('jk_flash'); sessionStorage.removeItem('jk_flash'); return m; }
function go(hash) { if (location.hash === hash) render(); else location.hash = hash; }
function view(html) { $app.innerHTML = html; window.scrollTo(0, 0); }
async function q(promise) {
  const { data, error } = await promise;
  if (error) throw error;
  return data;
}

function normalizePhone(raw) {
  const s = String(raw || '').trim();
  const digits = s.replace(/\D/g, '');
  if (s.startsWith('+') && digits.length >= 8) return '+' + digits;
  if (digits.length === 10) return '+' + DEFAULT_COUNTRY_CODE + digits;
  if (digits.length === 11 && digits.startsWith(DEFAULT_COUNTRY_CODE)) return '+' + digits;
  return null;
}
function prettyPhone(e164) {
  const d = e164.replace(/\D/g, '');
  if (d.length === 11 && d[0] === '1') return `(${d.slice(1, 4)}) ${d.slice(4, 7)}-${d.slice(7)}`;
  return e164;
}

function badge(cat) { return `<span class="badge ${cat}">${esc(CATS[cat]?.short || cat)}</span>`; }

// " z3" / " zone" for Mod RP climbs that weren't fully topped (from the scorecard).
const zoneSuffix = (s, disc, n) => {
  const v = n ? s?.card?.[disc]?.[n] : null;
  return typeof v === 'number' && v < 5 ? ` z${v}` : v === 'zone' ? ' zone' : '';
};
const fv = (s, k) => {
  const disc = slotDisc(k, s.fifth_source), n = s[k + '_route'];
  const tag = routeTag(disc, n);
  return `${tag ? tag + zoneSuffix(s, disc, n) : s[k]}${s[k + '_flash'] ? '<b class="fl">F</b>' : ''}`;
};
function scoreSummary(s, cat) {
  if (!s || s.total == null) return '';
  const bonus = (s.flash_points ? ` &nbsp;|&nbsp; Flash +${s.flash_points}` : '')
    + (s.avg_monthly_place != null ? ` &nbsp;|&nbsp; Avg monthly place ${Number(s.avg_monthly_place).toFixed(1)}` : '');
  if (cat === 'elementary') return `${['tr1', 'tr2', 'tr3'].map((k) => fv(s, k)).join(' · ')}${bonus}`;
  return `${fv(s, 'tr1')} · ${fv(s, 'tr2')} &nbsp;|&nbsp; ${fv(s, 'bo1')} · ${fv(s, 'bo2')} &nbsp;|&nbsp; 5th ${fv(s, 'fifth')}${bonus}`;
}
const flashedList = (s, cat) => fieldsFor(cat).filter((f) => s[f.key + '_flash']).map((f) => f.short).join(', ');

// In-app confirm/prompt dialog (works on phones and inside embedded frames).
function askConfirm(message, { ok = 'OK', danger = false, input = null } = {}) {
  return new Promise((resolve) => {
    let d = document.getElementById('confirmdlg');
    if (!d) { d = document.createElement('dialog'); d.id = 'confirmdlg'; d.className = 'modal'; document.body.appendChild(d); }
    d.innerHTML = `<form method="dialog"><div class="mbody"><p style="white-space:pre-line;margin:0">${esc(message)}</p>
      ${input ? `<input id="cdinput" type="text" style="margin-top:12px" placeholder="${esc(input)}" autocomplete="off">` : ''}</div>
      <div class="mfoot"><button class="btn ${danger ? 'danger' : 'accent'}" value="ok">${esc(ok)}</button>
      <button class="btn ghost" value="cancel" formnovalidate>Cancel</button></div></form>`;
    d.onclose = () => resolve(d.returnValue === 'ok' ? (input ? qs('#cdinput', d).value : true) : (input ? null : false));
    d.returnValue = '';
    d.showModal();
    (qs('#cdinput', d) || qs('button', d)).focus();
  });
}

// Show text with a Copy button (used where file downloads aren't allowed, e.g. the demo).
function showTextModal(title, text, note = '') {
  $modal.innerHTML = `<div class="mbody"><h2>${esc(title)}</h2>${note ? `<p class="small muted">${esc(note)}</p>` : ''}
    <textarea readonly style="width:100%;height:50vh;font:12px ui-monospace,monospace;padding:10px;border-radius:10px;border:1.5px solid var(--line)">${esc(text)}</textarea></div>
    <div class="mfoot"><button class="btn accent" id="copytxt">Copy</button><button class="btn ghost" id="closetxt">Close</button></div>`;
  $modal.showModal();
  qs('#closetxt', $modal).onclick = () => $modal.close();
  qs('#copytxt', $modal).onclick = async () => {
    try { await navigator.clipboard.writeText(text); toast('Copied.'); }
    catch { qs('textarea', $modal).select(); toast('Select all and copy.', 'bad'); }
  };
}

function download(filename, text, type = 'text/csv;charset=utf-8') {
  if (window.__JK_DEMO) { showTextModal(filename, text, 'Demo: downloads are turned off here. In the live app this saves a CSV file you can open in Excel or Numbers.'); return; }
  const blob = new Blob(['﻿' + text], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
const csvCell = (v) => {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// "castle view hs" -> "Castle View HS" (only when typed all lowercase or all caps)
function tidySchoolName(raw) {
  const s = String(raw || '').trim().replace(/\s+/g, ' ');
  if (s !== s.toLowerCase() && s !== s.toUpperCase()) return s;
  return s.toLowerCase().replace(/\b([a-z])([a-z']*)/g, (w, f, r) =>
    (['hs', 'ms', 'es', 'stem'].includes(w) ? w.toUpperCase() : ['of', 'and', 'the'].includes(w) ? w : f.toUpperCase() + r));
}

// Simple Levenshtein for client-side "did you mean" hints.
function similar(a, b) {
  const core = (x) => ` ${x.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\bhome ?school(ed|ing)?\b/g, 'homeschool')} `
    .replace(/ (high|middle|elementary|elem|junior|senior|school|hs|ms|es|the) /g, ' ')
    .replace(/ (high|middle|elementary|elem|junior|senior|school|hs|ms|es|the) /g, ' ')
    .replace(/[^a-z0-9]/g, '');
  a = core(a); b = core(b);
  if (!a || !b) return 0;
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return 1 - dp[a.length][b.length] / Math.max(a.length, b.length);
}

// ---------------------------------------------------------------------------
// Auth state
// ---------------------------------------------------------------------------
async function refreshAuth(session) {
  state.session = session;
  state.isAdmin = false;
  if (session) {
    const { data } = await sb.from('admins').select('user_id').eq('user_id', session.user.id).maybeSingle();
    state.isAdmin = !!data;
  }
}
// App access is managed in My Apps. When it has ended (or is off), families can look at everything but not change it.
const access = () => (state.isAdmin || !window.UG_ACCESS ? { ok: true } : window.UG_ACCESS('juggerknot-den'));
const canChange = () => access().ok;
function accessNote() {
  const a = access(); if (a.ok) return '';
  return `<div class="warnbox" style="margin-bottom:14px">${a.state === 'expired' ? `<strong>Your access ended ${esc(window.UG_ACCESS_RULE.date(a.expires))}.</strong> You can still see all past scores and results. To sign up or enter scores, please ask the front desk.` : '<strong>Jüggerknots is our youth climbing competition series.</strong> Once you’ve paid for your child, our staff turn on your account so you can sign them up. Anyone can look at the results.'}</div>`;
}
function requireLogin() {
  if (state.session) return true;
  sessionStorage.setItem('jk_next', location.hash);
  go('#/login');
  return false;
}
function requireAdmin() {
  if (!requireLogin()) return false;
  if (!state.isAdmin) { view(`<div class="card"><h2>Admins only</h2><p>This account doesn't have admin access.</p><a class="btn" href="#/">Home</a></div>`); return false; }
  return true;
}

function renderNav() {
  const h = location.hash || '#/';
  const link = (href, label) => `<a href="${href}" class="${h.startsWith(href) && href !== '#/' ? 'active' : ''}">${label}</a>`;
  $nav.innerHTML = [
    link('#/leaderboards', 'Results'),
    state.session ? link('#/', 'My climbers') : link('#/login', 'Log in'),
    state.isAdmin ? link('#/admin', 'Admin') : '',
    state.session ? '<button id="logout">Log out</button>' : '',
  ].join('');
  qs('#logout')?.addEventListener('click', async () => { await sb.auth.signOut({scope:'local'}); go('#/'); });
}

// ---------------------------------------------------------------------------
// Router
// ---------------------------------------------------------------------------
const routes = [
  [/^#?\/?$/, pageHome],
  [/^#\/login$/, pageLogin],
  [/^#\/join\/([\w-]+)$/, (id) => pageProfileForm({ seasonId: id })],
  [/^#\/climber\/([\w-]+)$/, pageClimber],
  [/^#\/climber\/([\w-]+)\/edit$/, (id) => pageProfileForm({ climberId: id })],
  [/^#\/climber\/([\w-]+)\/event\/([\w-]+)$/, pageScoreEntry],
  [/^#\/leaderboards$/, pageLeaderboards],
  [/^#\/leaderboard\/([\w-]+)$/, pageLeaderboard],
  [/^#\/tv\/(season\/)?([\w-]+)(?:\?.*)?$/, pageTV],
  [/^#\/admin$/, pageAdminHome],
  [/^#\/admin\/accounts$/, pageAdminAccounts],
  [/^#\/admin\/season\/([\w-]+)(?:\/(\w+))?$/, pageAdminSeason],
  [/^#\/admin\/event\/([\w-]+)$/, pageAdminEvent],
];

async function render() {
  clearInterval(state.refresh);
  clearInterval(state.clock);
  const hash = location.hash || '#/';
  document.body.classList.toggle('tvmode', hash.startsWith('#/tv/'));
  renderNav();
  for (const [re, fn] of routes) {
    const m = hash.match(re);
    if (m) {
      try { await fn(...m.slice(1)); }
      catch (e) { console.error(e); view(`<div class="card"><h2>Something went wrong</h2><div class="errbox">${esc(errMsg(e))}</div><p></p><a class="btn" href="#/">Home</a></div>`); }
      const f = takeFlash();
      if (f) toast(f, 'ok');
      return;
    }
  }
  view(`<div class="card"><h2>Page not found</h2><a class="btn" href="#/">Home</a></div>`);
}

// ---------------------------------------------------------------------------
// Home
// ---------------------------------------------------------------------------
async function pageHome() {
  const seasons = await q(sb.from('seasons').select('id,name,signup_open,archived').eq('archived', false).order('created_at', { ascending: false }));
  const open = seasons.filter((s) => s.signup_open);

  if (!state.session) {
    view(`
      <section class="hero">
        <h1 class="herologo"><img src="img/Juggerknot%20Logo.png" alt="Jüggerknots"></h1>
        <p>Übergrippen's youth climbing competition series. Sign up for the season, then log your scores at each comp right from your phone.</p>
        <div class="row" style="margin-top:14px; position:relative; z-index:1">
          <a class="btn accent" href="#/login">${PASSWORD_LOGIN ? (ALLOW_SIGNUP ? 'Log in or create account' : 'Log in') : 'Sign up or log in'}</a>
          <a class="btn ghost" style="color:#fff; box-shadow: inset 0 0 0 1.5px #555" href="#/leaderboards">See results</a>
        </div>
      </section>
      <div class="card">
        <h3>How it works</h3>
        <p class="muted small">1. ${PASSWORD_LOGIN ? (ALLOW_SIGNUP ? 'Log in with your email and phone number, or create an account if you don\'t have one yet.' : 'Log in with your email and phone number. The gym sets up your account.') : `${GOOGLE_LOGIN ? 'Tap <strong>Continue with Google</strong>, or enter' : 'Enter'} your ${METHODS[0] === 'email' ? 'email' : 'phone number'} and type the ${CODE_LEN}-digit code we ${METHODS[0] === 'email' ? 'email' : 'text'} you. No password.`}<br>
        2. Create your climber's season profile: name, grade and school.<br>
        3. At each comp, enter scores. You can come back and edit them until staff lock the results.</p>
        ${open.length ? `<p class="small">Signup is open for <strong>${open.map((s) => esc(s.name)).join(', ')}</strong>.</p>` : ''}
      </div>`);
    return;
  }

  const climbers = await q(sb.from('climbers')
    .select('id,first_name,last_name,category,season_id,school_other, season:seasons(id,name,archived), grade:season_grades(label), school:schools(name)')
    .eq('owner_id', state.session.user.id)
    .order('created_at', { ascending: false }));

  const bySeason = {};
  for (const c of climbers) (bySeason[c.season.name] ||= []).push(c);

  view(`
    <h1>My climbers</h1>
    ${accessNote()}
    ${!climbers.length && !canChange() ? '<a class="btn" href="#/leaderboards">See results</a>' : climbers.length ? Object.entries(bySeason).map(([name, list]) => `
      <div class="card">
        <div class="row between"><h3 style="margin:0">${esc(name)} season</h3></div>
        <ul class="eventlist">
          ${list.map((c) => `
            <li>
              <div class="num">${esc(c.first_name[0])}${esc(c.last_name[0])}</div>
              <div class="meta"><strong>${esc(fullName(c))}</strong>
                <span class="small muted">${esc(gradeText(c.grade?.label))} · ${esc(schoolName(c))}</span></div>
              ${badge(c.category)}
              <a class="btn sm" href="#/climber/${c.id}">Open</a>
            </li>`).join('')}
        </ul>
      </div>`).join('') : `<div class="card"><p>No climber profiles on this account yet.</p></div>`}
    ${!canChange() ? '' : open.map((s) => `
      <a class="btn accent block" style="margin-bottom:10px" href="#/join/${s.id}">
        ${climbers.some((c) => c.season_id === s.id) ? '+ Add another climber to' : 'Sign up for'} ${esc(s.name)}
      </a>`).join('')}
    ${!open.length && canChange() ? '<p class="muted small">Season signup is closed right now.</p>' : ''}
  `);
}

// ---------------------------------------------------------------------------
// Login with a one-time code sent by email (or text, if enabled in config.js)
// ---------------------------------------------------------------------------
const METHODS = (Array.isArray(LOGIN_METHODS) && LOGIN_METHODS.length ? LOGIN_METHODS : ['email']).filter((m) => m === 'email' || m === 'phone');
const CODE_LEN = Number(OTP_LENGTH) || 6;
const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v || '').trim());
// 'email_phone': staff create accounts ahead of time; families log in with email + phone number (the phone is the password).
const PASSWORD_LOGIN = LOGIN_MODE === 'email_phone';
// Phone → password: digits only, 10 digits (a leading US 1 is dropped), so "(303) 555-0123" and "303.555.0123" both work.
function phonePassword(raw) {
  let d = String(raw || '').replace(/\D/g, '');
  if (d.length === 11 && d.startsWith(DEFAULT_COUNTRY_CODE)) d = d.slice(1);
  return d.length === 10 ? d : null;
}

function pageSignup() {
  view(`
    <div class="card" style="max-width:440px;margin:20px auto">
      <div class="seg" style="margin-bottom:14px">
        <label><input type="radio" name="mode" value="login"><span>Log in</span></label>
        <label><input type="radio" name="mode" value="signup" checked><span>Create account</span></label>
      </div>
      <h2>Create account</h2>
      <p class="muted">New to Jüggerknots? Make an account with your email. Your phone number is your password. If the gym already set up an account for you, use <strong>Log in</strong> instead.</p>
      <form id="f" class="stack" novalidate>
        <label class="field"><span>Email</span>
          <input id="em" type="email" inputmode="email" autocomplete="username" autocapitalize="off" spellcheck="false" placeholder="parent@example.com" required></label>
        <label class="field"><span>Phone number</span>
          <input id="ph" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="10" autocomplete="new-password" placeholder="3035550123" required>
          <small>10 digits, no spaces or dashes. You'll use this to log in.</small></label>
        <label class="field"><span>Phone number again</span>
          <input id="ph2" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="10" autocomplete="new-password" placeholder="3035550123" required></label>
        <div id="e" class="err" hidden></div>
        <button class="btn accent block" id="go">Create account</button>
      </form>
      <p class="small muted" style="margin-top:14px">Your email and phone are for signing in and account help. They’re never shown on score lists or leaderboards, and other families can’t see them unless you choose to show them in your My Apps profile.</p>
    </div>`);
  qsa('[name=mode]').forEach((r) => r.addEventListener('change', () => { if (r.value === 'login') pagePasswordLogin(); }));
  qs('#em').focus();
  ['#ph', '#ph2'].forEach((id) => { const el = qs(id); el.addEventListener('input', () => { el.value = el.value.replace(/\D/g, '').slice(0, 10); }); });
  qs('#f').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const e = qs('#e');
    qsa('.invalid').forEach((x) => x.classList.remove('invalid'));
    const email = qs('#em').value.trim().toLowerCase();
    const pw = phonePassword(qs('#ph').value);
    const fail = (msg, el) => { e.hidden = false; e.textContent = msg; if (el) qs(el).classList.add('invalid'); };
    if (!isEmail(email)) return fail('Enter a valid email address.', '#em');
    if (!pw) return fail('Enter your phone number as 10 digits, like 3035550123.', '#ph');
    if (qs('#ph2').value !== pw) return fail('The two phone numbers don\'t match.', '#ph2');
    const btn = qs('#go'); btn.disabled = true; btn.textContent = 'Creating account…';
    const { data, error } = await sb.auth.signUp({ email, password: pw });
    // Supabase may hide "already registered" by returning a user with no identities.
    const exists = (error && /already registered|already exists/i.test(error.message)) || (data?.user && data.user.identities?.length === 0);
    if (exists) { btn.disabled = false; btn.textContent = 'Create account'; return fail('There\'s already an account with this email. Use Log in with the phone number on that account, or ask the front desk.'); }
    if (error) {
      btn.disabled = false; btn.textContent = 'Create account';
      return fail(/signups? not allowed|disabled/i.test(error.message) ? 'New accounts are turned off right now. Please ask the front desk.' : errMsg(error));
    }
    if (!data.session) {
      // Email confirmation is on in Supabase: the account exists but needs confirming first.
      view(`<div class="card" style="max-width:440px;margin:20px auto"><h2>Check your email</h2>
        <p class="muted">We sent a confirmation email to <strong>${esc(email)}</strong>. Tap the link in it, then come back and log in with your email and phone number.</p>
        <a class="btn accent block" href="#/login">Go to log in</a></div>`);
      return;
    }
    await refreshAuth(data.session);
    flash('Account created. Now add your climber.');
    go('#/');
  });
}

function pagePasswordLogin() {
  view(`
    <div class="card" style="max-width:440px;margin:20px auto">
      ${ALLOW_SIGNUP ? `<div class="seg" style="margin-bottom:14px">
        <label><input type="radio" name="mode" value="login" checked><span>Log in</span></label>
        <label><input type="radio" name="mode" value="signup"><span>Create account</span></label>
      </div>` : ''}
      <h2>Log in</h2>
      <p class="muted">Use the email address and phone number you gave the gym. Your email and phone are for signing in and account help. They’re never shown on score lists or leaderboards, and other families can’t see them unless you choose to show them in your My Apps profile.</p>
      <form id="f" class="stack" novalidate>
        <label class="field"><span>Email</span>
          <input id="em" type="email" inputmode="email" autocomplete="username" autocapitalize="off" spellcheck="false" placeholder="parent@example.com" required></label>
        <label class="field"><span>Phone number or password</span>
          <input id="ph" type="password" autocomplete="current-password" placeholder="3035550123" required>
          <small>Your phone number as 10 digits, or the password you use for the other Übergrippen apps.</small></label>
        <div id="e" class="err" hidden></div>
        <button class="btn accent block" id="go">Log in</button>
      </form>
      <p class="small muted" style="margin-top:14px">Can't log in? Ask the front desk to check the email and phone number on your account.</p>
    </div>`);
  qsa('[name=mode]').forEach((r) => r.addEventListener('change', () => { if (r.value === 'signup') pageSignup(); }));
  qs('#em').focus();
  qs('#f').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const e = qs('#e');
    qsa('.invalid').forEach((x) => x.classList.remove('invalid'));
    const email = qs('#em').value.trim().toLowerCase();
    const rawPw = qs('#ph').value;
    const pw = /^[\d\s().+-]+$/.test(rawPw.trim()) ? phonePassword(rawPw) : (rawPw.length >= 6 ? rawPw : null);
    if (!isEmail(email)) { e.hidden = false; e.textContent = 'Enter a valid email address.'; qs('#em').classList.add('invalid'); return; }
    if (!pw) { e.hidden = false; e.textContent = 'Enter your phone number as 10 digits (like 3035550123) or your password.'; qs('#ph').classList.add('invalid'); return; }
    const btn = qs('#go'); btn.disabled = true; btn.textContent = 'Logging in…';
    const { data, error } = await sb.auth.signInWithPassword({ email, password: pw });
    if (error) {
      btn.disabled = false; btn.textContent = 'Log in';
      e.hidden = false;
      e.textContent = /invalid login|invalid credentials/i.test(error.message)
        ? 'That email and phone number or password don\'t match an account. Check both, or ask the front desk.'
        : /banned/i.test(error.message) ? 'This account has been turned off. Please ask the front desk.'
        : /rate limit|too many/i.test(error.message) ? 'Too many tries. Please wait a few minutes and try again.' : errMsg(error);
      return;
    }
    await refreshAuth(data.session);
    const next = sessionStorage.getItem('jk_next'); sessionStorage.removeItem('jk_next');
    flash('You\'re logged in.');
    go(next && next !== '#/login' ? next : '#/');
  });
}

async function pageLogin() {
  if (state.session) { go(sessionStorage.getItem('jk_next') || '#/'); return; }
  if (PASSWORD_LOGIN) { pagePasswordLogin(); return; }
  let method = sessionStorage.getItem('jk_method');
  if (!METHODS.includes(method)) method = METHODS[0];
  let target = null;          // email address or E.164 phone
  let cooldown = 0;

  const send = (t) => (method === 'email'
    ? sb.auth.signInWithOtp({ email: t, options: { shouldCreateUser: true } })
    : sb.auth.signInWithOtp({ phone: t }));

  const stepStart = () => {
    const email = method === 'email';
    view(`
      <div class="card" style="max-width:440px;margin:20px auto">
        <h2>Sign up or log in</h2>
        ${GOOGLE_LOGIN ? `
          <button class="btn block googlebtn" id="google" type="button">
            <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
            Continue with Google</button>
          <div class="ordivider"><span>or use your ${email ? 'email' : 'phone'}</span></div>` : ''}
        ${METHODS.length > 1 ? `<div class="seg" style="margin-bottom:14px">
          <label><input type="radio" name="m" value="email" ${email ? 'checked' : ''}><span>Email</span></label>
          <label><input type="radio" name="m" value="phone" ${!email ? 'checked' : ''}><span>Text message</span></label>
        </div>` : ''}
        <p class="muted">${email
          ? `Enter the email address for this climber's account. We'll email you a ${CODE_LEN}-digit code. No password needed.`
          : `Enter the mobile number for this climber's account. We'll text you a ${CODE_LEN}-digit code.`}
          Your ${email ? 'email' : 'number'} is never shown on score lists or leaderboards.</p>
        <form id="f" class="stack" novalidate>
          ${email
            ? `<label class="field"><span>Email</span>
                 <input id="who" type="email" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false" placeholder="parent@example.com" required></label>`
            : `<label class="field"><span>Mobile phone</span>
                 <input id="who" type="tel" inputmode="tel" autocomplete="tel" placeholder="(303) 555-0123" required></label>`}
          <div id="e" class="err" hidden></div>
          <button class="btn accent block" id="send">${email ? 'Email me a code' : 'Text me a code'}</button>
        </form>
        ${email ? '' : '<p class="small muted" style="margin-top:12px">Message and data rates may apply.</p>'}
      </div>`);
    qsa('[name=m]').forEach((r) => r.addEventListener('change', () => { method = r.value; sessionStorage.setItem('jk_method', method); stepStart(); }));
    qs('#google')?.addEventListener('click', async () => {
      const btn = qs('#google'); btn.disabled = true;
      sessionStorage.setItem('jk_oauth', '1');
      const { error } = await sb.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: location.origin + location.pathname, queryParams: { prompt: 'select_account' } },
      });
      if (error) { btn.disabled = false; sessionStorage.removeItem('jk_oauth'); toast(errMsg(error), 'bad'); }
    });
    qs('#who').focus();
    qs('#f').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const e = qs('#e');
      const raw = qs('#who').value.trim();
      const t = email ? (isEmail(raw) ? raw.toLowerCase() : null) : normalizePhone(raw);
      if (!t) { e.hidden = false; e.textContent = email ? 'Enter a valid email address.' : 'Enter a 10-digit mobile number.'; qs('#who').classList.add('invalid'); return; }
      const btn = qs('#send'); const label = btn.textContent;
      btn.disabled = true; btn.textContent = 'Sending…';
      const { error } = await send(t);
      if (error) { e.hidden = false; e.textContent = /rate limit/i.test(error.message) ? 'Too many codes requested. Please wait a minute and try again.' : errMsg(error); btn.disabled = false; btn.textContent = label; return; }
      target = t; cooldown = Date.now() + 30000; stepCode();
    });
  };

  const stepCheckEmail = () => {
    view(`
      <div class="card" style="max-width:440px;margin:20px auto;text-align:center">
        <div class="mailicon" aria-hidden="true">✉</div>
        <h2>Check your email</h2>
        <p class="muted">We sent a login link to <strong>${esc(target)}</strong>. Open the email and tap <strong>Log in</strong>. You can do it on this phone or any other device.</p>
        <p class="small muted">It can take a minute. Check your spam or promotions folder if you don't see it. The link works once and expires after a while.</p>
        ${window.__JK_DEMO ? '<button class="btn accent block" id="demolink" style="margin-top:8px">Demo: tap the link in the email</button>' : ''}
        <div class="row between" style="margin-top:14px">
          <button class="linkbtn" id="back">Use a different email</button>
          <button class="linkbtn" id="resend">Send it again</button>
        </div>
      </div>`);
    qs('#back').onclick = stepStart;
    qs('#demolink')?.addEventListener('click', () => window.__demoOpenEmailLink?.());
    qs('#resend').onclick = async () => {
      if (Date.now() < cooldown) { toast(`Please wait ${Math.ceil((cooldown - Date.now()) / 1000)} seconds before sending again.`, 'bad'); return; }
      cooldown = Date.now() + 30000;
      const { error } = await send(target);
      toast(error ? errMsg(error) : 'New link sent.', error ? 'bad' : 'ok');
    };
  };

  const stepCode = () => {
    const email = method === 'email';
    view(`
      <div class="card" style="max-width:440px;margin:20px auto">
        <h2>Enter your code</h2>
        <p class="muted">We ${email ? 'emailed' : 'texted'} a ${CODE_LEN}-digit code to <strong>${esc(email ? target : prettyPhone(target))}</strong>.
          ${email ? 'It can take a minute. Check your spam or promotions folder if you don\'t see it.' : ''}</p>
        <form id="f" class="stack" novalidate>
          <input id="code" class="otp" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="${CODE_LEN}" placeholder="${'•'.repeat(CODE_LEN)}">
          <div id="e" class="err" hidden></div>
          <button class="btn accent block" id="go">Log in</button>
        </form>
        <div class="row between" style="margin-top:12px">
          <button class="linkbtn" id="back">Use a different ${email ? 'email' : 'number'}</button>
          <button class="linkbtn" id="resend">Resend code</button>
        </div>
      </div>`);
    const code = qs('#code');
    code.focus();
    code.addEventListener('input', () => { code.value = code.value.replace(/\D/g, '').slice(0, CODE_LEN); if (code.value.length === CODE_LEN) qs('#f').requestSubmit(); });
    qs('#back').onclick = stepStart;
    qs('#resend').onclick = async () => {
      if (Date.now() < cooldown) { toast(`Please wait ${Math.ceil((cooldown - Date.now()) / 1000)} seconds before resending.`, 'bad'); return; }
      cooldown = Date.now() + 30000;
      const { error } = await send(target);
      toast(error ? errMsg(error) : 'New code sent.', error ? 'bad' : 'ok');
    };
    qs('#f').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const e = qs('#e');
      if (code.value.length !== CODE_LEN) { e.hidden = false; e.textContent = `Enter all ${CODE_LEN} digits.`; return; }
      qs('#go').disabled = true; qs('#go').textContent = 'Checking…';
      const { data, error } = await sb.auth.verifyOtp(email
        ? { email: target, token: code.value, type: 'email' }
        : { phone: target, token: code.value, type: 'sms' });
      if (error) { e.hidden = false; e.textContent = 'That code didn\'t work or has expired. Check it or resend a new one.'; qs('#go').disabled = false; qs('#go').textContent = 'Log in'; return; }
      await refreshAuth(data.session);
      const next = sessionStorage.getItem('jk_next'); sessionStorage.removeItem('jk_next');
      flash('You\'re logged in.');
      go(next && next !== '#/login' ? next : '#/');
    });
  };

  stepStart();
}

// ---------------------------------------------------------------------------
// Season profile (create / edit) — climbers and admins
// ---------------------------------------------------------------------------
async function pageProfileForm({ seasonId, climberId }) {
  if (!requireLogin()) return;
  let climber = null;
  if (climberId) {
    climber = await q(sb.from('climbers').select('*').eq('id', climberId).single());
    seasonId = climber.season_id;
  }
  const [season, grades, schools] = await Promise.all([
    q(sb.from('seasons').select('*').eq('id', seasonId).single()),
    q(sb.from('season_grades').select('*').eq('season_id', seasonId).order('sort_order')),
    q(sb.from('schools').select('id,name,category').eq('season_id', seasonId).order('name')),
  ]);
  if (!climber && !season.signup_open && !state.isAdmin) {
    view(`<div class="card"><h2>${esc(season.name)}</h2><p>Signup for this season is closed. Please ask the front desk.</p><a class="btn" href="#/">Back</a></div>`);
    return;
  }

  if (!canChange()) { view(`<h1>${esc(season.name)} season</h1>${accessNote()}<a class="btn" href="${climber ? `#/climber/${climber.id}` : '#/'}">Back</a>`); return; }

  const back = climber ? `#/climber/${climber.id}` : '#/';
  view(`
    <a href="${back}" class="small">← Back</a>
    <h1 style="margin-top:8px">${climber ? 'Edit profile' : 'Season signup'}</h1>
    <p class="muted">${esc(season.name)} season</p>
    <form id="f" class="card stack" novalidate>
      <div class="grid2">
        <label class="field"><span>First name</span><input name="first_name" type="text" autocomplete="off" autocapitalize="words" required value="${esc(climber?.first_name)}"></label>
        <label class="field"><span>Last name</span><input name="last_name" type="text" autocomplete="off" autocapitalize="words" required value="${esc(climber?.last_name)}"></label>
      </div>
      <label class="field"><span>Grade</span>
        <select name="grade_id" required>
          <option value="">Choose grade…</option>
          ${CAT_ORDER.map((cat) => {
            const gs = grades.filter((g) => g.category === cat);
            return gs.length ? `<optgroup label="${CATS[cat].label}">${gs.map((g) => `<option value="${g.id}" data-cat="${cat}" ${climber?.grade_id === g.id ? 'selected' : ''}>${esc(g.label)}</option>`).join('')}</optgroup>` : '';
          }).join('')}
        </select>
        <small id="catnote"></small>
      </label>
      <div id="schoolbox"></div>
      <div class="field"><span style="display:block;font-weight:600;font-size:.9rem;margin-bottom:6px">How do you identify?</span>
        <div class="seg" id="genderseg">
          ${GENDER_CHOICES.map(([v, l]) => `<label><input type="radio" name="gender" value="${v}" ${climber?.gender === v ? 'checked' : ''}><span>${l}</span></label>`).join('')}
        </div>
        <small class="muted" style="display:block;font-size:.8rem;margin-top:4px">Used for Woman, Man and Gender diverse results. Category is set by grade.</small>
      </div>
      <div id="formerr" class="errbox" hidden></div>
      <button class="btn accent block" id="save">${climber ? 'Save profile' : 'Create profile'}</button>
    </form>
    ${climber && state.isAdmin ? `
    <div class="card">
      <h3>Delete climber</h3>
      <p class="small muted">Permanently removes ${esc(fullName(climber))} and all of their score entries for this season. Results and places update right away. This can't be undone.</p>
      <button class="btn danger sm" id="delclimber" type="button">Delete ${esc(climber.first_name)}</button>
    </div>` : ''}`);

  qs('#delclimber')?.addEventListener('click', async () => {
    const entries = await q(sb.from('scores').select('id').eq('climber_id', climber.id));
    const msg = `Delete ${fullName(climber)}${entries.length ? ` and their ${entries.length} score entr${entries.length === 1 ? 'y' : 'ies'}` : ''}? This can't be undone.`;
    if (!(await askConfirm(msg, { ok: 'Delete climber', danger: true }))) return;
    try {
      await q(sb.from('climbers').delete().eq('id', climber.id));
      flash(`${fullName(climber)} was deleted.`);
      go(`#/admin/season/${climber.season_id}/climbers`);
    } catch (e) { toast(errMsg(e), 'bad'); }
  });

  const f = qs('#f');
  const gradeSel = f.grade_id;
  let schoolState = { mode: climber?.school_other ? 'other' : 'select', id: climber?.school_id || '', text: climber?.school_other || '' };

  const currentCat = () => gradeSel.selectedOptions[0]?.dataset.cat || null;

  function renderSchool() {
    const cat = currentCat();
    const box = qs('#schoolbox');
    qs('#catnote').innerHTML = cat ? `Category: ${badge(cat)} <span class="muted">${CATS[cat].grades}</span>` : '';
    if (!cat) { box.innerHTML = ''; return; }
    const isHome = (s) => /^home ?school(ed)?$/i.test(s.name.trim());
    const list = schools.filter((s) => s.category === cat).sort((a, b) => isHome(a) - isHome(b) || a.name.localeCompare(b.name));
    const canAdd = cat === 'high' || state.isAdmin;
    if (schoolState.id && !list.some((s) => s.id === schoolState.id)) schoolState.id = '';
    if (!list.length) schoolState.mode = 'other';
    box.innerHTML = `
      <label class="field"><span>School</span>
        ${list.length ? `<select id="schoolsel">
          <option value="">Choose school…</option>
          ${list.map((s) => `<option value="${s.id}" ${schoolState.mode === 'select' && schoolState.id === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}
          <option value="__other" ${schoolState.mode === 'other' ? 'selected' : ''}>${canAdd ? '+ My school isn\'t listed — add it' : 'My school isn\'t listed'}</option>
        </select>` : ''}
        ${schoolState.mode === 'other' ? `
          <input id="schooltext" type="text" autocapitalize="words" placeholder="School name" value="${esc(schoolState.text)}" style="margin-top:8px">
          <small>${canAdd ? 'New schools are added to this season\'s list so teammates can pick them.' : 'Staff will review it.'}</small>
          <div id="hint"></div>` : ''}
      </label>`;
    qs('#schoolsel')?.addEventListener('change', (e) => {
      if (e.target.value === '__other') { schoolState.mode = 'other'; schoolState.id = ''; }
      else { schoolState.mode = 'select'; schoolState.id = e.target.value; }
      renderSchool();
      if (schoolState.mode === 'other') qs('#schooltext').focus();
    });
    const st = qs('#schooltext');
    st?.addEventListener('input', () => {
      schoolState.text = st.value;
      const best = list.map((s) => [s, similar(st.value, s.name)]).filter(([, v]) => v >= 0.7).sort((a, b) => b[1] - a[1])[0];
      qs('#hint').innerHTML = best && st.value.length > 3
        ? `<div class="warnbox" style="margin-top:8px">Did you mean <button type="button" class="linkbtn" data-pick="${best[0].id}">${esc(best[0].name)}</button>?</div>` : '';
      qs('#hint [data-pick]')?.addEventListener('click', (e) => { schoolState = { mode: 'select', id: e.target.dataset.pick, text: '' }; renderSchool(); });
    });
  }
  gradeSel.addEventListener('change', renderSchool);
  renderSchool();

  async function resolveSchool(cat, force = false) {
    if (schoolState.mode === 'select') return { school_id: schoolState.id, school_other: null };
    const name = tidySchoolName(schoolState.text);
    if (cat !== 'high' && !state.isAdmin) return { school_id: null, school_other: name };
    const res = await q(sb.rpc('find_or_create_school', { p_season: season.id, p_category: cat, p_name: name, p_force: force }));
    if (res.status === 'similar') return { similar: res.matches, name };
    if (res.status === 'created') schools.push({ id: res.id, name: res.name, category: cat });
    return { school_id: res.id, school_other: null };
  }

  f.addEventListener('submit', (ev) => { ev.preventDefault(); submit(false); });

  async function submit(force) {
    const errBox = qs('#formerr');
    errBox.hidden = true;
    qsa('.invalid', f).forEach((el) => el.classList.remove('invalid'));
    const problems = [];
    const first = f.first_name.value.trim(), last = f.last_name.value.trim();
    if (!first) { problems.push('First name is required.'); f.first_name.classList.add('invalid'); }
    if (!last) { problems.push('Last name is required.'); f.last_name.classList.add('invalid'); }
    const cat = currentCat();
    if (!cat) { problems.push('Choose a grade.'); gradeSel.classList.add('invalid'); }
    if (cat && schoolState.mode === 'select' && !schoolState.id) { problems.push('Choose a school.'); qs('#schoolsel')?.classList.add('invalid'); }
    if (cat && schoolState.mode === 'other' && schoolState.text.trim().length < 2) { problems.push('Enter the school name.'); qs('#schooltext')?.classList.add('invalid'); }
    const genderVal = qs('[name=gender]:checked', f)?.value || null;
    qs('#genderseg')?.classList.toggle('invalid', !genderVal);
    if (!genderVal) problems.push('Choose a gender.');
    if (problems.length) { errBox.hidden = false; errBox.innerHTML = problems.map(esc).join('<br>'); return; }

    const btn = qs('#save'); btn.disabled = true;
    try {
      const sch = await resolveSchool(cat, force);
      if (sch.similar) {
        btn.disabled = false;
        errBox.hidden = false;
        errBox.className = 'warnbox';
        errBox.innerHTML = `<strong>Is it one of these?</strong><div class="stack" style="margin-top:8px">
          ${sch.similar.map((m) => `<button type="button" class="btn ghost sm block" data-pick="${m.id}">${esc(m.name)}</button>`).join('')}
          <button type="button" class="btn sm block" id="forceadd">No, add “${esc(sch.name)}”</button></div>`;
        qsa('[data-pick]', errBox).forEach((b) => b.addEventListener('click', () => {
          schoolState = { mode: 'select', id: b.dataset.pick, text: '' };
          errBox.className = 'errbox'; renderSchool(); submit(false);
        }));
        qs('#forceadd').addEventListener('click', () => { errBox.className = 'errbox'; submit(true); });
        return;
      }
      const row = {
        first_name: first, last_name: last, grade_id: gradeSel.value,
        school_id: sch.school_id || null, school_other: sch.school_other || null,
        gender: qs('[name=gender]:checked', f)?.value || null,
      };
      let saved;
      if (climber) saved = await q(sb.from('climbers').update(row).eq('id', climber.id).select('id').single());
      else saved = await q(sb.from('climbers').insert({ ...row, season_id: season.id }).select('id').single());
      flash(climber ? 'Profile saved.' : `${first} is signed up for ${season.name}!`);
      go(`#/climber/${saved.id}`);
    } catch (e) {
      btn.disabled = false;
      errBox.className = 'errbox'; errBox.hidden = false; errBox.textContent = errMsg(e);
    }
  }
}

// ---------------------------------------------------------------------------
// Climber season page
// ---------------------------------------------------------------------------
async function pageClimber(id) {
  if (!requireLogin()) return;
  const c = await q(sb.from('climbers')
    .select('*, season:seasons(*), grade:season_grades(label), school:schools(name)')
    .eq('id', id).single());
  const [events, scores] = await Promise.all([
    q(sb.from('events').select(EVENT_COLS).eq('season_id', c.season_id).order('seq')),
    q(sb.from('scores').select('*').eq('climber_id', id)),
  ]);
  const byEvent = Object.fromEntries(scores.map((s) => [s.event_id, s]));

  view(`
    <a href="${state.isAdmin && c.owner_id !== state.session.user.id ? `#/admin/season/${c.season_id}/climbers` : '#/'}" class="small">← Back</a>
    <div class="card" style="margin-top:8px">
      <div class="row between">
        <div>
          <h1 style="margin:0">${esc(fullName(c))}</h1>
          <div class="muted">${esc(c.season.name)} · ${esc(gradeText(c.grade?.label))} · ${esc(schoolName(c))}</div>
        </div>
        ${badge(c.category)}
      </div>
      ${canChange() ? `<div class="row" style="margin-top:12px"><a class="btn ghost sm" href="#/climber/${c.id}/edit">Edit profile</a></div>` : ''}
    </div>
    ${accessNote()}
    <div class="card">
      <h2>Comps</h2>
      <ul class="eventlist">
        ${events.map((e) => {
          const s = byEvent[e.id];
          const locked = e.locked || s?.locked;
          const open = entryIsOpen(e);
          const canEdit = state.isAdmin || (canChange() && open && !locked);
          const st = entryState(e);
          let status;
          if (s) status = `<span class="badge ok">Submitted · ${s.total}</span>${locked ? ' <span class="badge lock">Locked</span>' : ''}`;
          else if (open) status = '<span class="badge live">Entry open</span>';
          else status = `<span class="badge">${st === 'soon' ? 'Not open yet' : 'Closed'}</span>`;
          status += `<div class="small muted" style="margin-top:2px">${esc(entryLine(e))}</div>`;
          return `<li>
            <div class="num ${e.kind === 'championship' ? 'champ' : ''}">${e.kind === 'championship' ? '★' : '#' + e.seq}</div>
            <div class="meta"><strong>${esc(e.name)}</strong><span class="small muted">${esc(fmtDate(e.event_date, { weekday: 'short', month: 'short', day: 'numeric' }))}</span><div>${status}</div></div>
            ${canEdit ? `<a class="btn sm ${s ? 'ghost' : 'accent'}" href="#/climber/${c.id}/event/${e.id}">${s ? 'Edit' : 'Enter'}</a>`
              : s ? `<a class="btn sm ghost" href="#/climber/${c.id}/event/${e.id}">View</a>` : ''}
            ${e.results_visible ? `<a class="btn sm ghost" href="#/leaderboard/${e.id}" >Results</a>` : ''}
          </li>`;
        }).join('')}
      </ul>
    </div>`);
}

// ---------------------------------------------------------------------------
// Score fields (shared by climber entry and admin correction)
// ---------------------------------------------------------------------------
// Route lists: { rope: [{ number, points, mod_rp }], boulder: [...], zonePct, bonus }
async function loadClimbs(seasonId) {
  const [rows, se] = await Promise.all([
    q(sb.from('season_climbs').select('discipline,number,points,mod_rp').eq('season_id', seasonId).order('number')),
    q(sb.from('seasons').select('flash_bonus,boulder_zone_pct').eq('id', seasonId).single()),
  ]);
  return { rope: rows.filter((r) => r.discipline === 'rope'), boulder: rows.filter((r) => r.discipline === 'boulder'),
    zonePct: se?.boulder_zone_pct ?? 50, bonus: se?.flash_bonus ?? 20 };
}
const DISC_NAME = { rope: 'Route', boulder: 'Boulder' };
const DISC_SHORT = { rope: 'Route', boulder: 'Boulder' };
const routeTag = (disc, n) => (n === 0 ? 'N/A' : n == null || !disc ? '' : `${disc === 'rope' ? 'R' : 'B'}${n}`);
const slotDisc = (key, fifthSource) => (key.startsWith('tr') ? 'rope' : key.startsWith('bo') ? 'boulder' : fifthSource || null);
const pointsFor = (climbs, disc, n) => (n === '0' || n === 0 ? 0 : disc && n ? climbs?.[disc]?.find((r) => r.number === Number(n))?.points ?? null : null);

// ---------------------------------------------------------------------------
// Denver scorecard scoring (same rules as best_climbs / scores_before in schema.sql)
//   RP climb: "top" = points, "flash" = points + bonus.
//   Mod RP route: zones 1–5, each 1/5 of the points (5 = full); "flash" = full + bonus.
//   Mod RP boulder: "zone" = 50% of the points, "top" = full, "flash" = full + bonus.
//   Elementary: best 3 routes. Middle/High: best 2 routes + 2 boulders + next best.
//   At least one counted climb must be Mod RP (N/A, 0 points, if none was done).
// ---------------------------------------------------------------------------
function cardItems(card, cat, climbs, bonus) {
  const items = [];
  for (const disc of cat === 'elementary' ? ['rope'] : ['rope', 'boulder']) {
    for (const [k, raw] of Object.entries(card?.[disc] || {})) {
      const c = climbs?.[disc]?.find((r) => r.number === Number(k));
      if (!c || raw == null || raw === '') continue;
      const v = String(raw).toLowerCase();
      const z = /^\d+$/.test(v) ? Math.min(Number(v), 5) : v === 'top' || v === 'flash' ? 5 : v === 'zone' ? 1 : 0;
      if (!z) continue;
      let pts, flash = false;
      if (c.mod_rp && disc === 'rope') { pts = Math.round((c.points * z) / 5); flash = v === 'flash'; }
      else if (c.mod_rp) { pts = z === 5 ? c.points : Math.round(c.points / 2); flash = v === 'flash'; }
      else { if (z < 5) continue; flash = v === 'flash'; pts = c.points; }
      items.push({ disc, num: c.number, pts, flash, mod: !!c.mod_rp, eff: pts + (flash ? bonus : 0) });
    }
  }
  return items;
}
function bestClimbs(cat, items) {
  const byEff = (a, b) => b.eff - a.eff || b.num - a.num;
  const cands = [...items.filter((x) => x.mod).sort(byEff), { disc: 'rope', num: 0, pts: 0, flash: false, mod: true, eff: 0 }];
  if (cat !== 'elementary') cands.push({ disc: 'boulder', num: 0, pts: 0, flash: false, mod: true, eff: 0 });
  let best = null, bestTot = -1;
  for (const m of cands) {
    const others = (d) => items.filter((x) => x.disc === d && !(x.disc === m.disc && x.num === m.num)).sort(byEff);
    const r = others('rope');
    let pick;
    if (cat === 'elementary') {
      const sel = [m, ...r.slice(0, 2)].sort(byEff);
      pick = [sel[0] || null, sel[1] || null, sel[2] || null];
    } else {
      const b = others('boulder');
      let rs, bs, rest;
      if (m.disc === 'rope') { rs = [m, ...r.slice(0, 1)]; bs = b.slice(0, 2); rest = [...r.slice(1), ...b.slice(2)]; }
      else { rs = r.slice(0, 2); bs = [m, ...b.slice(0, 1)]; rest = [...r.slice(2), ...b.slice(1)]; }
      rs.sort(byEff); bs.sort(byEff); rest.sort(byEff);
      pick = [rs[0] || null, rs[1] || null, bs[0] || null, bs[1] || null, rest[0] || null];
    }
    const tot = pick.reduce((n, x) => n + (x ? x.eff : 0), 0);
    if (tot > bestTot) { best = pick; bestTot = tot; }
  }
  return { pick: best, total: bestTot };
}
function cardScore(card, cat, climbs, bonus) {
  const { pick, total } = bestClimbs(cat, cardItems(card, cat, climbs, bonus));
  return { pick, total, flashPts: pick.filter((x) => x && x.flash).length * bonus };
}

// Scorecard entry: every climb on the season's lists, like the paper card.
//   RP climb:        No · Top · Flash (+bonus)
//   Mod RP route:    No · Z1–Z4 · Top (zone 5) · Flash
//   Mod RP boulder:  No · Zone · Top · Flash
function scoreFieldsHTML(cat, s = {}, readOnly = false, bonus = 0, champ = false, climbs = null) {
  const card = s?.card || {};
  const dis = readOnly ? 'disabled' : '';
  const opt = (name, value, label, cur, cls = '') =>
    `<label class="${cls}"><input type="radio" name="${name}" value="${value}" ${String(cur ?? '') === String(value) ? 'checked' : ''} ${dis}><span>${label}</span></label>`;
  const row = (disc, c) => {
    const name = `c_${disc}_${c.number}`;
    let cur = card?.[disc]?.[c.number] ?? '';
    if (c.mod_rp && disc === 'rope' && cur === 'top') cur = 5;
    const fl = bonus ? `Flash +${bonus}` : 'Flash';
    let opts;
    if (c.mod_rp && disc === 'rope') opts = [opt(name, '', 'No', cur, 'no'), ...[1, 2, 3, 4].map((z) => opt(name, z, `Z${z}`, cur)), opt(name, 5, 'Top', cur), opt(name, 'flash', bonus ? `F +${bonus}` : 'Flash', cur)];
    else if (c.mod_rp) opts = [opt(name, '', 'No', cur, 'no'), opt(name, 'zone', 'Zone', cur), opt(name, 'top', 'Top', cur), opt(name, 'flash', fl, cur)];
    else opts = [opt(name, '', 'No', cur, 'no'), opt(name, 'top', 'Top', cur), opt(name, 'flash', fl, cur)];
    return `<div class="cardrow ${c.mod_rp ? 'mod' : ''}" data-row="${disc}:${c.number}">
      <div class="cnum">${c.number}${c.mod_rp ? '<small>Mod RP</small>' : ''}</div>
      <div class="cseg n${opts.length}">${opts.join('')}</div>
      <div class="cpts" data-pts="${disc}:${c.number}"></div>
    </div>`;
  };
  const section = (disc, title, note) => `
    <div class="scoregroup" style="margin-top:16px"><h3>${title} <span class="muted small">${note}</span></h3>
      ${(climbs?.[disc] || []).map((c) => row(disc, c)).join('') || '<p class="small muted">No climbs on the list yet.</p>'}</div>`;
  const rule = `<div class="flashrule">
      <div>Mark every climb you did, like the paper scorecard. <strong>Top</strong> = completed${bonus ? `, <strong>Flash</strong> = topped on the first try (+${bonus})` : ''}. On <strong>Mod RP</strong> climbs, pick the highest zone you held for 2+ seconds, or Top / Flash. Route zones are worth 1/5 of the points each${cat === 'elementary' ? '' : '; a boulder zone is worth 50%'}.</div>
      <div class="small muted">Your score: ${cat === 'elementary' ? 'your best 3 routes' : 'your best 2 routes + best 2 boulders + your next best climb'}. At least 1 must be a Mod RP climb. The app picks your best climbs for you.</div>
    </div>`;
  return `${rule}
    <div class="countbox" id="countbox"></div>
    ${section('rope', 'Routes', 'route # × 100 points')}
    ${cat === 'elementary' ? '' : section('boulder', 'Boulders', 'problem # × 100 points')}`;
}

function readCard(root, cat) {
  const card = {};
  qsa('input[type=radio][name^="c_"]:checked', root).forEach((el) => {
    const [, disc, num] = el.name.split('_');
    if (cat === 'elementary' && disc === 'boulder') return;
    if (el.value === '') return;
    (card[disc] ||= {})[num] = /^\d+$/.test(el.value) ? Number(el.value) : el.value;
  });
  return card;
}

function readScores(root, cat) {
  const card = readCard(root, cat);
  const errors = Object.keys(card).length ? [] : ['Mark at least one climb.'];
  return { payload: { card }, errors };
}

function liveTotal(root, cat, onChange, bonus = 0, climbs = null) {
  const calc = () => {
    const card = readCard(root, cat);
    const items = cardItems(card, cat, climbs, bonus);
    const { pick, total, flashPts } = cardScore(card, cat, climbs, bonus);
    const counted = new Set(pick.filter((x) => x && x.num).map((x) => `${x.disc}:${x.num}`));
    qsa('[data-row]', root).forEach((el) => el.classList.toggle('counted', counted.has(el.dataset.row)));
    qsa('[data-pts]', root).forEach((el) => {
      const it = items.find((x) => `${x.disc}:${x.num}` === el.dataset.pts);
      el.textContent = it ? String(it.eff) : '';
    });
    const box = qs('#countbox', root);
    if (box) {
      const labels = cat === 'elementary' ? ['Route', 'Route', 'Route'] : ['Route', 'Route', 'Boulder', 'Boulder', '5th'];
      const chips = pick.map((x, i) => x && x.num
        ? `<span class="chip on">${x.disc === 'rope' ? 'R' : 'B'}${x.num}${x.mod ? '*' : ''}${x.flash ? ' F' : ''} · <b>${x.eff}</b></span>`
        : x && x.mod ? '<span class="chip na">Mod RP · N/A</span>' : `<span class="chip">${labels[i]} · N/A</span>`).join('');
      const noMod = !pick.some((x) => x && x.num && x.mod);
      box.innerHTML = `<div class="small" style="font-weight:600;margin-bottom:6px">Counting toward the score: ${total}</div><div class="chips">${chips}</div>
        <div class="small muted" style="margin-top:6px">* = Mod RP.${noMod ? ' No Mod RP climb marked, so that spot is <strong>N/A</strong> (0 points).' : ''}</div>`;
    }
    onChange?.(total, flashPts, '');
  };
  root.addEventListener('change', calc);
  calc();
}

// Tap-to-view detail of one climber's entry (public leaderboard and admin).
function showClimberDetail(r, cat, { champ = false, gen = 'all', eventName = '', bonus = 0 } = {}) {
  const name = r.climber_name || `${r.first_name} ${r.last_name}`;
  const rows = fieldsFor(cat).map((f) => {
    const disc = slotDisc(f.key, r.fifth_source);
    const n = r[f.key + '_route'];
    return `<tr><td>${f.short}</td><td>${n === 0 ? 'N/A' : n != null ? `${DISC_SHORT[disc]} ${n}${zoneSuffix(r, disc, n)}` : (r[f.key] != null ? '—' : '')}${r[f.key + '_flash'] ? '<b class="fl">F</b>' : ''}</td>
      <td class="num">${r[f.key] ?? ''}</td></tr>`;
  }).join('');
  const cardLine = (disc) => Object.entries(r.card?.[disc] || {}).sort((a, b) => a[0] - b[0])
    .map(([n, v]) => `${disc === 'rope' ? 'R' : 'B'}${n}${v === 'flash' ? ' F' : typeof v === 'number' && v < 5 ? ` z${v}` : v === 'zone' ? ' zone' : ''}`).join(' · ');
  const fullCard = [cardLine('rope'), cat === 'elementary' ? '' : cardLine('boulder')].filter(Boolean).join('<br>');
  const placeLine = gen === 'all'
    ? `${r.place}${ordSuffix(r.place)} in ${CATS[cat].label}`
    : `${r.gender_place}${ordSuffix(r.gender_place)} in ${CATS[cat].label} ${GENDER_LONG[r.gender_group]} · ${r.overall_place ?? r.place}${ordSuffix(r.overall_place ?? r.place)} overall`;
  $modal.innerHTML = `
    <div class="mbody">
      <h2 style="margin-bottom:2px">${esc(name)}</h2>
      <p class="muted small">${esc(eventName)} · ${esc(r.grade || '')}${r.school ? ' · ' + esc(r.school) : ''}</p>
      <div class="detailplace">${esc(placeLine)}</div>
      <div class="tablewrap" style="margin-top:10px"><table class="data compact">
        <thead><tr><th>Counted</th><th>Climb</th><th class="num">Pts</th></tr></thead>
        <tbody>${rows}</tbody></table></div>
      <div class="detailsum">
        <div><span>Climbs</span><strong>${(r.total ?? 0) - (r.flash_points || 0)}</strong></div>
        <div><span>Flash bonus</span><strong>+${r.flash_points || 0}</strong></div>
        <div class="tot"><span>Total</span><strong>${r.total ?? '—'}</strong></div>
      </div>
      ${champ && r.avg_monthly_place != null ? `<p class="small muted" style="margin-top:8px">Average monthly place: ${Number(r.avg_monthly_place).toFixed(2)} (championship tiebreak)</p>` : ''}
      ${fullCard ? `<p class="small" style="margin-top:10px"><strong>Whole scorecard</strong><br><span class="muted">${fullCard}</span></p>` : ''}
      <p class="small muted" style="margin-top:6px">R = route, B = boulder, z = highest zone on a Mod RP climb.${bonus ? ` <b class="fl">F</b> = flashed, +${bonus} each.` : ''}</p>
    </div>
    <div class="mfoot"><button class="btn ghost" id="closedetail">Close</button></div>`;
  $modal.showModal();
  qs('#closedetail', $modal).onclick = () => $modal.close();
}

// ---------------------------------------------------------------------------
// Score entry (phone-first)
// ---------------------------------------------------------------------------
async function pageScoreEntry(climberId, eventId) {
  if (!requireLogin()) return;
  const [c, e] = await Promise.all([
    q(sb.from('climbers').select('*, season:seasons(*), grade:season_grades(label)').eq('id', climberId).single()),
    q(sb.from('events').select(EVENT_COLS).eq('id', eventId).single()),
  ]);
  const [existing, climbs] = await Promise.all([
    q(sb.from('scores').select('*').eq('climber_id', climberId).eq('event_id', eventId).maybeSingle()),
    loadClimbs(c.season_id),
  ]);
  const season = c.season;
  const locked = e.locked || existing?.locked;
  const closed = !entryIsOpen(e);
  const readOnly = !state.isAdmin && (locked || closed || !canChange());

  view(`
    <a href="#/climber/${c.id}" class="small">← ${esc(fullName(c))}</a>
    <div class="eventhead" style="margin-top:8px">
      <div class="season">${esc(season.name)} season</div>
      <h1>${esc(e.name)}</h1>
      <div class="date">${esc(fmtDate(e.event_date))}</div>
      <div class="who">${esc(fullName(c))} · ${badge(c.category)}</div>
      <div class="who">${esc(entryLine(e))}</div>
    </div>
    ${existing ? `<div class="okbox small" style="margin-bottom:14px">Scores submitted${existing.admin_edited ? ' (corrected by staff)' : ''}. Last updated ${esc(fmtTime(existing.updated_at))}.${readOnly ? '' : ' Saving again replaces them.'}</div>` : ''}
    ${!canChange() ? accessNote() : readOnly ? `<div class="warnbox" style="margin-bottom:14px">${locked ? 'Results for this comp are locked.' : esc(entryLine(e)) + '.'} Ask staff if something needs fixing.</div>` : ''}
    ${state.isAdmin && (locked || closed) ? `<div class="warnbox" style="margin-bottom:14px">Admin edit: entry is ${locked ? 'locked' : 'closed'} for climbers, but you can still correct it.</div>` : ''}
    <form id="f" class="card" novalidate>
      ${scoreFieldsHTML(c.category, existing, readOnly, season.flash_bonus, e.kind === 'championship', climbs)}
      <div id="formerr" class="errbox" style="margin-top:14px" hidden></div>
      ${readOnly && existing ? `<div class="row between" style="margin-top:14px"><strong>Total ${existing.total}</strong><span class="small muted">${existing.flash_points ? `includes +${existing.flash_points} flash bonus` : ''}</span></div>` : ''}
    </form>
    ${readOnly ? '' : `
    <div class="totalbar">
      <div class="total"><small>Total</small><span id="tot">0</span><small id="totflash"></small></div>
      <button class="btn accent" id="save" form="f">${existing ? 'Update scores' : 'Submit scores'}</button>
    </div>`}`);

  const f = qs('#f');
  liveTotal(f, c.category, (t, fp) => {
    const el = qs('#tot'); if (el) el.textContent = t;
    const fl = qs('#totflash'); if (fl) fl.textContent = fp ? `incl. +${fp} flash` : '';
  }, season.flash_bonus, climbs);
  if (readOnly) return;

  f.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const errBox = qs('#formerr');
    const { payload, errors } = readScores(f, c.category);
    if (errors.length) {
      errBox.hidden = false; errBox.innerHTML = errors.map(esc).join('<br>');
      return;
    }
    errBox.hidden = true;
    const btn = qs('#save'); btn.disabled = true; btn.textContent = 'Saving…';
    try {
      const saved = await q(sb.from('scores')
        .upsert({ climber_id: c.id, event_id: e.id, category: c.category, ...payload }, { onConflict: 'climber_id,event_id' })
        .select('total').single());
      flash(`${existing ? 'Updated' : 'Saved'} ${e.name} scores for ${c.first_name}: total ${saved.total}`);
      go(`#/climber/${c.id}`);
    } catch (err) {
      btn.disabled = false; btn.textContent = existing ? 'Update scores' : 'Submit scores';
      errBox.hidden = false; errBox.textContent = errMsg(err);
    }
  });
}

// ---------------------------------------------------------------------------
// Public leaderboards
// ---------------------------------------------------------------------------
async function pageLeaderboards() {
  const events = await q(sb.from('events').select('id,name,seq,kind,event_date,entry_opens_at,entry_closes_at, season:seasons(id,name,archived,created_at)').eq('results_visible', true).order('seq'));
  const seasons = {};
  for (const e of events) if (!e.season.archived) (seasons[e.season.id] ||= { ...e.season, events: [] }).events.push(e);
  const list = Object.values(seasons).sort((a, b) => b.created_at.localeCompare(a.created_at));
  view(`
    <h1>Results</h1>
    ${list.length ? list.map((s) => `
      <div class="card"><h2>${esc(s.name)}</h2>
        <ul class="eventlist">${s.events.map((e) => `
          <li><div class="num ${e.kind === 'championship' ? 'champ' : ''}">${e.kind === 'championship' ? '★' : '#' + e.seq}</div>
            <div class="meta"><strong>${esc(e.name)}</strong><span class="small muted">${esc(fmtDate(e.event_date, { month: 'short', day: 'numeric', year: 'numeric' }))}</span></div>
            <a class="btn sm" href="#/leaderboard/${e.id}">View</a></li>`).join('')}
        </ul></div>`).join('') : '<div class="card"><p class="muted">No results yet. Each comp\'s results go live when score entry opens.</p></div>'}`);
}

// School ranking (Denver): a school's points = its top SCHOOL_TOP_N climber totals
// in the category, added up. Climbers of every gender count. Same points = shared place.
function schoolRanking(rows) {
  const by = {};
  rows.filter((r) => r.total != null && r.school).forEach((r) => (by[r.school] ||= []).push(r));
  const list = Object.entries(by).map(([school, rs]) => {
    const climbers = [...rs].sort((a, b) => b.total - a.total || (a.place ?? 0) - (b.place ?? 0) || a.climber_name.localeCompare(b.climber_name));
    const counted = climbers.slice(0, SCHOOL_TOP_N);
    return { school, climbers, counted, points: counted.reduce((n, r) => n + r.total, 0) };
  }).sort((a, b) => b.points - a.points || a.school.localeCompare(b.school));
  list.forEach((s, i) => { s.place = i && s.points === list[i - 1].points ? list[i - 1].place : i + 1; });
  return list;
}
function schoolRankingHtml(list, catLabel) {
  if (!list.length) return `<div class="card"><p class="muted">No ${esc(catLabel)} school results for this comp.</p></div>`;
  return `
    <h3 class="viewtitle">${esc(catLabel)} · School ranking</h3>
    <ul class="board">${list.map((s) => `
      <li class="${s.place <= 3 ? 'top' + s.place : ''}">
        <div class="place">${s.place}</div>
        <div class="who"><strong>${esc(s.school)}</strong>
          <div class="sub">${s.counted.map((r) => `${esc(r.climber_name)} ${r.total}`).join(' · ')}</div></div>
        <div class="tot">${s.points}</div>
      </li>`).join('')}</ul>
    <p class="small muted">School points = the top ${SCHOOL_TOP_N} scores from each school, added up (every gender counts). Same points: shared place.</p>
    ${list.map((s) => `
      <div class="card">
        <h3 style="margin:0 0 8px">${esc(s.school)}</h3>
        <div class="tablewrap"><table class="data compact">
          <thead><tr><th>#</th><th>Name</th><th>Grade</th><th class="num">Score</th></tr></thead>
          <tbody>${s.climbers.map((r, i) => `
            <tr${i < SCHOOL_TOP_N ? '' : ' class="muted"'}><td>${i + 1}</td><td>${i < SCHOOL_TOP_N ? `<strong>${esc(r.climber_name)}</strong>` : esc(r.climber_name)}</td>
              <td>${esc(r.grade || '')}</td><td class="num">${r.total}</td></tr>`).join('')}</tbody>
          <tfoot><tr><td colspan="3"><strong>Total score</strong> <span class="small muted">(top ${SCHOOL_TOP_N})</span></td><td class="num"><strong>${s.points}</strong></td></tr></tfoot>
        </table></div>
      </div>`).join('')}`;
}

async function pageLeaderboard(eventId) {
  const e = await q(sb.from('events').select(`${EVENT_COLS}, season:seasons(name,flash_bonus)`).eq('id', eventId).single());
  let rows = await q(sb.rpc('public_leaderboard', { p_event: eventId }));
  let updated = new Date();
  // Live results: refresh every minute while score entry is open.
  if (entryIsOpen(e)) {
    state.refresh = setInterval(async () => {
      if (location.hash !== `#/leaderboard/${eventId}` || document.hidden || $modal.open) return;
      try { rows = await q(sb.rpc('public_leaderboard', { p_event: eventId })); updated = new Date(); const y = window.scrollY; draw(); window.scrollTo(0, y); } catch { /* try again next minute */ }
    }, 60000);
  }
  if (!e.results_visible) { view(`<div class="card"><h2>${esc(e.name)}</h2><p>Results for this comp aren't live yet.${e.entry_opens_at && !e.results_hidden ? ` They go live ${esc(fmtWhen(e.entry_opens_at))}.` : ''}</p><a class="btn" href="#/leaderboards">All results</a></div>`); return; }
  let cat = sessionStorage.getItem('jk_cat') || 'elementary';
  let gen = sessionStorage.getItem('jk_gen') || 'all';
  const draw = () => {
    const inCat = rows.filter((r) => r.category === cat);
    if (gen === 'schools' && !SCHOOL_TOP_N) gen = 'all';
    const schools = gen === 'schools' ? schoolRanking(inCat) : [];
    const list = gen === 'schools' ? [] : placeView(inCat.filter((r) => gen === 'all' || r.gender_group === gen), gen)
      .sort((a, b) => a.place - b.place || a.climber_name.localeCompare(b.climber_name));
    view(`
      <a href="#/leaderboards" class="small">← All results</a>
      <div class="eventhead" style="margin-top:8px">
        <div class="season">${esc(e.season.name)} season</div>
        <h1>${esc(e.name)}</h1>
        <div class="date">${esc(fmtDate(e.event_date))}</div>
        ${entryIsOpen(e) ? `<div class="who"><span class="badge live">LIVE</span> Scores still coming in · updated ${esc(updated.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }))}, refreshes every minute</div>` : ''}
      </div>
      <div class="tabs">${CAT_ORDER.map((k) => `<button data-cat="${k}" class="${k === cat ? 'on' : ''}">${CATS[k].short}<span class="count">${rows.filter((r) => r.category === k).length}</span></button>`).join('')}</div>
      ${genderTabs(gen, (g) => inCat.filter((r) => g === 'all' || r.gender_group === g).length,
        SCHOOL_TOP_N ? `<button data-gen="schools" class="${gen === 'schools' ? 'on' : ''}">Schools<span class="count">${new Set(inCat.filter((r) => r.school && r.total != null).map((r) => r.school)).size}</span></button>` : '')}
      ${gen === 'schools' ? schoolRankingHtml(schools, CATS[cat].label) : `
      <h3 class="viewtitle">${CATS[cat].label}${gen === 'all' ? '' : ` · ${GENDER_LONG[gen]}`}</h3>
      ${list.length ? `<ul class="board">${list.map((r) => `
        <li class="tappable ${r.place <= 3 ? 'top' + r.place : ''}" data-i="${list.indexOf(r)}" role="button" tabindex="0">
          <div class="place">${r.place}</div>
          <div class="who"><strong>${esc(r.climber_name)}</strong>
            <div class="sub">${esc(r.grade)} · ${esc(r.school || '—')}${gen === 'all' ? '' : ` · ${r.overall_place}${ordSuffix(r.overall_place)} overall`}</div>
            <div class="scores">${scoreSummary(r, cat)}</div></div>
          <div class="tot">${r.total}<span class="chev">›</span></div>
        </li>`).join('')}</ul>` : `<div class="card"><p class="muted">No ${CATS[cat].short} School${gen === 'all' ? '' : ' ' + GENDER_LONG[gen]} results for this comp.</p></div>`}
      <p class="small muted">Tap a climber to see their climbs. Gender groups have their own places. ${cat === 'elementary' ? 'Score = best 3 routes' : 'Score = best 2 routes + best 2 boulders + next best climb'} (at least 1 Mod RP)${e.season.flash_bonus ? `, plus +${e.season.flash_bonus} for each flash (<b class="fl">F</b>)` : ''}. z = highest zone on a Mod RP climb. Same total: ${e.kind === 'championship' ? 'better average place at the monthly comps, then ' : ''}shared place.</p>`}`);
    qsa('[data-cat]').forEach((b) => b.addEventListener('click', () => { cat = b.dataset.cat; sessionStorage.setItem('jk_cat', cat); draw(); }));
    qsa('[data-gen]').forEach((b) => b.addEventListener('click', () => { gen = b.dataset.gen; sessionStorage.setItem('jk_gen', gen); draw(); }));
    qsa('.board li[data-i]').forEach((li) => {
      const open = () => showClimberDetail(list[Number(li.dataset.i)], cat, { champ: e.kind === 'championship', gen, eventName: e.name, bonus: e.season.flash_bonus });
      li.addEventListener('click', open);
      li.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') open(); });
    });
  };
  draw();
}

// ---------------------------------------------------------------------------
// TV scoreboard: big-screen view of the top climbers in every category.
//   #/tv/<eventId>          one comp
//   #/tv/season/<seasonId>  follows the season: shows the comp that's live
//                           now (or the most recent one with results)
//   add ?top=N to change how many climbers per list (3–15, default 5)
// Uses the public leaderboard, so it shows only what the public can see:
// names as set in season settings, grade and total. No contact info.
// ---------------------------------------------------------------------------
async function pageTV(isSeason, id) {
  const params = new URLSearchParams(location.hash.split('?')[1] || '');
  const top = Math.min(15, Math.max(3, Number(params.get('top')) || 5));
  const myHash = location.hash;
  let e = null, rows = [], updated = new Date(), err = '';

  const pickEvent = async () => {
    if (!isSeason) return q(sb.from('events').select(`${EVENT_COLS}, season:seasons(name,flash_bonus)`).eq('id', id).single());
    const evs = await q(sb.from('events').select(`${EVENT_COLS}, season:seasons(name,flash_bonus)`).eq('season_id', id).order('seq'));
    const live = evs.filter((x) => x.results_visible);
    return live.find((x) => entryIsOpen(x)) || live[live.length - 1] || evs[0] || null;
  };
  const load = async () => {
    try {
      e = await pickEvent();
      rows = e && e.results_visible ? await q(sb.rpc('public_leaderboard', { p_event: e.id })) : [];
      updated = new Date(); err = '';
    } catch (x) { err = errMsg(x); }
  };

  const list = (cat, g) => rows.filter((r) => r.category === cat && r.gender_group === g && r.gender_place <= top)
    .sort((a, b) => a.gender_place - b.gender_place || a.climber_name.localeCompare(b.climber_name));
  const time = (d) => d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

  const draw = () => {
    if (location.hash !== myHash) return;
    const head = `
      <header class="tvhead">
        <img class="tvlogo" src="img/Juggerknot%20Logo.png" alt="Jüggerknots">
        <div class="tvtitle">${e ? `<div class="tvseason">${esc(e.season.name)} season · ${esc(fmtDate(e.event_date, { month: 'long', day: 'numeric' }))}</div><h1>${esc(e.name)}</h1>` : '<h1>Scoreboard</h1>'}</div>
        <div class="tvmeta">
          ${e && entryIsOpen(e) ? '<span class="badge live">LIVE</span>' : ''}
          <span id="tvclock">${esc(time(new Date()))}</span>
          <small>Updated ${esc(time(updated))}${err ? ' · reconnecting…' : ''}</small>
        </div>
        <button class="tvbtn" id="tvfull" title="Full screen">⛶</button>
        ${state.isAdmin ? `<a class="tvbtn" href="#/admin${e ? `/season/${e.season_id}` : ''}" title="Back to admin">✕</a>` : ''}
      </header>`;
    if (!e || !e.results_visible) {
      view(`<div class="tv">${head}<div class="tvempty">${!e ? 'No comps yet.' : e.results_hidden ? 'Results are hidden right now.' : `Results go live ${esc(fmtWhen(e.entry_opens_at) || 'when score entry opens')}.`}</div></div>`);
    } else {
      view(`<div class="tv" style="--top:${top};--lists:${GENDER_ORDER.length}">${head}
        <div class="tvgrid">${CAT_ORDER.map((cat) => `
          <section class="tvcat c-${cat}">
            <h2>${esc(CATS[cat].label)}</h2>
            ${GENDER_ORDER.map((g) => { const L = list(cat, g); return `
              <div class="tvlist"><h3>${esc(GENDER_LONG[g])}</h3>
                ${L.length ? `<ol>${L.map((r) => `
                  <li class="${r.gender_place <= 3 ? 'top' + r.gender_place : ''}">
                    <span class="place">${r.gender_place}</span>
                    <span class="nm">${esc(r.climber_name)}<small>${esc(r.grade)}</small></span>
                    <span class="pts">${r.total}</span>
                  </li>`).join('')}</ol>` : '<p class="tvnone">No scores yet</p>'}
              </div>`; }).join('')}
          </section>`).join('')}
        </div></div>`);
    }
    qs('#tvfull')?.addEventListener('click', () => {
      const el = document.documentElement;
      if (document.fullscreenElement) document.exitFullscreen?.();
      else (el.requestFullscreen || el.webkitRequestFullscreen)?.call(el);
    });
  };

  await load();
  draw();
  // Refresh every 30 seconds; the clock ticks every 15.
  state.refresh = setInterval(async () => { if (location.hash !== myHash) return; await load(); draw(); }, 30000);
  state.clock = setInterval(() => { const c = qs('#tvclock'); if (c) c.textContent = time(new Date()); }, 15000);
}

// ---------------------------------------------------------------------------
// Admin: seasons
// ---------------------------------------------------------------------------
async function pageAdminHome() {
  if (!requireAdmin()) return;
  const seasons = await q(sb.from('seasons').select('*').order('created_at', { ascending: false }));
  const y = new Date().getFullYear();
  const suggest = new Date().getMonth() >= 6 ? `${y}–${y + 1}` : `${y - 1}–${y}`;
  view(`
    <div class="row" style="justify-content:space-between;margin-bottom:16px"><h1 style="margin:0">Admin</h1>
      <a class="btn" href="#/admin/accounts">Accounts</a></div>
    <form id="newseason" class="card row">
      <label class="field" style="flex:1;min-width:200px"><span>New season</span>
        <input name="name" type="text" placeholder="${suggest}" value="${seasons.some((s) => s.name === suggest) ? '' : suggest}"></label>
      <button class="btn accent" style="align-self:flex-end">Create season</button>
      <small class="muted" style="width:100%">Creates Comp #1–#6, a championship, route lists and grades 1–12. You can change dates, names and grades after.</small>
    </form>
    <div class="card"><h2>Seasons</h2>
      ${seasons.length ? `<ul class="eventlist">${seasons.map((s) => `
        <li><div class="meta"><strong>${esc(s.name)}</strong>
          <span class="small muted">${s.archived ? 'Archived' : s.signup_open ? 'Signup open' : 'Signup closed'}</span></div>
          <a class="btn sm" href="#/admin/season/${s.id}">Manage</a></li>`).join('')}</ul>` : '<p class="muted">No seasons yet.</p>'}
    </div>`);
  qs('#newseason').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const name = ev.target.elements.name.value.trim();
    if (!name) return toast('Enter a season name.', 'bad');
    try {
      const s = await q(sb.from('seasons').insert({ name }).select('id').single());
      flash(`Season ${name} created.`);
      go(`#/admin/season/${s.id}`);
    } catch (e) { toast(errMsg(e), 'bad'); }
  });
}

async function pageAdminSeason(id, tab = 'events') {
  if (!requireAdmin()) return;
  const season = await q(sb.from('seasons').select('*').eq('id', id).single());
  const tabs = [['events', 'Comps'], ['highlights', 'Highlights'], ['routes', 'Routes'], ['climbers', 'Climbers'], ['schools', 'Schools'], ['grades', 'Grades'], ['settings', 'Settings']];
  const head = `
    <a href="#/admin" class="small">← Seasons</a>
    <h1 style="margin-top:8px">${esc(season.name)}</h1>
    <div class="tabs">${tabs.map(([k, l]) => `<a href="#/admin/season/${id}/${k}" class="${k === tab ? 'on' : ''}">${l}</a>`).join('')}</div>`;
  const handlers = { events: adminEvents, highlights: adminHighlights, routes: adminRoutes, climbers: adminClimbers, schools: adminSchools, grades: adminGrades, settings: adminSettings, admins: () => go('#/admin/accounts') };
  await (handlers[tab] || adminEvents)(season, head);
}

async function adminEvents(season, head) {
  const events = await q(sb.from('events').select(EVENT_COLS).eq('season_id', season.id).order('seq'));
  const counts = await q(sb.from('scores').select('event_id, events!inner(season_id)').eq('events.season_id', season.id));
  const n = {}; counts.forEach((r) => (n[r.event_id] = (n[r.event_id] || 0) + 1));
  const tvTarget = window.__JK_DEMO ? '' : ' target="_blank" rel="noopener"';
  const tvUrl = location.href.split('#')[0] + `#/tv/season/${season.id}`;
  view(`${head}
    <div class="card tvcard">
      <h3>TV scoreboard</h3>
      <p class="small muted">A big-screen view of the top 5 climbers in every category, split by gender. It follows the season on its own: it shows the comp that's live and refreshes every 30 seconds. Open it on the TV browser and tap ⛶ for full screen.</p>
      <div class="row"><a class="btn accent" href="#/tv/season/${season.id}"${tvTarget}>Open TV scoreboard</a>
        <button type="button" class="btn ghost" id="tvcopy">Copy link</button></div>
      <p class="small muted" style="margin:8px 0 0">Want more names? Add <code>?top=10</code> to the end of the link (3–15).</p>
    </div>
    ${events.map((e) => `
      <div class="card" data-ev="${e.id}">
        <div class="row between"><h3 style="margin:0">${e.kind === 'championship' ? '★ ' : ''}${esc(e.name)}</h3>
          <span class="badge">${n[e.id] || 0} entries</span></div>
        <div class="eventadmin" style="margin-top:10px">
          <label class="field"><span>Name</span><input type="text" data-k="name" value="${esc(e.name)}"></label>
          <label class="field"><span>Date</span><input type="date" data-k="event_date" value="${esc(e.event_date || '')}"></label>
        </div>
        <div class="entrywin"><span class="badge ${entryIsOpen(e) ? 'live' : ''}">${esc({ open: 'Open', override: 'Open (override)', soon: 'Not open yet', closed: 'Closed', locked: 'Locked' }[entryState(e)])}</span>
          ${e.event_date ? `Auto: opens ${esc(fmtWhen(e.entry_opens_at))} · closes ${esc(fmtWhen(e.entry_closes_at))}` : 'Set a date to open score entry automatically.'}</div>
        <div class="toggles">
          <label class="check"><input type="checkbox" data-k="entry_open" ${e.entry_open ? 'checked' : ''}> Open score entry now (override)</label>
          <label class="check"><input type="checkbox" data-k="locked" ${e.locked ? 'checked' : ''}> Locked</label>
          <label class="check"><input type="checkbox" data-k="published" ${e.published ? 'checked' : ''}> Show results now (override)</label>
          <label class="check"><input type="checkbox" data-k="results_hidden" ${e.results_hidden ? 'checked' : ''}> Hide results</label>
        </div>
        <div class="entrywin"><span class="badge ${e.results_visible ? 'live' : ''}">${e.results_visible ? 'Results live' : 'Results hidden'}</span>
          ${e.results_hidden ? 'Hidden by staff.' : e.results_visible ? '' : e.entry_opens_at ? `Go live ${esc(fmtWhen(e.entry_opens_at))} with score entry.` : 'Go live when score entry opens.'}</div>
        <div class="row" style="margin-top:12px"><a class="btn sm" href="#/admin/event/${e.id}">Scores &amp; results →</a>
          <a class="btn sm ghost" href="#/tv/${e.id}"${tvTarget}>TV view</a></div>
      </div>`).join('')}`);
  qs('#tvcopy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(tvUrl); toast('Link copied.', 'ok'); }
    catch { showTextModal('TV scoreboard link', tvUrl); }
  });
  qsa('[data-ev]').forEach((card) => {
    qsa('[data-k]', card).forEach((el) => el.addEventListener('change', async () => {
      const k = el.dataset.k;
      const v = el.type === 'checkbox' ? el.checked : (el.value.trim() || null);
      if (k === 'name' && !v) { toast('Comp name can\'t be empty.', 'bad'); return; }
      try {
        await q(sb.from('events').update({ [k]: v }).eq('id', card.dataset.ev));
        flash('Saved.'); render();
      } catch (e) { toast(errMsg(e), 'bad'); if (el.type === 'checkbox') el.checked = !el.checked; }
    }));
  });
}

// Season highlights: top climbers (season standings) and top climbs, from every comp's results.
async function adminHighlights(season, head) {
  view(`${head}<div class="loading">Adding up the season…</div>`);
  const events = await q(sb.from('events').select('id,name,seq,kind,event_date').eq('season_id', season.id).order('seq'));
  const perEvent = await Promise.all(events.map((e) => q(sb.rpc('admin_event_results', { p_event: e.id }))));
  const entries = [];
  events.forEach((e, i) => perEvent[i].forEach((r) => { if (r.score_id) entries.push({ ...r, event: e }); }));
  const climbs = await loadClimbs(season.id);
  const ui = {
    cat: sessionStorage.getItem('jk_hcat') || 'elementary',
    gen: sessionStorage.getItem('jk_hgen') || 'all',
    champ: sessionStorage.getItem('jk_hchamp') !== '0',
  };

  const draw = () => {
    const pool = entries.filter((r) => r.category === ui.cat && (ui.gen === 'all' || r.gender_group === ui.gen)
      && (ui.champ || r.event.kind !== 'championship'));
    const compsCounted = events.filter((e) => ui.champ || e.kind !== 'championship');
    const compsWithScores = compsCounted.filter((e) => pool.some((r) => r.event.id === e.id));

    // ---- Top climbers: season points = sum of comp totals; same points → shared place
    const byClimber = {};
    for (const r of pool) {
      const c = (byClimber[r.climber_id] ||= { id: r.climber_id, name: `${r.first_name} ${r.last_name}`, school: r.school, grade: r.grade,
        gender: r.gender_group, points: 0, falls: 0, flashes: 0, comps: 0, best: null, places: [] });
      c.points += r.total || 0; c.falls += r.falls || 0; c.comps += 1;
      c.flashes += ['rope', 'boulder'].reduce((n, d) => n + Object.values(r.card?.[d] || {}).filter((v) => v === 'flash').length, 0);
      const pl = ui.gen === 'all' ? r.place : r.gender_place;
      if (pl != null) { c.places.push(pl); c.best = c.best == null ? pl : Math.min(c.best, pl); }
    }
    const standings = Object.values(byClimber).sort((a, b) => b.points - a.points || a.name.localeCompare(b.name));
    standings.forEach((c, i) => {
      const prev = standings[i - 1];
      c.rank = prev && prev.points === c.points ? prev.rank : i + 1;
      c.wins = c.places.filter((p) => p === 1).length;
      c.podiums = c.places.filter((p) => p <= 3).length;
    });

    // ---- Top climbs: from every scorecard (not just the scoring climbs)
    const routeStats = { rope: {}, boulder: {} };
    const sends = [];
    for (const r of pool) {
      for (const disc of ui.cat === 'elementary' ? ['rope'] : ['rope', 'boulder']) {
        for (const [k, v] of Object.entries(r.card?.[disc] || {})) {
          const n = Number(k);
          const topped = v === 'top' || v === 'flash' || v === 5;
          const st = (routeStats[disc][n] ||= { n, disc, sends: 0, flashes: 0, zones: 0 });
          if (topped) st.sends += 1; else st.zones += 1;
          if (v === 'flash') st.flashes += 1;
          if (topped) sends.push({ n, disc, points: pointsFor(climbs, disc, n) ?? 0, name: `${r.first_name} ${r.last_name}`, comp: r.event.name, flash: v === 'flash' });
        }
      }
    }
    const pts = (disc, n) => pointsFor(climbs, disc, n);
    const topList = (disc) => Object.values(routeStats[disc]).sort((a, b) => b.sends - a.sends || b.zones - a.zones || b.n - a.n).slice(0, 10);
    const hardest = (disc) => {
      const byRoute = {};
      sends.filter((x) => x.disc === disc).forEach((x) => { (byRoute[x.n] ||= { n: x.n, points: x.points, who: new Set() }).who.add(x.name); });
      return Object.values(byRoute).sort((a, b) => b.points - a.points || b.n - a.n).slice(0, 5);
    };
    const mostFlashed = Object.values({ ...routeStats.rope, ...Object.fromEntries(Object.entries(routeStats.boulder).map(([k, v]) => ['b' + k, v])) })
      .filter((x) => x.flashes > 0).sort((a, b) => b.flashes - a.flashes || b.n - a.n).slice(0, 5);
    const label = (disc, n) => `${disc === 'rope' ? 'Route' : 'Boulder'} ${n}${climbs?.[disc]?.find((c) => c.number === n)?.mod_rp ? ' (Mod RP)' : ''}`;
    const climbTable = (disc) => {
      const list = topList(disc);
      if (!list.length) return '<p class="muted small">No climbs logged yet.</p>';
      return `<div class="tablewrap"><table class="data compact"><thead><tr><th>#</th><th>${disc === 'rope' ? 'Route' : 'Boulder'}</th><th class="num">Pts</th><th class="num">Tops</th><th class="num">Flashes</th><th class="num">Zone only</th></tr></thead><tbody>
        ${list.map((x, i) => `<tr class="${i < 3 ? 'top' + (i + 1) : ''}"><td>${i + 1}</td><td><strong>${label(disc, x.n)}</strong></td><td class="num">${pts(disc, x.n) ?? ''}</td>
          <td class="num">${x.sends}</td><td class="num">${x.flashes}${x.sends ? ` <span class="att">${Math.round((x.flashes / x.sends) * 100)}%</span>` : ''}</td>
          <td class="num">${x.zones || ''}</td></tr>`).join('')}
      </tbody></table></div>`;
    };
    const hardList = (disc) => {
      const list = hardest(disc);
      if (!list.length) return '<p class="muted small">None yet.</p>';
      return `<ul class="hlist">${list.map((x) => `<li><strong>${label(disc, x.n)}</strong> <span class="muted small">${x.points} pts</span><div class="small">${[...x.who].map(esc).join(', ')}</div></li>`).join('')}</ul>`;
    };
    const fields = fieldsFor(ui.cat);
    const discs = ui.cat === 'elementary' ? ['rope'] : ['rope', 'boulder'];

    view(`${head}
      <div class="tabs">${CAT_ORDER.map((k) => `<button data-cat="${k}" class="${k === ui.cat ? 'on' : ''}">${CATS[k].label}</button>`).join('')}</div>
      ${genderTabs(ui.gen, (g) => new Set(entries.filter((r) => r.category === ui.cat && (g === 'all' || r.gender_group === g) && (ui.champ || r.event.kind !== 'championship')).map((r) => r.climber_id)).size)}
      <div class="toolbar">
        <label class="check small"><input type="checkbox" id="champ" ${ui.champ ? 'checked' : ''}> Include the Championship</label>
        <span class="spacer"></span>
        <button class="btn sm" id="csv">Export standings (CSV)</button>
      </div>
      <p class="small muted">${compsWithScores.length} of ${compsCounted.length} comps have scores so far${compsWithScores.length ? ` (${compsWithScores.map((e) => esc(e.name)).join(', ')})` : ''}.</p>

      <div class="card">
        <h2>Top climbers</h2>
        <p class="small muted">Season points = all of a climber's comp totals added up. Same points share a place. "Best" is their best finish at a single comp${ui.gen === 'all' ? '' : ` in ${GENDER_LONG[ui.gen]}`}.</p>
        ${standings.length ? `<div class="tablewrap"><table class="data"><thead><tr>
          <th>Place</th><th>Climber</th><th>Grade</th><th>School</th><th class="num">Comps</th><th class="num">Season pts</th><th class="num">Avg / comp</th>
          <th class="num">Best</th><th class="num">Wins</th><th class="num">Podiums</th><th class="num">Flashes</th></tr></thead><tbody>
          ${standings.map((c) => `<tr class="${c.rank <= 3 ? 'top' + c.rank : ''}">
            <td><span class="medal">${c.rank}</span></td><td><strong>${esc(c.name)}</strong>${ui.gen === 'all' && c.gender !== 'open' ? ` <span class="badge g-${c.gender}">${GENDERS[c.gender]}</span>` : ''}</td>
            <td>${esc(c.grade || '')}</td><td>${esc(c.school || '—')}</td><td class="num">${c.comps}</td><td class="num total">${c.points}</td>
            <td class="num">${Math.round(c.points / c.comps)}</td><td class="num">${c.best != null ? c.best + ordSuffix(c.best) : '—'}</td>
            <td class="num">${c.wins}</td><td class="num">${c.podiums}</td><td class="num">${c.flashes}</td></tr>`).join('')}
        </tbody></table></div>` : '<p class="muted">No scores yet for this group.</p>'}
      </div>

      <div class="card">
        <h2>Top climbs</h2>
        <p class="small muted">From every scorecard this season. Tops = completed (Mod RP: top zone); Zone only = Mod RP climbs held to a lower zone.</p>
        ${discs.map((d) => `<h3 style="margin-top:14px">${d === 'rope' ? 'Most-topped routes' : 'Most-topped boulders'}</h3>${climbTable(d)}`).join('')}
        <div class="grid2" style="margin-top:16px">
          ${discs.map((d) => `<div><h3>${d === 'rope' ? 'Hardest routes topped' : 'Hardest boulders topped'}</h3>${hardList(d)}</div>`).join('')}
          <div><h3>Most flashed</h3>${mostFlashed.length ? `<ul class="hlist">${mostFlashed.map((x) => `<li><strong>${label(x.disc, x.n)}</strong> <span class="muted small">${x.flashes} flash${x.flashes === 1 ? '' : 'es'} of ${x.sends}</span></li>`).join('')}</ul>` : '<p class="muted small">No flashes yet.</p>'}</div>
        </div>
      </div>`);

    qsa('[data-cat]').forEach((b) => b.addEventListener('click', () => { ui.cat = b.dataset.cat; sessionStorage.setItem('jk_hcat', ui.cat); draw(); }));
    qsa('[data-gen]').forEach((b) => b.addEventListener('click', () => { ui.gen = b.dataset.gen; sessionStorage.setItem('jk_hgen', ui.gen); draw(); }));
    qs('#champ').addEventListener('change', (e) => { ui.champ = e.target.checked; sessionStorage.setItem('jk_hchamp', ui.champ ? '1' : '0'); draw(); });
    qs('#csv').addEventListener('click', () => {
      const header = ['Season', 'Category', 'Group', 'Place', 'Climber', 'Grade', 'School', 'Comps', 'Season points', 'Avg per comp', 'Best finish', 'Wins', 'Podiums', 'Flashes'];
      const lines = [header, ...standings.map((c) => [season.name, CATS[ui.cat].label, ui.gen === 'all' ? 'All' : GENDER_LONG[ui.gen], c.rank, c.name, c.grade, c.school,
        c.comps, c.points, Math.round(c.points / c.comps), c.best ?? '', c.wins, c.podiums, c.flashes])];
      download(`juggerknot-${slug(season.name)}-${slug(CATS[ui.cat].short)}-${ui.gen}-standings.csv`, lines.map((l) => l.map(csvCell).join(',')).join('\r\n'));
    });
    void fields;
  };
  draw();
}

async function adminRoutes(season, head) {
  const climbs = await loadClimbs(season.id);
  const card = (disc) => {
    const list = climbs[disc];
    return `<div class="card" data-disc="${disc}">
      <div class="row between"><h2 style="margin:0">${disc === 'rope' ? 'Routes' : 'Boulders'}</h2><span class="badge">${list.length} · ${list.filter((r) => r.mod_rp).length} Mod RP</span></div>
      <form class="row countform" style="margin:12px 0">
        <label class="field" style="flex:1;min-width:140px"><span>Number of ${disc === 'rope' ? 'routes' : 'boulders'}</span>
          <input name="count" type="number" min="0" max="999" value="${list.length}"></label>
        <button class="btn sm" style="align-self:flex-end;min-height:48px">Update</button>
        <button class="btn sm ghost resetpts" type="button" style="align-self:flex-end;min-height:48px">Reset points to # × 100</button>
      </form>
      <div class="routegrid">${list.map((r) => `
        <div class="routecell ${r.mod_rp ? 'mod' : ''}"><span>${disc === 'rope' ? 'R' : 'B'}${r.number}</span>
          <input type="number" min="0" max="100000" data-num="${r.number}" value="${r.points}" aria-label="${DISC_NAME[disc]} ${r.number} points">
          <label class="modchk"><input type="checkbox" data-mod="${r.number}" ${r.mod_rp ? 'checked' : ''}> Mod RP</label></div>`).join('')}
      </div>
    </div>`;
  };
  view(`${head}
    <p class="small muted">These are the climbs on the scorecard. Tick <strong>Mod RP</strong> for climbs scored by zone (routes: 1/5 of the points per zone; boulders: one zone worth 50%). Changing points or Mod RP re-totals every entry this season. A climb that's on someone's scorecard can't be removed.</p>
    ${card('rope')}${card('boulder')}`);
  qsa('[data-disc]').forEach((cardEl) => {
    const disc = cardEl.dataset.disc;
    const list = climbs[disc];
    qsa('[data-num]', cardEl).forEach((inp) => inp.addEventListener('change', async () => {
      const v = Number(inp.value);
      if (!Number.isInteger(v) || v < 0 || v > 100000) { toast('Points must be a whole number from 0 to 100000.', 'bad'); return; }
      try {
        await q(sb.from('season_climbs').update({ points: v }).eq('season_id', season.id).eq('discipline', disc).eq('number', Number(inp.dataset.num)));
        toast(`${DISC_NAME[disc]} ${inp.dataset.num}: ${v} pts. Entries re-totaled.`);
      } catch (err) { toast(errMsg(err), 'bad'); }
    }));
    qsa('[data-mod]', cardEl).forEach((chk) => chk.addEventListener('change', async () => {
      try {
        await q(sb.from('season_climbs').update({ mod_rp: chk.checked }).eq('season_id', season.id).eq('discipline', disc).eq('number', Number(chk.dataset.mod)));
        chk.closest('.routecell').classList.toggle('mod', chk.checked);
        toast(`${DISC_NAME[disc]} ${chk.dataset.mod}: ${chk.checked ? 'Mod RP' : 'redpoint'}. Entries re-totaled.`);
      } catch (err) { chk.checked = !chk.checked; toast(errMsg(err), 'bad'); }
    }));
    qs('.countform', cardEl).addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const want = Number(ev.target.elements.count.value);
      if (!Number.isInteger(want) || want < 0 || want > 999) { toast('Enter a number from 0 to 999.', 'bad'); return; }
      const have = list.length ? Math.max(...list.map((r) => r.number)) : 0;
      try {
        if (want > have) {
          const rows = Array.from({ length: want - have }, (_, i) => { const n = have + i + 1; return { season_id: season.id, discipline: disc, number: n, points: n * 100, mod_rp: n === 1 || n % 5 === 0 }; });
          await q(sb.from('season_climbs').insert(rows));
        } else if (want < have) {
          if (!(await askConfirm(`Remove ${DISC_SHORT[disc].toLowerCase()}s ${want + 1}–${have}?`, { ok: 'Remove', danger: true }))) return;
          for (let n = have; n > want; n--) {
            await q(sb.from('season_climbs').delete().eq('season_id', season.id).eq('discipline', disc).eq('number', n));
          }
        }
        flash('Route list updated.'); render();
      } catch (err) { toast(errMsg(err), 'bad'); render(); }
    });
    qs('.resetpts', cardEl).addEventListener('click', async () => {
      if (!(await askConfirm(`Set every ${DISC_SHORT[disc].toLowerCase()}'s points to its number × 100? Entries will be re-totaled.`, { ok: 'Reset points' }))) return;
      try {
        for (const r of list) if (r.points !== r.number * 100)
          await q(sb.from('season_climbs').update({ points: r.number * 100 }).eq('season_id', season.id).eq('discipline', disc).eq('number', r.number));
        flash('Points reset.'); render();
      } catch (err) { toast(errMsg(err), 'bad'); }
    });
  });
}

async function adminClimbers(season, head) {
  const climbers = await q(sb.from('climbers')
    .select('id,first_name,last_name,category,school_other,gender,created_at, grade:season_grades(label,sort_order), school:schools(name), scores(count)')
    .eq('season_id', season.id).order('last_name'));
  let filter = { q: '', cat: '' };
  const draw = () => {
    const list = climbers.filter((c) => (!filter.cat || c.category === filter.cat)
      && (!filter.q || `${fullName(c)} ${schoolName(c)}`.toLowerCase().includes(filter.q.toLowerCase())));
    qs('#list').innerHTML = `<div class="tablewrap"><table class="data"><thead><tr>
      <th>Name</th><th>Category</th><th>Grade</th><th>School</th><th class="num">Entries</th><th></th></tr></thead><tbody>
      ${list.map((c) => `<tr><td>${esc(c.last_name)}, ${esc(c.first_name)}</td><td>${badge(c.category)}</td><td>${esc(c.grade?.label)}</td>
        <td>${esc(schoolName(c))}${c.school_other ? ' <span class="badge warn">not on list</span>' : ''}</td>
        <td class="num">${c.scores?.[0]?.count ?? 0}</td>
        <td><a class="btn sm ghost" href="#/climber/${c.id}">Scores</a> <a class="btn sm ghost" href="#/climber/${c.id}/edit">Edit</a></td></tr>`).join('')}
      </tbody></table></div><p class="small muted">${list.length} of ${climbers.length} climbers · To delete a climber, tap Edit.</p>`;
  };
  view(`${head}
    <div class="toolbar">
      <input type="search" id="q" placeholder="Search name or school">
      <select id="cat"><option value="">All categories</option>${CAT_ORDER.map((k) => `<option value="${k}">${CATS[k].label}</option>`).join('')}</select>
    </div><div id="list"></div>`);
  qs('#q').addEventListener('input', (e) => { filter.q = e.target.value; draw(); });
  qs('#cat').addEventListener('change', (e) => { filter.cat = e.target.value; draw(); });
  draw();
}

async function adminSchools(season, head) {
  const [schools, climbers] = await Promise.all([
    q(sb.from('schools').select('*').eq('season_id', season.id).order('name')),
    q(sb.from('climbers').select('school_id, school_other, category').eq('season_id', season.id)),
  ]);
  const used = {}; climbers.forEach((c) => c.school_id && (used[c.school_id] = (used[c.school_id] || 0) + 1));
  let cat = sessionStorage.getItem('jk_scat') || 'high';
  const draw = () => {
    const list = schools.filter((s) => s.category === cat);
    const others = [...new Set(climbers.filter((c) => c.category === cat && c.school_other).map((c) => c.school_other))];
    // Flag likely duplicates on the client too
    const dupes = new Set();
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++)
      if (similar(list[i].name, list[j].name) >= 0.75) { dupes.add(list[i].id); dupes.add(list[j].id); }
    view(`${head}
      <div class="tabs">${CAT_ORDER.map((k) => `<button data-cat="${k}" class="${k === cat ? 'on' : ''}">${CATS[k].short}<span class="count">${schools.filter((s) => s.category === k).length}</span></button>`).join('')}</div>
      <form id="add" class="card row">
        <label class="field" style="flex:1;min-width:200px"><span>Add a ${CATS[cat].short} school</span><input name="name" type="text" autocapitalize="words"></label>
        <button class="btn accent" style="align-self:flex-end">Add</button>
      </form>
      <div class="card">
        ${list.length ? list.map((s) => `
          <div class="editrow" data-id="${s.id}">
            <label class="field"><span>${dupes.has(s.id) ? '<span class="badge warn">Possible duplicate</span> ' : ''}<span class="muted small">${used[s.id] || 0} climbers</span></span>
              <input type="text" value="${esc(s.name)}" data-k="name"></label>
            <div class="row">
              <select data-merge style="width:auto;min-height:40px"><option value="">Merge into…</option>${list.filter((o) => o.id !== s.id).map((o) => `<option value="${o.id}">${esc(o.name)}</option>`).join('')}</select>
              <button class="btn sm ghost" data-del ${used[s.id] ? 'disabled title="In use — merge instead"' : ''}>Delete</button>
            </div>
          </div>`).join('') : '<p class="muted">No schools on this list yet.</p>'}
      </div>
      ${others.length ? `<div class="card"><h3>Typed in by climbers (not on list)</h3><p class="small muted">Add these to the list, then edit those climbers to pick it.</p>
        ${others.map((o) => `<div class="row between" style="padding:6px 0"><span>${esc(o)}</span><button class="btn sm ghost" data-addother="${esc(o)}">Add to list</button></div>`).join('')}</div>` : ''}`);
    qsa('.tabs button').forEach((b) => b.addEventListener('click', () => { cat = b.dataset.cat; sessionStorage.setItem('jk_scat', cat); draw(); }));
    const add = async (name, force = false) => {
      try {
        const r = await q(sb.rpc('find_or_create_school', { p_season: season.id, p_category: cat, p_name: name, p_force: force }));
        if (r.status === 'similar') {
          if (await askConfirm(`Similar school already listed: ${r.matches.map((m) => m.name).join(', ')}.\n\nAdd "${name}" anyway?`, { ok: 'Add anyway' })) return add(name, true);
          return;
        }
        toast(r.status === 'exists' ? `Already listed as ${r.name}.` : 'School added.');
        render();
      } catch (e) { toast(errMsg(e), 'bad'); }
    };
    qs('#add').addEventListener('submit', (ev) => { ev.preventDefault(); const v = ev.target.elements.name.value.trim(); if (v) add(v); });
    qsa('[data-addother]').forEach((b) => b.addEventListener('click', () => add(b.dataset.addother)));
    qsa('.editrow').forEach((row) => {
      const sid = row.dataset.id;
      qs('[data-k=name]', row).addEventListener('change', async (e) => {
        try { await q(sb.from('schools').update({ name: e.target.value }).eq('id', sid)); toast('Renamed.'); }
        catch (err) { toast(/duplicate/.test(err.message) ? 'That name matches another school on this list. Use Merge instead.' : errMsg(err), 'bad'); }
      });
      qs('[data-merge]', row).addEventListener('change', async (e) => {
        const into = e.target.value; if (!into) return;
        const a = list.find((s) => s.id === sid).name, b = list.find((s) => s.id === into).name;
        if (!(await askConfirm(`Merge "${a}" into "${b}"? Climbers at "${a}" will move to "${b}".`, { ok: 'Merge' }))) { e.target.value = ''; return; }
        try { await q(sb.rpc('merge_schools', { p_from: sid, p_into: into })); flash('Schools merged.'); render(); }
        catch (err) { toast(errMsg(err), 'bad'); }
      });
      qs('[data-del]', row).addEventListener('click', async () => {
        if (!(await askConfirm('Delete this school?', { ok: 'Delete', danger: true }))) return;
        try { await q(sb.from('schools').delete().eq('id', sid)); flash('Deleted.'); render(); }
        catch (err) { toast(errMsg(err), 'bad'); }
      });
    });
  };
  draw();
}

async function adminGrades(season, head) {
  const grades = await q(sb.from('season_grades').select('*').eq('season_id', season.id).order('sort_order'));
  const catSel = (v) => `<select data-k="category">${CAT_ORDER.map((k) => `<option value="${k}" ${v === k ? 'selected' : ''}>${CATS[k].label}</option>`).join('')}</select>`;
  view(`${head}
    <div class="card">
      <p class="small muted">Grade choices shown at signup. Each grade places the climber in a category. A grade's category can't change once climbers are in it.</p>
      <div class="tablewrap"><table class="data"><thead><tr><th>Label</th><th>Category</th><th>Order</th><th></th></tr></thead><tbody>
        ${grades.map((g) => `<tr data-id="${g.id}"><td><input type="text" data-k="label" value="${esc(g.label)}" style="min-width:90px"></td><td>${catSel(g.category)}</td>
          <td><input type="number" data-k="sort_order" value="${g.sort_order}" style="width:80px"></td><td><button class="btn sm ghost" data-del>Remove</button></td></tr>`).join('')}
      </tbody></table></div>
    </div>
    <form id="add" class="card row">
      <label class="field" style="flex:1;min-width:120px"><span>New grade label</span><input name="label" type="text" placeholder="e.g. 5th"></label>
      <label class="field" style="flex:1;min-width:160px"><span>Category</span>${catSel('elementary').replace('data-k="category"', 'name="category"')}</label>
      <button class="btn accent" style="align-self:flex-end">Add grade</button>
    </form>`);
  qsa('tr[data-id]').forEach((tr) => {
    qsa('[data-k]', tr).forEach((el) => el.addEventListener('change', async () => {
      const v = el.dataset.k === 'sort_order' ? Number(el.value) : el.value.trim();
      try { await q(sb.from('season_grades').update({ [el.dataset.k]: v }).eq('id', tr.dataset.id)); toast('Saved.'); }
      catch (e) { toast(errMsg(e), 'bad'); render(); }
    }));
    qs('[data-del]', tr).addEventListener('click', async () => {
      try { await q(sb.from('season_grades').delete().eq('id', tr.dataset.id)); flash('Removed.'); render(); }
      catch (e) { toast(/foreign key/.test(e.message) ? 'Climbers are in this grade, so it can\'t be removed.' : errMsg(e), 'bad'); }
    });
  });
  qs('#add').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const label = ev.target.label.value.trim(); if (!label) return;
    try {
      await q(sb.from('season_grades').insert({ season_id: season.id, label, category: ev.target.category.value, sort_order: (grades.at(-1)?.sort_order || 0) + 1 }));
      flash('Grade added.'); render();
    } catch (e) { toast(errMsg(e), 'bad'); }
  });
}

async function adminSettings(season, head) {
  view(`${head}
    <form id="f" class="card stack">
      <label class="field"><span>Season name</span><input name="name" type="text" value="${esc(season.name)}"></label>
      <label class="check"><input type="checkbox" name="signup_open" ${season.signup_open ? 'checked' : ''}> Signup open for new climbers</label>
      <label class="check"><input type="checkbox" name="archived" ${season.archived ? 'checked' : ''}> Archived (hide from home and results pages)</label>
      <h3 style="margin-top:8px">Score entry</h3>
      <p class="small muted" style="margin:0">Points come from the season's route lists. Edit them on the <a href="#/admin/season/${season.id}/routes">Routes</a> tab.</p>
      <h3 style="margin-top:8px">Score entry window</h3>
      <p class="small muted" style="margin:0">Each comp opens for score entry automatically on its date and closes after. Times are ${esc(season.timezone || 'America/Denver')} time.</p>
      <div class="grid2">
        <label class="field"><span>Opens on comp day at</span><input name="entry_open_time" type="time" value="${esc(String(season.entry_open_time || '12:00').slice(0, 5))}"></label>
        <label class="field"><span>Closes at</span><input name="entry_close_time" type="time" value="${esc(String(season.entry_close_time || '20:00').slice(0, 5))}"></label>
      </div>
      <label class="field"><span>Closes on</span>
        <select name="entry_close_days">${[[0, 'The comp day'], [1, 'The next day'], [2, '2 days after'], [3, '3 days after'], [7, 'A week after']].map(([v, l]) => `<option value="${v}" ${Number(season.entry_close_days ?? 1) === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label class="field"><span>Flash bonus (points per flashed climb)</span><input name="flash_bonus" type="number" min="0" max="1000" value="${season.flash_bonus ?? 20}">
        <small>Flash = completed on the first attempt (Mod RP climbs too). Changing this re-totals the season's entries. Set to 0 to turn flashes off.</small></label>

      <p class="small muted">Open or close score entry per comp on the Comps tab.</p>
      <label class="field"><span>Names on public results</span>
        <select name="public_name_format">
          <option value="full" ${season.public_name_format === 'full' ? 'selected' : ''}>First and last name</option>
          <option value="last_initial" ${season.public_name_format === 'last_initial' ? 'selected' : ''}>First name and last initial</option>
        </select></label>
      <button class="btn accent">Save settings</button>
    </form>
    <div class="card"><h3>Delete season</h3><p class="small muted">Permanently deletes this season's comps, climbers and scores.</p>
      <button class="btn danger sm" id="del">Delete ${esc(season.name)}</button></div>`);
  qs('#f').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const f = ev.target;
    const row = { name: f.elements.name.value.trim(), signup_open: f.signup_open.checked, archived: f.archived.checked,
      flash_bonus: Number(f.flash_bonus.value),
      entry_open_time: f.entry_open_time.value || '12:00', entry_close_time: f.entry_close_time.value || '20:00',
      entry_close_days: Number(f.entry_close_days.value), public_name_format: f.public_name_format.value };
    if (!Number.isInteger(row.flash_bonus) || row.flash_bonus < 0 || row.flash_bonus > 1000) return toast('Flash bonus must be a whole number from 0 to 1000.', 'bad');
    try { await q(sb.from('seasons').update(row).eq('id', season.id)); flash('Settings saved.'); render(); }
    catch (e) { toast(errMsg(e), 'bad'); }
  });
  qs('#del').addEventListener('click', async () => {
    const typed = await askConfirm(`Type the season name (${season.name}) to delete it permanently.`, { ok: 'Delete season', danger: true, input: season.name });
    if (typed === null) return;
    if (typed.trim() !== season.name) { toast('Name didn\'t match. Season not deleted.', 'bad'); return; }
    try { await q(sb.from('seasons').delete().eq('id', season.id)); flash('Season deleted.'); go('#/admin'); }
    catch (e) { toast(errMsg(e), 'bad'); }
  });
}

// ---------------------------------------------------------------------------
// Admin: accounts — add families, change login email or phone, admin or
// family, turn accounts off. (Laid out like the UG Setting app's account lists.)
// ---------------------------------------------------------------------------
async function pageAdminAccounts() {
  if (!requireAdmin()) return;
  const [accounts, climbers] = await Promise.all([
    q(sb.rpc('admin_list_accounts')),
    q(sb.from('climbers').select('id, owner_id, first_name, last_name').order('last_name').order('first_name')),
  ]);
  const kids = {};
  climbers.forEach((c) => {
    const n = `${c.first_name} ${c.last_name}`;
    const k = (kids[c.owner_id] ||= []);
    if (!k.includes(n)) k.push(n);
  });
  const kidLine = (a) => (kids[a.user_id] || []).join(', ') || 'No climbers yet';
  const searchText = (a) => esc(`${a.email || ''} ${(kids[a.user_id] || []).join(' ')}`.toLowerCase());
  // Which gym's accounts to show (starts on this app's gym; remembered while you work)
  const gymSel = sessionStorage.getItem('jk_accgym') || 'Denver';
  const inGym = (a) => gymSel === 'All' || !a.gym || a.gym === gymSel;
  const gymCount = (g) => accounts.filter((a) => g === 'All' || !a.gym || a.gym === g).length;
  const active = accounts.filter((a) => !a.disabled && inGym(a));
  const off = accounts.filter((a) => a.disabled && inGym(a));
  const admins = active.filter((a) => a.is_admin);
  const families = active.filter((a) => !a.is_admin);
  const label = (a) => a.email || 'this account';

  const row = (a) => `
    <li class="acct" data-search="${searchText(a)}">
      <div class="acctrow">
        <div class="meta"><strong>${esc(a.email || 'No email')}${a.is_me ? ' <span class="badge">You</span>' : ''}</strong>
          <span class="small muted">${esc(kidLine(a))}</span></div>
        ${a.is_owner
          ? `<span class="badge" title="The owner always stays an admin and can't be turned off">Admin · Owner 🔒</span>`
          : `<select class="rolesel" data-role="${a.user_id}" data-label="${esc(label(a))}" aria-label="Role" ${a.is_me ? 'disabled' : ''}>
              <option value="family" ${a.is_admin ? '' : 'selected'}>Family</option>
              <option value="admin" ${a.is_admin ? 'selected' : ''}>Admin</option></select>`}
        ${a.is_owner && !a.is_me ? '' : `<button class="btn sm ghost" data-edit="${a.user_id}">Edit</button>`}
        ${a.is_me || a.is_owner ? '' : `<button class="btn sm ghost dangertext" data-off="${a.user_id}" data-label="${esc(label(a))}">Remove</button>`}
      </div>
      <form class="acctedit stack" data-form="${a.user_id}" hidden>
        <label class="field"><span>Login email</span>
          <input name="email" type="email" value="${esc(a.email || '')}" autocapitalize="off" spellcheck="false" autocomplete="off"></label>
        <label class="field"><span>New phone number</span>
          <input name="phone" type="tel" inputmode="numeric" placeholder="10 digits, or leave blank to keep it" autocomplete="off">
          <small>The phone number is the password. It's never shown, only replaced.</small></label>
        <div class="row"><button class="btn sm accent">Save</button><button type="button" class="btn sm ghost" data-cancel>Cancel</button></div>
      </form>
    </li>`;
  const list = (rows, empty) => rows.length ? `<ul class="eventlist acctlist">${rows.map(row).join('')}</ul>` : `<p class="small muted">${empty}</p>`;

  view(`
    <a href="#/admin" class="small">← Admin</a>
    <h1 style="margin-top:8px">Accounts</h1>
    <div class="card">
      <div class="seg" role="radiogroup" aria-label="Show accounts for" style="margin-bottom:12px">
        ${['Castle Rock', 'Denver', 'All'].map((g) => `<label><input type="radio" name="accgym" value="${g}" ${g === gymSel ? 'checked' : ''}><span>${g} (${gymCount(g)})</span></label>`).join('')}
      </div>
      <label class="field"><span>Find an account</span>
        <input id="accq" type="search" placeholder="Email or climber name" autocapitalize="off" spellcheck="false" autocomplete="off"></label>
      <p class="small muted" id="accnone" hidden style="margin:8px 0 0">No accounts match.</p>
    </div>
    <div class="card">
      <h3>Admins <span class="badge">${admins.length}</span></h3>
      <p class="small muted">Admins manage seasons, comps, scores and accounts.</p>
      ${list(admins, 'None yet.')}
    </div>
    <div class="card">
      <h3>Families <span class="badge">${families.length}</span></h3>
      <p class="small muted">Families add their climbers and enter scores. Change the role to make someone an admin.</p>
      ${list(families, 'No family accounts yet.')}
    </div>
    <form id="addacct" class="card stack">
      <h3>Add an account</h3>
      <label class="field"><span>Email</span>
        <input name="email" type="email" autocapitalize="off" spellcheck="false" autocomplete="off" placeholder="parent@example.com"></label>
      <label class="field"><span>Phone number (their password)</span>
        <input name="phone" type="tel" inputmode="numeric" autocomplete="off" placeholder="3035550123"></label>
      <div class="field"><span style="display:block;font-weight:600;font-size:.9rem;margin-bottom:6px">Role</span>
        <div class="seg">
          <label><input type="radio" name="role" value="family" checked><span>Family</span></label>
          <label><input type="radio" name="role" value="admin"><span>Admin</span></label>
        </div></div>
      <button class="btn accent">Add account</button>
      <p class="small muted" style="margin:0">They can log in right away with this email and phone number. Families can also create their own account from the login page.</p>
    </form>
    ${off.length ? `<div class="card">
      <h3>Turned-off accounts <span class="badge">${off.length}</span></h3>
      <p class="small muted">These can't log in. Their climbers and results are kept.</p>
      <ul class="eventlist acctlist">${off.map((a) => `
        <li class="acct" data-search="${searchText(a)}"><div class="acctrow">
          <div class="meta"><strong>${esc(a.email || 'No email')}</strong><span class="small muted">${esc(kidLine(a))}</span></div>
          <button class="btn sm" data-on="${a.user_id}">Turn back on</button>
          <button class="btn sm ghost dangertext" data-del="${a.user_id}" data-label="${esc(label(a))}" data-kids="${(kids[a.user_id] || []).length}">Delete</button>
        </div></li>`).join('')}</ul>
    </div>` : ''}`);

  // Re-draw without jumping back to the top of the page.
  const redraw = async (msg) => { const y = window.scrollY; await pageAdminAccounts(); window.scrollTo(0, y); if (msg) toast(msg); };
  const run = async (fn, msg) => { try { await fn(); await redraw(msg); } catch (e) { toast(errMsg(e), 'bad'); } };

  // Search (filters as you type; remembered while you work)
  const box = qs('#accq');
  const filter = () => {
    const t = box.value.trim().toLowerCase();
    sessionStorage.setItem('jk_accq', box.value);
    let shown = 0;
    qsa('li.acct').forEach((li) => { const hit = !t || li.dataset.search.includes(t); li.hidden = !hit; if (hit) shown++; });
    qs('#accnone').hidden = shown > 0 || !t;
  };
  box.value = sessionStorage.getItem('jk_accq') || '';
  box.addEventListener('input', filter);
  filter();
  qsa('input[name=accgym]').forEach((r) => r.addEventListener('change', () => { sessionStorage.setItem('jk_accgym', r.value); redraw(); }));

  // Role: family ↔ admin
  qsa('[data-role]').forEach((sel) => sel.addEventListener('change', async () => {
    const toAdmin = sel.value === 'admin';
    const ok = await askConfirm(toAdmin
      ? `Make ${sel.dataset.label} an admin? They'll be able to manage seasons, scores and accounts.`
      : `Remove admin access for ${sel.dataset.label}? They can still log in as a family.`, { ok: toAdmin ? 'Make admin' : 'Remove admin', danger: !toAdmin });
    if (!ok) { sel.value = toAdmin ? 'family' : 'admin'; return; }
    run(() => q(sb.rpc('admin_set_role', { p_user: sel.dataset.role, p_admin: toAdmin })), toAdmin ? 'Now an admin.' : 'Admin access removed.');
  }));

  // Edit email / phone
  qsa('[data-edit]').forEach((b) => b.addEventListener('click', () => {
    const f = qs(`[data-form="${b.dataset.edit}"]`);
    const open = f.hidden;
    qsa('.acctedit').forEach((x) => (x.hidden = true));
    f.hidden = !open;
    if (open) qs('[name=email]', f).focus();
  }));
  qsa('.acctedit').forEach((f) => {
    qs('[data-cancel]', f).addEventListener('click', () => { f.reset(); f.hidden = true; });
    f.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const email = f.email.value.trim(), rawPhone = f.phone.value.trim();
      if (!isEmail(email)) return toast('Enter a valid email address.', 'bad');
      const phone = rawPhone ? phonePassword(rawPhone) : null;
      if (rawPhone && !phone) return toast('Enter the phone number as 10 digits, like 3035550123.', 'bad');
      run(() => q(sb.rpc('admin_update_account', { p_user: f.dataset.form, p_email: email, p_phone: phone })),
        phone ? 'Saved. They log in with the new phone number now.' : 'Saved.');
    });
  });

  // Remove = turn off (like the setting app), turn back on, delete for good
  qsa('[data-off]').forEach((b) => b.addEventListener('click', async () => {
    if (!(await askConfirm(`Remove ${b.dataset.label}?\nThey won't be able to log in. Their climbers and results stay, and you can turn the account back on.`, { ok: 'Remove', danger: true }))) return;
    run(() => q(sb.rpc('admin_set_disabled', { p_user: b.dataset.off, p_off: true })), 'Account turned off.');
  }));
  qsa('[data-on]').forEach((b) => b.addEventListener('click', () =>
    run(() => q(sb.rpc('admin_set_disabled', { p_user: b.dataset.on, p_off: false })), 'Account turned back on.')));
  qsa('[data-del]').forEach((b) => b.addEventListener('click', async () => {
    const n = +b.dataset.kids;
    const typed = await askConfirm(`Delete ${b.dataset.label} for good?${n ? `\nThis also deletes ${n === 1 ? 'its climber' : `its ${n} climbers`} and all their scores, so past results will change.` : ''}\nThis can't be undone. Type DELETE to confirm.`, { ok: 'Delete forever', danger: true, input: 'DELETE' });
    if (typed == null) return;
    if (typed.trim().toUpperCase() !== 'DELETE') return toast('Not deleted. Type DELETE to confirm.', 'bad');
    run(() => q(sb.rpc('admin_delete_account', { p_user: b.dataset.del })), 'Account deleted.');
  }));

  // Add an account
  qs('#addacct').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const f = ev.target, email = f.email.value.trim(), phone = phonePassword(f.phone.value);
    if (!isEmail(email)) return toast('Enter a valid email address.', 'bad');
    if (!phone) return toast('Enter the phone number as 10 digits, like 3035550123.', 'bad');
    const admin = qs('[name=role]:checked', f).value === 'admin';
    const btn = qs('button.accent', f); btn.disabled = true;
    try {
      await q(sb.rpc('admin_create_account', { p_email: email, p_phone: phone, p_admin: admin }));
      await redraw(`Account added. They log in with ${email.toLowerCase()} and that phone number.`);
    } catch (e) { btn.disabled = false; toast(errMsg(e), 'bad'); }
  });
}

async function adminAdmins(season, head) {
  const admins = await q(sb.rpc('list_admins'));
  view(`${head}
    <div class="card">
      <h3>Current admins <span class="badge">${admins.length}</span></h3>
      <ul class="eventlist adminlist">${admins.map((a) => `
        <li><div class="meta"><strong>${esc(a.name || a.email || 'Unknown account')}${a.is_me ? ' <span class="badge">You</span>' : ''}</strong>
          <span class="small muted">${a.name && a.email ? esc(a.email) + ' · ' : ''}Admin since ${esc(fmtDate(String(a.created_at).slice(0, 10), { month: 'short', day: 'numeric', year: 'numeric' }))}</span></div>
          ${a.is_me ? '' : `<button class="btn sm danger" data-rm="${a.user_id}" data-label="${esc(a.name || a.email || 'this admin')}">Remove</button>`}</li>`).join('')}
      </ul>
      <p class="small muted" style="margin:8px 0 0">Removing admin access doesn't delete their account or climbers. You can't remove yourself; ask another admin.</p>
    </div>
    <form id="f" class="card stack">
      <h3>Add an admin</h3>
      <p class="small muted">They need an account first (made by you in Supabase, or one they created). Admins can manage every season.</p>
      <label class="field"><span>Their login email</span><input name="contact" type="text" autocapitalize="off" spellcheck="false" placeholder="coach@ubergrippen.com"></label>
      <button class="btn accent">Grant admin access</button>
    </form>`);
  qs('#f').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try { await q(sb.rpc('grant_admin', { p_contact: ev.target.contact.value.trim() })); flash('Admin access granted.'); render(); }
    catch (e) { toast(errMsg(e), 'bad'); }
  });
  qsa('[data-rm]').forEach((b) => b.addEventListener('click', async () => {
    if (!(await askConfirm(`Remove admin access for ${b.dataset.label}? They can still log in as a regular user.`, { ok: 'Remove admin', danger: true }))) return;
    try { await q(sb.rpc('revoke_admin', { p_user: b.dataset.rm })); flash('Admin access removed.'); render(); }
    catch (e) { toast(errMsg(e), 'bad'); }
  }));
}

// ---------------------------------------------------------------------------
// Admin: event results, corrections, export, print
// ---------------------------------------------------------------------------
async function pageAdminEvent(eventId) {
  if (!requireAdmin()) return;
  const e = await q(sb.from('events').select(`${EVENT_COLS}, season:seasons(*)`).eq('id', eventId).single());
  const climbs = await loadClimbs(e.season_id);
  let rows = await q(sb.rpc('admin_event_results', { p_event: eventId }));
  const champ = e.kind === 'championship';
  const ui = { cat: sessionStorage.getItem('jk_acat') || 'elementary', gen: sessionStorage.getItem('jk_agen') || 'all', q: '', school: '', showMissing: false, sort: 'place', asc: true };

  const colsFor = (cat) => fieldsFor(cat);
  const sorted = (list) => {
    const k = ui.sort, dir = ui.asc ? 1 : -1;
    return [...list].sort((a, b) => {
      let va = a[k], vb = b[k];
      if (k === 'name') { va = `${a.last_name} ${a.first_name}`.toLowerCase(); vb = `${b.last_name} ${b.first_name}`.toLowerCase(); }
      if (k === 'grade') { va = a.grade_order; vb = b.grade_order; }
      if (va == null && vb == null) return 0;
      if (va == null) return 1; if (vb == null) return -1;
      return (va > vb ? 1 : va < vb ? -1 : 0) * dir;
    });
  };

  const draw = () => {
    const inCatAll = rows.filter((r) => r.category === ui.cat);
    const inCat = placeView(inCatAll.filter((r) => ui.gen === 'all' || r.gender_group === ui.gen), ui.gen);
    const schools = [...new Set(inCat.map((r) => r.school).filter(Boolean))].sort();
    const list = sorted(inCat.filter((r) => (ui.showMissing || r.score_id)
      && (!ui.school || r.school === ui.school)
      && (!ui.q || `${r.first_name} ${r.last_name} ${r.school}`.toLowerCase().includes(ui.q.toLowerCase()))));
    const cols = colsFor(ui.cat);
    const th = (k, label, cls = '') => `<th class="sortable ${cls} ${ui.sort === k ? 'sorted' + (ui.asc ? ' asc' : '') : ''}" data-sort="${k}">${label}</th>`;
    const submitted = (k) => rows.filter((r) => r.category === k && r.score_id).length;

    view(`
      <a href="#/admin/season/${e.season_id}/events" class="small">← ${esc(e.season.name)}</a>
      <div class="eventhead" style="margin-top:8px">
        <div class="season">${esc(e.season.name)} season</div>
        <h1>${esc(e.name)}</h1>
        <div class="date">${esc(fmtDate(e.event_date))}</div>
        <div class="who">${esc(entryLine(e))}</div>
      </div>
      <div class="card">
        ${e.event_date ? `<div class="entrywin" style="margin-top:0">Auto: opens ${esc(fmtWhen(e.entry_opens_at))} · closes ${esc(fmtWhen(e.entry_closes_at))}</div>` : ''}
        <div class="toggles" style="margin:0">
          <label class="check"><input type="checkbox" data-ev="entry_open" ${e.entry_open ? 'checked' : ''}> Open score entry now (override)</label>
          <label class="check"><input type="checkbox" data-ev="locked" ${e.locked ? 'checked' : ''}> Comp locked</label>
          <label class="check"><input type="checkbox" data-ev="published" ${e.published ? 'checked' : ''}> Show results now (override)</label>
          <label class="check"><input type="checkbox" data-ev="results_hidden" ${e.results_hidden ? 'checked' : ''}> Hide results</label>
        </div>
        <div class="row" style="margin-top:12px">
          <button class="btn sm ghost" id="lockall">Lock all entries</button>
          <button class="btn sm ghost" id="unlockall">Unlock all entries</button>
          <span class="spacer"></span>
          <button class="btn sm" id="csv">Export CSV</button>
          <button class="btn sm" id="print">${ui.gen === 'all' ? 'Print report' : 'Print by gender'}</button>
          <a class="btn sm ghost" href="#/leaderboard/${e.id}">Public view</a>
        </div>
      </div>
      <div class="tabs">${CAT_ORDER.map((k) => `<button data-cat="${k}" class="${k === ui.cat ? 'on' : ''}">${CATS[k].label}<span class="count">${submitted(k)}</span></button>`).join('')}</div>
      ${genderTabs(ui.gen, (g) => inCatAll.filter((r) => r.score_id && (g === 'all' || r.gender_group === g)).length)}
      <div class="toolbar">
        <input type="search" id="q" placeholder="Search climber or school" value="${esc(ui.q)}">
        <select id="school"><option value="">All schools</option>${schools.map((s) => `<option ${s === ui.school ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select>
        <label class="check small"><input type="checkbox" id="missing" ${ui.showMissing ? 'checked' : ''}> Show climbers with no scores</label>
      </div>
      <div class="tablewrap"><table class="data"><thead><tr>
        ${th('place', 'Place')}${th('name', 'Climber')}${th('grade', 'Grade')}${th('school', 'School')}
        ${cols.map((c) => th(c.key, c.short, 'num')).join('')}${ui.cat !== 'elementary' ? '<th>5th from</th>' : ''}
        ${th('flash_points', 'Flash', 'num')}${champ ? th('avg_monthly_place', 'Avg mo. place', 'num') : ''}${th('total', 'Total', 'num')}<th>Status</th><th></th></tr></thead><tbody>
        ${list.length ? list.map((r) => `
          <tr class="${!r.score_id ? 'missing' : r.place <= 3 ? 'top' + r.place : ''}">
            <td>${r.place ? `<span class="medal">${r.place}</span>` : '—'}</td>
            <td>${r.score_id ? `<button class="linkbtn namebtn" data-detail="${r.climber_id}">${esc(r.last_name)}, ${esc(r.first_name)}</button>` : `<strong>${esc(r.last_name)}, ${esc(r.first_name)}</strong>`}${ui.gen === 'all' ? (r.gender_group === 'open' ? '' : ` <span class="badge g-${r.gender_group}">${GENDERS[r.gender_group]}</span>`) : ` <span class="small muted">(${r.overall_place ?? '—'} overall)</span>`}</td>
            <td>${esc(r.grade)}</td><td>${esc(r.school || '—')}</td>
            ${cols.map((c) => r[c.key + '_route'] === 0 ? '<td class="num"><span class="rt">N/A</span></td>' : `<td class="num">${r[c.key + '_route'] != null ? `<span class="rt">${routeTag(slotDisc(c.key, r.fifth_source), r[c.key + '_route'])}${zoneSuffix(r, slotDisc(c.key, r.fifth_source), r[c.key + '_route'])}</span> ` : ''}${r[c.key] ?? ''}${r[c.key + '_flash'] ? '<b class="fl">F</b>' : ''}</td>`).join('')}
            ${ui.cat !== 'elementary' ? `<td>${r.fifth_source ? (r.fifth_source === 'rope' ? 'Rope' : 'Boulder') : ''}</td>` : ''}
            <td class="num">${r.flash_points ? '+' + r.flash_points : ''}</td>
            ${champ ? `<td class="num">${r.avg_monthly_place != null ? Number(r.avg_monthly_place).toFixed(2) : (r.score_id ? '—' : '')}</td>` : ''}
            <td class="num total">${r.total ?? ''}</td>
            <td>${r.score_id ? `${r.locked ? '<span class="badge lock">Locked</span> ' : ''}${r.admin_edited ? '<span class="badge warn">Corrected</span>' : ''}` : '<span class="badge">No entry</span>'}</td>
            <td><button class="btn sm ghost" data-edit="${r.climber_id}">${r.score_id ? 'Edit' : 'Add'}</button></td>
          </tr>`).join('') : `<tr><td colspan="15" class="muted">No entries${ui.q || ui.school ? ' match these filters' : ' yet'}.</td></tr>`}
      </tbody></table></div>
      <p class="small muted">The app picks each climber's scoring climbs from their scorecard (${ui.cat === 'elementary' ? 'best 3 routes' : 'best 2 routes + 2 boulders + next best'}, at least 1 Mod RP, +${e.season.flash_bonus} per flash <b class="fl">F</b>). R/B = route/boulder number, z = highest zone. Tap a name for the whole card; Edit to correct it. Higher total ranks first; same total → ${champ ? 'better average monthly place → ' : ''}shared place. Top three highlighted.${ui.gen === 'all' ? '' : ` Places shown are within ${GENDER_LONG[ui.gen]}.`}</p>`);

    qsa('[data-cat]').forEach((b) => b.addEventListener('click', () => { ui.cat = b.dataset.cat; ui.school = ''; sessionStorage.setItem('jk_acat', ui.cat); draw(); }));
    qsa('[data-gen]').forEach((b) => b.addEventListener('click', () => { ui.gen = b.dataset.gen; sessionStorage.setItem('jk_agen', ui.gen); draw(); }));
    qs('#q').addEventListener('input', (ev) => { ui.q = ev.target.value; const pos = ev.target.selectionStart; draw(); const el = qs('#q'); el.focus(); el.setSelectionRange(pos, pos); });
    qs('#school').addEventListener('change', (ev) => { ui.school = ev.target.value; draw(); });
    qs('#missing').addEventListener('change', (ev) => { ui.showMissing = ev.target.checked; draw(); });
    qsa('th[data-sort]').forEach((t) => t.addEventListener('click', () => {
      const k = t.dataset.sort;
      if (ui.sort === k) ui.asc = !ui.asc; else { ui.sort = k; ui.asc = !(k === 'total' || k === 'flash_points' || ALL_SCORE_KEYS.includes(k)); }
      draw();
    }));
    qsa('[data-ev]').forEach((el) => el.addEventListener('change', async () => {
      try { await q(sb.from('events').update({ [el.dataset.ev]: el.checked }).eq('id', e.id)); e[el.dataset.ev] = el.checked; toast('Saved.'); draw(); }
      catch (err) { toast(errMsg(err), 'bad'); el.checked = !el.checked; }
    }));
    const lockAll = async (v) => {
      try { const n = await q(sb.rpc('set_event_entries_locked', { p_event: e.id, p_locked: v })); await reload(); toast(`${n} entries ${v ? 'locked' : 'unlocked'}.`); }
      catch (err) { toast(errMsg(err), 'bad'); }
    };
    qs('#lockall').addEventListener('click', () => lockAll(true));
    qs('#unlockall').addEventListener('click', () => lockAll(false));
    qs('#csv').addEventListener('click', exportCSV);
    qs('#print').addEventListener('click', printReport);
    qsa('[data-edit]').forEach((b) => b.addEventListener('click', () => editModal(rows.find((r) => r.climber_id === b.dataset.edit))));
    qsa('[data-detail]').forEach((b) => b.addEventListener('click', () => {
      const r = list.find((x) => x.climber_id === b.dataset.detail);
      showClimberDetail(r, ui.cat, { champ, gen: ui.gen, eventName: e.name, bonus: e.season.flash_bonus });
    }));
  };

  async function reload() { rows = await q(sb.rpc('admin_event_results', { p_event: eventId })); draw(); }

  function editModal(r) {
    $modal.innerHTML = `
      <form id="mf" novalidate>
        <div class="mbody">
          <h2 style="margin-bottom:2px">${esc(r.first_name)} ${esc(r.last_name)}</h2>
          <p class="muted small">${esc(e.name)} · ${esc(CATS[r.category].label)} · ${esc(r.grade)} · ${esc(r.school || '')}</p>
          ${scoreFieldsHTML(r.category, r, false, e.season.flash_bonus, e.kind === 'championship', climbs)}
          <label class="check" style="margin-top:14px"><input type="checkbox" name="locked" ${r.locked ? 'checked' : ''}> Lock this entry (climber can't edit)</label>
          <div class="row" style="margin-top:12px"><strong>Total: <span id="mtot">0</span></strong> <span class="small muted" id="mflash"></span></div>
          <div id="merr" class="errbox" style="margin-top:10px" hidden></div>
        </div>
        <div class="mfoot">
          <button class="btn accent" type="submit">Save correction</button>
          <button class="btn ghost" type="button" id="mcancel">Cancel</button>
          <span class="spacer"></span>
          ${r.score_id ? '<button class="btn danger sm" type="button" id="mdel">Delete entry</button>' : ''}
        </div>
      </form>`;
    $modal.showModal();
    const mf = qs('#mf', $modal);
    liveTotal(mf, r.category, (t, fp) => { qs('#mtot', $modal).textContent = t; qs('#mflash', $modal).textContent = fp ? `incl. +${fp} flash` : ''; }, e.season.flash_bonus, climbs);
    qs('#mcancel', $modal).onclick = () => $modal.close();
    qs('#mdel', $modal)?.addEventListener('click', async () => {
      if (!(await askConfirm('Delete this score entry?', { ok: 'Delete', danger: true }))) return;
      try { await q(sb.from('scores').delete().eq('id', r.score_id)); $modal.close(); await reload(); toast('Entry deleted.'); }
      catch (err) { toast(errMsg(err), 'bad'); }
    });
    mf.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const { payload, errors } = readScores(mf, r.category);
      const errBox = qs('#merr', $modal);
      if (errors.length) { errBox.hidden = false; errBox.innerHTML = errors.map(esc).join('<br>'); return; }
      try {
        await q(sb.from('scores').upsert({ climber_id: r.climber_id, event_id: e.id, category: r.category, ...payload, locked: mf.locked.checked }, { onConflict: 'climber_id,event_id' }));
        $modal.close(); await reload(); toast(`Saved ${r.first_name} ${r.last_name}.`);
      } catch (err) { errBox.hidden = false; errBox.textContent = errMsg(err); }
    });
  }

  function exportCSV() {
    const header = ['Season', 'Comp', 'Comp date', 'Category', 'Place', 'Gender group', 'Place in gender group', 'First name', 'Last name', 'Grade', 'School',
      'Route 1 pts', 'Route 2 pts', 'Route 3 pts', 'Boulder 1 pts', 'Boulder 2 pts', '5th climb pts', '5th from', 'Route 1 #', 'Route 2 #', 'Route 3 #', 'Boulder 1 #', 'Boulder 2 #', '5th climb #', 'Flashed climbs', 'Flash bonus', 'Avg monthly place (championship tiebreak)', 'Total', 'Whole scorecard', 'Locked', 'Corrected by staff', 'Gender'];
    const cardText = (r) => ['rope', 'boulder'].flatMap((d) => Object.entries(r.card?.[d] || {}).sort((a, b) => a[0] - b[0])
      .map(([n, v]) => `${d === 'rope' ? 'R' : 'B'}${n}${v === 'flash' ? ' flash' : v === 'top' ? '' : typeof v === 'number' ? (v < 5 ? ` z${v}` : '') : ' ' + v}`)).join('; ');
    const list = CAT_ORDER.flatMap((k) => rows.filter((r) => r.category === k && r.score_id).sort((a, b) => a.place - b.place || a.last_name.localeCompare(b.last_name)));
    const lines = [header, ...list.map((r) => [e.season.name, e.name, e.event_date || '', CATS[r.category].label, r.place, GENDER_LONG[r.gender_group], r.gender_place, r.first_name, r.last_name, r.grade, r.school || '',
      r.tr1, r.tr2, r.tr3, r.bo1, r.bo2, r.fifth, r.fifth_source || '', ...['tr1', 'tr2', 'tr3', 'bo1', 'bo2', 'fifth'].map((k) => (r[k + '_route'] === 0 ? 'N/A' : r[k + '_route'] ?? '')), flashedList(r, r.category), r.flash_points || 0, champ && r.avg_monthly_place != null ? r.avg_monthly_place : '', r.total, cardText(r), r.locked ? 'Yes' : 'No', r.admin_edited ? 'Yes' : 'No', r.gender || ''])];
    download(`juggerknot-${slug(e.season.name)}-${slug(e.name)}.csv`, lines.map((l) => l.map(csvCell).join(',')).join('\r\n'));
  }

  function printReport() {
    const groups = ui.gen === 'all' ? [['all', '']] : GENDER_ORDER.map((g) => [g, GENDER_LONG[g]]);
    const sections = CAT_ORDER.flatMap((k) => groups.map(([g, gLabel]) => {
      const list = placeView(rows.filter((r) => r.category === k && r.score_id && (g === 'all' || r.gender_group === g)), g)
        .sort((a, b) => a.place - b.place || a.last_name.localeCompare(b.last_name));
      const cols = colsFor(k);
      return `<section><h2>${CATS[k].label}${gLabel ? ' · ' + gLabel : ''} <small>(${list.length})</small></h2>
        ${list.length ? `<table><thead><tr><th>Place</th><th>Climber</th><th>Grade</th><th>School</th>${cols.map((c) => `<th class="num">${c.short}</th>`).join('')}${k !== 'elementary' ? '<th>5th from</th>' : ''}<th class="num">Flash</th>${champ ? '<th class="num">Avg mo. place</th>' : ''}<th class="num">Total</th></tr></thead><tbody>
        ${list.map((r) => `<tr class="${r.place <= 3 ? 'top' : ''}"><td>${r.place}</td><td>${esc(r.first_name)} ${esc(r.last_name)}</td><td>${esc(r.grade)}</td><td>${esc(r.school || '')}</td>
          ${cols.map((c) => r[c.key + '_route'] === 0 ? '<td class="num">N/A</td>' : `<td class="num">${r[c.key + '_route'] != null ? routeTag(slotDisc(c.key, r.fifth_source), r[c.key + '_route']) + zoneSuffix(r, slotDisc(c.key, r.fifth_source), r[c.key + '_route']) + ' · ' : ''}${r[c.key] ?? ''}${r[c.key + '_flash'] ? ' F' : ''}</td>`).join('')}${k !== 'elementary' ? `<td>${r.fifth_source === 'rope' ? 'Rope' : r.fifth_source === 'boulder' ? 'Boulder' : ''}</td>` : ''}<td class="num">${r.flash_points ? '+' + r.flash_points : ''}</td>${champ ? `<td class="num">${r.avg_monthly_place != null ? Number(r.avg_monthly_place).toFixed(2) : '—'}</td>` : ''}<td class="num"><strong>${r.total}</strong></td></tr>`).join('')}
        </tbody></table>` : '<p>No entries.</p>'}</section>`;
    })).join('');
    document.getElementById('print').innerHTML = `
      <h1>Jüggerknots · ${esc(e.season.name)} · ${esc(e.name)}</h1>
      <p>${esc(fmtDate(e.event_date))} · Übergrippen Youth Climbing · Printed ${esc(new Date().toLocaleString())}</p>
      <p><em>Elementary = best 3 routes; Middle/High = best 2 routes + 2 boulders + next best climb; at least 1 Mod RP. F = flash (+${e.season.flash_bonus}); R/B = route/boulder number; z = highest zone. Higher total ranks first; same total → ${champ ? 'better average monthly place → ' : ''}shared place. Top three in bold.</em></p>${sections}`;
    if (window.__JK_DEMO) {
      $modal.innerHTML = `<div class="mbody"><h2>Print preview</h2><p class="small muted">Demo: printing is turned off here. In the live app this opens the print dialog (or Save as PDF).</p>
        <div class="printpreview">${document.getElementById('print').innerHTML}</div></div>
        <div class="mfoot"><button class="btn ghost" id="closepv">Close</button></div>`;
      $modal.showModal(); qs('#closepv', $modal).onclick = () => $modal.close();
      return;
    }
    window.print();
  }

  draw();
}

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------
window.addEventListener('hashchange', render);
sb.auth.onAuthStateChange((event, session) => {
  if (event === 'SIGNED_OUT' || (event === 'SIGNED_IN' && session?.user?.id !== state.session?.user?.id)) {
    // Defer: Supabase recommends not awaiting other calls inside this callback.
    setTimeout(() => refreshAuth(session).then(render), 0);
  } else if (event === 'TOKEN_REFRESHED') {
    state.session = session;
  }
});
(async () => {
  if (SUPABASE_URL.includes('YOUR-PROJECT')) {
    view(`<div class="card"><h2>Setup needed</h2><p>Add your Supabase URL and anon key to <code>config.js</code>. See README.md.</p></div>`);
    return;
  }
  const params = new URLSearchParams(location.search);
  // Email login link: ?token_hash=…&type=email (works on any device or browser)
  if (params.get('token_hash')) {
    const { error } = await sb.auth.verifyOtp({ token_hash: params.get('token_hash'), type: params.get('type') || 'email' });
    history.replaceState(null, '', location.pathname + (location.hash || '#/'));
    if (error) {
      setTimeout(() => toast('That login link has expired or was already used. Please request a new one.', 'bad'), 300);
      if (!location.hash || location.hash === '#/') location.hash = '#/login';
    } else {
      sessionStorage.removeItem('jk_pending_email');
      const next = sessionStorage.getItem('jk_next'); sessionStorage.removeItem('jk_next');
      flash('Email confirmed. You\'re logged in.');
      if (next && next !== '#/login') location.hash = next;
      else if (location.hash === '#/login') location.hash = '#/';
    }
  }
  const { data } = await sb.auth.getSession();   // also finishes a Google sign-in return (?code=…)
  await refreshAuth(data.session);
  if (params.get('error_description')) {
    history.replaceState(null, '', location.pathname + location.hash);
    setTimeout(() => toast(`Google sign-in didn't work: ${params.get('error_description')}`, 'bad'), 300);
  }
  if (sessionStorage.getItem('jk_oauth')) {
    sessionStorage.removeItem('jk_oauth');
    if (data.session) {
      const next = sessionStorage.getItem('jk_next'); sessionStorage.removeItem('jk_next');
      flash('You\'re logged in.');
      if (next && next !== '#/login') { location.hash = next; return; }
      if (!location.hash || location.hash === '#/login') { location.hash = '#/'; return; }
    }
  }
  render();
})();
