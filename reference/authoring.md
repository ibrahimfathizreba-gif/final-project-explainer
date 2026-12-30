# Writing lessons

A lesson is one JSON file. The build checks it against the project and puts it inside `assets/lesson.html`, which draws everything in the browser. You never write HTML for a lesson, except inside a custom simulator.

Contents: folder layout, `course.json`, a lesson file, blocks, inline markup, what the build checks, simulators, writing JSON safely, the player.

## Folder layout

Keep lessons outside the project repository unless the student wants them inside.

```
<lessons>/              built HTML pages and the index page
<lessons>/_src/         course.json, l1.json, l2.json ..., map.md
```

`examples/library-web/lessons/_src/` and `examples/tasks-json/lessons/_src/` are complete working examples on two unlike projects. Build one to see the blocks:
`node scripts/build.js examples/library-web/lessons/_src`

The snippets in this file come from a web project only because one had to be picked. Every block fits any kind of project: the stations of a `journey` and the actors of a `seq` are whatever parts this project has (a form, a function, a file, a cloud service), and a table in a `schema` block can be a database table, a collection or a JSON file with its fields.

## course.json

```json
{
  "title": "دروس مشروعي",
  "lead": "6 دروس، ساعتان في اليوم.",
  "lang": "ar",
  "root": "../../my-app",
  "out": "..",
  "terms": { "API": "تعريف مباشر من سطر أو سطرين، ويمكن أن يذكر ~ملفا~ من المشروع." },
  "lessons": [
    { "name": "المعمارية والمجلدات", "day": "السبت" },
    { "name": "تخاطب الطبقات", "day": "الأحد" }
  ]
}
```

- `root`: the project root. Code is checked against it. A relative path starts at `_src`.
- `out`: where the HTML goes, relative to `_src`.
- `lang`: `ar` and `en` have built-in labels. Direction is guessed from it; set `"dir"` to force one.
- `terms`: the glossary shared by all lessons. A lesson can add its own in `"terms"`.
- Lesson `n` is read from `l<n>.json` unless the entry has `"file"`. A lesson whose file does not exist yet is listed on the index without a link.
- Optional `"ui"`: replace any label from `assets/ui.json`, for example to match a dialect. Optional `"theme"`: `{ "brand": "#0B5ED7" }`, the project's own main colour, so the lessons look like part of the project. Take it from the project and do not invent it: the primary colour in its CSS or design tokens, its Tailwind or Material theme, a Flutter `seedColor` or `primarySwatch`, or the colour of its main button or top bar. Give the colour as it is in the project; the page works out every shade from it, light and dark, and keeps the text readable. If the project has no clear main colour (a command-line program, plain unstyled pages), leave `theme` out. The six shades can also be set one by one and win over the worked-out ones, though you rarely need that: `navy` is dark with white text on it, `sky` is the page background, `teal` is the accent, `tint` is a pale accent, then `muted` and `line`.

## A lesson file

```json
{
  "title": "تخاطب الطبقات في تسجيل الدخول",
  "lead": "جملة أو جملتان: ماذا سيقدر القارئ أن يفعل بعد الدرس.",
  "sections": [
    { "id": "big", "nav": "الصورة الكاملة", "title": "1. الطلب كله في رسم واحد", "blocks": [ "فقرة.", { "t": "key", "text": "..." } ] }
  ],
  "why": [ { "q": "لماذا تخزن hash لكلمة المرور؟", "reason": "السبب الحقيقي في هذا المشروع", "how": "كيف يفعلها الكود", "file": "server/services/authService.js", "code": "السطر الحقيقي", "limits": "ما لا يغطيه هذا التصميم" } ],
  "quiz": [ { "q": "السؤال؟", "options": [["خيار", "لماذا خطأ"], ["خيار", "لماذا صح"]], "answer": 1 } ],
  "oral": [ { "q": "سؤال اللجنة؟", "a": ["فقرة الجواب"], "followQ": "سؤال المتابعة؟", "followA": "جوابه" } ],
  "end": [ "ماذا يجب أن تقدر عليه قبل الدرس التالي." ]
}
```

- The page shows one section at a time, and the reader moves with Next (a button on the bar shows the whole page instead). So each item of `sections` is one screen: aim for 6 to 10 short ones in a lesson, not 3 long ones.
- Section `id`: a short Latin word, unique in the lesson. `design-qa`, `quiz`, `oral`, `end` and `terms` are taken.
- `why`, `quiz`, `oral`, `end`, `terms` and `script` are optional. `answer` counts from 0.
- `why`: design-decision questions, shown as their own section and added to the mock defense. Each needs `q`, `reason`, `how` and `limits`; `limits` is required on purpose. With `file` and `code`, the line is **checked** and gets its line number.
- A "Terms" section is added automatically with every `[[term]]` the lesson used.

## Blocks

A block is a string (one paragraph) or an object with `"t"`.

| `t` | Fields | Result |
|---|---|---|
| (string) | | a paragraph |
| `p` | `text`: string or list | paragraphs |
| `h` | `text` | small heading |
| `ul` | `items` | bullet list |
| `tbl` | `head`, `rows`, optional `files`: [column numbers] | table. Cells in a `files` column are file or folder paths, **checked** that they exist |
| `key` | `text`: string or list | highlighted takeaway |
| `warn` | `text` | caution, or an honest limitation |
| `cx` | `file`, `lines`: [["code", "explanation"], ...] | real code in explained pieces. **Checked**, and each piece gets its line number |
| `free` | `title`, `lines` | same look, not checked: SQL, an HTTP request, JSON, a made-up example. Say it is an example |
| `code` | `code`, optional `file` | plain code block. Checked when `file` is given |
| `cmd` | `cmd` | a command with a copy button |
| `seq` | `actors` (2 to 5), `msgs`: [{ "from", "to", "text", "kind" }] | sequence diagram. `from` and `to` are actor numbers from 0. `kind` is `"reply"` (dashed) or `"error"` (red). `from` equal to `to` draws a note on that actor |
| `journey` | `nodes` (2 to 5): [["name", "detail", optional "picture"]], `scenarios`: { "name": [steps] }, optional `predict`: true, optional `ask`: a question shown above it | a packet moving between stations, step by step, one tab per scenario. The page draws it two ways and the reader switches between them: the stations as stacked layers in 3D, and the stations in a row |
| `pick` | `items`: [["label", "title", content]], optional `prose`: true | list on one side, explanation on the other: folders, tables, screens. `content` is a string or a list of static blocks. Set `prose` when labels are words, not paths |
| `match` | `options`, `items`: [["thing", "right option"]], optional `prompt` | the reader assigns each file or term to a layer or meaning |
| `trace` | `cols`, `rows`, optional `given`: [column numbers], optional `intro` | a table the reader fills in before opening the answer. `given` columns are shown; the rest are inputs with the answer hidden |
| `funcs` | `items`: [{ "name", "file", "sig", "job", "calls": [...], optional "layer", optional "by": [...] }] | function map: a list of functions; each shows its file and line, its definition line, its job, what it calls and what calls it. `sig` is the function's definition line and is **checked**; every name in `calls` must appear in that function's file. Callers are worked out from the other items' `calls`; use `by` for callers that are not functions in the list (a route line, a button). Write names in `calls` exactly as they appear in the code and as the `name` of the item they refer to, so the link works |
| `parts` | `items`: [{ "name", "job", "to": [...], optional "file", "layer", "fails", "by": [...] }] | parts map: for each big part its job, who it sends to, who it receives from (worked out from the other items' `to`), and what can fail in it. `file` is a file or folder, **checked** that it exists. Use the names of the items in `to` so the links work |
| `schema` | `tables`: [{ "name", "note", "cols": [["column", "type", "PK, FK, constraints", "table.column it points to"]] }], optional `file`, `rels`: [{ "from", "to", "kind", "text" }] | the stored data as cards: database tables, collections, or a data file with its fields, with keys and a table of relationships. With `file` (on the block or on one table) every table and column name is **checked** against the schema file |
| `tryit` | `html`, optional `css`, `task`, `hint`, `htmlFile`, `cssFile` | edit HTML and CSS and see the result at once. With `htmlFile` or `cssFile` the starting code is **checked** against that file |
| `rehearsal` | `slides`: [{ "title", "minutes", "say", "show" }] | presentation outline with a rehearsal timer |
| `exam` | optional `extra`: [{ "lesson", "q", "a", "followQ", "followA" }] | mock defense from the `oral` questions of every earlier lesson, with self-grading and a weak-topic report. Put it in the last lesson |
| `html` | `html` | raw HTML, only for a custom simulator |

**Journey step:** `{ "at": 1, "packet": "POST /api/login", "title": "...", "text": "...", "code": "...", "file": "server/routes/auth.js", "shape": "{ email, password }", "error": true }`. Only `at` (the station number, from 0) and `title` are required. `effect` says what this step returns or changes, in one line. The packet travels from the previous step's station. `code` is checked against `file`. Start `file` with `!` to show code that is not literally in it, such as the HTTP request a route receives. With `"predict": true` the reader clicks the station they think comes next before each step; use it for the main request of the lesson.

**Journey stations:** list them in the order the action travels, from where it starts (the user, a screen, a device) to where the data lives. The layered view puts the first station on top, so the action is seen going down through the parts and the answer coming back up; each step is labelled as going, coming back, or staying inside a station, from its `at` and the step before. In a failure scenario, stop at the station that refuses and go back from there: the stations never reached stay unlit, which shows where it stopped. The picture on each station is chosen from its name and detail; to set it yourself, add a third item, one of `user`, `screen`, `mobile`, `api`, `route`, `guard`, `logic`, `code`, `data`, `file`, `ai`, `cloud`, `device`, `box`. You write nothing else for the two views.

**What moves by itself:** the reader can play a `seq` one message at a time; in a `schema`, pressing a foreign key draws a line to the column it points to, with the kind and meaning of the relationship taken from `rels`; in `funcs` and `parts`, each item shows who hands over to it and who it hands over to, and Play walks the longest chain through the items on the map. You write nothing extra for these, but they only show what you gave them: give every foreign key its fourth item (`table.column`), write `rels` with the same `table.column` names, and put every function on the path from the screen to the data in the map, or the chain stops early.

**Sequence diagram and journey together:** the `seq` block is the picture the student can draw on a board; the `journey` is the same request slowed down with the real lines. Use both for the main request.

## Inline markup

Write ratios and other symbol-and-number text as code, `~1:N~`, so they keep their order in right-to-left text.

In any prose string: `~code~`, `**bold**`, and `[[term]]` for a word defined in `terms` (click shows the definition). Everything else is shown as written, so `<div>` in a sentence is safe. `[[term]]` must match a key in `terms` exactly.

## What the build checks

- In a `funcs` block every `sig` must exist in its file, and every name in `calls` must appear in that file.
- Every table and column name in a `schema` block with a `file` must appear in that file as a whole word. A table named after the file itself (`tasks.json`) is not looked for inside it.
- Every code line in `cx`, `code` with a file, journey steps and `tryit` with a file must exist in the named file, ignoring spaces and line breaks. Put `...` on its own line or between two parts for code you leave out. Quote lines exactly.
- File paths are relative to `root`. `MISSING` means the file is not there, `OUTSIDE` means the path leaves the project.
- Secret files (`.env`, keys, credential files) are refused: `SECRET FILE`.
- Any string that looks like a real password, key, token or a URL with `user:password` is refused: `SECRET`. Keep the line and replace the value with `...`, for example `"Password=...;"`, and say in the explanation that the value is hidden.
- Every `[[term]]` needs a definition, block types must exist, quiz answers must point at an option, section ids must be unique.

A lesson with any problem is not written, and the build exits with an error. Fix the lesson by reading the file again.

Each built page says at the bottom how many code lines were confirmed. A page opened in the player says it was not checked.

## Simulators

Most needs are covered by `journey`, `match`, `trace` and `tryit`. For anything else, put markup with ids in an `html` block and its behaviour in the lesson's `"script"`. The script gets `$(id)`, `all(selector, root)`, `mk(tag, html, class)`, `esc(text)` and `press(buttons, index)`; do not declare those names again, nor `DATA` or `UI`. Always `esc()` what the reader types.

Useful classes: `panel`, `two` (side by side), `row` (buttons), `main` (primary button), `pill` with `g` or `r`, `log` (event list), `big`, `f` on a label. See section `sim` of `examples/library-web/lessons/_src/l4.json`.

Ideas that taught well:

| Topic | Simulator |
|---|---|
| Login | try inputs; show the status code and which file answered |
| Styling | `tryit` on the real rule and the real element |
| State machine | a button per actor; refused moves give the real error message |
| Race condition, transaction | the same story with and without the lock, as two journey scenarios |
| Permissions | switch a role's permissions, then try actions |
| AI feature | type a question; show the exact prompt the code would send |

## Writing JSON safely

- Inside a string write `\"` for a double quote, `\\` for a backslash and `\n` for a new line. Code with many double quotes (HTML) needs each one escaped.
- No comments and no trailing commas.
- If the build says a file is not valid JSON, it gives the position: fix that spot, do not rewrite the lesson.
- When you can run code, writing the lesson with a short script that dumps JSON avoids escaping mistakes in long lessons.

## The reference page

Every build also writes a project reference page beside the lessons. It gathers every function, part, journey, why-question, oral question and term from the lessons that were written, with a search box and a link back to the lesson each one came from. You write nothing extra for it: what you put in `funcs`, `parts`, `journey`, `why` and `oral` is what it lists, so fill those in every lesson.

## The player (case C, no build)

`assets/lesson.html` opened as it is shows a file picker. The reader selects `course.json` and the lesson files; they are kept in the browser for next time. Lessons shown this way carry a warning that they were not checked. Tell the student to download `lesson.html` once and keep it beside the lesson files.
