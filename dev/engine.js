/* explain-project lesson engine.
   Renders window.LESSON: a lesson, the index page, or (when it is null) the player that loads lesson .json files.
   Edit this file, then run: node dev/make-template.js */
(function () {
'use strict';
const LABELS = /*__UI__*/{};

// Helpers. The same five are passed to a lesson's own "script".
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const $ = id => document.getElementById(id);
const all = (sel, root) => [...(root || document).querySelectorAll(sel)];
const mk = (tag, html, cls) => { const e = document.createElement(tag); if (html != null) e.innerHTML = html; if (cls) e.className = cls; return e; };
const press = (list, n) => list.forEach((b, i) => b.setAttribute('aria-pressed', i == n));
const arr = x => x == null ? [] : Array.isArray(x) ? x : [x];

let UI = {}, TERMS = {}, USED = new Set(), REG = [], CUR = {}, DIR = 'rtl';
const put = v => REG.push(v) - 1;

// Inline markup in prose: ~code~, **bold**, [[term]]. Everything else is escaped.
const mdPlain = s => esc(s).replace(/~([^~]+)~/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
const md = s => mdPlain(s).replace(/\[\[([^\]]+)\]\]/g, (m, t) => {
  const key = t.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
  if (TERMS[key] == null) return m;
  USED.add(key);
  return `<button type="button" class="term" data-t="${t}">${t}</button>`;
});
// Light syntax colouring for any language: comments, strings, numbers, keywords, function calls.
const KW = /^(?:const|let|var|function|return|if|else|for|while|switch|case|break|continue|async|await|new|class|extends|import|from|export|default|require|try|catch|finally|throw|public|private|protected|static|void|def|elif|foreach|raise|except|with|as|in|is|not|and|or|pass|lambda|None|True|False|of|typeof|instanceof|namespace|true|false|null|this|SELECT|FROM|WHERE|JOIN|LEFT|RIGHT|INNER|ON|ORDER|BY|GROUP|HAVING|INSERT|INTO|VALUES|UPDATE|SET|DELETE|CREATE|TABLE|ALTER|ADD|COLUMN|NOT|NULL|PRIMARY|KEY|FOREIGN|REFERENCES|UNIQUE|DEFAULT|AND|OR|AS|IF|EXISTS|Dim|Sub|End|Then)$/;
function hl(src) {
  src = String(src == null ? '' : src);
  const re = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|('(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_$][\w$]*)/g;
  let out = '', last = 0, m;
  while ((m = re.exec(src))) {
    // "//" right after a colon or a word is part of a URL, not a comment
    if (m[1] && m[0][1] == '/' && m.index && /[:\w]/.test(src[m.index - 1])) { re.lastIndex = m.index + 2; continue; }
    const t = m[0], c = m[1] ? 'cm' : m[2] ? 'st' : m[3] ? 'nu' : KW.test(t) ? 'kw' : src[re.lastIndex] == '(' ? 'fn' : '';
    out += esc(src.slice(last, m.index)) + (c ? `<i class="${c}">${esc(t)}</i>` : esc(t));
    last = re.lastIndex;
  }
  return out + esc(src.slice(last));
}
const whyCard = w => `<details class="why3"><summary>${md(w.q)}</summary><h4>${UI.whyReason}</h4>${paras(w.reason)}<h4>${UI.whyHow}</h4>${paras(w.how)}${w.code ? codeBox(w.code, w.n) : ''}${w.file ? `<p><code>${esc(w.file)}</code></p>` : ''}<div class="lim"><h4>${UI.whyLimits}</h4>${paras(w.limits)}</div></details>`;
const paras = x => arr(x).map(t => `<p>${md(t)}</p>`).join('');
const lineNo = n => n ? `<span class="no">${UI.line} ${n}</span>` : '';
const codeBox = (c, n) => `<div class="code">${lineNo(n)}<pre class="k">${hl(c)}</pre></div>`;
const codeBlock = (title, lines) => `<div class="cx"><div class="file">${esc(title)}</div>${arr(lines).map(l =>
  `<div class="ln">${codeBox(l[0], l[2])}${l[1] ? `<p>${md(l[1])}</p>` : ''}</div>`).join('')}</div>`;
const table = (head, rows, files) => `<div class="tw"><table><tr>${arr(head).map(x => `<th>${md(x)}</th>`).join('')}</tr>${arr(rows).map(r =>
  `<tr>${arr(r).map((c, i) => `<td>${arr(files).includes(i) ? `<code>${esc(c)}</code>` : md(c)}</td>`).join('')}</tr>`).join('')}</table></div>`;

// ---------- blocks: each returns HTML ----------
const B = {
  p: b => paras(b.text),
  h: b => `<h3>${md(b.text)}</h3>`,
  ul: b => `<ul class="why">${arr(b.items).map(x => `<li>${md(x)}</li>`).join('')}</ul>`,
  tbl: b => table(b.head, b.rows, b.files),
  key: b => `<div class="key">${paras(b.text)}</div>`,
  warn: b => `<div class="note">${md(arr(b.text).join(' '))}</div>`,
  cx: b => codeBlock(b.file, b.lines),
  free: b => codeBlock(b.title || '', b.lines),
  code: b => `${codeBox(b.code)}${b.file ? `<p><code>${esc(b.file)}</code>${b.n ? ' ' + lineNo(b.n) : ''}</p>` : ''}`,
  cmd: b => `<div class="cmd"><pre>${esc(b.cmd)}</pre><button type="button">${UI.copy}</button></div>`,
  html: b => b.html || '',

  journey: b => {
    const sc = {};
    Object.keys(b.scenarios || {}).forEach(k => sc[k] = b.scenarios[k].map(s => ({
      at: s.at, p: s.packet, t: md(s.title || ''), d: md(s.text || ''), e: s.effect && md(s.effect), c: s.code, f: s.file, n: s.n, s: s.shape && md(s.shape), bad: !!s.error })));
    return `<div class="panel j" data-k="${put({ nodes: b.nodes, sc, predict: !!b.predict, ask: b.ask && md(b.ask) })}"></div>`;
  },

  // Sequence diagram, drawn with a grid so it follows the page direction. It can be played one message at a time.
  seq: b => {
    const A = arr(b.actors), n = A.length, cols = `grid-template-columns:repeat(${n},minmax(0,1fr))`;
    const lives = A.map((a, i) => `<i class="life" style="inset-inline-start:calc(${i + .5} * 100% / ${n})"></i>`).join('');
    const msgs = arr(b.msgs).map((m, i) => {
      const lo = Math.min(m.from, m.to), hi = Math.max(m.from, m.to), span = hi - lo + 1;
      const cls = m.from == m.to ? 'self' : m.from < m.to ? 'fw' : 'bk';
      return `<div class="m ${cls}${m.kind ? ' ' + esc(m.kind) : ''}" data-f="${+m.from}" data-t="${+m.to}" style="grid-column:${lo + 1}/${hi + 2};grid-row:${i + 1};${span > 1 ? `margin-inline:calc(50% / ${span})` : ''}"><span class="lb"><b>${i + 1}</b> ${md(m.text || '')}</span>${cls == 'self' ? '' : '<i class="ar"></i>'}</div>`;
    }).join('');
    return `<div class="sqw"><div class="tw sq"><div class="seq" style="min-width:${n * 150}px"><div class="actors" style="${cols}">${A.map(a => `<div class="actor">${mdPlain(a)}</div>`).join('')}</div><div class="msgs" style="${cols}">${lives}${msgs}</div></div></div>${arr(b.msgs).length > 1 ? `<div class="row ctl"><button type="button" class="pv">${UI.prev}</button><button type="button" class="main nx">${UI.next}</button><span class="ct"></span><span class="row ctl2"><button type="button" class="pl">${UI.auto}</button><button type="button" class="pl al">${UI.all}</button></span></div>` : ''}</div>`;
  },

  // List on one side, explanation on the other. Item content is static blocks or one string.
  pick: b => `<div class="pick" data-k="${put(arr(b.items).map(x => [x[0], md(x[1] || ''), typeof x[2] == 'string' ? paras(x[2]) : blocks(x[2])]))}"><div class="tree${b.prose ? ' txt' : ''}"></div><div class="panel info" aria-live="polite"></div></div>`,

  // Match each item (a file, a term) to one of the options (a layer, a meaning).
  match: b => {
    const items = arr(b.items), order = items.map((x, i) => i).sort(() => Math.random() - .5);
    return `${b.prompt ? paras(b.prompt) : ''}<div class="mt">${order.map(i => `<div class="mrow" data-a="${esc(items[i][1])}"><code>${esc(items[i][0])}</code><div class="row">${arr(b.options).map(o => `<button type="button" data-o="${esc(o)}">${esc(o)}</button>`).join('')}</div></div>`).join('')}<p class="res" aria-live="polite"></p></div>`;
  },

  // A table the reader fills in before seeing the answer: trace a request on your own.
  trace: b => {
    const cols = arr(b.cols), G = arr(b.given);
    return `${b.intro ? paras(b.intro) : ''}<div class="trace"><div class="tw"><table><tr><th>#</th>${cols.map(c => `<th>${md(c)}</th>`).join('')}<th></th></tr>${arr(b.rows).map((r, i) =>
      `<tr><td>${i + 1}</td>${arr(r).map((c, j) => `<td>${G.includes(j) ? md(c) : `<input type="text" aria-label="${esc(cols[j])}"><div class="sol" hidden>${md(c)}</div>`}</td>`).join('')}<td><button type="button" class="one">${UI.solve}</button></td></tr>`).join('')}</table></div><div class="row"><button type="button" class="allb">${UI.solveAll}</button></div></div>`;
  },

  // Edit a small piece of HTML and CSS and see the result at once.
  tryit: b => {
    const src = f => f ? ` <code>${esc(f)}</code>` : '';
    return `<div class="try" data-k="${put({ html: b.html || '', css: b.css || '' })}">${b.task ? `<div class="key"><p><b>${UI.task}</b> ${md(b.task)}</p></div>` : ''}<div class="two"><div class="panel">${b.css != null ? `<label class="f">CSS${src(b.cssFile)}<textarea class="tc" spellcheck="false"></textarea></label>` : ''}<label class="f">HTML${src(b.htmlFile)}<textarea class="th" spellcheck="false"></textarea></label><div class="row"><button type="button" class="rs">${UI.restore}</button></div></div><div class="panel"><b>${UI.result}</b><iframe class="out" sandbox="" title="${UI.result}"></iframe>${b.hint ? `<details><summary>${UI.hint}</summary>${paras(b.hint)}</details>` : ''}</div></div></div>`;
  },

  // Function map: where each function is, what it does, what it calls and what calls it.
  funcs: b => {
    const items = arr(b.items), names = items.map(f => f.name);
    const chip = n => names.includes(n) ? `<button type="button" class="chip" data-f="${esc(n)}">${esc(n)}</button>` : `<span class="chip">${esc(n)}</span>`;
    const data = items.map(f => {
      const callers = items.filter(g => arr(g.calls).includes(f.name)).map(g => chip(g.name)).concat(arr(f.by).map(s => `<span class="chip txt">${esc(s)}</span>`));
      return [f.name, `<div class="in"><h3><code>${esc(f.name)}</code>${f.layer ? ` <span class="pill">${esc(f.layer)}</span>` : ''}</h3><p><code>${esc(f.file)}</code> ${lineNo(f.n)}</p>${codeBox(f.sig || '')}${paras(f.job)}${callGraph(`<code>${esc(f.name)}</code>`, callers, arr(f.calls).map(chip), UI.calledBy, UI.calls)}${arr(f.calls).length ? '' : `<p class="cl"><b>${UI.calls}</b> ${UI.noCalls}</p>`}</div>`, arr(f.calls)];
    });
    return `<div class="pick fmap" data-k="${put(data)}"><div class="tree"></div><div class="panel info" aria-live="polite"></div></div>`;
  },

  // Parts map: what each part does, who it receives from, who it sends to, what can fail in it.
  parts: b => {
    const items = arr(b.items), names = items.map(p => p.name);
    const chip = n => names.includes(n) ? `<button type="button" class="chip txt" data-f="${esc(n)}">${esc(n)}</button>` : `<span class="chip txt">${esc(n)}</span>`;
    const data = items.map(p => {
      const from = items.filter(g => arr(g.to).includes(p.name)).map(g => g.name).concat(arr(p.by));
      return [p.name, `<div class="in"><h3>${esc(p.name)}${p.layer ? ` <span class="pill">${esc(p.layer)}</span>` : ''}</h3>${p.file ? `<p><code>${esc(p.file)}</code></p>` : ''}${paras(p.job)}${callGraph(`<b>${esc(p.name)}</b>`, from.map(chip), arr(p.to).map(chip), UI.partFrom, UI.partTo)}${from.length ? '' : `<p class="cl"><b>${UI.partFrom}</b> ${UI.none2}</p>`}${arr(p.to).length ? '' : `<p class="cl"><b>${UI.partTo}</b> ${UI.none2}</p>`}${p.fails ? `<div class="note"><b>${UI.partFails}</b> ${md(arr(p.fails).join(' '))}</div>` : ''}</div>`, arr(p.to)];
    });
    return `<div class="pick fmap" data-k="${put(data)}"><div class="tree txt"></div><div class="panel info" aria-live="polite"></div></div>`;
  },

  // Database tables as cards: columns, keys, and what each foreign key points to.
  schema: b => {
    const card = t => `<div class="tb" data-t="${esc(t.name)}"><div class="tn">${esc(t.name)}${t.note ? `<span dir="auto">${md(t.note)}</span>` : ''}</div>${arr(t.cols).map(c => {
      const k = String(c[2] || ''), rest = k.replace(/\b(PK|FK)\b/g, '').replace(/\s+/g, ' ').trim();
      return `<div class="col" data-c="${esc(c[0])}"><code>${esc(c[0])}</code><span class="ty">${esc(c[1] || '')}</span>${/\bPK\b/.test(k) ? '<b class="pk">PK</b>' : ''}${/\bFK\b/.test(k) ? '<b class="fk">FK</b>' : ''}${rest ? `<span class="cn">${esc(rest)}</span>` : ''}${c[3] ? `<button type="button" class="ref" data-to="${esc(String(c[3]).split('.')[0])}" data-col="${esc(String(c[3]).split('.')[1] || '')}">&rarr; ${esc(c[3])}</button>` : ''}</div>`;
    }).join('')}</div>`;
    const rels = arr(b.rels), linked = arr(b.tables).some(t => arr(t.cols).some(c => c[3]));
    return `<div class="schema" data-k="${put(rels)}">${b.file ? `<p><code>${esc(b.file)}</code></p>` : ''}${linked ? `<div class="row relc"><button type="button" class="rp">${UI.relPlay}</button><p class="relcap" aria-live="polite"></p></div>` : ''}<div class="tbs">${linked ? '<svg class="rl" aria-hidden="true"><path class="rll"/><circle class="rld" r="5" style="display:none"/></svg>' : ''}${arr(b.tables).map(card).join('')}</div>${rels.length ? table([UI.relFrom, UI.relTo, UI.relKind, UI.relWhy], rels.map(r => ['~' + r.from + '~', '~' + r.to + '~', r.kind ? '~' + r.kind + '~' : '', r.text || ''])) : ''}</div>`;
  },

  exam: b => {
    const bank = arr(CUR.bank).concat(arr(b.extra)).map(x => [x.lesson, md(x.q || ''), arr(x.a).map(md), md(x.followQ || ''), md(x.followA || '')]);
    return `<div class="exam" data-k="${put({ names: arr(CUR.names), bank })}"></div>`;
  },
  rehearsal: b => `<div class="rehearse" data-k="${put(arr(b.slides).map(s => [mdPlain(s.title || ''), +s.minutes || 1, md(s.say || ''), md(s.show || '')]))}"></div>`
};
function blocks(list) {
  return arr(list).map(b => typeof b == 'string' ? `<p>${md(b)}</p>` : b && B[b.t] ? B[b.t](b) : `<div class="note">${UI.badBlock} ${esc(JSON.stringify(b && b.t))}</div>`).join('');
}

// ---------- behaviour ----------
// Station pictures for the journey. A node's optional third item names one ("kind");
// without it the station's name and detail decide, and anything unknown gets the plain one.
const ICON = {
  user: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c0-4 3.1-6.5 7-6.5s7 2.5 7 6.5"/>',
  screen: '<rect x="3" y="4.5" width="18" height="15" rx="2.5"/><path d="M3 9h18M6.4 6.8h.1M9 6.8h.1"/>',
  mobile: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
  api: '<path d="M4 8.5h13M13.5 5 17 8.5 13.5 12M20 15.5H7M10.5 12 7 15.5l3.5 3.5"/>',
  route: '<path d="M12 21v-7M12 14 6 8V3.5M12 14l6-6V3.5M3.5 6 6 3.5 8.5 6M15.5 6 18 3.5 20.5 6"/>',
  guard: '<path d="M12 3 5 5.8v5.4c0 4.3 2.8 7.6 7 9.3 4.2-1.7 7-5 7-9.3V5.8z"/><path d="m9 11.8 2.2 2.2 3.8-4.2"/>',
  logic: '<circle cx="12" cy="12" r="3.2"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.2 2.2M16.2 16.2l2.2 2.2M18.4 5.6l-2.2 2.2M7.8 16.2l-2.2 2.2"/>',
  code: '<path d="M9 4.5c-2 0-3 1-3 3v2c0 1.3-.7 2.5-2 2.5 1.3 0 2 1.2 2 2.5v2c0 2 1 3 3 3M15 4.5c2 0 3 1 3 3v2c0 1.3.7 2.5 2 2.5-1.3 0-2 1.2-2 2.5v2c0 2-1 3-3 3"/>',
  data: '<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3"/>',
  file: '<path d="M7 3h7l4 4v14H7zM14 3v4h4M10 12h5M10 16h5"/>',
  ai: '<path d="m11 4 1.8 4.7 4.7 1.8-4.7 1.8L11 17l-1.8-4.7-4.7-1.8 4.7-1.8zM18.5 15l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/>',
  cloud: '<path d="M7.5 18.5a4.5 4.5 0 0 1-.6-8.9 5.5 5.5 0 0 1 10.7-1 4.6 4.6 0 0 1-.6 9.9z"/>',
  device: '<rect x="7" y="7" width="10" height="10" rx="1.5"/><path d="M10 3.5V7M14 3.5V7M10 17v3.5M14 17v3.5M3.5 10H7M3.5 14H7M17 10h3.5M17 14h3.5"/>',
  box: '<path d="M12 3 3.5 7.5 12 12l8.5-4.5zM3.5 12 12 16.5 20.5 12M3.5 16.5 12 21l8.5-4.5"/>'
};
const GUESS = [
  ['file', /\.(json|csv|txt|xml|ya?ml)\b|ملف/],
  ['data', /model|\bdb\b|database|sql|table|collection|firestore|supabase|storage|repositor|قاعدة|جدول|بيانات|تخزين/],
  ['guard', /middleware|guard|حماية|صلاحي/],
  ['route', /rout|مسار/],
  ['ai', /\bai\b|gpt|gemini|llm|ذكاء/],
  ['code', /service|خدمة|usecase|use case/],
  ['logic', /controller|logic|handler|منطق|متحكم/],
  ['api', /\bapi\b|endpoint|http|server|خادم/],
  ['mobile', /mobile|phone|\.dart|flutter|هاتف|جوال/],
  ['screen', /screen|view|page|\bui\b|front|client|\.html|\.blade|\.[jt]sx|\.vue|واجهة|شاشة|صفحة/],
  ['device', /\besp|arduino|sensor|حساس|جهاز/],
  ['cloud', /cloud|سحاب/],
  ['user', /user|مستخدم|زبون|عميل/]
];
const kindOf = n => {
  if (ICON[n[2]]) return n[2];
  const s = (n[0] + ' ' + (n[1] || '')).toLowerCase(), hit = GUESS.find(g => g[1].test(s));
  return hit ? hit[0] : 'box';
};
const ico = k => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;

// The journey has two views of the same steps: the stations as stacked layers the request
// goes down through and comes back up, and the stations in a row. The reader picks one.
// Who hands over to whom, as a small picture: the ones before, this one, the ones after, with the arrows moving.
const callGraph = (mid, before, after, lb, la) => !before.length && !after.length ? '' : `<div class="cg">${before.length ? `<div class="cgc"><small>${lb}</small>${before.join('')}</div><i class="lk act fw"><i></i></i>` : ''}<div class="cgm">${mid}</div>${after.length ? `<i class="lk act fw"><i></i></i><div class="cgc"><small>${la}</small>${after.join('')}</div>` : ''}</div>`;

function wireJourney(root) {
  const { nodes: N, sc, predict, ask } = REG[root.dataset.k], names = Object.keys(sc), q = s => root.querySelector(s), n = N.length;
  const K = N.map(kindOf), arrow = DIR == 'rtl' ? '←' : '→';
  let S = sc[names[0]], i = 0, T = null, si = 0, view = 'iso', tall = 0;
  try { if (localStorage['ep:view'] == 'flat') view = 'flat'; } catch (e) {}
  // Layered view, in SVG units: each station is a plate, the first one on top.
  const W = 252, CX = 126, HW = 120, HH = 30, TH = 16, P = 72, TOP = 14, H = TOP * 2 + (n - 1) * P + 2 * HH + TH;
  const cy = j => TOP + j * P + HH, pct = j => (cy(j) / H * 100).toFixed(2) + '%', pts = a => a.map(v => v.join(',')).join(' ');
  const plate = j => {
    const y = TOP + j * P;
    return `<g class="pl8" data-n="${j}"><polygon class="sl" points="${pts([[CX - HW, y + HH], [CX, y + 2 * HH], [CX, y + 2 * HH + TH], [CX - HW, y + HH + TH]])}"/><polygon class="sr" points="${pts([[CX, y + 2 * HH], [CX + HW, y + HH], [CX + HW, y + HH + TH], [CX, y + 2 * HH + TH]])}"/><polygon class="tp" points="${pts([[CX, y], [CX + HW, y + HH], [CX, y + 2 * HH], [CX - HW, y + HH]])}"/></g>`;
  };
  const node = (x, j, at) => `<button type="button" class="node" data-n="${j}" title="${esc(x[0] + (x[1] ? ' (' + x[1] + ')' : ''))}"${at ? ` style="top:${pct(j)}"` : ''}>${ico(K[j])}<b>${esc(x[0])}</b><span>${esc(x[1] || '')}</span></button>`;
  const stage = () => view == 'iso'
    ? `<div class="stage iso"><div class="lbs">${N.map((x, j) => node(x, j, 1)).join('')}</div><div class="stk"><svg viewBox="0 0 ${W} ${H}" aria-hidden="true">${`<ellipse class="shd" cx="${CX}" cy="${H - TOP + 2}" rx="${HW * .8}" ry="9"/>` + N.map((x, j) => plate(n - 1 - j)).join('')}<line class="ax" x1="${CX}" x2="${CX}" y1="${cy(0)}" y2="${cy(n - 1)}"/><line class="hopl" x1="${CX}" x2="${CX}"/><polygon class="hoph"/></svg><div class="packet"></div></div></div>`
    : `<div class="stage flat"><div class="packet"></div>${N.map((x, j) => (j ? `<i class="lk" data-l="${j - 1}"><i></i></i>` : '') + node(x, j)).join('')}</div>`;
  root.innerHTML = `${ask ? `<div class="askq">${ask}</div>` : ''}<div class="row jtop">${names.length > 1 ? `<span class="row scn">${names.map(x => `<button type="button">${esc(x)}</button>`).join('')}</span>` : ''}<span class="row vw" role="group" aria-label="${UI.viewAs}"><button type="button" data-v="iso">${ico('box')}${UI.viewIso}</button><button type="button" data-v="flat">${ico('api')}${UI.viewFlat}</button></span></div><div class="jb"><div class="jl"><div class="jv"></div><p class="gq" aria-live="polite"></p><div class="row ctl"><button type="button" class="pv">${UI.prev}</button><button type="button" class="main nx">${UI.next}</button><span class="ct"></span><span class="dots" aria-hidden="true"></span></div><div class="row ctl2"><button type="button" class="pl">${UI.auto}</button><label class="gs"><input type="checkbox"${predict ? ' checked' : ''}> ${UI.guess}</label></div></div><div class="jt"><div class="say" aria-live="polite"></div></div></div>`;
  const box = q('.gs input'), guessing = () => box.checked && i < S.length - 1;
  // Flat view only: put the packet above a station, measured on the page.
  const place = (at, inst) => {
    const st = q('.stage'), k = q('.packet'), s = st.getBoundingClientRect(), r = q(`.node[data-n="${at}"]`).getBoundingClientRect(), nar = innerWidth <= 700;
    if (inst) k.style.transition = 'none';
    k.style.transform = `translate(${Math.max(0, Math.min(s.width - k.offsetWidth, r.left - s.left + r.width / 2 - k.offsetWidth / 2))}px,${r.top - s.top - (nar ? 34 : 40)}px)`;
    if (inst) { k.offsetWidth; k.style.transition = ''; }
  };
  const draw = moved => {
    const s = S[i], k = q('.packet'), f = i ? S[i - 1].at : null, dir = f == null ? '' : s.at > f ? 'fw' : s.at < f ? 'bk' : 'in';
    const seen = new Set(S.slice(0, i).map(x => x.at)), done = new Set();
    for (let m = 1; m < i; m++) for (let l = Math.min(S[m - 1].at, S[m].at); l < Math.max(S[m - 1].at, S[m].at); l++) done.add(l);
    k.textContent = s.p || '';
    k.classList.toggle('err', s.bad);
    root.classList.toggle('mv', !!moved && (dir == 'fw' || dir == 'bk'));
    if (view == 'iso') {
      const hgt = q('.stk').offsetHeight, hl = q('.hopl'), hh = q('.hoph'), go = dir == 'fw' || dir == 'bk', cls = go ? ' ' + dir + (s.bad ? ' bad' : '') : ' no';
      if (!moved) k.style.transition = 'none';
      k.style.transform = `translate(-50%,${(cy(s.at) / H * hgt).toFixed(1)}px) translateY(-50%)`;
      if (!moved) { k.offsetWidth; k.style.transition = ''; }
      hl.setAttribute('class', 'hopl' + cls); hh.setAttribute('class', 'hoph' + cls);
      if (go) {
        // the line runs from the station the packet left to just before the one it reaches, and grows as the packet travels
        const a = cy(f), b = cy(s.at), d = b > a ? 1 : -1, tip = b - d * 19, base = tip - d * 11, len = Math.abs(base - a);
        hl.setAttribute('y1', a); hl.setAttribute('y2', base);
        hh.setAttribute('points', pts([[CX - 8, base], [CX + 8, base], [CX, tip]]));
        hl.style.transition = 'none'; hl.style.strokeDasharray = len; hl.style.strokeDashoffset = moved ? len : 0;
        if (moved) { hl.getBoundingClientRect(); hl.style.transition = ''; hl.style.strokeDashoffset = 0; hh.setAttribute('class', 'hoph' + cls + ' late'); }
      }
      all('.pl8', root).forEach(g => { const x = +g.dataset.n; g.setAttribute('class', 'pl8' + (x == s.at ? (s.bad ? ' off' : ' on') : seen.has(x) ? ' seen' : '')); });
    } else {
      if (moved && f != null) place(f, true);
      place(s.at, !moved);
      all('.lk', root).forEach(l => {
        const x = +l.dataset.l, act = (dir == 'fw' && x >= f && x < s.at) || (dir == 'bk' && x >= s.at && x < f), st = l.firstChild;
        l.className = 'lk' + (act ? ' act ' + dir + (s.bad ? ' bad' : '') : done.has(x) ? ' done' : '');
        // the line grows from the station the packet left, while the packet travels
        if (act && moved) { st.style.transition = 'none'; st.style.transform = innerWidth <= 700 ? 'scaleY(0)' : 'scaleX(0)'; st.offsetWidth; st.style.transition = ''; }
        st.style.transform = '';
      });
    }
    k.classList.add('show');
    all('.node', root).forEach(b => { const x = +b.dataset.n; b.className = 'node' + (x == s.at ? (s.bad ? ' off' : ' on') : seen.has(x) ? ' seen' : ''); });
    const hop = dir == 'in' ? `<b>${UI.hopIn}</b> <bdi>${esc(N[s.at][0])}</bdi>` : dir ? `<b>${dir == 'fw' ? UI.hopFw : UI.hopBk}</b> <bdi>${esc(N[f][0])}</bdi> ${arrow} <bdi>${esc(N[s.at][0])}</bdi>` : '';
    q('.say').innerHTML = `${hop ? `<p class="hop ${dir}${s.bad ? ' bad' : ''}">${hop}</p>` : ''}<h3>${i + 1}. ${s.t}</h3><p>${s.d}</p>${s.c ? codeBox(s.c) : ''}${s.f || s.s ? `<p class="src">${s.f ? `<code>${esc(s.f)}</code> ${lineNo(s.n)} ` : ''}${s.s ? `<span class="shape">${s.s}</span>` : ''}</p>` : ''}${s.e ? `<p class="fx"><b>${UI.effect}</b> ${s.e}</p>` : ''}`;
    const say = q('.say'); tall = Math.max(tall, say.offsetHeight); say.style.minHeight = tall + 'px';   // the box only grows, so the page does not jump at every step
    q('.ct').textContent = `${i + 1} ${UI.of} ${S.length}`;
    q('.dots').innerHTML = S.map((x, m) => `<i class="${m < i ? 'd' : m == i ? 'c' : ''}"></i>`).join('');
    q('.pv').disabled = !i; q('.nx').disabled = i == S.length - 1;
    root.classList.toggle('guess', guessing());
    q('.gq').textContent = guessing() ? UI.guessQ : '';
  };
  const show = v => {
    view = v; try { localStorage['ep:view'] = v; } catch (e) {}
    root.classList.toggle('v-iso', v == 'iso');
    tall = 0; q('.say').style.minHeight = '';
    q('.jv').innerHTML = stage();
    all('.vw button', root).forEach(b => b.setAttribute('aria-pressed', b.dataset.v == v));
    draw();
  };
  const go = m => { i = m; draw(true); };
  const stop = () => { clearTimeout(T); T = null; q('.pl').textContent = UI.auto; };
  q('.nx').onclick = () => { stop(); go(i + 1); };
  q('.pv').onclick = () => { stop(); i--; draw(); };
  // Play: the first move comes at once, then one step every few seconds, to watch the whole trip. Reading is done with Next.
  q('.pl').onclick = () => {
    if (T) return stop();
    if (i == S.length - 1) { i = 0; draw(); }
    q('.pl').textContent = UI.stop;
    const tick = () => { if (!root.isConnected) return stop(); go(i + 1); if (i >= S.length - 1) stop(); else T = setTimeout(tick, 3200); };
    T = setTimeout(tick, 600);
  };
  // Guess mode: click the station you think receives the request next.
  q('.jv').onclick = e => {
    const hit = e.target.closest && e.target.closest('.node,.pl8'), b = hit && q(`.node[data-n="${hit.getAttribute('data-n')}"]`);
    if (!b || !guessing()) return;
    stop();
    if (+b.dataset.n == S[i + 1].at) { gain(5, 'j' + root.dataset.k + ':' + si + ':' + i); go(i + 1); q('.gq').textContent = UI.yes + (guessing() ? ' ' + UI.guessQ : ''); }
    else { b.classList.add('miss'); q('.gq').textContent = UI.guessNo; }
  };
  box.onchange = () => draw();
  all('.vw button', root).forEach(b => b.onclick = () => show(b.dataset.v));
  all('.scn button', root).forEach((b, m, l) => b.onclick = () => { stop(); press(l, m); S = sc[names[m]]; si = m; i = 0; draw(); });
  press(all('.scn button', root), 0);
  // Only a change of width moves things. A phone fires resize whenever its address bar hides, and that must not cut a move short.
  let wide = innerWidth;
  addEventListener('resize', () => { if (!root.isConnected || innerWidth == wide) return; wide = innerWidth; tall = 0; q('.say').style.minHeight = ''; draw(); });
  document.addEventListener('ep:show', () => { if (root.isConnected && root.offsetParent) { tall = 0; q('.say').style.minHeight = ''; draw(); } });
  show(view);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => root.isConnected && draw());
}

function wirePick(root) {
  const L = REG[root.dataset.k], tree = root.firstElementChild, out = root.lastElementChild; let used = 0;
  L.forEach((x, n) => {
    const b = mk('button', esc(x[0])); b.type = 'button';
    b.onclick = () => { press(all('button', tree), n); out.innerHTML = `<div class="in"><h3>${x[1]}</h3>${x[2]}</div>`; if (used && innerWidth <= 700) out.scrollIntoView({ block: 'center' }); used = 1; };
    tree.append(b);
  });
  if (tree.firstElementChild) tree.firstElementChild.click();
}

function wireQuiz(root) {
  const Q = REG[root.dataset.k], q = s => root.querySelector(s), tried = {}; let n = 0;
  const ask = () => {
    const [text, opts, ok] = Q[n];
    q('.q').innerHTML = `${n + 1} ${UI.of} ${Q.length}. ${text}`;
    q('.fb').textContent = UI.pick; q('.opts').innerHTML = '';
    q('.nq').textContent = n == Q.length - 1 ? UI.again : UI.nextq;
    opts.forEach(([label, why], m) => {
      const b = mk('button', label); b.type = 'button'; b.dir = 'auto';
      b.onclick = () => { if (!tried[n]) { tried[n] = 1; if (m == ok) gain(10, 'q' + n); } b.className = m == ok ? 'good' : 'wrong'; q('.fb').innerHTML = (m == ok ? UI.yes : UI.no) + ' ' + why; };
      q('.opts').append(b);
    });
  };
  q('.nq').onclick = () => { n = (n + 1) % Q.length; ask(); };
  ask();
}

function wireMatch(root) {
  const rows = all('.mrow', root), done = new Set();
  rows.forEach((r, i) => all('button', r).forEach(b => b.onclick = () => {
    const right = b.dataset.o == r.dataset.a;
    b.className = right ? 'good' : 'wrong';
    if (right) { if (!r.querySelector('.wrong')) gain(5, 'm' + all('.mt').indexOf(root) + ':' + r.querySelector('code').textContent); done.add(i); all('button', r).forEach(x => x.disabled = x != b); }
    root.querySelector('.res').textContent = `${UI.yes} ${done.size} ${UI.of} ${rows.length}`;
  }));
}

function wireTrace(root) {
  const show = scope => all('.sol', scope).forEach(s => s.hidden = false);
  all('.one', root).forEach(b => b.onclick = () => show(b.closest('tr')));
  root.querySelector('.allb').onclick = () => show(root);
}

function wireTry(root) {
  const d = REG[root.dataset.k], q = s => root.querySelector(s), th = q('.th'), tc = q('.tc');
  const run = () => q('.out').srcdoc = `<!DOCTYPE html><html dir="${DIR}"><meta charset="utf-8"><style>body{font:16px Tahoma,sans-serif;margin:12px}${tc ? tc.value : ''}</style>${th.value}`;
  const reset = () => { th.value = d.html; if (tc) tc.value = d.css; run(); };
  th.oninput = run; if (tc) tc.oninput = run;
  q('.rs').onclick = reset; reset();
}

function wireFuncs(root) {
  const L = REG[root.dataset.k], tree = root.firstElementChild, out = root.lastElementChild, B = () => all('button', tree);
  let used = 0, T = null, C = null, pos = 0, tall = 0;
  const idx = name => L.findIndex(x => x[0] == name);
  // The chain from one item down: the longest path through the items on this map, which is the one that reaches the data.
  const chain = n => {
    let left = 3000;
    const deep = (m, seen) => { let best = [m]; if (seen.length < 11) arr(L[m][2]).map(idx).forEach(x => { if (x >= 0 && x != m && !seen.includes(x) && left-- > 0) { const p = [m].concat(deep(x, seen.concat(m))); if (p.length > best.length) best = p; } }); return best; };
    return deep(n, []);
  };
  const stop = () => { clearTimeout(T); T = null; };
  const clear = () => { stop(); C = null; tall = 0; out.style.minHeight = ''; B().forEach(b => b.removeAttribute('data-step')); };
  const open = (n, quiet) => {
    press(B(), n);
    const c = C || chain(n);
    out.innerHTML = L[n][1] + (c.length > 1 ? `<div class="row chr"><button type="button" class="chn">${T ? UI.stop : UI.chain}</button><span class="trail${tree.classList.contains('txt') ? ' txt' : ''}">${c.map((m, k) => `<span class="ti">${k ? '<i></i>' : ''}<span class="${C && k == pos ? 'on' : ''}">${esc(L[m][0])}</span></span>`).join('')}</span></div>` : '');
    all('.chip[data-f]', out).forEach(ch => ch.onclick = () => { clear(); open(idx(ch.dataset.f)); });
    const p = out.querySelector('.chn');
    if (p) p.onclick = () => {
      if (T) { stop(); return open(n, true); }
      C = chain(C ? C[0] : n); pos = 0;
      B().forEach((b, m) => C.includes(m) ? b.dataset.step = C.indexOf(m) + 1 : b.removeAttribute('data-step'));
      const tick = () => { if (!root.isConnected) return stop(); pos++; if (pos >= C.length - 1) stop(); else T = setTimeout(tick, 2400); open(C[pos], true); };
      T = setTimeout(tick, 900); open(C[0], true);
    };
    if (C) { tall = Math.max(tall, out.offsetHeight); out.style.minHeight = tall + 'px'; }
    if (used && !quiet && innerWidth <= 700) out.scrollIntoView({ block: 'center' }); used = 1;
  };
  L.forEach((x, n) => { const b = mk('button', esc(x[0])); b.type = 'button'; b.onclick = () => { clear(); open(n); }; tree.append(b); });
  if (L.length) open(0);
}
// Sequence diagram: everything is shown at first; Next and Play show it one message at a time.
function wireSeq(root) {
  const M = all('.m', root), A = all('.actor', root), q = s => root.querySelector(s), tw = q('.tw');
  if (!q('.ctl')) return;
  let i = -1, T = null;
  const draw = () => {
    M.forEach((m, n) => { m.classList.toggle('hid', i >= 0 && n > i); m.classList.toggle('now', n == i); });
    A.forEach((a, n) => a.classList.toggle('on', i >= 0 && (n == +M[i].dataset.f || n == +M[i].dataset.t)));
    q('.ct').textContent = i >= 0 ? `${i + 1} ${UI.of} ${M.length}` : '';
    q('.pv').disabled = i <= 0; q('.nx').disabled = i == M.length - 1; q('.al').disabled = i < 0;
    if (i >= 0 && tw.scrollWidth > tw.clientWidth) { const m = M[i].getBoundingClientRect(), w = tw.getBoundingClientRect(); tw.scrollLeft += m.left + m.width / 2 - (w.left + w.width / 2); }
  };
  const stop = () => { clearInterval(T); T = null; q('.pl').textContent = UI.auto; };
  q('.nx').onclick = () => { stop(); i++; draw(); };
  q('.pv').onclick = () => { stop(); i--; draw(); };
  q('.al').onclick = () => { stop(); i = -1; draw(); };
  q('.pl').onclick = () => {
    if (T) return stop();
    i = i < 0 || i == M.length - 1 ? 0 : i + 1; draw(); q('.pl').textContent = UI.stop;
    T = setInterval(() => { if (!root.isConnected) return stop(); i++; draw(); if (i >= M.length - 1) stop(); }, 1700);
  };
  draw();
}
// Stored data: a foreign key draws a line to the column it points to, through the gaps between the cards.
function wireSchema(root) {
  const refs = all('.ref', root), box = root.querySelector('.tbs'), path = root.querySelector('.rll'), dot = root.querySelector('.rld'), cap = root.querySelector('.relcap'), play = root.querySelector('.rp'), R = arr(REG[root.dataset.k]);
  if (!refs.length || !path) return;
  let cur = -1, T = null;
  const show = (n, anim) => {
    cur = n; press(refs, n);
    all('.hit', root).forEach(x => x.classList.remove('hit'));
    const b = refs[n], src = b.closest('.col'), st = b.closest('.tb'), tt = all('.tb', root).find(x => x.dataset.t == b.dataset.to);
    if (!tt) { path.setAttribute('d', ''); dot.style.display = 'none'; if (cap) cap.innerHTML = ''; return; }
    const dst = all('.col', tt).find(c => c.dataset.c == b.dataset.col) || tt.querySelector('.tn');
    const O = box.getBoundingClientRect(), s = src.getBoundingClientRect(), d = dst.getBoundingClientRect(), sc = st.getBoundingClientRect(), tc = tt.getBoundingClientRect(), G = 7;
    const sy = s.top + s.height / 2 - O.top, dy = d.top + d.height / 2 - O.top;
    let P;
    if (Math.abs(sc.left - tc.left) < 4) { const x = sc.left - O.left; P = [[x, sy], [x - G, sy], [x - G, dy], [x, dy]]; }   // one above the other
    else {
      const left = tc.left < sc.left, sx = (left ? sc.left : sc.right) - O.left, gs = sx + (left ? -G : G), tx = (left ? tc.right : tc.left) - O.left, gt = tx + (left ? G : -G);
      if (Math.abs(gs - gt) < 3) P = [[sx, sy], [gs, sy], [gs, dy], [tx, dy]];                                                // neighbours share one gap
      else { const ly = Math.max(sc.top, tc.top) - O.top - G; P = [[sx, sy], [gs, sy], [gs, ly], [gt, ly], [gt, dy], [tx, dy]]; }
    }
    path.setAttribute('d', 'M' + P.map(p => p.map(v => Math.round(v * 10) / 10).join(' ')).join('L'));
    const len = path.getTotalLength ? path.getTotalLength() : 0, end = P[P.length - 1];
    path.style.transition = 'none'; path.style.strokeDasharray = len; path.style.strokeDashoffset = anim ? len : 0;
    dot.style.display = ''; dot.setAttribute('cx', end[0]); dot.setAttribute('cy', end[1]); dot.setAttribute('class', 'rld' + (anim ? ' late' : ''));
    if (anim) { path.getBoundingClientRect(); path.style.transition = ''; path.style.strokeDashoffset = 0; }
    src.classList.add('hit'); dst.classList.add('hit'); tt.classList.add('hit');
    const a = st.dataset.t + '.' + src.dataset.c, z = b.dataset.to + (b.dataset.col ? '.' + b.dataset.col : ''), rel = R.find(r => (r.to == a && r.from == z) || (r.from == a && r.to == z));
    if (cap) cap.innerHTML = `<span dir="ltr"><code>${esc(a)}</code> &rarr; <code>${esc(z)}</code></span>${rel ? `${rel.kind ? ` <b dir="ltr">${esc(rel.kind)}</b>` : ''} ${md(rel.text || '')}` : ''}`;
  };
  const stop = () => { clearInterval(T); T = null; if (play) play.textContent = UI.relPlay; };
  refs.forEach((b, n) => b.onclick = () => { stop(); show(n, true); });
  if (play) play.onclick = () => {
    if (T) return stop();
    let n = 0; show(0, true); play.textContent = UI.stop;
    if (refs.length < 2) return stop();
    T = setInterval(() => { if (!root.isConnected) return stop(); show(++n, true); if (n >= refs.length - 1) stop(); }, 2600);
  };
  let wide = innerWidth;
  addEventListener('resize', () => { if (!root.isConnected || innerWidth == wide) return; wide = innerWidth; if (cur >= 0) show(cur, false); });
  document.addEventListener('ep:show', () => root.isConnected && root.offsetParent && cur >= 0 && show(cur, false));
}
function wireCmd(b) {
  b.onclick = async () => {
    const p = b.previousElementSibling;
    try { await navigator.clipboard.writeText(p.textContent); b.textContent = UI.copied; }
    catch (e) { getSelection().selectAllChildren(p); b.textContent = 'Ctrl+C'; }
    setTimeout(() => b.textContent = UI.copy, 1800);
  };
}

// Mock defense: bank = [[lesson, question, [answer paragraphs], followQ, followA]]
function wireExam(root) {
  const { bank: Bk, names: NM } = REG[root.dataset.k], KEY = 'exam:' + document.title, q = s => root.querySelector(s);
  let sv = {}, cur = 0, last = -1, t0 = Date.now();
  try { sv = JSON.parse(localStorage[KEY] || '{}'); } catch (e) {}
  const name = l => NM[l] || '', ls = [...new Set(Bk.map(b => b[0]))].sort((a, b) => a - b);
  root.innerHTML = `<div class="panel"><div class="row"><label>${UI.topic} <select><option value="0">${UI.allq}</option><option value="-1">${UI.weak}</option>${ls.map(l => `<option value="${l}">${l}. ${esc(name(l))}</option>`).join('')}</select></label><span class="ct" dir="ltr"></span></div><p class="from"></p><p class="big qq"></p><p class="tm"></p><div class="row"><button type="button" class="main sh">${UI.show}</button><button type="button" class="sk">${UI.skip}</button></div><div class="an" hidden><div class="tx"></div><p><b>${UI.how}</b></p><div class="row">${[2, 1, 0].map(g => `<button type="button" data-g="${g}">${UI.grades[g]}</button>`).join('')}</div></div></div><div class="panel rep"><div class="tw"><table></table></div><p class="wk" aria-live="polite"></p><button type="button" class="rs">${UI.reset}</button></div>`;
  const sel = q('select');
  const nq = () => {
    const v = +sel.value;
    let P = Bk.map((b, i) => i).filter(i => v > 0 ? Bk[i][0] == v : v < 0 ? sv[i] != null && sv[i] < 2 : true);
    q('.an').hidden = true; q('.sh').disabled = q('.sk').disabled = !P.length;
    if (!P.length) { q('.qq').textContent = UI.none; q('.from').textContent = ''; return; }
    const fresh = P.filter(i => sv[i] == null); if (fresh.length) P = fresh;
    if (P.length > 1) P = P.filter(i => i != last);
    cur = last = P[Math.floor(Math.random() * P.length)]; t0 = Date.now();
    q('.from').textContent = Bk[cur][0] + '. ' + name(Bk[cur][0]); q('.qq').innerHTML = Bk[cur][1];
  };
  const rep = () => {
    q('.ct').textContent = Object.keys(sv).length + ' / ' + Bk.length;
    const R = ls.map(l => { const I = Bk.map((b, i) => i).filter(i => Bk[i][0] == l), D = I.filter(i => sv[i] != null); return [l, I.length, D.length, D.length ? Math.round(D.reduce((a, i) => a + sv[i], 0) / D.length * 50) : null]; });
    q('table').innerHTML = `<tr>${UI.cols.map(c => `<th>${c}</th>`).join('')}</tr>` + R.map(r => `<tr><td>${r[0]}. ${esc(name(r[0]))}</td><td><span dir="ltr">${r[2]} / ${r[1]}</span></td><td>${r[3] == null ? '' : `<span class="pill ${r[3] >= 70 ? 'g' : r[3] < 50 ? 'r' : ''}">${r[3]}%</span>`}</td></tr>`).join('');
    const w = R.filter(r => r[3] != null && r[3] < 70).sort((a, b) => a[3] - b[3])[0];
    q('.wk').innerHTML = w ? `<b>${UI.back} ${w[0]}. ${esc(name(w[0]))}</b>` : '';
  };
  const save = () => { try { localStorage[KEY] = JSON.stringify(sv); } catch (e) {} rep(); nq(); };
  const tick = setInterval(() => {
    if (!root.isConnected) return clearInterval(tick);
    if (q('.an').hidden) { const s = Math.floor((Date.now() - t0) / 1000); q('.tm').textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
  }, 500);
  q('.sh').onclick = () => { const b = Bk[cur]; q('.tx').innerHTML = b[2].map(x => `<p>${x}</p>`).join('') + (b[3] ? `<div class="follow"><p><b>${UI.follow}</b> ${b[3]}</p><p><b>${UI.fans}</b> ${b[4]}</p></div>` : ''); q('.an').hidden = false; };
  q('.sk').onclick = sel.onchange = nq;
  all('[data-g]', root).forEach(b => b.onclick = () => { sv[cur] = +b.dataset.g; save(); });
  q('.rs').onclick = () => { sv = {}; save(); };
  rep(); nq();
}

// Presentation rehearsal: slides = [[title, minutes, say, show]]
function wireRehearse(root) {
  const SL = REG[root.dataset.k], q = s => root.querySelector(s), tot = SL.reduce((a, s) => a + s[1], 0);
  const fm = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  let sc = 60, i = 0, s = 0, t = null, used = [];
  root.innerHTML = `<div class="panel"><label class="f">${UI.total} <input type="number" min="3" max="120" value="${tot}"></label><div class="tw"><table></table></div></div><div class="panel clock"><p class="nm"></p><p class="big tm" dir="ltr"></p><div class="hn"></div><div class="row"><button type="button" class="main go">${UI.start}</button><button type="button" class="nx">${UI.nexts}</button><button type="button" class="rs">${UI.again}</button></div><p class="en" aria-live="polite"></p></div>`;
  const draw = () => { const x = SL[i], l = x[1] * sc - s; q('.nm').innerHTML = `${i + 1} ${UI.of} ${SL.length}: ${x[0]}`; q('.hn').innerHTML = x[2]; q('.tm').textContent = (l < 0 ? '-' : '') + fm(Math.abs(l)); q('.tm').style.color = l < 0 ? 'var(--bad)' : ''; };
  const plan = () => { sc = Math.min(120, Math.max(3, +q('input').value || tot)) * 60 / tot; q('table').innerHTML = `<tr>${UI.slide.map(c => `<th>${c}</th>`).join('')}</tr>` + SL.map((x, n) => `<tr><td><b>${n + 1}. ${x[0]}</b></td><td>${fm(x[1] * sc)}</td><td>${x[2]}</td><td>${x[3]}</td></tr>`).join(''); draw(); };
  const stop = () => { clearInterval(t); t = null; q('.go').textContent = UI.start; };
  q('.go').onclick = () => { if (t) return stop(); q('.go').textContent = UI.stop; t = setInterval(() => { if (!root.isConnected) return stop(); s++; draw(); }, 1000); };
  q('.nx').onclick = () => {
    used[i] = s; s = 0;
    if (i == SL.length - 1) { stop(); const o = SL.filter((x, n) => used[n] > x[1] * sc).map(x => x[0]); q('.en').innerHTML = `<b>${UI.done} ${fm(used.reduce((a, b) => a + b, 0))}</b>${o.length ? '<br>' + UI.over + ' ' + o.join(' · ') : ''}`; i = 0; used = []; }
    else i++;
    draw();
  };
  q('.rs').onclick = () => { stop(); i = s = 0; used = []; q('.en').textContent = ''; draw(); };
  q('input').oninput = plan; plan();
}

// Term definitions: one shared bubble, opened by click.
let tip = null;
function wireTerms() {
  if (tip) { tip.remove(); }
  tip = mk('div', '', 'tip'); tip.hidden = true; tip.setAttribute('role', 'tooltip'); document.body.append(tip);
  if (wireTerms.done) return; wireTerms.done = 1;
  let cur = null;
  const hide = () => { if (tip) tip.hidden = true; cur = null; };
  const show = b => {
    cur = b; tip.innerHTML = `<b>${esc(b.dataset.t)}</b> ${mdPlain(TERMS[b.dataset.t] || '')}`; tip.hidden = false;
    const r = b.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px';
    tip.style.top = (r.top - h - 8 < 8 ? r.bottom + 8 : r.top - h - 8) + 'px';
  };
  document.addEventListener('click', e => { const b = e.target.closest('.term'); if (b) cur == b ? hide() : show(b); else if (!e.target.closest('.tip')) hide(); });
  addEventListener('scroll', hide, { passive: true });
  addEventListener('keydown', e => e.key == 'Escape' && hide());
}

// ---------- progress: what the reader finished and the points they earned, kept in this browser ----------
let ST = { done: {}, got: {}, pts: 0 }, SKEY = '', SECS = [], NAV = {};
// The lesson shows one section at a time unless the reader asks for the whole page.
const one = () => document.body.classList.contains('one');
function loadState(D) {
  SKEY = 'ep:' + (D.course || '') + ':' + (D.n || D.title || '');
  ST = { done: {}, got: {}, pts: 0 };
  try { const o = JSON.parse(localStorage[SKEY]); if (o && o.done && o.got) ST = o; } catch (e) {}
}
const saveState = () => { try { localStorage[SKEY] = JSON.stringify(ST); } catch (e) {} };
function gain(n, key) {
  if (ST.got[key]) return;
  ST.got[key] = 1; ST.pts += n; saveState();
  const x = document.querySelector('.xp b'); if (x) x.textContent = ST.pts;
  const t = mk('div', '+' + n, 'toast'); document.body.append(t); setTimeout(() => t.remove(), 1250);
}
function paint() {
  let n = 0;
  SECS.forEach((id, i) => {
    const ok = !!ST.done[id]; if (ok) n++;
    all('[data-s]').filter(e => e.dataset.s == id).forEach(e => { e.classList.toggle('ok', ok); e.querySelector('b').innerHTML = ok ? '&#10003;' : i + 1; });
    const s = $(id); if (!s) return;
    s.classList.toggle('ok', ok);
    const b = s.querySelector('.done .main'), nx = SECS[i + 1];
    if (b) b.innerHTML = one() && nx ? `<b>${ok ? UI.next : UI.go}</b><small>${esc(NAV[nx])}</small>` : `<b>${ok ? UI.doneMark : UI.done}</b>`;
  });
  const f = document.querySelector('.finish');
  if (f) { f.hidden = !SECS.length || n < SECS.length; f.querySelector('p').textContent = UI.finishP.replace('{n}', ST.pts); }
}
// Go to the top at once: a new section should appear in place, not after a long smooth scroll.
const jumpTop = () => { const h = document.documentElement, v = h.style.scrollBehavior; h.style.scrollBehavior = 'auto'; scrollTo(0, 0); h.style.scrollBehavior = v; };
// Show one section (in the one-at-a-time view) and tell the drawings in it to measure themselves again.
function goSec(id, top, quiet) {
  const i = SECS.indexOf(id); if (i < 0) return;
  ST.at = id; saveState();
  all('main section').forEach(s => s.classList.toggle('show', s.id == id));
  document.body.classList.toggle('first', i == 0); document.body.classList.toggle('last', i == SECS.length - 1);
  all('.stn').forEach(a => a.classList.toggle('cur', a.dataset.s == id));
  if (one() && !quiet) try { history.replaceState(null, '', '#' + encodeURIComponent(id)); } catch (e) {}
  if (one()) { if (top !== false) jumpTop(); const st = document.querySelector('.stn.cur'), tr = st && st.parentNode; if (tr && tr.scrollWidth > tr.clientWidth) tr.scrollLeft += st.getBoundingClientRect().left - tr.getBoundingClientRect().left - tr.clientWidth / 2; }
  else if (top !== false) $(id).scrollIntoView();
  document.dispatchEvent(new Event('ep:show'));
}
function setFlow(v, first) {
  document.body.classList.toggle('one', v == 'one');
  try { localStorage['ep:flow'] = v; } catch (e) {}
  const b = document.querySelector('.flow'), at = ST.at && SECS.includes(ST.at) ? ST.at : SECS[0];
  if (b) { b.title = v == 'one' ? UI.flowAll : UI.flowOne; b.setAttribute('aria-label', b.title); }
  paint(); goSec(at, false, first);
  if (!first) { if (v == 'one') jumpTop(); else if ($(at)) $(at).scrollIntoView(); }
}
function celebrate() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const colors = ['var(--marker)', 'var(--signal)', 'var(--ok)', 'var(--bad)', 'var(--ink)'];
  const box = mk('div', Array.from({ length: 40 }, (x, i) => `<i style="left:${Math.random() * 100}%;background:${colors[i % 5]};animation-delay:${Math.random() * .5}s;animation-duration:${1.4 + Math.random()}s"></i>`).join(''), 'cf');
  document.body.append(box); setTimeout(() => box.remove(), 3200);
}
function setMode(m) { document.documentElement.dataset.mode = m; try { localStorage['ep:mode'] = m; } catch (e) {} }

// ---------- pages ----------
// Colours. A course can give its project's main colour as theme.brand. Every shade the page
// uses, light and dark, is worked out from it and kept readable against the background it
// sits on. The six shades can still be given one by one; those win.
const BRAND = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
function palette(brand) {
  let x = brand.slice(1); if (x.length == 3) x = x.replace(/./g, c => c + c);
  const rgb = [0, 2, 4].map(i => parseInt(x.substr(i, 2), 16) / 255);
  const mx = Math.max(...rgb), mn = Math.min(...rgb), l0 = (mx + mn) / 2, d = mx - mn;
  const s0 = d ? d / (1 - Math.abs(2 * l0 - 1)) : 0, [r, g, b] = rgb;
  const h = !d ? 0 : mx == r ? ((g - b) / d + 6) % 6 : mx == g ? (b - r) / d + 2 : (r - g) / d + 4;
  // Colours with a fixed meaning stay apart from the brand: red marks an error, green a right answer, amber the way back.
  const deg = h * 60, vivid = s0 > .25, red = vivid && (deg < 15 || deg >= 340), green = vivid && deg >= 136 && deg < 180, amber = vivid && deg >= 15 && deg < 75;
  // a shade of hue H (0 to 6) with saturation at most S and lightness L
  const hue = (H, sat) => (S, L) => { const a = Math.min(sat, S) * Math.min(L, 1 - L), f = n => { const k = (n + H * 2) % 12; return L - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return [f(0), f(8), f(4)]; };
  const col = hue(h, red ? Math.min(s0, .45) : s0), pale = hue(h, red ? Math.min(s0, .2) : s0), indigo = hue(3.9, .7), amberC = hue(.6, 1);
  const lum = c => { const [R, G, B] = c.map(v => v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4)); return .2126 * R + .7152 * G + .0722 * B; };
  const ratio = (a, c) => { const p = lum(a), q = lum(c); return (Math.max(p, q) + .05) / (Math.min(p, q) + .05); };
  // move a shade darker (step < 0) or lighter until it reads on the background it is used on
  const fit = (shade, S, L, bg, step) => { let c = shade(S, L); for (let k = 0; k < 60 && ratio(c, bg) < 4.6 && L > .03 && L < .97; k++) c = shade(S, L += step); return c; };
  const hex = c => '#' + c.map(v => ('0' + Math.round(v * 255).toString(16)).slice(-2)).join('');
  const tint = pale(.55, .93), dsoft = pale(.35, .24), own = !red && !green, out = { t: {}, d: {} };
  const t = { navy: col(.6, .2), sky: pale(.5, .97), tint, line: pale(.35, .86), muted: fit(pale, .2, .42, tint, -.015), editor: col(.45, .15), pl: pale(.4, .81), pr: pale(.4, .88),
    teal: own ? fit(col, 1, Math.min(l0, .5), tint, -.015) : fit(indigo, 1, .55, tint, -.015), back: amber ? fit(indigo, 1, .55, tint, -.015) : fit(amberC, 1, .35, tint, -.015) };
  const dk = { paper: pale(.35, .09), card: pale(.35, .14), soft: dsoft, line: pale(.3, .33), ink: pale(.4, .94), muted: fit(pale, .25, .74, dsoft, .015), editor: pale(.4, .06), pl: pale(.35, .24), pr: pale(.35, .31),
    signal: own ? fit(col, .9, Math.max(l0, .72), dsoft, .015) : fit(indigo, 1, .8, dsoft, .015) };
  if (amber) dk.back = fit(indigo, 1, .8, dsoft, .015);
  Object.keys(t).forEach(k => out.t[k] = hex(t[k])); Object.keys(dk).forEach(k => out.d[k] = hex(dk[k]));
  return out;
}

function setup(D) {
  CUR = D; DIR = D.dir || (/^(ar|he|fa|ur)/.test(D.lang || 'ar') ? 'rtl' : 'ltr');
  UI = Object.assign({}, LABELS[D.lang || 'ar'] || LABELS.en, D.ui);
  TERMS = D.terms || {}; USED = new Set(); REG = [];
  const root = document.documentElement; root.lang = D.lang || 'ar'; root.dir = DIR;
  const T = D.theme || {}, P = BRAND.test(T.brand || '') ? palette(T.brand) : { t: {}, d: {} };
  ['navy', 'sky', 'teal', 'tint', 'muted', 'line', 'editor', 'pl', 'pr', 'back'].forEach(k => T[k] || P.t[k] ? root.style.setProperty('--t-' + k, T[k] || P.t[k]) : root.style.removeProperty('--t-' + k));
  ['paper', 'card', 'soft', 'line', 'ink', 'muted', 'signal', 'editor', 'pl', 'pr', 'back'].forEach(k => P.d[k] ? root.style.setProperty('--d-' + k, P.d[k]) : root.style.removeProperty('--d-' + k));
  let mode = 'light'; try { mode = localStorage['ep:mode'] || mode; } catch (e) {}
  root.dataset.mode = mode;
}

function renderLesson(D) {
  setup(D); loadState(D);
  const secs = arr(D.sections).map(s => ({ id: s.id, nav: s.nav || s.title, title: s.title, html: blocks(s.blocks) }));
  if (arr(D.why).length) secs.push({ id: 'design-qa', nav: UI.why, title: UI.why, html: `<p>${UI.whyLead}</p>` + D.why.map(whyCard).join('') });
  if (arr(D.quiz).length) secs.push({ id: 'quiz', nav: UI.quiz, title: UI.quiz, html: `<p>${UI.quizLead}</p><div class="panel quiz" data-k="${put(D.quiz.map(x => [md(x.q), arr(x.options).map(o => [md(o[0]), md(o[1] || '')]), x.answer]))}"><h3 class="q"></h3><div class="opts"></div><p class="fb" aria-live="polite"></p><button type="button" class="main nq"></button></div>` });
  if (arr(D.oral).length) secs.push({ id: 'oral', nav: UI.oral, title: UI.oral, html: `<p>${UI.oralLead}</p>` + D.oral.map(o => `<details><summary>${md(o.q)}</summary>${paras(o.a)}${o.followQ ? `<div class="follow"><p><b>${UI.follow}</b> ${md(o.followQ)}</p><p>${md(o.followA || '')}</p></div>` : ''}</details>`).join('') });
  if (arr(D.end).length) secs.push({ id: 'end', nav: UI.end, title: UI.end, html: blocks(D.end) });
  if (USED.size) secs.push({ id: 'terms', nav: UI.terms, title: UI.terms, html: `<p>${UI.termsLead}</p><div class="cards">${[...USED].map(t => `<button type="button" class="fc"><span class="a"><bdi>${esc(t)}</bdi></span><span class="b">${mdPlain(TERMS[t])}</span></button>`).join('')}</div>` });
  const title = D.n ? `${UI.lesson} ${D.n}: ${D.title || ''}` : D.title || '';
  document.title = title;
  SECS = secs.map(s => s.id); ST.total = SECS.length;
  const strip = t => String(t || '').replace(/^\s*\d+\s*[.)\-:]\s*/, '');
  NAV = {}; secs.forEach(s => NAV[s.id] = strip(s.nav));
  const link = x => x ? `<a href="${esc(x.href)}">${esc(x.label)}</a>` : '<span></span>';
  document.body.innerHTML = `<div class="bar"><div class="wrap">${D.home ? `<a class="home" href="${esc(D.home)}">${UI.home}</a>` : ''}<div class="track">${secs.map((s, i) => `<a class="stn" href="#${esc(s.id)}" data-s="${esc(s.id)}" title="${esc(strip(s.nav))}"><b>${i + 1}</b></a>`).join('')}</div><span class="xp" title="${UI.points}">&#9733; <b>${ST.pts}</b></span><button type="button" class="mode flow"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" d="M5 6h14M5 12h14M5 18h14"/></svg></button><button type="button" class="mode" aria-label="${UI.mode}" title="${UI.mode}"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M20.3 14.6A8.5 8.5 0 0 1 9.4 3.7a8.5 8.5 0 1 0 10.9 10.9z"/></svg></button></div></div><header class="hero"><div class="wrap">${D.n ? `<span class="n" aria-hidden="true">${D.n}</span>` : ''}${D.home ? `<a class="crumb" href="${esc(D.home)}">${esc(D.course || UI.home)}</a>` : ''}${D.ref ? `<a class="crumb" href="${esc(D.ref)}">${UI.ref}</a>` : ''}<h1>${mdPlain(D.title || '')}</h1>${D.lead ? `<p>${mdPlain(D.lead)}</p>` : ''}<ol class="route">${secs.map((s, i) => `<li><a href="#${esc(s.id)}" data-s="${esc(s.id)}"><b>${i + 1}</b><span>${mdPlain(strip(s.nav))}</span></a></li>`).join('')}</ol></div></header><main class="wrap">${D.checked ? '' : `<div class="note">${UI.unchecked}</div>`}${secs.map((s, i) => `<section id="${esc(s.id)}"><div class="sh"><span class="num">${i + 1}</span><h2>${mdPlain(strip(s.title))}</h2></div>${s.html}<div class="done">${i ? `<button type="button" class="bk" data-g="${esc(secs[i - 1].id)}">${UI.prev}</button>` : '<span></span>'}<button type="button" class="main" data-d="${esc(s.id)}"></button></div></section>`).join('')}<div class="finish" hidden><h2>${UI.finishT}</h2><p></p>${D.next ? `<a href="${esc(D.next.href)}">${esc(D.next.label)}</a>` : ''}</div><div class="next">${link(D.prev)}${link(D.next)}</div>${D.checked ? `<p class="chk">${UI.checked}: ${D.checked.lines}</p>` : ''}</main>`;
  all('.j').forEach(wireJourney); all('.pick:not(.fmap)').forEach(wirePick); all('.fmap').forEach(wireFuncs); all('.quiz').forEach(wireQuiz); all('.mt').forEach(wireMatch);
  all('.trace').forEach(wireTrace); all('.schema').forEach(wireSchema); all('.sqw').forEach(wireSeq); all('.try').forEach(wireTry); all('.cmd button').forEach(wireCmd); all('.exam').forEach(wireExam); all('.rehearse').forEach(wireRehearse);
  all('.fc').forEach(b => b.onclick = () => b.classList.toggle('flip'));
  wireTerms();
  // Finishing a section fills its station on the track; finishing the last one ends the lesson.
  all('.done .main').forEach(b => b.onclick = () => {
    const id = b.dataset.d, was = SECS.every(x => ST.done[x]), nx = SECS[SECS.indexOf(id) + 1];
    ST.done[id] = 1; saveState(); gain(10, 's:' + id); paint();
    const fin = !was && SECS.every(x => ST.done[x]);
    if (fin) celebrate();
    if (nx && (one() || !fin)) goSec(nx);
    else if (fin || !nx) { const f = document.querySelector('.finish'); if (!f.hidden) f.scrollIntoView({ block: 'center' }); }
  });
  all('.done .bk').forEach(b => b.onclick = () => goSec(b.dataset.g));
  // On the track and in the list of sections, a click opens that section.
  all('a[data-s]').forEach(a => a.onclick = e => { e.preventDefault(); goSec(a.dataset.s); });
  document.querySelector('.mode:not(.flow)').onclick = () => setMode(document.documentElement.dataset.mode == 'dark' ? 'light' : 'dark');
  document.querySelector('.flow').onclick = () => setFlow(one() ? 'all' : 'one');
  saveState();
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting && !one()) all('.stn').forEach(a => a.classList.toggle('cur', a.dataset.s == e.target.id)); }), { rootMargin: '-45% 0px -50% 0px' });
    all('main section').forEach(x => io.observe(x));
  }
  if (D.script) {
    try { new Function('$', 'all', 'mk', 'esc', 'press', 'DATA', 'UI', D.script)($, all, mk, esc, press, D, UI); }
    catch (e) { document.querySelector('main').prepend(mk('div', `${UI.scriptErr} ${esc(e.message)}`, 'note')); setTimeout(() => { throw e; }); }
  }
  // Open where the link points, else where the reader stopped last time, else the first section.
  let flow = 'one', want = ''; try { flow = localStorage['ep:flow'] || flow; } catch (e) {}
  if (location.hash.length > 1) { let t = null; try { t = $(decodeURIComponent(location.hash.slice(1))); } catch (e) {} t = t && t.closest('section'); if (t) want = t.id; }
  if (want) ST.at = want;
  setFlow(flow == 'all' ? 'all' : 'one', true);
  if (want && !one()) $(want).scrollIntoView();
}

// One card per lesson, with how far the reader got in it.
function lessonCards(course, items) {
  return `<div class="lcards">${items.map(l => {
    let o = null;
    for (const k of ['ep:' + (course || '') + ':' + l.n, 'ep::' + l.n]) { try { const v = JSON.parse(localStorage[k]); if (v && v.done) { o = v; break; } } catch (e) {} }
    const done = o ? Object.keys(o.done).length : 0, pct = o && o.total ? Math.min(100, Math.round(done / o.total * 100)) : 0;
    const body = `<span class="n">${l.n}</span><div><h3>${esc(l.name)}</h3>${l.day ? `<span class="day">${esc(l.day)}</span>` : ''}</div><span class="stt">${pct >= 100 ? UI.doneMark + ' &#9733; ' + o.pts : pct ? pct + '%' : l.href || l.i != null ? UI.begin : ''}</span><div class="pb"><i style="width:${pct}%"></i></div>`;
    return l.href ? `<a class="lc${pct >= 100 ? ' ok' : ''}" href="${esc(l.href)}">${body}</a>` : l.i != null ? `<a class="lc${pct >= 100 ? ' ok' : ''}" href="#" data-i="${l.i}">${body}</a>` : `<div class="lc">${body}</div>`;
  }).join('')}</div>`;
}

function renderIndex(D) {
  setup(D);
  document.title = D.title || UI.index;
  document.body.innerHTML = `<div class="bar"><div class="wrap"><div class="track"></div><button type="button" class="mode" aria-label="${UI.mode}" title="${UI.mode}"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M20.3 14.6A8.5 8.5 0 0 1 9.4 3.7a8.5 8.5 0 1 0 10.9 10.9z"/></svg></button></div></div><header class="hero"><div class="wrap"><h1>${mdPlain(D.title || UI.index)}</h1>${D.lead ? `<p>${mdPlain(D.lead)}</p>` : ''}</div></header><main class="wrap lessons">${D.refHref ? `<a class="lc refc" href="${esc(D.refHref)}"><span class="n">&#8981;</span><div><h3>${UI.ref}</h3><span class="day">${UI.refLead}</span></div></a>` : ''}${lessonCards(D.title, arr(D.lessons))}</main>`;
  document.querySelector('.mode').onclick = () => setMode(document.documentElement.dataset.mode == 'dark' ? 'light' : 'dark');
}

// Reference: everything from all lessons in one searchable page.
function renderRef(D) {
  setup(D);
  document.title = D.title || UI.ref;
  const at = x => x.at ? `<a class="rl" href="${esc(x.at.href)}">${esc(x.at.label)}</a>` : '';
  const item = (kind, head, body, x) => `<article class="ri" data-g="${kind}"><h3>${head}</h3>${body}${at(x)}</article>`;
  const list = l => arr(l).length ? arr(l).map(n => `<span class="chip">${esc(n)}</span>`).join(' ') : UI.none2;
  const G = [
    ['funcs', UI.refFuncs, arr(D.funcs).map(f => item('funcs', `<code>${esc(f.name)}</code>${f.layer ? ` <span class="pill">${esc(f.layer)}</span>` : ''}`, `<p><code>${esc(f.file)}</code> ${lineNo(f.n)}</p>${paras(f.job)}<p class="cl"><b>${UI.calls}</b> ${list(f.calls)}</p>`, f))],
    ['parts', UI.refParts, arr(D.parts).map(p => item('parts', `${esc(p.name)}${p.layer ? ` <span class="pill">${esc(p.layer)}</span>` : ''}`, `${p.file ? `<p><code>${esc(p.file)}</code></p>` : ''}${paras(p.job)}<p class="cl"><b>${UI.partTo}</b> ${list(p.to)}</p>${p.fails ? `<p><b>${UI.partFails}</b> ${md(arr(p.fails).join(' '))}</p>` : ''}`, p))],
    ['flows', UI.refFlows, arr(D.flows).map(f => item('flows', mdPlain(f.ask || f.title || ''), `<p>${mdPlain(f.title || '')}</p><p class="cl">${list(f.names)}</p>`, f))],
    ['why', UI.why, arr(D.why).map(w => item('why', md(w.q), `<h4>${UI.whyReason}</h4>${paras(w.reason)}<h4>${UI.whyHow}</h4>${paras(w.how)}<div class="lim"><h4>${UI.whyLimits}</h4>${paras(w.limits)}</div>`, w))],
    ['oral', UI.oral, arr(D.oral).map(o => item('oral', md(o.q), `${paras(o.a)}${o.followQ ? `<p><b>${UI.follow}</b> ${md(o.followQ)}</p><p>${md(o.followA || '')}</p>` : ''}`, o))],
    ['terms', UI.terms, Object.keys(D.terms || {}).map(t => item('terms', `<bdi>${esc(t)}</bdi>`, `<p>${mdPlain(D.terms[t])}</p>`, {}))]
  ].filter(g => g[2].length);
  document.body.innerHTML = `<div class="bar"><div class="wrap">${D.home ? `<a class="home" href="${esc(D.home)}">${UI.home}</a>` : ''}<div class="track"></div><button type="button" class="mode" aria-label="${UI.mode}" title="${UI.mode}"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M20.3 14.6A8.5 8.5 0 0 1 9.4 3.7a8.5 8.5 0 1 0 10.9 10.9z"/></svg></button></div></div><header class="hero"><div class="wrap">${D.home ? `<a class="crumb" href="${esc(D.home)}">${esc(D.course || UI.home)}</a>` : ''}<h1>${mdPlain(D.title || UI.ref)}</h1><p>${UI.refLead}</p><input type="text" class="rsearch" placeholder="${UI.search}" aria-label="${UI.search}"><div class="row rkinds"><button type="button" data-g="" aria-pressed="true">${UI.all}</button>${G.map(g => `<button type="button" data-g="${g[0]}" aria-pressed="false">${g[1]} ${g[2].length}</button>`).join('')}</div></div></header><main class="wrap">${G.map(g => `<section data-g="${g[0]}"><div class="sh"><h2>${g[1]}</h2></div><div class="rgrid">${g[2].join('')}</div></section>`).join('')}<p class="nohits" hidden>${UI.noHits}</p></main>`;
  document.querySelector('.mode').onclick = () => setMode(document.documentElement.dataset.mode == 'dark' ? 'light' : 'dark');
  const box = document.querySelector('.rsearch'), kinds = all('.rkinds button'); let kind = '';
  const run = () => {
    const q = box.value.trim().toLowerCase(); let n = 0;
    all('.ri').forEach(x => { const ok = (!kind || x.dataset.g == kind) && (!q || x.textContent.toLowerCase().includes(q)); x.hidden = !ok; if (ok) n++; });
    all('main section').forEach(s => s.hidden = !s.querySelector('.ri:not([hidden])'));
    document.querySelector('.nohits').hidden = n > 0;
  };
  box.oninput = run;
  kinds.forEach((b, i) => b.onclick = () => { kind = b.dataset.g; press(kinds, i); run(); });
  wireTerms();
}

// Player: used when the page was not built with a lesson inside it. The reader picks the .json files.
function player() {
  const KEY = 'explain-project:lessons';
  let S = { course: null, lessons: [] };
  try { const old = JSON.parse(localStorage[KEY]); if (old && Array.isArray(old.lessons)) S = old; } catch (e) {}
  const save = () => { try { localStorage[KEY] = JSON.stringify(S); } catch (e) {} };
  const num = name => +((String(name).match(/(\d+)/) || [0, 1e9])[1]);
  function list(msg) {
    const C = S.course || {};
    setup({ lang: C.lang, dir: C.dir, ui: C.ui, theme: C.theme });
    document.title = C.title || UI.playerTitle;
    document.body.className = '';
    document.body.innerHTML = `<div class="bar"><div class="wrap"><div class="track"></div><button type="button" class="mode" aria-label="${UI.mode}" title="${UI.mode}"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M20.3 14.6A8.5 8.5 0 0 1 9.4 3.7a8.5 8.5 0 1 0 10.9 10.9z"/></svg></button></div></div><header class="hero"><div class="wrap"><h1>${esc(C.title || UI.playerTitle)}</h1><p>${esc(C.lead || UI.playerLead)}</p></div></header><main class="wrap lessons"><div class="panel"><label class="f"><b>${UI.choose}</b><br><input type="file" id="pf" accept=".json,application/json" multiple></label><p class="fb" aria-live="polite">${msg || ''}</p>${S.lessons.length ? `<button type="button" id="pc">${UI.clear}</button>` : ''}</div>${lessonCards(C.title, S.lessons.map((l, i) => ({ n: i + 1, i, name: l.data.title || l.name })))}</main>`;
    document.querySelector('.mode').onclick = () => setMode(document.documentElement.dataset.mode == 'dark' ? 'light' : 'dark');
    $('pf').onchange = e => load([...e.target.files]);
    if ($('pc')) $('pc').onclick = () => { S = { course: null, lessons: [] }; save(); list(); };
    all('a[data-i]').forEach(a => a.onclick = e => { e.preventDefault(); open(+a.dataset.i); });
  }
  async function load(files) {
    const bad = [];
    for (const f of files) {
      try {
        const o = JSON.parse((await f.text()).replace(/^\uFEFF/, ''));
        if (o && Array.isArray(o.lessons)) S.course = o;
        else if (o && Array.isArray(o.sections)) { S.lessons = S.lessons.filter(l => l.name != f.name); S.lessons.push({ name: f.name, data: o }); }
        else bad.push(f.name);
      } catch (e) { bad.push(f.name); }
    }
    S.lessons.sort((a, b) => num(a.name) - num(b.name) || a.name.localeCompare(b.name));
    save(); list(bad.length ? UI.playerBad + ' ' + bad.map(esc).join(', ') : '');
  }
  function open(i) {
    const C = S.course || {}, L = S.lessons[i].data, bank = [];
    S.lessons.slice(0, i).forEach((l, k) => arr(l.data.oral).forEach(o => bank.push(Object.assign({ lesson: k + 1 }, o))));
    renderLesson(Object.assign({}, L, { n: i + 1, lang: C.lang, dir: C.dir, ui: C.ui, theme: C.theme, terms: Object.assign({}, C.terms, L.terms),
      names: [''].concat(S.lessons.map(l => l.data.title || l.name)), bank, course: C.title, home: '#' }));
    scrollTo(0, 0);
    all('a.home, a.crumb').forEach(h => h.onclick = e => { e.preventDefault(); list(); });
  }
  window.explainProjectLoad = load;
  list();
}

const D = window.LESSON;
try { if (!D) player(); else if (D.index) renderIndex(D); else if (D.ref === true) renderRef(D); else renderLesson(D); }
catch (e) {
  document.body.innerHTML = '<div style="font:18px/1.8 Tahoma,sans-serif;padding:24px;direction:ltr">This lesson could not be shown. Build it again, or send this message to whoever made it:<br><code>' + esc(e && e.message) + '</code></div>';
  setTimeout(() => { throw e; });
}
})();
