#!/usr/bin/env node
// node test.js <folder with built html> [screenshots folder] [name filter]
// Opens every lesson in headless Chrome or Edge, at a wide and a phone size, uses every control in the whole-page view,
// walks the one-section view from first to last, and reports
// JavaScript errors, sideways overflow, "undefined"/"NaN" text and wrong quiz grading. Needs Node 22 or newer.
'use strict';
const { spawn } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path'), { pathToFileURL } = require('url');
if (typeof WebSocket === 'undefined') { console.error('Needs Node 22 or newer (found ' + process.version + ')'); process.exit(2); }

const dir = path.resolve(process.argv[2] || '.'), shots = process.argv[3], filter = process.argv[4] || '';
const wait = ms => new Promise(r => setTimeout(r, ms));
const files = fs.readdirSync(dir).filter(f => f.endsWith('.html') && f.includes(filter)).sort();
const E = process.env;
const bin = [E.CHROME_PATH,
  ...[E.ProgramFiles, E['ProgramFiles(x86)'], E.LOCALAPPDATA].filter(Boolean).flatMap(p => [p + '/Google/Chrome/Application/chrome.exe', p + '/Microsoft/Edge/Application/msedge.exe']),
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge'].find(p => p && fs.existsSync(p));
if (!bin) { console.error('Chrome or Edge not found. Set CHROME_PATH.'); process.exit(2); }
if (!files.length) { console.error('No html files in ' + dir); process.exit(2); }
if (shots) fs.mkdirSync(shots, { recursive: true });

// Runs inside the page.
const probe = `(() => {
  const P = [], V = (s, r = document) => [...r.querySelectorAll(s)];
  const over = () => document.documentElement.scrollWidth > innerWidth;
  const junk = () => /undefined|NaN|\\[object/.test(V('main *').filter(x => !x.children.length && !x.closest('pre,code,textarea')).map(x => x.textContent).join(' '));
  const chk = w => { if (over()) P.push('horizontal overflow: ' + w); if (junk()) P.push('undefined/NaN text: ' + w); };
  let steps = 0; chk('on load');
  V('.j').forEach((r, n) => {
    const L = V('.scn button', r);
    (L.length ? L : [null]).forEach(b => {
      if (b) b.click();
      V('.node', r).forEach(x => x.click());
      for (let g = 0; g < 200; g++) { steps++; chk('journey ' + (n + 1) + ' step ' + r.querySelector('.ct').textContent); const x = r.querySelector('.nx'); if (x.disabled) break; x.click(); }
    });
  });
  const T = V('.pick .tree button'); T.forEach(b => { b.click(); chk('explorer ' + b.textContent); });
  const Q = (window.LESSON && window.LESSON.quiz) || [];
  V('.quiz').forEach(r => Q.forEach((q, i) => {
    V('.opts button', r).forEach((x, m) => { x.click(); if ((x.className == 'good') != (m == q.answer)) P.push('quiz ' + (i + 1) + ' grading'); });
    r.querySelector('.nq').click();
  }));
  V('details').forEach(d => d.open = true);
  const terms = V('.term'); terms.forEach(b => { b.click(); const t = document.querySelector('.tip'); if (!t || t.hidden || /undefined/.test(t.textContent)) P.push('term ' + b.textContent); b.click(); });
  V('main button').filter(b => !b.closest('.j,.cmd,.pick,.rehearse,.quiz') && !b.classList.contains('term')).forEach(b => { if (b.isConnected && !b.disabled) b.click(); });
  V('.mrow').forEach(r => { if (!r.querySelector('.good')) P.push('match row has no right answer: ' + r.querySelector('code').textContent); });
  V('.try textarea').forEach(x => { x.value += ' '; x.dispatchEvent(new Event('input', { bubbles: true })); });
  V('select').forEach(x => [...x.options].forEach(o => { x.value = o.value; ['input', 'change'].forEach(t => x.dispatchEvent(new Event(t, { bubbles: true }))); }));
  chk('after using every control');
  const flow = document.querySelector('.flow');
  if (flow) {
    flow.click();
    const S = V('main section'), first = document.querySelector('.stn');
    if (first) first.click();
    S.forEach((x, n) => {
      const on = V('main section.show');
      if (on.length != 1 || on[0] != x) P.push('one-section view: section ' + (n + 1) + ' is not the one shown');
      if (!x.offsetParent) P.push('one-section view: section ' + (n + 1) + ' is hidden');
      chk('section ' + (n + 1) + ' alone');
      const b = x.querySelector('.done .main'); if (b) b.click();
    });
    if (S.length > 1) { const b = S[S.length - 1].querySelector('.done .bk'); if (b) { b.click(); if (V('main section.show')[0] != S[S.length - 2]) P.push('one-section view: Back does not go to the section before'); } }
  }
  return JSON.stringify({ P: [...new Set(P)], info: steps + ' journey steps, ' + T.length + ' explorer items, ' + Q.length + ' quiz questions, ' + terms.length + ' terms' + (document.querySelector('main > .note') ? ', NOT CHECKED against the project' : '') });
})()`;

async function run(name, W, H) {
  let bad = 0;
  const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'lesson-test-'));
  const extra = (E.CHROME_ARGS || '').split(' ').filter(Boolean);
  const c = spawn(bin, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + prof, '--no-first-run', ...extra, 'about:blank'], { stdio: 'ignore' });
  try {
    let port;
    for (let k = 0; k < 75 && !port; k++) { await wait(200); try { port = fs.readFileSync(path.join(prof, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch (e) {} }
    if (!port) throw Error('browser did not start');
    const p = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x => x.type == 'page');
    const ws = new WebSocket(p.webSocketDebuggerUrl);
    await new Promise(r => ws.onopen = r);
    let id = 0, errs = [], loaded; const cb = {};
    ws.onmessage = e => {
      const m = JSON.parse(e.data);
      if (m.id) cb[m.id](m.result);
      else if (m.method == 'Runtime.exceptionThrown') errs.push('JS error: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).slice(0, 300));
      else if (m.method == 'Page.loadEventFired') loaded?.();
    };
    const send = (method, params = {}) => new Promise(r => { cb[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
    const ev = async x => { const r = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) errs.push('test error: ' + r.exceptionDetails.exception?.description?.slice(0, 300)); return r.result?.value; };
    await send('Runtime.enable'); await send('Page.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: name == 'phone' });
    for (const f of files) {
      errs = [];
      const l = new Promise(r => loaded = r);
      await send('Page.navigate', { url: pathToFileURL(path.join(dir, f)).href });
      await Promise.race([l, wait(10000)]); await wait(300);
      // A lesson opens one section at a time. Check and photograph the whole page; the one-section view is walked at the end.
      await ev(`(() => { const f = document.querySelector('.flow'); if (f && document.body.classList.contains('one')) f.click(); })()`); await wait(200);
      if (shots) {
        const h = Math.min(await ev('document.documentElement.scrollHeight'), 16000);
        fs.writeFileSync(path.join(shots, `${name}-${(f.match(/\d+/) || ['index'])[0]}.png`), Buffer.from((await send('Page.captureScreenshot', { captureBeyondViewport: true, clip: { x: 0, y: 0, width: W, height: h, scale: .5 } })).data, 'base64'));
      }
      const r = JSON.parse(await ev(probe) || '{"P":["probe failed"],"info":""}'), P = [...errs, ...r.P];
      bad += P.length;
      console.log(`${P.length ? 'FAIL' : 'ok  '} ${name} ${f}  (${r.info})${P.map(x => '\n     ' + x).join('')}`);
    }
  } finally {
    c.kill(); await wait(500);
    try { fs.rmSync(prof, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch (e) {}
  }
  return bad;
}

(async () => {
  const r = await Promise.all([run('wide', 1100, 900), run('phone', 390, 850)]);
  console.log(r[0] + r[1] ? `${r[0] + r[1]} problem(s)` : 'all pages pass');
  process.exit(r[0] + r[1] ? 1 : 0);
})().catch(e => { console.error(e.message); process.exit(2); });
