// Übergrippen apps: shared phone-first shell.
// Adds a "back to My Apps" button next to each app's logo, and keeps the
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

  var BRAND = { jk: '.topbar > .brand', setting: 'header .top > .brand', camp: 'header.top > .brand', chat: '#root header > .brand', ideas: 'header .top > .brand', league: '.top > .logo', coach: '.apphead > .brandlink', mile: '.topbar > .logo' }[app];
  var TOP = { jk: '.topbar', setting: 'header', camp: 'header.top', chat: '#root header', dash: '#app > header', ideas: 'header', league: '.top', mile: '.topbar' }[app];
  var BOTTOM = { jk: '#nav', setting: '#tabbar', camp: '#tabbar', chat: '#root .app > nav', dash: '#app > nav', league: '.nav', mile: '.bnav' }[app];
  var ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';

  function addBack() {
    if (!BRAND || !showBack) return;
    var list = document.querySelectorAll(BRAND);
    for (var i = 0; i < list.length; i++) {
      var b = list[i];
      if (b.parentElement.classList.contains('ug-lead')) continue;
      var lead = document.createElement('div');
      lead.className = 'ug-lead';
      b.parentNode.insertBefore(lead, b);
      var a = document.createElement('a');
      a.className = 'ug-back';
      a.href = home;
      a.setAttribute('aria-label', 'Back to My Apps');
      a.innerHTML = ICON + '<span>Apps</span>';
      lead.appendChild(a);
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
    new MutationObserver(update).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
    addEventListener('resize', update);
    addEventListener('orientationchange', update);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
