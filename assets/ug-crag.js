/* Which crag is this person looking at? Chosen with the Castle Rock / Denver menu on My Apps and used as the
   starting crag in every app. UG_CRAG() gives 'Castle Rock', 'Denver', or '' when nothing has been chosen
   (each app then uses its own default). UG_CRAG.code() gives 'C', 'D' or ''. */
window.UG_CRAG = function () {
  try { var c = JSON.parse(localStorage.getItem('ug_crag') || '{}').crag; return c === 'Castle Rock' || c === 'Denver' ? c : ''; } catch (e) { return ''; }
};
window.UG_CRAG.code = function () { var c = window.UG_CRAG(); return c ? (c === 'Denver' ? 'D' : 'C') : ''; };
