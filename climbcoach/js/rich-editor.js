/* Visual text editor for the admin lesson manager. Shows lesson Markdown as real headings, bold text,
   lists and callouts, and turns it back into the same Markdown when saved. Files stay Markdown.
   Supported: ## section headings, ### subheadings, paragraphs, **bold**, *italic*, `code`, links,
   bullet and numbered lists, > callouts, simple tables and /images. */
(function (root) {
  'use strict';
  const { MD, UI } = root.CJ;
  const { esc, sheet, closeSheet, toast, handlers: H } = UI;

  /* ---------- Markdown → editable HTML ---------- */
  function inl(t) {
    let s = esc(t);
    s = s.replace(/!\[([^\]]*)\]\(((?:\/images\/|assets\/lessons\/)[\w./-]+)\)/g, '<img src="$2" alt="$1">');
    s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2">$1</a>');
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
    return s.replace(/`([^`]+)`/g, '<code>$1</code>');
  }
  function toHtml(md) {
    const lines = String(md || '').replace(/\r/g, '').split('\n'); const out = []; let i = 0;
    while (i < lines.length) {
      const l = lines[i];
      if (!l.trim()) { i++; continue; }
      const h = /^(#{1,4})\s+(.*)$/.exec(l);
      if (h) { const bo = /^Boulders OK\b/i.test(h[2]) ? ' class="bo"' : ''; out.push(h[1].length >= 3 ? `<h3${bo}>${inl(h[2])}</h3>` : `<h2${bo}>${inl(h[2])}</h2>`); i++; continue; }
      if (/^>\s?/.test(l)) { const b = []; while (i < lines.length && /^>\s?/.test(lines[i])) b.push(lines[i++].replace(/^>\s?/, '')); out.push(`<blockquote${/^\*\*Boulders OK:?\*\*/i.test(b[0]) ? ' class="bo"' : ''}><p>${inl(b.join(' '))}</p></blockquote>`); continue; }
      if (/^\|.*\|\s*$/.test(l) && i + 1 < lines.length && /^\|[\s:|-]+\|\s*$/.test(lines[i + 1])) {
        const row = (r) => r.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim());
        const head = row(l); i += 2; const body = []; while (i < lines.length && /^\|.*\|\s*$/.test(lines[i])) body.push(row(lines[i++]));
        out.push(`<table><thead><tr>${head.map(c => `<th>${inl(c)}</th>`).join('')}</tr></thead><tbody>${body.map(r => `<tr>${r.map(c => `<td>${inl(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`); continue;
      }
      if (/^\s*([-*]|\d+\.)\s+/.test(l)) { const ord = /^\s*\d+\./.test(l); const it = []; while (i < lines.length && /^\s*([-*]|\d+\.)\s+/.test(lines[i])) it.push(lines[i++].replace(/^\s*([-*]|\d+\.)\s+/, '')); out.push(`<${ord ? 'ol' : 'ul'}>${it.map(x => `<li>${inl(x)}</li>`).join('')}</${ord ? 'ol' : 'ul'}>`); continue; }
      const b = []; while (i < lines.length && lines[i].trim() && !/^(#{1,4}\s|>|\||\s*([-*]|\d+\.)\s)/.test(lines[i])) b.push(lines[i++]); out.push(`<p>${inl(b.join(' '))}</p>`);
    }
    return out.join('') || '<p><br></p>';
  }

  /* ---------- editable HTML → Markdown ---------- */
  const clean = (s) => s.replace(/ /g, ' ').replace(/[ \t\r\n]+/g, ' ');
  function wrap(mark, inner) { const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(inner); return m[2] ? `${m[1]}${mark}${m[2]}${mark}${m[3]}` : inner; }
  function inline(node) {
    let s = '';
    node.childNodes.forEach(n => {
      if (n.nodeType === 3) { s += clean(n.nodeValue); return; }
      if (n.nodeType !== 1) return;
      const t = n.tagName; const fw = n.style && (n.style.fontWeight === 'bold' || Number(n.style.fontWeight) >= 600); const fi = n.style && n.style.fontStyle === 'italic';
      if (t === 'BR') s += ' ';
      else if (t === 'STRONG' || t === 'B' || fw) s += wrap('**', inline(n).replace(/\*\*/g, ''));
      else if (t === 'EM' || t === 'I' || fi) s += wrap('*', inline(n));
      else if (t === 'CODE') s += '`' + n.textContent + '`';
      else if (t === 'A') { const href = n.getAttribute('href') || ''; s += /^https?:\/\//.test(href) ? `[${inline(n).trim()}](${href})` : inline(n); }
      else if (t === 'IMG') { const src = n.getAttribute('src') || ''; if (/^(\/images\/|assets\/lessons\/)/.test(src)) s += `![${n.getAttribute('alt') || ''}](${src})`; }
      else s += inline(n);
    });
    return s;
  }
  const line = (n) => inline(n).replace(/ {2,}/g, ' ').trim();
  function toMd(rootEl) {
    const blocks = []; let loose = null;
    const flush = () => { if (loose && loose.trim()) blocks.push(loose.replace(/ {2,}/g, ' ').trim()); loose = null; };
    const list = (n, ord) => { let k = 0; return [...n.querySelectorAll(':scope > li')].map(li => { const nested = [...li.querySelectorAll(':scope > ul, :scope > ol')]; nested.forEach(x => x.remove()); const t = line(li); const sub = nested.map(x => list(x, x.tagName === 'OL')).join('\n'); return (t ? `${ord ? `${++k}.` : '-'} ${t}` : '') + (sub ? (t ? '\n' : '') + sub : ''); }).filter(Boolean).join('\n'); };
    const walk = (parent) => parent.childNodes.forEach(n => {
      if (n.nodeType === 3) { loose = (loose || '') + clean(n.nodeValue); return; }
      if (n.nodeType !== 1) return;
      const t = n.tagName;
      if (['B', 'STRONG', 'EM', 'I', 'A', 'CODE', 'SPAN', 'FONT', 'IMG', 'U'].includes(t)) { const tmp = document.createElement('p'); tmp.appendChild(n.cloneNode(true)); loose = (loose || '') + inline(tmp); return; }
      if (t === 'BR') { flush(); return; }
      flush();
      if (/^H[1-6]$/.test(t)) {
        const mark = /^H[12]$/.test(t) ? '## ' : '### ';
        // A heading that ended up wrapped around other blocks: first line is the heading, the rest stays as text.
        const inner = n.querySelectorAll('li, p, div'); const parts = inner.length ? [...inner].map(line).filter(Boolean) : [line(n)];
        if (parts[0]) blocks.push(mark + parts[0]); parts.slice(1).forEach(x => blocks.push(x));
      }
      else if (t === 'UL' || t === 'OL') { const x = list(n.cloneNode(true), t === 'OL'); if (x) blocks.push(x); }
      else if (t === 'BLOCKQUOTE') { const parts = [...n.childNodes].map(c => c.nodeType === 1 ? line(c) : clean(c.nodeValue || '').trim()).filter(Boolean); const x = parts.join(' '); if (x) blocks.push('> ' + x); }
      else if (t === 'TABLE') { const rows = [...n.querySelectorAll('tr')].map(r => [...r.children].map(c => line(c).replace(/\|/g, '/'))); if (rows.length) { const w = Math.max(...rows.map(r => r.length)); const fmt = (r) => '| ' + Array.from({ length: w }, (_, k) => r[k] || '').join(' | ') + ' |'; blocks.push([fmt(rows[0]), '|' + Array(w).fill('---').join('|') + '|', ...rows.slice(1).map(fmt)].join('\n')); } }
      else if (t === 'DIV' && n.querySelector('p,h2,h3,ul,ol,blockquote,table,div')) walk(n);
      else { const x = line(n); if (x) blocks.push(x); }
    });
    walk(rootEl); flush();
    return blocks.join('\n\n') + '\n';
  }

  /* ---------- the editor ---------- */
  const B = (cmd, label, title, extra = '') => `<button type="button" class="rtb" data-act="rte-cmd" data-c="${cmd}" title="${esc(title)}" aria-label="${esc(title)}" ${extra}>${label}</button>`;
  function html(id, md, opts = {}) {
    return `<div class="rte-wrap" data-id="${id}">
      <div class="rte-tools" role="toolbar" aria-label="Text formatting">
        ${B('h2', 'Section heading', 'Section heading')}${B('h3', 'Subheading', 'Subheading')}${B('p', 'Normal text', 'Normal text')}<span class="rtsep"></span>
        ${B('bold', '<b>B</b>', 'Bold')}${B('italic', '<i>I</i>', 'Italic')}${B('link', 'Link', 'Add a link')}<span class="rtsep"></span>
        ${B('ul', '• List', 'Bulleted list')}${B('ol', '1. List', 'Numbered list')}${B('quote', 'Callout', 'Callout box')}${opts.boulders === false ? '' : B('bo', 'Boulders OK', 'Bouldering-only callout: shown only to climbers who turned on Boulders OK')}<span class="rtsep"></span>
        ${B('undo', '↶', 'Undo')}${B('redo', '↷', 'Redo')}
        <button type="button" class="rtb rtmode" data-act="rte-mode" title="Switch between the visual editor and Markdown">Show Markdown</button></div>
      <div class="rte" id="${id}-vis" contenteditable="true" role="textbox" aria-multiline="true" aria-label="${esc(opts.label || 'Text')}" style="min-height:${opts.minHeight || 320}px">${toHtml(md)}</div>
      <textarea class="t mono" id="${id}" rows="${opts.rows || 18}" hidden>${esc(md || '')}</textarea></div>`;
  }
  const visual = (id) => { const t = document.getElementById(id); return t && t.hidden; };
  // Current Markdown, whichever view is showing.
  function value(id) { const t = document.getElementById(id); if (!t) return ''; return visual(id) ? toMd(document.getElementById(id + '-vis')) : t.value; }
  const wrapOf = (el) => el.closest('.rte-wrap');
  let saved = null;
  const saveSel = () => { const s = getSelection(); saved = s.rangeCount ? s.getRangeAt(0).cloneRange() : null; };
  const restoreSel = (ed) => { ed.focus(); if (saved) { const s = getSelection(); s.removeAllRanges(); s.addRange(saved); } };
  const blockOf = (ed) => { let n = getSelection().anchorNode; while (n && n !== ed) { if (n.nodeType === 1 && /^(H[1-6]|P|BLOCKQUOTE|LI|DIV)$/.test(n.tagName)) return n.closest('blockquote') || n; n = n.parentNode; } return null; };
  function changed(ed) { ed.dispatchEvent(new Event('input', { bubbles: true })); tools(ed); }
  H['rte-cmd'] = (el) => {
    const w = wrapOf(el); const ed = w.querySelector('.rte'); if (ed.hidden) return; const c = el.dataset.c; ed.focus();
    try { document.execCommand('defaultParagraphSeparator', false, 'p'); } catch (e) { /* older browsers */ }
    const cur = blockOf(ed); const tag = cur ? cur.tagName : '';
    if (c === 'h2' || c === 'h3') document.execCommand('formatBlock', false, tag === c.toUpperCase() ? 'p' : c);
    else if (c === 'p') document.execCommand('formatBlock', false, 'p');
    else if (c === 'quote') document.execCommand('formatBlock', false, tag === 'BLOCKQUOTE' ? 'p' : 'blockquote');
    else if (c === 'bo') {
      if (tag !== 'BLOCKQUOTE') document.execCommand('formatBlock', false, 'blockquote');
      const q = blockOf(ed); const bq = q && q.closest('blockquote');
      if (bq) { bq.classList.add('bo'); if (!/^\s*Boulders OK/i.test(bq.textContent)) { const p = bq.querySelector('p') || bq; const st = document.createElement('strong'); st.textContent = 'Boulders OK:'; p.insertBefore(document.createTextNode(' '), p.firstChild); p.insertBefore(st, p.firstChild); } }
    }
    else if (c === 'ul') document.execCommand('insertUnorderedList');
    else if (c === 'ol') document.execCommand('insertOrderedList');
    else if (c === 'link') {
      saveSel(); const txt = saved ? saved.toString() : '';
      if (!txt) { toast('Select the words to link first'); return; }
      sheet('Add a link', `<label class="f" for="rte-url" style="margin-top:0">Web address for “${esc(txt.slice(0, 60))}”</label><input class="t" id="rte-url" type="url" placeholder="https://" autofocus><div class="row" style="margin-top:12px"><button class="btn" id="rte-url-ok">Add link</button><button class="btn ghost" id="rte-url-rm">Remove link</button></div>`);
      const go = (url) => { closeSheet(); restoreSel(ed); if (url) document.execCommand('createLink', false, url); else document.execCommand('unlink'); changed(ed); };
      document.getElementById('rte-url-ok').onclick = () => { const u = document.getElementById('rte-url').value.trim(); if (!/^https?:\/\/\S+$/.test(u)) { toast('Use a full address starting with https://'); return; } go(u); };
      document.getElementById('rte-url-rm').onclick = () => go(null);
      document.getElementById('rte-url').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); document.getElementById('rte-url-ok').click(); } };
      return;
    } else document.execCommand(c);
    changed(ed);
  };
  H['rte-mode'] = (el) => {
    const w = wrapOf(el); const ed = w.querySelector('.rte'); const ta = w.querySelector('textarea');
    if (ta.hidden) { ta.value = toMd(ed); ta.hidden = false; ed.hidden = true; el.textContent = 'Show formatted'; w.querySelectorAll('[data-act=rte-cmd]').forEach(b => { b.disabled = true; }); ta.focus(); }
    else { ed.innerHTML = toHtml(ta.value); ta.hidden = true; ed.hidden = false; el.textContent = 'Show Markdown'; w.querySelectorAll('[data-act=rte-cmd]').forEach(b => { b.disabled = false; }); ed.focus(); }
  };
  // Highlight the toolbar buttons that match the text under the cursor.
  function tools(ed) {
    const w = wrapOf(ed); if (!w) return; const tag = (blockOf(ed) || {}).tagName || '';
    const on = { h2: tag === 'H2' || tag === 'H1', h3: /^H[3-6]$/.test(tag), quote: tag === 'BLOCKQUOTE', ul: !!(getSelection().anchorNode && getSelection().anchorNode.parentElement && getSelection().anchorNode.parentElement.closest('ul')), ol: !!(getSelection().anchorNode && getSelection().anchorNode.parentElement && getSelection().anchorNode.parentElement.closest('ol')) };
    try { on.bold = document.queryCommandState('bold'); on.italic = document.queryCommandState('italic'); } catch (e) { /* ignore */ }
    w.querySelectorAll('[data-act=rte-cmd]').forEach(b => b.setAttribute('aria-pressed', on[b.dataset.c] ? 'true' : 'false'));
  }
  document.addEventListener('selectionchange', () => { const a = document.activeElement; if (a && a.classList && a.classList.contains('rte')) tools(a); });
  // Keep the cursor and selection in the text while a toolbar button is pressed.
  document.addEventListener('mousedown', (e) => { if (e.target.closest && e.target.closest('.rte-tools [data-act=rte-cmd]')) e.preventDefault(); });
  // Pasting keeps the words but drops outside formatting, so lessons stay clean.
  document.addEventListener('paste', (e) => { const ed = e.target.closest && e.target.closest('.rte'); if (!ed) return; e.preventDefault(); const t = (e.clipboardData || window.clipboardData).getData('text/plain'); document.execCommand('insertText', false, t); });
  document.addEventListener('keydown', (e) => {
    const ed = e.target.closest && e.target.closest('.rte'); if (!ed || !(e.metaKey || e.ctrlKey)) return;
    const k = e.key.toLowerCase(); if (k === 'b' || k === 'i') { e.preventDefault(); document.execCommand(k === 'b' ? 'bold' : 'italic'); changed(ed); }
    if (k === 'k') { e.preventDefault(); const b = wrapOf(ed).querySelector('[data-c=link]'); if (b) b.click(); }
  });

  root.CJ.RichEditor = { html, value, toHtml, toMd };
})(window);
