// Stronger Together: default season setup and scoring rules (version 1).
// Nothing here is read directly by a screen. Screens ask engine.js, which reads the rule
// version pinned to each round. Admins edit rules in the app; that adds a new version.
export const DAY = 864e5;
export const at = (y, m, d, h = 0, mi = 0) => Date.UTC(y, m - 1, d, h, mi); // Denver wall-clock time

export const CATS = [
  { id: 'climb', name: 'Climbing', long: 'Climbing performance' },
  { id: 'improve', name: 'Improvement', long: 'Personal improvement' },
  { id: 'connect', name: 'Connections', long: 'Community connections' },
  { id: 'tech', name: 'Helping others', long: 'Helping others and High Fives' },
  { id: 'fit', name: 'Classes & workouts', long: 'Classes and workouts' },
];

export const DEFAULT_RULES = {
  caps: { climb: 250, improve: 200, connect: 250, tech: 200, fit: 225 },
  climb: { bestOf: 5, perRoute: 60, attempt: 20, clean: 40, flash: 50, harder: 10, fall: 5, tryAll: 50, lap: 10, lapWithin: 2, lapAfter: 3, lapMax: 2, openTo: '5.8' }, // harder/fall compare with your flash grade, in week 2 of the session
  improve: { choose: 25, progress: 50, return: 25, achieve: 100 },
  connect: { first: 50, second: 50 },
  tech: { mentor: 50, highFive: 25 },
  highFive: { perWeek: 3, samePairPerRound: 1 },
  team: { size: 4, allTogether: 100, allProjects: 150, allCross: 100, fitness: 50, joint: 100, cap: 500, fitnessMin: 2, jointMin: 2 },
  diversity: [0, 0, 3, 6, 10], // percent, by number of divisions on the team
  divisions: [
    { id: 'rookie', name: 'Rookie', to: '5.8', text: '5.8 and below' },
    { id: 'developing', name: 'Developing', to: '5.10-', text: '5.9 to 5.10-' },
    { id: 'intermediate', name: 'Intermediate', to: '5.11-', text: '5.10 to 5.11-' },
    { id: 'advanced', name: 'Advanced', to: '5.15+', text: '5.11 and above' },
  ],
  // Leaderboard-only maths (never adds to team points)
  power: { base: 10, growth: 1.25, flash: 1.2, top: 10 },
  community: { unique: 10, cross: 5, repeat: 5 },
  improved: { step: 100, project: 50 },
};

// Five two-week sessions. Each set goes up on a Tuesday and comes down two weeks later, on a Monday.
export const ROUNDS = [
  ['Explore Übergrippen', at(2027, 2, 2)],
  ['Fancy Footwork', at(2027, 2, 16)],
  ['Power & Endurance', at(2027, 3, 2)],
  ['Better Together', at(2027, 3, 16)],
  ['Redemption', at(2027, 3, 30)],
].map(([name, start], i) => ({ n: i + 1, name, start, end: start + 14 * DAY, rv: 1 }));

// cat = scoring category. pts is used for 'fit' and 'connect'; steps = points for the 1st, 2nd, 3rd time in a round. once = one time for the whole league.
// on:false = seeded but waiting for staff approval.
const c = (id, name, group, cat, desc, pts = 50, x = {}) => ({ id, name, group, cat, desc, pts, max: 1, verify: 'Partner confirms', on: true, ...x });
export const CHALLENGES = [
  c('belay-new', 'Trade belays with someone new', 'Meet someone new', 'meet', 'Climb with a belay-qualified partner you haven’t climbed with before.'),
  c('other-team', 'Climb with another team', 'Meet someone new', 'meet', 'Climb with someone from a different team.'),
  c('free-agent', 'Climb with a free agent', 'Meet someone new', 'meet', 'Help someone without a team feel at home.'),
  c('introduce', 'Introduce two climbers', 'Meet someone new', 'meet', 'Bring two people together for a climb.'),
  c('other-crag', 'Climb with someone from the other ÜG', 'Meet someone new', 'meet', 'Castle Rock meets Denver.'),
  c('joint', 'Organize a joint team climb', 'Meet someone new', 'meet', 'Two or more climbers from each team.'),
  c('reconnect', 'Reconnect with someone you’ve met', 'Meet someone new', 'meet', 'A second climb on a different day.'),
  c('social', 'Attend a league social', 'Meet someone new', 'connect', 'Show up and say hi.', 25, { verify: 'Staff check-in' }),
  c('solve-seq', 'Help solve a tricky sequence', 'Help someone improve', 'mentor', 'Work out the hard part together.'),
  c('teach-move', 'Teach a movement technique', 'Help someone improve', 'mentor', 'Pass on something that helped you.'),
  c('help-pb', 'Help someone reach a personal best', 'Help someone improve', 'mentor', 'Belay, beta or belief.'),
  c('other-project', 'Help another team’s project', 'Help someone improve', 'mentor', 'Support a climber outside your team.'),
  c('project-session', 'Help on a teammate’s project', 'Help someone improve', 'mentor', 'Be there while they work it.'),
  c('encourage', 'Encourage a newer climber', 'Help someone improve', 'mentor', 'Climb with someone just starting.'),
  c('yoga', 'Yoga or fitness class', 'Beyond the wall', 'fit', 'Any ÜG yoga or group fitness class.', 50, { max: 3, steps: [50, 75, 100], verify: 'Honor system' }),
  c('strength', 'Workout', 'Beyond the wall', 'fit', 'A full workout in the fitness area.', 50, { max: 3, steps: [50, 75, 100], verify: 'Honor system' }),
  c('technique-class', 'Adult technique class', 'Beyond the wall', 'tech', 'Once, any time during the league.', 50, { once: true, verify: 'Honor system' }),
  c('guest', 'Bring a first-time guest', 'Beyond the wall', 'connect', 'Share the crag with a friend.', 50, { verify: 'Front desk' }),
  c('event', 'Join a community event', 'Beyond the wall', 'connect', 'Any ÜG community event.', 25, { verify: 'Staff check-in' }),
];

// Eight new routes every round, labeled 1 (easiest) to 8 (hardest). Grades stay secret until the two-week session is over.
export const SET = { count: 8, grades: ['5.8', '5.9', '5.10-', '5.10', '5.10+', '5.11-', '5.11', '5.12-'], range: '5.8 to 5.12-', revealDay: 7 };

export const HF = {
  welcome: 'Made me feel welcome', improve: 'Helped me improve', encourage: 'Encouraged me',
  introduce: 'Introduced me to someone', celebrate: 'Celebrated my accomplishment', beyond: 'Went above and beyond',
};
// Remixes ("lap" in the code): another way to earn on one of the eight you can't send. Climb a different route within lapWithin grades of your flash grade (or harder), the hard way.
// Climbers with a flash grade of openTo or below can also just climb any route on open holds.
export const LAPS = { hover: ['3-second hover', 'Hold your hand over each hold for 3 seconds before you take it.'], open: ['Open holds (rainbow)', 'Climb any route, any grade, using any holds you like.'], short: ['Short rope', 'Clip a short rope as you go, like a lead climb. Use top rope or auto belay.'] };
export const OUT = { flash: 'Flash', clean: 'Sent', attempt: 'No send yet' };
