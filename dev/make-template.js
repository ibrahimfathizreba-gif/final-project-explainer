// node dev/make-template.js
// Rebuilds assets/lesson.html from dev/base.css, dev/engine.js, dev/fonts.json and assets/ui.json.
// Run it after editing any of those. The build scripts only fill this template in.
'use strict';
const fs = require('fs'), path = require('path');
const dev = __dirname, assets = path.join(dev, '..', 'assets');
const read = (dir, f) => fs.readFileSync(path.join(dir, f), 'utf8');

const fonts = JSON.parse(read(dev, 'fonts.json'));
const css = read(dev, 'base.css').replace('@@HEAD@@', () => fonts.head).replace('@@BODY@@', () => fonts.body);
const ui = JSON.stringify(JSON.parse(read(assets, 'ui.json')));
const engine = read(dev, 'engine.js').replace('/*__UI__*/{}', () => ui);

const html = '<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>__TITLE__</title><style>' + css +
  '</style></head><body><noscript><div style="font:18px/1.9 Tahoma,sans-serif;padding:24px"><p dir="rtl">هذا الدرس يحتاج متصفحا كاملا. افتح الملف بمتصفح Chrome أو Safari أو Edge أو Firefox: اضغط على الملف مطولا، اختر «فتح بواسطة»، ثم اختر المتصفح.</p><p dir="ltr">This lesson needs a full browser. Open the file with Chrome, Safari, Edge or Firefox.</p></div></noscript><script>window.LESSON=/*__LESSON__*/null;</script><script>' + engine + '</script></body></html>\n';

const count = (s, x) => s.split(x).length - 1;
for (const [mark, n] of [['__TITLE__', 1], ['/*__LESSON__*/null', 1], ['<html lang="ar" dir="rtl">', 1], ['</script>', 2], ['@@HEAD@@', 0], ['@@BODY@@', 0], ['/*__UI__*/{}', 0]])
  if (count(html, mark) !== n) { console.error(`template is wrong: expected ${n} of ${mark}, found ${count(html, mark)}`); process.exit(1); }
fs.writeFileSync(path.join(assets, 'lesson.html'), html);
console.log('wrote assets/lesson.html, ' + Math.round(html.length / 1024) + ' KB');
