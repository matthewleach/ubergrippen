/* Who may see the demo options (DEMO button, demo accounts, demo controls, resets)?
   Only someone signed in to My Apps as an Admin, or an Admin who used the DEMO button to preview another person.
   Every app asks window.UGDEMO_ADMIN(). If this file isn't loaded, demo options stay hidden.
   This tidies the screens; it is not security. Real access rules live in Supabase, not in the browser. */
(function () {
  var KEY = 'ugdemo_db_v1', SKEY = 'ugdemo_session_v1', PKEY = 'ugdemo_preview_v1';
  var STAFF = ['Admin', 'Manager', 'Setter', 'Staff'];   // crag staff: may open staff dashboards, but not the demo options
  var raw = null, people = [];
  function read(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function person(id) {
    if (!id) return null;
    var r = read(KEY);
    if (r !== raw) {
      raw = r; people = [];
      try {
        var db = JSON.parse(r), off = {};
        db.users.forEach(function (u) { if (u.disabled) off[u.id] = 1; });
        people = db.s.public.profiles.filter(function (p) { return STAFF.indexOf(p.type) >= 0 && !off[p.id]; });
      } catch (e) { /* no demo data yet: nobody is staff */ }
    }
    return people.find(function (p) { return p.id === id; }) || null;
  }
  function admin(id) { var p = person(id); return p && p.type === 'Admin' ? p : null; }
  function session() { try { return JSON.parse(read(SKEY)); } catch (e) { return null; } }
  function who() {
    var s = session();
    return s ? admin(s.id) || admin(read(PKEY)) : null;
  }
  window.UGDEMO_ADMIN = function () { return !!who(); };
  // The person signed in to My Apps, and what they may use. Apps without their own login read these.
  // (In the live site the same two functions read the shared Supabase session and the app_access table.)
  function db() { try { return JSON.parse(read(KEY)); } catch (e) { return null; } }
  window.UG_ACCOUNT = function () {
    var s = session(), d = s && db(); if (!d) return null;
    var p = d.s.public.profiles.find(function (x) { return x.id === s.id; });
    return p ? { id: p.id, name: p.name || '', email: String(p.email || '').toLowerCase(), phone: p.phone || '', type: p.type, crag: p.home_gym } : null;
  };
  window.UG_ACCESS = function (appId) {
    var R = window.UG_ACCESS_RULE, me = window.UG_ACCOUNT(), d = me && db(), k = R.key(appId);
    if (!d) return { ok: false, state: 'signedout', expires: null };
    var app = d.s.public.apps.find(function (a) { return a.id === appId; }) || d.s.public.apps.find(function (a) { return R.key(a.id) === k; });
    var row = (d.s.public.app_access || []).find(function (r) { return r.user_id === me.id && r.app_key === k; }) || null;
    var out = R.check(app, row, me.type); out.row = row; return out;
  };
  var HOME = document.currentScript ? new URL('../../', document.currentScript.src).href : '/';
  // Sign in on My Apps, then come straight back to this app
  window.UG_SIGNIN_URL = function () { return HOME + '?next=' + encodeURIComponent(location.href.slice(HOME.length)); };
  window.UG_HOME_URL = HOME;
  window.UG_SIGNOUT = function () { [SKEY, PKEY, 'ug_crag'].forEach(function (k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } }); location.href = HOME; };
  window.UGDEMO_STAFF = function () { var s = session(); return !!(s && person(s.id)) || !!who(); };
  window.UGDEMO_ADMIN.who = who;   // the admin's profile, also while previewing someone else
  window.UGDEMO_ADMIN.PREVIEW_KEY = PKEY;
})();
