#!/usr/bin/env python3
# python build.py <folder that holds course.json>
# Checks every lesson against the real project files, then writes one self-contained HTML page per lesson.
# A lesson with any problem is not written. build.js does exactly the same with Node. Needs Python 3.8+, no packages.
import json, os, re, sys
from urllib.parse import quote

for stream in (sys.stdout, sys.stderr):
    try: stream.reconfigure(encoding='utf-8', errors='replace')
    except Exception: pass

KINDS = ['user', 'screen', 'mobile', 'api', 'route', 'guard', 'logic', 'code', 'data', 'file', 'ai', 'cloud', 'device', 'box']
TYPES = ['p', 'h', 'ul', 'tbl', 'key', 'warn', 'cx', 'free', 'code', 'cmd', 'html', 'journey', 'seq', 'pick', 'match', 'trace', 'tryit', 'schema', 'funcs', 'parts', 'exam', 'rehearsal']
RESERVED = ['design-qa', 'quiz', 'oral', 'end', 'terms']
CODE_KEYS = ['code', 'html', 'css', 'script', 'cmd', 'file', 'cssFile', 'htmlFile']
SECRET_FILE = re.compile(r'(^|/)(\.env(?!\.example)[^/]*|[^/]*\.(pem|key|keystore|jks|p12)|id_rsa[^/]*|(service-?account|credentials)[^/]*\.json)$', re.I)
# (pattern, group that holds the value, what to call it). The value itself is never printed.
SECRET_TEXT = [
    (re.compile(r'''(pass(?:word|wd)?|pwd|secret|api[_-]?key|access[_-]?key|private[_-]?key|token)["']?\s*(?:=>|[:=])\s*["']([^"'\s$<{}|]{4,})["']''', re.I), 2, 1),
    (re.compile(r'''(password|pwd)=([^;"'\s$<{}&\[(@:?]{3,})(?=[;"'&\s]|$)''', re.I), 2, 1),
    (re.compile(r'''://[^/\s:@"']+:([^/\s:@"'$<{}]{3,})@'''), 1, 'a URL with user:password'),
    (re.compile(r'(sk-[A-Za-z0-9_-]{20,}|AIza[0-9A-Za-z_-]{30,}|gh[pousr]_[A-Za-z0-9]{30,}|eyJ[A-Za-z0-9_-]{15,}\.eyJ[A-Za-z0-9_-]{10,}|-----BEGIN [A-Z ]*PRIVATE KEY-----)'), 1, 'an API key or token'),
]
HARMLESS = re.compile(r'(required|hashed|string|password|passwd|text|hidden|nullable|confirmed|bearer|null|none|true|false|token|secret|changeme|example|test|your[_-].*|x{3,}|\*+|\.+)', re.I)
PROPERTY = re.compile(r'[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z_][A-Za-z0-9_]*)+')
# Also not secrets: a version range ("^9.0.2" beside a package whose name ends in token or pass), and plain words joined by - or _ ("wrong-password", "API_KEY").
VERSION = re.compile(r'(?:[\^~<>=]+\s*)?v?\d+\.\d+(?:\.[\dx*]+)*(?:[-+.][0-9A-Za-z.]+)*')
WORDS = re.compile(r'[A-Za-z]+(?:[-_][A-Za-z]+)+')
TERM = re.compile(r'\[\[([^\]]+)\]\]')


_quiet = False

def say(msg):
    """Prints a line. If the reader of the output went away (as with `| head`), the build still finishes."""
    global _quiet
    if _quiet:
        return
    try:
        sys.stdout.write(msg + '\n')
        sys.stdout.flush()
    except (BrokenPipeError, OSError):
        _quiet = True
        try: os.dup2(os.open(os.devnull, os.O_WRONLY), sys.stdout.fileno())
        except Exception: pass


def arr(x):
    return [] if x is None else x if isinstance(x, list) else [x]

def norm(s):
    return re.sub(r'\s+', ' ', str(s)).strip()

def is_int(x, lo, hi):
    return isinstance(x, (int, float)) and not isinstance(x, bool) and x == int(x) and lo <= x < hi

def flag(ctx, msg):
    if msg not in ctx['seen']:
        ctx['seen'].add(msg)
        ctx['bad'].append(msg)

def fail(msg):
    sys.stderr.write(msg + '\n')
    sys.exit(1)

def read_text(f):
    """Reads text whatever its encoding: UTF-8 with or without a mark, UTF-16 (PowerShell, SQL Server scripts), else Windows-1256."""
    with open(f, 'rb') as h:
        b = h.read()
    if b[:2] == b'\xff\xfe':
        return b[2:].decode('utf-16-le', errors='replace')
    if b[:2] == b'\xfe\xff':
        return b[2:].decode('utf-16-be', errors='replace')
    try:
        t = b.decode('utf-8')
    except UnicodeDecodeError:
        return b.decode('cp1256', errors='replace')
    return t[1:] if t.startswith('\ufeff') else t

def read_json(f):
    return json.loads(read_text(f))


src = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else '.')
assets = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets')
if not os.path.exists(os.path.join(src, 'course.json')):
    fail('No course.json in ' + src)
try:
    C = read_json(os.path.join(src, 'course.json'))
except ValueError as e:
    fail('course.json is not valid JSON: ' + str(e))
if not isinstance(C, dict) or not isinstance(C.get('lessons'), list) or not C['lessons']:
    fail('course.json needs a "lessons" list')
_theme = C.get('theme')
if isinstance(_theme, dict) and _theme.get('brand') is not None and not (isinstance(_theme['brand'], str) and re.match(r'^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$', _theme['brand'])):
    fail('course.json: "theme.brand" must be a colour written like "#0B5ED7"')
root = os.path.abspath(os.path.join(src, C.get('root') or '.'))
out = os.path.abspath(os.path.join(src, C.get('out') or '..'))
if not os.path.exists(root):
    fail('Project root not found: ' + root)
TPL = read_text(os.path.join(assets, 'lesson.html'))
lang = C.get('lang') or 'ar'
direction = C.get('dir') or ('rtl' if re.match(r'(ar|he|fa|ur)', lang) else 'ltr')
ALL = read_json(os.path.join(assets, 'ui.json'))
UI = dict(ALL.get(lang) or ALL['en'])
UI.update(C.get('ui') or {})

# ---- checking code against the project ----
cache = {}

def file_info(f, ctx):
    f = str(f).replace('\\', '/')
    if f not in cache:
        p = os.path.abspath(os.path.join(root, f))
        if SECRET_FILE.search(f):
            cache[f] = {'err': 'SECRET FILE, do not show ' + f}
        elif p != root and not p.startswith(root + os.sep):
            cache[f] = {'err': 'OUTSIDE the project: ' + f}
        elif not os.path.exists(p):
            cache[f] = {'err': 'MISSING ' + f}
        elif os.path.isdir(p):
            cache[f] = {'T': '', 'L': []}
        else:
            t = read_text(p)
            cache[f] = {'T': norm(t), 'L': [norm(x) for x in t.split('\n')]}
    if 'err' in cache[f]:
        flag(ctx, cache[f]['err'])
    return cache[f]

def check_code(f, code, start, ctx):
    """Every line of `code` must exist in file f, ignoring whitespace. "..." marks omitted code. Returns the line number of the first piece."""
    info = file_info(f, ctx)
    if 'err' in info:
        return 0
    first = 0
    for piece in re.split(r'\n|\.\.\.', str(code)):
        x = norm(piece)
        if len(x) < 4:
            continue
        ctx['checked'] += 1
        if x not in info['T']:
            flag(ctx, 'NOTIN %s :: %s' % (f, x))
            continue
        if not first:
            hits = [k for k, l in enumerate(info['L']) if x in l]
            later = [k for k in hits if k >= start]
            if later: first = later[0] + 1
            elif hits: first = hits[0] + 1
    return first

def has_word(f, word, what, ctx):
    """A table or column name must appear in the schema file as a whole word (letter case ignored)."""
    info = file_info(f, ctx)
    if 'err' in info:
        return
    ctx['checked'] += 1
    if 'low' not in info:
        info['low'] = info['T'].lower()
    if not re.search('(^|[^a-z0-9_])' + re.escape(str(word).lower()) + '($|[^a-z0-9_])', info['low']):
        flag(ctx, 'NOTIN %s :: %s' % (f, what))

def code_lines(b, ctx, file):
    if not isinstance(b.get('lines'), list):
        return flag(ctx, '%s needs "lines": [["code","explanation"], ...]' % b['t'])
    start = 0
    for l in b['lines']:
        if not isinstance(l, list) or not l or not isinstance(l[0], str):
            flag(ctx, '%s: every line must be ["code","explanation"]' % b['t'])
            continue
        del l[2:]
        if len(l) < 2:
            l.append('')
        if not file:
            continue
        n = check_code(file, l[0], start, ctx)
        if n:
            l.append(n)
            start = n

def c_cx(b, ctx):
    if not isinstance(b.get('file'), str):
        return flag(ctx, 'cx needs "file"')
    code_lines(b, ctx, b['file'])

def c_free(b, ctx):
    code_lines(b, ctx, None)

def c_code(b, ctx):
    if not isinstance(b.get('code'), str):
        return flag(ctx, 'code needs "code"')
    if b.get('file'):
        n = check_code(b['file'], b['code'], 0, ctx)
        if n: b['n'] = n

def c_tbl(b, ctx):
    if not isinstance(b.get('head'), list) or not isinstance(b.get('rows'), list) or any(not isinstance(r, list) for r in b['rows']):
        return flag(ctx, 'tbl needs "head" and "rows" (a list of lists)')
    for col in arr(b.get('files')):
        for r in b['rows']:
            if isinstance(col, int) and 0 <= col < len(r) and isinstance(r[col], str):
                file_info(r[col], ctx)

def c_journey(b, ctx):
    nodes = arr(b.get('nodes'))
    sc = b.get('scenarios') if isinstance(b.get('scenarios'), dict) else {}
    if len(nodes) < 2 or len(nodes) > 5 or any(not isinstance(n, list) for n in nodes):
        flag(ctx, 'journey needs 2 to 5 "nodes", each ["name","detail"]')
    for n in nodes:
        if isinstance(n, list) and len(n) > 2 and n[2] is not None and n[2] not in KINDS:
            flag(ctx, 'journey station "%s": unknown picture "%s". Use one of: %s, or leave it out' % (n[0], n[2], ', '.join(KINDS)))
    if not sc:
        return flag(ctx, 'journey needs "scenarios": {"name": [steps]}')
    for name, steps in sc.items():
        if not isinstance(steps, list) or not steps:
            flag(ctx, 'journey "%s": no steps' % name)
            continue
        for i, s in enumerate(steps):
            if not isinstance(s, dict) or not is_int(s.get('at'), 0, len(nodes)) or not s.get('title'):
                flag(ctx, 'journey "%s" step %d: needs "at" (a station number from 0) and "title"' % (name, i + 1))
                continue
            if not s.get('file'):
                continue
            raw = str(s['file']).startswith('!')
            if raw: s['file'] = str(s['file'])[1:]
            file_info(s['file'], ctx)
            if s.get('code') and not raw:
                n = check_code(s['file'], s['code'], 0, ctx)
                if n: s['n'] = n

def c_seq(b, ctx):
    n = len(arr(b.get('actors')))
    if n < 2 or n > 5:
        flag(ctx, 'seq needs 2 to 5 "actors"')
    for i, m in enumerate(arr(b.get('msgs'))):
        if not isinstance(m, dict) or not is_int(m.get('from'), 0, n) or not is_int(m.get('to'), 0, n) or not m.get('text'):
            flag(ctx, 'seq message %d: needs "from", "to" (actor numbers from 0) and "text"' % (i + 1))
    if not arr(b.get('msgs')):
        flag(ctx, 'seq needs "msgs"')

def c_pick(b, ctx):
    if not isinstance(b.get('items'), list) or not b['items']:
        return flag(ctx, 'pick needs "items": [["label","title",content], ...]')
    for it in b['items']:
        if not isinstance(it, list) or not it or not isinstance(it[0], str):
            flag(ctx, 'pick: every item must be ["label","title",content]')
            continue
        if len(it) > 2 and not isinstance(it[2], str):
            walk(it[2], ctx)

def c_match(b, ctx):
    opts = arr(b.get('options'))
    if len(opts) < 2 or not isinstance(b.get('items'), list) or not b['items']:
        return flag(ctx, 'match needs "options" and "items": [["thing","right option"], ...]')
    for it in b['items']:
        if not isinstance(it, list) or len(it) < 2 or it[1] not in opts:
            flag(ctx, 'match: the answer of %s is not one of "options"' % json.dumps(it[0] if isinstance(it, list) and it else it, ensure_ascii=False))

def c_trace(b, ctx):
    n = len(arr(b.get('cols')))
    if not n or not isinstance(b.get('rows'), list) or not b['rows']:
        return flag(ctx, 'trace needs "cols" and "rows"')
    for i, r in enumerate(b['rows']):
        if not isinstance(r, list) or len(r) != n:
            flag(ctx, 'trace row %d: must have %d cells, one per column' % (i + 1, n))

def c_tryit(b, ctx):
    if not isinstance(b.get('html'), str):
        return flag(ctx, 'tryit needs "html"')
    if b.get('htmlFile'):
        check_code(b['htmlFile'], b['html'], 0, ctx)
    if b.get('cssFile') and isinstance(b.get('css'), str):
        check_code(b['cssFile'], b['css'], 0, ctx)

def c_funcs(b, ctx):
    if not isinstance(b.get('items'), list) or not b['items']:
        return flag(ctx, 'funcs needs "items": [{"name","file","sig","job","calls":[...]}]')
    for f in b['items']:
        if not isinstance(f, dict) or not isinstance(f.get('name'), str) or not isinstance(f.get('file'), str) or not isinstance(f.get('sig'), str) or not f.get('job'):
            flag(ctx, 'funcs: every item needs "name", "file", "sig" (its definition line) and "job"')
            continue
        n = check_code(f['file'], f['sig'], 0, ctx)
        if n: f['n'] = n
        else: f.pop('n', None)
        info = file_info(f['file'], ctx)
        if 'err' not in info:
            for c in arr(f.get('calls')):
                ctx['checked'] += 1
                if norm(c) not in info['T']:
                    flag(ctx, 'NOTIN %s :: a call to %s' % (f['file'], c))

def c_parts(b, ctx):
    if not isinstance(b.get('items'), list) or not b['items']:
        return flag(ctx, 'parts needs "items": [{"name","job","to":[...]}]')
    for p in b['items']:
        if not isinstance(p, dict) or not isinstance(p.get('name'), str) or not p.get('job'):
            flag(ctx, 'parts: every item needs "name" and "job"')
            continue
        if p.get('file'):
            file_info(p['file'], ctx)

def c_schema(b, ctx):
    if not isinstance(b.get('tables'), list) or not b['tables']:
        return flag(ctx, 'schema needs "tables": [{"name", "cols": [["column","type","PK, FK, constraints","table.column it points to"]]}]')
    names = [t.get('name') if isinstance(t, dict) else None for t in b['tables']]
    for t in b['tables']:
        if not isinstance(t, dict) or not isinstance(t.get('name'), str) or not isinstance(t.get('cols'), list) or any(not isinstance(c, list) or not c or not isinstance(c[0], str) for c in t['cols']):
            flag(ctx, 'schema: every table needs "name" and "cols"')
            continue
        f = t.get('file') or b.get('file')
        if f:
            base = str(f).replace('\\', '/').split('/')[-1]
            if t['name'] != base and t['name'] != re.sub(r'\.[^.]*$', '', base):
                has_word(f, t['name'], 'table ' + t['name'], ctx)
            for c in t['cols']:
                has_word(f, c[0], 'column %s.%s' % (t['name'], c[0]), ctx)
        for c in t['cols']:
            if len(c) > 3 and c[3] is not None and str(c[3]).split('.')[0] not in names:
                flag(ctx, 'schema: %s.%s points to a table that is not in this block: %s' % (t['name'], c[0], c[3]))
    for i, r in enumerate(arr(b.get('rels'))):
        if not isinstance(r, dict) or str(r.get('from')).split('.')[0] not in names or str(r.get('to')).split('.')[0] not in names:
            flag(ctx, 'schema relation %d: "from" and "to" must be table.column of tables in this block' % (i + 1))

def c_exam(b, ctx):
    ctx['exam'] = True

def c_rehearsal(b, ctx):
    ok = isinstance(b.get('slides'), list) and all(isinstance(s, dict) and s.get('title') and isinstance(s.get('minutes'), (int, float)) and not isinstance(s.get('minutes'), bool) and s['minutes'] > 0 for s in b['slides'])
    if not ok:
        flag(ctx, 'rehearsal needs "slides": [{"title","minutes","say","show"}]')

CHECK = {'cx': c_cx, 'free': c_free, 'code': c_code, 'tbl': c_tbl, 'journey': c_journey, 'seq': c_seq, 'pick': c_pick, 'match': c_match, 'trace': c_trace, 'tryit': c_tryit, 'funcs': c_funcs, 'parts': c_parts, 'schema': c_schema, 'exam': c_exam, 'rehearsal': c_rehearsal}

def walk(blocks, ctx):
    for b in arr(blocks):
        if isinstance(b, str):
            continue
        if not isinstance(b, dict) or b.get('t') not in TYPES:
            flag(ctx, 'UNKNOWN block type: ' + json.dumps(b.get('t') if isinstance(b, dict) else b, ensure_ascii=False))
            continue
        if b['t'] in CHECK:
            CHECK[b['t']](b, ctx)

def check_lesson(L, ctx):
    if not isinstance(L, dict) or not isinstance(L.get('sections'), list) or not L['sections']:
        return flag(ctx, 'the lesson needs a "sections" list')
    ids = set()
    for i, s in enumerate(L['sections']):
        if not isinstance(s, dict):
            flag(ctx, 'section %d is not an object' % (i + 1))
            continue
        sid = s.get('id')
        if not isinstance(sid, str) or not re.fullmatch(r'[A-Za-z][A-Za-z0-9_-]*', sid):
            flag(ctx, 'section %d: "id" must be a short Latin word' % (i + 1))
        elif sid in RESERVED or sid in ids:
            flag(ctx, 'section id is reserved or repeated: ' + sid)
        ids.add(sid if isinstance(sid, str) else None)
        if not s.get('title'):
            flag(ctx, 'section %d: needs "title"' % (i + 1))
        walk(s.get('blocks'), ctx)
    walk(L.get('end'), ctx)
    for i, q in enumerate(arr(L.get('quiz'))):
        if not isinstance(q, dict) or not q.get('q') or not isinstance(q.get('options'), list) or not is_int(q.get('answer'), 0, len(q['options'])):
            flag(ctx, 'quiz %d: needs "q", "options" and "answer" (the number of the right option, from 0)' % (i + 1))
    for i, o in enumerate(arr(L.get('oral'))):
        if not isinstance(o, dict) or not o.get('q') or not arr(o.get('a')):
            flag(ctx, 'oral %d: needs "q" and "a"' % (i + 1))
    for i, w in enumerate(arr(L.get('why'))):
        if not isinstance(w, dict) or not w.get('q') or not arr(w.get('reason')) or not arr(w.get('how')) or not arr(w.get('limits')):
            flag(ctx, 'why %d: needs "q", "reason", "how" and "limits"' % (i + 1))
            continue
        if w.get('file'):
            file_info(w['file'], ctx)
            if w.get('code'):
                n = check_code(w['file'], w['code'], 0, ctx)
                if n: w['n'] = n
                else: w.pop('n', None)

def each_string(node, is_code, fn):
    """Calls fn(text, is_code) for every string in the lesson."""
    if isinstance(node, str):
        fn(node, is_code)
    elif isinstance(node, list):
        for v in node:
            each_string(v, is_code, fn)
    elif isinstance(node, dict):
        for k, v in node.items():
            if k == 'lines' and isinstance(v, list):
                for l in v:
                    if isinstance(l, list):
                        if len(l) > 0 and isinstance(l[0], str): fn(l[0], True)
                        if len(l) > 1 and isinstance(l[1], str): fn(l[1], is_code)
            else:
                each_string(v, is_code or k in CODE_KEYS, fn)

def scan_text(L, terms, ctx):
    def look(s, is_code):
        if not is_code:
            for m in TERM.finditer(s):
                if terms.get(m.group(1)) is None:
                    flag(ctx, 'TERM [[%s]] has no definition in "terms"' % m.group(1))
        for kind, (pattern, group, what) in enumerate(SECRET_TEXT):
            for m in pattern.finditer(s):
                value = m.group(group)
                if not value.isascii() or HARMLESS.fullmatch(value) or PROPERTY.fullmatch(value) or VERSION.fullmatch(value) or (kind == 0 and WORDS.fullmatch(value)):
                    continue
                flag(ctx, 'SECRET: the lesson shows what looks like a real secret (%s). Replace the value with ... and build again' % (m.group(what) if isinstance(what, int) else what))
    each_string(L, False, look)

# ---- writing pages ----
def esc_html(s):
    return str(s).replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;').replace('"', '&quot;')

def safe(s):
    return re.sub(r'\s+', ' ', re.sub(r'[\\/:*?"<>|#%]', ' ', str(s))).strip()

def encode_uri(s):
    return quote(s, safe=";,/?:@&=+$-_.!~*'()#")

def page(title, data):
    body = json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c')
    return TPL.replace('<html lang="ar" dir="rtl">', '<html lang="%s" dir="%s">' % (esc_html(lang), direction), 1).replace('__TITLE__', esc_html(title), 1).replace('/*__LESSON__*/null', body, 1)

def write(name, text):
    with open(os.path.join(out, name), 'w', encoding='utf-8', newline='') as h:
        h.write(text)

lessons = C['lessons']
names = [''] + [str((l.get('name') if isinstance(l, dict) else '') or '') for l in lessons]

def src_file(n):
    l = lessons[n - 1]
    return os.path.join(src, (l.get('file') if isinstance(l, dict) else None) or 'l%d.json' % n)

def has(n):
    return 1 <= n < len(names) and os.path.exists(src_file(n))

def out_name(n):
    return '%s %02d - %s.html' % (UI['lesson'], n, safe(names[n]))

def link(n):
    return {'href': encode_uri(out_name(n)), 'label': '%s %d: %s' % (UI['lesson'], n, names[n])} if has(n) else None

index_name = safe(UI['index']) + '.html'
os.makedirs(out, exist_ok=True)
bank, written, failed = [], set(), 0
# Everything the reference page lists, gathered from the lessons that were written.
def pick(o, keys):
    return {k: o[k] for k in keys if o.get(k) is not None}

REF = {'funcs': [], 'parts': [], 'flows': [], 'why': [], 'oral': []}
ref_terms = dict(C.get('terms') or {})
ref_name = safe(UI['ref']) + '.html'
for n in range(1, len(names)):
    if not has(n):
        continue
    ctx = {'bad': [], 'seen': set(), 'checked': 0, 'exam': False}
    L = None
    try:
        L = read_json(src_file(n))
    except ValueError as e:
        flag(ctx, 'not valid JSON: ' + str(e))
    terms = dict(C.get('terms') or {})
    if isinstance(L, dict):
        terms.update(L.get('terms') or {})
    if L is not None:
        check_lesson(L, ctx)
        scan_text(L, terms, ctx)
    if ctx['bad']:
        failed = 1
        say('lesson %d: NOT WRITTEN, %d problem(s)\n  %s' % (n, len(ctx['bad']), '\n  '.join(ctx['bad'])))
    else:
        D = {'n': n, 'title': L.get('title') or names[n], 'lead': L.get('lead'), 'lang': lang, 'dir': direction, 'ui': C.get('ui'), 'theme': C.get('theme'), 'terms': terms,
             'course': C.get('title'), 'home': encode_uri(index_name), 'ref': encode_uri(ref_name), 'prev': link(n - 1), 'next': link(n + 1), 'sections': L['sections'], 'why': L.get('why'), 'quiz': L.get('quiz'), 'oral': L.get('oral'),
             'end': L.get('end'), 'script': L.get('script'), 'names': names, 'bank': list(bank) if ctx['exam'] else None, 'checked': {'lines': ctx['checked']}}
        D = {k: v for k, v in D.items() if v is not None}
        write(out_name(n), page('%s %d: %s' % (UI['lesson'], n, names[n]), D))
        written.add(n)
        here = {'href': encode_uri(out_name(n)), 'label': '%s %d: %s' % (UI['lesson'], n, names[n])}
        for s in L['sections']:
            for b in arr(s.get('blocks')):
                if not isinstance(b, dict):
                    continue
                at = {'href': here['href'] + '#' + s['id'], 'label': here['label']}
                if b.get('t') == 'funcs':
                    for f in b['items']:
                        item = pick(f, ['name', 'layer', 'file', 'n', 'job', 'calls']); item['at'] = at; REF['funcs'].append(item)
                if b.get('t') == 'parts':
                    for p in b['items']:
                        item = pick(p, ['name', 'layer', 'file', 'job', 'to', 'fails']); item['at'] = at; REF['parts'].append(item)
                if b.get('t') == 'journey':
                    item = pick({'title': s.get('title'), 'ask': b.get('ask'), 'names': list(b['scenarios'].keys())}, ['title', 'ask', 'names']); item['at'] = at; REF['flows'].append(item)
        for w in arr(L.get('why')):
            item = pick(w, ['q', 'reason', 'how', 'limits', 'file']); item['at'] = {'href': here['href'] + '#design-qa', 'label': here['label']}; REF['why'].append(item)
        for o in arr(L.get('oral')):
            item = pick(o, ['q', 'a', 'followQ', 'followA']); item['at'] = {'href': here['href'] + '#oral', 'label': here['label']}; REF['oral'].append(item)
        ref_terms.update(L.get('terms') or {})
        say('lesson %d: %d code lines checked, ok -> %s' % (n, ctx['checked'], out_name(n)))
    if isinstance(L, dict):
        for o in arr(L.get('oral')):
            if isinstance(o, dict):
                item = {'lesson': n}
                item.update(o)
                bank.append(item)
        for w in arr(L.get('why')):
            if isinstance(w, dict) and w.get('q'):
                bank.append({'lesson': n, 'q': w['q'], 'a': arr(w.get('reason')) + arr(w.get('how')), 'followQ': UI['whyLimitsQ'], 'followA': ' '.join(str(x) for x in arr(w.get('limits')))})
if written:
    R = {'ref': True, 'title': UI['ref'], 'course': C.get('title'), 'lang': lang, 'dir': direction, 'ui': C.get('ui'), 'theme': C.get('theme'), 'terms': ref_terms, 'home': encode_uri(index_name),
         'funcs': REF['funcs'], 'parts': REF['parts'], 'flows': REF['flows'], 'why': REF['why'], 'oral': REF['oral']}
    write(ref_name, page(UI['ref'], {k: v for k, v in R.items() if v is not None}))
index = {'index': True, 'title': C.get('title') or UI['index'], 'lead': C.get('lead'), 'lang': lang, 'dir': direction, 'ui': C.get('ui'), 'theme': C.get('theme'), 'refHref': encode_uri(ref_name) if written else None,
         'lessons': [{'n': i + 1, 'name': names[i + 1], 'day': (l.get('day') if isinstance(l, dict) else '') or '', 'href': encode_uri(out_name(i + 1)) if (i + 1) in written else None} for i, l in enumerate(lessons)]}
index = {k: v for k, v in index.items() if v is not None}
write(index_name, page(C.get('title') or UI['index'], index))
say('output: ' + out)
if failed:
    say('Fix the lines above and build again. A lesson with a problem is never written.')
sys.exit(failed)
