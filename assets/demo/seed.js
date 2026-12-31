/* Made-up people and data for the Übergrippen demo. Edit freely; press "Reset demo" to reload it. */
window.UGDEMO_SEED = function () {
  var day = 864e5, now = Date.now();
  var iso = function (d) { return new Date(d).toISOString(); };
  var date = function (off) { return new Date(now + off * day - 7 * 3600e3).toISOString().slice(0, 10); };
  var ago = function (h) { return iso(now - h * 3600e3); };
  var n = 0, id = function (p) { n++; return p + '-0000-4000-8000-' + String(n).padStart(12, '0'); };

  // ---- people (any password works) ----
  var people = [
    ['admin', 'Adam Admin', 'admin@ug.demo', '3035550100', 'Castle Rock', 'Admin'],
    ['manager', 'Maya Manager', 'manager@ug.demo', '3035550111', 'Denver', 'Manager'],
    ['setter', 'Sam Setter', 'setter@ug.demo', '3035550122', 'Castle Rock', 'Setter'],
    ['staff', 'Fiona Front Desk', 'staff@ug.demo', '3035550133', 'Castle Rock', 'Staff'],
    ['parent', 'Pat Parent', 'parent@ug.demo', '3035550144', 'Castle Rock', 'Parent'],
    ['member', 'Mel Member', 'member@ug.demo', '3035550155', 'Denver', 'Climber'],
    ['m2', 'Jordan Rivers', 'jordan@ug.demo', '3035550166', 'Castle Rock', 'Climber'],
    ['m3', 'Riley Stone', 'riley@ug.demo', '3035550177', 'Denver', 'Climber'],
    ['matt', 'Matthew Stone', 'matt@ugclimbing.com', '', 'Castle Rock', 'Admin'],
    ['adam', 'Adam Thielk', 'adam@ugclimbing.com', '', 'Castle Rock', 'Admin']
  ];
  var U = {}, users = [], profiles = [];
  people.forEach(function (p, i) {
    var uid = '00000000-0000-4000-8000-0000000000' + String(i + 1).padStart(2, '0');
    U[p[0]] = uid;
    users.push({ id: uid, name: p[1], email: p[2], phone: p[3], home_gym: p[4], type: p[5], created_at: iso(now - (60 - i) * day), disabled: false });
    profiles.push({ id: uid, name: p[1], email: p[2], phone: p[3], home_gym: p[4], type: p[5], photo_url: null, must_change_password: false, notify_off: [], created_at: iso(now - (60 - i) * day), updated_at: iso(now) });
  });

  // ---- dashboard apps ----
  var apps = [
    ['juggerknot-cr', 'Jüggerknots', 'Sign up, check scores and see leaderboards', 'juggerknot-cr/', ['Castle Rock'], '#c93c1a', 'trophy', 74],
    ['juggerknot-den', 'Jüggerknots', 'Sign up, check scores and see school rankings', 'juggerknot-den/', ['Denver'], '#c93c1a', 'trophy', 75],
    ['setting', 'ÜG Route Setting', 'View routes and report issues', 'setting/', ['Castle Rock', 'Denver'], '#b3403c', 'hold', 10],
    ['camp', 'CampGrippen', 'Camp check-in and check-out by week', 'camp-cr/', ['Castle Rock'], '#2f7d5b', 'tent', 80],
    ['camp-den', 'CampGrippen', 'Camp check-in and check-out by week', 'camp-den/', ['Denver'], '#2f7d5b', 'tent', 81],
    ['crag-chat', 'CragChat', 'Talk with members and find climbing partners. Photos and videos clear after 7 days', 'crag-chat-cr/', ['Castle Rock', 'Denver'], '#e3ad2f', 'chat', 70],
    ['league', 'League', 'Climbing league: climbs, teams and rankings', 'league-cr/', ['Castle Rock'], '#00586F', 'team', 40],
    ['league-den', 'League', 'Climbing league: climbs, teams and rankings', 'league-den/', ['Denver'], '#00586F', 'team', 41],
    ['mile-high', 'Mile High', '132 climbs, one vertical mile: the Mile High Climbing Challenge', 'mile-high/', ['Castle Rock', 'Denver'], '#db6f1f', 'peak', 60],
    ['climbcoach', 'ClimbCoach', 'Your 90-day climbing journey: lessons, practice and progress', 'climbcoach/', ['Castle Rock', 'Denver'], '#00586F', 'coach', 50],
    ['ai-ideas', 'Tasks', 'To-dos with due dates, progress and priority', 'tasks/', ['Castle Rock', 'Denver'], '#6a4fd0', 'tasks', 90]
  ].map(function (a) { return { id: a[0], name: a[1], description: a[2], url: a[3], locations: a[4], color: a[5], icon: a[6], sort: a[7], hidden: a[0] === 'ai-ideas', coming_soon: !/^(juggerknot|setting)/.test(a[0]), created_at: iso(now),
    access_type: /^juggerknot/.test(a[0]) ? 'season' : /^league/.test(a[0]) || a[0] === 'mile-high' ? 'paid' : 'free',
    season_name: /^juggerknot/.test(a[0]) ? '2026–27' : /^league/.test(a[0]) ? 'Winter League 2027' : null,
    season_end: { 'juggerknot-cr': '2027-05-16', 'juggerknot-den': '2027-05-17', league: '2027-04-12', 'league-den': '2027-04-12', 'mile-high': '2027-12-31' }[a[0]] || null }; });

  // ---- who can use the season and paid apps. Families with climbers in Jüggerknots are on. expires_on is only for someone's own end date ----
  var access = profiles.filter(function (p) { return p.id === U.parent || p.id === U.m2; }).map(function (p) {
    return { user_id: p.id, app_key: 'juggerknot', status: 'on', expires_on: null, adult: true, youth: 0, updated_by: null, created_at: iso(now), updated_at: iso(now) }; });

  var atr = [];
  var std = { Admin: 'Admin', Manager: 'Admin', Setter: 'Staff', Staff: 'Staff' };
  ['juggerknot-cr', 'juggerknot-den'].forEach(function (a) { Object.keys(std).forEach(function (t) { atr.push([a, t, std[t]]); }); atr.push([a, 'Parent', 'Family'], [a, 'Climber', 'Family']); });
  ['camp', 'camp-den'].forEach(function (a) { Object.keys(std).forEach(function (t) { atr.push([a, t, std[t]]); }); atr.push([a, 'Parent', 'Parent'], [a, 'Climber', 'Parent']); });
  atr.push(['setting', 'Admin', 'Admin'], ['setting', 'Manager', 'Staff'], ['setting', 'Setter', 'Setter'], ['setting', 'Staff', 'Staff'], ['setting', 'Parent', 'Member'], ['setting', 'Climber', 'Member']);
  atr.push(['crag-chat', 'Admin', 'Admin'], ['crag-chat', 'Manager', 'Admin'], ['crag-chat', 'Setter', 'Member'], ['crag-chat', 'Staff', 'Member'], ['crag-chat', 'Parent', 'Member'], ['crag-chat', 'Climber', 'Member']);
  atr.push(['league', 'Admin', 'Admin'], ['league', 'Manager', 'Admin'], ['league', 'Setter', 'Member'], ['league', 'Staff', 'Member'], ['league', 'Parent', 'Member'], ['league', 'Climber', 'Member']);
  ['crag-chat-den', 'league-den'].forEach(function (a) { var src = a.replace('-den', ''); atr.filter(function (x) { return x[0] === src; }).slice().forEach(function (x) { atr.push([a, x[1], x[2]]); }); });
  atr.push(['ai-ideas', 'Admin', 'Admin']);
  ['Admin', 'Manager', 'Setter', 'Staff', 'Parent', 'Climber'].forEach(function (t) { atr.push(['mile-high', t, t === 'Admin' || t === 'Manager' ? 'Admin' : 'Member']); });
  ['Admin', 'Manager', 'Setter', 'Staff', 'Parent', 'Climber'].forEach(function (t) { atr.push(['climbcoach', t, t === 'Admin' ? 'Admin' : 'Member']); });

  // ---- CragChat ----
  var groups = [
    { id: 'castle-rock', gym: 'Castle Rock', name: 'General', description: 'Everything at the Castle Rock gym', staff_only: false, sort: 1 },
    { id: 'cr-partners', gym: 'Castle Rock', name: 'Find a partner', description: 'Post when you want to climb at Castle Rock', staff_only: false, sort: 2 },
    { id: 'cr-staff', gym: 'Castle Rock', name: 'Staff', description: 'Castle Rock staff only', staff_only: true, sort: 3 },
    { id: 'denver', gym: 'Denver', name: 'General', description: 'Everything at the Denver gym', staff_only: false, sort: 4 },
    { id: 'den-partners', gym: 'Denver', name: 'Find a partner', description: 'Post when you want to climb in Denver', staff_only: false, sort: 5 },
    { id: 'den-staff', gym: 'Denver', name: 'Staff', description: 'Denver staff only', staff_only: true, sort: 6 }
  ];
  var msgs = [
    ['castle-rock', 'setter', 'New boulders on the Roof tonight! Six fresh problems V2 to V7.', 30],
    ['castle-rock', 'm2', 'That pink V5 on the Prow is so good 🔥', 26],
    ['castle-rock', 'parent', 'Is the youth team practicing on Thursday this week?', 8],
    ['castle-rock', 'staff', 'Yes, 4:30 to 6 like normal.', 7],
    ['denver', 'member', 'Anyone up for lead laps Saturday morning?', 20],
    ['denver', 'manager', 'Reminder: the Denver gym opens at noon on New Year’s Day.', 5],
    ['cr-staff', 'admin', 'Please check the auto-belays before open tomorrow.', 4],
    ['den-staff', 'manager', 'New holds arrive Friday for the Denver reset.', 3]
  ];
  var chat = msgs.map(function (m, i) { return { id: i + 1, group_id: m[0], author: U[m[1]], body: m[2], media_path: null, media_type: null, media_expired: false, partner: null, created_at: ago(m[3]) }; });
  chat.push({ id: chat.length + 1, group_id: 'den-partners', author: U.m3, body: 'Looking for a belay partner!', media_path: null, media_type: null, media_expired: false,
    partner: { when: 'Saturday 10am', where: 'Denver', style: 'Top rope / lead', grade: '5.10-5.11' }, created_at: ago(12) });
  var likes = [{ message_id: 1, user_id: U.m2, created_at: ago(29) }, { message_id: 1, user_id: U.member, created_at: ago(28) }, { message_id: 2, user_id: U.setter, created_at: ago(25) }];
  var going = [{ message_id: chat.length, user_id: U.member, created_at: ago(10) }];

  // ---- AI Ideas ----
  var ideas = [
    ['Blog post: New Year route reset', 'Write up the January reset for both gyms.', 'in_progress', 'high', 7, 'admin'],
    ['Instagram reel of the Roof set', 'Short clip of the new Roof boulders.', 'not_started', 'medium', 14, 'admin'],
    ['Youth comp results email', 'Send Comp #3 results to parents.', 'need_to_publish', 'urgent', 2, 'manager'],
    ['Summer camp flyer', 'Draft the flyer for summer camp weeks.', 'finished', 'low', 30, 'manager'],
    ['Gym map for the website', 'Updated map with the new walls.', 'published', 'medium', -5, 'admin']
  ].map(function (x, i) { return { id: i + 1, title: x[0], notes: x[1], status: x[2], priority: x[3], end_date: date(x[4]), created_by: U[x[5]], assigned_to: U[x[5]], created_at: ago(200 - i * 20), updated_at: ago(10) }; });

  var notes = [{ id: 1, user_id: U.admin, app_id: 'crag-chat', title: 'New message in Castle Rock', body: 'Pat Parent: Is the youth team practicing on Thursday this week?', url: 'crag-chat-cr/', created_at: ago(8), read_at: null },
               { id: 2, user_id: U.admin, app_id: 'juggerknot-cr', title: 'Comp #3 scores are in', body: '12 climbers entered scores.', url: 'juggerknot-cr/', created_at: ago(30), read_at: null }];

  // ---- CampGrippen (one schema per gym) ----
  function camp(gym, kids, staffPh) {
    var wk = { id: id('c' + gym), name: 'Week 1', theme: 'Rock Detectives', start_date: date(-2), end_date: date(2) };
    var wk2 = { id: id('c' + gym), name: 'Week 2', theme: 'Mountain Explorers', start_date: date(5), end_date: date(9) };
    var campers = kids.map(function (k) { return { id: id('c' + gym), name: k[0], phones: [k[1]], notes: k[2] || '', docs: k[3] ? ['waiver', 'medical'] : ['waiver'], docs_meta: {}, created_at: iso(now) }; });
    var enr = [];
    campers.forEach(function (c, i) { enr.push({ camper_id: c.id, week_id: wk.id }); if (i % 2) enr.push({ camper_id: c.id, week_id: wk2.id }); });
    var checks = [{ id: 1, camper_id: campers[0].id, week_id: wk.id, day: date(0), in_at: ago(3), in_by: 'Pat Parent', out_at: null, out_by: null }];
    return {
      camp_weeks: [wk, wk2], camp_campers: campers, camp_enrollments: enr, camp_checkins: checks,
      camp_contacts: [{ phone: '3035550144', name: 'Pat Parent' }],
      camp_doc_types: [{ key: 'waiver', name: 'Waiver', short: 'W', url: '', required: true, sort: 1 }, { key: 'medical', name: 'Medical form', short: 'M', url: '', required: true, sort: 2 }],
      camp_staff: [{ email: 'admin@ug.demo', name: 'Adam Admin', role: 'admin', phone: '3035550100' }, { email: 'matt@ugclimbing.com', name: 'Matthew Stone', role: 'admin', phone: '' }, { email: 'adam@ugclimbing.com', name: 'Adam Thielk', role: 'admin', phone: '' }, { email: 'staff@ug.demo', name: 'Fiona Front Desk', role: 'staff', phone: staffPh },
                   { email: 'manager@ug.demo', name: 'Maya Manager', role: 'admin', phone: '3035550111' }]
    };
  }
  var campCR = camp('cr', [['Ava Parent', '3035550144', 'Peanut allergy', true], ['Leo Parent', '3035550144', '', true], ['Mia Chen', '3035550200', '', true], ['Noah Diaz', '3035550201', 'Needs sunscreen', false], ['Zoe Patel', '3035550202', '', true]], '3035550133');
  var campDen = camp('dn', [['Eli Brooks', '3035550210', '', true], ['Ivy Nguyen', '3035550211', '', true], ['Owen Ford', '3035550144', '', true]], '3035550133');

  // ---- Jüggerknots (one schema per gym) ----
  function jk(gym, schools) {
    var season = { id: id('j' + gym), name: '2026–27', signup_open: true, archived: false, score_min: 0, score_max: 1500, public_name_format: 'last_initial', flash_bonus: 20,
      entry_open_time: '12:00', entry_close_days: 1, entry_close_time: '20:00', timezone: 'America/Denver', created_at: iso(now - 90 * day) };
    var events = [];
    for (var g = 1; g <= 6; g++) events.push({ id: id('j' + gym), season_id: season.id, kind: 'monthly', seq: g, name: 'Comp #' + g, event_date: g <= 4 ? date((g - 4) * 28 + (g === 4 ? 0 : 0)) : date((g - 4) * 28), entry_open: false, locked: g <= 2, published: g <= 3, results_hidden: false });
    events.push({ id: id('j' + gym), season_id: season.id, kind: 'championship', seq: 7, name: 'Championship', event_date: date(84), entry_open: false, locked: false, published: false, results_hidden: false });
    var grades = [{ id: id('j' + gym), season_id: season.id, label: 'Kindergarten', category: 'elementary', sort_order: 0 }];
    for (g = 1; g <= 12; g++) grades.push({ id: id('j' + gym), season_id: season.id, label: g + (g === 1 ? 'st' : g === 2 ? 'nd' : g === 3 ? 'rd' : 'th'), category: g <= 5 ? 'elementary' : g <= 8 ? 'middle' : 'high', sort_order: g });
    var climbs = [];
    ['rope', 'boulder'].forEach(function (d) { for (var k = 1; k <= 15; k++) climbs.push({ id: id('j' + gym), season_id: season.id, discipline: d, number: k, points: k * 100 }); });
    var sch = [];
    ['elementary', 'middle', 'high'].forEach(function (cat) { sch.push({ id: id('j' + gym), season_id: season.id, category: cat, name: 'Homeschool', name_key: 'homeschool', created_by: null, created_at: iso(now) }); });
    schools.forEach(function (s) { sch.push({ id: id('j' + gym), season_id: season.id, category: s[1], name: s[0], name_key: s[0].toLowerCase().replace(/[^a-z0-9]/g, ''), created_by: null, created_at: iso(now) }); });
    var schoolOf = function (cat, i) { var l = sch.filter(function (s) { return s.category === cat; }); return l[i % l.length].id; };
    var kids = [['Ava', 'Parent', 3, 'female', 'parent'], ['Leo', 'Parent', 7, 'male', 'parent'], ['Mia', 'Chen', 4, 'female'], ['Noah', 'Diaz', 2, 'male'], ['Zoe', 'Patel', 6, 'female'],
      ['Liam', 'Okafor', 8, 'male'], ['Ella', 'Kim', 10, 'female'], ['Jack', 'Moreno', 11, 'male'], ['Ruby', 'Singh', 9, 'female'], ['Max', 'Larsen', 12, 'male'], ['Lily', 'Ortiz', 5, 'female'], ['Ben', 'Walsh', 1, 'male']];
    var climbers = kids.map(function (k, i) {
      var gr = grades[k[2]];
      return { id: id('j' + gym), season_id: season.id, owner_id: k[4] ? U[k[4]] : U.m2, first_name: k[0], last_name: k[1], grade_id: gr.id, category: gr.category, school_id: schoolOf(gr.category, i), school_other: null, gender: k[3], created_at: iso(now - 80 * day), updated_at: iso(now) };
    });
    var scores = [], r = 7 + gym.length;
    var rnd = function () { r = (r * 9301 + 49297) % 233280; return r / 233280; };
    events.slice(0, 3).forEach(function (e) {
      climbers.forEach(function (c) {
        var s = { id: id('j' + gym), climber_id: c.id, event_id: e.id, category: c.category, locked: e.seq < 3, admin_edited: false, submitted_at: e.event_date + 'T23:00:00Z', updated_at: e.event_date + 'T23:00:00Z', updated_by: c.owner_id, fifth_source: null };
        var slots = c.category === 'elementary' ? ['tr1', 'tr2', 'tr3', 'tr4', 'tr5'] : ['tr1', 'tr2', 'bo1', 'bo2', 'fifth'];
        var base = c.category === 'elementary' ? 1 : c.category === 'middle' ? 4 : 7;
        slots.forEach(function (sl) { s[sl + '_route'] = Math.min(15, base + Math.floor(rnd() * 6)); s[sl + '_att'] = 1 + Math.floor(rnd() * 3); });
        if (s.fifth_route) s.fifth_source = rnd() > .5 ? 'rope' : 'boulder';
        scores.push(s);
      });
    });
    return { seasons: [season], events: events, season_grades: grades, season_climbs: climbs, schools: sch, climbers: climbers, scores: scores,
      admins: [{ user_id: U.admin, created_at: iso(now - 90 * day), owner: true }, { user_id: U.matt, created_at: iso(now - 90 * day), owner: true }, { user_id: U.adam, created_at: iso(now - 90 * day), owner: true }, { user_id: U.manager, created_at: iso(now - 90 * day), owner: false }] };
  }
  var jkCR = jk('cr', [['Castle View High', 'high'], ['Mesa Middle', 'middle'], ['Rock Ridge Elementary', 'elementary'], ['Douglas County High', 'high']]);
  var jkDen = jk('den', [['East High', 'high'], ['Merrill Middle', 'middle'], ['Steele Elementary', 'elementary'], ['South High', 'high']]);

  return {
    users: users, media: {},
    s: {
      'public': { profiles: profiles, apps: apps, app_type_roles: atr.map(function (x) { return { app_id: x[0], type: x[1], role: x[2] }; }), app_roles: [],
        dashboard_pins: [], app_access: access, access_invites: [], notifications: notes, chat_groups: groups, chat_messages: chat, chat_likes: likes, chat_going: going, chat_removed: [], ai_ideas: ideas },
      camp: campCR, camp_den: campDen, juggerknot_cr: jkCR, juggerknot_den: jkDen,
      setting: { profiles: [['admin', 'admin'], ['matt', 'admin'], ['adam', 'admin'], ['manager', 'head'], ['setter', 'setter'], ['staff', 'staff']].map(function (x) { return { id: U[x[0]], role: x[1], disabled: false }; }) }
    }
  };
};
