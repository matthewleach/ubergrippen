/* My Climbing Journey: climber app (v2: four-question onboarding, progressive personalization). */
(function (root) {
  'use strict';
  const { Engine: E, Store: S, UI, MD } = root.CJ;
  const { esc, icon, sheet, setSheet, closeSheet, toast, fmtDate, weekday, plural, bar, pressed, handlers: H } = UI;
  let C = null; let route = 'home'; let draft = {};
  const $ = (s) => document.querySelector(s);
  const app = () => document.getElementById('app');
  const today = () => S.today();
  const uid = () => Math.random().toString(36).slice(2, 10);

  const TYPES = [['home10', 'Quick 10 at home'], ['climb', 'Climbing'], ['rope', 'Rope climbing'], ['boulder', 'Bouldering'], ['yoga', 'Yoga'], ['strength', 'Strength'], ['cardio', 'Cardio'], ['mobility', 'Stretching & mobility'], ['instruction', 'Climbing class'], ['other', 'Other']];
  const typeLabel = (t) => (TYPES.find(x => x[0] === t) || [, t])[1];
  // The four self-rated measures. Consistency is measured from the days a climber shows up. Grades are not tracked.
  const MEASURES = [['technique', 'Technique', ['Just learning the basics', 'Starting to use my feet and body', 'Moving with some control', 'Moving smoothly on most climbs', 'Efficient and precise']],
    ['confidence', 'Confidence', ['Very nervous', 'A little uncomfortable', 'Comfortable on easier climbs', 'Confident on challenging climbs', 'Very confident']],
    ['fitness', 'Fitness', ['Tire quickly', 'Getting through a short session', 'Comfortable for a full session', 'Plenty of energy most visits', 'Strong and energetic']],
    ['knowledge', 'Knowledge', ['Just starting out', 'Know a few basics', 'Know the main techniques', 'Understand when to use them', 'Could explain them to a friend']]];
  const LEVELS = [['getting-started', 'Getting Started'], ['developing', 'Developing'], ['experienced', 'Experienced']];

  /* ---------- context ---------- */
  // Classes at the crag picked on My Apps come first, then all-crag ones, then the other crag's (assets/ug-crag.js)
  const cragRank = (k) => { const now = root.UG_CRAG ? root.UG_CRAG() : ''; return !now || k.location === now ? 0 : ['Castle Rock', 'Denver'].includes(k.location) ? 2 : 1; };
  function gym(id) {
    const g = C.gyms.gyms.find(x => x.id === id) || C.gyms.gyms[0]; const o = S.admin.gymOverrides(g.id);
    return { ...g, branding: { ...g.branding, ...(o.branding || {}) }, classes: g.classes.map(c => ({ ...c, status: (o.classStatus || {})[c.id] || c.status })).sort((a, b) => cragRank(a) - cragRank(b)) };
  }
  function brand(g) { UI.setPlace(g.placeTerm || 'gym'); const r = document.documentElement.style; r.setProperty('--brand', g.branding.primary); r.setProperty('--accent', g.branding.accent); if (g.branding.highlight) r.setProperty('--highlight', g.branding.highlight); if (g.branding.neutral) r.setProperty('--neutral', g.branding.neutral); document.querySelector('meta[name=theme-color]').content = g.branding.primary; }
  function norm(d) { d.prefs = d.prefs || { answers: {}, skipped: [], askedOn: {}, level: null }; d.prefs.answers = d.prefs.answers || {}; d.prefs.skipped = d.prefs.skipped || []; d.prefs.askedOn = d.prefs.askedOn || {}; d.prefs.answeredOn = d.prefs.answeredOn || {}; d.prefs.answerLog = d.prefs.answerLog || []; if (d.enrollment) d.enrollment.restWeeks = d.enrollment.restWeeks || []; return d; }
  function ctx() {
    const profile = S.me.profile(); const data = norm(S.me.data()); const enr = data.enrollment; const t = today();
    const day = enr ? E.programDayAt(enr, t) : 0;
    const week = enr ? Math.max(1, Math.ceil(day / 7)) : 1;
    const lessonWeek = Math.min(C.program.weeks.length, week); const lesson = E.weekLessons(C, lessonWeek)[0] || E.lessonList(C)[0];
    const paused = enr && enr.pauses.some(p => p.to == null);
    const weeks = enr ? E.weeksSummary(C, data, t) : [];
    return { profile, data, enr, day, week, lessonWeek, lesson, phase: E.phaseFor(C.program, day || 1), paused, weeks, g: gym(profile.gymId), t, done: day >= C.program.lengthDays, fx: E.effects(C, data) };
  }
  const lessonDone = (d, l) => !!(l && (d.lessonProgress[l.id] || {}).completedAt);
  const climbKinds = (d) => { const a = (d.answers || {}).activities || []; const k = ['rope', 'boulder'].filter(x => a.includes(x) || d.logs.some(l => l.type === x)); return k.length ? k : ['rope', 'boulder']; };
  const techLabel = (id) => (E.allTechniques(C).find(x => x.id === id) || {}).label || id;

  function sync(silent) {
    const d = norm(S.me.data()); if (!d.enrollment && !d.logs.length) return [];
    const r = E.reconcileEarned(d.earned, E.evaluateAchievements(C, d, today()), today());
    S.me.update(x => { x.earned = r.earned; });
    if (!silent && r.fresh.length) setTimeout(() => celebrate(r.fresh.map(id => C.achievements.achievements.find(a => a.id === id))), 250);
    return r.fresh;
  }
  function celebrate(defs) {
    sheet(defs.length > 1 ? 'New achievements!' : 'New achievement!', `<div style="display:grid;gap:14px;justify-items:center;text-align:center;padding:10px 0 4px">${defs.map(a => `${badgeArt(a, 104, false, 'pop')}<div><h2 style="margin:0">${esc(a.title)}</h2><p class="muted">${esc(a.description)}</p></div>`).join('')}<button class="btn block" data-act="close-sheet">Keep climbing</button></div>`);
  }

  /* ---------- shell ---------- */
  // Accounts live in My Apps. An admin trying a demo account here keeps it (for this tab) until they sign out.
  const hubMe = () => (root.UG_ACCOUNT ? root.UG_ACCOUNT() : null);
  const demoTab = (v) => { try { if (v === undefined) return sessionStorage.getItem('cj-demo'); v ? sessionStorage.setItem('cj-demo', v) : sessionStorage.removeItem('cj-demo'); } catch (e) { /* ignore */ } return null; };
  function hubSignIn() { if (!root.UG_ACCOUNT) return; const a = hubMe(); if (!a) { S.auth.signOut(); return; } if (demoTab() !== a.id) { demoTab(null); S.auth.hub(a); } }
  function start() {
    root.CJ.Content.load().then(c => { C = c; editsBar(); window.addEventListener('hashchange', onHashChange); navStack.push(location.hash.slice(1) || 'home'); route = location.hash.slice(1) || 'home'; hubSignIn(); if (S.auth.session() && !S.me.staffRoles().length) sync(true); render(); })
      .catch(e => { app().innerHTML = `<div class="shell"><div class="card" style="margin-top:40px"><h2>Couldn't load lesson content</h2><p class="muted">${esc(e.message)}</p><p class="small">The app reads its lessons and settings from the /content folder, so it needs to be served over http (for example on Netlify, or with <code>npx serve</code>), not opened as a file.</p></div></div>`; });
  }
  // Admin lesson manager edits that haven't been sent to GitHub yet are previewed in this browser only. Say so.
  function editsBar() {
    let el = document.getElementById('edits-bar'); const n = Object.keys((C.edits || {}).files || {}).length;
    if (!n) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = 'edits-bar'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
    el.innerHTML = `Previewing ${n} unpublished content ${n === 1 ? 'change' : 'changes'} in this browser`;
  }
  function staffView() { try { return sessionStorage.getItem('cj-staff-view') || 'console'; } catch (e) { return 'console'; } }
  function setStaffView(v) { try { if (v === 'app') sessionStorage.setItem('cj-staff-view', 'app'); else sessionStorage.removeItem('cj-staff-view'); } catch (e) { /* ignore */ } }
  function staffBar(on) {
    let el = document.getElementById('staffbar');
    if (!on) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = 'staffbar'; const a = app(); a.parentNode.insertBefore(el, a); }
    el.innerHTML = `<span>${icon('user')} Viewing the climber app</span><button class="btn sm" data-act="staff-console">${icon('back')} Staff console</button>`;
  }
  H['staff-app'] = () => { setStaffView('app'); location.hash = '#home'; window.scrollTo(0, 0); render(); };
  H['staff-console'] = () => { setStaffView('console'); location.hash = ''; window.scrollTo(0, 0); render(); };
  function reloadContent() { return root.CJ.Content.load().then(c => { C = c; editsBar(); render(); return c; }); }
  /* Back navigation returns you to where you were: the same scroll position, and the item you tapped in view. */
  const navStack = []; const scrollMem = {}; const tapMem = {};
  function onHashChange() {
    const prev = route; scrollMem[prev] = window.scrollY;
    route = location.hash.slice(1) || 'home';
    const isBack = navStack.length >= 2 && navStack[navStack.length - 2] === route;
    if (isBack) navStack.pop(); else navStack.push(route);
    if (navStack.length > 60) navStack.splice(0, navStack.length - 60);
    render();
    if (isBack && scrollMem[route] != null) restoreScroll(route); else window.scrollTo(0, 0);
  }
  function restoreScroll(r) {
    const y = scrollMem[r]; const sel = tapMem[r];
    const go2 = () => { window.scrollTo(0, y); const el = sel && document.querySelector(sel); if (el) { const b = el.getBoundingClientRect(); if (b.top < 60 || b.bottom > window.innerHeight - 70) el.scrollIntoView({ block: 'center' }); } };
    go2(); requestAnimationFrame(go2);
  }
  // Remember what was tapped on each screen so Back can bring it into view even if the page shifted.
  document.addEventListener('click', (e) => {
    const el = e.target.closest('a[href^="#"], [data-act]'); if (!el || el.closest('#layer') || el.closest('nav.tabs')) return;
    const href = el.getAttribute('href'); const a = el.dataset.act;
    const sel = href && href.length > 1 ? `a[href="${href}"]` : a ? `[data-act="${a}"]${el.dataset.id ? `[data-id="${el.dataset.id}"]` : ''}${el.dataset.w ? `[data-w="${el.dataset.w}"]` : ''}` : null;
    if (sel && !/nav-back/.test(sel)) tapMem[route] = sel;
  }, true);
  H['nav-back'] = (el) => { if (navStack.length >= 2) history.back(); else go(el.dataset.href || 'home'); };
  const go = (r) => { if (location.hash.slice(1) === r) { route = r; render(); } else location.hash = r; };
  function render() {
    if (!C) return;
    document.body.classList.toggle('lg', S.settings.get().largeText === true);
    if (route === 'coach-inbox') { brand(gym('ubergrippen')); app().innerHTML = root.CJ.Admin.inboxPage({ C, gym, draw: render }); return; }
    const u = S.auth.session();
    if (!u) { brand(gym('ubergrippen')); return renderAuth(); }
    const roles = S.me.staffRoles();
    // Coaches and admins can switch between the staff console and the climber app (kept for this browser tab).
    const console_ = roles.length && staffView() !== 'app';
    document.body.classList.toggle('is-staff', !!console_);
    staffBar(roles.length && !console_);
    // Lessons and FOCUS are route-first. Bouldering tips appear only for climbers who turned on Boulders OK (the staff console sees everything).
    MD.setBoulders(console_ ? true : !!(S.me.data().prefs || {}).bouldersOk);
    if (console_) { brand(gym(roles[0].gymId)); return root.CJ.Admin.render({ C, roles, gym, go }); }
    const c = ctx(); brand(c.g);
    if (!c.data.answers || c.data.onboardingDraft) return renderOnboarding(c);
    if (!c.enr || route === 'plan') return renderPlan(c);
    const views = { 'learn-next': renderLearnNext, 'climb-plan': renderClimbPlan, quicklog: renderQuickLog, buddy: renderBuddy, home: renderHome, learn: renderLearn, 'learn-library': renderLearn, library: renderLearn, ask: renderAsk, log: renderShowUp, showup: renderShowUp, climb: renderClimb, focus: renderClimb, focuses: renderFocuses, drills: renderDrills, progress: renderProgress, awards: renderAwards, profile: renderProfile, prefs: renderPrefs, report: renderReport, activities: renderActivities };
    const m = /^lesson-([a-z0-9-]+)$/.exec(route); const sub = /^(drill|combo|article)-([a-z0-9-]+)$/.exec(route); const qa = /^ask-([a-z0-9]+)$/.exec(route);
    const body = m ? renderLesson(c, m[1]) : qa ? renderAskThread(c, qa[1]) : sub ? ({ drill: renderDrill, combo: renderCombo, article: renderArticle })[sub[1]](c, sub[2]) : (views[route] || renderHome)(c);
    const tab = qa || route === 'ask' ? 'ask' : m || sub || /^learn/.test(route) ? 'home' : route === 'report' || route === 'awards' ? 'progress' : route === 'log' || route === 'showup' || route === 'climb' || route === 'focus' || route === 'focuses' || route === 'drills' ? 'home' : route === 'activities' || route === 'prefs' ? 'profile' : route;
    const section = sectionOf(route, sub);
    app().innerHTML = `<div class="shell">${appHeader(tab, c)}${section ? sectionNav(section) : ''}${body}</div>`;
    if (/^learn-/.test(route)) { const el = document.getElementById(route); if (el) setTimeout(() => el.scrollIntoView({ block: 'start' }), 0); }
    coachPoll(c);
  }
  // SHOW UP · LEARN · FOCUS stay pinned at the top inside the three sections; orange marks where you are.
  function sectionOf(r, sub) {
    if (r === 'showup' || r === 'log') return 'showup';
    if (/^learn/.test(r) || /^lesson-[a-z0-9-]+$/.test(r)) return 'learn';
    if (['focus', 'climb', 'focuses', 'drills'].includes(r)) return 'focus';
    if (sub) { if (sub[1] === 'drill' || sub[1] === 'combo') return 'focus'; const a = C.library.find(z => z.id === sub[2]); return a && FOCUS_ARTICLE_CATS.includes(a.category) ? 'focus' : 'learn'; }
    return null;
  }
  function sectionNav(active) {
    const b = (key, href, ic, label, extra) => `<a href="#${href}" ${extra || ''} class="snb ${active === key ? 'on' : ''}" ${active === key ? 'aria-current="page"' : ''}>${icon(ic)}<span>${label}</span></a>`;
    return `<nav class="secnav" aria-label="Sections"><div class="secin">${b('showup', 'showup', 'calplus', 'SHOW UP')}${b('learn', 'learn-next', 'bookopen', 'LEARN')}${b('focus', 'focus', 'target', 'FOCUS', 'data-act="section-focus"')}</div></nav>`;
  }
  // Compact app header: ÜG logo → Home; Ask a Coach (?), Progress and Profile on the right. No bottom bar.
  // A gym can supply its own logo image (gyms.json → branding.logo); otherwise the logo text is drawn in the accent colour.
  // ClimbCoach logo: teal "Coach" on light backgrounds, white "Coach" in dark mode or on dark panels (see .cc-light/.cc-dark CSS).
  function ccLogo(cls, onDark) {
    return onDark ? `<img src="assets/climbcoach-logo-dark-bg.svg" alt="" class="${cls}">`
      : `<img src="assets/climbcoach-logo.svg" alt="" class="${cls} cc-light"><img src="assets/climbcoach-logo-dark-bg.svg" alt="" class="${cls} cc-dark">`;
  }
  function appHeader(active, c) {
    const unread = coachUnread();
    const hb = (r, l, ic, extra = '', full = l) => `<a href="#${r}" class="hbtn ${active === r ? 'on' : ''}" ${active === r ? 'aria-current="page"' : ''} aria-label="${esc(full)}${extra ? ', new reply' : ''}"><span class="hic">${icon(ic)}${extra}</span><span>${l}</span></a>`;
    return `<header class="apphead"><a href="#home" class="brandlink" aria-label="ClimbCoach at ${esc((c && c.g.name) || 'Übergrippen')}: Home">${ccLogo('cclogo')}</a><span class="grow"></span>${hb('ask', 'Coach', 'help', unread ? '<i class="udot" aria-hidden="true"></i>' : '', 'Ask a Coach')}${hb('progress', 'Progress', 'chart')}${hb('profile', 'Profile', 'user')}</header>`;
  }
  function nav(active) {
    const it = [['home', 'Home', 'home'], ['progress', 'Progress', 'chart'], ['profile', 'Profile', 'user']];
    return `<nav class="tabs" aria-label="Main"><div class="in">${it.map(([r, l, i]) => r === 'showup'
      ? `<a href="#showup" class="log" aria-label="Log an activity (Show Up)" ${active === r ? 'aria-current="page"' : ''}><span class="plus">${icon('plus')}</span>${l}</a>`
      : `<a href="#${r}" ${active === r ? 'aria-current="page"' : ''}>${icon(i)}${l}</a>`).join('')}</div></nav>`;
  }
  function header(c, title, sub) {
    const p = c.profile;
    return `<header class="top"><div class="grow"><div class="muted small">${esc(c.g.name)}</div><h1 style="margin:0">${title}</h1>${sub ? `<div class="muted">${sub}</div>` : ''}</div></header>`;
  }
  const back = (href, label) => `<a class="icon-btn" href="#${href}" data-act="nav-back" data-href="${esc(href)}" aria-label="${esc(label)}" style="color:inherit">${icon('back')}</a>`;

  /* ---------- auth ---------- */
  function wallArt() {
    const holds = [[40, 150, 14, '#DB6F1F'], [95, 118, 10, '#fff'], [60, 80, 12, '#ECAA20'], [130, 70, 9, '#fff'], [170, 120, 13, '#DB6F1F'], [210, 82, 10, '#fff'], [250, 44, 14, '#ECAA20'], [290, 100, 9, '#fff'], [320, 40, 11, '#DB6F1F'], [150, 28, 8, '#fff'], [26, 40, 9, '#fff'], [350, 150, 12, '#ECAA20']];
    return `<svg viewBox="0 0 380 190" class="route" aria-hidden="true"><defs><linearGradient id="wg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".12"/><stop offset="1" stop-color="#000" stop-opacity=".18"/></linearGradient></defs><rect width="380" height="190" fill="url(#wg)"/>${Array.from({ length: 10 }, (_, i) => `<line x1="${i * 42}" y1="0" x2="${i * 42 - 30}" y2="190" stroke="#fff" stroke-opacity=".07"/>`).join('')}<path d="M40 150 C70 130 90 120 95 118 S70 90 60 80 S120 72 130 70 S160 110 170 120 S200 90 210 82 S240 50 250 44 S300 60 320 40" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="2" stroke-dasharray="4 6"/>${holds.map(([x, y, r, f], i) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * .78}" transform="rotate(${i * 37} ${x} ${y})" fill="${f}" opacity="${f === '#fff' ? .85 : 1}"/><ellipse cx="${x - r * .25}" cy="${y - r * .25}" rx="${r * .35}" ry="${r * .22}" fill="#fff" opacity=".35"/>`).join('')}</svg>`;
  }
  // Demo accounts and demo tools are for admins only: a My Apps Admin, or a ClimbCoach crag admin.
  const demoOK = () => !!(root.UGDEMO_ADMIN && root.UGDEMO_ADMIN()) || S.me.staffRoles().some(r => r.role === 'admin');
  const DEMO_PEOPLE = [['new@demo.ugclimbing.com', 'New climber', 'Starts fresh every time: welcome questions, climbing plan and first SHOW UP', true], ['linda@demo.ugclimbing.com', 'Linda', 'Day 38, climbs 3 days a week'], ['ray@demo.ugclimbing.com', 'Ray', 'Finished Day 90 without ever entering a grade'], ['casey@demo.ugclimbing.com', 'Casey', 'Missed last week (shows the welcome-back week)'], ['jordan@demo.ugclimbing.com', 'Jordan', 'Übergrippen crag admin'], ['alex@demo.granitepeak.example', 'Alex', 'Admin at a second, fictional gym']];
  function renderAuth() {
    if (root.UG_ACCOUNT) {
      const a = hubMe();
      app().innerHTML = `<div class="shell" style="padding-top:20px"><div class="hero-wall card brand welcome" style="padding:0"><img class="wallimg" src="assets/welcome-wall.webp" alt="" width="1100" height="431"><div style="padding:16px 20px 22px">${ccLogo('authlogo', true)}<div class="muted small" style="color:rgb(255 255 255/.8)">Übergrippen Indoor Climbing Crag</div><h1 style="color:#fff">Better With Every Climb</h1><p style="margin:0;font-size:18px">Climb smarter. Move better. Build confidence. Enjoy the journey.</p></div></div>
        <div class="card"><h2 style="margin-top:0">${a ? `Continue as ${esc(a.name)}` : 'Sign in'}</h2><p>ClimbCoach is free for members and uses your Übergrippen account.</p>${a ? '<button class="btn block" data-act="hub-in">Continue</button>' : `<a class="btn block" href="${esc(root.UG_SIGNIN_URL())}">Sign in or create an account</a>`}</div>
        ${demoOK() ? `<div class="card flat"><h3>Try a demo account</h3>${DEMO_PEOPLE.map(([e, n, d, fresh]) => `<button class="opt" data-act="demo-login" data-e="${esc(e)}"${fresh ? ' data-fresh="1"' : ''}><span class="pill">${esc(n)}</span><span class="small">${esc(d)}</span></button>`).join('')}</div>` : ''}<p class="tiny muted" style="text-align:center">Powered by CraftClimbing</p></div>`;
      return;
    }
    const mode = draft.authMode || 'signin';
    const demo = DEMO_PEOPLE;
    app().innerHTML = `<div class="shell" style="padding-top:20px">
      <div class="hero-wall card brand welcome" style="padding:0"><img class="wallimg" src="assets/welcome-wall.webp" alt="" width="1100" height="431"><div style="padding:16px 20px 22px">${ccLogo('authlogo', true)}<div class="muted small" style="color:rgb(255 255 255/.8)">Übergrippen Indoor Climbing Crag</div><h1 style="color:#fff">Better With Every Climb</h1><p style="margin:0;font-size:18px">Climb smarter. Move better. Build confidence. Enjoy the journey.</p></div></div>
      <div class="card">
        <div class="row" role="tablist" style="margin-bottom:6px"><button class="chip" role="tab" ${pressed(mode === 'signin')} data-act="auth-mode" data-m="signin">Sign in</button><button class="chip" role="tab" ${pressed(mode === 'signup')} data-act="auth-mode" data-m="signup">Create account</button></div>
        <form id="auth-form" novalidate>
          ${mode === 'signup' ? `<div class="grid2"><div><label class="f" for="fn">First name</label><input class="t" id="fn" autocomplete="given-name" required></div><div><label class="f" for="ln">Last name</label><input class="t" id="ln" autocomplete="family-name"></div></div>
          <label class="f" for="gymsel">Your climbing {{place}}</label><select class="t" id="gymsel">${C.gyms.gyms.map(g => `<option value="${esc(g.id)}">${esc(g.fullName)}</option>`).join('')}</select>` : ''}
          <label class="f" for="em">Email</label><input class="t" id="em" type="email" autocomplete="email" required>
          <label class="f" for="pw">Password</label><input class="t" id="pw" type="password" autocomplete="${mode === 'signup' ? 'new-password' : 'current-password'}" required>
          ${mode === 'signup' ? '<p class="tiny muted" style="margin-top:6px">At least 8 characters.</p>' : ''}
          <p id="auth-err" class="small" style="color:var(--accentInk);min-height:1.4em;margin:8px 0" role="alert"></p>
          <button class="btn block" type="submit">${mode === 'signup' ? 'Create my account' : 'Sign in'}</button>
          ${mode === 'signin' ? '<button class="link" type="button" data-act="forgot">Forgot your password?</button>' : ''}
        </form>
      </div>
      ${demoOK() ? `<div class="card flat"><h3>Try a demo account</h3><p class="small muted">Password for all demo accounts: <b>climbing1</b>. Or create an account above to try the four-question onboarding.</p>
        ${demo.map(([e, n, d, fresh]) => `<button class="opt" data-act="demo-login" data-e="${esc(e)}"${fresh ? ' data-fresh="1"' : ''}><span class="pill">${esc(n)}</span><span class="small">${esc(d)}</span></button>`).join('')}
      </div>` : ''}<p class="tiny muted" style="text-align:center"><a href="#coach-inbox">Crag staff: answer climbers' questions</a></p><p class="tiny muted" style="text-align:center">Powered by CraftClimbing</p></div>`;
    $('#auth-form').onsubmit = (e) => {
      e.preventDefault();
      try {
        if (mode === 'signup') S.auth.signUp({ email: $('#em').value, password: $('#pw').value, firstName: $('#fn').value.trim(), lastName: $('#ln').value.trim(), gymId: $('#gymsel').value });
        else S.auth.signIn($('#em').value, $('#pw').value);
        draft = {}; if (!S.me.staffRoles().length) sync(true); go('home');
      } catch (x) { $('#auth-err').textContent = x.message; }
    };
  }
  H['auth-mode'] = (el) => { draft.authMode = el.dataset.m; renderAuth(); };
  H['hub-in'] = () => { hubSignIn(); draft = {}; if (!S.me.staffRoles().length) sync(true); go('home'); render(); };
  H['demo-login'] = (el) => { const a = hubMe(); if (a) demoTab(a.id); if (el.dataset.fresh) { S.resetNewDemo(); } S.auth.signIn(el.dataset.e, 'climbing1'); draft = {}; if (!S.me.staffRoles().length) sync(true); go('home'); render(); };
  H.forgot = () => { const e = $('#em').value || 'your email address'; sheet('Reset your password', `<p>${esc(S.auth.requestPasswordReset(e).message)}</p><button class="btn" data-act="close-sheet">OK</button>`); };

  /* ---------- onboarding: four questions, all skippable ---------- */
  // Sign-up questions, plus progressive questions marked askAtStart (stored with the other progressive answers).
  const START_PQ = () => C.questions.progressive.filter(q => q.askAtStart).map(q => ({ ...q, progressive: true }));
  const OB = () => { const ob = C.questions.onboarding; const i = ob.findIndex(q => q.id === 'level'); const at = i < 0 ? ob.length : i; return [...ob.slice(0, at), ...START_PQ(), ...ob.slice(at)]; };
  function renderOnboarding(c) {
    if (!c.data.onboardingDraft) S.me.update(d => { d.onboardingDraft = { answers: {}, step: 0 }; });
    const ob = S.me.data().onboardingDraft; const qs = OB(); const step = Math.min(ob.step, qs.length - 1); const q = qs[step];
    if (q.suggestFromStage && ob.answers[q.id] == null) { const sug = C.rules.levelFromStage[ob.answers.stage] || 'developing'; S.me.update(d => { d.onboardingDraft.answers[q.id] = sug; }); ob.answers[q.id] = sug; }
    const val = ob.answers[q.id];
    const body = q.options.map(o => { const on = q.type === 'multi' ? (val || []).includes(o.value) : String(val) === String(o.value);
      return `<button class="opt ${q.type === 'multi' ? 'multi' : ''}" data-act="ob-pick" data-v="${esc(o.value)}" ${pressed(on)}><span class="dot">${on && q.type === 'multi' ? '<svg class="i" viewBox="0 0 24 24" style="width:14px;height:14px;color:#fff"><path d="M5 12.5l4.5 4.5L19 7"/></svg>' : ''}</span><span><b style="font-weight:600">${esc(o.label)}</b>${o.hint ? `<span class="small muted" style="display:block">${esc(o.hint)}</span>` : ''}</span></button>`; }).join('');
    const has = q.type === 'multi' ? (val || []).length > 0 : val != null;
    const oc = c.g.onboardingClass; const cls = oc && c.g.classes.find(k => k.id === oc.classId && k.status === 'available');
    const promo = q.promoteClassWhen && (val || []).includes(q.promoteClassWhen) && cls ? `<section class="card tint"><h3 style="margin:0 0 6px">${esc(oc.title)}</h3><p class="small">${esc(oc.pitch)}</p>${cls.bookingUrl ? `<a class="btn" href="${esc(cls.bookingUrl)}" target="_blank" rel="noopener">${esc(oc.buttonText)}</a>` : ''}<p class="tiny muted" style="margin:8px 0 0">Optional. You can carry on without signing up.</p></section>` : '';
    const suggested = q.suggestFromStage ? `<p class="small muted" style="margin:-4px 0 0">We've suggested a level from your answer to the first question.</p>` : '';
    app().innerHTML = `<div class="shell">
      <div class="apphead"><span class="brandlink"></span></div>
      <div class="row sb"><button class="link" data-act="ob-back" ${step === 0 ? 'disabled' : ''}>Back</button><span class="muted small">${step + 1} of ${qs.length}</span><button class="link" data-act="ob-finish">Skip to my journey</button></div>
      <div class="steps" aria-hidden="true">${qs.map((_, i) => `<i class="${i <= step ? 'on' : ''}"></i>`).join('')}</div>
      ${step === 0 ? `<p class="muted" style="margin:0 0 6px">Welcome, ${esc(c.profile.firstName)}! A few quick taps and you're on your way.</p>` : ''}
      <h1 style="font-size:26px">${esc(q.title)}</h1>${q.help ? `<p class="muted">${esc(q.help)}</p>` : ''}${suggested}
      <div style="margin:16px 0 20px">${body}</div>${promo}
      <button class="btn block" data-act="ob-next">${step === qs.length - 1 ? 'Start my journey' : has ? 'Continue' : 'Skip this question'}</button></div>`;
  }
  const obUpdate = (fn) => S.me.update(d => fn(d.onboardingDraft));
  H['ob-pick'] = (el) => { const d = S.me.data().onboardingDraft; const q = OB()[d.step]; const opt = q.options.find(o => String(o.value) === el.dataset.v); const v = opt.value; const ex = q.exclusive || [];
    obUpdate(x => { if (q.type === 'multi') { let a = x.answers[q.id] || []; a = a.includes(v) ? a.filter(y => y !== v) : ex.includes(v) ? [v] : [...a.filter(y => !ex.includes(y)), v]; x.answers[q.id] = a; } else x.answers[q.id] = x.answers[q.id] === v && !q.suggestFromStage ? undefined : v; }); render(); };
  H['ob-back'] = () => { obUpdate(x => { x.step = Math.max(0, x.step - 1); }); render(); };
  H['ob-next'] = () => { const d = S.me.data().onboardingDraft; if (d.step < OB().length - 1) { obUpdate(x => { x.step++; }); render(); window.scrollTo(0, 0); } else H['ob-finish'](); };
  H['ob-finish'] = () => {
    S.me.update(d => { const a = { ...(d.onboardingDraft || {}).answers }; Object.keys(a).forEach(k => a[k] === undefined && delete a[k]); if (a.weeklyDays == null) a.weeklyDays = OB().find(q => q.id === 'weeklyDays').default || 2;
      const level = a.level || C.rules.levelFromStage[a.stage] || 'developing'; delete a.level;
      const pq = {}; START_PQ().forEach(q => { if (q.id in a) { pq[q.id] = a[q.id]; delete a[q.id]; } });
      d.answers = a; d.answersHistory = [...(d.answersHistory || []), { at: today(), answers: a }]; delete d.onboardingDraft; norm(d); d.prefs.level = level;
      Object.entries(pq).forEach(([id, v]) => { d.prefs.answers[id] = v; d.prefs.answeredOn[id] = today(); d.prefs.answerLog.push({ q: id, from: null, to: v, date: today() }); });
      const p = E.buildPlan(C, d); d.enrollment = { programId: C.program.id, programVersion: C.program.version, startDate: today(), pauses: [], restWeeks: [], status: 'active', approvedAt: today(), weeklyPlans: [{ fromWeek: 1, targets: p.targets, createdAt: today() }] }; });
    // Last step of getting started: the climbing plan (changeable any time in Profile).
    draft = { planOnboarding: true }; sync(true); route = 'climb-plan'; location.hash = 'climb-plan'; render(); window.scrollTo(0, 0);
  };
  // Quick start (first five minutes): welcome + plan, first lesson, warm-up, then log when ready.
  function welcomeSheet(step = 1) {
    const c = ctx(); const t = E.targetsForWeek(c.enr, 1); const p = E.buildPlan(C, c.data); const l = C.lessons[0];
    const dots = `<div class="steps" aria-hidden="true">${[1, 2, 3].map(i => `<i class="${i <= step ? 'on' : ''}"></i>`).join('')}</div>`;
    if (step === 1) return sheet(`Welcome, ${c.profile.firstName}!`, `${dots}<p>${esc(msg('firstVisit', 0))} Here's a suggested week, built around three simple ideas:</p>
      ${objectiveList(t, p.compLabel)}${p.notes.map(n => `<p class="small muted">${esc(n)}</p>`).join('')}
      <div class="row"><button class="btn" data-act="qs-2">Looks good</button><button class="btn ghost" data-act="change-plan">Adjust my week</button></div>`);
    if (step === 2) { setSheet(`${dots}<span class="pill ac">Your first lesson</span><h2 style="margin-top:10px">${esc(l.title)}</h2><p>${esc(l.summary)}</p><div class="callout small"><b>Key idea:</b> ${esc(l.keyMessage)}</div><div class="row"><button class="btn" data-act="qs-3">Next: FOCUS</button><a class="btn ghost" href="${lhref(l)}" data-act="close-sheet">Read it now</a></div>`); return; }
    const r = climbRec(c, { exclude: [] }); const ok = r.mode !== 'stop' && r.mode !== 'recovery';
    setSheet(`${dots}<span class="pill ok">FOCUS</span><h2 style="margin-top:10px">Climb With Purpose</h2><p><b>Make every climb an opportunity to improve.</b></p>
      <p>Not sure what to work on today? We'll give you a personalized climbing focus based on your experience and what you've learned. Whether you're climbing for the first time or have been climbing for years, there's always something new to discover.</p>
      ${ok ? `<div class="card tint"><div class="small"><b>Today's Focus:</b> ${esc(r.combo.title)}</div><div class="small" style="margin-top:4px"><b>Your Goal Today:</b> ${esc(r.goal)}</div></div>` : ''}
      <p class="small"><b>After you climb, tap SHOW UP</b> to record it. It takes a few seconds.</p>
      <div class="row"><a class="btn" href="#focus" data-act="close-sheet">See my focus</a><button class="btn ghost" data-act="close-sheet">I'm ready</button></div>`);
  }
  H['qs-2'] = () => welcomeSheet(2); H['qs-3'] = () => welcomeSheet(3);
  const objectiveList = (t, compLabel) => `<div class="card flat" style="padding:6px 16px">
      <div class="list-item"><span class="pill ac">SHOW UP</span><span>Be active on <b>${plural(t.activityDays, 'day')}</b>${(() => { const rt = E.ringTargets(t, ctx().data.answers); const parts = [[rt.climbing, 'climbing'], [rt.yoga, 'yoga'], [rt.strength, 'strength']].filter(x => x[0]).map(([n, l]) => `${n} ${l}`); return parts.length > 1 ? `: ${parts.join(' + ')}` : ''; })()}</span></div>
      <div class="list-item"><span class="pill">LEARN</span><span>Make progress on a lesson (3–5 minutes). Every lesson is open</span></div>
      <div class="list-item"><span class="pill ok">FOCUS</span><span>A purpose for each climb, whenever you like. Ideas, not homework</span></div></div>`;

  /* ---------- plan adjustments (from profile or a check-in) ---------- */
  function renderPlan(c) {
    if (!c.enr) { H['ob-finish'](); return; }
    if (!draft.plan) { const base = E.targetsForWeek(c.enr, c.week); const rt = E.ringTargets(base, c.data.answers); draft.plan = { ...base, yoga: rt.yoga, strength: rt.strength }; }
    if (draft.plan.yoga == null) { const rt = E.ringTargets(draft.plan, c.data.answers); draft.plan.yoga = rt.yoga; draft.plan.strength = rt.strength; }
    const t = draft.plan; const sugg = E.buildPlan(C, c.data).targets;
    const step = (k, label, sub, min, max, color) => `<div class="list-item"><span class="dotc" style="background:${color}" aria-hidden="true"></span><div style="flex:1"><b>${label}</b><div class="small muted">${sub}</div></div><div class="stepper"><button data-act="plan-step" data-k="${k}" data-d="-1" aria-label="Fewer ${label}" ${t[k] <= min ? 'disabled' : ''}>−</button><b>${t[k]}</b><button data-act="plan-step" data-k="${k}" data-d="1" aria-label="More ${label}" ${t[k] >= max ? 'disabled' : ''}>+</button></div></div>`;
    app().innerHTML = `<div class="shell" style="padding-top:18px"><header class="top">${back('profile', 'Back to profile')}<div class="grow"><h1 style="margin:0">Weekly activity goals</h1></div></header>
      <div class="card"><p class="small muted" style="margin-top:0">Climbing and yoga on the same day count as two activities and one active day. A goal of zero hides that ring.</p>
        ${step('activityDays', 'Active days', `About ${Math.round(t.activityDays * 90 / 7)} days over 90`, 1, 7, 'var(--ink)')}
        ${step('climbing', 'Climbing', 'Days you climb', 0, 7, 'var(--climb)')}
        ${step('yoga', 'Yoga', 'Yoga, stretching or mobility', 0, 7, 'var(--yoga)')}
        ${step('strength', 'Strength', 'Strength or conditioning', 0, 7, 'var(--strength)')}
        ${t.climbing > sugg.climbing ? `<div class="banner" style="margin-top:10px">That's more climbing than we'd suggest right now. Your call. Keep sessions comfortable and listen to your fingers and shoulders.</div>` : ''}</div>
      <div class="card"><h3>When should this start?</h3><div class="chips"><button class="chip" data-act="plan-when" data-v="now" ${pressed(draft.planWhen !== 'next')}>This week (Week ${c.week})</button><button class="chip" data-act="plan-when" data-v="next" ${pressed(draft.planWhen === 'next')}>Next week</button></div><p class="tiny muted" style="margin-top:8px">Changes apply going forward. Past weeks keep the goals you had at the time.</p></div>
      <button class="btn accent block" data-act="plan-save">Save my goals</button><button class="btn ghost block" style="margin-top:10px" data-act="plan-cancel">Cancel</button></div>`;
  }
  H['change-plan'] = () => { closeSheet(); const c = ctx(); draft.plan = null; draft.planWhen = c.day <= 7 ? 'now' : 'next'; go('plan'); };
  H['plan-step'] = (el) => { const k = el.dataset.k; const t = draft.plan; t[k] = Math.max(0, (t[k] || 0) + Number(el.dataset.d)); if (k === 'activityDays') t.activityDays = Math.max(1, t.activityDays); render(); };
  H['plan-when'] = (el) => { draft.planWhen = el.dataset.v; render(); };
  H['plan-cancel'] = () => { draft.plan = null; go('profile'); };
  H['plan-save'] = () => { const t = { practice: 1, lesson: 1, ...draft.plan }; t.complementary = (t.yoga || 0) + (t.strength || 0);
    if (t.climbing + t.complementary < 1) { toast('Add at least one climbing, yoga or strength goal.'); return; }
    const c = ctx(); const from = draft.planWhen === 'next' ? c.week + 1 : c.week;
    S.me.update(d => { d.enrollment.weeklyPlans = d.enrollment.weeklyPlans.filter(p => p.fromWeek < from); d.enrollment.weeklyPlans.push({ fromWeek: from, targets: t, createdAt: today() }); d.answers.weeklyDays = t.activityDays; });
    draft = {}; sync(); toast(`Goals saved, starting Week ${from}.`); go('profile'); };
  /* ---------- progressive questions ---------- */
  function questionCard(q, where) {
    const lbl = (v) => (q.options.find(o => String(o.value) === String(v)) || {}).label || '';
    if (q.recheck) return `<div class="card tint" data-q="${esc(q.id)}"><span class="small muted">Check-in · ${esc(q.topic || '')}</span>
      <h3 style="margin:6px 0 4px">${esc(q.title)}</h3><p class="small" style="margin:0 0 10px">Last time you said: <b>${esc(lbl(q.current))}</b>. Still the same?</p>
      <button class="btn block" data-act="q-keep" data-q="${esc(q.id)}" data-w="${where}">Still the same</button>
      <p class="small muted" style="margin:12px 0 6px">Or choose what fits now:</p>
      <div class="chips">${q.options.filter(o => String(o.value) !== String(q.current)).map(o => `<button class="chip" data-act="q-answer" data-q="${esc(q.id)}" data-v="${esc(o.value)}" data-w="${where}">${esc(o.label)}</button>`).join('')}</div></div>`;
    return `<div class="card tint" data-q="${esc(q.id)}"><div class="row sb"><span class="small muted">Quick question · helps us personalize</span><button class="link tiny" style="min-height:32px;padding:0" data-act="q-skip" data-q="${esc(q.id)}" data-w="${where}">Not now</button></div>
      <h3 style="margin:6px 0 10px">${esc(q.title)}</h3>${q.help ? `<p class="small muted">${esc(q.help)}</p>` : ''}
      <div class="chips">${q.options.map(o => `<button class="chip" data-act="q-answer" data-q="${esc(q.id)}" data-v="${esc(o.value)}" data-w="${where}">${esc(o.label)}</button>`).join('')}</div></div>`;
  }
  // Saves an answer, remembers when, and keeps a private history of changes. Returns the option and whether it moved
  // toward "more comfortable" (options are listed most comfortable first).
  function answerQuestion(qid, raw) {
    const q = C.questions.progressive.find(x => x.id === qid); const opt = q.options.find(o => String(o.value) === String(raw));
    let better = false;
    S.me.update(d => { norm(d); const prev = d.prefs.answers[qid]; d.prefs.answers[qid] = opt.value; d.prefs.answeredOn[qid] = today(); d.prefs.skipped = d.prefs.skipped.filter(x => x !== qid); d.prefs.askedOn[today()] = (d.prefs.askedOn[today()] || 0) + 1;
      if (String(prev) !== String(opt.value)) { d.prefs.answerLog.push({ q: qid, from: prev == null ? null : prev, to: opt.value, date: today() });
        const idx = (v) => q.options.findIndex(o => String(o.value) === String(v)); better = prev != null && q.whenMoreComfortable && idx(opt.value) < idx(prev); } });
    return { ...opt, better };
  }
  // When a tracked answer moves toward comfortable, ask what helped (optional, private).
  function whySheet(qid, where) { const q = C.questions.progressive.find(x => x.id === qid);
    setSheet(`<h3 style="margin-top:0">${esc(q.whenMoreComfortable)}</h3><textarea class="t" id="why-t" maxlength="300" placeholder="For example: the breathing lesson, climbing with a friend, the auto belays…"></textarea>
      <p class="tiny muted" style="margin:6px 0 0">${icon('lock')} Private. It's kept with your answers so you can look back on it.</p>
      <div class="row" style="margin-top:14px"><button class="btn" style="flex:1" data-act="why-save" data-q="${esc(qid)}" data-w="${where}">Save</button><button class="btn ghost" data-act="why-skip" data-w="${where}">Skip</button></div>`); }
  H['why-save'] = (el) => { const v = (($('#why-t') || {}).value || '').trim(); if (v) S.me.update(d => { norm(d); const e = [...d.prefs.answerLog].reverse().find(x => x.q === el.dataset.q); if (e) e.why = v; });
    sync(); closeSheet(); render(); toast(v ? 'Saved. Great progress!' : 'Saved'); };
  H['why-skip'] = () => { closeSheet(); render(); };
  H['q-answer'] = (el) => { const opt = answerQuestion(el.dataset.q, el.dataset.v); const w = el.dataset.w; sync();
    if (opt.better) { if (w !== 'sheet' && w !== 'checkin') sheet('Nice!', ''); whySheet(el.dataset.q, w); return; }
    if (w === 'sheet' || w === 'checkin') { setSheet(`<p style="font-size:18px">${opt.tip ? esc(opt.tip) : 'Thanks! We\'ll use that to tailor your tips and recommendations.'}</p><button class="btn" data-act="close-sheet">${w === 'checkin' ? 'Done' : 'Got it'}</button>`); render(); return; }
    render(); toast(opt.tip ? 'Thanks! Added to your tips.' : 'Thanks! Noted.'); };
  H['q-keep'] = (el) => { S.me.update(d => { norm(d); d.prefs.answeredOn[el.dataset.q] = today(); d.prefs.askedOn[today()] = (d.prefs.askedOn[today()] || 0) + 1; }); sync();
    if (el.dataset.w === 'sheet' || el.dataset.w === 'checkin') { setSheet(`<p style="font-size:18px">Thanks! We'll check in again in a few weeks.</p><button class="btn" data-act="close-sheet">Done</button>`); render(); return; } render(); };
  H['q-skip'] = (el) => { S.me.update(d => { norm(d); if (!d.prefs.skipped.includes(el.dataset.q)) d.prefs.skipped.push(el.dataset.q); d.prefs.askedOn[today()] = (d.prefs.askedOn[today()] || 0) + 1; }); if (el.dataset.w === 'sheet' || el.dataset.w === 'checkin') closeSheet(); render(); toast('No problem. You can answer any time in your profile.'); };

  /* ---------- home ---------- */
  function nextMilestone(c) { const ms = [[30, 'First Month'], [45, 'Halfway There'], [60, 'Two Months Strong'], [90, 'Day 90']].find(([d]) => d > c.day); return ms ? `${plural(ms[0] - c.day, 'day')} to ${ms[1]}` : 'Journey complete'; }
  const SNAP = { initial: 'Starting snapshot', day30: 'Day 30 check', day60: 'Day 60 check', day90: 'Day 90 reflection', extra: 'Progress check' };
  function dueSnapshot(c) {
    if (!c.enr) return null; const kinds = new Set(c.data.assessments.map(a => a.kind)); const dis = c.data.prefs.snapshotDismissed || [];
    for (const [k, d] of [['day90', 85], ['day60', 60], ['day30', 30]]) if (c.day >= d && !kinds.has(k) && !dis.includes(k)) return k;
    if (c.day <= 14 && !kinds.has('initial') && !dis.includes('initial')) return 'initial';
    return null;
  }
  function objectives(c, w) {
    const t = w.targets || E.targetsForWeek(c.enr, w.week); const s = w.stats; const pw = E.programWeek(C.program, w.week); const tech = pw && pw.technique;
    const tile = (on, label, cls, status, act) => `<button class="stat" style="border:0;text-align:left;cursor:pointer;color:inherit;${on ? 'outline:2px solid var(--ok);outline-offset:-2px' : ''}" ${act}><span class="pill ${cls}" style="margin-bottom:8px">${label}</span><b style="font-size:20px">${on ? icon('check') : ''}${status}</b></button>`;
    return `<div class="grid3" style="grid-template-columns:repeat(3,minmax(0,1fr))">
      ${tile(w.showUp, 'SHOW UP', 'ac', `${Math.min(s.activityDays, t.activityDays)}/${t.activityDays} days`, 'data-act="quick-log"')}
      ${tile(!!w.learn, 'LEARN', '', w.learn ? 'Done' : w.learn === null ? 'Any lesson' : 'Read it', `data-act="open-lesson" data-w="${Math.min(w.week, NW())}"`)}
      ${tile(w.practice, 'PRACTICE', 'ok', w.practice ? 'Done' : tech ? esc(techLabel(tech)) : 'Any skill', 'data-act="practice-log"')}</div>
      <p class="tiny muted" style="margin:10px 0 0">${t.complementary ? `Suggested mix: ${plural(t.climbing, 'climbing day')} (${s.climbing} so far) and ${plural(t.complementary, 'yoga, fitness or mobility day')} (${s.complementary} so far).` : `${plural(t.climbing, 'climbing day')} planned.`}</p>`;
  }
  const msg = (cat, seed) => E.pickMessage(C, cat, seed);
  const lessonById = (id) => C.lessons.find(l => l && l.id === id) || (C.trackLessons || []).find(l => l.id === id);
  const trackOf = (l) => l && l.track ? (C.tracks || []).find(t => t.id === l.track) : null;
  const unitOf = (t, n) => (t.weeks.find(w => w.week === n) || {});
  // Where a lesson sits: "Week 3" in the 90-day program, "Move Better · Unit 2" in a follow-on journey.
  const lessonPlace = (l) => { const t = trackOf(l); return t ? `${t.title} · ${t.unitLabel || 'Unit'} ${l.week}` : `Week ${l.week}`; };
  const siblings = (l) => { const t = trackOf(l); return t ? t.lessons.filter(x => x.week === l.week) : E.weekLessons(C, l.week); };
  const nextInPath = (l) => { const t = trackOf(l); const list = t ? t.lessons : E.lessonList(C); return list[list.findIndex(x => x.id === l.id) + 1]; };
  // Lessons are addressed by id (#lesson-<id>). Old week-number links (#lesson-3) open that week's first lesson.
  const NW = () => C.program.weeks.length;
  const wkLesson = (w) => E.weekLessons(C, Math.max(1, Math.min(NW(), Number(w) || 1)))[0];
  const lessonKey = (k) => /^\d+$/.test(String(k)) ? wkLesson(Number(k)) : lessonById(k);
  const lhref = (l) => '#lesson-' + l.id;
  const wkTitle = (w) => { const pw = E.programWeek(C.program, w) || {}; return pw.title || (wkLesson(w) || {}).title || ''; };
  // The single next best action (engagement-rules.json decides the order).
  function nbaCard(c, a) {
    if (!a) return '';
    const all = E.statsFor(c.data.logs); const climbDays = new Set(c.data.logs.filter(l => E.CLIMB.includes(l.type)).map(l => l.date)).size;
    const tech = a.technique ? techLabel(a.technique) : null;
    const M = {
      paused: ['Your journey is paused', 'Everything you\'ve accomplished is safe. Resume whenever you\'re ready, with nothing to make up.', 'Resume my journey', 'resume'],
      recovery: ['Take time to recover', `${msg('recovery', c.day)} ${a.readiness === 'pain' ? 'If pain is sharp, worsening or persistent, rest it and check in with a qualified health professional.' : 'A rest day, a gentle walk or easy stretching are all good choices.'}`, a.readiness === 'pain' ? 'Plan a break' : 'Gentle recovery ideas', a.readiness === 'pain' ? 'rest-menu' : 'today-recovery'],
      welcomeBack: ['Welcome back!', `You've already logged ${plural(climbDays, 'climbing day')}${all.techniques.size ? ` and explored ${plural(all.techniques.size, 'technique')}` : ''}. Everything you've accomplished is still here.`, 'Choose how to restart', 'welcome-back'],
      quickStart: ['Ready for your first climb?', 'Warm up on easy rope climbs, try this week\'s technique, then log it when you\'re done.', 'See the warm-up', 'warmup'],
      checkin: [`Your Week ${a.week} recap is ready`, 'See what you did last week and check in. About a minute.', 'View my week', 'recap'],
      goalsMet: ['You did it this week!', `${msg('goalAchieved', c.week)} You showed up and learned something new. Enjoy your rest days.`, null, null],
      rest: ['Rest day recommended', 'You\'ve climbed hard recently. Recovery is when your body adapts, so a rest day, a walk or easy stretching is a great choice today.', null, null],
      lesson: ['Your next lesson', `${(wkLesson(a.week || 1) || c.lesson).title}: ${(wkLesson(a.week || 1) || c.lesson).readTime} minutes, then take it to the wall.`, 'Open lesson', 'open-lesson'],
      showUp: ['Plan your next session', a.remaining > 0 ? `${plural(a.remaining, 'more active day')} to reach this week's goal.` : 'Pick a time that suits your week.', 'Find a focus', 'goto-climb'],
      explore: ['Explore your next personal goal', msg(c.data.answers.stage === 'experienced' ? 'experienced' : 'identity', c.day), 'My goals & preferences', 'goto-prefs'],
      onBreak: ['Enjoy your break', msg('plannedBreak', c.day), 'I\'m back early', 'unrest']
    };
    const [title, text, label, act] = M[a.id] || M.explore;
    const data = act === 'open-lesson' ? `data-w="${a.week || c.lessonWeek}"` : act === 'recap' ? `data-w="${a.week}"` : act === 'unrest' ? `data-w="${c.week}"` : '';
    return `<section class="card" style="border-left:6px solid var(--accent)" aria-label="Your next step"><div class="small" style="color:var(--accentInk);font-weight:600">Your next step</div><h2 style="margin:4px 0 6px">${esc(title)}</h2><p style="margin:0 0 ${label ? '14px' : '0'}">${esc(text)}</p>${label ? `<button class="btn accent" data-act="${act}" ${data}>${esc(label)}</button>` : ''}</section>`;
  }
  H['goto-prefs'] = () => go('prefs');
  H['today-recovery'] = () => { const c = ctx(); draft.today = { minutes: 30, feeling: 'fatigued' }; todaySheet(E.todaySession(C, c.data, c.t, 30, 'fatigued', c.lesson.title)); };
  H.warmup = () => warmupSheet();
  function warmupSheet(next) {
    const w = C.warmup;
    sheet(w.title, `<p class="muted">${esc(w.summary)} About ${w.minutes} minutes.</p><div class="lesson">${MD.render(w.body)}</div>
      <div class="row" style="margin-top:12px">${next ? `<button class="btn" data-act="${next}">Next</button>` : `<button class="btn" data-act="warmup-log">Log my climb</button><button class="btn ghost" data-act="close-sheet">Close</button>`}</div>`);
  }
  H['warmup-log'] = () => { closeSheet(); H['practice-log'](); };
  H['welcome-back'] = () => {
    S.me.update(d => { norm(d); d.prefs.welcomeBackSeen = today(); });
    sheet('Welcome back', `<p>${esc(msg('returnAfterBreak', ctx().day))} After time away, start a little easier than before and build back gradually.</p>
      <button class="opt" data-act="wb-gentle"><span><b style="font-weight:600">A gentle return session</b><span class="small muted" style="display:block">Easy rope climbs, extra rest</span></span></button>
      <button class="opt" data-act="change-plan"><span><b style="font-weight:600">Adjust my weekly goal</b><span class="small muted" style="display:block">Fewer days is perfectly fine</span></span></button>
      <a class="opt" href="#learn" style="text-decoration:none;color:inherit" data-act="close-sheet"><span><b style="font-weight:600">Review earlier lessons</b><span class="small muted" style="display:block">Everything stays open</span></span></a>
      <button class="opt" data-act="close-sheet"><span><b style="font-weight:600">Pick up where I left off</b><span class="small muted" style="display:block">No need to restart your journey</span></span></button>`);
    render();
  };
  H['wb-gentle'] = () => { const c = ctx(); draft.today = { minutes: 45, feeling: 'tired' }; const r = E.todaySession(C, c.data, c.t, 45, 'tired', c.lesson.title); r.notes = ['First session back: stay on easy rope climbs and stop while it still feels good.', ...(r.notes || []).filter(n => !/lighter session/.test(n))]; setSheet(todayResult(c, r)); };

  /* ---------- weekly recap ("Your Week on the Wall") ---------- */
  function recapHTML(c, r) {
    const title = (id) => { const l = lessonById(id); return l ? l.title : ''; };
    const next = lessonById(r.nextLessonId);
    if (r.rest && !r.activityDays) return `<p>${icon('moon')} <b>Planned break${r.reason ? ` (${esc((C.engagement.breakReasons.find(b => b.value === r.reason) || {}).label || '')})` : ''}.</b> ${esc(msg('plannedBreak', r.week))}</p>${next ? `<p class="small"><b>Next week:</b> ${esc(next.title)}. ${esc(next.summary)}</p>` : ''}`;
    const rows = [[r.climbingDays, 'climbing day'], [r.yoga, 'yoga or mobility day'], [r.fitness, 'fitness day']].filter(x => x[0]).map(([n, l]) => `<li>${plural(n, l)}</li>`);
    if (r.lessons.length) rows.push(`<li>Lesson completed: ${r.lessons.map(id => esc(title(id))).join(', ')}</li>`);
    if (r.techniques.length) rows.push(`<li>${plural(r.techniques.length, 'technique')} practiced: ${r.techniques.map(t => esc(techLabel(t))).join(', ')}</li>`);
    rows.push(`<li>${r.showUp ? '<b>Personal activity goal achieved</b>' : `${r.activityDays} of ${r.target} active days`}</li>`);
    const missed = !r.showUp && !r.rest;
    return `<ul style="padding-left:20px;margin:0 0 12px">${rows.join('')}</ul>
      ${r.focusLessonId ? `<p class="small"><b>This week's focus:</b> ${esc(title(r.focusLessonId))}</p>` : ''}
      ${r.celebrate ? `<p class="small"><b>Something to celebrate:</b> ${esc(r.celebrate)}</p>` : ''}
      ${next ? `<p class="small"><b>Next week:</b> ${esc(next.title)}. ${esc(next.summary)}</p>` : ''}
      ${missed ? `<div class="card tint"><p style="margin:0 0 10px">${r.activityDays ? `You made time to be active on ${r.activityDays === 1 ? 'one day' : r.activityDays + ' days'} this week. Every visit counts.` : esc(msg('missedGoal', r.week))} Would you like to keep your current commitment or adjust it?</p><div class="row"><button class="btn sm" data-act="close-sheet">Keep it</button><button class="btn ghost sm" data-act="change-plan">Adjust</button></div></div>` : ''}`;
  }
  H.recap = (el) => {
    const c = ctx(); const w = Number(el.dataset.w); const r = E.weeklyRecap(C, c.data, w, c.t); if (!r) return;
    const needsCheckin = !c.data.checkins.some(x => x.week === w) && !(c.data.checkinSkipped || []).includes(w) && w < c.week;
    sheet(`Your Week ${w} on the Wall`, `${recapHTML(c, r)}${needsCheckin ? `<button class="btn block" style="margin-top:8px" data-act="checkin" data-w="${w}">Check in: three quick taps</button><button class="link" data-act="ci-skip-w" data-w="${w}">Skip the check-in</button>` : '<button class="btn block" data-act="close-sheet">Done</button>'}`);
  };
  H['ci-skip-w'] = (el) => { S.me.update(x => { x.checkinSkipped = [...(x.checkinSkipped || []), Number(el.dataset.w)]; }); closeSheet(); render(); };
  /* =================== Home: THIS WEEK first (SHOW UP · LEARN · FOCUS) =================== */
  const favs = (d) => new Set((d.prefs || {}).favorites || []);
  H.fav = (el) => { const k = el.dataset.k; S.me.update(d => { norm(d); const f = new Set(d.prefs.favorites || []); f.has(k) ? f.delete(k) : f.add(k); d.prefs.favorites = [...f]; }); render(); };
  const star = (d, k, label) => { const on = favs(d).has(k); return `<button class="icon-btn" style="box-shadow:none;background:none;flex:none" data-act="fav" data-k="${esc(k)}" aria-pressed="${on}" aria-label="${on ? 'Remove from' : 'Add to'} favorites: ${esc(label)}">${on ? '<svg class="i" viewBox="0 0 24 24" style="fill:var(--accent);stroke:var(--accent)"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/></svg>' : icon('star')}</button>`; };
  function climbRec(c, extra = {}) { const dc = draft.climb || {}; return E.recommendClimb(C, c.data, c.t, { minutes: dc.minutes, focus: dc.focus, drill: dc.drill, comboId: dc.comboId, lesson: dc.lesson, exclude: dc.exclude || [], ...extra }); }
  const CATS = [['climbing', 'Climbing', 'var(--climb)', 'peak', 'climb'], ['yoga', 'Yoga', 'var(--yoga)', 'lotus', 'yoga'], ['strength', 'Strength', 'var(--strength)', 'dumbbell', 'strength']];
  // Illustrated icons for Home and the activity rings. To change one, replace its file in assets/icons.
  const ART = { showup: 'assets/icons/showup.webp', learn: 'assets/icons/learn.webp', focus: 'assets/icons/focus.webp', climbing: 'assets/icons/climbing.webp', yoga: 'assets/icons/yoga.webp', strength: 'assets/icons/strength.webp' };
  // Square tiles for the same three activities: Show Up, lifetime accomplishments and activity history.
  const tile = (k, size) => `<img class="atile" src="assets/icons/tile-${k}.webp" alt="" width="${size}" height="${size}">`;
  // The orange highlight suggests a next step (SHOW UP → LEARN → FOCUS). All three always work.
  function weekCards(c) {
    const hl = E.homeHighlight(C, c.data, c.t);
    const b = (key, href, label, sub, aria) => `<a href="#${href}" ${key === 'focus' ? 'data-act="home-focus" ' : ''}class="tw ${hl === key ? 'tw-hl' : ''}" aria-label="${esc(aria)}${hl === key ? '. Suggested next' : ''}"><span class="twic"><img src="${ART[key]}" alt="" width="58" height="58"></span><span class="twlabel">${label}</span><span class="twsub">${sub}</span></a>`;
    return `<div class="twrow">${b('showup', 'showup', 'SHOW UP', planFor(c.data, c.t) ? `Planned: ${SLOT_LABEL[planFor(c.data, c.t)].toLowerCase()}` : 'Build your habits', 'Show up: log an activity. Build your habits')}${b('learn', 'learn-next', 'LEARN', 'Build your knowledge', 'Learn: lessons. Build your knowledge')}${b('focus', 'focus', 'FOCUS', 'Build your skills', 'Focus: today\'s climbing focus. Build your skills')}</div>`;
  }
  function ring(label, color, art, have, need) {
    const R = 38, L = 2 * Math.PI * R; const pct = need ? Math.min(1, have / need) : 0; const done = need && have >= need;
    return `<div class="ringbox" role="img" aria-label="${esc(label)}: ${have} of ${need}${done ? ', goal reached' : ''}">
      <svg viewBox="0 0 96 96" class="ring"><circle cx="48" cy="48" r="${R}" fill="none" stroke="${color}" stroke-opacity=".16" stroke-width="10"/>
        <circle cx="48" cy="48" r="${R}" fill="none" stroke="${color}" stroke-width="10" stroke-linecap="round" transform="rotate(-90 48 48)" stroke-dasharray="${L.toFixed(1)}" style="--full:${L.toFixed(1)};stroke-dashoffset:${(L * (1 - pct)).toFixed(1)}" class="ringfill"/>
        ${done ? `<g transform="translate(36 36)" style="color:${color}"><g class="ringcheck"><path d="M5 12.5l4.5 4.5L19 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></g></g>` : `<image href="${art}" x="26" y="26" width="44" height="44" class="ringart"/>`}</svg>
      <b>${label}</b><span class="small"><b class="big">${have}</b> of ${need}</span>${done ? '<span class="tiny" style="color:var(--ok);font-weight:600">Done</span>' : '<span class="tiny muted">&nbsp;</span>'}</div>`;
  }
  function weekStrip(c) {
    const start = E.addDays(c.enr.startDate, (c.week - 1) * 7); const byDate = {}; c.data.logs.forEach(l => (byDate[l.date] = byDate[l.date] || []).push(l));
    return `<div class="weekstrip" aria-label="This week, day by day">${Array.from({ length: 7 }, (_, i) => { const d = E.addDays(start, i); const ls = byDate[d] || []; const cats = [...new Set(ls.map(l => E.categoryOf(l.type)).filter(Boolean))];
      const pl = planFor(c.data, d); const planCls = pl && !ls.length ? (d >= c.t ? 'plan' : 'planmiss') : '';
      return `<div class="wday ${d === c.t ? 'today' : ''} ${ls.length ? 'on' : ''} ${planCls}" title="${pl ? esc('Planned: ' + SLOT[pl]) : ''}" aria-label="${weekday(d)}${pl ? ', planned ' + esc(SLOT[pl]) : ''}: ${ls.length ? (cats.map(k => CATS.find(x => x[0] === k)[1]).join(' and ') || 'active') : 'no activity'}"><span class="tiny">${weekday(d).slice(0, 2)}</span><span class="wdots">${ls.length ? (cats.length ? cats.map(k => `<i style="background:${CATS.find(x => x[0] === k)[2]}"></i>`).join('') : '<i style="background:var(--soft)"></i>') : ''}</span></div>`; }).join('')}</div>`;
  }
  /* ---------- progress sections shared by Home and Progress ---------- */
  function curWeek(c) { return c.weeks[c.weeks.length - 1] || { week: c.week, stats: E.statsFor([]), targets: E.targetsForWeek(c.enr, c.week), showUp: false, learn: false }; }
  function secWeek(c, opts = {}) {
    const w = curWeek(c); const t = w.targets || E.targetsForWeek(c.enr, c.week); const rt = E.ringTargets(t, c.data.answers); const s = w.stats; const rest = c.enr.restWeeks.includes(c.week);
    const rings = CATS.map(([k, label, color]) => rt[k] > 0 ? ring(label, color, ART[k], s[k], rt[k]) : s[k] > 0 ? `<div class="ringbox"><span class="countdot" style="--c:${color}"><img src="${ART[k]}" alt="" width="44" height="44" class="ringart"></span><b>${label}</b><span class="small"><b class="big">${s[k]}</b> logged</span><span class="tiny muted">No weekly goal</span></div>` : '').filter(Boolean);
    return `<section aria-label="${opts.title || 'Weekly activity'}" class="block"><div class="row sb"><h2 class="sec" style="margin:0">${opts.title || 'Weekly activity'}</h2><span class="small muted">${rest ? 'Planned break' : `${Math.min(s.activityDays, t.activityDays)} of ${t.activityDays} active days`}</span></div>
        ${rings.length ? `<div class="rings">${rings.join('')}</div>` : `<p class="muted small">No activities yet this week. Your next visit starts it off.</p>`}
        ${weekStrip(c)}
        ${opts.detail ? `<p class="tiny muted" style="margin:8px 0 0">${s.activities ? `${plural(s.activities, 'activity', 'activities')} on ${plural(s.activityDays, 'day')}. Two activities on one day count as one active day.` : 'Each dot is a day you were active.'}</p>` : ''}
        ${w.showUp && !rest ? `<p class="celebrate">${icon('check')} ${esc(msg('goalAchieved', c.week))}</p>` : ''}${opts.after || ''}</section>`;
  }
  // Compact consistency for the Progress "Showing up" card: one line plus the recent-week row.
  function consistencyInline(c) {
    const st = E.consistency(C, c.data, c.t); const recentW = c.weeks.slice(-8);
    const line = st.current >= 1 ? `<b>${plural(st.current, 'consistent week')}</b> in a row${st.longest > st.current ? ` · longest ${plural(st.longest, 'week')}` : ''}`
      : st.lifetime ? `<b>${plural(st.lifetime, 'successful week')}</b> so far · meet this week's goal to start a new streak` : 'Meet this week\'s goal to start your streak';
    return `<div class="row nw" style="gap:10px;margin-top:14px"><span class="flame sm" aria-hidden="true">${icon('flame')}</span><p style="margin:0;flex:1">${line}</p></div>
      ${recentW.length ? `<div class="wkdots" aria-label="Recent weeks">${recentW.map(x => { const cur = x.week === c.week; const k = x.showUp ? 'ok' : x.rest ? 'rest' : cur ? 'cur' : ''; return `<button class="wkdot ${k}" data-act="recap" data-w="${x.week}" aria-label="Week ${x.week}: ${x.showUp ? 'goal met' : x.rest ? 'planned break' : cur ? 'in progress' : 'goal not met'}">${x.showUp ? icon('check') : x.rest ? icon('moon') : ''}<span class="tiny">W${x.week}</span></button>`; }).join('')}</div>` : ''}`;
  }
  function secConsistency(c, opts = {}) {
    const st = E.consistency(C, c.data, c.t); const recentW = c.weeks.slice(opts.detail ? -8 : -6);
    return `<section aria-label="Consistency" class="block"><h2 class="sec">Consistency</h2><div class="row nw" style="gap:14px"><span class="flame" aria-hidden="true">${icon('flame')}</span><div style="flex:1">
        ${st.current >= 1 ? `<div class="bignum">${plural(st.current, 'consistent week')}</div><p style="margin:2px 0 0">${st.current >= 3 ? 'You\'re making climbing part of your life.' : 'A steady rhythm is taking shape.'}</p>`
          : st.lifetime ? `<div class="bignum">${plural(st.lifetime, 'successful week')}</div><p style="margin:2px 0 0">Ready to build your next one?</p>` : `<div class="bignum" style="font-size:22px">Your first consistent week</div><p style="margin:2px 0 0">Meet this week's goal to start your streak.</p>`}</div></div>
        ${recentW.length ? `<div class="wkdots" aria-label="Recent weeks">${recentW.map(x => { const cur = x.week === c.week; const k = x.showUp ? 'ok' : x.rest ? 'rest' : cur ? 'cur' : ''; return `<button class="wkdot ${k}" data-act="recap" data-w="${x.week}" aria-label="Week ${x.week}: ${x.showUp ? 'goal met' : x.rest ? 'planned break' : cur ? 'in progress' : 'goal not met'}">${x.showUp ? icon('check') : x.rest ? icon('moon') : ''}<span class="tiny">W${x.week}</span></button>`; }).join('')}</div>` : ''}
        ${opts.detail && st.lifetime ? `<p class="small" style="margin:8px 0 0">Successful weeks: <b>${st.lifetime}</b>${st.longest > 1 ? ` · Longest streak: <b>${plural(st.longest, 'week')}</b>` : ''}${st.breakWeeks ? ` · Planned breaks: <b>${st.breakWeeks}</b> (they pause a streak, never break it)` : ''}</p>` : ''}</section>`;
  }
  // "Your Progress": a compact card with the program day, next milestone and time bar. Once the program is done it opens the report.
  function secJourney(c) {
    const day = Math.max(c.day, 0); const pct = c.done ? 100 : Math.round(Math.min(day, 90) / 90 * 100); const art = '<img src="assets/icons/progress.webp" alt="" width="88" height="88">';
    const card = (title, pill, extra = '') => `<div class="jtop"><div class="jtext"><div class="jeyebrow">YOUR PROGRESS</div><div class="bignum">${title}</div>${extra}<span class="jpill">${pill}</span></div>${art}</div><div class="bar jbar"><i style="width:${pct}%"></i></div>`;
    if (c.done) { const st = E.consistency(C, c.data, c.t); const since = Math.max(0, E.dayDiff(c.enr.startDate, c.t) + 1);
      return `<a href="#report" class="journey" aria-label="Your progress: 90-day program complete. See your 90-day report">${card('90-day program complete', 'See your 90-day report', `<p class="small muted" style="margin:4px 0 0">${plural(since, 'day')} since you started · ${plural(st.lifetime, 'successful week')}. Your journey continues.</p>`)}</a>`; }
    return `<div class="journey" role="group" aria-label="Your progress: Day ${day} of 90, ${pct}% of program time">${card(`Day ${day} of 90`, `${pct}% · ${esc(nextMilestone(c))}`)}</div>`;
  }
  // RECAP on Home: last week's highlights (or this week so far in Week 1); the full recap and check-in open in a sheet.
  function secRecap(c) {
    const wk = c.week > 1 ? c.week - 1 : c.week; const r = E.weeklyRecap(C, c.data, wk, c.t); if (!r) return '';
    const title = (id) => { const l = lessonById(id); return l ? l.title : ''; };
    const rows = [];
    if (r.rest && !r.activityDays) rows.push(`${icon('moon')} Planned break`);
    else rows.push(r.showUp ? `${icon('check')} Personal activity goal achieved` : `${r.activityDays} of ${r.target} active days`);
    const mix = [[r.climbingDays, 'climbing day'], [r.yoga, 'yoga or mobility day'], [r.fitness, 'fitness day']].filter(x => x[0]).map(([n, l]) => plural(n, l)); if (mix.length) rows.push(mix.join(' · '));
    if (r.lessons.length) rows.push(`Lesson${r.lessons.length > 1 ? 's' : ''}: ${r.lessons.map(id => esc(title(id))).join(', ')}`);
    if (r.techniques.length) rows.push(`Practiced: ${r.techniques.map(t => esc(techLabel(t))).join(', ')}`);
    const next = lessonById(r.nextLessonId);
    return `<section class="card recapcard" aria-label="Recap"><div class="row sb nw"><span class="tiny" style="letter-spacing:.08em;font-weight:800;color:var(--accentInk)">RECAP</span><span class="small muted">${c.week > 1 ? `Week ${wk}` : 'This week so far'}</span></div>
      <ul class="recaplist">${rows.map(x => `<li>${x}</li>`).join('')}</ul>${next ? `<p class="small" style="margin:6px 0 0"><b>Up next:</b> ${esc(next.title)}</p>` : ''}
      <button class="btn ghost sm" style="margin-top:10px" data-act="recap" data-w="${wk}">View full recap</button></section>`;
  }
  // One badge, drawn the same way everywhere: illustrated medallion artwork when the achievement has an `image`
  // (content/configuration/achievements.json), else the tier medal with its icon. Locked = muted art plus a lock.
  function badgeArt(def, size, locked, extra) {
    const st = `width:${size}px;height:${size}px`;
    if (def && def.image) return `<span class="medal art${locked ? ' locked' : ''}${extra ? ' ' + extra : ''}" style="${st}"><img src="${esc(def.image)}" alt="" width="${size}" height="${size}" loading="lazy" decoding="async">${locked ? `<i class="lockdot">${icon('lock')}</i>` : ''}</span>`;
    return `<span class="medal tier-${def ? def.tier : 'bronze'}${extra ? ' ' + extra : ''}" style="${st}">${icon(locked || !def ? 'lock' : def.icon)}</span>`;
  }
  // Milestones: the next one to earn (with a progress ring in its tier colour) and the latest ones earned.
  const TIERS = { bronze: ['Bronze', '#C98447'], silver: ['Silver', '#9AB0B9'], gold: ['Gold', '#ECAA20'], platinum: ['Platinum', '#4BA8BD'] };
  const tierOf = (def) => def.image ? [((C.achievements.categories || {})[def.category] || 'Milestone'), '#ECAA20'] : (TIERS[def.tier] || TIERS.bronze);
  function remainText(e) {
    const n = e.need - e.have;
    return { programDay: `${plural(n, 'day')} to go`, climbingDays: `${plural(n, 'more climbing day')}`, showUpWeeks: `${plural(n, 'more successful week')}`, streakWeeks: `${plural(n, 'more consistent week')} in a row`, programComplete: 'Complete your journey objectives', activityAny: `${plural(n, 'more session')}`, lessonsCompleted: `${plural(n, 'more lesson')}` }[e.def.rule.type] || `${n} to go`;
  }
  function achievementBits(c) {
    const PROG = ['programDay', 'climbingDays', 'showUpWeeks', 'streakWeeks', 'programComplete', 'activityAny', 'lessonsCompleted'];
    const evals = E.evaluateAchievements(C, c.data, c.t);
    const open = evals.filter(e => !e.earned && !e.def.hideProgress && e.need > e.have && PROG.includes(e.def.rule.type)).sort((x, y) => (x.need - x.have) / x.need - (y.need - y.have) / y.need);
    const next = open[0]; const close = open.slice(1, 3);
    const recent = Object.entries(c.data.earned).sort((x, y) => x[1] < y[1] ? 1 : -1).slice(0, 6).map(([id, d]) => ({ def: C.achievements.achievements.find(z => z.id === id), d })).filter(x => x.def);
    return { evals, next, close, remain: next ? remainText(next) : '', recent, earnedN: evals.filter(e => e.earned).length, total: evals.length };
  }
  function msRing(e, size = 92) {
    const r = size / 2 - 5; const C2 = 2 * Math.PI * r; const pct = Math.max(0.04, Math.min(1, e.have / e.need)); const col = tierOf(e.def)[1];
    return `<span class="msring" style="width:${size}px;height:${size}px"><svg viewBox="0 0 ${size} ${size}" aria-hidden="true"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--line)" stroke-width="6"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${col}" stroke-width="6" stroke-linecap="round" stroke-dasharray="${(C2 * pct).toFixed(1)} ${C2.toFixed(1)}" transform="rotate(-90 ${size / 2} ${size / 2})"/></svg>${badgeArt(e.def, e.def.image ? size - 14 : size - 26)}</span>`;
  }
  function secNextMilestone(c, a = achievementBits(c), opts = {}) {
    if (!a.next) return '';
    const e = a.next; const pct = Math.round(e.have / e.need * 100); const [tierName, col] = tierOf(e.def);
    return `<section class="block" aria-label="Next milestone"><h2 class="sec">Next milestone</h2>
      <button class="nextms" style="--tc:${col}" data-act="award" data-id="${esc(e.def.id)}" aria-label="${esc(e.def.title)}: ${esc(a.remain)}. ${pct}% there.">
        ${msRing(e)}
        <span class="nextms-body"><span class="mstier">${tierName}</span><b class="nextms-title">${esc(e.def.title)}</b>${e.def.description ? `<span class="small muted">${esc(e.def.description)}</span>` : ''}
          <span class="nextms-go">${esc(a.remain)}</span><span class="tiny muted">${pct}% there</span></span>
      </button>
      ${a.close.length && !opts.single ? `<div class="msclose"><span class="tiny muted">Also close</span>${a.close.map(x => `<button class="mschip" data-act="award" data-id="${esc(x.def.id)}">${badgeArt(x.def, 32)}<span style="min-width:0;text-align:left"><b class="small">${esc(x.def.title)}</b><span class="tiny muted" style="display:block">${esc(remainText(x))}</span></span></button>`).join('')}</div>` : ''}</section>`;
  }
  function earnedWhen(d) {
    const n = E.dayDiff(String(d).slice(0, 10), today());
    return n <= 0 ? 'Earned today' : n === 1 ? 'Earned yesterday' : n < 7 ? `Earned ${n} days ago` : `Earned ${fmtDate(String(d).slice(0, 10), true)}`;
  }
  function secRecentMilestones(c, a = achievementBits(c)) {
    return `<section class="block" aria-label="Recent milestones"><div class="row sb"><h2 class="sec" style="margin:0">Recent milestones</h2><a class="small" href="#awards">${a.earnedN} of ${a.total} earned</a></div>
      ${a.recent.length ? `<div class="mscards">${a.recent.map(r => { const [tierName, col] = tierOf(r.def); const fresh = E.dayDiff(String(r.d).slice(0, 10), today()) < 7;
        return `<button class="mscard ${fresh ? 'fresh' : ''}" style="--tc:${col}" data-act="award" data-id="${esc(r.def.id)}">${fresh ? '<span class="msnew">NEW</span>' : ''}${badgeArt(r.def, 64)}<b class="small">${esc(r.def.title)}</b><span class="mstier">${tierName}</span><span class="tiny muted">${esc(earnedWhen(r.d))}</span></button>`; }).join('')}
        <a class="mscard more" href="#awards"><span class="medal more-medal">${icon('next')}</span><b class="small">All achievements</b><span class="tiny muted">${a.total - a.earnedN} still to earn</span></a></div>`
        : `<div class="mscards"><div class="mscard locked"><span class="medal">${icon('flag')}</span><b class="small">Your first milestone</b><span class="tiny muted">Show up, learn and practice to earn it</span></div></div>`}</section>`;
  }
  function secLifetime(c) {
    const all = E.statsFor(c.data.logs); const climbN = new Set(c.data.logs.filter(l => E.CLIMB.includes(l.type)).map(l => l.date)).size;
    const yogaN = c.data.logs.filter(l => E.YOGA.includes(l.type)).length; const strN = c.data.logs.filter(l => E.STRENGTH.includes(l.type)).length;
    return `<section class="block" aria-label="Lifetime accomplishments"><h2 class="sec">Lifetime accomplishments</h2>
        <div class="life">${[[climbN, 'Climbing days', 'climbing', 'var(--climb)'], [yogaN, 'Yoga sessions', 'yoga', 'var(--yogaInk)'], [strN, 'Strength sessions', 'strength', 'var(--accentInk)']].map(([n, l, k, ink]) => `<div class="lifestat">${tile(k, 48)}<b style="color:${ink}">${n}</b><span>${l}</span></div>`).join('')}</div>
        <p class="tiny muted" style="margin:8px 0 0;text-align:center">${plural(all.activityDays, 'active day')} in all. Lifetime totals never reset.</p></section>`;
  }
  /* ---------- Learn It in Person: compact expandable cards (gyms.json → learnInPerson) ---------- */
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  function scheduleHTML(k) {
    const byDay = DAYS.map(d => [d, (k.schedule || []).filter(x => x.day === d)]).filter(([, l]) => l.length);
    const tag = (x) => x.kind === 'yoga' ? `<span class="kindtag yoga">${icon('lotus')}Yoga</span>` : `<span class="kindtag fit">${icon('dumbbell')}Fitness</span>`;
    return `<h4 style="margin:14px 0 6px">${esc(k.scheduleTitle || 'Weekly schedule')}</h4>${byDay.map(([d, l]) => `<div class="schedday"><b class="small">${d}</b>${l.map(x => `<div class="schedrow ${x.kind === 'yoga' ? 'yoga' : 'fit'}"><span class="schedtime small">${esc(x.start)}–${esc(x.end)}</span><span style="flex:1;min-width:0"><b>${esc(x.title)}</b><span class="small muted" style="display:block">${x.instructor ? `with ${esc(x.instructor)} · ` : ''}${tag(x)}</span></span></div>`).join('')}</div>`).join('')}
      ${k.scheduleNote ? `<p class="tiny muted" style="margin:8px 0 0">${esc(k.scheduleNote)}</p>` : ''}`;
  }
  function inPersonCards(c) {
    const L = c.g.learnInPerson; if (!L || !(L.cards || []).length) return '';
    const ic = { climb: 'peak', belay: 'shield', fitness: 'lotus' };
    return `<section class="block" aria-label="Learn it in person"><h2 class="sec">Learn It in Person</h2>${L.cards.map(k => {
      const ins = k.instructor && k.instructor.photo ? `<div class="instructor"><img src="${esc(k.instructor.photo)}" alt="${esc(k.instructor.photoAlt || k.instructor.name || 'Instructor')}" loading="lazy"><div><b>${esc(k.instructor.name || '')}</b>${k.instructor.title ? `<span class="small muted" style="display:block">${esc(k.instructor.title)}</span>` : ''}<p class="small" style="margin:6px 0 0">“${esc(k.instructor.welcome)}”</p></div></div>` : '';
      return `<details class="ipcard ${k.kind}"><summary><span class="ipic">${icon(ic[k.kind] || 'peak')}</span><span style="flex:1;min-width:0"><b>${esc(k.title)}</b>${k.badge ? ` <span class="pill ${/free/i.test(k.badge) ? 'ok' : ''}">${esc(k.badge)}</span>` : ''}${k.subtitle ? `<span class="small muted" style="display:block">${esc(k.subtitle)}</span>` : ''}</span><span class="ipchev">${icon('chevdown')}</span></summary>
        <div class="ipbody">${k.mobileDescription ? `<p class="only-narrow">${esc(k.mobileDescription)}</p><p class="only-wide">${esc(k.description)}</p>` : `<p>${esc(k.description)}</p>`}${ins}${k.schedule ? scheduleHTML(k) : ''}
          ${k.url ? `<a class="btn ${k.kind === 'fitness' ? 'ghost' : 'accent'} block" style="margin-top:12px" href="${esc(k.url)}" target="_blank" rel="noopener">${esc(k.buttonText || 'Learn more')}</a>` : ''}</div></details>`; }).join('')}</section>`;
  }
  /* =================== Habit helpers (mockup on branch habit-mockup) =================== */
  // 1. A plan for when and where: which days and roughly what time. Stored as prefs.climbPlan.days = { 0..6: slot }.
  const SLOT = { morning: 'in the morning', midday: 'at midday', afterwork: 'after work', evening: 'in the evening' };
  const SLOT_LABEL = { morning: 'Morning', midday: 'Midday', afterwork: 'After work', evening: 'Evening' };
  const dow = (d) => new Date(d + 'T12:00:00').getDay();
  const climbPlan = (data) => ((data.prefs || {}).climbPlan || null);
  const planFor = (data, d) => { const p = climbPlan(data); return p && p.days ? p.days[dow(d)] || null : null; };
  const planSentence = (data, g) => { const p = climbPlan(data); if (!p || !p.days) return ''; const ds = Object.keys(p.days).map(Number).sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
    const bySlot = {}; ds.forEach(d => (bySlot[p.days[d]] = bySlot[p.days[d]] || []).push(DAYS[d]));
    const list = (a) => a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a[0];
    const parts = Object.entries(bySlot).map(([sl, dd]) => `${list(dd)} ${SLOT[sl]}`);
    return (parts.length > 1 ? parts.slice(0, -1).join(', ') + ', and ' + parts[parts.length - 1] + ',' : parts[0]) + ` at ${g.name}`; };
  const climbedOn = (data, d) => data.logs.some(l => l.date === d && E.categoryOf(l.type) === 'climbing');
  const planSkipped = (data, d) => !!(((data.prefs || {}).planSkips || {})[d]);
  function nextPlanned(c) { for (let i = 1; i <= 7; i++) { const d = E.addDays(c.t, i); const pl = planFor(c.data, d); if (pl) return `${i === 1 ? 'tomorrow' : DAYS[dow(d)]} ${SLOT[pl]}`; } return 'not set'; }
  H['quick-climb'] = (el) => { const d = el.dataset.d || today(); const L = { id: uid(), date: d, type: 'climb', createdAt: new Date().toISOString(), techniques: [], quick: true };
    S.me.update(x => { norm(x); x.logs.push(L); if (x.prefs.planSkips) delete x.prefs.planSkips[d]; }); if (d === today()) draft.quickId = L.id; const fresh = sync(true); render(); sessionCelebration(L, fresh); };
  H['quick-undo'] = () => { const id = draft.quickId; draft.quickId = null; S.me.update(x => { x.logs = x.logs.filter(l => l.id !== id); }); sync(true); render(); toast('Removed'); };
  H['plan-skip'] = (el) => { const d = el.dataset.d; S.me.update(x => { norm(x); x.prefs.planSkips = x.prefs.planSkips || {}; x.prefs.planSkips[d] = true; }); render(); if (d === today()) toast('No problem. Rest is part of the plan.'); };
  H['plan-unskip'] = (el) => { S.me.update(x => { norm(x); delete (x.prefs.planSkips || {})[el.dataset.d]; }); H['quick-climb'](el); };
  H['plan-prompt-hide'] = () => { S.me.update(x => { norm(x); x.prefs.planPromptHidden = true; }); render(); };

  // The plan editor: pick days, then a rough time for each. Shows the plan as one sentence.
  function renderClimbPlan(c) {
    const p = draft.climbPlan || (draft.climbPlan = { days: { ...((climbPlan(c.data) || {}).days || {}) } }); const order = [1, 2, 3, 4, 5, 6, 0];
    const n = Object.keys(p.days).length; const goal = (E.targetsForWeek(c.enr, c.week) || {}).activityDays || 0;
    const sentence = n ? planSentence({ prefs: { climbPlan: p } }, c.g) : '';
    const ob = draft.planOnboarding;
    return `<header class="top">${ob ? '' : back('profile', 'Back')}<div class="grow">${ob ? '<div class="muted small">Last step</div>' : ''}<h1 style="margin:0">Your climbing plan</h1></div></header>
      <p class="muted" style="margin-top:0">${ob ? 'When will you climb? People who pick their days and times are far more likely to keep showing up.' : 'Pick the days you\'ll climb and a rough time.'} You can change it any time in Profile.</p>
      <h2 class="sec">Which days?</h2>
      <div class="plandays">${order.map(d => `<button class="chip pday" data-act="cp-day" data-d="${d}" aria-pressed="${!!p.days[d]}">${DAYS[d].slice(0, 3)}</button>`).join('')}</div>
      ${n ? `<h2 class="sec">What time?</h2>${order.filter(d => p.days[d]).map(d => `<div class="pslot"><b>${DAYS[d]}</b><div class="seg">${Object.keys(SLOT_LABEL).map(sl => `<button class="segb" data-act="cp-slot" data-d="${d}" data-s="${sl}" aria-pressed="${p.days[d] === sl}">${SLOT_LABEL[sl]}</button>`).join('')}</div></div>`).join('')}
        <div class="card tint" style="margin-top:16px"><div class="tiny muted" style="letter-spacing:.08em;font-weight:800">MY PLAN</div><p style="margin:4px 0 0;font-size:19px;font-weight:600">I'll climb ${esc(sentence)}.</p>
        ${goal && n !== goal ? `<p class="small muted" style="margin:8px 0 0">That's ${plural(n, 'day')} a week. Your weekly goal is ${plural(goal, 'active day')}${n < goal ? '. Yoga and strength days count toward it too.' : ', so you have room to spare.'}</p>` : ''}</div>`
        : '<p class="small muted">Tip: two or three days a week is a great start.</p>'}
      ${n ? `<label class="row nw" style="gap:10px;margin-top:16px"><input type="checkbox" id="cp-cal" checked style="width:22px;height:22px;flex:none"> <span>Remind me: add these sessions to my phone's calendar</span></label>` : ''}
      <button class="btn accent block" style="margin-top:18px" data-act="cp-save" ${n ? '' : 'disabled'}>${ob ? 'Save and start my journey' : 'Save my plan'}</button>
      ${ob ? '<button class="btn ghost block" style="margin-top:10px" data-act="cp-skip">Skip for now</button>' : climbPlan(c.data) ? '<button class="btn ghost block" style="margin-top:10px" data-act="cp-clear">Remove my plan</button>' : ''}`;
  }
  H['cp-day'] = (el) => { const p = draft.climbPlan; const d = el.dataset.d; if (p.days[d]) delete p.days[d]; else p.days[d] = 'afterwork'; render(); };
  H['cp-slot'] = (el) => { draft.climbPlan.days[el.dataset.d] = el.dataset.s; render(); };
  H['cp-save'] = () => { const days = { ...draft.climbPlan.days }; const cal = (document.getElementById('cp-cal') || {}).checked; const ob = draft.planOnboarding;
    S.me.update(x => { norm(x); const old = x.prefs.climbPlan || {}; x.prefs.climbPlan = { days, times: old.times, setAt: today() }; }); draft.climbPlan = null; draft.planOnboarding = false;
    go(ob ? 'home' : 'profile'); window.scrollTo(0, 0); if (cal) setTimeout(() => H['plan-calendar'](), 120); else if (ob) setTimeout(() => welcomeSheet(1), 150); else toast('Plan saved'); };
  H['cp-skip'] = () => { draft.climbPlan = null; draft.planOnboarding = false; go('home'); setTimeout(() => welcomeSheet(1), 150); };
  H['cp-clear'] = () => { S.me.update(x => { norm(x); delete x.prefs.climbPlan; }); draft.climbPlan = null; toast('Plan removed'); go('profile'); };

  /* FOCUS "Plan Your Next Visit" (a combination with `planner: true`): the three questions from the Make Time to Climb lesson.
     Days and times save to the same climbing plan as Profile; the other two answers are prefs.visitPlan = { help: [], practice }. */
  const PRACTICE_BASE = ['The warm-up', 'Repeat a comfortable climb', 'Notice which moves feel easier'];
  function practiceIdeas(c) {
    const own = C.lessons.filter(l => lessonDone(c.data, l)).map(l => (l.focuses || []).map(id => C.combinations.find(x => x.id === id)).find(Boolean)).filter(x => x && !x.lessonOnly).map(x => x.title);
    return [...new Set(PRACTICE_BASE.concat(own.slice(-5)))];
  }
  function nextVisit(c) { for (let i = 0; i < 7; i++) { const d = E.addDays(c.t, i); const pl = planFor(c.data, d); if (pl && !(i === 0 && climbedOn(c.data, d)) && !planSkipped(c.data, d)) return `${i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : DAYS[dow(d)]} ${SLOT[pl]}`; } return ''; }
  function visitPlanner(c, r) {
    const saved = (c.data.prefs || {}).visitPlan; const cp = climbPlan(c.data); const order = [1, 2, 3, 4, 5, 6, 0];
    const top = `<section class="focuscard" aria-label="Today's focus"><div class="tiny" style="letter-spacing:.08em;font-weight:700;opacity:.85">${r.fromLesson ? `FROM THE LESSON: ${esc(((lessonKey(r.fromLesson) || {}).title || '').toUpperCase())}` : 'YOUR CHOSEN FOCUS'}</div>
      <h2 style="color:#fff;margin:6px 0 4px;font-size:28px">${esc(r.combo.title)}</h2><p style="margin:0">${esc(r.combo.description)}</p></section>`;
    if (saved && cp && !draft.visitEdit) {
      const nv = nextVisit(c); const item = (k, v) => `<div class="list-item" style="display:block"><div class="tiny muted" style="letter-spacing:.08em;font-weight:800">${k}</div><div style="font-size:18px;font-weight:600">${esc(v)}</div></div>`;
      return `${top}<section class="card" style="margin-top:14px" aria-label="My plan">${item('MY NEXT VISIT', nv || 'Pick a day for your next visit')}${saved.help.length ? item('TO HELP ME GET THERE', saved.help.join(', ')) : ''}${saved.practice ? item('ONE THING TO PRACTICE', saved.practice) : ''}
        <p class="small muted" style="margin:10px 0 0">I'll climb ${esc(planSentence(c.data, c.g))}. If you miss a visit, pick another time and carry on.</p></section>
        <button class="btn accent block" data-act="plan-calendar">${icon('calendar')} Put it on my calendar</button>
        <button class="btn ghost block" style="margin-top:10px" data-act="vp-edit">Change my plan</button>`;
    }
    const p = draft.climbPlan || (draft.climbPlan = { days: { ...((cp || {}).days || {}) } }); const v = draft.visit || (draft.visit = { help: [...((saved || {}).help || [])], practice: (saved || {}).practice || '' });
    const n = Object.keys(p.days).length; const chip = (act, t, on) => `<button class="chip" data-act="${act}" data-v="${esc(t)}" aria-pressed="${on}">${esc(t)}</button>`;
    return `${top}
      <h2 class="sec">1. When will I visit next?</h2><p class="small muted" style="margin-top:0">Pick two days if you can. If only one fits, start there.</p>
      <div class="plandays">${order.map(d => `<button class="chip pday" data-act="cp-day" data-d="${d}" aria-label="${DAYS[d]}" aria-pressed="${!!p.days[d]}">${DAYS[d].slice(0, 3)}</button>`).join('')}</div>
      ${order.filter(d => p.days[d]).map(d => `<div class="pslot"><b>${DAYS[d]}</b><div class="seg">${Object.keys(SLOT_LABEL).map(sl => `<button class="segb" data-act="cp-slot" data-d="${d}" data-s="${sl}" aria-pressed="${p.days[d] === sl}">${SLOT_LABEL[sl]}</button>`).join('')}</div></div>`).join('')}
      <h2 class="sec">2. What will help me get there?</h2><div class="chips">${(r.combo.helpers || []).map(t => chip('vp-help', t, v.help.includes(t))).join('')}</div>
      <h2 class="sec">3. What one thing will I practice?</h2><div class="chips">${[...new Set(practiceIdeas(c).concat(v.practice || []))].map(t => chip('vp-practice', t, v.practice === t)).join('')}</div>
      <button class="btn accent block" style="margin-top:20px" data-act="vp-save" ${n ? '' : 'disabled'}>Save my plan</button>
      <p class="tiny muted" style="margin:8px 0 0">${n ? 'These days become your weekly climbing plan. Change them any time here or in Profile.' : 'Pick at least one day to save your plan.'}</p>`;
  }
  H['vp-help'] = (el) => { const h = draft.visit.help; const i = h.indexOf(el.dataset.v); if (i < 0) h.push(el.dataset.v); else h.splice(i, 1); render(); };
  H['vp-practice'] = (el) => { draft.visit.practice = draft.visit.practice === el.dataset.v ? '' : el.dataset.v; render(); };
  H['vp-edit'] = () => { draft.visitEdit = true; draft.climbPlan = null; draft.visit = null; render(); window.scrollTo(0, 0); };
  H['vp-save'] = () => { const days = { ...draft.climbPlan.days }; const v = draft.visit;
    S.me.update(x => { norm(x); x.prefs.climbPlan = { days, times: (x.prefs.climbPlan || {}).times, setAt: today() }; x.prefs.visitPlan = { help: v.help, practice: v.practice, setAt: today() }; });
    draft.climbPlan = null; draft.visit = null; draft.visitEdit = false; render(); window.scrollTo(0, 0); toast('Plan saved'); };

  // 2. Welcome-back week: after a week that fell short, offer a light week (goal: show up once).
  function comebackCard(c) {
    const ws = c.weeks; if (c.week < 2 || ws.length < 2) return '';
    const cur = ws[ws.length - 1]; const prev = ws[ws.length - 2]; if (!prev || prev.showUp || prev.rest || c.enr.restWeeks.includes(c.week)) return '';
    const off = ((c.data.prefs || {}).comeback || {})[c.week];
    if (off === 'light') return cur.showUp ? '' : `<div class="notice comeback">${icon('sun')}<span style="flex:1"><b>Light week.</b> Your goal this week is to show up once. That's how streaks restart.</span></div>`;
    if (off === 'dismissed' || cur.stats.activityDays > 0) return '';
    const prev2 = ws[ws.length - 3]; const twoMissed = prev2 && !prev2.showUp && !prev2.rest; const goal = (cur.targets || {}).activityDays || 0;
    return `<section class="card comeback" aria-label="Welcome back"><div class="tc-eyebrow">WELCOME BACK</div>
      <div class="tc-title">${twoMissed ? "It's been a couple of busy weeks." : 'Last week got busy. That happens.'}</div>
      <p style="margin:6px 0 0">${twoMissed ? 'One visit this week gets you back in rhythm. No catching up needed.' : "Don't worry about making it up. The key is not to miss two in a row."}</p>
      <div class="row" style="gap:8px;margin-top:12px"><button class="btn accent" data-act="comeback-light">Make it a light week (1 day)</button>${goal > 1 ? `<button class="btn ghost" data-act="comeback-keep">Keep my goal of ${goal}</button>` : ''}</div></section>`;
  }
  H['comeback-light'] = () => { const c = ctx(); const t = E.targetsForWeek(c.enr, c.week) || {}; const light = { ...t, activityDays: 1, climbing: Math.min(1, t.climbing || 1), yoga: 0, strength: 0, complementary: 0 };
    S.me.update(x => { norm(x); x.prefs.comeback = x.prefs.comeback || {}; x.prefs.comeback[c.week] = 'light';
      const plans = x.enrollment.weeklyPlans; const restore = !plans.some(p => p.fromWeek === c.week + 1); plans.push({ fromWeek: c.week, targets: light, createdAt: today(), light: true });
      if (restore) plans.push({ fromWeek: c.week + 1, targets: t, createdAt: today() }); });
    sync(true); render(); toast('Light week set. Just show up once.'); };
  H['comeback-keep'] = () => { const c = ctx(); S.me.update(x => { norm(x); x.prefs.comeback = x.prefs.comeback || {}; x.prefs.comeback[c.week] = 'dismissed'; }); render(); };

  /* ---------- Quick 10 at home: on busy days, 10 minutes of mobility, strength or a lesson counts as an active day ---------- */
  H['quick-home10'] = () => { const L = { id: uid(), date: today(), type: 'home10', createdAt: new Date().toISOString(), techniques: [], quick: true };
    S.me.update(x => { x.logs.push(L); }); const fresh = sync(true); render(); sessionCelebration(L, fresh); };
  H['home10-info'] = () => sheet('Quick 10 at home', `<p>On a busy day, 10 minutes still keeps your habit going. Any of these counts as an active day:</p>
    <ul><li><a href="#drill-antagonist-circuit" data-act="close-sheet">Push and Balance Circuit</a> (one round)</li><li>Hip and shoulder mobility, or a yoga video</li><li><a href="#learn" data-act="close-sheet">A lesson</a> and a few minutes of thinking about your next climb</li></ul>
    <button class="btn accent block" data-act="quick-home10">I did a Quick 10 today</button>`);

  /* ---------- FOCUS follow-up: after a climbing day, did you try today's FOCUS? ---------- */
  function todaysFocus(c) { try { const r = E.recommendClimb(C, c.data, c.t, {}); return r && r.combo ? r.combo : null; } catch (e) { return null; } }
  function focusFollowUp(c) {
    const L = c.data.logs.find(l => l.date === c.t && E.categoryOf(l.type) === 'climbing'); if (!L || L.focusAsked) return '';
    const fx = todaysFocus(c); if (!fx) return '';
    return `<div class="tc-yday"><span>Did you try today's FOCUS, <b>${esc(fx.title)}</b>?</span><span class="row nw" style="gap:6px"><button class="btn sm" data-act="focus-yes" data-l="${L.id}" data-f="${esc(fx.id)}">Yes</button><button class="btn sm ghost" data-act="focus-no" data-l="${L.id}">Not this time</button></span></div>`;
  }
  H['focus-yes'] = (el) => { const fx = C.combinations.find(x => x.id === el.dataset.f); const techs = fx ? (fx.featuredDrills || []) : [];
    S.me.update(d => { const L = d.logs.find(l => l.id === el.dataset.l); if (L) { L.focusAsked = true; L.techniques = [...new Set([...(L.techniques || []), ...techs])]; } }); sync(true); render(); toast('Practice logged. That\'s how skills stick.'); };
  H['focus-no'] = (el) => { S.me.update(d => { const L = d.logs.find(l => l.id === el.dataset.l); if (L) L.focusAsked = true; }); render(); };

  /* ---------- Home Screen shortcut: #quicklog logs a climbing day in one tap ---------- */
  function renderQuickLog(c) {
    if (!climbedOn(c.data, c.t)) { const L = { id: uid(), date: c.t, type: 'climb', createdAt: new Date().toISOString(), techniques: [], quick: true }; S.me.update(x => { x.logs.push(L); }); draft.quickId = L.id; sync(true); setTimeout(() => toast('Climbing day logged. Nice work!'), 50); }
    else setTimeout(() => toast('Today is already logged.'), 50);
    setTimeout(() => go('home'), 0); return '';
  }
  let installEvt = null; window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; });
  H['install-app'] = async () => { if (installEvt) { installEvt.prompt(); installEvt = null; return; }
    sheet('Add ClimbCoach to your Home Screen', `<p><b>iPhone or iPad (Safari):</b> tap the Share button, then <b>Add to Home Screen</b>.</p><p><b>Android (Chrome):</b> tap the ⋮ menu, then <b>Install app</b> or <b>Add to Home screen</b>.</p>
      <p class="small muted">Then press and hold the ClimbCoach icon for shortcuts: <b>I climbed today</b> and <b>My climbing plan</b>. (Android shows shortcuts; iPhone opens the app.)</p><button class="btn block" data-act="close-sheet">Got it</button>`); };

  /* ---------- Reminders: add the climbing plan to your phone's calendar (.ics), with an alert before each session ---------- */
  const SLOT_TIME = { morning: '07:00', midday: '12:00', afterwork: '17:30', evening: '19:00' };
  const BYDAY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
  H['plan-calendar'] = () => { const c = ctx(); const p = climbPlan(c.data); if (!p) { go('climb-plan'); return; }
    const order = [1, 2, 3, 4, 5, 6, 0].filter(d => p.days[d]);
    sheet('Add reminders to your calendar', `<p class="small muted" style="margin-top:0">We'll create a repeating climbing session in your calendar for each planned day, with an alert 30 minutes before. Adjust the start times first.</p>
      ${order.map(d => `<div class="pslot"><b>${DAYS[d]} <span class="small muted">${esc(SLOT_LABEL[p.days[d]])}</span></b><input class="t" type="time" id="cal-${d}" value="${(p.times || {})[d] || SLOT_TIME[p.days[d]]}" style="width:auto;min-height:44px"></div>`).join('')}
      <label class="row nw" style="gap:10px;margin-top:12px"><input type="checkbox" id="cal-sun" checked style="width:20px;height:20px"> Sunday evening: "Plan your climbing week"</label>
      <button class="btn accent block" style="margin-top:16px" data-act="plan-calendar-go">Download calendar file</button>
      <p class="tiny muted" style="margin:8px 0 0">Opens in Apple Calendar, Google Calendar or Outlook. Email and phone notifications from the app are planned for when it runs on the live site.</p>`); };
  H['plan-calendar-go'] = () => { const c = ctx(); const p = climbPlan(c.data); const times = {};
    const pad = (n) => String(n).padStart(2, '0'); const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
    const ev = []; const next = (d) => { for (let i = 0; i < 7; i++) { const x = E.addDays(c.t, i); if (dow(x) === d) return x; } return c.t; };
    Object.keys(p.days).map(Number).forEach(d => { const tm = (document.getElementById('cal-' + d) || {}).value || SLOT_TIME[p.days[d]]; times[d] = tm; const [h, mi] = tm.split(':').map(Number);
      const day = next(d).replace(/-/g, ''); const end = new Date(2000, 0, 1, h, mi + 90);
      ev.push(['BEGIN:VEVENT', `UID:cc-plan-${d}-${uid()}@climbcoach`, `DTSTAMP:${stamp}`, `DTSTART:${day}T${pad(h)}${pad(mi)}00`, `DTEND:${day}T${pad(end.getHours())}${pad(end.getMinutes())}00`, `RRULE:FREQ=WEEKLY;BYDAY=${BYDAY[d]}`,
        `SUMMARY:Climbing at ${c.g.name}`, `DESCRIPTION:${((c.data.prefs || {}).visitPlan || {}).practice ? `One thing to practice: ${c.data.prefs.visitPlan.practice.replace(/([\\;,])/g, '\\$1')}. ` : ''}Open ClimbCoach to see today's FOCUS.`, 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Climbing soon', 'TRIGGER:-PT30M', 'END:VALARM', 'END:VEVENT'].join('\r\n')); });
    if ((document.getElementById('cal-sun') || {}).checked) { const day = next(0).replace(/-/g, ''); ev.push(['BEGIN:VEVENT', `UID:cc-weekly-${uid()}@climbcoach`, `DTSTAMP:${stamp}`, `DTSTART:${day}T180000`, `DTEND:${day}T181500`, 'RRULE:FREQ=WEEKLY;BYDAY=SU', 'SUMMARY:Plan your climbing week', 'DESCRIPTION:Check your ClimbCoach plan for the week ahead.', 'END:VEVENT'].join('\r\n')); }
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ClimbCoach//Climbing plan//EN', 'CALSCALE:GREGORIAN', ...ev, 'END:VCALENDAR'].join('\r\n') + '\r\n';
    S.me.update(x => { norm(x); x.prefs.climbPlan.times = times; x.prefs.calendarAddedAt = today(); });
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })); a.download = 'climbcoach-plan.ics'; document.body.appendChild(a); a.click(); a.remove();
    closeSheet(); toast('Calendar file ready. Open it to add your reminders.'); render(); };

  /* ---------- Climbing buddy: see each other's week and send a cheer ---------- */
  const CHEERS = ['Nice work!', 'See you on the wall!', "You've got this!", 'Proud of you!'];
  function cheersAndInvites() {
    let out = ''; try {
      S.buddies.cheers().forEach(ch => { out += `<div class="notice cheer">${icon('star')}<span style="flex:1"><b>${esc(ch.fromName)}</b> sent you a cheer: “${esc(ch.text)}”</span><button class="link tiny" data-act="cheer-seen" data-id="${ch.id}">Thanks</button></div>`; });
      S.buddies.incoming().forEach(r => { out += `<div class="notice">${icon('user')}<span style="flex:1"><b>${esc(r.firstName)}</b> wants to be your climbing buddy. You'd see each other's active days and weekly goal.</span><span class="row nw" style="gap:6px"><button class="btn sm" data-act="buddy-accept" data-id="${r.linkId}">Accept</button><button class="link tiny" data-act="buddy-decline" data-id="${r.linkId}">No thanks</button></span></div>`; });
    } catch (e) { /* signed out */ }
    return out;
  }
  function buddyDots(b, t) { return `<span class="bdots" aria-hidden="true">${Array.from({ length: 7 }, (_, i) => { const d = E.addDays(t, i - 6); return `<i class="${b.activeDays.includes(d) ? 'on' : ''}"></i>`; }).join('')}</span>`; }
  function buddyHome(c) {
    const list = S.buddies.list(); if (!list.length) return '';
    return `<section class="block" aria-label="Climbing buddies"><div class="row sb"><h2 class="sec" style="margin:0">Climbing ${list.length > 1 ? 'buddies' : 'buddy'}</h2><a class="small" href="#buddy">Manage</a></div>
      ${list.map(b => `<div class="card buddy"><div class="row nw" style="gap:12px"><span class="bav">${esc(b.firstName[0])}</span><div style="flex:1;min-width:0"><b>${esc(b.firstName)}</b><div class="small muted">${b.goal ? `${Math.min(b.thisWeek, b.goal)} of ${b.goal} active days this week` : `${plural(b.thisWeek, 'active day')} this week`}</div>${buddyDots(b, c.t)}</div>
        <button class="btn sm" data-act="cheer-open" data-id="${b.id}" data-n="${esc(b.firstName)}">Cheer</button></div></div>`).join('')}</section>`;
  }
  function renderBuddy(c) {
    const list = S.buddies.list(); const out = S.buddies.outgoing();
    return `<header class="top">${back('profile', 'Back')}<div class="grow"><h1 style="margin:0">Climbing buddy</h1></div></header>
      <p class="muted" style="margin-top:0">Climbing with a friend is one of the best ways to keep showing up. Buddies see each other's first name, active days for the last two weeks and weekly goal. Nothing else is shared, and either of you can stop at any time.</p>
      ${list.map(b => `<div class="card buddy"><div class="row nw" style="gap:12px"><span class="bav">${esc(b.firstName[0])}</span><div style="flex:1"><b>${esc(b.firstName)}</b>${buddyDots(b, c.t)}</div><button class="btn ghost sm" data-act="buddy-remove" data-id="${b.linkId}" data-n="${esc(b.firstName)}">Remove</button></div></div>`).join('')}
      ${out.map(o => `<p class="small muted">Invite sent to ${esc(o.email)}. Waiting for them to accept.</p>`).join('')}
      ${list.length + out.length < 3 ? `<section class="card"><h2 style="margin-top:0">Invite a buddy</h2><label class="f" for="buddy-email" style="margin-top:0">Their email (the one they use for ClimbCoach)</label><input class="t" id="buddy-email" type="email" autocomplete="off" placeholder="friend@example.com"><button class="btn accent block" style="margin-top:12px" data-act="buddy-invite">Send invite</button><p class="tiny muted" style="margin:8px 0 0">Demo: try ray@demo.ugclimbing.com.</p></section>` : '<p class="small muted">You can have up to 3 buddies.</p>'}`;
  }
  H['buddy-invite'] = () => { const e = ($('#buddy-email') || {}).value || ''; if (!/^\S+@\S+\.\S+$/.test(e.trim())) { toast('Enter an email address'); return; } const m = S.buddies.invite(e); render(); toast(m); };
  H['buddy-accept'] = (el) => { S.buddies.respond(el.dataset.id, true); render(); toast('You\'re climbing buddies now!'); };
  H['buddy-decline'] = (el) => { S.buddies.respond(el.dataset.id, false); render(); };
  H['buddy-remove'] = (el) => UI.confirmDialog(`Stop being buddies with ${el.dataset.n}?`, 'You\'ll stop seeing each other\'s activity. You can invite each other again later.', 'Remove', () => { S.buddies.remove(el.dataset.id); render(); }, true);
  H['cheer-open'] = (el) => sheet(`Cheer on ${el.dataset.n}`, `<div class="chips" style="flex-direction:column;align-items:stretch">${CHEERS.map(t => `<button class="chip" data-act="cheer-send" data-id="${el.dataset.id}" data-t="${esc(t)}">${esc(t)}</button>`).join('')}</div>`);
  H['cheer-send'] = (el) => { S.buddies.cheer(el.dataset.id, el.dataset.t); closeSheet(); toast('Cheer sent!'); };
  H['cheer-seen'] = (el) => { S.buddies.seen(el.dataset.id); render(); };

  /* ---------- Share card: a picture of your progress to post or send ---------- */
  // Share picture (1080×1350): ClimbCoach logo, what they're working on and doing, then the crag's logo.
  const loadImg = (src) => new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
  H['share-card'] = async () => {
    const c = ctx(); const st = E.consistency(C, c.data, c.t); const w = curWeek(c); const t = w.targets || E.targetsForWeek(c.enr, c.week);
    const climbN = new Set(c.data.logs.filter(l => E.CLIMB.includes(l.type)).map(l => l.date)).size;
    const lessons = C.lessons.concat(C.trackLessons || []).filter(l => lessonDone(c.data, l)).length;
    let r = null; try { r = climbRec(c); } catch (e) { /* no focus today */ }
    const combo = r && r.combo; const techs = combo ? (combo.featuredDrills || []).map(id => (C.drills.find(d => d.id === id) || {}).title).filter(Boolean) : [];
    const lastL = E.learningHistory(C, c.data).slice(-1).map(h => lessonById(h.lessonId)).filter(Boolean)[0];
    const [ccLogo, gymLogo] = await Promise.all([loadImg('assets/climbcoach-logo-dark-bg.svg'), c.g.branding && c.g.branding.logoOnDark ? loadImg(c.g.branding.logoOnDark) : null]);
    const W = 1080, Hh = 1350; const cv = document.createElement('canvas'); cv.width = W; cv.height = Hh; const x = cv.getContext('2d');
    const g = x.createLinearGradient(0, 0, 0, Hh); g.addColorStop(0, '#0B5062'); g.addColorStop(1, '#033443'); x.fillStyle = '#071a20'; x.fillRect(0, 0, W, Hh); x.fillStyle = g; x.beginPath(); x.roundRect(36, 36, W - 72, Hh - 72, 36); x.fill();
    const font = (wt, sz) => `${wt} ${sz}px Inter, system-ui, sans-serif`; const center = (txt, y, f, col) => { x.font = f; x.fillStyle = col; x.textAlign = 'center'; x.fillText(txt, W / 2, y); };
    const fit = (txt, maxW, wt, sz) => { let s = sz; x.font = font(wt, s); while (x.measureText(txt).width > maxW && s > 24) { s -= 2; x.font = font(wt, s); } return font(wt, s); };
    // ClimbCoach logo
    if (ccLogo) { const lw = 440, lh = lw * 117 / 537; x.drawImage(ccLogo, (W - lw) / 2, 92, lw, lh); } else center('ClimbCoach', 160, font(800, 60), '#DB6F1F');
    // Who and where in the journey
    center(`${c.profile.firstName}'s climbing journey`, 290, font(700, 40), '#ECAA20');
    center(c.done ? '90-day journey complete' : `Day ${Math.max(c.day, 0)} of 90`, 372, font(800, 84), '#ffffff');
    // Now working on: today's FOCUS (or the latest lesson)
    const boxY = 430, boxH = 330; x.fillStyle = 'rgba(255,255,255,.08)'; x.beginPath(); x.roundRect(96, boxY, W - 192, boxH, 30); x.fill();
    x.fillStyle = '#DB6F1F'; x.beginPath(); x.roundRect(96, boxY, 12, boxH, [30, 0, 0, 30]); x.fill();
    center('NOW WORKING ON', boxY + 66, font(800, 28), '#b5cdd3');
    const title = combo ? combo.title : lastL ? lastL.title : 'Showing up and having fun';
    center(title, boxY + 146, fit(title, W - 280, 800, 60), '#ffffff');
    const sub = techs.length ? techs.join(' + ') : lastL && combo ? `From the lesson: ${lastL.title}` : 'One climb at a time';
    center(sub, boxY + 212, fit(sub, W - 280, 600, 36), '#ECAA20');
    if (lastL && combo) { const ll = `Latest lesson: ${lastL.title}`; center(ll, boxY + 274, fit(ll, W - 280, 500, 28), '#b5cdd3'); }
    // This week: a count and a bar only. Never which days they climb (privacy).
    const wkY = 850; const doneN = Math.min(w.stats.activityDays, t.activityDays);
    center(`THIS WEEK · ${doneN} OF ${t.activityDays} ACTIVE ${t.activityDays === 1 ? 'DAY' : 'DAYS'}`, wkY, font(800, 28), '#b5cdd3');
    const bw = 620, bx = (W - bw) / 2, by = wkY + 34; x.fillStyle = 'rgba(255,255,255,.10)'; x.beginPath(); x.roundRect(bx, by, bw, 26, 13); x.fill();
    if (doneN) { x.fillStyle = '#DB6F1F'; x.beginPath(); x.roundRect(bx, by, Math.max(26, bw * doneN / t.activityDays), 26, 13); x.fill(); }
    // Three numbers
    const stats = [[st.current >= 1 ? st.current : st.lifetime, st.current >= 1 ? 'week streak' : 'consistent weeks'], [climbN, climbN === 1 ? 'climbing day' : 'climbing days'], [lessons, lessons === 1 ? 'lesson' : 'lessons']];
    stats.forEach(([n, l], i) => { const cx = W / 2 + (i - 1) * 300; center('', 0, font(800, 10), '#fff'); x.textAlign = 'center'; x.fillStyle = '#ffffff'; x.font = font(800, 72); x.fillText(String(n), cx, 1068); x.fillStyle = '#b5cdd3'; x.font = font(600, 28); x.fillText(l, cx, 1108); });
    // Come climb with me
    center('Come climb with me at:', 1172, font(700, 32), '#ffffff');
    if (gymLogo) { const lw = 460, lh = lw * gymLogo.height / gymLogo.width; x.drawImage(gymLogo, (W - lw) / 2, 1196, lw, lh); }
    else center(c.g.fullName || c.g.name, 1236, font(800, 44), '#ECAA20');
    const blob = await new Promise(r => cv.toBlob(r, 'image/png')); const file = new File([blob], 'my-climbing-journey.png', { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: 'My climbing journey' }); return; } catch (e) { /* cancelled */ } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; document.body.appendChild(a); a.click(); a.remove(); toast('Picture saved'); };

  function renderHome(c) {
    const a = E.nextAction(C, c.data, c.t);
    const notice = a && a.id === 'paused' ? `<div class="notice">${icon('pause')}<span style="flex:1">Your journey is paused. Everything is safe.</span><button class="btn sm" data-act="resume">Resume</button></div>`
      : a && a.id === 'welcomeBack' ? `<div class="notice">${icon('return')}<span style="flex:1">${esc(msg('returnAfterBreak', c.day))}</span><button class="btn sm ghost" data-act="welcome-back">Restart gently</button></div>`
      : a && ['recovery', 'onBreak', 'rest'].includes(a.id) ? nbaCard(c, a) : '';
    const recapReady = a && a.id === 'checkin' ? `<div class="notice" style="margin-top:18px">${icon('calendar')}<span style="flex:1">Your Week ${a.week} recap is ready.</span><button class="btn sm ghost" data-act="recap" data-w="${a.week}">View</button></div>` : '';
    const comeback = !notice && !(a && a.id === 'paused') ? comebackCard(c) : '';
    const social = cheersAndInvites();
    return `<h1 class="homehead" aria-label="This week: ${esc(c.g.name)}, Week ${c.week}">This week: ${esc(c.g.name)}<span class="dsep" aria-hidden="true"></span>Week ${c.week}</h1>
      ${notice}${comeback}${social}
      <section aria-label="This week">${weekCards(c)}</section>
      ${secWeek(c)}
      ${buddyHome(c)}
      ${recapReady}
      ${secRecap(c)}
      ${inPersonCards(c)}`;
  }
  H['goto-climb'] = () => go('focus');

  /* =================== SHOW UP: personal activity dashboard =================== */
  // SHOW UP: three big choices, when, optional feel and pride, one Save. Nothing else.
  const QUICK = [['climbing', 'Climbing', 'peak', 'var(--climb)', 'climb'], ['yoga', 'Yoga', 'lotus', 'var(--yoga)', 'yoga'], ['strength', 'Strength', 'dumbbell', 'var(--strength)', 'strength']];
  const FEELS = [['tough', 'Tough'], ['off', 'Off Day'], ['good', 'Good'], ['great', 'Great'], ['amazing', 'Amazing']];
  const feelLabel = (v) => (FEELS.find(f => f[0] === v) || [, ''])[1];
  const typeIcon = (t) => { const k = E.categoryOf(t); return k === 'climbing' ? 'peak' : k === 'yoga' ? 'lotus' : k === 'strength' ? 'dumbbell' : 'plus'; };
  const catColor = (t) => { const k = E.categoryOf(t); return k ? QUICK.find(q => q[0] === k)[3] : 'var(--soft)'; };
  function ql() { draft.ql = draft.ql || { types: [], date: today() }; return draft.ql; }
  function readQL() {
    const q = ql(); const v = (id) => { const e = document.getElementById(id); return e ? e.value : undefined; };
    if (v('ql-date')) q.date = v('ql-date'); if (v('ql-note') !== undefined) q.note = v('ql-note');
    const fxb = document.getElementById('ql-fx'); if (fxb) { q.fxDone = fxb.checked; q.fxId = fxb.dataset.f; }
  }
  function renderShowUp(c) {
    const q = ql(); const t = today(); const climb = q.types.includes('climbing');
    const kind = (c.data.answers.activities || []).includes('boulder') && !(c.data.answers.activities || []).includes('rope') ? 'boulder' : 'rope';
    return `<header class="top"><div class="grow"><h1 style="margin:0">Show Up</h1></div></header>
      <div class="row nw sb" style="align-items:flex-start;gap:12px;margin:4px 0 10px"><div><h2 class="sec" style="margin:0">What did you do?</h2><p class="small muted" style="margin:2px 0 0">Choose one or more.</p></div>
        <label class="datepick" title="Change the date"><span class="dp-label">${icon('calendar')}${q.date === t ? 'TODAY' : esc(weekday(q.date).slice(0, 3) + ', ' + fmtDate(q.date))}</span><input type="date" id="ql-date" value="${esc(q.date)}" min="${E.addDays(t, -365)}" max="${t}" aria-label="Date: ${q.date === t ? 'today' : esc(weekday(q.date) + ', ' + fmtDate(q.date, true))}. Tap to change."></label></div>
      <div class="bigpick">${QUICK.map(([v, l, , col]) => { const on = q.types.includes(v); return `<button class="bigbtn" data-act="ql-type" data-v="${v}" aria-pressed="${on}" style="--c:${col};--ci:${v === 'yoga' ? 'var(--yogaInk)' : v === 'strength' ? 'var(--accentInk)' : 'var(--brandInk)'};--on:${v === 'yoga' ? '#1a1a1a' : '#fff'}">${tile(v, 52)}<span class="biglabel">${l}</span><span class="bigcheck" aria-hidden="true">${on ? icon('check') : ''}</span></button>`; }).join('')}</div>
      <p id="ql-err" class="small" role="alert" style="color:var(--accentInk);min-height:1.2em;margin:10px 0 4px"></p>
      <button class="btn accent block" style="min-height:58px;font-size:18px" data-act="ql-save" ${q.types.length ? '' : 'disabled'}>Save Activity</button>
      <p class="small" style="text-align:center;margin:18px 0 0"><a href="#activities">Review or edit past activities</a></p>`;
  }
  const reQL = () => { readQL(); render(); };
  H['ql-type'] = (el) => { readQL(); const q = ql(); const v = el.dataset.v; q.types = q.types.includes(v) ? q.types.filter(x => x !== v) : [...q.types, v]; render(); };
  H['ql-today'] = () => { readQL(); ql().date = today(); render(); };
  document.addEventListener('change', (e) => { if (e.target.id === 'ql-date') reQL(); });
  H['ql-save'] = () => {
    readQL(); const q = ql(); const t = today(); const err = $('#ql-err');
    if (!q.types.length) { err.textContent = 'Choose at least one activity.'; return; }
    if (!q.date || q.date > t || q.date < E.addDays(t, -365)) { err.textContent = 'Choose a date within the past year, not in the future.'; return; }
    const now = new Date().toISOString(); const map = { climbing: 'climb', yoga: 'yoga', strength: 'strength', home10: 'home10' };
    const fxTech = q.fxDone && q.types.includes('climbing') ? ((C.combinations.find(x => x.id === q.fxId) || {}).featuredDrills || []) : [];
    const logs = q.types.map((k, i) => {
      const L = { id: uid(), date: q.date, type: map[k], createdAt: now, techniques: k === 'climbing' ? [...fxTech] : [] }; if (k === 'climbing' && q.fxDone) L.focusAsked = true; if (q.feel) L.feel = q.feel; const note = (q.note || '').trim(); if (note && i === 0) L.accomplishment = note;
      return L; });
    S.me.update(d => { d.logs.push(...logs); });
    // Smooth flow: SHOW UP → today's lesson (LEARN) → its FOCUS. Everything else stays one tap away.
    draft.ql = null; const fresh = sync(true); go('learn-next'); window.scrollTo(0, 0);
    sessionCelebration(logs[0], fresh);
  };

  /* ---------- Manage Activities (from Profile) ---------- */
  function renderActivities(c) {
    const logs = [...c.data.logs].sort((a, b) => a.date === b.date ? (a.createdAt < b.createdAt ? 1 : -1) : a.date < b.date ? 1 : -1);
    const shown = logs.slice(0, draft.allLogs ? 1000 : 30);
    const groups = []; for (const l of shown) { const key = l.date.slice(0, 7); let g = groups.find(x => x.key === key); if (!g) groups.push(g = { key, items: [] }); g.items.push(l); }
    const mname = (k) => new Date(k + '-01T12:00:00').toLocaleString('en-US', { month: 'long', year: 'numeric' });
    return `<header class="top">${back('progress', 'Back')}<div class="grow"><h1 style="margin:0">Activity history</h1><div class="small muted">${plural(logs.length, 'activity', 'activities')} logged</div></div></header>
      <p class="small muted" style="margin-top:0">Tap an activity to change its category, date or notes, or to delete it. Your weeks, streaks and awards update automatically.</p>
      ${!logs.length ? `<div class="card" style="text-align:center"><h3>Nothing logged yet</h3><a class="btn" href="#showup">Log an activity</a></div>` : ''}
      ${groups.map(g => `<section class="block"><h2 class="sec">${esc(mname(g.key))}</h2>${g.items.map(l => `<button class="list-item rowbtn" data-act="log-edit" data-id="${esc(l.id)}">${E.categoryOf(l.type) ? tile(E.categoryOf(l.type), 40) : `<span class="dotc lg" style="background:${catColor(l.type)}">${icon(typeIcon(l.type))}</span>`}<span style="flex:1;min-width:0"><b>${esc(typeLabel(l.type))}</b><span class="small muted" style="display:block">${[esc(weekday(l.date) + ' ' + fmtDate(l.date)), l.feel ? esc(feelLabel(l.feel)) : '', l.accomplishment ? '“' + esc(l.accomplishment) + '”' : ''].filter(Boolean).join(' · ')}</span></span>${icon('edit')}</button>`).join('')}</section>`).join('')}
      ${logs.length > 30 ? `<button class="link" data-act="all-logs">${draft.allLogs ? 'Show fewer' : `Show all ${logs.length}`}</button>` : ''}`;
  }
  H['all-logs'] = () => { draft.allLogs = !draft.allLogs; render(); };

  /* =================== LEARN: your next lesson, then your learning journey by week =================== */
  // LEARN holds lessons only. Articles are reached from the lessons they support ("Go deeper"); drills, focuses,
  // warm-ups and exercise articles live in FOCUS. Every lesson is open: the order is a recommendation, never a gate.
  const ARTICLE_CATS = { concepts: 'Climbing concepts', terrain: 'Terrain', recovery: 'Recovery', fitness: 'Strength and mobility' };
  const FOCUS_ARTICLE_CATS = ['fitness'];
  const LSTATUS = { completed: ['Completed', 'ok'], 'in-progress': ['In Progress', 'prog'], 'not-started': ['Not Started', 'none'], rec: ['Recommended Next', 'ac'] };
  function lessonRow(c, l, rl) {
    const s = E.lessonStatus(c.data, l.id); const rec = rl && rl.lessonId === l.id; const [label, cls] = LSTATUS[rec && s !== 'completed' ? 'rec' : s];
    return `<a class="lrow ${s}" href="${lhref(l)}"><span class="lnum" aria-hidden="true">${s === 'completed' ? icon('check') : s === 'in-progress' ? icon('clock') : l.order || 1}</span><span style="flex:1;min-width:0"><b>${esc(l.title)}</b><span class="row" style="gap:6px;margin-top:4px"><span class="lpill ${cls}">${label}</span><span class="tiny muted">${l.readTime} min</span></span></span>${icon('next')}</a>`;
  }
  // LEARN goes straight to the climber's next lesson; the full list (searchable) is one tap away.
  document.addEventListener('input', (e) => { const id = e.target.id; if (id !== 'learn-q' && id !== 'focus-q') return; draft[id === 'learn-q' ? 'learnQ' : 'focusQ'] = e.target.value; const pos = e.target.selectionStart; render(); const el = document.getElementById(id); if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch (x) { /* ignore */ } } });
  function renderLearnNext(c) { const rl = E.recommendedLesson(C, c.data); return rl && lessonById(rl.lessonId) ? renderLesson(c, rl.lessonId) : renderLearn(c); }
  function learnSearch(c, q) {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean); const hit = (...f) => { const t = f.join(' ').toLowerCase(); return words.every(w => t.includes(w)); };
    const rank = (x) => (words.every(w => x.title.toLowerCase().includes(w)) ? 0 : words.every(w => String(x.summary || x.keyMessage || '').toLowerCase().includes(w)) ? 1 : 2);
    const ls = C.lessons.concat(C.trackLessons || []).filter(l => hit(l.title, l.summary, l.keyMessage, MD.boulderFilter(l.body))).map((l, i) => [rank(l), i, l]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]);
    const arts = C.library.filter(a => hit(a.title, a.summary || '', MD.boulderFilter(a.body)));
    return `<p class="small muted">${plural(ls.length + arts.length, 'result')} for “${esc(q)}”</p>
      ${ls.map(l => `<a class="list-item rowbtn" href="${lhref(l)}"><span style="flex:1"><b>${esc(l.title)}</b><span class="small muted" style="display:block">${esc(l.summary || '')}</span><span class="tiny muted">${esc(lessonPlace(l))}${lessonDone(c.data, l) ? ' · Completed' : ''}</span></span>${icon('next')}</a>`).join('')}
      ${arts.map(a => `<a class="list-item rowbtn" href="#article-${esc(a.id)}"><span style="flex:1"><b>${esc(a.title)}</b><span class="tiny muted" style="display:block">Article</span></span>${icon('next')}</a>`).join('')}
      ${!ls.length && !arts.length ? '<p class="muted">No lessons match. Try a shorter word, like “feet” or “grip”.</p>' : ''}`;
  }
  function renderLearn(c) {
    const rl = E.recommendedLesson(C, c.data); const rlL = rl ? lessonById(rl.lessonId) : null; const all = E.lessonList(C); const doneN = all.filter(l => lessonDone(c.data, l)).length;
    const view = draft.learnView || 'curriculum'; const open = draft.learnOpen || {}; const fv = favs(c.data);
    const saved = [...fv].map(k => { const [kind, id] = k.split(':'); if (kind === 'lesson') { const l = lessonById(id); return l && { href: lhref(l), title: l.title, tag: `${lessonPlace(l)} lesson` }; } if (kind === 'article') { const a = C.library.find(z => z.id === id); return a && { href: '#article-' + a.id, title: a.title, tag: ARTICLE_CATS[a.category] || 'Article' }; } return null; }).filter(Boolean);
    const weeks = C.program.weeks.map(w => ({ w: w.week, ls: E.weekLessons(C, w.week) })).filter(x => x.ls.length);
    const lq = (draft.learnQ || '').trim();
    const searchBox = `<div class="searchbox"><label class="sr" for="learn-q">Search lessons</label><input class="t" id="learn-q" type="search" placeholder="Search all lessons" value="${esc(draft.learnQ || '')}" autocomplete="off"></div>`;
    if (lq) return `<header class="top"><div class="grow"><h1 style="margin:0">Learn</h1></div></header>${searchBox}${learnSearch(c, lq)}`;
    return `<header class="top"><div class="grow"><h1 style="margin:0">Learn</h1><div class="muted small">${doneN} of ${plural(all.length, 'lesson')} completed</div></div></header>
      ${searchBox}
      ${rlL ? `<section class="card brand" aria-label="Your next lesson"><div class="tiny" style="letter-spacing:.08em;font-weight:800;opacity:.85">YOUR NEXT LESSON</div><div class="small" style="opacity:.85;margin-top:4px">Week ${rlL.week}${E.weekLessons(C, rlL.week).length > 1 ? ` · Lesson ${rlL.order} of ${E.weekLessons(C, rlL.week).length}` : ''} · ${rlL.readTime} min read${rl.status === 'in-progress' ? ' · In progress' : ''}</div><h2 style="color:#fff;margin:6px 0">${esc(rlL.title)}</h2><p style="margin:0 0 14px">${esc(rlL.summary)}</p><a class="btn light" href="${lhref(rlL)}">${rl.status === 'in-progress' ? 'Continue lesson' : 'Start lesson'}</a></section>`
        : `<section class="card brand"><div class="tiny" style="letter-spacing:.08em;font-weight:800;opacity:.85">YOUR NEXT LESSON</div><h2 style="color:#fff;margin:6px 0">You've completed every lesson</h2><p>Reading is just the start. Keep turning knowledge into skill in FOCUS, and revisit any lesson below.</p><a class="btn light" href="#focus" data-act="home-focus">Find a focus</a></section>`}
      <section aria-label="Your learning journey"><div class="row sb" style="margin:22px 0 8px"><h2 style="margin:0">Your Learning Journey</h2><button class="link small" data-act="learn-view" data-v="${view === 'history' ? 'curriculum' : 'history'}">${view === 'history' ? 'Show by week' : 'Order I completed them'}</button></div>
        ${view === 'curriculum' ? weeks.map(({ w, ls }) => { const d = ls.filter(l => lessonDone(c.data, l)).length; const isNext = rl && ls.some(l => l.id === rl.lessonId); const isOpen = open[w] !== undefined ? open[w] : isNext;
          return `<details class="wkgroup ${d === ls.length ? 'done' : ''}" data-w="${w}" ${isOpen ? 'open' : ''}><summary><span class="wkbadge ${d === ls.length ? 'done' : isNext ? 'next' : ''}" aria-hidden="true">${d === ls.length ? icon('check') : w}</span><span style="flex:1;min-width:0"><b>Week ${w} — ${esc(wkTitle(w))}</b><span class="small muted" style="display:block">${d} of ${ls.length} completed${isNext ? ' · <span style="color:var(--accentInk);font-weight:700">Up next</span>' : ''}</span></span><span class="ipchev">${icon('chevdown')}</span></summary>
            <div class="wkbody">${ls.map(l => lessonRow(c, l, rl)).join('')}</div></details>`; }).join('')
          : (() => { const h = E.learningHistory(C, c.data); return h.length ? h.map((x, i) => { const l = lessonById(x.lessonId); if (!l) return ''; return `<a class="lrow completed" href="${lhref(l)}"><span class="lnum">${i + 1}</span><span style="flex:1"><b>${esc(l.title)}</b><span class="small muted" style="display:block">Completed ${esc(fmtDate(x.completedAt, true))} · ${esc(lessonPlace(l))}</span></span>${icon('next')}</a>`; }).join('') : '<p class="muted">Lessons you complete will appear here in the order you finished them.</p>'; })()}
        <p class="tiny muted" style="margin-top:10px">Every lesson is open. The order is a recommendation, not a requirement, and your 90-day timeline doesn't limit what you can read.</p></section>
      ${view === 'curriculum' ? (C.tracks || []).filter(t => t.lessons.length).map(t => { const tl = t.lessons; const td = tl.filter(l => lessonDone(c.data, l)).length; const units = t.weeks.map(w => ({ w: w.week, title: w.title, ls: tl.filter(l => l.week === w.week) })).filter(x => x.ls.length);
        return `<section class="block" aria-label="${esc(t.title)}"><div style="margin:22px 0 8px"><div class="tiny muted" style="letter-spacing:.08em;font-weight:800">${esc((t.levelLabel || t.level || '').toUpperCase())}</div><h2 style="margin:2px 0">${esc(t.title)}</h2><div class="small muted">${esc(t.tagline || '')}${t.tagline ? ' · ' : ''}${td} of ${plural(tl.length, 'lesson')} completed</div></div>
          ${units.map(({ w, title, ls }) => { const d = ls.filter(l => lessonDone(c.data, l)).length; const key = t.id + ':' + w;
            return `<details class="wkgroup ${d === ls.length ? 'done' : ''}" data-w="${esc(key)}" ${open[key] ? 'open' : ''}><summary><span class="wkbadge ${d === ls.length ? 'done' : ''}" aria-hidden="true">${d === ls.length ? icon('check') : w}</span><span style="flex:1;min-width:0"><b>${esc(t.unitLabel || 'Unit')} ${w} — ${esc(title || '')}</b><span class="small muted" style="display:block">${d} of ${ls.length} completed</span></span><span class="ipchev">${icon('chevdown')}</span></summary>
            <div class="wkbody">${ls.map(l => lessonRow(c, l, rl)).join('')}</div></details>`; }).join('')}</section>`; }).join('') : ''}
      ${saved.length ? `<section class="block" aria-label="Saved"><h2 class="sec">Saved for later</h2>${saved.map(x => `<a class="lrow" href="${x.href}"><span style="flex:1;min-width:0"><span class="tiny muted" style="display:block">${esc(x.tag)}</span><b>${esc(x.title)}</b></span>${icon('next')}</a>`).join('')}</section>` : ''}
      <p class="tiny muted" style="margin-top:16px">Looking for drills, warm-ups or something to practice? Those are in <a href="#focus" data-act="home-focus">FOCUS</a>.</p>`;
  }
  H['learn-view'] = (el) => { draft.learnView = el.dataset.v; render(); };
  document.addEventListener('toggle', (e) => { const t = e.target; if (t.classList && t.classList.contains('wkgroup')) { draft.learnOpen = draft.learnOpen || {}; draft.learnOpen[t.dataset.w] = t.open; } }, true);
  function drillLinks(ids) { return ids.map(id => C.drills.find(d => d.id === id)).filter(Boolean).map(d => `<a class="chip" href="#drill-${d.id}" style="text-decoration:none">${esc(d.title)}</a>`).join(''); }
  function renderDrill(c, id) {
    const d = C.drills.find(x => x.id === id); if (!d) return `${header(c, 'Not found')}<p>That drill couldn't be found.</p>`;
    const lessons = C.lessons.filter(l => (l.relatedDrills || []).includes(d.id) || (d.introducedInLessons || []).includes('week-' + String(l.week).padStart(2, '0')));
    const combos = C.combinations.filter(x => (x.featuredDrills || []).includes(d.id));
    const fam = E.familiarDrills(C, c.data).has(d.id);
    return `<header class="top">${back('drills', 'Back')}<div class="grow"><div class="muted small">FOCUS · Technique drill</div></div>${star(c.data, 'drill:' + d.id, d.title)}</header>
      <article class="lesson"><h1>${esc(d.title)}</h1><div class="row" style="gap:6px;margin-bottom:12px">${(d.primarySkills || []).map(s => `<span class="pill">${esc(s.replace('-', ' '))}</span>`).join('')}<span class="pill ${d.physicalDemand === 'low' ? 'ok' : 'warn'}">${d.physicalDemand === 'low' ? 'Low demand' : d.physicalDemand === 'moderate' ? 'Moderate demand' : 'Adjustable demand'}</span>${d.reviewStatus !== 'published' ? `<span class="pill warn">${esc(d.reviewStatus)}</span>` : ''}</div>
        ${media(d)}${MD.render(d.body)}
        ${lessons.length ? `<p class="small">${fam ? 'You met this in' : 'Introduced in'} ${lessons.map(l => `<a href="${lhref(l)}">${esc(lessonPlace(l))}: ${esc(l.title)}</a>`).join(', ')}.</p>` : ''}
        ${(d.compatibleDrills || []).length ? `<h3>Combines well with</h3><div class="chips">${drillLinks(d.compatibleDrills)}</div>` : ''}
        ${combos.length ? `<h3>Focuses that feature it</h3><div class="chips">${combos.map(x => `<a class="chip" href="#combo-${x.id}" style="text-decoration:none">${esc(x.title)}</a>`).join('')}</div>` : ''}
        <button class="btn accent block" style="margin-top:18px" data-act="climb-drill" data-id="${esc(d.id)}">Make this my FOCUS</button>
        <p class="small" style="margin:12px 0 0">${icon('help')} Questions about this drill? <button class="link small" data-act="coach-open" data-kind="drill" data-id="${esc(d.id)}" data-title="${esc(d.title)}">Ask a Coach</button></p>
        <p class="tiny muted" style="margin-top:12px">Practice where you've been shown how by {{place}} staff. This drill doesn't replace orientation or in-person instruction.</p></article>`;
  }
  function renderCombo(c, id) {
    const x = C.combinations.find(z => z.id === id); if (!x) return `${header(c, 'Not found')}<p>That focus couldn't be found.</p>`;
    return `<header class="top">${back('focuses', 'Back')}<div class="grow"><div class="muted small">FOCUS</div></div>${star(c.data, 'combo:' + x.id, x.title)}</header>
      <h1>${esc(x.title)}</h1><p>${esc(x.description)}</p>${x.goal ? `<div class="goalbox" style="border:1px solid var(--line);margin-bottom:12px"><div class="tiny" style="letter-spacing:.08em;font-weight:700;color:var(--accentInk)">GOAL</div><p style="margin:4px 0 0">${esc(x.goal)}</p></div>` : ''}
      ${(x.featuredDrills || []).length ? `<h3>Featured techniques</h3>${x.featuredDrills.map(id2 => C.drills.find(d => d.id === id2)).filter(Boolean).map(d => `<a class="wk" href="#drill-${d.id}" style="text-decoration:none"><span style="flex:1"><b>${esc(d.title)}</b><span class="small muted" style="display:block">${esc(d.summary)}</span></span>${icon('next')}</a>`).join('')}` : ''}
      ${(x.supportingDrills || []).length ? `<h3>Supporting cue</h3><div class="chips">${drillLinks(x.supportingDrills)}</div>` : ''}
      <p class="small muted">${x.preferredDiscipline === 'rope' ? 'Best on the auto belays or top rope.' : ''} Sessions of 30, 60 or 90 minutes.</p>
      <button class="btn accent block" data-act="climb-combo" data-id="${esc(x.id)}">Make this my FOCUS</button>`;
  }
  function renderArticle(c, id) {
    const a = C.library.find(z => z.id === id); if (!a) return `${header(c, 'Not found')}<p>That article couldn't be found.</p>`;
    const inFocus = FOCUS_ARTICLE_CATS.includes(a.category);
    return `<header class="top">${back(inFocus ? 'drills' : 'learn', 'Back')}<div class="grow"><div class="muted small">${inFocus ? 'FOCUS · Strength and mobility' : esc(ARTICLE_CATS[a.category] || a.category)}</div></div>${star(c.data, 'article:' + a.id, a.title)}</header><article class="lesson"><h1>${esc(a.title)}</h1>${a.reviewStatus !== 'published' ? `<span class="pill warn">${esc(a.reviewStatus)}</span>` : ''}${MD.render(a.body)}</article>`;
  }
  H['climb-drill'] = (el) => { draft.climb = { drill: el.dataset.id, exclude: [] }; go('focus'); };
  H['climb-combo'] = (el) => { closeSheet(); draft.climb = { comboId: el.dataset.id, exclude: [], minutes: (draft.climb || {}).minutes }; go('focus'); window.scrollTo(0, 0); };

  /* =================== FOCUS (internally still "climb") =================== */
  const VARS = [['easier', 'Easier', 'Make it easier'], ['standard', 'Standard', null], ['harder', 'Harder', 'Make it harder']];
  const levelVar = (lvl) => lvl === 'getting-started' ? 'easier' : lvl === 'experienced' ? 'harder' : 'standard';
  function drillHow(d, v) {
    const secs = MD.sections(d.body).sections; const how = secs.find(s => s.title === 'How to do it'); const cues = secs.find(s => s.title === 'Cues');
    const alt = VARS.find(x => x[0] === v)[2]; const varSec = alt && secs.find(s => s.title === alt);
    return `${how ? MD.render(how.body) : ''}${varSec ? `<div class="varbox"><b>${esc(alt)}</b>${MD.render(varSec.body)}</div>` : ''}${cues ? `<details><summary class="small">Cues to remember</summary>${MD.render(cues.body)}</details>` : ''}`;
  }
  function tipOfWeek(c, r) {
    const tips = C.tips.tips; const linked = tips.filter(t => (t.drills || []).some(id => r.featured.includes(id)));
    const pool = linked.length ? linked : tips.filter(t => (t.drills || []).length); const tp = (pool.length ? pool : tips)[(c.week - 1) % (pool.length || tips.length)];
    const d = (tp.drills || []).map(id => C.drills.find(x => x.id === id)).find(Boolean);
    return `<section class="block tipblock" aria-label="Tip of the week"><div class="tiny" style="letter-spacing:.06em;color:var(--accentInk);font-weight:700">TIP OF THE WEEK</div><p style="margin:4px 0 6px;font-size:19px;line-height:1.35">${esc(tp.text)}</p>${d ? `<a class="small" href="#drill-${d.id}">More on ${esc(d.title)}</a>` : ''}</section>`;
  }
  function levelReview(c) {
    const p = c.data.prefs; if (c.week < 3 || c.week % 3 !== 0 || (p.levelReviews || []).some(x => x.week === c.week)) return '';
    const lab = (LEVELS.find(x => x[0] === E.lessonLevel(C, c.data)) || LEVELS[1])[1];
    return `<section class="card flat" aria-label="Practice level check"><b>How are the practice variations feeling?</b><p class="small muted" style="margin:4px 0 10px">You're on ${esc(lab)}. Nothing changes unless you choose.</p>
      <div class="vstack"><button class="btn ghost block" data-act="lvl-review" data-v="keep">Yes, keep my current level</button><button class="btn ghost block" data-act="lvl-review" data-v="easier">I'd like something more approachable</button><button class="btn ghost block" data-act="lvl-review" data-v="harder">I'd like to explore more challenging variations</button></div></section>`;
  }
  H['lvl-review'] = (el) => { const c = ctx(); const v = el.dataset.v; const order = LEVELS.map(x => x[0]); const cur = order.indexOf(E.lessonLevel(C, c.data));
    const nxt = v === 'easier' ? Math.max(0, cur - 1) : v === 'harder' ? Math.min(2, cur + 1) : cur;
    S.me.update(d => { norm(d); d.prefs.levelReviews = [...(d.prefs.levelReviews || []), { week: c.week, at: today(), choice: v }]; if (nxt !== cur) d.prefs.level = order[nxt]; });
    render(); toast(nxt !== cur ? `Practice level set to ${LEVELS[nxt][1]}. Change it any time in Profile.` : v === 'keep' ? 'Keeping your current level.' : `You're already on ${LEVELS[cur][1]}.`); };
  function drillLibrary(c) {
    const fv = favs(c.data); const fam = E.familiarDrills(C, c.data); const practiced = new Set(c.data.logs.flatMap(l => l.techniques || []));
    const cats = [...new Set(C.drills.map(d => d.category).filter(Boolean))];
    const f = draft.dlCat || 'all'; const qy = (draft.dlQ || '').toLowerCase().trim();
    let ds = C.drills.filter(d => f === 'all' || (f === 'fav' ? fv.has('drill:' + d.id) : f === 'done' ? practiced.has(d.id) || fam.has(d.id) : d.category === f));
    if (qy) ds = ds.filter(d => (d.title + ' ' + d.summary + ' ' + (d.primarySkills || []).join(' ')).toLowerCase().includes(qy));
    const nice = (s) => s.replace(/-/g, ' ').replace(/^./, m => m.toUpperCase());
    return `<section id="drill-library" class="block" aria-label="Drill library"><h2 class="sec">Drill library</h2>
      <label class="sr" for="dl-q">Search drills</label><input class="t" id="dl-q" type="search" placeholder="Search drills" value="${esc(draft.dlQ || '')}">
      <div class="chips scrollchips" style="margin:10px 0">${[['all', 'All'], ['fav', 'Favorites'], ['done', 'Practiced before'], ...cats.map(k => [k, nice(k)])].map(([v, l]) => `<button class="chip" data-act="dl-cat" data-v="${v}" aria-pressed="${f === v}">${esc(l)}</button>`).join('')}</div>
      ${ds.length ? ds.map(d => `<div class="wk" style="cursor:default"><a href="#drill-${d.id}" style="display:flex;flex:1;gap:12px;align-items:center;text-decoration:none;color:inherit;min-width:0"><span style="flex:1;min-width:0"><b>${esc(d.title)}</b><span class="small muted" style="display:block">${esc(d.summary)}</span>${practiced.has(d.id) || fam.has(d.id) ? '<span class="tiny" style="color:var(--ok);font-weight:600">Practiced before</span>' : ''}</span></a>${star(c.data, 'drill:' + d.id, d.title)}</div>`).join('') : `<p class="muted">${f === 'fav' ? 'Tap the star on any drill to save it here.' : 'No drills match.'}</p>`}</section>`;
  }
  H['dl-cat'] = (el) => { draft.dlCat = el.dataset.v; render(); const s = document.getElementById('drill-library'); if (s) s.scrollIntoView({ block: 'start' }); };
  let dlT; document.addEventListener('input', (e) => { if (e.target.id === 'dl-q') { clearTimeout(dlT); const v = e.target.value; dlT = setTimeout(() => { draft.dlQ = v; const pos = e.target.selectionStart; render(); const i = document.getElementById('dl-q'); if (i) { i.focus(); i.setSelectionRange(pos, pos); } }, 250); } });
  H['climb-var'] = (el) => { const dc = draft.climb; dc.vars = { ...(dc.vars || {}), [el.dataset.id]: el.dataset.v }; render(); };
  // FOCUS: one recommendation first; everything else one tap away (progressive disclosure).
  function renderClimb(c) {
    draft.climb = draft.climb || { exclude: [] }; const dc = draft.climb; const r = climbRec(c);
    const head = `<header class="top"><div class="grow"><h1 style="margin:0">Climb With Purpose</h1></div></header>`;
    if (r.mode === 'stop' || r.mode === 'recovery') return `${head}<section class="card" style="border-left:6px solid var(--accent)"><h2>${r.mode === 'stop' ? 'Let\'s skip climbing today' : 'A recovery day'}</h2><p>${esc(r.message)}</p><p class="small">${esc(msg('recovery', c.day))}</p>
        <div class="row"><button class="btn" data-act="rest-menu">Plan a break</button><button class="btn ghost" data-act="feel-better">I'm feeling better</button></div></section>
      <a class="card row nw" href="#article-recovery-basics" style="text-decoration:none;color:inherit"><div style="flex:1"><b>Recovery Basics</b><div class="small muted">Rest days, sleep and warning signs</div></div>${icon('next')}</a>${exploreMore()}`;
    const recs = (c.data.prefs.recentRecs || []); if (!recs.length || recs[recs.length - 1].id !== r.combo.id) S.me.update(d => { norm(d); d.prefs.recentRecs = [...(d.prefs.recentRecs || []), { id: r.combo.id, date: c.t }].slice(-10); });
    if (dc.guided) return head + guidedView(c, r);
    if (r.combo.planner) return head + visitPlanner(c, r);
    const feat = r.featured.map(id => C.drills.find(d => d.id === id)).filter(Boolean);
    const lvl = r.level || E.lessonLevel(C, c.data); const def = levelVar(lvl);
    const fromL = r.fromLesson ? lessonKey(r.fromLesson) : null; const lessonPr = fromL ? lessonPractice(fromL, lvl) : '';
    const newWarm = r.newClimber || lvl === 'getting-started';
    const relIds = r.combo.relatedLessons && r.combo.relatedLessons.length ? r.combo.relatedLessons : [];
    const relLessons = (fromL ? [fromL] : C.lessons.filter(l => l && (relIds.includes(l.id) || feat.some(d => (d.introducedInLessons || []).includes('week-' + String(l.week).padStart(2, '0')))))).slice(0, 2);
    return `${head}
      <section class="focuscard" aria-label="Today's focus"><div class="row sb nw"><span class="tiny" style="letter-spacing:.08em;font-weight:700;opacity:.85">${fromL ? `FROM THE LESSON: ${esc(fromL.title.toUpperCase())}` : dc.comboId || dc.drill ? 'YOUR CHOSEN FOCUS' : dc.focus ? 'SUGGESTED FOR YOUR FOCUS' : 'TODAY\'S FOCUS'}</span>${r.combo.id.startsWith('drill-') ? '' : `<span style="color:#fff">${star(c.data, 'combo:' + r.combo.id, r.combo.title)}</span>`}</div>
        <h2 style="color:#fff;margin:6px 0 4px;font-size:28px">${esc(r.combo.title)}</h2><p style="margin:0 0 10px">${esc(r.combo.description)}</p>
        ${(r.combo.steps || []).length ? `<ol class="steplist">${r.combo.steps.map(st => { const i = st.indexOf(': '); return `<li>${i > 0 ? `<b>${esc(st.slice(0, i))}</b>: ${esc(st.slice(i + 2))}` : esc(st)}</li>`; }).join('')}</ol>` : feat.length ? `<ul class="featlist">${feat.map(d => `<li><a href="#drill-${d.id}"><b>${esc(d.title)}</b></a>${(r.combo.combinedWith || []).includes(d.id) ? ' <span class="pill combo">Learned earlier</span>' : ''}: ${esc(d.summary)}</li>`).join('')}</ul>` : '<p class="small" style="margin:0 0 10px">Climb what looks fun and keep it comfortable.</p>'}
        ${(r.combo.combinedWith || []).length ? `<p class="small" style="margin:0 0 10px;opacity:.95">You're ready to combine techniques: practice them together on the same climbs.</p>` : ''}
        <div class="goalbox"><span class="tiny" style="letter-spacing:.08em;font-weight:700;color:var(--accentInk)">YOUR GOAL</span><p style="margin:4px 0 0;font-size:18px;color:var(--ink)">${esc(r.goal)}</p></div>
        <p class="tiny" style="margin:10px 0 0;opacity:.85">${esc(r.discipline)}. ${(r.combo.steps || []).length ? 'Go at your own pace and stop if anything hurts.' : 'Warm up first, then practice this focus. A few moves count.'}${r.note ? ` ${esc(r.note)}` : ''}</p></section>
      <details class="moreopts"${dc.moreOpen ? ' open' : ''}><summary>More options</summary>
        <button class="btn ghost block" style="margin-top:12px" data-act="focus-other">${icon('return')}Choose another focus</button>
        ${lessonPr ? `<section class="block"><h2 class="sec">More practice ideas from this lesson</h2><div class="small">${lessonPr}</div></section>` : ''}
        ${relLessons.length ? `<p class="small" style="margin:14px 0 0">Revisit: ${relLessons.map(l => `<a href="${lhref(l)}">${esc(l.title)}</a>`).join(' · ')}</p>` : ''}
        ${tipOfWeek(c, r)}
        ${levelReview(c)}
        ${exploreMore(relLessons[0])}
        <p class="small" style="margin:10px 0 0">${icon('help')} Questions about this focus? <button class="link small" data-act="coach-open" data-kind="focus" data-id="${esc(r.combo.id)}" data-title="${esc(r.combo.title)}">Ask a Coach</button></p>
        <details class="card flat proudbox" style="margin-top:18px"><summary><b>A Moment to Be Proud Of</b></summary>
          <p class="small" style="margin:8px 0">Finished climbing? Take a moment to recognize something you accomplished today.</p>
          <label class="sr" for="proud-new">Something you're proud of</label><textarea class="t" id="proud-new" maxlength="200" rows="3" placeholder="I am proud that I..."></textarea>
          <button class="btn block" style="margin-top:10px" data-act="proud-new" data-focus="${esc(r.combo.title)}">Save</button>
          <p class="tiny muted" style="margin:8px 0 0">Optional and private. It's saved to Progress → My proud moments. <button class="link tiny" data-act="climb-practiced">Note techniques you explored</button></p></details>
      </details>`;
  }
  document.addEventListener('toggle', (e) => { if (e.target.classList && e.target.classList.contains('moreopts') && draft.climb) draft.climb.moreOpen = e.target.open; }, true);
  const exploreMore = (lesson) => `<section class="block" aria-label="Explore more"><h2 class="sec">Explore more</h2><div class="explore">
      <a href="#focuses" class="btn ghost">${icon('target')}Explore More Focuses</a><a href="#drills" class="btn ghost">${icon('foot')}Explore All Drills</a><a href="${lesson ? lhref(lesson) : '#learn'}" class="btn ghost">${icon('bookopen')}${lesson ? 'Related lesson' : 'Review Lessons'}</a></div></section>`;
  H['proud-new'] = (el) => { const v = (($('#proud-new') || {}).value || '').trim(); if (!v) { toast('Write a few words first, or skip it. It\'s optional.'); return; }
    S.me.update(d => { d.reflections = d.reflections || []; d.reflections.push({ id: uid(), date: today(), text: v, focusTitle: el.dataset.focus || null, createdAt: new Date().toISOString() }); });
    sync(); render(); toast('Saved to My proud moments.'); };
  H['focus-other'] = () => {
    const c = ctx(); const r = climbRec(c); const alts = (r.alternatives || []).map(id => C.combinations.find(x => x.id === id)).filter(Boolean);
    sheet('Choose another focus', `${alts.map(x => `<button class="list-item rowbtn" data-act="climb-combo" data-id="${esc(x.id)}"><span style="flex:1"><b>${esc(x.title)}</b><span class="small muted" style="display:block">${esc(x.goal || x.description)}</span></span>${icon('next')}</button>`).join('') || '<p class="muted">No other focuses fit your level right now.</p>'}
      <a class="btn ghost block" style="margin-top:12px" href="#focuses" data-act="close-sheet">See all focuses and session options</a>`);
  };
  function renderFocuses(c) {
    draft.climb = draft.climb || { exclude: [] }; const dc = draft.climb; const r = climbRec(c);
    const lvl = E.lessonLevel(C, c.data); const max = (C.letsClimb.maxTechniques || {})[lvl] || 3; const fam = E.familiarDrills(C, c.data);
    const ok = (x) => (!x.supportedLevels || !x.supportedLevels.length || x.supportedLevels.includes(lvl)) && x.featuredDrills.length <= max && (x.featuredDrills.length <= 1 || x.featuredDrills.every(d => fam.has(d)));
    const fits = C.combinations.filter(ok); const later = C.combinations.filter(x => !ok(x));
    const row = (x) => `<button class="list-item rowbtn" data-act="climb-combo" data-id="${esc(x.id)}"><span style="flex:1"><b>${esc(x.title)}</b><span class="small muted" style="display:block">${esc(x.goal || x.description)}</span><span class="tiny muted">${x.featuredDrills.map(id => (C.drills.find(d => d.id === id) || {}).title).filter(Boolean).join(' · ')}</span></span>${icon('next')}</button>`;
    const fq = (draft.focusQ || '').trim(); const fsearch = `<div class="searchbox"><label class="sr" for="focus-q">Search focuses and drills</label><input class="t" id="focus-q" type="search" placeholder="Search all focuses and drills" value="${esc(draft.focusQ || '')}" autocomplete="off"></div>`;
    if (fq) { const ws = fq.toLowerCase().split(/\s+/); const hit = (...f) => { const t = f.join(' ').toLowerCase(); return ws.every(w => t.includes(w)); };
      const tr = (x) => ws.every(w => x.title.toLowerCase().includes(w)) ? 0 : 1; const byRank = (arr) => arr.map((x, i) => [tr(x), i, x]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]);
      const cs = byRank(C.combinations.filter(x => hit(x.title, x.description || '', x.goal || '', MD.boulderFilter(x.body || '')))); const ds = byRank(C.drills.filter(x => hit(x.title, x.summary || '', MD.boulderFilter(x.body || ''))));
      return `<header class="top">${back('focus', 'Back to FOCUS')}<div class="grow"><h1 style="margin:0">Search FOCUS</h1></div></header>${fsearch}<p class="small muted">${plural(cs.length + ds.length, 'result')} for “${esc(fq)}”</p>
        ${cs.map(row).join('')}${ds.map(d => `<a class="list-item rowbtn" href="#drill-${esc(d.id)}"><span style="flex:1"><b>${esc(d.title)}</b><span class="small muted" style="display:block">${esc(d.summary || '')}</span><span class="tiny muted">Drill</span></span>${icon('next')}</a>`).join('')}
        ${!cs.length && !ds.length ? '<p class="muted">Nothing matches. Try a shorter word, like “feet” or “rest”.</p>' : ''}`; }
    return `<header class="top">${back('focus', 'Back to FOCUS')}<div class="grow"><h1 style="margin:0">More focuses</h1><div class="muted small">Chosen for your ${esc((LEVELS.find(x => x[0] === lvl) || LEVELS[1])[1])} level</div></div></header>
      ${fsearch}
      ${fits.map(row).join('')}
      ${later.length ? `<details class="card flat" style="margin-top:14px"><summary>Combinations for later (${later.length})</summary><p class="small muted">These combine techniques you haven't learned yet, or more than your level suggests. You can still try them.</p>${later.map(row).join('')}</details>` : ''}
      <details class="card flat"><summary>Session options</summary>
        <label class="f">How long do you have?</label><div class="chips">${C.letsClimb.durations.map(m => `<button class="chip" data-act="climb-min" data-v="${m}" aria-pressed="${r.minutes === m}">${m} min</button>`).join('')}</div>
        <div style="margin-top:10px">${r.blocks.map(b => `<div class="list-item" style="align-items:flex-start"><b style="width:4.2em;white-space:nowrap;color:var(--brandInk)">${b.minutes} min</b><span style="flex:1"><b>${esc(b.title)}</b><span class="small" style="display:block">${esc(b.text)}</span></span></div>`).join('')}</div>
        <label class="f">Something to work on</label><div class="chips">${C.letsClimb.focusOptions.map(f => `<button class="chip" data-act="climb-focus" data-v="${f.value}" aria-pressed="${dc.focus === f.value}">${esc(f.label)}</button>`).join('')}</div>
        <div class="row" style="margin-top:14px"><button class="btn ghost sm" data-act="climb-guided">${icon('play')}Guided steps</button><button class="btn ghost sm" data-act="climb-just">Just climb today</button></div></details>`;
  }
  function renderDrills(c) {
    const extra = C.library.filter(a => FOCUS_ARTICLE_CATS.includes(a.category));
    return `<header class="top">${back('focus', 'Back to FOCUS')}<div class="grow"><h1 style="margin:0">Drills &amp; practice</h1></div></header>
      <div class="vstack" style="margin:4px 0 6px"><button class="list-item rowbtn" data-act="warmup"><span style="flex:1"><b>${esc(C.warmup.title)}</b><span class="small muted" style="display:block">${esc(C.warmup.summary)}</span></span>${icon('next')}</button>
        ${extra.map(a => `<a class="list-item rowbtn" href="#article-${a.id}" style="text-decoration:none;color:inherit"><span style="flex:1"><b>${esc(a.title)}</b><span class="small muted" style="display:block">${esc(a.summary)}</span></span>${icon('next')}</a>`).join('')}
        <details class="list-item" style="display:block"><summary><b>Climbing tips</b></summary>${C.tips.tips.map(t => `<p class="small" style="margin:8px 0">${esc(t.text)}</p>`).join('')}</details></div>
      ${drillLibrary(c)}`;
  }
  function guidedView(c, r) {
    const dc = draft.climb; const i = Math.min(dc.step || 0, r.blocks.length - 1); const b = r.blocks[i];
    const cues = b.kind === 'focus' ? r.featured.map(id => C.drills.find(d => d.id === id)).filter(Boolean).map(d => { const sec = MD.sections(d.body).sections.find(s => s.title === 'Cues'); return `<div class="card tint"><b>${esc(d.title)}</b>${sec ? MD.render(sec.body) : ''}<a class="small" href="#drill-${d.id}">Full drill</a></div>`; }).join('') : '';
    return `<div class="steps" aria-hidden="true">${r.blocks.map((_, k) => `<i class="${k <= i ? 'on' : ''}"></i>`).join('')}</div>
      <section class="card"><div class="muted small">Step ${i + 1} of ${r.blocks.length} · about ${b.minutes} minutes</div><h2 style="margin:6px 0">${esc(b.title)}</h2><p style="font-size:18px">${esc(b.text)}</p>${cues}</section>
      <p class="small muted">Read each step from the ground. Never use your phone while climbing or belaying someone.</p>
      <div class="grid2"><button class="btn" data-act="guided-next">${i === r.blocks.length - 1 ? 'Finish session' : 'Done, next step'}</button><button class="btn ghost" data-act="guided-skip">Skip this step</button></div>
      <div class="row" style="margin-top:10px">${i ? '<button class="link" data-act="guided-back">Previous step</button>' : ''}<button class="link" data-act="guided-finish">Finish early</button><button class="link" data-act="guided-exit">Exit guided session</button></div>`;
  }
  H['climb-another'] = () => { const c = ctx(); const r = climbRec(c); const dc = draft.climb; dc.exclude = [...new Set([...(dc.exclude || []), r.combo.id])]; dc.drill = null; dc.comboId = null; render(); window.scrollTo(0, 0); };
  H['climb-min'] = (el) => { draft.climb.minutes = Number(el.dataset.v); render(); };
  H['climb-focus'] = (el) => { const dc = draft.climb; dc.focus = dc.focus === el.dataset.v ? null : el.dataset.v; dc.drill = null; dc.comboId = null; dc.lesson = null; dc.exclude = []; go('focus'); window.scrollTo(0, 0); };
  H['climb-pick'] = (el) => { const dc = draft.climb; dc.drill = dc.drill === el.dataset.v ? null : el.dataset.v; dc.comboId = null; dc.focus = null; dc.exclude = []; render(); window.scrollTo(0, 0); };
  H['climb-reset'] = () => { draft.climb = { exclude: [], minutes: draft.climb.minutes }; render(); };
  H['climb-guided'] = () => { draft.climb.guided = true; draft.climb.step = 0; go('focus'); window.scrollTo(0, 0); };
  H['guided-next'] = () => { const r = climbRec(ctx()); const dc = draft.climb; if ((dc.step || 0) >= r.blocks.length - 1) return H['guided-finish'](); dc.step = (dc.step || 0) + 1; render(); window.scrollTo(0, 0); };
  H['guided-skip'] = H['guided-next'];
  H['guided-back'] = () => { draft.climb.step = Math.max(0, (draft.climb.step || 0) - 1); render(); };
  H['guided-exit'] = () => { draft.climb.guided = false; render(); };
  H['guided-finish'] = () => { const dc = draft.climb; const done = (dc.step || 0) + 1; dc.guided = false; render(); practicedSheet(Math.min(climbRec(ctx()).minutes, Math.max(15, done * 15))); };
  H['climb-practiced'] = () => practicedSheet(climbRec(ctx()).minutes);
  H['climb-just'] = () => { draft.ql = { types: ['climbing'], date: today() }; go('showup'); window.scrollTo(0, 0); };
  H['feel-better'] = () => { S.me.update(d => { norm(d); d.prefs.readiness = { date: today(), value: 'normal' }; }); render(); };
  // "What did you work on today?" Optional; links to today's climbing log instead of duplicating it.
  function practicedSheet(minutes) {
    const c = ctx(); const r = climbRec(c); const existing = c.data.logs.find(l => l.date === c.t && E.CLIMB.includes(l.type));
    draft.pr = { picked: [], other: false, attach: existing ? existing.id : null, type: (existing || {}).type || c.fx.preferredClimb || 'rope', minutes };
    drawPractice(c, r, existing);
  }
  function drawPractice(c, r, existing) {
    const p = draft.pr; const feat = r.featured.map(id => C.drills.find(d => d.id === id)).filter(Boolean);
    const html = `<p class="muted">Optional. Tap what you worked on, or skip it. We never mark techniques as practiced just because you opened a focus.</p>
      <div class="chips">${feat.map(d => `<button class="chip" data-act="pr-pick" data-v="${d.id}" aria-pressed="${p.picked.includes(d.id)}">${esc(d.title)}</button>`).join('')}${feat.length > 1 ? `<button class="chip" data-act="pr-all">All of these</button>` : ''}<button class="chip" data-act="pr-other" aria-pressed="${p.other}">Other techniques</button><button class="chip" data-act="pr-none" aria-pressed="${!p.picked.length && !p.other}">Nothing specific today</button></div>
      ${p.other ? `<div class="chips" style="margin-top:10px">${E.allTechniques(C).filter(t => !r.featured.includes(t.id)).map(t => `<button class="chip small" data-act="pr-pick" data-v="${t.id}" aria-pressed="${p.picked.includes(t.id)}">${esc(t.label)}</button>`).join('')}</div>` : ''}
      ${existing ? `<label class="f">Today's climbing</label><div class="chips"><button class="chip" data-act="pr-attach" data-v="${existing.id}" aria-pressed="${p.attach === existing.id}">Add to today's ${esc(typeLabel(existing.type).toLowerCase())} log</button><button class="chip" data-act="pr-attach" data-v="" aria-pressed="${!p.attach}">Log a separate session</button></div>` : ''}
      ${!p.attach ? `<label class="f">What did you climb?</label><div class="chips">${[['rope', 'Rope climbing'], ['boulder', 'Bouldering']].map(([v, l]) => `<button class="chip" data-act="pr-type" data-v="${v}" aria-pressed="${p.type === v}">${l}</button>`).join('')}</div>` : ''}
      <button class="btn block" style="margin-top:18px" data-act="pr-save">${p.attach ? 'Save' : 'Log my climbing session'}</button>`;
    if (document.getElementById('sheet-body')) setSheet(html); else sheet('What did you work on today?', html);
  }
  const redrawPr = () => { const c = ctx(); drawPractice(c, climbRec(c), c.data.logs.find(l => l.date === c.t && E.CLIMB.includes(l.type))); };
  H['pr-pick'] = (el) => { const p = draft.pr; const v = el.dataset.v; p.picked = p.picked.includes(v) ? p.picked.filter(x => x !== v) : [...p.picked, v]; redrawPr(); };
  H['pr-all'] = () => { draft.pr.picked = [...new Set([...draft.pr.picked, ...climbRec(ctx()).featured])]; redrawPr(); };
  H['pr-other'] = () => { draft.pr.other = !draft.pr.other; redrawPr(); };
  H['pr-none'] = () => { draft.pr.picked = []; draft.pr.other = false; redrawPr(); };
  H['pr-attach'] = (el) => { draft.pr.attach = el.dataset.v || null; redrawPr(); };
  H['pr-type'] = (el) => { draft.pr.type = el.dataset.v; redrawPr(); };
  H['pr-save'] = () => {
    const p = draft.pr;
    if (p.attach) { S.me.update(d => { const l = d.logs.find(x => x.id === p.attach); if (l) l.techniques = [...new Set([...(l.techniques || []), ...p.picked])]; }); closeSheet(); sync(); render(); toast(p.picked.length ? 'Added to today\'s climbing log' : 'Nothing added. That\'s fine!'); return; }
    const L = { id: uid(), date: today(), type: p.type, duration: p.minutes || undefined, techniques: p.picked, createdAt: new Date().toISOString() };
    S.me.update(d => { d.logs.push(L); }); closeSheet(); const fresh = sync(true); render(); sessionCelebration(L, fresh);
  };
  function ropeCard(c) {
    const boulders = (c.data.answers.activities || []).includes('boulder') || c.data.logs.some(l => l.type === 'boulder');
    if (!E.ropeFirst(C, c.data) || !boulders || c.data.prefs.ropeCardDismissed) return '';
    return `<section class="card flat"><div class="row sb nw"><h3 style="margin:0">Why we start on ropes</h3><button class="icon-btn" style="box-shadow:none;background:none" data-act="rope-dismiss" aria-label="Dismiss">${icon('close')}</button></div>
      <p class="small" style="margin:8px 0">On the auto belays and top rope you can stop or come down any time. Bouldering ends with a climb down or a drop to the mat, and harder problems load your fingers heavily. For your first months, do most of your climbing on ropes and keep bouldering to the easiest problems (VB–V1).</p><a class="small" href="#lesson-1">Read more in Week 1</a></section>`;
  }
  H['rope-dismiss'] = () => { S.me.update(d => { norm(d); d.prefs.ropeCardDismissed = true; }); render(); };
  const classRow = (k) => `<div class="list-item"><div style="flex:1"><b>${esc(k.title)}</b>${k.memberPrice ? ` <span class="pill ok">${esc(k.memberPrice)}</span>` : ''}<div class="small muted">${esc(k.description)}${k.location ? ` · ${esc(k.location)}` : ''}</div></div>${k.bookingUrl ? `<a class="btn ghost sm" href="${esc(k.bookingUrl)}" target="_blank" rel="noopener">Details</a>` : ''}</div>`;
  H['practice-log'] = () => { const c = ctx(); openLog({ type: c.fx.preferredClimb || ((c.data.answers.activities || []).includes('boulder') && !(c.data.answers.activities || []).includes('rope') ? 'boulder' : 'rope'), techniques: c.lesson.technique ? [c.lesson.technique] : [] }); };
  H['snap-dismiss'] = (el) => { S.me.update(d => { norm(d); d.prefs.snapshotDismissed = [...(d.prefs.snapshotDismissed || []), el.dataset.k]; }); render(); };
  H.unrest = (el) => { S.me.update(d => { d.enrollment.restWeeks = d.enrollment.restWeeks.filter(w => w !== Number(el.dataset.w)); if (d.enrollment.breakReasons) delete d.enrollment.breakReasons[el.dataset.w]; }); sync(true); render(); toast('Welcome back!'); };

  /* ---------- What should I do today? ---------- */
  H.today = () => { const c = ctx(); draft.today = { minutes: c.fx.defaultMinutes || 60, feeling: null }; todaySheet(); };
  function todaySheet(result) {
    const d = draft.today; const c = ctx();
    const html = result ? todayResult(c, result) : `<p class="muted">A suggestion built around this week's lesson and how you feel.</p>
      <label class="f">How much time do you have?</label><div class="chips">${[30, 60, 90].map(m => `<button class="chip" data-act="td-min" data-v="${m}" ${pressed(d.minutes === m)}>${m} minutes</button>`).join('')}<button class="chip" data-act="td-min" data-v="custom" ${pressed(![30, 60, 90].includes(d.minutes))}>Custom</button></div>
      ${![30, 60, 90].includes(d.minutes) ? `<label class="f" for="td-custom">Minutes</label><input class="t" id="td-custom" type="number" min="10" max="300" value="${d.minutes || 45}" inputmode="numeric">` : ''}
      <label class="f">How are you feeling? <span class="muted small">(optional)</span></label><div class="chips">${[['energized', 'Energized'], ['normal', 'Normal'], ['tired', 'A little tired'], ['fatigued', 'Very fatigued'], ['pain', 'Discomfort or pain']].map(([v, l]) => `<button class="chip" data-act="td-feel" data-v="${v}" ${pressed(d.feeling === v)}>${l}</button>`).join('')}</div>
      <button class="btn block" style="margin-top:20px" data-act="td-go">Suggest a session</button>`;
    if (document.getElementById('sheet-body')) setSheet(html); else sheet('What should I do today?', html);
  }
  function todayResult(c, r) {
    if (r.mode === 'stop') return `<div class="callout">${esc(r.message)}</div><p class="small muted">Rest is the right choice today. Nothing to make up later.</p><button class="btn block" data-act="close-sheet">Got it</button>`;
    return `${r.message ? `<div class="callout">${esc(r.message)}</div>` : ''}${r.mode !== 'recovery' ? `<p class="muted small">A ${r.minutes}-minute plan built around <b>${esc(c.lesson.title)}</b>. Times are flexible guides, not continuous climbing.</p>` : ''}
      <div class="card flat">${r.blocks.map(([m, t]) => `<div class="list-item">${m ? `<b style="width:4.5em;white-space:nowrap;color:var(--brandInk)">${esc(m)} min</b>` : ''}<span>${esc(t)}</span></div>`).join('')}</div>
      ${(r.notes || []).map(n => `<p class="small">• ${esc(n)}</p>`).join('')}
      <div class="row"><button class="btn" data-act="td-log" data-mode="${r.mode}">Log this session</button><button class="btn ghost" data-act="td-back">Change</button></div>`;
  }
  H['td-min'] = (el) => { draft.today.minutes = el.dataset.v === 'custom' ? 45 : Number(el.dataset.v); todaySheet(); };
  H['td-feel'] = (el) => { draft.today.feeling = draft.today.feeling === el.dataset.v ? null : el.dataset.v; todaySheet(); };
  H['td-back'] = () => todaySheet();
  H['td-go'] = () => { const ci = $('#td-custom'); if (ci) draft.today.minutes = Math.max(10, Math.min(300, Number(ci.value) || 45)); if (draft.today.feeling) S.me.update(d => { norm(d); d.prefs.readiness = { date: today(), value: draft.today.feeling }; }); const c = ctx(); todaySheet(E.todaySession(C, c.data, c.t, draft.today.minutes, draft.today.feeling, c.lesson.title)); render(); };
  H['td-log'] = (el) => { const c = ctx(); closeSheet(); openLog(el.dataset.mode === 'recovery' ? { type: 'mobility', duration: 30 } : { type: c.fx.preferredClimb || 'rope', duration: draft.today.minutes, intensity: el.dataset.mode === 'light' ? 'easy' : 'moderate', techniques: c.lesson.technique ? [c.lesson.technique] : [] }); };

  /* ---------- editing an activity ---------- */
  H['quick-log'] = () => { go('showup'); window.scrollTo(0, 0); };
  function openLog(prefill, existing) {
    if (!existing) { const k = E.categoryOf((prefill || {}).type) || 'climbing'; draft.ql = { types: [k], date: today() }; go('showup'); window.scrollTo(0, 0); return; }
    draft.log = JSON.parse(JSON.stringify(existing)); draft.log.techniques = draft.log.techniques || []; draft.logOrig = existing.type;
    sheet('Edit activity', logForm(ctx()));
  }
  const EDIT_CATS = [['climbing', 'Climbing', 'climb'], ['yoga', 'Yoga', 'yoga'], ['strength', 'Strength', 'strength']];
  function logForm(c) {
    const L = draft.log; const cat = E.categoryOf(L.type); const climb = cat === 'climbing'; const kind = L.type === 'boulder' ? 'boulder' : 'rope'; const t = today();
    let dateNote = '';
    if (L.date && L.date < c.enr.startDate) dateNote = 'Before your journey started, so it counts toward lifetime totals only.';
    else if (L.date && E.inPause(c.enr, L.date)) dateNote = 'During a pause, so it counts toward lifetime totals only.';
    const orig = draft.logOrig; const origNote = orig && !['climb', 'yoga', 'strength'].includes(orig) && E.categoryOf(orig) === cat ? `<p class="tiny muted" style="margin:6px 0 0">Originally logged as ${esc(typeLabel(orig).toLowerCase())}. That detail is kept.</p>` : '';
    return `<label class="f" style="margin-top:0">Activity</label><div class="chips">${EDIT_CATS.map(([k, l]) => `<button class="chip" data-act="lg-cat" data-v="${k}" ${pressed(cat === k)}>${l}</button>`).join('')}${!cat ? `<button class="chip" ${pressed(true)} disabled>${esc(typeLabel(L.type))}</button>` : ''}</div>${origNote}
      <label class="f" for="lg-date">Date</label><input class="t" type="date" id="lg-date" value="${esc(L.date)}" min="${E.addDays(t, -365)}" max="${t}">${dateNote ? `<p class="tiny muted" style="margin:6px 0 0">${dateNote}</p>` : ''}
      <label class="f" for="lg-proud">Notes <span class="muted small">(optional, private)</span></label><input class="t" id="lg-proud" maxlength="200" value="${esc(L.accomplishment || '')}" placeholder="I am proud that I...">
      <p id="lg-err" class="small" role="alert" style="color:var(--accentInk);min-height:1.2em"></p>
      <div class="row"><button class="btn" data-act="lg-save" style="flex:1">Save changes</button><button class="btn ghost" data-act="lg-del" data-id="${esc(L.id)}">${icon('trash')}Delete</button></div>`;
  }
  function readLogFields() {
    const L = draft.log; const v = (id) => { const e = document.getElementById(id); return e ? e.value : undefined; };
    if (v('lg-date') !== undefined) L.date = v('lg-date');
    if (v('lg-proud') !== undefined) { const p = v('lg-proud').trim(); if (p) L.accomplishment = p; else delete L.accomplishment; }
  }
  const relog = () => { readLogFields(); setSheet(logForm(ctx())); };
  // Changing category keeps the original source type when switching back to its own category.
  H['lg-cat'] = (el) => { readLogFields(); const k = el.dataset.v; const L = draft.log; const orig = draft.logOrig;
    L.type = E.categoryOf(orig) === k ? orig : EDIT_CATS.find(x => x[0] === k)[2]; if (k !== 'climbing') { L.techniques = []; } setSheet(logForm(ctx())); };
  H['lg-feel'] = (el) => { readLogFields(); draft.log.feel = draft.log.feel === el.dataset.v ? null : el.dataset.v; if (!draft.log.feel) delete draft.log.feel; setSheet(logForm(ctx())); };
  document.addEventListener('change', (e) => { if (e.target.id === 'lg-date') relog(); });
  H['lg-save'] = () => {
    readLogFields(); const L = draft.log; const err = $('#lg-err'); const t = today();
    if (!L.date || L.date > t) { err.textContent = 'Choose a date that isn\'t in the future.'; return; }
    if (L.date < E.addDays(t, -365)) { err.textContent = 'Activities can be logged up to a year back.'; return; }
    if (E.categoryOf(L.type) !== 'climbing') { L.techniques = []; }
    S.me.update(d => { const i = d.logs.findIndex(x => x.id === L.id); if (i >= 0) d.logs[i] = L; });
    closeSheet(); sync(true); render(); toast('Changes saved. Goals and awards recalculated.');
  };
  // Brief confirmation; a sheet only when something new was earned.
  function sessionCelebration(L, fresh) {
    const defs = fresh.map(id => C.achievements.achievements.find(a => a.id === id)).filter(Boolean);
    const line = L.date === today() ? (route === 'learn-next' ? 'You showed up today! Here\'s your next lesson.' : 'You showed up today!') : `Saved for ${fmtDate(L.date)}. You showed up!`;
    if (!defs.length) { toast(line); return; }
    sheet(line, `${defs.map(a => `<div class="row nw card tint" style="margin-bottom:10px">${badgeArt(a, 52)}<div style="flex:1"><div class="tiny muted">New award</div><b>${esc(a.title)}</b><div class="small">${esc(a.description)}</div></div></div>`).join('')}
      <button class="btn block" data-act="close-sheet">Done</button>`);
  }
  H['lg-del'] = (el) => UI.confirmDialog('Delete this activity?', 'Your weekly goals and awards will be recalculated.', 'Delete', () => { S.me.update(d => { d.logs = d.logs.filter(l => l.id !== el.dataset.id); }); closeSheet(); sync(true); render(); toast('Activity deleted'); }, true);
  H['log-edit'] = (el) => { const l = S.me.data().logs.find(x => x.id === el.dataset.id); if (l) openLog(null, l); };
  /* ---------- learn ---------- */
  const MS_AWARD = { 'base-camp': 'base-camp', 'first-ridge': 'first-month', 'halfway-up': 'halfway-there', 'above-the-clouds': 'two-months-strong', 'first-summit': 'ninety-day-climber' };
  H['locked-lesson'] = (el) => toast(`Week ${el.dataset.w} opens on Day ${(Number(el.dataset.w) - 1) * 7 + 1}.`);
  H.milestone = (el) => { const m = C.milestones.milestones.find(x => x.id === el.dataset.id); const c = ctx(); const awardId = MS_AWARD[m.id];
    const def = awardId && C.achievements.achievements.find(a => a.id === awardId); const got = def && c.data.earned[def.id];
    const wk = m.week || (m.day ? Math.min(NW(), Math.max(1, Math.ceil(m.day / 7))) : 1); const l = wkLesson(wk); const open = true;
    sheet(m.label, `${m.sub ? `<p class="muted">${esc(m.sub)}</p>` : ''}${def ? `<div class="row nw card tint">${badgeArt(def, 52, !got)}<div style="flex:1"><b>${esc(def.title)}</b><div class="small">${esc(def.description)}</div><div class="tiny muted">${got ? `Earned ${esc(fmtDate(got))}` : 'Not yet'}</div></div></div>` : ''}
      ${l ? `<p><b>Week ${wk} lesson:</b> ${esc(l.title)}</p>${open ? `<a class="btn" href="${lhref(l)}" data-act="close-sheet">Open the lesson</a>` : `<p class="small muted">Opens on Day ${(wk - 1) * 7 + 1}.</p>`}` : ''}`); };
  document.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('svg [data-act]')) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); } });
  H['open-lesson'] = (el) => { const l = el.dataset.l ? lessonById(el.dataset.l) : wkLesson(el.dataset.w); if (l) go('lesson-' + l.id); };
  H['view-level'] = (el) => { draft.viewLevel = { w: Number(el.dataset.w), v: el.dataset.v }; render(); };
  H['set-level'] = (el) => { S.me.update(d => { norm(d); d.prefs.level = el.dataset.v; }); closeSheet(); render(); toast(`Practice level: ${(LEVELS.find(x => x[0] === el.dataset.v) || [, ''])[1]}`); };
  // LEARN is education only: practice sections live in FOCUS (see lessonPractice).
  // Which lesson headings count as practice comes from lets-climb.json → lessonPracticeSections (content, not code).
  const headMatch = (title, pats) => (pats || []).some(p => p.endsWith('*') ? title.toLowerCase().startsWith(p.slice(0, -1).toLowerCase()) : title.toLowerCase() === p.toLowerCase());
  const practiceCfg = () => C.letsClimb.lessonPracticeSections || { show: [], hideOnly: [], levelVariations: true };
  const isPracticeSection = (title) => { const pc = practiceCfg(); return headMatch(title, pc.show) || headMatch(title, pc.hideOnly) || (pc.levelVariations && LEVELS.some(x => x[1] === title)); };
  function lessonPractice(l, level) {
    const parts = MD.sections(l.body).sections; const lv = (LEVELS.find(x => x[0] === level) || LEVELS[1])[1]; const pc = practiceCfg();
    return parts.filter(s => headMatch(s.title, pc.show) || (pc.levelVariations && s.title === lv)).map(s => `<h4 style="margin:12px 0 4px">${esc(s.title === lv ? 'At your level' : s.title)}</h4>${MD.render(s.body)}`).join('');
  }
  // Optional instructional media from content front matter (image: path or URL, imageAlt, videoUrl).
  const media = (x) => `${x.image ? `<img src="${esc(x.image)}" alt="${esc(x.imageAlt || x.title)}" style="width:100%;border-radius:16px;margin:4px 0 12px" loading="lazy">` : ''}${x.videoUrl ? `<p><a class="btn ghost sm" href="${esc(x.videoUrl)}" target="_blank" rel="noopener">${icon('play')}Watch the video</a></p>` : ''}`;
  function relatedReading(l) {
    const list = (Array.isArray(l.related) && l.related.length ? l.related : (C.letsClimb.lessonReading || {})[l.id]) || [];
    return list.map(k => { const [kind, id] = String(k).split(':');
      if (kind === 'article') { const a = C.library.find(z => z.id === id); return a && { href: '#article-' + a.id, title: a.title, sub: a.summary, tag: ARTICLE_CATS[a.category] || 'Article' }; }
      if (kind === 'drill') { const d = C.drills.find(z => z.id === id); return d && { href: '#drill-' + d.id, title: d.title, sub: d.summary, tag: 'Drill' }; }
      if (kind === 'warmup') return { act: 'warmup', title: C.warmup.title, sub: C.warmup.summary, tag: 'Warm-up' };
      if (kind === 'lesson') { const x = lessonById(id); return x && { href: lhref(x), title: x.title, sub: x.summary, tag: `${lessonPlace(x)} lesson` }; }
      return null; }).filter(Boolean);
  }
  // Was this lesson helpful? One answer per lesson, with an optional note. Staff see both on their dashboard.
  function feedbackBox(data, l) {
    const f = (data.lessonFeedback || {})[l.id]; const b = (v, ic, t) => `<button class="btn ghost" data-act="lesson-fb" data-id="${esc(l.id)}" data-v="${v}" aria-pressed="${!!f && f.helpful === !!v}">${icon(ic)}${t}</button>`;
    return `<section class="lfb" id="lesson-fb" aria-label="Lesson feedback"><div class="lfbs">${b(1, 'thumbup', 'This lesson was helpful')}${b(0, 'thumbdown', 'Not helpful')}</div>
      ${f ? `<label class="f" for="lfb-note">${f.helpful ? 'Thanks! What helped most?' : 'Thanks for telling us. What would make it better?'} <span class="muted">(optional)</span></label>
      <textarea class="t" id="lfb-note" rows="3" maxlength="500" data-chg="lesson-fb-note" data-id="${esc(l.id)}" placeholder="Leave a note">${esc(f.note || '')}</textarea>
      <div class="row" style="margin-top:10px"><button class="btn sm" data-act="lesson-fb-save" data-id="${esc(l.id)}">Save note</button></div><p class="tiny muted" style="margin:10px 0 0">Our staff see your answer and note, with your name, so they can improve the lessons.</p>` : ''}</section>`;
  }
  const fbRedraw = (id) => { const el = $('#lesson-fb'); if (el) el.outerHTML = feedbackBox(S.me.data(), lessonById(id)); };
  const fbNote = (id) => { const t = $('#lfb-note'); if (!t) return; const note = t.value.trim(); S.me.update(d => { const f = (d.lessonFeedback || {})[id]; if (f && f.note !== note) { f.note = note; f.date = today(); } }); };
  // Tapping the same answer again takes it back, unless there's a note to lose
  H['lesson-fb'] = (el) => { const id = el.dataset.id, v = el.dataset.v === '1', l = lessonById(id); fbNote(id);
    S.me.update(d => { d.lessonFeedback = d.lessonFeedback || {}; const f = d.lessonFeedback[id]; if (f && f.helpful === v) { if (!f.note) delete d.lessonFeedback[id]; } else d.lessonFeedback[id] = { helpful: v, note: f ? f.note : '', date: today(), version: l ? l.version : 1 }; });
    fbRedraw(id); const on = $(`#lesson-fb [data-v="${v ? 1 : 0}"]`); if (on) on.focus({ preventScroll: true }); };
  H['lesson-fb-note'] = (el) => fbNote(el.dataset.id); // saves when they leave the box, even without tapping Save note
  H['lesson-fb-save'] = (el) => { fbNote(el.dataset.id); toast($('#lfb-note').value.trim() ? 'Thanks! Your note is saved.' : 'Saved without a note.'); };
  function renderLesson(c, key) {
    const l = lessonKey(key);
    if (!l) return `${header(c, 'Lesson not found')}<p>That lesson file couldn't be loaded.</p>`;
    if (!(c.data.lessonProgress[l.id] || {}).visitedAt) { lpUpdate(l.id, p => { p.visitedAt = today(); }); c.data.lessonProgress = S.me.data().lessonProgress; }
    const lp = c.data.lessonProgress[l.id] || {}; const parts = MD.sections(l.body);
    const refs = (l.sourceIds || []).map(id => C.refs.references.find(r => r.id === id)).filter(Boolean);
    const body = parts.sections.filter(s => !isPracticeSection(s.title)).map(s => `<h2>${MD.titleHtml(s.title)}</h2>${MD.render(s.body)}`).join('');
    const done = lessonDone(c.data, l); const wl = siblings(l); const nextL = nextInPath(l); const reading = relatedReading(l);
    return `<header class="top">${back('learn', 'All lessons')}<div class="grow"><div class="muted small">${esc(lessonPlace(l))}${wl.length > 1 ? ` · Lesson ${l.order} of ${wl.length}` : ''}</div></div>${star(c.data, 'lesson:' + l.id, l.title)}${l.reviewStatus !== 'published' ? `<span class="pill warn">${esc(l.reviewStatus)} · v${l.version}</span>` : ''}</header>
      <article class="lesson"><h1>${esc(l.title)}</h1><div class="row small muted" style="margin-bottom:14px">${icon('clock')}${l.readTime} min read${done ? ` · <span style="color:var(--ok);font-weight:600">${icon('check')} Reviewed ${esc(fmtDate(lp.completedAt))}</span>` : ''}</div>
        ${media(l)}${MD.render(parts.intro)}${body}
        <div class="card brand" style="margin-top:22px"><div class="muted small">Key takeaway</div><p style="font-size:20px;margin:0;font-weight:600">${esc(l.keyMessage)}</p></div>
        ${feedbackBox(c.data, l)}
        ${done ? `<button class="btn accent block" style="margin-top:18px" data-act="lesson-focus" data-l="${esc(l.id)}">${icon('target')} Practice it in FOCUS</button>`
          : `<button class="btn accent block" style="margin-top:18px" data-act="lesson-done" data-id="${esc(l.id)}">Mark as reviewed and go to FOCUS</button>`}
        <div class="lfoot"><a href="#learn">${icon('book')} All lessons</a><button class="link" data-act="coach-open" data-kind="lesson" data-id="${esc(l.id)}" data-title="${esc(l.title)}">${icon('help')} Ask a coach</button></div>
        ${refs.length ? `<details class="card flat" style="margin-top:14px"><summary>Research and further reading</summary>${refs.map(r => `<p class="small"><a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">${esc(r.title)}</a><br><span class="muted tiny">${esc(C.refs.types[r.type] || r.type)}${r.verified ? '' : ' · citation not yet verified by staff'}</span></p>`).join('')}<p class="tiny muted">Lesson text is original coaching writing informed by these sources.</p></details>` : ''}
        <p class="tiny muted" style="margin-top:14px">Educational content only. It doesn't replace the {{place}}'s orientation, belay checks, in-person instruction or professional medical advice.</p></article>`;
  }
  H['section-focus'] = () => { if (!['focus', 'climb'].includes(route)) draft.climb = null; else if (draft.climb && (draft.climb.guided || draft.climb.lesson || draft.climb.comboId)) draft.climb = null; go('focus'); window.scrollTo(0, 0); render(); };
  H['home-focus'] = () => { draft.climb = null; go('focus'); window.scrollTo(0, 0); };
  /* ---------- Ask a Coach ----------
     Questions are stored on the server (Netlify Function + Blobs) as private threads. Until account sign-in is connected,
     this app identifies the climber with a random private token kept in their saved data; the server stores only a hash.
     Staff addresses never reach the browser. Nothing here is simulated: if the service is off or unreachable, we say so. */
  const coach = { community: null, communityAt: 0, status: null, statusAt: 0, threads: null, unread: 0, lastPoll: 0, busy: false, err: null };
  const onWeb = () => location.protocol.startsWith('http');
  const ASK_CATS = [['technique', 'Climbing technique'], ['lesson', 'Understanding a lesson'], ['confidence', 'Climbing confidence'], ['strength', 'Strength and fitness'], ['yoga', 'Yoga and mobility'], ['getting-started', 'Getting started'], ['belay', 'Belaying and instruction'], ['app', 'Using the app'], ['other', 'Other']];
  const QSTATUS = { submitted: ['Submitted', 'none'], answered: ['Answered', 'ok'], closed: ['Closed', 'prog'] };
  function newToken() { const b = new Uint8Array(24); (window.crypto || {}).getRandomValues ? crypto.getRandomValues(b) : b.forEach((_, i) => { b[i] = Math.floor(Math.random() * 256); }); return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  const hasToken = () => !!((S.me.data().prefs || {}).coachToken);
  function coachToken() { let t = (S.me.data().prefs || {}).coachToken; if (!t) { t = newToken(); S.me.update(d => { norm(d); d.prefs.coachToken = t; }); } return t; }
  async function coachFetch(path, body) {
    const res = await fetch('/api/coach' + path, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', 'X-Climber-Token': coachToken() }, body: body ? JSON.stringify(body) : undefined });
    const j = await res.json().catch(() => ({})); if (!res.ok) throw new Error(j.error || 'Something went wrong. Please try again in a moment.'); return j;
  }
  const coachUnread = () => coach.unread;
  function coachStatus(gymId) {
    if (!onWeb()) return { enabled: false, offline: true };
    if (!coach.status || Date.now() - coach.statusAt > 10 * 60e3) {
      if (!coach.busyStatus) { coach.busyStatus = true; fetch('/api/coach/status?gym=' + encodeURIComponent(gymId)).then(r => r.ok ? r.json() : { enabled: false, unreachable: !r.ok && r.status !== 404 }).catch(() => ({ enabled: false, unreachable: true }))
        .then(j => { coach.status = j; coach.statusAt = Date.now(); coach.busyStatus = false; if (route === 'ask' || /^lesson-/.test(route)) render(); }); }
    }
    return coach.status;
  }
  async function loadMine(gymId, force) {
    if (!onWeb() || (!hasToken() && !force)) { coach.threads = coach.threads || []; return; }
    try { const j = await coachFetch('/mine?gym=' + encodeURIComponent(gymId)); const changed = j.unread !== coach.unread || JSON.stringify(j.threads) !== JSON.stringify(coach.threads); coach.threads = j.threads; coach.unread = j.unread; coach.err = null; coach.lastPoll = Date.now(); if (changed) render(); }
    catch (e) { coach.err = e.message; coach.lastPoll = Date.now(); coach.threads = coach.threads || []; if (route === 'ask' || /^ask-/.test(route)) render(); }
  }
  // Answers coaches chose to share with everyone (climbers agreed when asking). Refreshed at most every five minutes.
  function loadCommunity(gymId) {
    if (!onWeb() || coach.busyCommunity || (coach.community && Date.now() - coach.communityAt < 300e3)) return;
    coach.busyCommunity = true;
    fetch('/api/coach/community?gym=' + encodeURIComponent(gymId)).then(r => r.ok ? r.json() : { threads: [] }).catch(() => ({ threads: [] }))
      .then(j => { coach.community = j.threads || []; coach.communityAt = Date.now(); coach.busyCommunity = false; if (route === 'ask' || /^ask-/.test(route)) render(); });
  }
  const msgTime = (at) => new Date(at).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
  function communityList() {
    const list = coach.community;
    if (list === null) return '<p class="small muted">Loading…</p>';
    if (!list.length) return '<p class="small muted">When a coach shares an answer, it will appear here so everyone can learn from it.</p>';
    return list.map(t => { const coaches = [...new Set(t.messages.filter(m => m.from === 'coach').map(m => m.coachName || 'ÜG coach'))];
      return `<details class="qa"><summary><b>${esc(t.messages[0].text)}</b><span class="tiny muted">Answered by ${esc(coaches.join(' and '))}${t.categoryLabel ? ' · ' + esc(t.categoryLabel) : ''}</span></summary>
        <div class="thread">${t.messages.map(m => `<div class="msg ${m.from}"><div class="tiny muted">${m.from === 'coach' ? `${esc(m.coachName || 'ÜG coach')} · ÜG coach` : 'A climber asked'} · ${esc(msgTime(m.at))}</div><p>${esc(m.text).replace(/\n/g, '<br>')}</p></div>`).join('')}</div></details>`; }).join('');
  }
  // Checks for coach replies now and then (every two minutes at most) so the ? icon can show a dot.
  function coachSync() { const u = (S.auth.session() || {}).id || null; if (coach.uid !== u) Object.assign(coach, { uid: u, threads: null, unread: 0, lastPoll: 0, err: null }); }
  document.addEventListener('input', (e) => { if (['ask-q', 'ask-em', 'ask-share'].includes(e.target.id) && draft.ask) askRead(); });
  function coachPoll(c) { coachSync(); if (onWeb() && hasToken() && Date.now() - coach.lastPoll > 120e3) { coach.lastPoll = Date.now(); loadMine(c.g.id); } }
  const askSafety = `<p class="tiny muted" style="margin:12px 0 0">Ask a Coach isn't an emergency service. If something feels unsafe at the {{place}}, tell the staff member on duty right away. Coaches can't diagnose injuries or medical conditions, and answers here don't replace in-person instruction.</p>`;
  function renderAsk(c) {
    coachSync();
    const st = coachStatus(c.g.id); const a = draft.ask = draft.ask || { openedAt: Date.now(), nonce: uid() }; if (a.emailOn === undefined) a.emailOn = !!c.data.prefs.coachEmailDefault;
    if (st && st.enabled && coach.threads === null) { coach.threads = []; loadMine(c.g.id); }
    if (st && st.enabled) loadCommunity(c.g.id);
    if (a.shareOk === undefined) a.shareOk = false;
    const head = `<header class="top">${back('home', 'Back')}<div class="grow"><h1 style="margin:0">Ask a Coach</h1></div></header>
      <p style="font-size:17px">Have a question about climbing? Our ÜG coaches are here to help you get more out of your climbing journey.</p>${['Admin', 'Manager', 'Setter', 'Staff'].includes((hubMe() || {}).type) ? `<a class="card row nw" href="#coach-inbox" style="text-decoration:none;color:inherit"><div style="flex:1"><b>Answer climbers\' questions</b><div class="small muted">For crag staff</div></div>${icon('next')}</a>` : ''}`;
    if (!st) return `${head}<p class="muted">Loading…</p>`;
    if (!st.enabled) return `${head}<div class="card tint"><b>${st.offline ? 'Ask a Coach works in the live app.' : st.unreachable ? 'Ask a Coach can\'t be reached right now.' : `Ask a Coach isn't open yet at ${esc(c.g.name)}.`}</b><p class="small" style="margin:6px 0 0">${st.unreachable ? 'Please check your connection and try again later.' : 'In the meantime, our staff are happy to help at the front desk.'}</p></div>${askSafety}`;
    const ctxChip = a.context ? `<div class="ctxchip"><span style="flex:1;min-width:0"><span class="tiny muted" style="display:block">About this ${esc(a.context.kind)}</span><b>${esc(a.context.title)}</b></span><button class="icon-btn" style="box-shadow:none;background:none" data-act="ask-ctx-clear" aria-label="Remove the ${esc(a.context.kind)} from your question">${icon('close')}</button></div>` : '';
    const list = coach.threads || [];
    return `${head}
      <section class="card" aria-label="Ask a question"><form id="ask-form" onsubmit="return false">
        ${ctxChip}
        <label class="f" for="ask-q" style="margin-top:0">Your question</label><textarea class="t" id="ask-q" maxlength="2000" rows="5" placeholder="What's something you'd like help with?">${esc(a.q || '')}</textarea>
        <label class="f" for="ask-cat">Category <span class="muted small">(optional)</span></label><select class="t" id="ask-cat"><option value="">Choose a category</option>${ASK_CATS.map(([v, l]) => `<option value="${v}" ${a.cat === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
        ${st.emailUpdates ? `<label class="row nw small" style="gap:10px;margin-top:14px;cursor:pointer"><input type="checkbox" id="ask-em-on" ${a.emailOn ? 'checked' : ''} style="width:20px;height:20px" data-act="ask-em-toggle">Also email me when a coach replies</label>${a.emailOn ? `<input class="t" id="ask-em" type="email" maxlength="120" autocomplete="email" value="${esc(a.email != null ? a.email : c.profile.email || '')}" aria-label="Email for reply notifications" style="margin-top:8px">` : ''}` : ''}
        <label class="row nw small" style="gap:10px;margin-top:14px;cursor:pointer;align-items:flex-start"><input type="checkbox" id="ask-share" ${a.shareOk ? 'checked' : ''} style="width:20px;height:20px;flex:none;margin-top:1px"><span>A coach may share my question and their answer with other climbers. My name isn't shown.</span></label>
        <div aria-hidden="true" style="position:absolute;left:-9999px"><label for="ask-web">Leave empty</label><input id="ask-web" tabindex="-1" autocomplete="off"></div>
        <p id="ask-err" class="small" role="alert" style="color:var(--accentInk);min-height:1.2em;margin:8px 0 4px"></p>
        <button class="btn accent block" data-act="ask-send">${icon('send')}Submit</button>
        <p class="tiny muted" style="margin:10px 0 0">You'll see the answer here under My Questions${st.emailUpdates ? ', and by email if you choose' : ''}. A dot on the ? at the top means a coach has replied.</p>
      </form></section>
      ${askSafety}
      <section class="block" aria-label="My questions"><h2 class="sec">My Questions</h2>
        ${coach.err ? `<p class="small" style="color:var(--accentInk)">${esc(coach.err)} <button class="link small" data-act="ask-reload">Try again</button></p>` : ''}
        ${list.length ? list.map(t => { const [lbl, cls] = QSTATUS[t.status] || QSTATUS.submitted; const last = t.messages[t.messages.length - 1];
          return `<a class="lrow" href="#ask-${esc(t.id)}">${t.unread ? '<i class="udot inline" aria-hidden="true"></i>' : ''}<span style="flex:1;min-width:0"><b class="clamp2">${esc(t.messages[0].text)}</b><span class="row" style="gap:6px;margin-top:4px"><span class="lpill ${cls}">${lbl}</span>${t.unread ? '<span class="lpill ac">New reply</span>' : ''}<span class="tiny muted">${esc(new Date(t.createdAt).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' }))}${t.categoryLabel ? ' · ' + esc(t.categoryLabel) : ''}</span></span>${last.from === 'coach' ? `<span class="small muted" style="display:block;margin-top:4px">${esc(last.coachName || 'Coach')}: ${esc(last.text.slice(0, 90))}${last.text.length > 90 ? '…' : ''}</span>` : ''}</span>${icon('next')}</a>`; }).join('')
          : `<p class="small muted">${coach.threads === null || (hasToken() && !coach.lastPoll) ? 'Loading…' : 'Questions you ask will appear here with the coach\'s answer.'}</p>`}
        <p class="tiny muted">Only you and the ÜG coaching staff can see your questions, unless you let a coach share one. Until account sign-in is added, your questions are linked to this app on this device.</p></section>
      <section class="block" aria-label="Questions from other climbers"><h2 class="sec">Answers for Everyone</h2><p class="small muted" style="margin-top:0">Questions other climbers asked, answered by our coaches.</p>${communityList()}</section>`;
  }
  function renderAskThread(c, id) {
    const t = (coach.threads || []).find(x => x.id === id);
    if (!t) { if (coach.threads === null || !coach.lastPoll) { coach.threads = coach.threads || []; loadMine(c.g.id, true); return `<header class="top">${back('ask', 'Back')}<div class="grow"><h1 style="margin:0">My Question</h1></div></header><p class="muted">Loading…</p>`; }
      return `<header class="top">${back('ask', 'Back')}<div class="grow"><h1 style="margin:0">My Question</h1></div></header><p>That question couldn't be found on this device.</p><a class="btn ghost" href="#ask">Ask a Coach</a>`; }
    if (t.unread) { t.unread = false; coach.unread = Math.max(0, coach.unread - 1); coachFetch('/seen', { gymId: c.g.id, threadId: t.id }).catch(() => {}); }
    const [lbl, cls] = QSTATUS[t.status] || QSTATUS.submitted;
    return `<header class="top">${back('ask', 'Back to Ask a Coach')}<div class="grow"><h1 style="margin:0">My Question</h1><div class="row" style="gap:6px;margin-top:4px"><span class="lpill ${cls}">${lbl}</span>${t.categoryLabel ? `<span class="tiny muted">${esc(t.categoryLabel)}</span>` : ''}</div></div></header>
      ${t.context ? `<p class="small muted" style="margin:0 0 8px">About: <b>${esc(t.context.title)}</b></p>` : ''}
      <div class="thread">${t.messages.map(m => `<div class="msg ${m.from}"><div class="tiny muted">${m.from === 'coach' ? `${esc(m.coachName || 'ÜG coach')} · ÜG coach` : 'You'} · ${esc(new Date(m.at).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }))}</div><p>${esc(m.text).replace(/\n/g, '<br>')}</p></div>`).join('')}</div>
      ${t.shared ? '<p class="small muted">A coach shared this with other climbers under Answers for Everyone. Your name isn\'t shown.</p>' : ''}
      ${t.status === 'submitted' ? '<p class="small muted">Sent to our ÜG coaching team. We\'ll let you know when you receive a response.</p>' : ''}
      <section class="card flat" style="margin-top:14px"><label class="f" for="fu-text" style="margin-top:0">${t.status === 'closed' ? 'Still have a question? Add a follow-up' : 'Add a follow-up'}</label><textarea class="t" id="fu-text" maxlength="2000" rows="3" placeholder="Anything else you'd like to ask?"></textarea>
        <p id="fu-err" class="small" role="alert" style="color:var(--accentInk);min-height:1.2em;margin:6px 0 4px"></p><button class="btn block" data-act="ask-followup" data-id="${esc(t.id)}">Send follow-up</button></section>
      ${askSafety}`;
  }
  const askRead = () => { const a = draft.ask || {}; const sh = document.getElementById('ask-share'); if (sh) a.shareOk = sh.checked; const v = (id) => { const e = document.getElementById(id); return e ? e.value : undefined; }; if (v('ask-q') !== undefined) a.q = v('ask-q'); if (v('ask-cat') !== undefined) a.cat = v('ask-cat'); if (v('ask-em') !== undefined) a.email = v('ask-em'); const on = document.getElementById('ask-em-on'); if (on) a.emailOn = on.checked; };
  // Appearance: dark by default; the choice is kept per device (localStorage 'cj-theme', applied early in index.html).
  const themePref = () => { try { return localStorage.getItem('cj-theme') || 'dark'; } catch (e) { return 'dark'; } };
  H['boulders-ok'] = (el) => { S.me.update(d => { norm(d); d.prefs.bouldersOk = el.checked; }); toast(el.checked ? 'Bouldering tips are on' : 'Lessons and FOCUS are rope-only'); render(); };
  H['theme'] = (el) => { const v = el.dataset.v; try { localStorage.setItem('cj-theme', v); } catch (e) { /* ignore */ } if (v === 'system') document.documentElement.removeAttribute('data-theme'); else document.documentElement.setAttribute('data-theme', v); render(); };
  H['ask-em-toggle'] = () => { askRead(); render(); };
  H['pref-coach-email'] = (el) => { S.me.update(d => { norm(d); d.prefs.coachEmailDefault = el.checked; }); render(); toast(el.checked ? 'Email updates will be suggested' : 'Saved'); };
  H['ask-ctx-clear'] = () => { askRead(); draft.ask.context = null; render(); };
  H['ask-reload'] = () => { coach.err = null; loadMine(ctx().g.id, true); };
  H['ask-send'] = async (el) => {
    askRead(); const c = ctx(); const a = draft.ask; const err = $('#ask-err'); const q = (a.q || '').trim();
    if (q.length < 10) { err.textContent = 'Please write a little more so a coach can help.'; return; }
    if (a.emailOn && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((a.email != null ? a.email : c.profile.email || '').trim())) { err.textContent = 'Please check your email address, or untick the email option.'; return; }
    el.disabled = true; el.textContent = 'Sending…'; err.textContent = '';
    try {
      const j = await coachFetch('/ask', { gymId: c.g.id, name: `${c.profile.firstName} ${(c.profile.lastName || '').slice(0, 1)}`.trim(), question: q, category: a.cat || null, context: a.context || null, shareOk: !!a.shareOk, notifyEmail: a.emailOn ? (a.email != null ? a.email : c.profile.email || '').trim() : null, website: ($('#ask-web') || {}).value || '', elapsedMs: Date.now() - (a.openedAt || 0), nonce: a.nonce });
      if (j.dropped) throw new Error('Your question couldn\'t be sent. Please wait a moment and try again.');
      draft.ask = null; coach.threads = [j.thread, ...(coach.threads || []).filter(x => x.id !== j.thread.id)];
      render(); window.scrollTo(0, 0);
      sheet('Question sent', `<p style="font-size:18px">${icon('check')} Your question has been sent to our ÜG coaching team. We'll let you know when you receive a response.</p><button class="btn block" data-act="close-sheet">Done</button>`);
    } catch (e) { err.textContent = e.message; el.disabled = false; el.innerHTML = `${icon('send')}Submit`; }
  };
  H['ask-followup'] = async (el) => {
    const c = ctx(); const v = (($('#fu-text') || {}).value || '').trim(); const err = $('#fu-err'); if (v.length < 2) { err.textContent = 'Write a short message first.'; return; }
    el.disabled = true; el.textContent = 'Sending…';
    try { const j = await coachFetch('/followup', { gymId: c.g.id, threadId: el.dataset.id, text: v }); coach.threads = (coach.threads || []).map(x => x.id === j.thread.id ? j.thread : x); render(); toast('Follow-up sent to our ÜG coaching team.'); }
    catch (e) { err.textContent = e.message; el.disabled = false; el.textContent = 'Send follow-up'; }
  };
  // Entry points from a lesson, a drill or a focus carry that context into the question.
  function coachBlock(c, l) {
    return `<section class="coach" aria-label="Ask a coach"><p style="margin:0 0 10px">Have a question about this lesson? Ask one of our ÜG coaches.</p><button class="btn ghost sm" data-act="coach-open" data-kind="lesson" data-id="${esc(l.id)}" data-title="${esc(l.title)}">${icon('help')}Ask a Coach</button></section>`;
  }
  H['coach-open'] = (el) => { draft.ask = { openedAt: Date.now(), nonce: uid(), emailOn: !!(S.me.data().prefs || {}).coachEmailDefault, context: { kind: el.dataset.kind || 'lesson', id: el.dataset.id, title: el.dataset.title }, cat: el.dataset.kind === 'lesson' ? 'lesson' : 'technique' }; go('ask'); window.scrollTo(0, 0); };
  H['lesson-focus'] = (el, e) => { if (e) e.preventDefault(); draft.climb = { lesson: el.dataset.l, exclude: [] }; go('focus'); window.scrollTo(0, 0); };
  const lpUpdate = (id, fn) => S.me.update(d => { const l = lessonById(id); d.lessonProgress[id] = d.lessonProgress[id] || { version: l ? l.version : 1 }; fn(d.lessonProgress[id]); });
  // Reviewing a lesson leads straight to a FOCUS that practices it.
  H['lesson-done'] = (el) => { const id = el.dataset.id; lpUpdate(id, p => { p.completedAt = today(); p.completedTs = new Date().toISOString(); }); const f = sync();
    draft.climb = { lesson: id, exclude: [] }; go('focus'); window.scrollTo(0, 0); if (!f.length) toast('Lesson reviewed. Here\'s your FOCUS to practice it.'); };
  H.challenge = (el) => { lpUpdate(el.dataset.id, p => { p.challengeAt = today(); }); const f = sync(); render(); if (!f.length) toast('Practice complete!'); };
  H['undo-challenge'] = (el) => { lpUpdate(el.dataset.id, p => { p.challengeAt = null; }); sync(true); render(); };
  H['save-refl'] = (el) => { const v = $('#refl').value.trim(); lpUpdate(el.dataset.id, p => { p.reflection = v; }); toast('Reflection saved (private)'); };

  /* ---------- weekly check-in: three taps, plus at most one new question ---------- */
  H.checkin = (el) => { draft.ci = { week: Number(el.dataset.w), feel: null, body: null, confidence: null }; ciSheet(); };
  function ciSheet(sugs) {
    const d = draft.ci;
    const ch = (k, opts) => `<div class="chips">${opts.map(([v, l]) => `<button class="chip" data-act="ci-set" data-k="${k}" data-v="${esc(v)}" ${pressed(String(d[k]) === String(v))}>${l}</button>`).join('')}</div>`;
    if (sugs) {
      const q = E.nextQuestion(C, norm(S.me.data()), 'checkin', {}, today());
      setSheet(`${sugs.length ? sugs.map(s => `<div class="card ${s.tone === 'celebrate' ? 'tint' : 'flat'}"><p style="margin:0 0 ${s.action ? '10px' : '0'}">${esc(s.text)}</p>${s.action === 'reduce' ? '<button class="btn sm" data-act="ci-reduce">Adjust next week</button>' : s.action === 'rest' ? '<button class="btn sm" data-act="ci-rest">Make next week a planned break</button>' : ''}</div>`).join('') : '<div class="card tint"><p style="margin:0">Thanks for checking in. See you on the wall!</p></div>'}
        ${q ? questionCard(q, 'checkin') : ''}<p class="tiny muted">We never change your plan without your OK.</p><button class="btn block" data-act="close-sheet">Done</button>`); return;
    }
    sheet(`Week ${d.week} check-in`, `<label class="f" style="margin-top:0">How did this week feel?</label>${ch('feel', [['great', 'Great'], ['good', 'Good'], ['okay', 'Okay'], ['hard', 'Tough']])}
      <label class="f">How is your body?</label>${ch('body', [['good', 'Good'], ['tired', 'Tired'], ['sore-pain', 'Sore or in pain']])}
      <label class="f">How confident do you feel on the wall?</label>${ch('confidence', [[1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5']])}<p class="tiny muted" style="margin:4px 0 0">1 = very nervous · 5 = very confident</p>
      <label class="f" for="ci-win">Anything you're proud of? <span class="muted small">(optional)</span></label><input class="t" id="ci-win" maxlength="200">
      <button class="btn block" style="margin-top:18px" data-act="ci-save">Finish</button><button class="link" data-act="ci-skip">Skip this week</button><p class="tiny muted">How your body feels stays private; {{place}} staff never see it.</p>`);
  }
  H['ci-set'] = (el) => { const v = el.dataset.v; draft.ci[el.dataset.k] = /^\d$/.test(v) ? Number(v) : v; const win = $('#ci-win') ? $('#ci-win').value : ''; ciSheet(); $('#ci-win').value = win; };
  H['ci-save'] = () => { const d = { ...draft.ci, win: $('#ci-win').value.trim(), at: today() }; S.me.update(x => { x.checkins = x.checkins.filter(k => k.week !== d.week); x.checkins.push(d); }); const c = ctx(); render(); ciSheet(E.adaptiveSuggestions(C, c.data, c.t, d)); };
  H['ci-skip'] = () => { S.me.update(x => { x.checkinSkipped = [...(x.checkinSkipped || []), draft.ci.week]; }); closeSheet(); render(); };
  H['ci-reduce'] = () => { closeSheet(); const c = ctx(); const cur = E.targetsForWeek(c.enr, c.week); const days = Math.max(1, cur.activityDays - 1);
    draft.plan = { ...E.buildPlan(C, { ...c.data, answers: { ...c.data.answers, weeklyDays: days } }).targets }; draft.planWhen = 'next'; go('plan'); };
  H['ci-rest'] = () => { const c = ctx(); restWeek(c.week + 1, 'recovery'); closeSheet(); toast(`Week ${c.week + 1} is a planned break. Enjoy it!`); };
  function restWeek(w, reason) { S.me.update(d => { d.enrollment.restWeeks = [...new Set([...(d.enrollment.restWeeks || []), w])]; if (reason) d.enrollment.breakReasons = { ...(d.enrollment.breakReasons || {}), [w]: reason }; }); sync(); render(); }

  /* ---------- snapshots (optional self-ratings) ---------- */
  H.snapshot = (el) => { draft.as = { kind: el.dataset.k, ratings: {} }; asSheet(); };
  function asSheet() {
    const d = draft.as;
    const html = `<p class="muted">${d.kind === 'day90' ? 'Thinking back to Day 1, where are you now? Be generous with yourself.' : 'Rate yourself 1 to 5. These are just for you, so you can see how you change.'}</p>
      ${MEASURES.map(([k, lab, desc]) => `<fieldset style="border:0;padding:0;margin:0 0 16px"><legend class="f" style="margin:0 0 6px">${lab}</legend><div class="chips">${desc.map((t, i) => `<button class="chip" style="padding:8px 14px" data-act="as-rate" data-k="${k}" data-v="${i + 1}" ${pressed(d.ratings[k] === i + 1)}>${i + 1}</button>`).join('')}</div><p class="tiny muted" style="margin:4px 0 0">${d.ratings[k] ? esc(desc[d.ratings[k] - 1]) : `1 = ${esc(desc[0])} · 5 = ${esc(desc[4])}`}</p></fieldset>`).join('')}
      ${d.kind === 'day90' ? `<label class="f" for="as-proud">What are you proudest of? <span class="muted small">(optional)</span></label><textarea class="t" id="as-proud" maxlength="500">${esc(d.proud || '')}</textarea>` : ''}
      <p id="as-err" class="small" role="alert" style="color:var(--accentInk)"></p><button class="btn block" data-act="as-save">Save</button>`;
    if (document.getElementById('sheet-body')) setSheet(html); else sheet(SNAP[d.kind], html);
  }
  H['as-rate'] = (el) => { const p = $('#as-proud'); if (p) draft.as.proud = p.value; draft.as.ratings[el.dataset.k] = Number(el.dataset.v); const sc = document.querySelector('.sheet').scrollTop; asSheet(); document.querySelector('.sheet').scrollTop = sc; };
  H['as-save'] = () => { const d = draft.as; const p = $('#as-proud'); if (MEASURES.some(([k]) => !d.ratings[k])) { $('#as-err').textContent = 'Tap a number for each one. Your best guess is fine.'; return; }
    S.me.update(x => { x.assessments.push({ id: uid(), kind: d.kind, date: today(), ratings: d.ratings, proud: p ? p.value.trim() : undefined, selfReported: true }); });
    closeSheet(); const f = sync(); render(); if (!f.length) toast('Saved. See it on your Progress page.'); };

  /* ---------- progress: five measures ---------- */
  function measures(c) {
    const as = c.data.assessments; const first = as[0]; const last = as[as.length - 1];
    const all = E.statsFor(c.data.logs); const lessons = C.lessons.filter(l => lessonDone(c.data, l)).length;
    const counted = c.weeks.filter(w => !w.rest); const shown = counted.filter(w => w.showUp).length;
    const ci = [...c.data.checkins].sort((a, b) => a.week - b.week).filter(x => x.confidence);
    const fact = { technique: `${plural(all.techniques.size, 'technique')} practiced`, confidence: ci.length >= 2 ? `Check-ins: ${ci[0].confidence} → ${ci[ci.length - 1].confidence} of 5` : 'Tracked in weekly check-ins', fitness: `${plural(all.activityDays, 'active day')} so far`, knowledge: `${lessons} of 13 lessons` };
    const rows = MEASURES.map(([k, lab]) => { const a = first && first.ratings[k]; const b = last && last !== first ? last.ratings[k] : null;
      return `<div class="list-item" style="align-items:flex-start"><div style="flex:1"><b>${lab}</b><div class="small muted">${esc(fact[k])}</div></div><div style="text-align:right;min-width:6.5em">${a ? `<span class="small muted">${a}</span>${b ? ` → <b style="font-size:20px;color:${b > a ? 'var(--ok)' : 'inherit'}">${b}</b>` : ''}<span class="tiny muted"> /5</span>` : '<span class="tiny muted">No snapshot yet</span>'}</div></div>`; }).join('');
    return `${rows}<div class="list-item"><div style="flex:1"><b>Consistency</b><div class="small muted">Weeks you showed up${c.enr.restWeeks.length ? ' (planned breaks not counted against you)' : ''}</div></div><div style="text-align:right"><b style="font-size:20px">${shown}</b><span class="tiny muted"> of ${counted.length}</span></div></div>`;
  }
  function renderProgress(c) {
    const all = E.statsFor(c.data.logs); const lessonsN = C.lessons.filter(l => lessonDone(c.data, l)).length; const totalL = E.lessonList(C).length;
    const ab = achievementBits(c); const evals = ab.evals;
    const proud = E.proudMoments(c.data);
    const shownProud = draft.allProud ? proud : proud.slice(-5);
    const snap = dueSnapshot(c);
    const climbN = new Set(c.data.logs.filter(l => E.CLIMB.includes(l.type)).map(l => l.date)).size;
    const yogaN = c.data.logs.filter(l => E.YOGA.includes(l.type)).length; const strN = c.data.logs.filter(l => E.STRENGTH.includes(l.type)).length;
    const rl = E.recommendedLesson(C, c.data); const rlL = rl ? lessonById(rl.lessonId) : null;
    const newest = ab.recent.slice(0, 3);
    const lbOpen = draft.lookBackOpen ? ' open' : '';
    // Progress, simplified: am I showing up, what's next, then one line each for totals, learning and awards.
    return `<header class="top">${back('home', 'Back to Home')}<div class="grow"><h1 style="margin:0">Progress</h1><div class="muted">Look how far you've come</div></div></header>
      ${secJourney(c)}
      <section class="card flat pstats" aria-label="Journey report and lifetime totals" style="margin-top:12px">
        <a class="pline" href="#report"><span class="pl-k">Report</span><span class="pl-v"><b>${c.done ? 'Your 90-day report' : 'Journey report so far'}</b></span>${icon('next')}</a>
        <a class="pline" href="#activities"><span class="pl-k">Lifetime</span><span class="pl-v"><b>${climbN}</b> climbing ${climbN === 1 ? 'day' : 'days'} · <b>${yogaN}</b> yoga · <b>${strN}</b> strength</span>${icon('next')}</a>
      </section>
      ${secWeek(c, { title: 'Showing up', after: consistencyInline(c) })}
      ${secNextMilestone(c, ab, { single: true })}
      <section class="card flat pstats" aria-label="At a glance">
        <a class="pline" href="${rlL ? '#learn-next' : '#learn'}"><span class="pl-k">Learning</span><span class="pl-v"><b>${lessonsN}</b> of ${plural(totalL, 'lesson')}${bar(lessonsN, totalL, 'ok')}</span><span class="small" style="color:var(--accentInk);font-weight:600">${rlL ? 'Continue' : 'Review'}</span></a>
        <a class="pline" href="#awards"><span class="pl-k">Awards</span><span class="pl-v pl-badges">${newest.length ? newest.map(r => `<span title="${esc(r.def.title)}">${badgeArt(r.def, 36)}</span>`).join('') : '<span class="small muted">Your first one is close</span>'}<span><b>${ab.earnedN}</b> of ${ab.total}</span></span>${icon('next')}</a>
      </section>
      <button class="btn ghost block" style="margin:14px 0 4px" data-act="share-card">${icon('send')} Share my progress</button>
      <details class="card flat lookback"${lbOpen}><summary><div style="flex:1"><h2 style="margin:0">Look back</h2><div class="small muted">Activity history, proud moments, snapshots, week by week</div></div></summary>
        <a class="list-item rowbtn" href="#activities" style="margin-top:10px"><span style="flex:1"><b>Activity history</b><span class="small muted" style="display:block">${plural(c.data.logs.length, 'activity', 'activities')} logged · review or edit</span></span>${icon('next')}</a>
      <section class="block" aria-label="My proud moments" style="margin-top:14px"><div class="row sb"><h2 class="sec" style="margin:0">My proud moments</h2><span class="tiny muted">${icon('lock')} Private</span></div>
        ${proud.length ? shownProud.map(l => `<div class="proud"><p>“${esc(l.text)}”</p><div class="row sb nw"><span class="small muted">${esc(fmtDate(l.date, true))}${l.kind === 'log' && E.categoryOf(l.type) ? ` · ${esc(typeLabel(l.type))}` : l.focusTitle ? ` · ${esc(l.focusTitle)}` : ''}</span><span class="row nw" style="gap:2px"><button class="icon-btn" style="box-shadow:none;background:none" data-act="proud-edit" data-id="${esc(l.id)}" data-kind="${l.kind}" aria-label="Edit this note">${icon('edit')}</button><button class="icon-btn" style="box-shadow:none;background:none" data-act="proud-del" data-id="${esc(l.id)}" data-kind="${l.kind}" aria-label="Delete this note">${icon('trash')}</button></span></div></div>`).join('')
          + (proud.length > 5 ? `<button class="link" data-act="proud-all">${draft.allProud ? 'Show recent only' : `Show all ${proud.length}`}</button>` : '')
          : '<p class="small muted">After a climb, open FOCUS and use "A Moment to Be Proud Of". Your notes collect here, just for you.</p>'}
        </section>

        <section style="margin-top:8px"><div class="row sb"><h3 style="margin:0">How you're growing</h3><button class="btn ghost sm" data-act="snapshot" data-k="${snap || 'extra'}">${snap ? esc(SNAP[snap]) : 'New snapshot'}</button></div>
          <p class="tiny muted" style="margin:6px 0 4px">Ratings are your own (first snapshot → latest).</p>${measures(c)}</section>
        <h3>Week by week</h3>${[...c.weeks].reverse().slice(0, NW()).map(x => `<button class="list-item rowbtn" data-act="recap" data-w="${x.week}"><span style="flex:1"><b>Week ${x.week}</b><span class="small muted" style="display:block">${x.rest ? 'Planned break' : `${x.stats.activityDays} active ${x.stats.activityDays === 1 ? 'day' : 'days'}${x.showUp ? ' · goal met' : ''}`}</span></span>${icon('next')}</button>`).join('')}
        <h3>Benchmark climb (optional)</h3><p class="small muted">Pick a comfortable climb and repeat it now and then to feel the difference. Never a max-effort test.</p>
        ${c.data.benchmarks.length ? `<p class="small">${plural(c.data.benchmarks.length, 'attempt')} recorded, latest ${esc(fmtDate(c.data.benchmarks.slice(-1)[0].date))}.</p>` : ''}<button class="btn ghost sm" data-act="bench">Add an attempt</button>
</details>`;
  }
  document.addEventListener('toggle', (e) => { if (e.target.classList && e.target.classList.contains('lookback')) draft.lookBackOpen = e.target.open; }, true);
  H['proud-all'] = () => { draft.allProud = !draft.allProud; render(); };
  const proudFind = (d, el) => el.dataset.kind === 'reflection' ? (d.reflections || []).find(x => x.id === el.dataset.id) : d.logs.find(x => x.id === el.dataset.id);
  H['proud-edit'] = (el) => { const m = E.proudMoments(S.me.data()).find(x => x.id === el.dataset.id && x.kind === el.dataset.kind); if (!m) return;
    sheet('Edit your note', `<label class="f" for="proud-t" style="margin-top:0">${esc(fmtDate(m.date, true))}${m.kind === 'log' ? ' · ' + esc(typeLabel(m.type)) : m.focusTitle ? ' · ' + esc(m.focusTitle) : ''}</label><textarea class="t" id="proud-t" maxlength="200" placeholder="I am proud that I...">${esc(m.text)}</textarea><button class="btn block" style="margin-top:12px" data-act="proud-save" data-id="${esc(m.id)}" data-kind="${m.kind}">Save</button>`); };
  H['proud-save'] = (el) => { const v = (($('#proud-t') || {}).value || '').trim(); S.me.update(d => { const x = proudFind(d, el); if (!x) return; if (el.dataset.kind === 'reflection') { if (v) x.text = v; else d.reflections = d.reflections.filter(y => y.id !== x.id); } else { if (v) x.accomplishment = v; else delete x.accomplishment; } }); closeSheet(); render(); toast('Saved'); };
  H['proud-del'] = (el) => UI.confirmDialog('Delete this note?', el.dataset.kind === 'reflection' ? 'This removes the note from My proud moments.' : 'The activity stays logged. Only your note is removed.', 'Delete note', () => { S.me.update(d => { if (el.dataset.kind === 'reflection') d.reflections = (d.reflections || []).filter(y => y.id !== el.dataset.id); else { const l = d.logs.find(x => x.id === el.dataset.id); if (l) delete l.accomplishment; } }); render(); toast('Note deleted'); }, true);
  H.bench = () => { const prev = S.me.data().benchmarks.slice(-1)[0] || {};
    sheet('Benchmark attempt', `<label class="f" for="b-route" style="margin-top:0">Route or problem</label><input class="t" id="b-route" maxlength="80" value="${esc(prev.route || '')}" placeholder="e.g. Blue tape, Wall 4">
      <label class="f"><input type="checkbox" id="b-comp"> The original was reset; this is a comparable climb</label><label class="f"><input type="checkbox" id="b-done" checked> Completed it</label>
      ${[['b-diff', 'How hard it felt'], ['b-fore', 'Forearm fatigue'], ['b-conf', 'Confidence']].map(([id, l]) => `<label class="f" for="${id}">${l}: <output id="${id}-o">5</output>/10</label><input type="range" id="${id}" min="1" max="10" value="5" style="width:100%" oninput="document.getElementById('${id}-o').textContent=this.value">`).join('')}
      <button class="btn block" style="margin-top:16px" data-act="bench-save">Save</button>`); };
  H['bench-save'] = () => { const v = (id) => document.getElementById(id); if (!v('b-route').value.trim()) { toast('Name the climb so you can find it again'); return; }
    S.me.update(d => d.benchmarks.push({ id: uid(), date: today(), route: v('b-route').value.trim(), comparable: v('b-comp').checked, completed: v('b-done').checked, difficulty: Number(v('b-diff').value), forearm: Number(v('b-fore').value), confidence: Number(v('b-conf').value) }));
    closeSheet(); render(); toast('Benchmark saved'); };

  /* ---------- awards ---------- */
  function renderAwards(c) {
    const evals = E.evaluateAchievements(C, c.data, c.t); const earned = c.data.earned;
    const visible = evals;
    const recent = Object.entries(earned).sort((a, b) => a[1] < b[1] ? 1 : -1).slice(0, 3).map(([id, d]) => ({ def: C.achievements.achievements.find(a => a.id === id), d })).filter(x => x.def);
    return `<header class="top">${back('progress', 'Back to Progress')}<div class="grow"><h1 style="margin:0">All achievements</h1><div class="muted">${Object.keys(earned).length} earned</div></div></header><p class="muted">The competition is with yourself. Awards celebrate showing up, learning and practicing, not the hardest grade.</p>
      ${recent.length ? `<section class="card"><h3 style="margin:0">Recently earned</h3>${recent.map(r => `<div class="list-item">${badgeArt(r.def, 44)}<div style="flex:1"><b>${esc(r.def.title)}</b><div class="tiny muted">${esc(fmtDate(r.d))}</div></div></div>`).join('')}</section>` : ''}
      ${Object.entries(C.achievements.categories).map(([cat, lab]) => `<h3 style="margin:22px 0 10px">${esc(lab)}</h3><div class="grid3">${visible.filter(e => e.def.category === cat).map(e => { const got = earned[e.def.id];
        return `<button class="badge ${got ? '' : 'locked'}" data-act="award" data-id="${esc(e.def.id)}">${badgeArt(e.def, 72, !got)}<b>${esc(e.def.title)}</b>${got ? `<span class="tiny muted">${esc(fmtDate(got))}</span>` : e.def.hideProgress ? '<span class="tiny muted">Optional</span>' : bar(e.have, e.need, 'ac')}</button>`; }).join('')}</div>`).join('')}`;
  }
  H.award = (el) => { const c = ctx(); const e = E.evaluateAchievements(C, c.data, c.t).find(x => x.def.id === el.dataset.id); const got = c.data.earned[e.def.id];
    sheet(e.def.title, `<div style="display:grid;justify-items:center;text-align:center;gap:10px">${badgeArt(e.def, 144, !got)}<p>${esc(e.def.description)}</p>${got ? `<span class="pill ok">Earned ${esc(fmtDate(got, true))}</span>` : e.def.hideProgress ? '<p class="small muted">Optional. Your own plan matters more.</p>' : `<div style="width:100%">${bar(e.have, e.need, 'ac')}<p class="small muted" style="margin-top:6px">${e.have} of ${e.need}</p></div>`}</div>`); };

  /* ---------- completion report ---------- */
  function renderReport(c) {
    const comp = E.completion(C, c.data, c.t); const since = c.data.logs.filter(l => l.date >= c.enr.startDate); const all = E.statsFor(since);
    const climbDays = new Set(since.filter(l => E.CLIMB.includes(l.type)).map(l => l.date)).size;
    if (!comp.reachedDay90) return `${header(c, 'Completion report')}<div class="card"><p>Your report is ready on Day 90. You're on Day ${c.day}.</p>${comp.items.map(i => `<div class="goal"><span>${esc(i.label)}</span><span class="small muted">${Math.min(i.have, i.need)} of ${i.need}</span>${bar(i.have, i.need, i.have >= i.need ? 'ok' : '')}</div>`).join('')}</div>`;
    const as = c.data.assessments; const first = as[0]; const last = [...as].reverse().find(a => a.kind === 'day90') || as[as.length - 1];
    const endDate = E.addDays(c.enr.startDate, 89 + (c.enr.pauses || []).reduce((n, p) => n + (p.to ? E.dayDiff(p.from, p.to) : 0), 0));
    const lessons = C.lessons.filter(l => lessonDone(c.data, l)).length; const earnedN = Object.values(c.data.earned).filter(d => d >= c.enr.startDate).length;
    const cert = `${c.profile.firstName} completed the 90-Day Climbing Journey at ${c.g.fullName}: ${climbDays} climbing sessions, ${lessons} lessons and ${earnedN} achievements. Climb smarter. Move better. Build confidence. Enjoy the journey.`;
    const b = c.data.benchmarks;
    return `${header(c, 'Look how far you\'ve come')}
      <div class="cert"><svg viewBox="0 0 300 70" style="width:100%;max-width:300px;opacity:.9" aria-hidden="true"><path d="M10 60 L80 22 L120 44 L170 10 L220 40 L290 18" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="3 5"/>${[[10, 60], [80, 22], [120, 44], [170, 10], [220, 40], [290, 18]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i === 5 ? 8 : 5}" fill="${i === 5 ? 'var(--accent)' : '#fff'}"/>`).join('')}</svg>
        <div class="small" style="opacity:.8;margin-top:8px">Certificate of completion</div><h1 style="color:#fff;margin:6px 0">${esc(c.profile.firstName)} ${esc(c.profile.lastName)}</h1><p style="margin:0">completed the 90-Day Climbing Journey</p><p class="small" style="opacity:.8">${esc(c.g.fullName)} · ${esc(fmtDate(c.enr.startDate, true))} to ${esc(fmtDate(endDate, true))}</p>
        <div class="row" style="justify-content:center;margin-top:10px;gap:8px"><span class="pill" style="background:rgb(255 255 255/.18);color:#fff">Reached Day 90</span>${comp.allMet ? '<span class="pill" style="background:var(--accent);color:#fff">All objectives complete</span>' : ''}</div></div>
      <div class="row" style="margin:12px 0 16px"><button class="btn ghost sm" data-act="copy-share" data-t="${esc(cert)}">Copy shareable summary</button><span class="tiny muted">First name and totals only.</span></div>
      <div class="grid3" style="margin-bottom:14px">${[[climbDays, 'Climbing sessions'], [all.activityDays, 'Active days'], [comp.items[0].have, 'Weeks showing up'], [lessons, 'Lessons'], [all.techniques.size, 'Techniques'], [earnedN, 'Achievements']].map(([n, l]) => `<div class="stat"><b>${n}</b><span>${l}</span></div>`).join('')}</div>
      <section class="card"><h2>Journey objectives</h2>${comp.items.map(i => `<div class="goal"><span>${i.have >= i.need ? icon('check') : ''} ${esc(i.label)}</span><span class="small muted">${Math.min(i.have, i.need)} of ${i.need}</span>${bar(i.have, i.need, i.have >= i.need ? 'ok' : '')}</div>`).join('')}
        ${comp.allMet ? '' : '<p class="small">Life happens. Keep going at your own pace; your objectives stay open with no deadline.</p>'}${comp.items.some(i => i.id === 'reflect' && i.have < 1) ? `<button class="btn sm" data-act="snapshot" data-k="day90">Write my Day 90 reflection</button>` : ''}</section>
      <section class="card"><h2>How you've grown</h2>${measures(c)}${last && last.proud ? `<div class="callout" style="margin-top:12px"><b>Proudest of:</b> ${esc(last.proud)}</div>` : ''}</section>
      ${b.length >= 2 ? `<section class="card"><h2>Benchmark climb</h2><p>${esc(b[0].route)}: effort <b>${b[0].difficulty}</b> → <b>${b[b.length - 1].difficulty}</b>/10, forearms <b>${b[0].forearm}</b> → <b>${b[b.length - 1].forearm}</b>/10, confidence <b>${b[0].confidence}</b> → <b>${b[b.length - 1].confidence}</b>/10.</p>${b[b.length - 1].comparable ? '<p class="tiny muted">Latest attempt was on a comparable route after a reset, so it\'s not an exact comparison.</p>' : ''}</section>` : ''}
      <section class="card"><h2>What's next?</h2><ul style="padding-left:20px"><li>Keep your weekly routine going. Show up, learn and focus carry on, and lifetime awards keep counting.</li><li>Update your goals any time in <a href="#prefs">My goals &amp; preferences</a>.</li><li>Ask the front desk about ${esc(c.g.rewards[0] || 'your finisher reward')}.</li></ul>
        <p class="small muted">More programs are on the way: Become a Better Boulderer, Climb With Confidence, Climbing for Life and others.</p></section>`;
  }
  H['copy-share'] = (el) => UI.copyDialog('Shareable summary', el.dataset.t, 'Paste this anywhere. It doesn\'t include private information.');

  /* ---------- profile and preferences ---------- */
  const LEVEL_INFO = { 'getting-started': 'Gentler variations with more support. Great for your first months.', developing: 'The standard version of each drill and lesson practice.', experienced: 'More challenging variations for climbers with solid foundations.' };
  function renderProfile(c) {
    const t = E.targetsForWeek(c.enr, c.week); const rt = E.ringTargets(t, c.data.answers); const set = S.settings.get(); const lvl = E.lessonLevel(C, c.data);
    const a = c.data.answers; const lbl = (q, v) => { const o = q.options.find(x => String(x.value) === String(v)); return o ? o.label : null; };
    const ans = (id) => { const q = OB().find(x => x.id === id); if (!q) return ''; const v = a[id]; return Array.isArray(v) ? v.map(x => lbl(q, x)).filter(Boolean).join(', ') : (lbl(q, v) || ''); };
    const qt = (id, fb) => (OB().find(x => x.id === id) || {}).topic || fb;
    // One row per starting answer, in the same order as sign-up. Tap to change.
    const row = (title, val, attrs, none) => `<button class="list-item prow" ${attrs}><div style="flex:1;min-width:0"><b>${esc(title)}</b><div class="small ${val ? '' : 'muted'}">${val ? esc(val) : (none || 'Not answered')}</div></div>${icon('edit')}</button>`;
    const goals = [rt.climbing && plural(rt.climbing, 'climbing day'), rt.yoga && `${rt.yoga} yoga`, rt.strength && `${rt.strength} strength`].filter(Boolean).join(' · ');
    const plan = climbPlan(c.data); const buddies = S.buddies.list();
    const open = draft.profOpen || {};
    const group = (key, title, sub, body) => `<details class="card pgroup" data-k="${key}"${open[key] ? ' open' : ''}><summary><div style="flex:1"><h2 style="margin:0">${title}</h2><div class="small muted">${sub}</div></div></summary><div class="pbody">${body}</div></details>`;
    const chk = (attrs, on, title, sub) => `<label class="row nw ptoggle"><input type="checkbox" ${attrs} ${on ? 'checked' : ''}><span><b style="font-weight:600">${title}</b>${sub ? `<span class="small muted" style="display:block">${sub}</span>` : ''}</span></label>`;
    return `<header class="top">${back('home', 'Back')}<div class="grow"><h1 style="margin:0">Profile</h1></div></header>
      <section class="card"><div class="row nw"><span class="icon-btn" style="width:56px;height:56px;font-size:20px;font-weight:700;color:var(--brandInk)">${esc(c.profile.firstName[0])}${esc((c.profile.lastName || ' ')[0])}</span><div style="flex:1"><h2 style="margin:0">${esc(c.profile.firstName)} ${esc(c.profile.lastName)}</h2><div class="small muted">${esc(c.profile.email)} · ${esc(c.g.name)}</div><div class="small muted">Day ${Math.max(c.day, 0)} of 90 · started ${esc(fmtDate(c.enr.startDate))}</div></div></div>
        <div class="row" style="margin-top:12px"><a class="btn ghost sm" href="#progress">My progress</a><a class="btn ghost sm" href="#awards">Awards</a><a class="btn ghost sm" href="#activities">My activities</a></div></section>
      <section class="card"><h2 style="margin:0">My starting answers</h2><p class="small muted" style="margin:4px 0 4px">What you told us when you started. Tap any one to change it. We'll also check in every few weeks to see if your pace or comfort with height has changed.</p>
        ${row(qt('stage', "Where I'm at"), ans('stage'), 'data-act="edit-ob" data-q="stage"')}
        ${row(qt('goals', 'My goals'), ans('goals'), 'data-act="edit-ob" data-q="goals"')}
        ${row('Weekly goal', `${plural(t.activityDays, 'active day')}${goals ? ` · ${goals}` : ''}`, 'data-act="change-plan"')}
        ${row(qt('activities', 'Activities'), ans('activities'), 'data-act="edit-ob" data-q="activities"')}
        ${row(qt('belay', 'Belay experience'), ans('belay'), 'data-act="edit-ob" data-q="belay"')}
        ${startPQ(c, row)}
        ${row('Practice level', (LEVELS.find(x => x[0] === lvl) || [, ''])[1], 'data-act="level-sheet"')}
        ${row('My climbing plan', plan ? `I'll climb ${planSentence(c.data, c.g)}` : '', 'data-act="go-climb-plan"', 'No plan yet. Tap to make one')}
      ${group('stay', 'Reminders &amp; buddy', [plan && c.data.prefs.calendarAddedAt ? 'Calendar on' : 'Calendar', buddies.length ? `buddy: ${esc(buddies.map(b => b.firstName).join(', '))}` : 'buddy', 'Home Screen'].join(' · '),
        `<div class="pitem"><div class="row sb"><b>Calendar reminders</b><button class="btn sm" data-act="plan-calendar" ${plan ? '' : 'disabled'}>${icon('calendar')} Add</button></div><p class="small muted">${plan ? (c.data.prefs.calendarAddedAt ? `Added ${esc(fmtDate(c.data.prefs.calendarAddedAt))}. Add again if you change your plan.` : 'Put your climbing plan in your phone\'s calendar, with an alert before each session.') : 'Make a climbing plan first, then add it to your calendar.'}</p></div>
        <div class="pitem"><div class="row sb"><b>Climbing buddy</b><a class="btn sm" href="#buddy">${buddies.length ? 'Manage' : 'Invite'}</a></div><p class="small muted">${buddies.length ? `You and ${esc(buddies.map(b => b.firstName).join(', '))} can see each other's week and send cheers.` : 'Pair up with a friend to see each other\'s week and send cheers.'}</p></div>
        <div class="pitem"><div class="row sb"><b>Home Screen</b><button class="btn sm" data-act="install-app">Add ClimbCoach</button></div><p class="small muted">Quick access and a one-tap "I climbed today" shortcut.</p></div>
        ${chk('data-act="pref-coach-email"', c.data.prefs.coachEmailDefault, 'Suggest email updates for Ask a Coach', 'Replies always show in the app, with a dot on the ?. You can still choose for each question. Email is sent only when the {{place}} has it switched on.')}`)}
      ${group('journey', 'Breaks &amp; pauses', c.paused ? 'Journey paused' : 'Planned breaks never count against you',
        `<div class="row"><button class="btn ghost sm" data-act="rest-menu">${icon('moon')}Plan a break</button>${c.paused ? `<button class="btn ghost sm" data-act="resume">${icon('play')}Resume</button>` : `<button class="btn ghost sm" data-act="pause">${icon('pause')}Pause journey</button>`}</div>`)}
      ${group('settings', 'Settings &amp; privacy', 'Bouldering, appearance, text size, sharing, your data',
        `<label class="row nw ptoggle"><input type="checkbox" data-chg="boulders-ok" ${(c.data.prefs || {}).bouldersOk ? 'checked' : ''} style="width:22px;height:22px;flex:none"><span><b>Boulders OK</b><span class="small muted" style="display:block">Show bouldering tips in lessons and FOCUS. Best for experienced climbers who boulder regularly.</span></span></label>
        <div class="pitem"><b>Appearance</b><div class="chips" role="group" aria-label="Appearance" style="margin-top:8px">${[['dark', 'Dark'], ['light', 'Light'], ['system', 'Match my device']].map(([v, l]) => `<button class="chip" data-act="theme" data-v="${v}" aria-pressed="${themePref() === v}">${l}</button>`).join('')}</div></div>
        ${chk('id="lgtext"', set.largeText, 'Larger text', '')}
        ${chk('id="share"', c.data.privacy.shareProgressWithStaff, 'Share my snapshot ratings with {{place}} staff', 'Staff see activity counts so they can help members succeed. They never see notes, reflections, check-in answers about your body, or your personalization answers.')}
        <div class="row" style="margin-top:12px"><button class="btn ghost sm" data-act="export">Export my data</button><button class="btn ghost sm" data-act="delete-account">Delete my account</button></div>`)}
      ${!demoOK() ? '' : group('demo', 'Demo tools', 'Move the date, content check, reset', `<p class="small muted">Move the date to see later weeks, check-ins and Day 90.</p>
        <div class="row"><button class="btn ghost sm" data-act="time" data-d="-7">−7 days</button><button class="btn ghost sm" data-act="time" data-d="1">+1 day</button><button class="btn ghost sm" data-act="time" data-d="7">+7 days</button><button class="btn ghost sm" data-act="time" data-d="0">Real date</button></div>
        <p class="small">Simulated today: <b>${esc(fmtDate(c.t, true))}</b>${set.demoOffset ? ` (${set.demoOffset > 0 ? '+' : ''}${set.demoOffset} days)` : ''}</p>
        <div class="row"><button class="btn ghost sm" data-act="content-check">Content check${C.problems.length ? ` (${C.problems.length})` : ''}</button><a class="btn ghost sm" href="tests/index.html" target="_blank" rel="noopener">Run engine tests</a><button class="btn ghost sm" data-act="reset-demo">Reset demo data</button></div>`)}
      ${S.me.staffRoles().length ? '<button class="btn ghost block" data-act="staff-console" style="margin-bottom:10px">Back to staff console</button>' : ''}<button class="btn block" data-act="signout" style="margin-bottom:20px">Sign out</button>
      ${aboutCard(c)}`;
  }
  // Progressive answers that are asked at sign-up (pace, comfort with height), plus time away for returning climbers.
  function startPQ(c, row) {
    const pa = c.data.prefs.answers; const lbl = (q, v) => (q.options.find(o => String(o.value) === String(v)) || {}).label || '';
    const qs = C.questions.progressive.filter(q => q.askAtStart || (q.whenStage && q.whenStage.includes(c.data.answers.stage)));
    return qs.map(q => { const log = (c.data.prefs.answerLog || []).filter(x => x.q === q.id);
      const trail = q.trackChanges && log.length > 1 ? `<button class="link tiny ptrail" data-act="pq-history" data-q="${esc(q.id)}">${log.map(x => esc(lbl(q, x.to).split(',')[0])).join(' → ')} · See your progress</button>` : '';
      return row(q.topic || q.title, q.id in pa ? lbl(q, pa[q.id]) : '', `data-act="edit-pq" data-q="${esc(q.id)}"`) + trail; }).join('');
  }
  H['pq-history'] = (el) => { const c = ctx(); const q = C.questions.progressive.find(x => x.id === el.dataset.q); const lbl = (qq, v) => (qq.options.find(o => String(o.value) === String(v)) || {}).label || '';
    sheet(q.topic || 'Your progress', changeHistory(c, q, lbl) + '<button class="btn block" style="margin-top:12px" data-act="close-sheet">Done</button>'); };
  // About ClimbCoach: who made the app, with an invite to Matt's Tuesday class.
  function aboutCard(c) {
    const cls = ((c.g.classes || []).find(x => x.id === 'intro-to-climb') || {}); const url = cls.bookingUrl || (c.g.website || '');
    return `<section class="card flat about" style="margin-bottom:24px"><h2>About ClimbCoach</h2>
      <p>ClimbCoach was created by Matthew Stone. Matt started climbing in college in 1998 and taught code and design at the college level for 12 years. He then worked with tech education startups and coding bootcamps before opening Übergrippen Castle Rock.</p>
      <p>He built ClimbCoach to give every climber the kind of steady, encouraging coaching he loves to give in person.</p>
      <div class="callout"><b>Climb with Matt.</b> Join his climbing technique class on Tuesday nights at 7 PM. It's tailored to you, from getting comfortable with heights to climbing harder routes.</div>
      ${url ? `<a class="btn block" href="${esc(url)}" target="_blank" rel="noopener" style="margin-top:12px">Enroll in Tuesday class</a>` : ''}</section>`;
  }
  H['level-sheet'] = () => { const lvl = E.lessonLevel(C, S.me.data());
    sheet('Practice level', `<div class="vstack">${LEVELS.map(([v, l]) => `<button class="opt" data-act="set-level" data-v="${v}" ${pressed(lvl === v)}><span class="dot"></span><span><b style="font-weight:600">${l}</b><span class="small muted" style="display:block">${esc(LEVEL_INFO[v])}</span></span></button>`).join('')}</div><p class="tiny muted" style="margin:10px 0 0">Everyone gets the same lessons. Your level chooses which variation you see first in lessons and FOCUS.</p>`); };
  H['go-climb-plan'] = () => go('climb-plan');
  document.addEventListener('toggle', (e) => { if (e.target.classList && e.target.classList.contains('pgroup')) { draft.profOpen = { ...(draft.profOpen || {}), [e.target.dataset.k]: e.target.open }; } }, true);
  // Private history for tracked answers (e.g. comfort with height): each change, when, and what helped.
  function changeHistory(c, q, lbl) {
    const log = (c.data.prefs.answerLog || []).filter(x => x.q === q.id); if (!log.length) return '';
    return `<div class="anshist">${log.map(x => `<div class="small"><span class="muted">${esc(fmtDate(x.date, true))}</span> · ${x.from == null ? 'Started at' : 'Changed to'} <b>${esc(lbl(q, x.to) || '')}</b>${x.why ? `<div class="tiny" style="margin-top:2px">What helped: “${esc(x.why)}”</div>` : ''}</div>`).join('')}<p class="tiny muted" style="margin:6px 0 0">${icon('lock')} Private to you.</p></div>`;
  }
  function renderPrefs(c) {
    const a = c.data.answers; const pa = c.data.prefs.answers; const lbl = (q, v) => { const o = q.options.find(x => String(x.value) === String(v)); return o ? o.label : null; };
    const pqs = C.questions.progressive.filter(q => !q.whenStage || q.whenStage.includes(a.stage));
    return `<header class="top">${back('profile', 'Back to profile')}<div class="grow"><h1 style="margin:0">More about me</h1></div></header>
      <p class="muted">Change anything here, any time. We use it to tailor tips, sessions and class suggestions.</p>
      <section class="card"><h2>What we've learned about you</h2><p class="small muted">We ask these when you start, then check in every few weeks to see if anything has changed. Change them here any time.</p>
        ${pqs.map(q => `<button class="list-item" style="width:100%;background:none;border-left:0;border-right:0;border-top:0;text-align:left;cursor:pointer;color:inherit" data-act="edit-pq" data-q="${q.id}"><div style="flex:1"><b>${esc(q.topic || q.title)}</b><div class="small ${q.id in pa ? '' : 'muted'}">${esc(q.id in pa ? lbl(q, pa[q.id]) : 'Not answered yet')}</div></div>${icon('edit')}</button>${q.trackChanges ? changeHistory(c, q, lbl) : ''}`).join('')}</section>
      <p class="small muted">Your starting answers, weekly goal and practice level are on your <a href="#profile">profile</a>.</p>`;
  }
  H['edit-ob'] = (el) => { const q = OB().find(x => x.id === el.dataset.q); const v = S.me.data().answers[q.id]; draft.edit = q.type === 'multi' ? [...(v || [])] : v;
    const draw = () => `${q.help ? `<p class="muted small">${esc(q.help)}</p>` : ''}<div class="chips">${q.options.map(o => `<button class="chip" data-act="eo-pick" data-v="${esc(o.value)}" ${pressed(q.type === 'multi' ? draft.edit.includes(o.value) : String(draft.edit) === String(o.value))}>${esc(o.label)}</button>`).join('')}</div>
      ${q.id === 'weeklyDays' ? '<p class="small muted" style="margin-top:10px">Saving takes you to "Adjust my week" so you can choose when it starts.</p>' : ''}<button class="btn block" style="margin-top:16px" data-act="eo-save" data-q="${q.id}">Save</button>`;
    draft.editDraw = draw; sheet(q.title, draw()); };
  H['eo-pick'] = (el) => { const q = OB().find(x => x.id === document.querySelector('[data-act=eo-save]').dataset.q); const o = q.options.find(x => String(x.value) === el.dataset.v);
    if (q.type === 'multi') { const ex = q.exclusive || []; draft.edit = draft.edit.includes(o.value) ? draft.edit.filter(x => x !== o.value) : ex.includes(o.value) ? [o.value] : [...draft.edit.filter(x => !ex.includes(x)), o.value]; } else draft.edit = o.value; setSheet(draft.editDraw()); };
  H['eo-save'] = (el) => { const id = el.dataset.q; const v = draft.edit;
    if (id === 'weeklyDays') { closeSheet(); const c = ctx(); draft.plan = { ...E.buildPlan(C, { ...c.data, answers: { ...c.data.answers, weeklyDays: v } }).targets }; draft.planWhen = 'next'; go('plan'); return; }
    S.me.update(d => { d.answers = { ...d.answers, [id]: v }; d.answersHistory.push({ at: today(), answers: d.answers }); }); closeSheet(); render(); toast('Saved'); };
  H['edit-pq'] = (el) => { const q = C.questions.progressive.find(x => x.id === el.dataset.q); const cur = S.me.data().prefs.answers[q.id];
    sheet(q.topic || 'Preference', `<h3>${esc(q.title)}</h3>${q.help ? `<p class="small muted">${esc(q.help)}</p>` : ''}<div class="chips">${q.options.map(o => `<button class="chip" data-act="pq-save" data-q="${q.id}" data-v="${esc(o.value)}" ${pressed(String(cur) === String(o.value))}>${esc(o.label)}</button>`).join('')}</div>${cur != null ? `<button class="link" data-act="pq-clear" data-q="${q.id}">Clear my answer</button>` : ''}${q.private ? '<p class="tiny muted">Private: never shared with {{place}} staff.</p>' : ''}`); };
  H['pq-save'] = (el) => { const opt = answerQuestion(el.dataset.q, el.dataset.v); sync(true); if (opt.better) { whySheet(el.dataset.q, 'sheet'); render(); return; } closeSheet(); render(); toast('Saved'); };
  H['pq-clear'] = (el) => { S.me.update(d => { delete d.prefs.answers[el.dataset.q]; }); closeSheet(); render(); };
  document.addEventListener('change', (e) => {
    if (e.target.id === 'share') { S.me.update(d => { d.privacy.shareProgressWithStaff = e.target.checked; }); toast('Privacy setting saved'); }
    if (e.target.id === 'lgtext') { S.settings.set({ largeText: e.target.checked }); render(); }
  });
  H['rest-menu'] = () => { const c = ctx(); draft.brk = { week: c.week, reason: null };
    const draw = () => `<p>Breaks are part of a sustainable routine. A planned break pauses your streak instead of breaking it, keeps everything you've earned, and never counts as a missed week. We'll suggest a gentle return afterwards.</p>
      <label class="f">Which week?</label><div class="chips"><button class="chip" data-act="brk-week" data-v="${c.week}" ${pressed(draft.brk.week === c.week)}>This week (Week ${c.week})</button><button class="chip" data-act="brk-week" data-v="${c.week + 1}" ${pressed(draft.brk.week === c.week + 1)}>Next week</button></div>
      <label class="f">Reason <span class="muted small">(optional, private)</span></label><div class="chips">${C.engagement.breakReasons.map(r => `<button class="chip" data-act="brk-reason" data-v="${r.value}" ${pressed(draft.brk.reason === r.value)}>${esc(r.label)}</button>`).join('')}</div>
      <button class="btn block" style="margin-top:18px" data-act="brk-save">Plan my break</button><p class="small muted">Need longer than a week? Pause your journey instead; your day count stops until you return.</p>`;
    draft.brkDraw = draw; sheet('Plan a break', draw()); };
  H['brk-week'] = (el) => { draft.brk.week = Number(el.dataset.v); setSheet(draft.brkDraw()); };
  H['brk-reason'] = (el) => { draft.brk.reason = draft.brk.reason === el.dataset.v ? null : el.dataset.v; setSheet(draft.brkDraw()); };
  H['brk-save'] = () => { const b = draft.brk; closeSheet(); restWeek(b.week, b.reason); toast(`Week ${b.week} is a planned break. Enjoy it!`); };
  H.pause = () => UI.confirmDialog('Pause your journey?', 'Your day count stops while paused. Everything you\'ve earned is kept, and you can still log activities.', 'Pause', () => { S.me.update(d => { d.enrollment.pauses.push({ from: today(), to: null }); d.enrollment.status = 'paused'; }); render(); toast('Journey paused'); });
  H.resume = () => { S.me.update(d => { const p = d.enrollment.pauses.find(x => x.to == null); if (p) { if (p.from === today()) d.enrollment.pauses = d.enrollment.pauses.filter(x => x !== p); else p.to = today(); } d.enrollment.status = 'active'; }); sync(); render(); toast('Welcome back! Pick up right where you left off.'); };
  H.export = () => UI.copyDialog('Your data', JSON.stringify(S.me.exportAll(), null, 2), 'Everything stored about you, as JSON. In the hosted app this downloads as a file.');
  H['delete-account'] = () => UI.confirmDialog('Delete your account?', 'This permanently removes your profile, activity history and achievements from this demo.', 'Delete my account', () => { S.me.deleteAccount(); draft = {}; go('home'); render(); }, true);
  H.time = (el) => { const d = Number(el.dataset.d); S.settings.set({ demoOffset: d === 0 ? 0 : (S.settings.get().demoOffset || 0) + d }); sync(); render(); };
  H['content-check'] = () => sheet('Content check', C.problems.length ? `<p>${C.problems.length} issue${C.problems.length > 1 ? 's' : ''} found in /content:</p>${C.problems.map(p => `<p class="small"><b>${esc(p.file)}</b>: ${esc(p.msg)}</p>`).join('')}` : `<p>All ${C.lessons.length + (C.trackLessons || []).length} lessons, questions, achievements and settings loaded and passed validation.</p><p class="small muted">${C.lessons.filter(l => l && l.reviewStatus === 'draft').length} lessons are still marked draft, awaiting staff review.</p>`);
  H['reset-demo'] = () => UI.confirmDialog('Reset the demo?', 'This clears everything saved in this browser and restores the sample accounts.', 'Reset', () => { S.settings.resetDemo(); draft = {}; location.hash = ''; render(); toast('Demo data reset'); }, true);
  // Everyone signs out of all the apps together. Admins get the demo accounts first, to switch between them.
  function signOutAll() { demoTab(null); S.auth.signOut(); if (root.UG_SIGNOUT && !(root.UGDEMO_ADMIN && root.UGDEMO_ADMIN())) { root.UG_SIGNOUT(); return true; } return false; }
  H.signout = () => { setStaffView('console'); if (signOutAll()) return; draft = {}; location.hash = ''; render(); };

  root.CJ.App = { start, render, sync, reloadContent, signOutAll };
})(window);
