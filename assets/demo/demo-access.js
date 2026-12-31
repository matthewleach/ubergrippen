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
  window.UGDEMO_STAFF = function () { var s = session(); return !!(s && person(s.id)) || !!who(); };
  window.UGDEMO_ADMIN.who = who;   // the admin's profile, also while previewing someone else
  window.UGDEMO_ADMIN.PREVIEW_KEY = PKEY;
})();
