#!/usr/bin/env node
// node build.js <folder that holds course.json>
// Checks every lesson against the real project files, then writes one self-contained HTML page per lesson.
// A lesson with any problem is not written. build.py does exactly the same with Python.
'use strict';
const fs = require('fs'), path = require('path');

const KINDS = ['user', 'screen', 'mobile', 'api', 'route', 'guard', 'logic', 'code', 'data', 'file', 'ai', 'cloud', 'device', 'box'];
const TYPES = ['p', 'h', 'ul', 'tbl', 'key', 'warn', 'cx', 'free', 'code', 'cmd', 'html', 'journey', 'seq', 'pick', 'match', 'trace', 'tryit', 'schema', 'funcs', 'parts', 'exam', 'rehearsal'];
const RESERVED = ['design-qa', 'quiz', 'oral', 'end', 'terms'];
const CODE_KEYS = ['code', 'html', 'css', 'script', 'cmd', 'file', 'cssFile', 'htmlFile'];
const SECRET_FILE = /(^|\/)(\.env(?!\.example)[^/]*|[^/]*\.(pem|key|keystore|jks|p12)|id_rsa[^/]*|(service-?account|credentials)[^/]*\.json)$/i;
// [pattern, group that holds the value, what to call it]. The value itself is never printed.
const SECRET_TEXT = [
  [/(pass(?:word|wd)?|pwd|secret|api[_-]?key|access[_-]?key|private[_-]?key|token)["']?\s*(?:=>|[:=])\s*["']([^"'\s$<{}|]{4,})["']/gi, 2, 1],
  [/(password|pwd)=([^;"'\s$<{}&\[(@:?]{3,})(?=[;"'&\s]|$)/gi, 2, 1],
  [/:\/\/[^\/\s:@"']+:([^\/\s:@"'$<{}]{3,})@/g, 1, 'a URL with user:password'],
  [/(sk-[A-Za-z0-9_-]{20,}|AIza[0-9A-Za-z_-]{30,}|gh[pousr]_[A-Za-z0-9]{30,}|eyJ[A-Za-z0-9_-]{15,}\.eyJ[A-Za-z0-9_-]{10,}|-----BEGIN [A-Z ]*PRIVATE KEY-----)/g, 1, 'an API key or token']
];
const HARMLESS = /^(required|hashed|string|password|passwd|text|hidden|nullable|confirmed|bearer|null|none|true|false|token|secret|changeme|example|test|your[_-].*|x{3,}|\*+|\.+)$/i;
const PROPERTY = /^[A-Za-z_]\w*(\.[A-Za-z_]\w*)+$/;
// Also not secrets: a version range ("^9.0.2" beside a package whose name ends in token or pass), and plain words joined by - or _ ("wrong-password", "API_KEY").
const VERSION = /^(?:[\^~<>=]+\s*)?v?\d+\.\d+(?:\.[\dx*]+)*(?:[-+.][0-9A-Za-z.]+)*$/, WORDS = /^[A-Za-z]+(?:[-_][A-Za-z]+)+$/;

process.stdout.on('error', () => {});   // the reader of the output went away (as with `| head`): finish the build anyway
const arr = x => x == null ? [] : Array.isArray(x) ? x : [x];
const norm = s => String(s).replace(/\s+/g, ' ').trim();
const isInt = (x, lo, hi) => Number.isInteger(x) && x >= lo && x < hi;
const flag = (ctx, msg) => { if (!ctx.seen.has(msg)) { ctx.seen.add(msg); ctx.bad.push(msg); } };
const fail = msg => { console.error(msg); process.exit(1); };
// Reads text whatever its encoding: UTF-8 with or without a mark, UTF-16 (PowerShell, SQL Server scripts), else Windows-1256.
function readText(f) {
  const b = fs.readFileSync(f);
  if (b[0] === 0xFF && b[1] === 0xFE) return new TextDecoder('utf-16le').decode(b.subarray(2));
  if (b[0] === 0xFE && b[1] === 0xFF) return new TextDecoder('utf-16be').decode(b.subarray(2));
  try { return new TextDecoder('utf-8', { fatal: true }).decode(b).replace(/^\uFEFF/, ''); }
  catch (e) { try { return new TextDecoder('windows-1256').decode(b); } catch (e2) { return b.toString('latin1'); } }
}
const readJSON = f => JSON.parse(readText(f));

const src = path.resolve(process.argv[2] || '.');
const assets = path.join(__dirname, '..', 'assets');
if (!fs.existsSync(path.join(src, 'course.json'))) fail('No course.json in ' + src);
let C; try { C = readJSON(path.join(src, 'course.json')); } catch (e) { fail('course.json is not valid JSON: ' + e.message); }
if (!Array.isArray(C.lessons) || !C.lessons.length) fail('course.json needs a "lessons" list');
if (C.theme && C.theme.brand != null && !/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(C.theme.brand)) fail('course.json: "theme.brand" must be a colour written like "#0B5ED7"');
const root = path.resolve(src, C.root || '.'), out = path.resolve(src, C.out || '..');
if (!fs.existsSync(root)) fail('Project root not found: ' + root);
const TPL = fs.readFileSync(path.join(assets, 'lesson.html'), 'utf8');
const lang = C.lang || 'ar', dir = C.dir || (/^(ar|he|fa|ur)/.test(lang) ? 'rtl' : 'ltr');
const ALL = readJSON(path.join(assets, 'ui.json')), UI = Object.assign({}, ALL[lang] || ALL.en, C.ui);

// ---- checking code against the project ----
const cache = {};
function fileInfo(f, ctx) {
  f = String(f).replace(/\\/g, '/');
  if (!(f in cache)) {
    const p = path.resolve(root, f);
    if (SECRET_FILE.test(f)) cache[f] = { err: 'SECRET FILE, do not show ' + f };
    else if (p !== root && !p.startsWith(root + path.sep)) cache[f] = { err: 'OUTSIDE the project: ' + f };
    else if (!fs.existsSync(p)) cache[f] = { err: 'MISSING ' + f };
    else if (fs.statSync(p).isDirectory()) cache[f] = { T: '', L: [] };
    else { const t = readText(p); cache[f] = { T: norm(t), L: t.split('\n').map(norm) }; }
  }
  if (cache[f].err) flag(ctx, cache[f].err);
  return cache[f];
}
// Every line of `code` must exist in file f, ignoring whitespace. "..." marks omitted code. Returns the line number of the first piece.
function checkCode(f, code, from, ctx) {
  const info = fileInfo(f, ctx);
  if (info.err) return 0;
  let first = 0;
  for (const piece of String(code).split(/\n|\.\.\./)) {
    const x = norm(piece);
    if (x.length < 4) continue;
    ctx.checked++;
    if (!info.T.includes(x)) { flag(ctx, `NOTIN ${f} :: ${x}`); continue; }
    if (!first) {
      let i = info.L.findIndex((l, k) => k >= from && l.includes(x));
      if (i < 0) i = info.L.findIndex(l => l.includes(x));
      if (i >= 0) first = i + 1;
    }
  }
  return first;
}
// A table or column name must appear in the schema file as a whole word (letter case ignored).
function hasWord(f, word, what, ctx) {
  const info = fileInfo(f, ctx);
  if (info.err) return;
  ctx.checked++;
  if (info.low === undefined) info.low = info.T.toLowerCase();
  const re = new RegExp('(^|[^a-z0-9_])' + String(word).toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^a-z0-9_])');
  if (!re.test(info.low)) flag(ctx, `NOTIN ${f} :: ${what}`);
}
function codeLines(b, ctx, file) {
  if (!Array.isArray(b.lines)) return flag(ctx, `${b.t} needs "lines": [["code","explanation"], ...]`);
  let from = 0;
  for (const l of b.lines) {
    if (!Array.isArray(l) || typeof l[0] !== 'string') { flag(ctx, `${b.t}: every line must be ["code","explanation"]`); continue; }
    l.length = Math.min(l.length, 2);
    if (l.length < 2) l[1] = '';
    if (!file) continue;
    const n = checkCode(file, l[0], from, ctx);
    if (n) { l[2] = n; from = n; }
  }
}

const CHECK = {
  cx(b, ctx) { if (typeof b.file !== 'string') return flag(ctx, 'cx needs "file"'); codeLines(b, ctx, b.file); },
  free(b, ctx) { codeLines(b, ctx, null); },
  code(b, ctx) {
    if (typeof b.code !== 'string') return flag(ctx, 'code needs "code"');
    if (b.file) { const n = checkCode(b.file, b.code, 0, ctx); if (n) b.n = n; }
  },
  tbl(b, ctx) {
    if (!Array.isArray(b.head) || !Array.isArray(b.rows) || b.rows.some(r => !Array.isArray(r))) return flag(ctx, 'tbl needs "head" and "rows" (a list of lists)');
    for (const col of arr(b.files)) for (const r of b.rows) if (typeof r[col] === 'string') fileInfo(r[col], ctx);
  },
  journey(b, ctx) {
    const nodes = arr(b.nodes), names = b.scenarios && typeof b.scenarios === 'object' ? Object.keys(b.scenarios) : [];
    if (nodes.length < 2 || nodes.length > 5 || nodes.some(n => !Array.isArray(n))) flag(ctx, 'journey needs 2 to 5 "nodes", each ["name","detail"]');
    nodes.forEach(n => { if (Array.isArray(n) && n[2] != null && !KINDS.includes(n[2])) flag(ctx, `journey station "${n[0]}": unknown picture "${n[2]}". Use one of: ${KINDS.join(', ')}, or leave it out`); });
    if (!names.length) return flag(ctx, 'journey needs "scenarios": {"name": [steps]}');
    for (const name of names) {
      const steps = b.scenarios[name];
      if (!Array.isArray(steps) || !steps.length) { flag(ctx, `journey "${name}": no steps`); continue; }
      steps.forEach((s, i) => {
        if (!s || typeof s !== 'object' || !isInt(s.at, 0, nodes.length) || !s.title) return flag(ctx, `journey "${name}" step ${i + 1}: needs "at" (a station number from 0) and "title"`);
        if (!s.file) return;
        const raw = String(s.file).startsWith('!');
        if (raw) s.file = String(s.file).slice(1);
        fileInfo(s.file, ctx);
        if (s.code && !raw) { const n = checkCode(s.file, s.code, 0, ctx); if (n) s.n = n; }
      });
    }
  },
  seq(b, ctx) {
    const n = arr(b.actors).length;
    if (n < 2 || n > 5) flag(ctx, 'seq needs 2 to 5 "actors"');
    arr(b.msgs).forEach((m, i) => { if (!m || !isInt(m.from, 0, n) || !isInt(m.to, 0, n) || !m.text) flag(ctx, `seq message ${i + 1}: needs "from", "to" (actor numbers from 0) and "text"`); });
    if (!arr(b.msgs).length) flag(ctx, 'seq needs "msgs"');
  },
  pick(b, ctx) {
    if (!Array.isArray(b.items) || !b.items.length) return flag(ctx, 'pick needs "items": [["label","title",content], ...]');
    for (const it of b.items) { if (!Array.isArray(it) || typeof it[0] !== 'string') { flag(ctx, 'pick: every item must be ["label","title",content]'); continue; } if (typeof it[2] !== 'string') walk(it[2], ctx); }
  },
  match(b, ctx) {
    const opts = arr(b.options);
    if (opts.length < 2 || !Array.isArray(b.items) || !b.items.length) return flag(ctx, 'match needs "options" and "items": [["thing","right option"], ...]');
    for (const it of b.items) if (!Array.isArray(it) || !opts.includes(it[1])) flag(ctx, 'match: the answer of ' + JSON.stringify(Array.isArray(it) ? it[0] : it) + ' is not one of "options"');
  },
  trace(b, ctx) {
    const n = arr(b.cols).length;
    if (!n || !Array.isArray(b.rows) || !b.rows.length) return flag(ctx, 'trace needs "cols" and "rows"');
    b.rows.forEach((r, i) => { if (!Array.isArray(r) || r.length !== n) flag(ctx, `trace row ${i + 1}: must have ${n} cells, one per column`); });
  },
  tryit(b, ctx) {
    if (typeof b.html !== 'string') return flag(ctx, 'tryit needs "html"');
    if (b.htmlFile) checkCode(b.htmlFile, b.html, 0, ctx);
    if (b.cssFile && typeof b.css === 'string') checkCode(b.cssFile, b.css, 0, ctx);
  },
  funcs(b, ctx) {
    if (!Array.isArray(b.items) || !b.items.length) return flag(ctx, 'funcs needs "items": [{"name","file","sig","job","calls":[...]}]');
    for (const f of b.items) {
      if (!f || typeof f.name !== 'string' || typeof f.file !== 'string' || typeof f.sig !== 'string' || !f.job) { flag(ctx, 'funcs: every item needs "name", "file", "sig" (its definition line) and "job"'); continue; }
      const n = checkCode(f.file, f.sig, 0, ctx);
      if (n) f.n = n; else delete f.n;
      const info = fileInfo(f.file, ctx);
      if (!info.err) for (const c of arr(f.calls)) { ctx.checked++; if (!info.T.includes(norm(c))) flag(ctx, `NOTIN ${f.file} :: a call to ${c}`); }
    }
  },
  parts(b, ctx) {
    if (!Array.isArray(b.items) || !b.items.length) return flag(ctx, 'parts needs "items": [{"name","job","to":[...]}]');
    for (const p of b.items) {
      if (!p || typeof p.name !== 'string' || !p.job) { flag(ctx, 'parts: every item needs "name" and "job"'); continue; }
      if (p.file) fileInfo(p.file, ctx);
    }
  },
  schema(b, ctx) {
    if (!Array.isArray(b.tables) || !b.tables.length) return flag(ctx, 'schema needs "tables": [{"name", "cols": [["column","type","PK, FK, constraints","table.column it points to"]]}]');
    const names = b.tables.map(t => t && t.name);
    for (const t of b.tables) {
      if (!t || typeof t.name !== 'string' || !Array.isArray(t.cols) || t.cols.some(c => !Array.isArray(c) || typeof c[0] !== 'string')) { flag(ctx, 'schema: every table needs "name" and "cols"'); continue; }
      const f = t.file || b.file;
      if (f) { const base = String(f).replace(/\\/g, '/').split('/').pop(); if (t.name !== base && t.name !== base.replace(/\.[^.]*$/, '')) hasWord(f, t.name, 'table ' + t.name, ctx); for (const c of t.cols) hasWord(f, c[0], `column ${t.name}.${c[0]}`, ctx); }
      for (const c of t.cols) if (c[3] != null && !names.includes(String(c[3]).split('.')[0])) flag(ctx, `schema: ${t.name}.${c[0]} points to a table that is not in this block: ${c[3]}`);
    }
    arr(b.rels).forEach((r, i) => { if (!r || !names.includes(String(r.from).split('.')[0]) || !names.includes(String(r.to).split('.')[0])) flag(ctx, `schema relation ${i + 1}: "from" and "to" must be table.column of tables in this block`); });
  },
  exam(b, ctx) { ctx.exam = true; },
  rehearsal(b, ctx) { if (!Array.isArray(b.slides) || b.slides.some(s => !s || !s.title || !(s.minutes > 0))) flag(ctx, 'rehearsal needs "slides": [{"title","minutes","say","show"}]'); }
};
function walk(list, ctx) {
  for (const b of arr(list)) {
    if (typeof b === 'string') continue;
    if (!b || typeof b !== 'object' || !TYPES.includes(b.t)) { flag(ctx, 'UNKNOWN block type: ' + JSON.stringify(b && typeof b === 'object' ? b.t : b)); continue; }
    if (CHECK[b.t]) CHECK[b.t](b, ctx);
  }
}
function checkLesson(L, ctx) {
  if (!L || typeof L !== 'object' || !Array.isArray(L.sections) || !L.sections.length) return flag(ctx, 'the lesson needs a "sections" list');
  const ids = new Set();
  L.sections.forEach((s, i) => {
    if (!s || typeof s !== 'object') return flag(ctx, `section ${i + 1} is not an object`);
    if (typeof s.id !== 'string' || !/^[A-Za-z][\w-]*$/.test(s.id)) flag(ctx, `section ${i + 1}: "id" must be a short Latin word`);
    else if (RESERVED.includes(s.id) || ids.has(s.id)) flag(ctx, 'section id is reserved or repeated: ' + s.id);
    ids.add(s.id);
    if (!s.title) flag(ctx, `section ${i + 1}: needs "title"`);
    walk(s.blocks, ctx);
  });
  walk(L.end, ctx);
  arr(L.quiz).forEach((q, i) => { if (!q || !q.q || !Array.isArray(q.options) || !isInt(q.answer, 0, q.options.length)) flag(ctx, `quiz ${i + 1}: needs "q", "options" and "answer" (the number of the right option, from 0)`); });
  arr(L.oral).forEach((o, i) => { if (!o || !o.q || !arr(o.a).length) flag(ctx, `oral ${i + 1}: needs "q" and "a"`); });
  arr(L.why).forEach((w, i) => {
    if (!w || !w.q || !arr(w.reason).length || !arr(w.how).length || !arr(w.limits).length) return flag(ctx, `why ${i + 1}: needs "q", "reason", "how" and "limits"`);
    if (w.file) { fileInfo(w.file, ctx); if (w.code) { const n = checkCode(w.file, w.code, 0, ctx); if (n) w.n = n; else delete w.n; } }
  });
}
// Calls fn(text, isCode) for every string in the lesson.
function eachString(node, isCode, fn) {
  if (typeof node === 'string') fn(node, isCode);
  else if (Array.isArray(node)) node.forEach(v => eachString(v, isCode, fn));
  else if (node && typeof node === 'object') for (const k of Object.keys(node)) {
    if (k === 'lines' && Array.isArray(node[k])) node[k].forEach(l => { if (Array.isArray(l)) { if (typeof l[0] === 'string') fn(l[0], true); if (typeof l[1] === 'string') fn(l[1], isCode); } });
    else eachString(node[k], isCode || CODE_KEYS.includes(k), fn);
  }
}
function scanText(L, terms, ctx) {
  eachString(L, false, (s, isCode) => {
    if (!isCode) for (const m of s.matchAll(/\[\[([^\]]+)\]\]/g)) if (terms[m[1]] == null) flag(ctx, `TERM [[${m[1]}]] has no definition in "terms"`);
    SECRET_TEXT.forEach(([re, group, what], kind) => { for (const m of s.matchAll(re)) {
      const value = m[group];
      if (/[^\x00-\x7f]/.test(value) || HARMLESS.test(value) || PROPERTY.test(value) || VERSION.test(value) || (kind === 0 && WORDS.test(value))) continue;
      flag(ctx, `SECRET: the lesson shows what looks like a real secret (${typeof what === 'number' ? m[what] : what}). Replace the value with ... and build again`);
    } });
  });
}

// ---- writing pages ----
const escHtml = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const safe = s => String(s).replace(/[\\/:*?"<>|#%]/g, ' ').replace(/\s+/g, ' ').trim();
const page = (title, data) => TPL.replace('<html lang="ar" dir="rtl">', () => `<html lang="${escHtml(lang)}" dir="${dir}">`)
  .replace('__TITLE__', () => escHtml(title)).replace('/*__LESSON__*/null', () => JSON.stringify(data).replace(/</g, '\\u003c'));
const names = [''].concat(C.lessons.map(l => String((l && l.name) || '')));
const srcFile = n => path.join(src, (C.lessons[n - 1] && C.lessons[n - 1].file) || `l${n}.json`);
const has = n => n >= 1 && n < names.length && fs.existsSync(srcFile(n));
const outName = n => `${UI.lesson} ${String(n).padStart(2, '0')} - ${safe(names[n])}.html`;
const indexName = safe(UI.index) + '.html';
const link = n => has(n) ? { href: encodeURI(outName(n)), label: `${UI.lesson} ${n}: ${names[n]}` } : undefined;

fs.mkdirSync(out, { recursive: true });
const bank = [], written = new Set();
// Everything the reference page lists, gathered from the lessons that were written.
const pick = (o, keys) => { const r = {}; for (const k of keys) if (o[k] != null) r[k] = o[k]; return r; };
const REF = { funcs: [], parts: [], flows: [], why: [], oral: [] }, refTerms = Object.assign({}, C.terms), refName = safe(UI.ref) + '.html';
let failed = 0;
for (let n = 1; n < names.length; n++) {
  if (!has(n)) continue;
  const ctx = { bad: [], seen: new Set(), checked: 0, exam: false };
  let L = null;
  try { L = readJSON(srcFile(n)); } catch (e) { flag(ctx, 'not valid JSON: ' + e.message); }
  const terms = Object.assign({}, C.terms, L && L.terms);
  if (L) { checkLesson(L, ctx); scanText(L, terms, ctx); }
  if (ctx.bad.length) {
    failed = 1;
    console.log(`lesson ${n}: NOT WRITTEN, ${ctx.bad.length} problem(s)\n  ` + ctx.bad.join('\n  '));
  } else {
    const D = { n, title: L.title || names[n], lead: L.lead, lang, dir, ui: C.ui, theme: C.theme, terms, course: C.title, home: encodeURI(indexName), ref: encodeURI(refName), prev: link(n - 1), next: link(n + 1),
      sections: L.sections, why: L.why, quiz: L.quiz, oral: L.oral, end: L.end, script: L.script, names, bank: ctx.exam ? bank.slice() : undefined, checked: { lines: ctx.checked } };
    for (const k of Object.keys(D)) if (D[k] == null) delete D[k];
    fs.writeFileSync(path.join(out, outName(n)), page(`${UI.lesson} ${n}: ${names[n]}`, D));
    written.add(n);
    const here = { href: encodeURI(outName(n)), label: `${UI.lesson} ${n}: ${names[n]}` };
    for (const s of L.sections) for (const b of arr(s.blocks)) {
      if (!b || typeof b !== 'object') continue;
      const at = { href: here.href + '#' + s.id, label: here.label };
      if (b.t === 'funcs') for (const f of b.items) REF.funcs.push(Object.assign(pick(f, ['name', 'layer', 'file', 'n', 'job', 'calls']), { at }));
      if (b.t === 'parts') for (const p of b.items) REF.parts.push(Object.assign(pick(p, ['name', 'layer', 'file', 'job', 'to', 'fails']), { at }));
      if (b.t === 'journey') REF.flows.push(Object.assign(pick({ title: s.title, ask: b.ask, names: Object.keys(b.scenarios) }, ['title', 'ask', 'names']), { at }));
    }
    arr(L.why).forEach(w => REF.why.push(Object.assign(pick(w, ['q', 'reason', 'how', 'limits', 'file']), { at: { href: here.href + '#design-qa', label: here.label } })));
    arr(L.oral).forEach(o => REF.oral.push(Object.assign(pick(o, ['q', 'a', 'followQ', 'followA']), { at: { href: here.href + '#oral', label: here.label } })));
    Object.assign(refTerms, L.terms);
    console.log(`lesson ${n}: ${ctx.checked} code lines checked, ok -> ${outName(n)}`);
  }
  if (L) arr(L.oral).forEach(o => { if (o && typeof o === 'object') bank.push(Object.assign({ lesson: n }, o)); });
  if (L) arr(L.why).forEach(w => { if (w && typeof w === 'object' && w.q) bank.push({ lesson: n, q: w.q, a: arr(w.reason).concat(arr(w.how)), followQ: UI.whyLimitsQ, followA: arr(w.limits).join(' ') }); });
}
if (written.size) {
  const R = { ref: true, title: UI.ref, course: C.title, lang, dir, ui: C.ui, theme: C.theme, terms: refTerms, home: encodeURI(indexName), funcs: REF.funcs, parts: REF.parts, flows: REF.flows, why: REF.why, oral: REF.oral };
  for (const k of Object.keys(R)) if (R[k] == null) delete R[k];
  fs.writeFileSync(path.join(out, refName), page(UI.ref, R));
}
const index = { index: true, title: C.title || UI.index, lead: C.lead, lang, dir, ui: C.ui, theme: C.theme, refHref: written.size ? encodeURI(refName) : null,
  lessons: C.lessons.map((l, i) => ({ n: i + 1, name: names[i + 1], day: (l && l.day) || '', href: written.has(i + 1) ? encodeURI(outName(i + 1)) : null })) };
for (const k of Object.keys(index)) if (index[k] == null) delete index[k];
fs.writeFileSync(path.join(out, indexName), page(C.title || UI.index, index));
console.log('output: ' + out);
if (failed) console.log('Fix the lines above and build again. A lesson with a problem is never written.');
process.exit(failed);
