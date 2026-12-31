/* Admin lesson manager: review every lesson in order, edit, add, hide, delete and reorder lessons, FOCUS
   combinations and drills, then send the changes to GitHub as one pull request.
   Edits are saved in this browser first (localStorage, see content.js) and previewed across the app.
   Nothing is written to GitHub until an admin presses Publish. Lesson ids never change once a lesson is on
   GitHub, and lessons that are on GitHub can only be hidden, never deleted, so climbers' history is kept. */
(function (root) {
  'use strict';
  const { MD, UI } = root.CJ;
  const { esc, icon, sheet, closeSheet, toast, handlers: H } = UI;
  const CT = () => root.CJ.Content;
  const LEVELS = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' };
  const CATS = ['technique', 'safety', 'mind', 'training', 'program'];
  const SAFETY_NOTE = '> **Safety note:** This lesson is general education, not medical advice. If something hurts, stop and talk to a doctor or physical therapist.';
  const TEMPLATE = '## Why it matters\n\n\n## How it works\n\n- \n\n## Try it on the wall\n\n\n## Common mistakes\n\n- \n\n## Key takeaway\n\n';
  const TOKEN_KEY = 'cj-gh-token'; const REPO_KEY = 'cj-gh-repo';
  const st = { sub: 'lessons', q: '', level: 'all', cat: 'all', status: 'all', edit: null, msg: null, diff: {}, busy: false, result: null, conflicts: null };
  let env = null;

  /* ---------- local edit store ---------- */
  const readEdits = () => CT().readEdits();
  const writeEdits = (e) => { e.updatedAt = new Date().toISOString(); if (Object.keys(e.files).length) localStorage.setItem(CT().EDITS_KEY, JSON.stringify(e)); else localStorage.removeItem(CT().EDITS_KEY); };
  // Save several files at once. `text: null` removes a file. The original GitHub version is kept for review and conflict checks.
  async function putFiles(list) {
    const e = readEdits();
    for (const { path, text } of list) {
      let cur = e.files[path];
      if (!cur) { let orig = null; try { orig = await CT().fetchRaw(path); } catch (x) { orig = null; } cur = { orig }; }
      if (text === cur.orig || (text === null && cur.orig === null)) delete e.files[path]; else e.files[path] = { orig: cur.orig, text };
    }
    writeEdits(e);
    await root.CJ.App.reloadContent();
  }
  const isNewFile = (path) => { const f = readEdits().files[path]; return !!f && f.orig === null; };

  /* ---------- catalog helpers ---------- */
  const C = () => env.C;
  const programs = () => C().catalog.programs;
  const progById = (id) => programs().find(p => p.id === id);
  const allLessons = () => programs().flatMap(p => p.all.map(l => ({ ...l, program: p })));
  const lessonFor = (id) => allLessons().find(l => l.id === id);
  const unitWord = (p) => p.unitLabel || 'Week';
  const unitTitle = (p, n) => { const w = p.weeks.find(x => x.week === n) || {}; if (w.title) return w.title; const first = p.all.find(l => l.week === n); return first ? first.title : ''; };
  const set = (k) => C().catalog[k].items;
  const progJson = (p) => { const { all, lessons, path, level, ...json } = p; return JSON.parse(JSON.stringify(json)); };
  const jsonText = (o) => JSON.stringify(o, null, 2) + '\n';
  const statusOf = (x) => x.hidden ? 'hidden' : x.reviewStatus === 'published' ? 'reviewed' : 'draft';
  const STATUS = { draft: ['Live · needs review', 'warn'], reviewed: ['Live · reviewed', 'ok'], hidden: ['Hidden', ''] };
  const words = (t) => (String(t).match(/\S+/g) || []).length;
  const slug = (t) => String(t).toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
  const focusUses = (id) => allLessons().filter(l => (l.focuses || []).includes(id));
  const drillUses = (id) => allLessons().filter(l => (l.relatedDrills || []).includes(id)).length + set('combinations').filter(c => (c.featuredDrills || []).concat(c.supportingDrills || []).includes(id)).length;

  /* ---------- render ---------- */
  function render(e) {
    env = e; const n = Object.keys(readEdits().files).length;
    const subs = [['lessons', 'Lessons'], ['focus', 'FOCUS'], ['drills', 'Drills'], ['publish', `Review & publish${n ? ` (${n})` : ''}`]];
    const body = st.edit ? editor() : st.sub === 'lessons' ? lessonList() : st.sub === 'focus' ? setList('combinations') : st.sub === 'drills' ? setList('drills') : publishView();
    return `<div class="lm"><div class="row sb" style="margin-bottom:6px"><h2 style="margin:0">Lessons</h2>${n ? `<button class="btn sm" data-act="lm-sub" data-s="publish">${n} unpublished ${n === 1 ? 'change' : 'changes'}</button>` : '<span class="pill ok">Everything matches GitHub</span>'}</div>
      <p class="muted small" style="margin-top:0">Edit, add, hide and reorder lessons. Changes are saved in this browser and previewed across the app. Nothing reaches climbers until you publish and merge on GitHub.</p>
      ${st.edit ? '' : `<div class="lmtabs" role="tablist">${subs.map(([k, l]) => `<button role="tab" data-act="lm-sub" data-s="${k}" aria-selected="${st.sub === k}">${esc(l)}</button>`).join('')}</div>`}
      ${body}</div>`;
  }
  function draw() { root.CJ.App.render(); }

  /* ----- lesson list ----- */
  function lessonList() {
    const q = st.q.trim().toLowerCase();
    const match = (l) => (st.cat === 'all' || (l.category || 'technique') === st.cat) && (st.status === 'all' || statusOf(l) === st.status)
      && (!q || [l.title, l.id, l.summary, l.keyMessage, l.body].some(x => String(x || '').toLowerCase().includes(q)));
    const filtered = q || st.cat !== 'all' || st.status !== 'all';
    const progs = programs().filter(p => st.level === 'all' || p.level === st.level);
    return `<div class="lmbar"><input class="t" type="search" id="lm-q" placeholder="Search titles, ids or text" value="${esc(st.q)}" aria-label="Search lessons">
        <select class="t" data-chg="lm-filter" data-k="level" aria-label="Level"><option value="all">All levels</option>${programs().map(p => `<option value="${esc(p.level)}" ${st.level === p.level ? 'selected' : ''}>${esc(LEVELS[p.level] || p.level)}</option>`).join('')}</select>
        <select class="t" data-chg="lm-filter" data-k="cat" aria-label="Category"><option value="all">All categories</option>${CATS.map(c => `<option ${st.cat === c ? 'selected' : ''}>${c}</option>`).join('')}</select>
        <select class="t" data-chg="lm-filter" data-k="status" aria-label="Status"><option value="all">Any status</option>${Object.entries(STATUS).map(([k, v]) => `<option value="${k}" ${st.status === k ? 'selected' : ''}>${v[0]}</option>`).join('')}</select>
        <button class="btn sm" data-act="lm-new">${icon('plus')} Add lesson</button></div>
      ${progs.map(p => { const units = p.weeks.map(w => ({ w: w.week, ls: p.all.filter(l => l.week === w.week) })); const all = p.all; const drafts = all.filter(l => statusOf(l) === 'draft').length; const hidden = all.filter(l => l.hidden).length;
        return `<section class="lmprog"><h3>${esc((LEVELS[p.level] || p.level).toUpperCase())} — ${esc(p.title)}<span class="small muted"> · ${all.length - hidden} live${drafts ? ` · ${drafts} need review` : ''}${hidden ? ` · ${hidden} hidden` : ''}</span></h3>
          ${units.map(({ w, ls }) => { const vis = ls.filter(match); if (filtered && !vis.length) return '';
            return `<div class="lmunit"><div class="row sb"><b>${esc(unitWord(p))} ${w} — ${esc(unitTitle(p, w))}</b><button class="link small" data-act="lm-new" data-p="${esc(p.id)}" data-w="${w}">+ Add to ${esc(unitWord(p))} ${w}</button></div>
              ${!ls.length ? '<p class="tiny muted">No lessons yet.</p>' : ''}
              ${vis.map(l => { const [sl, sc] = STATUS[statusOf(l)]; const i = ls.indexOf(l); const ch = readEdits().files[l.path];
                return `<div class="lmrow ${l.hidden ? 'hid' : ''}"><span class="lmnum">${i + 1}</span>
                  <button class="lmmain" data-act="lm-edit" data-id="${esc(l.id)}"><b>${esc(l.title)}</b><span class="tiny muted">${esc(l.category || 'technique')} · ${l.readTime || '?'} min · <code>${esc(l.id)}</code>${(l.focuses || [])[0] ? ` · FOCUS: ${esc(((set('combinations').find(c => c.id === l.focuses[0]) || {}).title) || l.focuses[0])}` : ''}</span></button>
                  <span class="pill ${sc}">${sl}</span>${ch ? '<span class="pill ac">Edited</span>' : ''}
                  ${filtered ? '' : `<span class="lmmove"><button class="icon-btn" data-act="lm-move" data-id="${esc(l.id)}" data-d="-1" aria-label="Move ${esc(l.title)} up">${icon('back')}</button><button class="icon-btn" data-act="lm-move" data-id="${esc(l.id)}" data-d="1" aria-label="Move ${esc(l.title)} down">${icon('next')}</button></span>`}</div>`; }).join('')}</div>`; }).join('')}</section>`; }).join('')}
      <p class="tiny muted">Arrows move a lesson up or down; at the top or bottom of a ${'week'} it moves into the next one. Order is the recommended reading order. Every lesson stays open to climbers.</p>`;
  }

  /* ----- FOCUS and drill lists ----- */
  function setList(kind) {
    const items = set(kind).slice().sort((a, b) => a.title.localeCompare(b.title)); const q = st.q.trim().toLowerCase();
    const vis = items.filter(x => !q || [x.title, x.id, x.description, x.summary].some(v => String(v || '').toLowerCase().includes(q)));
    const label = kind === 'drills' ? 'drill' : 'focus';
    return `<div class="lmbar"><input class="t" type="search" id="lm-q" placeholder="Search ${kind === 'drills' ? 'drills' : 'focuses'}" value="${esc(st.q)}"><button class="btn sm" data-act="lm-new-set" data-k="${kind}">${icon('plus')} Add ${label}</button></div>
      ${vis.map(x => { const [sl, sc] = STATUS[statusOf(x)]; const uses = kind === 'drills' ? drillUses(x.id) : focusUses(x.id).length;
        return `<div class="lmrow ${x.hidden ? 'hid' : ''}"><button class="lmmain" data-act="lm-edit-set" data-k="${kind}" data-id="${esc(x.id)}"><b>${esc(x.title)}</b><span class="tiny muted">${esc(x.description || x.summary || '')} · <code>${esc(x.id)}</code> · used by ${uses}</span></button><span class="pill ${sc}">${sl}</span>${readEdits().files[x.path] ? '<span class="pill ac">Edited</span>' : ''}</div>`; }).join('') || '<p class="muted">Nothing matches.</p>'}`;
  }

  /* ----- pickers: chips you can add and remove ----- */
  function picker(name, options, selected, max) {
    const byId = Object.fromEntries(options.map(o => [o.id, o.title]));
    return `<div class="lmpick" data-name="${name}" data-max="${max || 99}"><div class="chips">${selected.map(id => chip(id, byId[id] || id + ' (missing)')).join('')}</div>
      <select class="t" data-chg="lm-pick" aria-label="Add"><option value="">+ Add…</option>${options.map(o => `<option value="${esc(o.id)}">${esc(o.title)}${o.sub ? ' · ' + esc(o.sub) : ''}</option>`).join('')}</select></div>`;
  }
  const chip = (id, title) => `<span class="pill lmchip" data-id="${esc(id)}">${esc(title)}<button type="button" data-act="lm-unpick" aria-label="Remove ${esc(title)}">×</button></span>`;
  const picked = (name) => [...document.querySelectorAll(`.lmpick[data-name="${name}"] .lmchip`)].map(x => x.dataset.id);
  H['lm-pick'] = (el) => { const box = el.closest('.lmpick'); const v = el.value; el.value = ''; if (!v) return; const cur = [...box.querySelectorAll('.lmchip')].map(x => x.dataset.id); if (cur.includes(v)) return; if (cur.length >= Number(box.dataset.max)) { toast(`Up to ${box.dataset.max}`); return; } box.querySelector('.chips').insertAdjacentHTML('beforeend', chip(v, el.querySelector(`option[value="${CSS.escape(v)}"]`).textContent.split(' · ')[0])); };
  H['lm-unpick'] = (el) => el.closest('.lmchip').remove();

  /* ----- lesson editor ----- */
  function editor() {
    const ed = st.edit; if (ed.kind !== 'lesson') return setEditor();
    const l = ed.draft; const p = progById(l.programId) || programs()[0]; const locked = !!ed.orig && !isNewFile(ed.orig.path);
    const lessonOpts = allLessons().filter(x => x.id !== ed.origId).map(x => ({ id: x.id, title: x.title, sub: `${LEVELS[x.program.level] || ''} ${unitWord(x.program)} ${x.week}` }));
    const focusOpts = set('combinations').map(c => ({ id: c.id, title: c.title + (c.hidden ? ' (hidden)' : '') }));
    const drillOpts = set('drills').map(d => ({ id: d.id, title: d.title + (d.hidden ? ' (hidden)' : '') }));
    const relLessons = (l.related || []).filter(x => String(x).startsWith('lesson:')).map(x => String(x).slice(7));
    return `<div class="row sb"><button class="link" data-act="lm-close">${icon('back')} All lessons</button><span class="small muted">${ed.orig ? `Editing <code>${esc(ed.orig.path.replace('content/', ''))}</code>` : 'New lesson'}</span></div>
      ${st.msg ? `<div class="card" style="border:2px solid var(--accent)">${st.msg}</div>` : ''}
      <form class="card lmform" id="lm-form" onsubmit="return false">
        <label class="f" for="lf-title">Title</label><input class="t" id="lf-title" maxlength="80" value="${esc(l.title || '')}" required>
        <label class="f" for="lf-id">Id ${locked ? '<span class="tiny muted">(locked: climbers\' progress is stored against it)</span>' : '<span class="tiny muted">(lowercase-with-dashes, filled from the title)</span>'}</label><input class="t" id="lf-id" value="${esc(l.id || '')}" ${locked ? 'readonly' : ''} data-auto="${l.id ? '0' : '1'}">
        <div class="grid2"><div><label class="f" for="lf-prog">Level</label><select class="t" id="lf-prog" data-chg="lm-prog">${programs().map(x => `<option value="${esc(x.id)}" ${x.id === p.id ? 'selected' : ''}>${esc(LEVELS[x.level] || x.level)} — ${esc(x.title)}</option>`).join('')}</select></div>
          <div><label class="f" for="lf-week">${esc(unitWord(p))}</label><select class="t" id="lf-week">${p.weeks.map(w => `<option value="${w.week}" ${w.week === l.week ? 'selected' : ''}>${esc(unitWord(p))} ${w.week} — ${esc(unitTitle(p, w.week))}</option>`).join('')}</select></div></div>
        <div class="grid2"><div><label class="f" for="lf-cat">Category</label><select class="t" id="lf-cat">${CATS.map(c => `<option ${(l.category || 'technique') === c ? 'selected' : ''}>${c}</option>`).join('')}</select></div>
          <div><label class="f" for="lf-read">Read time (minutes)</label><input class="t" id="lf-read" type="number" min="1" max="30" value="${esc(l.readTime || 3)}" data-auto="${ed.orig ? '0' : '1'}"></div></div>
        <label class="f" for="lf-sum">Summary <span class="tiny muted">(shown on lesson cards, up to 140 characters)</span></label><input class="t" id="lf-sum" maxlength="200" value="${esc(l.summary || '')}">
        <label class="f" for="lf-key">Key message <span class="tiny muted">(the one idea to remember, up to 120 characters)</span></label><input class="t" id="lf-key" maxlength="200" value="${esc(l.keyMessage || '')}">
        <div class="row sb" style="margin-top:14px"><label class="f" for="lf-body-vis" style="margin:0">Lesson text</label><button type="button" class="link small" data-act="lm-preview">Preview as climber</button></div>
        <p class="tiny muted" style="margin:2px 0 6px">Use <b>Section heading</b> for each part (Why it matters, How it works…). Bold, lists and callouts show here the way climbers see them. Lessons are rope-first: put bouldering tips in a <b>Boulders OK</b> callout, or start a heading with “Boulders OK:”. Only climbers who turn on Boulders OK see those. Write <code data-raw>{{place}}</code> where the climbing facility is named: climbers see “crag” at Übergrippen and “gym” elsewhere.</p>
        ${root.CJ.RichEditor.html('lf-body', l.body || TEMPLATE, { label: 'Lesson text' })}
        <p class="tiny muted" id="lf-words">${words(l.body || '')} words</p>
        <label class="row" style="margin-top:10px"><input type="checkbox" id="lf-safety" ${l.safety ? 'checked' : ''}> Safety lesson (adds the standard safety note at the end)</label>
        <label class="f">FOCUS <span class="tiny muted">(first one is the main FOCUS button)</span></label>${picker('focuses', focusOpts, l.focuses || [], 3)}
        <label class="f">Drills</label>${picker('drills', drillOpts, l.relatedDrills || [], 4)}
        <label class="f">Related lessons <span class="tiny muted">(shown under Go deeper)</span></label>${picker('related', lessonOpts, relLessons, 3)}
        <label class="f" for="lf-status">Status</label><select class="t" id="lf-status"><option value="draft" ${statusOf(l) === 'draft' ? 'selected' : ''}>Live · needs review</option><option value="reviewed" ${statusOf(l) === 'reviewed' ? 'selected' : ''}>Live · reviewed</option><option value="hidden" ${statusOf(l) === 'hidden' ? 'selected' : ''}>Hidden from climbers</option></select>
        <div class="row" style="margin-top:18px"><button class="btn" data-act="lm-save">Save</button><button class="btn ghost" data-act="lm-preview">Preview</button>${ed.orig ? `<button class="btn ghost" data-act="lm-dup">Duplicate</button>${locked ? '' : '<button class="btn ghost" data-act="lm-del">Delete</button>'}` : ''}<button class="btn ghost" data-act="lm-close">Cancel</button></div>
        ${locked ? '<p class="tiny muted">Lessons that are on GitHub can be hidden but not deleted, so climbers who finished them keep their history and awards.</p>' : ''}
      </form>`;
  }
  const val = (id) => (document.getElementById(id) || {}).value;
  function readLessonForm() {
    const body = root.CJ.RichEditor.value('lf-body') || '';
    return { title: val('lf-title').trim(), id: val('lf-id').trim(), programId: val('lf-prog'), week: Number(val('lf-week')), category: val('lf-cat'), readTime: Number(val('lf-read')) || 1,
      summary: val('lf-sum').trim(), keyMessage: val('lf-key').trim(), body, safety: document.getElementById('lf-safety').checked, focuses: picked('focuses'), relatedDrills: picked('drills'), relatedLessons: picked('related'), status: val('lf-status') };
  }
  function validateLesson(f, ed) {
    const err = []; const warn = [];
    if (!f.title) err.push('Add a title.'); else if (f.title.length > 60) err.push('Keep the title to 60 characters or fewer.');
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(f.id)) err.push('Id must be lowercase letters, numbers and dashes.');
    if (f.id !== ed.origId && allLessons().some(l => l.id === f.id)) err.push(`Another lesson already uses the id "${f.id}".`);
    if (!f.summary) err.push('Add a summary.'); else if (f.summary.length > 140) warn.push('Summary is longer than 140 characters.');
    if (!f.keyMessage) err.push('Add a key message.'); else if (f.keyMessage.length > 120) warn.push('Key message is longer than 120 characters.');
    const p = progById(f.programId); if (!p || !p.weeks.some(w => w.week === f.week)) err.push('Choose a week or unit.');
    if (!f.focuses.length) err.push('Choose at least one FOCUS.');
    f.focuses.forEach(x => { if (!set('combinations').some(c => c.id === x)) err.push(`FOCUS "${x}" doesn't exist.`); });
    f.relatedDrills.forEach(x => { if (!set('drills').some(d => d.id === x)) err.push(`Drill "${x}" doesn't exist.`); });
    if (words(f.body) < 120) warn.push(`The lesson text is short (${words(f.body)} words). Most lessons are 250–500.`);
    return { err, warn };
  }
  async function saveLesson(force) {
    const ed = st.edit; const f = readLessonForm(); const v = validateLesson(f, ed);
    if (v.err.length || (v.warn.length && !force)) { st.msg = `${v.err.length ? `<b>Please fix:</b><ul>${v.err.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}${v.warn.length ? `<b>Check:</b><ul>${v.warn.map(x => `<li>${esc(x)}</li>`).join('')}</ul>${v.err.length ? '' : '<button class="btn sm" data-act="lm-save" data-force="1">Save anyway</button>'}` : ''}`; ed.draft = { ...ed.draft, ...f, related: f.relatedLessons.map(x => 'lesson:' + x) }; draw(); window.scrollTo(0, 0); return; }
    const o = ed.orig; const p = progById(f.programId); const meta = { ...(o ? o.meta : {}) };
    let body = f.body.replace(/\s+$/, '');
    if (f.safety && !body.includes('**Safety note:**')) body += '\n\n' + SAFETY_NOTE;
    const changed = !o || body.trim() !== String(o.body).trim() || f.keyMessage !== o.keyMessage;
    Object.assign(meta, { id: f.id, title: f.title, week: f.week, level: p.level, category: f.category, readTime: f.readTime, summary: f.summary, keyMessage: f.keyMessage,
      focuses: f.focuses, relatedDrills: f.relatedDrills, related: ((o && o.meta.related) || []).filter(x => !String(x).startsWith('lesson:')).concat(f.relatedLessons.map(x => 'lesson:' + x)),
      safety: f.safety || undefined, version: o ? (Number(o.meta.version) || 1) + (changed ? 1 : 0) : 1, reviewStatus: f.status === 'reviewed' ? 'published' : 'draft' });
    if (!meta.related.length) delete meta.related;
    if (f.status === 'hidden') meta.published = false; else delete meta.published;
    if (!o) { meta.concepts = meta.concepts || []; }
    const dir = `content/programs/${p.id}/`; const file = o && o.programId === p.id ? o.file : `${f.id}.md`; const path = dir + file;
    const writes = [{ path, text: MD.serialize(meta, '\n' + body + '\n') }];
    if (o && o.path !== path) writes.push({ path: o.path, text: null });
    // Update program.json: take the lesson out of its old place and put it in the chosen week (kept in place if unchanged).
    const progs = {}; const pj = (id) => progs[id] = progs[id] || progJson(progById(id));
    let pos = null;
    if (o) { const old = pj(o.programId); old.weeks.forEach(w => { const i = (w.lessons || []).findIndex(x => x.id === ed.origId); if (i >= 0) { if (o.programId === p.id && w.week === f.week) pos = i; w.lessons.splice(i, 1); } }); }
    const wk = pj(p.id).weeks.find(w => w.week === f.week); wk.lessons = wk.lessons || [];
    wk.lessons.splice(pos == null ? wk.lessons.length : pos, 0, { id: f.id, file });
    Object.values(progs).forEach(j => writes.push({ path: `content/programs/${j.id}/program.json`, text: jsonText(j) }));
    await putFiles(writes); st.msg = null; st.edit = null; toast('Saved in this browser. Publish when you\'re ready.'); draw();
  }
  H['lm-save'] = (el) => { if (st.edit.kind === 'lesson') saveLesson(!!el.dataset.force); else saveSet(!!el.dataset.force); };
  H['lm-close'] = () => { st.edit = null; st.msg = null; draw(); };
  H['lm-sub'] = (el) => { st.sub = el.dataset.s; st.edit = null; st.q = ''; draw(); };
  H['lm-filter'] = (el) => { st[el.dataset.k] = el.value; draw(); };
  H['lm-prog'] = (el) => { const p = progById(el.value); const sel = document.getElementById('lf-week'); sel.innerHTML = p.weeks.map(w => `<option value="${w.week}">${esc(unitWord(p))} ${w.week} — ${esc(unitTitle(p, w.week))}</option>`).join(''); document.querySelector('label[for=lf-week]').textContent = unitWord(p); };
  H['lm-edit'] = (el) => { const l = lessonFor(el.dataset.id); st.edit = { kind: 'lesson', origId: l.id, orig: l, draft: { ...l } }; st.msg = null; draw(); window.scrollTo(0, 0); };
  H['lm-new'] = (el) => { const p = progById(el.dataset.p) || (st.level !== 'all' && programs().find(x => x.level === st.level)) || programs()[0]; st.edit = { kind: 'lesson', origId: null, orig: null, draft: { programId: p.id, week: Number(el.dataset.w) || p.weeks[0].week, category: 'technique', readTime: 3, reviewStatus: 'draft', focuses: [], relatedDrills: [] } }; st.msg = null; draw(); window.scrollTo(0, 0); };
  H['lm-dup'] = () => { const f = readLessonForm(); let id = f.id + '-copy'; let n = 2; while (allLessons().some(l => l.id === id)) id = `${f.id}-copy-${n++}`; st.edit = { kind: 'lesson', origId: null, orig: null, draft: { ...st.edit.draft, ...f, id, title: f.title + ' (copy)', related: f.relatedLessons.map(x => 'lesson:' + x), reviewStatus: 'draft', hidden: false } }; st.msg = null; draw(); toast('Copy ready. Save to keep it.'); };
  H['lm-del'] = () => { const o = st.edit.orig; UI.confirmDialog('Delete this lesson?', `"${o.title}" hasn't been published to GitHub yet, so deleting it removes it completely. This can't be undone.`, 'Delete', async () => {
    const j = progJson(progById(o.programId)); j.weeks.forEach(w => { w.lessons = (w.lessons || []).filter(x => x.id !== o.id); });
    await putFiles([{ path: o.path, text: null }, { path: `content/programs/${j.id}/program.json`, text: jsonText(j) }]); st.edit = null; toast('Lesson deleted'); draw(); }, true); };
  // Up/down within a week; past the first or last lesson it moves into the neighbouring week.
  H['lm-move'] = async (el) => {
    const l = lessonFor(el.dataset.id); const d = Number(el.dataset.d); const j = progJson(l.program);
    const wi = j.weeks.findIndex(w => (w.lessons || []).some(x => x.id === l.id)); const arr = j.weeks[wi].lessons; const i = arr.findIndex(x => x.id === l.id);
    if (i + d >= 0 && i + d < arr.length) { const [x] = arr.splice(i, 1); arr.splice(i + d, 0, x); }
    else { const nw = j.weeks[wi + d]; if (!nw) { toast(d < 0 ? 'Already first' : 'Already last'); return; } const [x] = arr.splice(i, 1); nw.lessons = nw.lessons || []; if (d < 0) nw.lessons.push(x); else nw.lessons.unshift(x);
      const src = await CT().fetchRaw(l.path).catch(() => null); const text = (readEdits().files[l.path] || {}).text || src; if (text) { const pm = MD.parseFrontMatter(text); pm.meta.week = nw.week; await putFiles([{ path: l.path, text: MD.serialize(pm.meta, pm.body) }]); } }
    await putFiles([{ path: `content/programs/${j.id}/program.json`, text: jsonText(j) }]);
  };
  function previewHtml(f) {
    const parts = MD.sections(f.body + (f.safety && !f.body.includes('**Safety note:**') ? '\n\n' + SAFETY_NOTE : ''));
    return `<article class="lesson"><div class="muted small">${f.readTime} min read</div><h1>${esc(f.title)}</h1><p class="muted">${esc(f.summary)}</p>${MD.render(parts.intro)}${parts.sections.map(s => `<h2>${esc(s.title)}</h2>${MD.render(s.body)}`).join('')}<div class="card brand" style="margin-top:18px"><div class="muted small">Key takeaway</div><p style="font-size:20px;margin:0;font-weight:600">${esc(f.keyMessage)}</p></div></article>`;
  }
  H['lm-preview'] = () => { if (st.edit.kind === 'lesson') { const f = readLessonForm(); sheet('Preview', previewHtml(f)); } else { const f = readSetForm(); sheet('Preview', `<article class="lesson"><h1>${esc(f.title)}</h1><p class="muted">${esc(f.summary || f.description || '')}</p>${MD.render(f.body)}</article>`); } };
  document.addEventListener('input', (e) => {
    const t = e.target; if (!t.id || !/^l[fs]-/.test(t.id)) return;
    if (t.id === 'lf-title' || t.id === 'ls-title') { const idEl = document.getElementById(t.id === 'lf-title' ? 'lf-id' : 'ls-id'); if (idEl && idEl.dataset.auto === '1' && !idEl.readOnly) idEl.value = slug(t.value); }
    if (t.id === 'lf-id' || t.id === 'ls-id') t.dataset.auto = '0';
    if (t.id === 'lf-read') t.dataset.auto = '0';
    if (t.id === 'lf-body' || t.id === 'lf-body-vis') { const n = words(root.CJ.RichEditor.value('lf-body')); const w = document.getElementById('lf-words'); if (w) w.textContent = `${n} words`; const r = document.getElementById('lf-read'); if (r && r.dataset.auto === '1') r.value = Math.max(2, Math.round(n / 200)); }
  });
  document.addEventListener('input', (e) => { if (e.target.id === 'lm-q') { st.q = e.target.value; const pos = e.target.selectionStart; draw(); const i = document.getElementById('lm-q'); if (i) { i.focus(); i.setSelectionRange(pos, pos); } } });

  /* ----- FOCUS and drill editor ----- */
  const SET_FIELDS = {
    combinations: { label: 'FOCUS', dir: 'combinations' },
    drills: { label: 'drill', dir: 'drills' }
  };
  H['lm-edit-set'] = (el) => { const x = set(el.dataset.k).find(i => i.id === el.dataset.id); st.edit = { kind: el.dataset.k, origId: x.id, orig: x, draft: { ...x } }; st.msg = null; draw(); window.scrollTo(0, 0); };
  H['lm-new-set'] = (el) => { const k = el.dataset.k; st.edit = { kind: k, origId: null, orig: null, draft: k === 'drills' ? { physicalDemand: 'low', body: '## How to do it\n\n1. \n\n## Cues\n\n- \n\n## Make it easier\n\n\n## Make it harder\n\n' } : { physicalDemand: 'low', supportedLevels: ['getting-started', 'developing', 'experienced'], featuredDrills: [], body: '' } }; st.msg = null; draw(); };
  function setEditor() {
    const ed = st.edit; const k = ed.kind; const x = ed.draft; const locked = !!ed.orig && !isNewFile(ed.orig.path); const isF = k === 'combinations';
    const drillOpts = set('drills').filter(d => d.id !== ed.origId).map(d => ({ id: d.id, title: d.title }));
    const lessonOpts = allLessons().map(l => ({ id: l.id, title: l.title, sub: `${LEVELS[l.program.level] || ''} ${unitWord(l.program)} ${l.week}` }));
    const lv = x.supportedLevels || [];
    return `<div class="row sb"><button class="link" data-act="lm-close">${icon('back')} All ${isF ? 'focuses' : 'drills'}</button><span class="small muted">${ed.orig ? `Editing <code>${esc(ed.orig.path.replace('content/', ''))}</code>` : `New ${SET_FIELDS[k].label}`}</span></div>
      ${st.msg ? `<div class="card" style="border:2px solid var(--accent)">${st.msg}</div>` : ''}
      <form class="card lmform" onsubmit="return false">
        <label class="f" for="ls-title">Title</label><input class="t" id="ls-title" value="${esc(x.title || '')}">
        <label class="f" for="ls-id">Id</label><input class="t" id="ls-id" value="${esc(x.id || '')}" ${locked ? 'readonly' : ''} data-auto="${x.id ? '0' : '1'}">
        ${isF ? `<label class="f" for="ls-desc">Objective <span class="tiny muted">(one line)</span></label><input class="t" id="ls-desc" value="${esc(x.description || '')}">
          <label class="f" for="ls-goal">Your goal today <span class="tiny muted">(discovery, never a grade or count)</span></label><input class="t" id="ls-goal" value="${esc(x.goal || '')}">
          <label class="f">Techniques (featured drills)</label>${picker('featured', drillOpts, x.featuredDrills || [], 3)}
          <label class="f">Supporting drills</label>${picker('supporting', drillOpts, x.supportingDrills || [], 3)}
          <label class="f">Lessons this FOCUS applies</label>${picker('lessons', lessonOpts, x.relatedLessons || [], 8)}
          <label class="f">Practice levels</label><div class="row">${[['getting-started', 'Getting Started'], ['developing', 'Developing'], ['experienced', 'Experienced']].map(([v, l]) => `<label class="row"><input type="checkbox" class="ls-lv" value="${v}" ${lv.includes(v) ? 'checked' : ''}> ${l}</label>`).join('')}</div>`
        : `<label class="f" for="ls-sum">Summary</label><input class="t" id="ls-sum" value="${esc(x.summary || '')}">
          <label class="f" for="ls-cat">Category</label><input class="t" id="ls-cat" value="${esc(x.category || '')}" placeholder="footwork, grip, balance…">
          <label class="f">Can combine with</label>${picker('compatible', drillOpts, x.compatibleDrills || [], 8)}`}
        <label class="f" for="ls-demand">Physical demand</label><select class="t" id="ls-demand">${['low', 'adjustable', 'moderate', 'high'].map(v => `<option ${x.physicalDemand === v ? 'selected' : ''}>${v}</option>`).join('')}</select>
        <label class="f" for="ls-body-vis">${isF ? 'Intro text' : 'Instructions'}</label>${root.CJ.RichEditor.html('ls-body', x.body || '', { label: isF ? 'Intro text' : 'Instructions', minHeight: isF ? 120 : 280, rows: isF ? 5 : 14 })}
        <label class="f" for="ls-status">Status</label><select class="t" id="ls-status"><option value="draft" ${statusOf(x) === 'draft' ? 'selected' : ''}>Live · needs review</option><option value="reviewed" ${statusOf(x) === 'reviewed' ? 'selected' : ''}>Live · reviewed</option><option value="hidden" ${statusOf(x) === 'hidden' ? 'selected' : ''}>Hidden</option></select>
        <div class="row" style="margin-top:18px"><button class="btn" data-act="lm-save">Save</button><button class="btn ghost" data-act="lm-preview">Preview</button>${ed.orig && !locked ? '<button class="btn ghost" data-act="lm-del-set">Delete</button>' : ''}<button class="btn ghost" data-act="lm-close">Cancel</button></div></form>`;
  }
  function readSetForm() {
    const isF = st.edit.kind === 'combinations';
    const f = { title: val('ls-title').trim(), id: val('ls-id').trim(), physicalDemand: val('ls-demand'), body: root.CJ.RichEditor.value('ls-body') || '', status: val('ls-status') };
    if (isF) Object.assign(f, { description: val('ls-desc').trim(), goal: val('ls-goal').trim(), featuredDrills: picked('featured'), supportingDrills: picked('supporting'), relatedLessons: picked('lessons'), supportedLevels: [...document.querySelectorAll('.ls-lv:checked')].map(x => x.value) });
    else Object.assign(f, { summary: val('ls-sum').trim(), category: val('ls-cat').trim(), compatibleDrills: picked('compatible') });
    return f;
  }
  async function saveSet(force) {
    const ed = st.edit; const k = ed.kind; const f = readSetForm(); const err = []; const isF = k === 'combinations';
    if (!f.title) err.push('Add a title.');
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(f.id)) err.push('Id must be lowercase letters, numbers and dashes.');
    if (f.id !== ed.origId && set(k).some(x => x.id === f.id)) err.push(`"${f.id}" is already used.`);
    if (isF && !f.featuredDrills.length) err.push('Choose at least one technique.');
    if (isF && !f.supportedLevels.length) err.push('Choose at least one practice level.');
    if (isF && !f.goal) err.push('Add a goal for the session.');
    const uses = ed.orig ? (isF ? focusUses(ed.origId).length : drillUses(ed.origId)) : 0;
    if (!err.length && f.status === 'hidden' && ed.orig && !ed.orig.hidden && uses && !force) { st.msg = `<b>${uses} lesson${uses > 1 ? 's' : ''} or focuses use this.</b> Hiding it removes it from their FOCUS options. <button class="btn sm" data-act="lm-save" data-force="1">Hide anyway</button>`; ed.draft = { ...ed.draft, ...f }; draw(); return; }
    if (err.length) { st.msg = `<b>Please fix:</b><ul>${err.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`; ed.draft = { ...ed.draft, ...f }; draw(); return; }
    const o = ed.orig; const meta = { ...(o ? o.meta : {}) };
    const { status, body, ...fields } = f; Object.assign(meta, fields);
    if (isF) meta.beginnerFriendly = meta.beginnerFriendly != null ? meta.beginnerFriendly : f.supportedLevels.includes('getting-started');
    meta.version = o ? (Number(o.meta.version) || 1) + 1 : 1; meta.reviewStatus = status === 'reviewed' ? 'published' : 'draft';
    if (status === 'hidden') meta.published = false; else delete meta.published;
    const dir = `content/${SET_FIELDS[k].dir}/`; const file = o ? o.file : `${f.id}.md`;
    const writes = [{ path: dir + file, text: MD.serialize(meta, '\n' + body.replace(/\s+$/, '') + '\n') }];
    if (!o) { const idxPath = C().catalog[k].index; const idx = JSON.parse(await (async () => { const e = readEdits().files[idxPath]; return e ? e.text : CT().fetchRaw(idxPath); })()); if (!idx.files.includes(file)) idx.files.push(file); writes.push({ path: idxPath, text: jsonText(idx) }); }
    await putFiles(writes); st.edit = null; st.msg = null; toast('Saved in this browser'); draw();
  }
  H['lm-del-set'] = () => { const o = st.edit.orig; const k = st.edit.kind; UI.confirmDialog('Delete this?', `"${o.title}" hasn't been published to GitHub yet, so deleting it removes it completely.`, 'Delete', async () => {
    const idxPath = C().catalog[k].index; const e = readEdits().files[idxPath]; const idx = JSON.parse(e ? e.text : await CT().fetchRaw(idxPath)); idx.files = idx.files.filter(f => f !== o.file);
    await putFiles([{ path: o.path, text: null }, { path: idxPath, text: jsonText(idx) }]); st.edit = null; draw(); }, true); };

  /* ---------- review & publish ---------- */
  function lineDiff(a, b) {
    const A = (a || '').split('\n'), B = (b || '').split('\n'); const n = A.length, m = B.length;
    if (n * m > 400000) return `<pre class="lmdiff">${esc(b || '')}</pre>`;
    const L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    const out = []; let i = 0, j = 0;
    while (i < n || j < m) { if (i < n && j < m && A[i] === B[j]) { out.push([' ', A[i]]); i++; j++; } else if (j < m && (i >= n || L[i][j + 1] >= L[i + 1][j])) out.push(['+', B[j++]]); else out.push(['-', A[i++]]); }
    // Show changed lines with two lines of context.
    const keep = out.map((x, k) => x[0] !== ' ' || out.slice(Math.max(0, k - 2), k + 3).some(y => y[0] !== ' '));
    let html = ''; let gap = false;
    out.forEach((x, k) => { if (!keep[k]) { if (!gap) html += '<span class="gap">…</span>'; gap = true; return; } gap = false; html += `<span class="${x[0] === '+' ? 'add' : x[0] === '-' ? 'del' : 'ctx'}">${esc(x[0] + ' ' + x[1]) || ' '}</span>`; });
    return `<pre class="lmdiff">${html}</pre>`;
  }
  function describe(path, f) {
    const m = (t) => t ? MD.parseFrontMatter(t).meta : {};
    const meta = path.endsWith('.md') ? m(f.text || f.orig) : {};
    return meta.title ? `${meta.title}` : path.replace('content/', '');
  }
  function publishView() {
    const e = readEdits(); const files = Object.entries(e.files).sort((a, b) => a[0].localeCompare(b[0]));
    const token = localStorage.getItem(TOKEN_KEY) || ''; const repo = localStorage.getItem(REPO_KEY) || 'matthewleach/Climb';
    return `${st.result ? `<div class="card tint"><b>Pull request created.</b> <a href="${esc(st.result.url)}" target="_blank" rel="noopener">Open pull request #${st.result.number} on GitHub</a>. Merge it there to update GitHub Pages. Say "Push to Live" when you want Netlify updated.<div class="row" style="margin-top:10px"><button class="btn ghost sm" data-act="lm-clear">I've merged it: clear my local edits</button></div></div>` : ''}
      ${st.conflicts ? `<div class="card" style="border:2px solid var(--accent)"><b>These files changed on GitHub since you started editing:</b><ul>${st.conflicts.map(p => `<li><code>${esc(p)}</code></li>`).join('')}</ul><p class="small">Publishing will replace those GitHub changes with your version. You can review the pull request before merging.</p><div class="row"><button class="btn sm" data-act="lm-publish" data-force="1">Publish anyway</button><button class="btn ghost sm" data-act="lm-noconf">Cancel</button></div></div>` : ''}
      ${!files.length ? '<div class="card tint"><p style="margin:0">No unpublished changes. Everything matches GitHub.</p></div>' : `
      <div class="card"><h3 style="margin-top:0">${files.length} changed ${files.length === 1 ? 'file' : 'files'}</h3>
        ${files.map(([p, f]) => { const kind = f.orig === null ? ['Added', 'ok'] : f.text === null ? ['Removed', 'warn'] : ['Edited', 'ac'];
          return `<div class="lmrow"><span class="pill ${kind[1]}">${kind[0]}</span><span class="lmmain" style="cursor:default"><b>${esc(describe(p, f))}</b><span class="tiny muted"><code>${esc(p.replace('content/', ''))}</code></span></span><button class="btn ghost sm" data-act="lm-diff" data-p="${esc(p)}">${st.diff[p] ? 'Hide' : 'Changes'}</button><button class="btn ghost sm" data-act="lm-discard" data-p="${esc(p)}">Discard</button></div>${st.diff[p] ? lineDiff(f.orig, f.text) : ''}`; }).join('')}
        <p class="tiny muted">Discarding one file can leave a lesson out of step with its week list (program.json). Content check (below the list) will flag it.</p>
        <div class="row"><button class="btn ghost sm" data-act="lm-export">Export as .zip</button><button class="btn ghost sm" data-act="lm-discard-all">Discard all changes</button></div></div>
      <div class="card"><h3 style="margin-top:0">Publish to GitHub</h3><p class="small">Sends every change above to GitHub as one pull request to <code>main</code>. Merging it updates GitHub Pages. Netlify only changes when you say "Push to Live".</p>
        <label class="f" for="lm-repo">Repository</label><input class="t" id="lm-repo" value="${esc(repo)}">
        <label class="f" for="lm-token">GitHub token <span class="tiny muted">(fine-grained, Climb repo only, Contents + Pull requests: read and write. Kept only in this browser.)</span></label><input class="t" id="lm-token" type="password" autocomplete="off" value="${esc(token)}" placeholder="github_pat_…">
        <label class="f" for="lm-note">What changed? <span class="tiny muted">(optional, added to the pull request)</span></label><input class="t" id="lm-note" maxlength="200">
        <div class="row" style="margin-top:14px"><button class="btn" data-act="lm-publish" ${st.busy ? 'disabled' : ''}>${st.busy ? 'Publishing…' : 'Publish as pull request'}</button>${token ? '<button class="btn ghost sm" data-act="lm-forget">Forget token</button>' : ''}</div></div>`}
      ${C().problems.length ? `<div class="card flat"><h3 style="margin-top:0">Content check: ${C().problems.length} issue${C().problems.length > 1 ? 's' : ''}</h3>${C().problems.slice(0, 40).map(p => `<p class="small"><b>${esc(p.file)}</b>: ${esc(p.msg)}</p>`).join('')}</div>` : '<p class="small muted">Content check: no problems found.</p>'}`;
  }
  H['lm-diff'] = (el) => { st.diff[el.dataset.p] = !st.diff[el.dataset.p]; draw(); };
  H['lm-discard'] = async (el) => { const e = readEdits(); delete e.files[el.dataset.p]; writeEdits(e); await root.CJ.App.reloadContent(); toast('Discarded'); };
  H['lm-discard-all'] = () => UI.confirmDialog('Discard all changes?', 'Every unpublished edit in this browser will be removed. GitHub is not affected.', 'Discard all', async () => { localStorage.removeItem(CT().EDITS_KEY); st.result = null; await root.CJ.App.reloadContent(); }, true);
  H['lm-clear'] = async () => { localStorage.removeItem(CT().EDITS_KEY); st.result = null; await root.CJ.App.reloadContent(); toast('Local edits cleared'); };
  H['lm-forget'] = () => { localStorage.removeItem(TOKEN_KEY); draw(); };
  H['lm-noconf'] = () => { st.conflicts = null; draw(); };

  /* Minimal .zip writer (stored, no compression) so edits can be exported without a library. */
  function crc32(buf) { let c, crc = 0xFFFFFFFF; for (let n = 0; n < buf.length; n++) { c = (crc ^ buf[n]) & 0xFF; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; crc = (crc >>> 8) ^ c; } return (crc ^ 0xFFFFFFFF) >>> 0; }
  function zip(entries) {
    const enc = new TextEncoder(); const parts = []; const central = []; let off = 0;
    const u16 = (v) => [v & 255, (v >>> 8) & 255]; const u32 = (v) => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255];
    for (const { name, text } of entries) { const nb = enc.encode(name); const data = enc.encode(text); const crc = crc32(data);
      const head = [...u32(0x04034b50), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(nb.length), ...u16(0)];
      parts.push(new Uint8Array(head), nb, data);
      central.push(new Uint8Array([...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(nb.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(off)]), nb);
      off += head.length + nb.length + data.length; }
    const csize = central.reduce((n, b) => n + b.length, 0);
    return new Blob([...parts, ...central, new Uint8Array([...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(entries.length), ...u16(entries.length), ...u32(csize), ...u32(off), ...u16(0)])], { type: 'application/zip' });
  }
  H['lm-export'] = () => {
    const files = Object.entries(readEdits().files); const removed = files.filter(([, f]) => f.text === null).map(([p]) => p);
    const entries = files.filter(([, f]) => f.text !== null).map(([p, f]) => ({ name: p, text: f.text }));
    entries.push({ name: 'CHANGES.txt', text: `Lesson manager export, ${new Date().toISOString()}\n\nAdded or edited:\n${entries.map(x => '  ' + x.name).join('\n')}\n\nRemoved:\n${removed.map(x => '  ' + x).join('\n') || '  (none)'}\n` });
    const a = document.createElement('a'); a.href = URL.createObjectURL(zip(entries)); a.download = `lesson-edits-${new Date().toISOString().slice(0, 10)}.zip`; document.body.appendChild(a); a.click(); a.remove();
  };

  async function gh(token, path, opts = {}) {
    const r = await fetch('https://api.github.com' + path, { ...opts, headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(opts.body ? { 'Content-Type': 'application/json' } : {}) } });
    const j = await r.json().catch(() => ({})); if (!r.ok) { const e = new Error(j.message || `GitHub error ${r.status}`); e.status = r.status; throw e; } return j;
  }
  const b64text = (b) => new TextDecoder().decode(Uint8Array.from(atob(b.replace(/\n/g, '')), c => c.charCodeAt(0)));
  H['lm-publish'] = async (el) => {
    const token = (val('lm-token') || localStorage.getItem(TOKEN_KEY) || '').trim(); const repo = (val('lm-repo') || localStorage.getItem(REPO_KEY) || 'matthewleach/Climb').trim(); const note = (val('lm-note') || '').trim();
    if (!token) { toast('Paste a GitHub token first'); return; }
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) { toast('Repository should look like owner/name'); return; }
    localStorage.setItem(TOKEN_KEY, token); localStorage.setItem(REPO_KEY, repo);
    const files = Object.entries(readEdits().files); if (!files.length) return;
    st.busy = true; st.conflicts = null; draw();
    try {
      const ref = await gh(token, `/repos/${repo}/git/ref/heads/main`); const baseSha = ref.object.sha;
      if (!el.dataset.force) {
        const conf = [];
        for (const [p, f] of files) { if (f.orig === null) continue; try { const c = await gh(token, `/repos/${repo}/contents/${p.split('/').map(encodeURIComponent).join('/')}?ref=${baseSha}`); if (b64text(c.content) !== f.orig) conf.push(p); } catch (x) { if (x.status === 404) conf.push(p); else throw x; } }
        if (conf.length) { st.conflicts = conf; st.busy = false; draw(); return; }
      }
      const commit = await gh(token, `/repos/${repo}/git/commits/${baseSha}`);
      const tree = await gh(token, `/repos/${repo}/git/trees`, { method: 'POST', body: JSON.stringify({ base_tree: commit.tree.sha, tree: files.map(([p, f]) => f.text === null ? { path: p, mode: '100644', type: 'blob', sha: null } : { path: p, mode: '100644', type: 'blob', content: f.text }) }) });
      const list = files.map(([p, f]) => `- ${f.orig === null ? 'Added' : f.text === null ? 'Removed' : 'Edited'}: ${describe(p, f)} (\`${p}\`)`).join('\n');
      const msg = `Lesson manager: ${files.length} content ${files.length === 1 ? 'change' : 'changes'}${note ? '\n\n' + note : ''}\n\n${list}`;
      const nc = await gh(token, `/repos/${repo}/git/commits`, { method: 'POST', body: JSON.stringify({ message: msg, tree: tree.sha, parents: [baseSha] }) });
      const branch = 'content-edits-' + new Date().toISOString().replace(/[-:T]/g, '').slice(0, 12);
      await gh(token, `/repos/${repo}/git/refs`, { method: 'POST', body: JSON.stringify({ ref: 'refs/heads/' + branch, sha: nc.sha }) });
      const pr = await gh(token, `/repos/${repo}/pulls`, { method: 'POST', body: JSON.stringify({ title: `Content: ${note || `${files.length} lesson manager ${files.length === 1 ? 'change' : 'changes'}`}`.slice(0, 120), head: branch, base: 'main', body: `Sent from the admin lesson manager in My Climbing Journey.\n\n${list}\n\nMerging updates GitHub Pages. Netlify updates only on "Push to Live".` }) });
      st.result = { url: pr.html_url, number: pr.number }; toast('Pull request created');
    } catch (x) { toast(x.status === 401 ? 'GitHub rejected the token' : x.status === 403 || x.status === 404 ? 'The token can\'t write to that repository' : x.message); }
    st.busy = false; draw();
  };

  root.CJ.LessonAdmin = { render };
})(window);
