/* The one rule for who can use which app. My Apps, every app and the database demo all use it.
   App types:  free   - every member can use it
               season - off until staff turn a person on (after they pay). After the end date people can still look back.
                        It stays out of the way for everyone else (Jüggerknots)
               paid   - off until staff turn a person on
   Every season and paid app has an end date (apps.season_end), the last day of access. Jüggerknots has one per crag.
   Everyone follows it, unless staff gave a person their own date (app_access.expires_on).
   Crag staff always have access. */
window.UG_ACCESS_RULE = {
  STAFF: ['Admin', 'Manager', 'Setter', 'Staff'],
  // Jüggerknots and CampGrippen have one app per crag but one access setting
  key: function (appId) { return String(appId || '').replace(/-(cr|den)$/, ''); },
  today: function () { try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Denver', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); } catch (e) { return new Date().toISOString().slice(0, 10); } },
  // state: free | staff | on | off | expired | signedout.  ok = can take part and make changes
  check: function (app, row, type) {
    var t = (app && app.access_type) || 'free';
    if (!type) return { ok: false, state: 'signedout', expires: null };
    if (this.STAFF.indexOf(type) >= 0) return { ok: true, state: 'staff', expires: null };
    if (t === 'free') return { ok: true, state: 'free', expires: null };
    if (!row) return { ok: false, state: 'off', expires: null };
    var own = !!row.expires_on, end = row.expires_on || (app && app.season_end) || null;   // own: this person has their own end date
    if (row.status !== 'on') return { ok: false, state: 'off', expires: end, own: own };
    if (end && this.today() > end) return { ok: false, state: 'expired', expires: end, own: own };
    return { ok: true, state: 'on', expires: end, own: own };
  },
  date: function (d) { return d ? new Date(d + 'T12:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : ''; }
};
