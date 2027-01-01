/* Front-matter parser, safe Markdown renderer and lesson validator.
   All text is HTML-escaped before any formatting is applied, so raw HTML and
   scripts in lesson files are shown as text, never executed. */
(function (root) {
  'use strict';
  const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function parseFrontMatter(src) {
    const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(src);
    if (!m) return { meta: {}, body: src, errors: ['Missing front matter block (--- ... ---)'] };
    const meta = {}; let listKey = null; const errors = [];
    for (const raw of m[1].split(/\r?\n/)) {
      if (!raw.trim() || raw.trim().startsWith('#')) continue;
      const li = /^\s+-\s+(.*)$/.exec(raw);
      if (li && listKey) { meta[listKey].push(scalar(li[1])); continue; }
      const kv = /^([A-Za-z][\w-]*):\s*(.*)$/.exec(raw);
      if (!kv) { errors.push(`Could not read front matter line: "${raw.trim()}"`); continue; }
      if (kv[2] === '') { meta[kv[1]] = []; listKey = kv[1]; } else { meta[kv[1]] = scalar(kv[2]); listKey = null; }
    }
    return { meta, body: m[2], errors };
  }
  function scalar(v) {
    v = v.trim();
    if (/^".*"$|^'.*'$/.test(v)) return v.slice(1, -1);
    if (v === 'null' || v === '~') return null;
    if (v === 'true') return true; if (v === 'false') return false;
    if (/^\[.*\]$/.test(v)) { const inner = v.slice(1, -1).trim(); return inner ? inner.split(',').map(x => scalar(x.trim())) : []; }
    if (/^-?\d+(\.\d+)?$/.test(v)) return Number(v);
    return v;
  }

  /* "Boulders OK" content: a section whose heading starts with "Boulders OK" or a callout starting with
     **Boulders OK:** is shown only to climbers who turned on Boulders OK. Everything else is route-first. */
  let boulders = true;
  const BO_HEAD = /^#{1,4}\s+Boulders OK\b/i; const BO_QUOTE = /^>\s*\*\*Boulders OK:?\*\*/i;
  function boulderFilter(md, ok = boulders) {
    md = String(md || ''); if (ok) return md;
    const lines = md.split('\n'); const out = []; let skip = 0;
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i]; const h = /^(#{1,4})\s+/.exec(l);
      if (skip) { if (h && h[1].length <= skip) skip = 0; else continue; }
      if (h && BO_HEAD.test(l)) { skip = h[1].length; continue; }
      if (BO_QUOTE.test(l)) { while (i + 1 < lines.length && /^>\s?/.test(lines[i + 1])) i++; continue; }
      out.push(l);
    }
    return out.join('\n');
  }
  // Heading text → HTML, with a "Boulders OK" label instead of the prefix.
  function titleHtml(t) { const m = /^Boulders OK:?\s*(.*)$/i.exec(String(t)); return m ? `${inline(m[1] || 'Bouldering')} <span class="pill bo">Boulders OK</span>` : inline(t); }
  function inline(t) {
    let s = esc(t);
    s = s.replace(/!\[([^\]]*)\]\(((?:\/images\/|assets\/lessons\/)[\w./-]+)\)/g, '<img src="$2" alt="$1" loading="lazy">');
    s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
    s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
    return s;
  }
  function render(md) {
    md = boulderFilter(md);
    const lines = md.replace(/\r/g, '').split('\n'); const out = []; let i = 0;
    while (i < lines.length) {
      const l = lines[i];
      if (!l.trim()) { i++; continue; }
      let h = /^(#{1,4})\s+(.*)$/.exec(l);
      if (h) { const n = Math.min(h[1].length + 1, 5); out.push(`<h${n}>${titleHtml(h[2])}</h${n}>`); i++; continue; }
      if (/^>\s?/.test(l)) {
        const buf = []; while (i < lines.length && /^>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, ''));
        out.push(`<aside class="callout${BO_QUOTE.test('> ' + buf[0]) ? ' bo' : ''}">${inline(buf.join(' '))}</aside>`); continue;
      }
      if (/^\|.*\|\s*$/.test(l) && i + 1 < lines.length && /^\|[\s:|-]+\|\s*$/.test(lines[i + 1])) {
        const row = (r) => r.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim());
        const head = row(l); i += 2; const body = [];
        while (i < lines.length && /^\|.*\|\s*$/.test(lines[i])) body.push(row(lines[i++]));
        out.push(`<div class="scroll"><table class="stack"><thead><tr>${head.map(c => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${body.map(r => `<tr>${r.map((c, k) => `<td data-l="${esc(head[k] || '')}">${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
        continue;
      }
      if (/^\s*([-*]|\d+\.)\s+/.test(l)) {
        const ordered = /^\s*\d+\./.test(l); const items = [];
        while (i < lines.length && /^\s*([-*]|\d+\.)\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*([-*]|\d+\.)\s+/, ''));
        out.push(`<${ordered ? 'ol' : 'ul'}>${items.map(x => `<li>${inline(x)}</li>`).join('')}</${ordered ? 'ol' : 'ul'}>`); continue;
      }
      const buf = []; while (i < lines.length && lines[i].trim() && !/^(#{1,4}\s|>|\||\s*([-*]|\d+\.)\s)/.test(lines[i])) buf.push(lines[i++]);
      const ph = inline(buf.join(' ')); out.push(/^(<img [^>]*>\s*)+$/.test(ph) ? `<div class="figs">${ph}</div>` : `<p>${ph}</p>`);
    }
    return out.join('\n');
  }
  // Splits a lesson body into its intro and its "## Section" parts.
  function sections(md) {
    md = boulderFilter(md);
    const parts = md.split(/^##\s+/m); const intro = parts.shift();
    return { intro, sections: parts.map(p => { const nl = p.indexOf('\n'); return { title: p.slice(0, nl).trim(), body: p.slice(nl + 1) }; }) };
  }

  const REQUIRED = ['id', 'title', 'week', 'readTime', 'version', 'reviewStatus', 'summary', 'keyMessage'];
  const PHASES = ['foundation', 'development', 'progression'];
  const STATUSES = ['draft', 'in-review', 'published'];
  const VARIATIONS = ['Getting Started', 'Developing', 'Experienced'];
  function validateLesson(file, parsed, expectedWeek, refIds) {
    const p = []; const m = parsed.meta;
    parsed.errors.forEach(e => p.push(e));
    REQUIRED.forEach(k => { if (m[k] == null || m[k] === '') p.push(`Missing "${k}"`); });
    if (m.week != null && expectedWeek != null && m.week !== expectedWeek) p.push(`week is ${m.week} but program.json lists this file as week ${expectedWeek}`);
    if (m.phase && !PHASES.includes(m.phase)) p.push(`Unknown phase "${m.phase}"`);
    if (m.reviewStatus && !STATUSES.includes(m.reviewStatus)) p.push(`Unknown reviewStatus "${m.reviewStatus}"`);
    if (m.id && !/^[a-z0-9-]+$/.test(m.id)) p.push('id must be lowercase letters, numbers and hyphens');
    (Array.isArray(m.sourceIds) ? m.sourceIds : []).forEach(s => { if (refIds && !refIds.includes(s)) p.push(`sourceId "${s}" is not in references.json`); });
    if (/<\s*script/i.test(parsed.body)) p.push('Contains a <script> tag (it will be shown as text, not run)');
    return p.map(msg => ({ file, msg }));
  }

  // Writes front matter + body back out in the same simple format parseFrontMatter reads (round-trips).
  function fmValue(v) {
    if (v === null || v === undefined) return 'null';
    if (typeof v === 'boolean' || typeof v === 'number') return String(v);
    v = String(v).replace(/\r?\n/g, ' ');
    const plain = /^[A-Za-z0-9][\w .,/()&'!?+-]*$/.test(v) && !/^(true|false|null|~|-?\d+(\.\d+)?)$/.test(v) && !/:\s|\s#/.test(v) && !/\s$/.test(v);
    return plain ? v : `"${v}"`;
  }
  function serialize(meta, body) {
    const lines = ['---'];
    for (const [k, v] of Object.entries(meta)) {
      if (v === undefined) continue;
      if (Array.isArray(v)) { if (!v.length) lines.push(`${k}: []`); else { lines.push(`${k}:`); v.forEach(x => lines.push(`  - ${fmValue(x)}`)); } }
      else lines.push(`${k}: ${fmValue(v)}`);
    }
    lines.push('---', '');
    return lines.join('\n') + String(body || '').replace(/^\n+/, '').replace(/\s*$/, '\n');
  }

  const API = { esc, parseFrontMatter, serialize, render, sections, validateLesson, VARIATIONS, boulderFilter, titleHtml, setBoulders: (v) => { boulders = !!v; }, boulders: () => boulders };
  root.CJ = root.CJ || {}; root.CJ.MD = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
