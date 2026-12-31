// Übergrippen apps: shared phone-first shell.
// Gives every app the same top-left corner: a back button to My Apps, then the app's
// picture icon (assets/app-icons, the same ones My Apps uses) and its name. Also keeps the
// top bar and bottom tab bar fixed on phones (sizes go into --ug-top / --ug-bottom).
// Use: <script src="../assets/ug-shell.js" data-app="jk|setting|camp|chat|dash" defer></script>
(function () {
  var me = document.currentScript;
  var app = (me && me.dataset.app) || '';
  var home = (me && me.dataset.home) || (me ? new URL('../', me.src).href : '/');  // My Apps = the folder above assets/
  var root = document.documentElement;
  root.setAttribute('data-ug-app', app);

  // The dashboard is open to everyone, so every app shows the back button.
  var DASH_FOR_EVERYONE = true;
  var showBack = DASH_FOR_EVERYONE;
  try { showBack = showBack || localStorage.getItem('ug_dash_ok') === '1'; } catch (e) {}
  if (showBack) root.classList.add('ug-dash');

  var BRAND = { jk: '.topbar > .brand', setting: 'header .top > .brand', camp: 'header.top > .brand', chat: '#root header > .brand', ideas: 'header .top > .brand', league: '.top > .logo, .adm > aside > img, .adtop > .logo', coach: '.apphead > .brandlink', mile: '.topbar > .logo, .aside > .logo, .si-brand' }[app];
  // [icon, name, link to the app's own first screen]. Apps with one copy per crag also show the crag.
  var INFO = { jk: ['juggerknot', 'Jüggerknots', '#/'], setting: ['setting', 'ÜG Route Setting'], camp: ['camp', 'CampGrippen'], chat: ['crag-chat', 'CragChat'], ideas: ['', 'Tasks'], league: ['league', 'League', '#home'], coach: ['climbcoach', 'ClimbCoach', '#home'], mile: ['mile-high', 'Mile High'] }[app];
  var CRAG = /^(jk|camp|league)$/.test(app) ? (/-den\//.test(location.pathname) ? 'Denver' : 'Castle Rock') : '';
  var ART = me ? new URL('app-icons/', me.src).href : '../assets/app-icons/';
  var TASKS = '<span class="ug-tile"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 6 1.5 1.5L8 5M4 12l1.5 1.5L8 11M4 18l1.5 1.5L8 17M12 6.5h8M12 12.5h8M12 18.5h8"/></svg></span>';
  // The same name lettering everywhere, whatever fonts an app uses
  if (INFO) { var f = document.createElement('link'); f.rel = 'stylesheet'; f.href = 'https://fonts.googleapis.com/css2?family=Archivo:wght@800&display=swap'; document.head.appendChild(f); }
  var TOP = { jk: '.topbar', setting: 'header', camp: 'header.top', chat: '#root header', dash: '#app > header', ideas: 'header', league: '.top', mile: '.topbar' }[app];
  var BOTTOM = { jk: '#nav', setting: '#tabbar', camp: '#tabbar', chat: '#root .app > nav', dash: '#app > nav', league: '.nav', mile: '.bnav' }[app];
  var ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H5M11 5l-7 7 7 7"/></svg>';

  function addBack() {
    if (!BRAND || !showBack) return;
    var list = document.querySelectorAll(BRAND);
    for (var i = 0; i < list.length; i++) {
      var b = list[i];
      if (b.parentElement.classList.contains('ug-lead')) {   // already there: just keep the small line current
        var sm = b.parentElement.querySelector('.ug-name small'), t = b.getAttribute('data-ug-sub');
        if (sm && t && sm.textContent !== t) sm.textContent = t;
        continue;
      }
      var lead = document.createElement('div');
      lead.className = 'ug-lead';
      b.parentNode.insertBefore(lead, b);
      var a = document.createElement('a');
      a.className = 'ug-back';
      a.href = home;
      a.setAttribute('aria-label', 'Back to My Apps');
      a.innerHTML = ICON;
      lead.appendChild(a);
      if (INFO) {
        var sub = b.getAttribute('data-ug-sub') || CRAG, n = document.createElement(INFO[2] ? 'a' : 'span');
        n.className = 'ug-app';
        if (INFO[2]) { n.href = INFO[2]; n.setAttribute('aria-label', INFO[1] + (sub ? ', ' + sub : '') + ' home'); }
        n.innerHTML = (INFO[0] ? '<img src="' + ART + INFO[0] + '.webp" alt="" width="44" height="44">' : TASKS) + '<span class="ug-name"><b>' + INFO[1] + '</b>' + (sub ? '<small></small>' : '') + '</span>';
        if (sub) n.querySelector('small').textContent = sub;
        lead.appendChild(n);
        b.classList.add('ug-old');   // the app's own logo stays in the page, hidden
      }
      lead.appendChild(b);
    }
  }

  var last = '';
  function measure() {
    var t = TOP && document.querySelector(TOP);
    var b = BOTTOM && document.querySelector(BOTTOM);
    var th = t ? t.offsetHeight : 0;
    var bh = 0;
    if (b && !b.hidden) {
      var cs = getComputedStyle(b);
      if (cs.position === 'fixed' && cs.display !== 'none') bh = b.offsetHeight;
    }
    var key = th + '/' + bh;
    if (key === last) return;
    last = key;
    root.style.setProperty('--ug-top', th + 'px');
    root.style.setProperty('--ug-bottom', bh + 'px');
  }

  var queued = false;
  function update() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(function () { queued = false; addBack(); measure(); });
  }

  function start() {
    addBack();
    measure();
    new MutationObserver(update).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'data-ug-sub'] });
    addEventListener('resize', update);
    addEventListener('orientationchange', update);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
