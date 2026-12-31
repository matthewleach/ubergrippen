/* The "DEMO" button: switch who you are, go home, or reset the demo data. Admins only (see demo-access.js). */
(function () {
  // the demo's top folder, worked out from where this script lives (assets/demo/)
  var HOME = document.currentScript ? new URL('../../', document.currentScript.src).href : '/';
  function init() {
    if (!window.UGDEMO) return;
    UGDEMO.refreshBar = refresh;   // signing in or out doesn't always reload the page
    addEventListener('storage', refresh);
    addEventListener('pageshow', refresh);
    refresh();
  }
  var shownFor = '';
  function refresh() {
    var admin = window.UGDEMO_ADMIN && UGDEMO_ADMIN.who(), me = UGDEMO.me();
    var key = admin && me ? admin.id + '/' + me.id : '';
    var old = document.getElementById('ugdemo');
    if (key === shownFor && !!old === !!key) return;
    shownFor = key;
    if (old) old.remove();
    if (key) build(admin, me);
  }
  function build(admin, me) {
    var css = document.createElement('style');
    css.textContent =
      '#ugdemo{position:fixed;left:50%;top:calc(6px + env(safe-area-inset-top));transform:translateX(-50%);z-index:2147483000;font:600 13px/1.3 Inter,system-ui,sans-serif}' +
      '#ugdemo>button{display:block;min-height:40px;min-width:96px;background:#1b1b1b;color:#ffd23f;border:2px solid #ffd23f;border-radius:999px;padding:8px 20px;font:800 15px Archivo,system-ui,sans-serif;letter-spacing:.08em;box-shadow:0 4px 14px #0005;cursor:pointer;touch-action:manipulation}' +
      '#ugdemo .p{position:absolute;left:50%;top:50px;transform:translateX(-50%);width:min(290px,92vw);max-height:75vh;overflow:auto;background:#fff;color:#1b1b1b;border-radius:14px;box-shadow:0 10px 30px #0005;padding:12px}' +
      '#ugdemo .p h4{margin:0 0 4px;font:800 15px Archivo,system-ui,sans-serif}#ugdemo .p small{color:#666;font-weight:500}' +
      '#ugdemo .p button,#ugdemo .p a{display:flex;width:100%;justify-content:space-between;gap:8px;text-align:left;background:#f4f2ee;border:0;border-radius:9px;padding:8px 10px;margin:5px 0 0;color:#1b1b1b;font:600 13px Inter,system-ui,sans-serif;text-decoration:none;cursor:pointer}' +
      '#ugdemo .p button.on{background:#ffd23f}#ugdemo .p .r{color:#666;font-weight:500}#ugdemo .p hr{border:0;border-top:1px solid #eee;margin:10px 0 4px}' +
      // phones: sit above the bottom bar (and CragChat's message box) so it never covers the app's logo
      '@media(max-width:760px){#ugdemo{top:auto;bottom:calc(var(--ug-bottom,0px) + 14px + env(safe-area-inset-bottom))}#ugdemo>button{min-width:0;padding:8px 16px;font-size:13px}#ugdemo .p{top:auto;bottom:50px;max-height:70vh}html[data-ug-app=chat] #ugdemo{bottom:calc(150px + env(safe-area-inset-bottom))}}';
    css.id = 'ugdemo-css';
    if (!document.getElementById('ugdemo-css')) document.head.appendChild(css);
    var previewing = me.id !== admin.id, box = document.createElement('div');
    box.id = 'ugdemo';
    var people = UGDEMO.users().map(function (u) {
      return '<button data-e="' + u.email + '"' + (me && me.email === u.email ? ' class="on"' : '') + '><span>' + u.name + '</span><span class="r">' + u.type + ' · ' + (u.home_gym === 'Denver' ? 'DEN' : 'CR') + '</span></button>';
    }).join('');
    box.innerHTML = '<button aria-expanded="false" aria-controls="ugdemo-p">DEMO</button><div class="p" id="ugdemo-p" hidden>' +
      '<h4>Übergrippen demo</h4><small>Made-up data, saved only in this browser. Nothing touches the real apps. Only admins see this button.</small>' +
      (previewing ? '<button class="on" data-e="' + admin.email + '"><span>‹ Back to ' + admin.name + '</span><span class="r">Admin</span></button>' : '') +
      '<hr><small>See the apps as:</small>' + people +
      '<hr><a href="' + HOME + '">Dashboard <span class="r">↗</span></a><button data-x="out">Sign out</button><button data-x="reset">Reset demo data</button></div>';
    document.body.appendChild(box);
    var t = box.firstChild, p = box.lastChild;
    t.onclick = function () { p.hidden = !p.hidden; t.setAttribute('aria-expanded', String(!p.hidden)); };
    p.onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.e) UGDEMO.signInAs(b.dataset.e);
      else if (b.dataset.x === 'out') UGDEMO.signOut();
      else if (b.dataset.x === 'reset' && confirm('Put all the demo data back to how it started?')) UGDEMO.reset();
    };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
