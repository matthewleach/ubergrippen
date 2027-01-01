/* ======================================================================
   Übergrippen DEMO: a pretend Supabase that runs in the browser.
   Every app in "UG Apps Demo" loads this instead of the real Supabase, so
   nothing here talks to the real database. Made-up people and data live in
   this browser (localStorage) and are shared by all the apps; "Reset demo"
   puts everything back. Any password works.
   ====================================================================== */
(function () {
  'use strict';
  var KEY = 'ugdemo_db_v1', SKEY = 'ugdemo_session_v1';
  var now = function () { return new Date().toISOString(); };
  var uuid = function () { return 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, function () { return (Math.random() * 16 | 0).toString(16); }); };
  var clone = function (o) { return o == null ? o : JSON.parse(JSON.stringify(o)); };
  var err = function (m) { return { message: m, code: 'demo', details: '', hint: '' }; };

  // ---------- storage ----------
  var AR = window.UG_ACCESS_RULE;
  var DB;
  function load() {
    try { DB = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { DB = null; }
    if (DB && DB.s && DB.s.public && DB.s.public.profiles) DB.s.public.profiles.forEach(function (p) { if (/^blob:/.test(p.photo_url || '')) p.photo_url = null; });   // photos from before they were kept properly
    if (DB && DB.v === 6) {   // Dec 31: new app names and Coming soon list, keeping everything else saved in this browser
      var fresh = window.UGDEMO_SEED().s.public.apps;
      T('public', 'apps').forEach(function (a) { var f = fresh.find(function (x) { return x.id === a.id; }); if (f) { a.name = f.name; a.coming_soon = f.coming_soon; } });
      DB.v = 7; save();
    }
    if (DB && DB.v === 7) {   // Dec 31: CampGrippen spelling and the new default order, keeping everything else
      var now8 = window.UGDEMO_SEED().s.public.apps;
      T('public', 'apps').forEach(function (a) { var f = now8.find(function (x) { return x.id === a.id; }); if (f) { a.name = f.name; a.sort = f.sort; } });
      DB.v = 8; save();
    }
    if (DB && DB.v === 8) {   // Dec 31: ÜG Route Setting first, Jüggerknots just above CampGrippen; an admin's own Coming soon order stays
      var now9 = window.UGDEMO_SEED().s.public.apps;
      T('public', 'apps').forEach(function (a) { if (/^(setting|juggerknot)/.test(a.id)) a.sort = now9.find(function (x) { return x.id === a.id; }).sort; });
      DB.v = 9; save();
    }
    if (DB && DB.v === 9) {   // Dec 31: shorter descriptions from the new home screen design
      var now10 = window.UGDEMO_SEED().s.public.apps;
      T('public', 'apps').forEach(function (a) { if (/^(setting|juggerknot)/.test(a.id)) a.description = now10.find(function (x) { return x.id === a.id; }).description; });
      DB.v = 10; save();
    }
    if (DB && DB.v === 10) {   // Dec 31: app access. Everyone who already has an account keeps Jüggerknots until June 1, 2027
      var now11 = window.UGDEMO_SEED().s.public.apps;
      T('public', 'apps').forEach(function (a) { var f = now11.find(function (x) { return x.id === a.id; }) || { access_type: 'free', season_name: null, season_end: null }; a.access_type = f.access_type; a.season_name = f.season_name; a.season_end = f.season_end; });
      DB.s.public.access_invites = [];
      DB.s.public.app_access = T('public', 'profiles').filter(function (p) { return AR.STAFF.indexOf(p.type) < 0; }).map(function (p) { return { user_id: p.id, app_key: 'juggerknot', status: 'on', expires_on: '2027-06-01', adult: true, youth: 0, updated_by: null, created_at: now(), updated_at: now() }; });
      DB.v = 11; save();
    }
    if (DB && DB.v === 11) {   // Dec 31: the Member category is now called Climber
      T('public', 'profiles').concat(DB.users).forEach(function (p) { if (p.type === 'Member') p.type = 'Climber'; });
      T('public', 'app_type_roles').forEach(function (r) { if (r.type === 'Member') r.type = 'Climber'; });
      DB.v = 12; save();
    }
    if (DB && DB.v === 12) {   // Dec 31: Jüggerknots is only on for families who have climbers in it (or whom staff turned on)
      var fam = T('juggerknot_cr', 'climbers').concat(T('juggerknot_den', 'climbers')).map(function (c) { return c.owner_id; });
      DB.s.public.app_access = T('public', 'app_access').filter(function (r) { return r.app_key !== 'juggerknot' || r.updated_by || fam.indexOf(r.user_id) >= 0; });
      DB.v = 13; save();
    }
    if (DB && DB.v === 13) {   // Dec 31: Matthew Stone is an admin, keeping everything else (and his account, if he'd already made one here)
      makeAdmin('matt@ugclimbing.com', 'Matthew Stone');
      DB.v = 14; save();
    }
    if (DB && DB.v === 14) {   // Dec 31: every season and paid app has an end date, one per crag for Jüggerknots. People follow it unless they have their own
      var now15 = window.UGDEMO_SEED().s.public.apps;
      T('public', 'apps').forEach(function (a) { var f = now15.find(function (x) { return x.id === a.id; }); if (f && f.season_end && (!a.season_end || a.season_end === '2027-06-01')) { a.season_end = f.season_end; a.season_name = a.season_name || f.season_name; } });
      T('public', 'app_access').concat(T('public', 'access_invites')).forEach(function (r) { if (r.app_key === 'juggerknot' && r.expires_on === '2027-06-01') r.expires_on = null; });
      T('public', 'apps').forEach(function (a) { if (a.name === 'Crag Chat') a.name = 'CragChat'; });
      DB.v = 15; save();
    }
    if (DB && DB.v === 15) {   // Dec 31: a League for each crag. Denver starts with the settings League has now; the same people are on
      var LA = T('public', 'apps'), lg = LA.find(function (a) { return a.id === 'league'; });
      if (lg && !LA.some(function (a) { return a.id === 'league-den'; })) {
        var ld = Object.assign({}, lg, { id: 'league-den', url: 'league-den/', locations: ['Denver'], sort: lg.sort + 1 });
        lg.locations = ['Castle Rock']; LA.push(ld);
        T('public', 'dashboard_pins').forEach(function (p) { var i = (p.app_ids || []).indexOf('league'); if (i >= 0 && p.app_ids.indexOf('league-den') < 0) p.app_ids.splice(i + 1, 0, 'league-den'); });
        T('public', 'profiles').forEach(function (p) { if ((p.notify_off || []).indexOf('league') >= 0) p.notify_off.push('league-den'); });
      }
      DB.v = 16; save();
    }
    if (DB && DB.v === 16) {   // Dec 31: Adam Thielk is an admin too
      makeAdmin('adam@ugclimbing.com', 'Adam Thielk');
      DB.v = 17; save();
    }
    if (!DB || DB.v !== 17) {
      DB = window.UGDEMO_SEED(); DB.v = 17;
      ['juggerknot_cr', 'juggerknot_den'].forEach(function (sc) { T(sc, 'scores').forEach(function (r) { scoreCalc(sc, r, r); }); });
      save();
    }
  }
  // Makes one of the seed's admins an admin in every app, in a browser that already has demo data (keeps their account if they'd made one)
  function makeAdmin(email, name) {
    var fresh14 = window.UGDEMO_SEED(), byMe = function (x) { return String(x.email || '').toLowerCase() === email; };
    var mu = DB.users.find(byMe), mp = T('public', 'profiles').find(byMe);
    if (mu && mp) { mu.name = mp.name = name; mu.type = mp.type = 'Admin'; mu.disabled = false; }
    else { DB.users.push(fresh14.users.find(byMe)); T('public', 'profiles').push(fresh14.s.public.profiles.find(byMe)); }
    ['camp', 'camp_den'].forEach(function (sc) { var st = T(sc, 'camp_staff'), row = st.find(byMe); if (row) row.role = 'admin'; else st.push({ email: email, name: name, role: 'admin', phone: '' }); });
    var mid = DB.users.find(byMe).id;
    ['juggerknot_cr', 'juggerknot_den'].forEach(function (sc) { var ad = T(sc, 'admins'), row = ad.find(function (x) { return x.user_id === mid; }); if (row) row.owner = true; else ad.push({ user_id: mid, created_at: now(), owner: true }); });
    var sp = T('setting', 'profiles').find(function (x) { return x.id === mid; }); if (sp) { sp.role = 'admin'; sp.disabled = false; } else T('setting', 'profiles').push({ id: mid, role: 'admin', disabled: false });
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(DB)); } catch (e) { console.warn('demo: could not save', e); } }
  function T(schema, table) {
    if (table === 'profile_cards') table = 'profiles';
    var s = DB.s[schema] || (DB.s[schema] = {});
    return s[table] || (s[table] = []);
  }
  window.UGDEMO = {
    // Only admins get the DEMO button. An admin who resets stays signed in as themselves, so the button is still there.
    reset: function () { var a = demoAdmin(); localStorage.removeItem(KEY); endPreview(); if (a) setSession(a); else localStorage.removeItem(SKEY); location.reload(); },
    users: function () { load(); return DB.users; },
    signInAs: function (email) { load(); var u = DB.users.find(function (x) { return x.email === email; }); var a = demoAdmin(); if (!u || !a) return; if (u.id === a.id) endPreview(); else localStorage.setItem(PKEY, a.id); setSession(u); location.reload(); },
    // stands in for the link in the confirmation email
    confirmEmail: function (email) { load(); var u = DB.users.find(function (x) { return x.email === email; }); if (!u) return Promise.resolve(); delete u.unconfirmed; save(); endPreview(); setSession(u); fire('SIGNED_IN'); return Promise.resolve(); },
    signOut: function () { endPreview(); localStorage.removeItem(SKEY); location.reload(); },
    me: function () { return sessionUser(); }
  };

  // ---------- auth ----------
  var PKEY = 'ugdemo_preview_v1';   // the admin's id while they preview someone else (see demo-access.js)
  function demoAdmin() { return window.UGDEMO_ADMIN ? window.UGDEMO_ADMIN.who() : null; }
  function endPreview() { localStorage.removeItem(PKEY); }
  function sessionUser() { try { return JSON.parse(localStorage.getItem(SKEY) || 'null'); } catch (e) { return null; } }
  function setSession(u) { localStorage.setItem(SKEY, JSON.stringify({ id: u.id, email: u.email })); }
  function sessionObj() {
    var s = sessionUser(); if (!s) return null;
    var u = DB.users.find(function (x) { return x.id === s.id; }); if (!u) return null;
    var user = { id: u.id, email: u.email, aud: 'authenticated', role: 'authenticated', created_at: u.created_at, last_sign_in_at: now(),
      user_metadata: { name: u.name, display_name: u.name, phone: u.phone, home_gym: u.home_gym }, app_metadata: { provider: 'email' } };
    return { access_token: 'demo-' + u.id, token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: 'demo', user: user };
  }
  var uid = function () { var s = sessionUser(); return s && s.id; };
  var myEmail = function () { var s = sessionUser(); return s && s.email; };
  var listeners = [];
  function fire(ev) { var s = sessionObj(); listeners.forEach(function (cb) { try { cb(ev, s); } catch (e) { console.error(e); } }); if (window.UGDEMO.refreshBar) window.UGDEMO.refreshBar(); }
  function ok(data) { return Promise.resolve({ data: data, error: null }); }
  function bad(m) { return Promise.resolve({ data: null, error: err(m) }); }

  function makeAuth() {
    return {
      getSession: function () { return ok({ session: sessionObj() }); },
      getUser: function () { var s = sessionObj(); return ok({ user: s && s.user }); },
      onAuthStateChange: function (cb) {
        listeners.push(cb); setTimeout(function () { cb('INITIAL_SESSION', sessionObj()); }, 0);
        return { data: { subscription: { unsubscribe: function () { listeners = listeners.filter(function (x) { return x !== cb; }); } } } };
      },
      signInWithPassword: function (o) {
        var e = String((o && (o.email || o.phone)) || '').trim().toLowerCase();
        var u = DB.users.find(function (x) { return x.email === e || (x.phone && x.phone === e.replace(/\D/g, '').slice(-10)); });
        if (!u) return bad('Demo: no account with that email. Check the spelling, or sign up.');
        if (u.disabled) return bad('User is banned');
        if (u.unconfirmed) return bad('Email not confirmed');
        endPreview(); setSession(u); setTimeout(function () { fire('SIGNED_IN'); }, 0); return ok(sessionObj());
      },
      signUp: function (o) {
        var e = String(o.email || '').trim().toLowerCase();
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) return bad('Enter a valid email address');
        if (DB.users.some(function (x) { return x.email === e; })) return ok({ user: { email: e, identities: [] }, session: null });   // like Supabase with email confirmation on
        var md = (o.options && o.options.data) || {};
        var u = addUser({ email: e, name: md.name || md.display_name || e.split('@')[0], phone: md.phone || '', home_gym: md.home_gym || 'Castle Rock', type: 'Climber', unconfirmed: true });
        save(); return ok({ session: null, user: { id: u.id, email: e, identities: [{}] } });
      },
      signOut: function () { endPreview(); localStorage.removeItem(SKEY); setTimeout(function () { fire('SIGNED_OUT'); }, 0); return ok(null); },
      updateUser: function (o) {
        var s = sessionUser(); if (!s) return bad('Not signed in');
        var u = DB.users.find(function (x) { return x.id === s.id; });
        if (o && o.email) { u.email = o.email.toLowerCase(); setSession(u); var p = T('public', 'profiles').find(function (r) { return r.id === u.id; }); if (p) p.email = u.email; }
        if (o && o.data) Object.assign(u, o.data);
        save(); return ok({ user: sessionObj().user });
      },
      resend: function () { return ok({}); },
      resetPasswordForEmail: function () { return ok({}); },
      signInWithOtp: function () { return ok({}); },
      verifyOtp: function (o) { return this.signInWithPassword({ email: o.email || o.phone }); },
      signInWithOAuth: function () { return bad('Demo: Google sign-in is off in the demo.'); },
      refreshSession: function () { return ok({ session: sessionObj() }); },
      setSession: function () { return ok({ session: sessionObj() }); },
      exchangeCodeForSession: function () { return ok({ session: sessionObj() }); }
    };
  }
  function addUser(o) {
    var u = Object.assign({ id: uuid(), created_at: now(), disabled: false }, o);
    DB.users.push(u);
    T('public', 'profiles').push({ id: u.id, name: u.name || '', email: u.email, phone: u.phone || '', home_gym: u.home_gym || 'Castle Rock',
      type: u.type || 'Climber', photo_url: null, must_change_password: false, notify_off: [], created_at: now(), updated_at: now() });
    // access staff gave to this email before the person had an account
    var inv = T('public', 'access_invites'), mine = inv.filter(function (x) { return x.email === String(u.email || '').toLowerCase(); });
    mine.forEach(function (x) { T('public', 'app_access').push({ user_id: u.id, app_key: x.app_key, status: 'on', expires_on: x.expires_on || null, adult: x.adult !== false, youth: x.youth || 0, updated_by: x.updated_by || null, created_at: now(), updated_at: now() }); });
    DB.s.public.access_invites = inv.filter(function (x) { return mine.indexOf(x) < 0; });
    return u;
  }

  // ---------- query builder ----------
  var IDENTITY = { chat_messages: 1, notifications: 1, ai_ideas: 1, backup_log: 1, camp_checkins: 1 };
  var PK = { profiles: ['id'], app_roles: ['user_id', 'app_id'], app_type_roles: ['app_id', 'type'], dashboard_pins: ['user_id'], app_access: ['user_id', 'app_key'], access_invites: ['email', 'app_key'],
    chat_likes: ['message_id', 'user_id'], chat_going: ['message_id', 'user_id'], chat_removed: ['user_id'], camp_enrollments: ['camper_id', 'week_id'],
    camp_contacts: ['phone'], camp_doc_types: ['key'], camp_staff: ['email'], admins: ['user_id'], scores: ['climber_id', 'event_id'],
    camp_checkins: ['camper_id', 'day'], push_subs: ['endpoint'], grade_votes: ['route_id', 'user_id'] };

  function splitTop(s) { var out = [], d = 0, cur = ''; for (var i = 0; i < s.length; i++) { var ch = s[i]; if (ch === '(') d++; if (ch === ')') d--; if (ch === ',' && d === 0) { out.push(cur.trim()); cur = ''; } else cur += ch; } if (cur.trim()) out.push(cur.trim()); return out; }
  function sing(t) { return t.replace(/ies$/, 'y').replace(/s$/, ''); }
  function val(v) { if (v === 'null') return null; if (v === 'true') return true; if (v === 'false') return false; return v; }
  function cmp(a, b) { if (a == null && b == null) return 0; if (a == null) return 1; if (b == null) return -1; if (typeof a === 'number' && typeof b === 'number') return a - b; return String(a).localeCompare(String(b), undefined, { numeric: true }); }
  function likeRe(p, ci) { return new RegExp('^' + String(p).replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*').replace(/_/g, '.') + '$', ci ? 'i' : ''); }
  function test(row, f) {
    var v = row[f.c], x = f.v, r;
    switch (f.op) {
      case 'eq': r = v == x || (v != null && x != null && String(v) === String(x)); break;
      case 'neq': r = !(v == x || String(v) === String(x)); break;
      case 'gt': r = v != null && cmp(v, x) > 0; break;
      case 'gte': r = v != null && cmp(v, x) >= 0; break;
      case 'lt': r = v != null && cmp(v, x) < 0; break;
      case 'lte': r = v != null && cmp(v, x) <= 0; break;
      case 'is': r = x === null ? v == null : v === x; break;
      case 'in': var arr = Array.isArray(x) ? x : String(x).replace(/^\(|\)$/g, '').split(',').map(function (s) { return val(s.trim().replace(/^"|"$/g, '')); }); r = arr.some(function (a) { return String(a) === String(v); }); break;
      case 'like': r = v != null && likeRe(x).test(v); break;
      case 'ilike': r = v != null && likeRe(x, true).test(v); break;
      case 'cs': case 'contains': r = Array.isArray(v) && (Array.isArray(x) ? x : [x]).every(function (a) { return v.indexOf(a) >= 0; }); break;
      case 'ov': case 'overlaps': r = Array.isArray(v) && x.some(function (a) { return v.indexOf(a) >= 0; }); break;
      case 'or': r = f.list.some(function (g) { return test(row, g); }); break;
      case 'fn': r = f.fn(row); break;
      default: r = true;
    }
    return f.not ? !r : r;
  }
  function parseOr(s) {
    return splitTop(s).map(function (p) {
      var m = /^([\w.]+?)\.(not\.)?(\w+)\.(.*)$/.exec(p); if (!m) return { op: 'fn', fn: function () { return true; } };
      var v = m[4]; if (m[3] === 'in') v = v.replace(/^\(|\)$/g, '').split(','); else v = val(v);
      return { c: m[1], op: m[3], v: v, not: !!m[2] };
    });
  }

  function Q(cli, table) {
    this.cli = cli; this.schema = cli.schemaName; this.table = table; this.f = []; this.op = 'select'; this.cols = '*';
    this.ord = []; this.lim = null; this.off = 0; this.one = null; this.wantRet = false;
  }
  var P = Q.prototype;
  P.select = function (cols, o) { if (this.op === 'select') { this.cols = cols || '*'; o = o || {}; this.cnt = o.count; this.head = o.head; } else { this.wantRet = true; this.retCols = cols || '*'; } return this; };
  P.insert = function (v, o) { this.op = 'insert'; this.v = v; this.o = o || {}; return this; };
  P.upsert = function (v, o) { this.op = 'upsert'; this.v = v; this.o = o || {}; return this; };
  P.update = function (v) { this.op = 'update'; this.v = v; return this; };
  P['delete'] = function () { this.op = 'delete'; return this; };
  ['eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'like', 'ilike', 'is', 'in', 'contains', 'overlaps'].forEach(function (k) { P[k] = function (c, v) { this.f.push({ c: c, op: k, v: v }); return this; }; });
  P.match = function (o) { var s = this; Object.keys(o).forEach(function (k) { s.eq(k, o[k]); }); return s; };
  P.not = function (c, op, v) { if (op === 'in' && typeof v === 'string') v = v.replace(/^\(|\)$/g, '').split(',').map(function (x) { return val(x.trim()); }); this.f.push({ c: c, op: op, v: op === 'is' ? val(String(v)) : v, not: true }); return this; };
  P.filter = function (c, op, v) { if (op === 'in' && typeof v === 'string') v = v.replace(/^\(|\)$/g, '').split(','); this.f.push({ c: c, op: op, v: typeof v === 'string' && op !== 'in' ? val(v) : v }); return this; };
  P.or = function (s) { this.f.push({ op: 'or', list: parseOr(s) }); return this; };
  P.textSearch = function (c, q) { this.f.push({ c: c, op: 'ilike', v: '%' + q + '%' }); return this; };
  P.order = function (c, o) { o = o || {}; this.ord.push({ c: c, asc: o.ascending !== false, nf: o.nullsFirst, ft: o.foreignTable || o.referencedTable }); return this; };
  P.limit = function (n, o) { if (!(o && (o.foreignTable || o.referencedTable))) this.lim = n; return this; };
  P.range = function (a, b) { this.off = a; this.lim = b - a + 1; return this; };
  P.single = function () { this.one = 'single'; return this; };
  P.maybeSingle = function () { this.one = 'maybe'; return this; };
  P.abortSignal = P.returns = P.throwOnError = P.csv = function () { return this; };
  P.then = function (res, rej) { var self = this; return new Promise(function (r) { setTimeout(function () { r(self.run()); }, 15); }).then(res, rej); };
  P['catch'] = function (rej) { return this.then(null, rej); };

  P.rows = function () {
    var self = this, all = T(this.schema, this.table);
    if (this.table === 'events' && /^juggerknot/.test(this.schema)) all.forEach(function (e) { eventTimes(self.schema, e); });
    return all.filter(function (r) { return self.f.every(function (f) { return (f.c && f.c.indexOf('.') > 0) || test(r, f); }); });
  };
  // filters on an embedded table, like .eq('events.season_id', x)
  P.dotted = function (rows) {
    var fs = this.f.filter(function (f) { return f.c && f.c.indexOf('.') > 0; });
    return rows.filter(function (r) { return fs.every(function (f) { var a = f.c.split('.'), v = r[a[0]]; var list = Array.isArray(v) ? v : [v]; return list.some(function (x) { return x && test(x, { c: a[1], op: f.op, v: f.v, not: f.not }); }); }); });
  };
  // events.entry_opens_at / entry_closes_at / results_visible are computed columns in the real database
  function eventTimes(schema, e) {
    var se = T(schema, 'seasons').find(function (x) { return x.id === e.season_id; }) || {};
    var at = function (d, t) { return new Date(d + 'T' + (t || '12:00') + ':00-07:00').toISOString(); };
    if (e.event_date) {
      e.entry_opens_at = at(e.event_date, se.entry_open_time);
      e.entry_closes_at = new Date(Date.parse(at(e.event_date, se.entry_close_time)) + (se.entry_close_days == null ? 1 : se.entry_close_days) * 864e5).toISOString();
    } else { e.entry_opens_at = null; e.entry_closes_at = null; }
    e.results_visible = !e.results_hidden && (!!e.published || (!!e.entry_opens_at && Date.now() >= Date.parse(e.entry_opens_at)));
  }

  P.run = function () {
    load();
    var t = this.table, rows, out;
    try {
      if (this.op === 'select') {
        rows = this.rows();
        rows = embedAll(this.schema, t, rows.map(clone), this.cols);
        // Other climbers only ever get contact info its owner chose to show
        if (t === 'profile_cards' && rows) rows.forEach(function (r) { if (!r.show_email) r.email = null; if (!r.show_phone) r.phone = null; });
        if (rows === false) return { data: [], error: null, count: 0 };
        rows = this.dotted(rows.filter(function (r) { return !r.__drop; }));
        var count = rows.length;
        this.ord.filter(function (o) { return !o.ft; }).slice().reverse().forEach(function (o) {
          rows.sort(function (a, b) { var c = cmp(a[o.c], b[o.c]); if (a[o.c] == null || b[o.c] == null) { if (o.nf) c = -c; return c; } return o.asc ? c : -c; });
        });
        if (this.off) rows = rows.slice(this.off);
        if (this.lim != null) rows = rows.slice(0, this.lim);
        rows = project(rows, this.cols);
        if (this.head) return { data: null, error: null, count: count };
        return this.finish(rows, count);
      }
      var vals = Array.isArray(this.v) ? this.v : [this.v], changed = [];
      if (this.op === 'insert' || this.op === 'upsert') {
        var tbl = T(this.schema, t), pk = (this.o.onConflict ? this.o.onConflict.split(',').map(function (s) { return s.trim(); }) : PK[t]) || ['id'];
        for (var i = 0; i < vals.length; i++) {
          var v = Object.assign({}, vals[i]);
          var e = beforeWrite(this.schema, t, v, null); if (e) return { data: null, error: err(e) };
          var found = this.op === 'upsert' && pk.every(function (k) { return v[k] != null; }) && tbl.find(function (r) { return pk.every(function (k) { return String(r[k]) === String(v[k]); }); });
          if (found) { if (this.o.ignoreDuplicates) continue; Object.assign(found, v, { updated_at: now() }); after(this.schema, t, found); changed.push(found); continue; }
          if (this.op === 'insert' && PK[t] && PK[t].every(function (k) { return v[k] != null; }) && tbl.some(function (r) { return PK[t].every(function (k) { return String(r[k]) === String(v[k]); }); }))
            return { data: null, error: err('duplicate key value violates unique constraint') };
          var row = defaults(this.schema, t, v); tbl.push(row); after(this.schema, t, row); if (t === 'seasons' && /^juggerknot/.test(this.schema)) seedSeason(this.schema, row); changed.push(row);
        }
      } else if (this.op === 'update') {
        var self = this; rows = this.rows();
        for (var j = 0; j < rows.length; j++) {
          var upd = Object.assign({}, this.v); var e2 = beforeWrite(this.schema, t, upd, rows[j]); if (e2) return { data: null, error: err(e2) };
          Object.assign(rows[j], upd); if ('updated_at' in rows[j]) rows[j].updated_at = now(); after(this.schema, t, rows[j]); changed.push(rows[j]);
        }
      } else if (this.op === 'delete') {
        var e3 = accessRule(this.schema, t); if (e3) return { data: null, error: err(e3) };
        rows = this.rows(); var tb = T(this.schema, t);
        rows.forEach(function (r) { tb.splice(tb.indexOf(r), 1); });
        cascade(this.schema, t, rows); changed = rows;
      }
      save();
      if (!this.wantRet) return { data: null, error: null, count: changed.length, status: 201 };
      out = project(embedAll(this.schema, t, changed.map(clone), this.retCols) || [], this.retCols);
      return this.finish(out, out.length);
    } catch (e) { console.error('demo db', e); return { data: null, error: err(String(e.message || e)) }; }
  };
  P.finish = function (rows, count) {
    if (this.one) {
      if (rows.length === 1) return { data: rows[0], error: null, count: count };
      if (!rows.length && this.one === 'maybe') return { data: null, error: null, count: 0 };
      return { data: null, error: err(rows.length ? 'JSON object requested, multiple (or no) rows returned' : 'JSON object requested, multiple (or no) rows returned'), count: count };
    }
    return { data: rows, error: null, count: count };
  };

  // embedded relations: alias:table!inner(cols), table(count)
  function embedAll(schema, base, rows, cols) {
    var parts = splitTop(cols || '*'), anyInnerFail = false;
    parts.forEach(function (p) {
      var m = /^(?:(\w+):)?(\w+)(!inner|!left)?(?:!\w+)?\((.*)\)$/.exec(p); if (!m) return;
      var alias = m[1] || m[2], table = m[2], inner = m[3] === '!inner', sub = m[4];
      rows.forEach(function (r) {
        var rel = relate(schema, base, r, alias, table);
        var val2;
        if (rel.one) { val2 = rel.rows[0] ? project(embedAll(schema, table, [clone(rel.rows[0])], sub), sub)[0] : null; if (inner && !val2) r.__drop = true; }
        else if (/^\s*count\s*$/.test(sub)) val2 = [{ count: rel.rows.length }];
        else { val2 = project(embedAll(schema, table, rel.rows.map(clone), sub), sub); if (inner && !val2.length) r.__drop = true; }
        r[alias] = val2;
      });
    });
    return anyInnerFail ? false : rows;
  }
  function relate(schema, base, row, alias, table) {
    var other = T(schema, table), b = sing(base), bLast = b.split('_').pop();
    var fks = [alias + '_id', sing(table) + '_id', sing(table).split('_').pop() + '_id'];
    for (var i = 0; i < fks.length; i++) if (fks[i] in row) { var id = row[fks[i]]; return { one: true, rows: other.filter(function (o) { return o.id != null && String(o.id) === String(id); }) }; }
    var ck = [b + '_id', bLast + '_id'];
    if (table === 'profiles') return { one: true, rows: other.filter(function (o) { return o.id === (row.user_id || row.author || row.owner_id); }) };
    for (var j = 0; j < ck.length; j++) { var k = ck[j]; if (other.length && (k in other[0])) return { one: false, rows: other.filter(function (o) { return String(o[k]) === String(row.id); }) }; }
    return { one: false, rows: [] };
  }
  function project(rows, cols) {
    var parts = splitTop(cols || '*');
    if (parts.indexOf('*') >= 0) return rows.map(function (r) { delete r.__drop; return r; });
    return rows.map(function (r) {
      var o = {};
      parts.forEach(function (p) {
        var m = /^(?:(\w+):)?(\w+)/.exec(p); if (!m) return;
        var alias = m[1] || m[2];
        if (/\(/.test(p)) o[alias] = r[alias]; else o[alias] = r[m[2]] === undefined ? null : r[m[2]];
      });
      return o;
    });
  }

  // ---------- per-table rules (defaults, computed columns, cascades) ----------
  function defaults(schema, t, v) {
    var tbl = T(schema, t);
    if (v.id == null && !PK[t]) v.id = IDENTITY[t] ? (tbl.reduce(function (m, r) { return Math.max(m, +r.id || 0); }, 0) + 1) : uuid();
    if (v.id == null && PK[t] && PK[t][0] === 'id') v.id = uuid();
    if (!('created_at' in v)) v.created_at = now();
    var me = uid();
    if (t === 'chat_messages') { v.author = v.author || me; v.media_expired = v.media_expired || false; }
    if (t === 'chat_likes' || t === 'chat_going' || t === 'dashboard_pins' || t === 'grade_votes') v.user_id = v.user_id || me;
    if (t === 'ai_ideas') { v.created_by = v.created_by || me; v.status = v.status || 'not_started'; v.priority = v.priority || 'medium'; v.updated_at = now(); }
    if (t === 'notifications') v.read_at = v.read_at || null;
    if (t === 'climbers') { v.owner_id = v.owner_id || me; v.updated_at = now(); }
    if (t === 'camp_campers') { v.phones = v.phones || []; v.docs = v.docs || []; v.docs_meta = v.docs_meta || {}; v.notes = v.notes || ''; }
    if (t === 'schools') v.name_key = String(v.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    if (t === 'scores') { v.locked = v.locked || false; v.admin_edited = v.admin_edited || false; v.submitted_at = now(); v.updated_at = now(); }
    if (t === 'apps') { v.hidden = !!v.hidden; v.coming_soon = !!v.coming_soon; }
    return v;
  }
  function myType() { var p = T('public', 'profiles').find(function (x) { return x.id === uid(); }); return p && p.type; }
  // The same rules the live database needs (see SETUP-GUIDE, "App access")
  function accessRule(schema, t) {
    if (schema === 'public' && (t === 'app_access' || t === 'access_invites') && ['Admin', 'Manager', 'Staff'].indexOf(myType()) < 0) return 'Only staff can change app access';
    if (/^juggerknot/.test(schema) && (t === 'climbers' || t === 'scores' || t === 'schools') && !jkAdmin(schema)) {
      var a = window.UG_ACCESS(schema.replace('_', '-')); if (!a.ok) return a.state === 'expired' ? 'Your Jüggerknots access ended on ' + AR.date(a.expires) + '. You can still see past scores.' : 'Your Jüggerknots access is off. Please ask the front desk.';
    }
    return null;
  }
  function beforeWrite(schema, t, v, old) {
    var no = accessRule(schema, t); if (no) return no;
    if (t === 'profiles' && old && v.type && v.type !== old.type) {
      var me = T('public', 'profiles').find(function (p) { return p.id === uid(); });
      if (!me || me.type !== 'Admin') return 'Only Admins can change profile types';
    }
    if (t === 'scores' && /^juggerknot/.test(schema)) scoreCalc(schema, Object.assign({}, old || {}, v), v);
    return null;
  }
  function after(schema, t, row) {
    if (t === 'profiles') { var u = DB.users.find(function (x) { return x.id === row.id; }); if (u) { u.name = row.name; u.type = row.type; u.home_gym = row.home_gym; u.phone = row.phone; } }
  }
  function cascade(schema, t, rows) {
    var ids = rows.map(function (r) { return String(r.id); });
    if (t === 'chat_messages') ['chat_likes', 'chat_going'].forEach(function (x) { var a = T(schema, x); DB.s[schema][x] = a.filter(function (r) { return ids.indexOf(String(r.message_id)) < 0; }); });
    if (t === 'climbers') DB.s[schema].scores = T(schema, 'scores').filter(function (r) { return ids.indexOf(String(r.climber_id)) < 0; });
    if (t === 'camp_campers') ['camp_enrollments', 'camp_checkins'].forEach(function (x) { DB.s[schema][x] = T(schema, x).filter(function (r) { return ids.indexOf(String(r.camper_id)) < 0; }); });
  }
  function seedSeason(schema, se) {
    Object.assign(se, Object.assign({ signup_open: false, archived: false, score_min: 0, score_max: 1500, public_name_format: 'last_initial', flash_bonus: 20, entry_open_time: '12:00', entry_close_days: 1, entry_close_time: '20:00', timezone: 'America/Denver' }, se));
    for (var g = 1; g <= 6; g++) T(schema, 'events').push({ id: uuid(), season_id: se.id, kind: 'monthly', seq: g, name: 'Comp #' + g, event_date: null, entry_open: false, locked: false, published: false, results_hidden: false });
    T(schema, 'events').push({ id: uuid(), season_id: se.id, kind: 'championship', seq: 7, name: 'Championship', event_date: null, entry_open: false, locked: false, published: false, results_hidden: false });
    ['elementary', 'middle', 'high'].forEach(function (c) { T(schema, 'schools').push({ id: uuid(), season_id: se.id, category: c, name: 'Homeschool', name_key: 'homeschool', created_at: now() }); });
    ['rope', 'boulder'].forEach(function (d) { for (var k = 1; k <= 15; k++) T(schema, 'season_climbs').push({ id: uuid(), season_id: se.id, discipline: d, number: k, points: k * 100 }); });
    T(schema, 'season_grades').push({ id: uuid(), season_id: se.id, label: 'Kindergarten', category: 'elementary', sort_order: 0 });
    for (g = 1; g <= 12; g++) T(schema, 'season_grades').push({ id: uuid(), season_id: se.id, label: g + (g === 1 ? 'st' : g === 2 ? 'nd' : g === 3 ? 'rd' : 'th'), category: g <= 5 ? 'elementary' : g <= 8 ? 'middle' : 'high', sort_order: g });
  }
  // Jüggerknots: points come from the route numbers (number x 100), flashes add the season bonus
  function scoreCalc(schema, full, v) {
    var c = T(schema, 'climbers').find(function (x) { return x.id === full.climber_id; }) || {};
    var e = T(schema, 'events').find(function (x) { return x.id === full.event_id; }) || {};
    var se = T(schema, 'seasons').find(function (x) { return x.id === e.season_id; }) || { flash_bonus: 20 };
    var pts = function (disc, n) { if (n == null) return null; if (+n === 0) return 0; var sc = T(schema, 'season_climbs').find(function (x) { return x.season_id === se.id && x.discipline === disc && +x.number === +n; }); return sc ? sc.points : n * 100; };
    var slots = c.category === 'elementary' ? ['tr1', 'tr2', 'tr3', 'tr4', 'tr5'] : ['tr1', 'tr2', 'bo1', 'bo2', 'fifth'];
    var flashes = 0, falls = 0;
    v.category = c.category;
    slots.forEach(function (s) {
      var disc = s === 'fifth' ? (full.fifth_source === 'boulder' ? 'boulder' : 'rope') : (s[0] === 'b' ? 'boulder' : 'rope');
      if (full[s + '_route'] != null) v[s] = pts(disc, full[s + '_route']);
      var att = full[s + '_att']; v[s + '_flash'] = att === 1 && (v[s] || full[s]) > 0; if (v[s + '_flash']) flashes++;
      if (att) falls += att - 1;
    });
    v.flash_points = flashes * (se.flash_bonus || 0); v.falls = falls;
    v.total = slots.reduce(function (m, s) { return m + (+(v[s] != null ? v[s] : full[s]) || 0); }, 0) + v.flash_points;
  }

  // ---------- RPCs ----------
  function prof(id) { return T('public', 'profiles').find(function (p) { return p.id === (id || uid()); }); }
  function appRole(app, user) {
    var r = T('public', 'app_roles').find(function (x) { return x.user_id === user && x.app_id === app; }); if (r) return r.role;
    var p = prof(user); if (!p) return null;
    var tr = T('public', 'app_type_roles').find(function (x) { return x.app_id === app && x.type === p.type; }); if (tr) return tr.role;
    return p.type === 'Admin' ? 'Admin' : /Manager|Setter|Staff/.test(p.type) ? 'Staff' : 'Member';
  }
  var phone10 = function (p) { return String(p || '').replace(/\D/g, '').slice(-10); };
  var denverToday = function () { return new Date(Date.now() - 7 * 3600e3).toISOString().slice(0, 10); };
  var jkAdmin = function (schema) { return T(schema, 'admins').some(function (a) { return a.user_id === uid(); }); };
  function rank(list, key) { var place = 0, last = null; return list.map(function (r, i) { var k = key(r); if (k !== last) { place = i + 1; last = k; } return place; }); }

  function campRPC(schema) {
    var week = function () { var d = denverToday(); return T(schema, 'camp_weeks').filter(function (w) { return w.start_date <= d && d <= w.end_date; }).sort(function (a, b) { return cmp(a.start_date, b.start_date); })[0]; };
    var staffMe = function () { var e = (myEmail() || '').toLowerCase(); return T(schema, 'camp_staff').find(function (s) { return s.email.toLowerCase() === e; }); };
    var docTypes = function () { return T(schema, 'camp_doc_types').slice().sort(function (a, b) { return a.sort - b.sort; }).map(function (d) { return { key: d.key, name: d.name, short: d.short, url: d.url, required: d.required }; }); };
    return {
      camp_my_role: function () { var s = staffMe(); return s ? s.role : null; },
      camp_staff_email: function (a) { var s = T(schema, 'camp_staff').find(function (x) { return x.phone === phone10(a.p_phone); }); return s ? s.email : null; },
      camp_set_doc: function (a) {
        var s = staffMe(); if (!s) throw new Error('Not allowed.');
        var c = T(schema, 'camp_campers').find(function (x) { return x.id === a.p_camper; }); if (!c) throw new Error('Camper not found.');
        c.docs = c.docs.filter(function (k) { return k !== a.p_key; }); delete c.docs_meta[a.p_key];
        if (a.p_received) { c.docs.push(a.p_key); c.docs_meta[a.p_key] = { by: s.name || s.email, at: now() }; }
        return { docs: c.docs, docs_meta: c.docs_meta };
      },
      camp_lookup: function (a) {
        var ph = phone10(a.p_phone); if (ph.length !== 10) throw new Error('Enter a 10-digit phone number.');
        var w = week(), today = denverToday(), staff = T(schema, 'camp_staff').some(function (s) { return s.phone === ph; });
        if (!w) return { week: null, kids: [], today: today, doc_types: docTypes(), staff: staff };
        var enr = T(schema, 'camp_enrollments').filter(function (e) { return e.week_id === w.id; }).map(function (e) { return e.camper_id; });
        var mine = T(schema, 'camp_campers').filter(function (c) { return c.phones.indexOf(ph) >= 0; });
        var kids = mine.filter(function (c) { return enr.indexOf(c.id) >= 0; }).sort(function (x, y) { return cmp(x.name, y.name); }).map(function (c) {
          var k = T(schema, 'camp_checkins').find(function (x) { return x.camper_id === c.id && x.day === today; }) || {};
          return { id: c.id, name: c.name, docs: c.docs, in_at: k.in_at || null, in_by: k.in_by || null, out_at: k.out_at || null, out_by: k.out_by || null };
        });
        var ct = T(schema, 'camp_contacts').find(function (x) { return x.phone === ph; });
        return { week: { id: w.id, name: w.name, theme: w.theme, start: w.start_date, end: w.end_date }, kids: kids, today: today, doc_types: docTypes(), staff: staff,
          parent_name: ct && ct.name || null, notEnrolled: mine.length > 0 && !kids.length };
      },
      camp_action: function (a) {
        var ph = phone10(a.p_phone), by = String(a.p_by || '').trim().slice(0, 80), w = week(), today = denverToday();
        if (ph.length !== 10) throw new Error('Enter a 10-digit phone number.');
        if (a.p_action !== 'in' && a.p_action !== 'out') throw new Error('Invalid action.');
        if (!by) throw new Error('Please enter your name.');
        if (!a.p_ids || !a.p_ids.length) throw new Error('No camper selected.');
        if (!w) throw new Error("There's no camp week running today.");
        a.p_ids.forEach(function (id) {
          var c = T(schema, 'camp_campers').find(function (x) { return x.id === id && x.phones.indexOf(ph) >= 0; });
          if (!c || !T(schema, 'camp_enrollments').some(function (e) { return e.camper_id === id && e.week_id === w.id; })) throw new Error('Camper not found for this phone number.');
          var k = T(schema, 'camp_checkins').find(function (x) { return x.camper_id === id && x.day === today; });
          if (a.p_action === 'in') {
            var miss = T(schema, 'camp_doc_types').filter(function (d) { return d.required && c.docs.indexOf(d.key) < 0; }).map(function (d) { return d.name; });
            if (miss.length) throw new Error(c.name + " can't be signed in yet. Still needed: " + miss.join(' and ') + '. Show the confirmation email to a staff member.');
            if (!k) T(schema, 'camp_checkins').push({ id: T(schema, 'camp_checkins').length + 1, camper_id: id, week_id: w.id, day: today, in_at: now(), in_by: by, out_at: null, out_by: null });
            else if (!k.in_at) { k.in_at = now(); k.in_by = by; }
          } else {
            if (!k || !k.in_at) throw new Error(c.name + " hasn't been signed in today.");
            if (!k.out_at) { k.out_at = now(); k.out_by = by; }
          }
        });
        var ct = T(schema, 'camp_contacts').find(function (x) { return x.phone === ph; });
        if (!ct) T(schema, 'camp_contacts').push({ phone: ph, name: by, updated_at: now() }); else if (!ct.name) ct.name = by;
        return { ok: true };
      }
    };
  }

  function jkRPC(schema) {
    var homeGym = /den$/.test(schema) ? 'Denver' : 'Castle Rock';
    function rows(event, admin) {
      var e = T(schema, 'events').find(function (x) { return x.id === event; }); if (!e) return [];
      var se = T(schema, 'seasons').find(function (x) { return x.id === e.season_id; }) || {};
      var climbers = T(schema, 'climbers').filter(function (c) { return c.season_id === e.season_id; });
      var list = climbers.map(function (c) {
        var s = T(schema, 'scores').find(function (x) { return x.climber_id === c.id && x.event_id === event; });
        if (!s && !admin) return null;
        var g = T(schema, 'season_grades').find(function (x) { return x.id === c.grade_id; }) || {};
        var sch = T(schema, 'schools').find(function (x) { return x.id === c.school_id; });
        var gg = c.gender === 'female' ? 'girls' : c.gender === 'male' ? 'boys' : 'open';
        var o = Object.assign({}, s || {}, { category: c.category, gender_group: gg, grade: g.label || null, school: sch ? sch.name : c.school_other || null, avg_monthly_place: null, _total: s ? s.total : -1, _falls: s ? s.falls : 0 });
        if (admin) Object.assign(o, { climber_id: c.id, score_id: s ? s.id : null, first_name: c.first_name, last_name: c.last_name, grade_order: g.sort_order, gender: c.gender, locked: s ? s.locked : false, admin_edited: s ? s.admin_edited : false, updated_at: s ? s.updated_at : null });
        else o.climber_name = se.public_name_format === 'last_initial' ? c.first_name + ' ' + c.last_name[0] + '.' : c.first_name + ' ' + c.last_name;
        delete o.id; delete o.climber_id_; return o;
      }).filter(Boolean);
      ['elementary', 'middle', 'high'].forEach(function (cat) {
        var inCat = list.filter(function (r) { return r.category === cat; }).sort(function (a, b) { return b._total - a._total || a._falls - b._falls; });
        var scored = inCat.filter(function (r) { return r._total >= 0; });
        var pl = rank(scored, function (r) { return r._total + '|' + r._falls; }); scored.forEach(function (r, i) { r.place = pl[i]; });
        ['girls', 'boys', 'open'].forEach(function (gg) { var gl = scored.filter(function (r) { return r.gender_group === gg; }); var gp = rank(gl, function (r) { return r._total + '|' + r._falls; }); gl.forEach(function (r, i) { r.gender_place = gp[i]; }); });
        inCat.filter(function (r) { return r._total < 0; }).forEach(function (r) { r.place = null; r.gender_place = null; r.total = null; });
      });
      list.forEach(function (r) { delete r._total; delete r._falls; });
      return list.sort(function (a, b) { return cmp(a.category, b.category) || cmp(a.place, b.place); });
    }
    var accounts = function () {
      return DB.users.map(function (u) {
        var a = T(schema, 'admins').find(function (x) { return x.user_id === u.id; });
        var climbs = T(schema, 'climbers').some(function (c) { return c.owner_id === u.id; });
        return { user_id: u.id, email: u.email, created_at: u.created_at, last_sign_in_at: u.created_at, is_admin: !!a, is_owner: !!(a && a.owner), disabled: !!u.disabled,
          is_me: u.id === uid(), home_gym: u.home_gym, is_castle_rock: u.home_gym === homeGym || climbs || !!a, gym: climbs ? homeGym : u.home_gym };
      }).sort(function (a, b) { return cmp(a.email, b.email); });
    };
    var need = function () { if (!jkAdmin(schema)) throw new Error('Admins only.'); };
    return {
      is_admin: function () { return jkAdmin(schema); },
      public_leaderboard: function (a) { return rows(a.p_event, false); },
      admin_event_results: function (a) { need(); return rows(a.p_event, true); },
      admin_list_accounts: function () { need(); return accounts(); },
      list_admins: function () { need(); return T(schema, 'admins').map(function (a) { var u = DB.users.find(function (x) { return x.id === a.user_id; }) || {}; return { user_id: a.user_id, email: u.email, name: u.name, created_at: a.created_at, is_me: a.user_id === uid() }; }); },
      grant_admin: function (a) { need(); var c = String(a.p_contact || '').toLowerCase(); var u = DB.users.find(function (x) { return x.email === c || x.phone === phone10(c); }); if (!u) throw new Error('No account found for that email or phone.'); if (!jkAdmin.call(null, schema) || !T(schema, 'admins').some(function (x) { return x.user_id === u.id; })) T(schema, 'admins').push({ user_id: u.id, created_at: now(), owner: false }); return true; },
      revoke_admin: function (a) { need(); DB.s[schema].admins = T(schema, 'admins').filter(function (x) { return x.user_id !== a.p_user || x.owner; }); return true; },
      admin_set_role: function (a) { need(); if (a.p_admin) { if (!T(schema, 'admins').some(function (x) { return x.user_id === a.p_user; })) T(schema, 'admins').push({ user_id: a.p_user, created_at: now(), owner: false }); } else DB.s[schema].admins = T(schema, 'admins').filter(function (x) { return x.user_id !== a.p_user || x.owner; }); return true; },
      admin_create_account: function (a) { need(); var e = String(a.p_email || '').trim().toLowerCase(); if (DB.users.some(function (u) { return u.email === e; })) throw new Error('That email already has an account. Search for it above to change it.'); var u = addUser({ email: e, name: e.split('@')[0], phone: phone10(a.p_phone), home_gym: homeGym, type: 'Parent' }); if (a.p_admin) T(schema, 'admins').push({ user_id: u.id, created_at: now(), owner: false }); return u.id; },
      admin_update_account: function (a) { need(); var u = DB.users.find(function (x) { return x.id === a.p_user; }); if (!u) throw new Error('Account not found.'); if (a.p_email) u.email = a.p_email.toLowerCase(); if (a.p_phone) u.phone = phone10(a.p_phone); var p = prof(u.id); if (p) { p.email = u.email; p.phone = u.phone; } return true; },
      admin_set_disabled: function (a) { need(); var u = DB.users.find(function (x) { return x.id === a.p_user; }); if (u) u.disabled = !!a.p_off; return true; },
      admin_delete_account: function (a) { need(); DB.users = DB.users.filter(function (x) { return x.id !== a.p_user; }); DB.s.public.profiles = T('public', 'profiles').filter(function (x) { return x.id !== a.p_user; }); return true; },
      set_event_entries_locked: function (a) { need(); var n = 0; T(schema, 'scores').forEach(function (s) { if (s.event_id === a.p_event) { s.locked = !!a.p_locked; n++; } }); return n; },
      find_or_create_school: function (a) {
        var key = String(a.p_name || '').toLowerCase().replace(/[^a-z0-9]/g, ''); if (key.length < 2) throw new Error('Enter a school name.');
        var ex = T(schema, 'schools').find(function (s) { return s.season_id === a.p_season && s.category === a.p_category && s.name_key === key; });
        if (ex) return { status: 'exists', id: ex.id, name: ex.name };
        var row = { id: uuid(), season_id: a.p_season, category: a.p_category, name: a.p_name.trim(), name_key: key, created_by: uid(), created_at: now() };
        T(schema, 'schools').push(row); return { status: 'created', id: row.id, name: row.name };
      },
      merge_schools: function (a) { need(); T(schema, 'climbers').forEach(function (c) { if (c.school_id === a.p_from) c.school_id = a.p_into; }); DB.s[schema].schools = T(schema, 'schools').filter(function (s) { return s.id !== a.p_from; }); return null; }
    };
  }

  var RPC = {
    'public': {
      is_admin: function () { var p = prof(); return !!(p && p.type === 'Admin'); },
      is_manager: function () { var p = prof(); return !!(p && p.type === 'Manager'); },
      my_type: function () { var p = prof(); return p ? p.type : null; },
      app_role: function (a) { return appRole(a.p_app, a.p_user || uid()); },
      chat_is_admin: function () { return appRole('crag-chat', uid()) === 'Admin'; },
      set_temp_password: function (a) { var p = T('public', 'profiles').find(function (x) { return (x.email || '').toLowerCase() === String(a.p_email).trim().toLowerCase(); }); if (!p) throw new Error('No account with that email'); if (String(a.p_temp || '').length < 8) throw new Error('Temporary password needs 8 or more characters'); p.must_change_password = true; return null; },
      ug_create_account: function (a) {
        var me = prof(); if (!me || !(me.type === 'Admin' || (me.type === 'Manager' && /Staff|Climber|Parent/.test(a.p_type)))) throw new Error('You are not allowed to create this kind of account');
        var e = String(a.p_email || '').trim().toLowerCase(); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) throw new Error('Enter a valid email address');
        if (String(a.p_temp_password || '').length < 8) throw new Error('Temporary password needs 8 or more characters');
        if (DB.users.some(function (u) { return u.email === e; })) throw new Error('That email already has an account');
        var u = addUser({ email: e, name: a.p_name, phone: phone10(a.p_phone), home_gym: a.p_home_gym, type: a.p_type }); prof(u.id).must_change_password = true; return u.id;
      },
      ug_notify: function () { return 0; },
      ug_is_protected: function () { return false; },
      save_push_sub: function () { return null; }
    },
    camp: campRPC('camp'), camp_den: campRPC('camp_den'),
    juggerknot_cr: jkRPC('juggerknot_cr'), juggerknot_den: jkRPC('juggerknot_den'),
    setting: { save_push_sub: function () { return null; }, my_role: function () { return null; } }
  };
  // a camp role asked from the dashboard (public schema) goes to the right camp
  RPC['public'].camp_my_role = function () { return RPC.camp.camp_my_role(); };

  // ---------- client ----------
  var media = {};  // uploaded files for this visit: path -> object URL
  function makeClient(schemaName) {
    var cli = { schemaName: schemaName };
    cli.auth = makeAuth();
    cli.from = function (t) { load(); return new Q(cli, t); };
    cli.schema = function (s) { return makeClient(s); };
    cli.rpc = function (name, args) {
      load();
      var fn = (RPC[schemaName] || {})[name] || RPC['public'][name];
      var p = new Promise(function (res) {
        setTimeout(function () {
          if (!fn) { console.warn('demo: no RPC', schemaName + '.' + name); return res({ data: null, error: err('Demo: "' + name + '" is not part of the demo.') }); }
          try { var d = fn(args || {}); save(); res({ data: clone(d === undefined ? null : d), error: null }); }
          catch (e) { res({ data: null, error: err(e.message) }); }
        }, 20);
      });
      p.single = p.maybeSingle = function () { return p; };
      return p;
    };
    cli.channel = function () { var ch = { on: function () { return ch; }, subscribe: function (cb) { if (cb) setTimeout(function () { cb('SUBSCRIBED'); }, 0); return ch; }, unsubscribe: function () { return ok(null); }, send: function () { return ok(null); } }; return ch; };
    cli.removeChannel = cli.removeAllChannels = function () { return ok(null); };
    cli.getChannels = function () { return []; };
    cli.functions = { invoke: function () { return ok({ ok: true, demo: true }); } };
    cli.storage = { from: function (bucket) {
      return {
        upload: function (path, file) {
          // Profile photos are small: keep them in the browser's saved data so they show in every app and after a reload
          if (bucket === 'avatars' && file && file.size < 200000) return new Promise(function (res) { var fr = new FileReader(); fr.onload = function () { media[bucket + '/' + path] = fr.result; res({ data: { path: path }, error: null }); }; fr.onerror = function () { res({ data: null, error: err('Could not read the photo') }); }; fr.readAsDataURL(file); });
          try { media[bucket + '/' + path] = URL.createObjectURL(file); } catch (e) {} return ok({ path: path }); },
        getPublicUrl: function (path) { var u = media[bucket + '/' + path] || (DB.media && DB.media[bucket + '/' + path]) || ''; return { data: { publicUrl: u } }; },
        createSignedUrl: function (path) { return ok({ signedUrl: media[bucket + '/' + path] || (DB.media && DB.media[bucket + '/' + path]) || '' }); },
        createSignedUrls: function (paths) { return ok(paths.map(function (p) { return { path: p, signedUrl: media[bucket + '/' + p] || (DB.media && DB.media[bucket + '/' + p]) || '', error: null }; })); },
        remove: function (paths) { (paths || []).forEach(function (p) { delete media[bucket + '/' + p]; }); return ok(paths); },
        download: function () { return bad('Demo: downloads are off.'); },
        list: function () { return ok([]); }
      };
    } };
    return cli;
  }
  var api = { createClient: function (url, key, opts) { load(); return makeClient((opts && opts.db && opts.db.schema) || 'public'); } };
  window.supabase = api;
  window.UGDEMO_createClient = api.createClient;
})();
