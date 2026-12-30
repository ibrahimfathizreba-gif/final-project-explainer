# What to teach, and how

Read this before planning. It says what each lesson must contain, how to handle different architectures, and how to tutor in chat afterwards.

Contents: the centre of the course, from the outside in, finding the real architecture, the lessons one by one (the database is lesson 3), documents and testing, edit exercises, questions, tutoring in chat.

## The centre of the course: how the layers talk

Examiners ask most about this, and it is what a student who did not write the code cannot improvise. Every other topic hangs on it: a folder is "where a layer lives", a screen is "the top of a request", an edit is "which layer owns this".

For every hop from one part to the next, the lesson gives the student three answers:

1. **Which line makes the call?** The file, the line number, the function called.
2. **Why is this work in this layer?** What the layer is responsible for, and what would go wrong if the work sat one layer up or down.
3. **What happens if it fails here?** The status code, the message, where the request stops, what the user sees.

Teach one request completely, then make the student trace a second one alone with a `trace` block. Explaining one request is recall; tracing a new one is understanding.

Follow a real value where you can. "The reading 2020 becomes 32% on the screen" or "the row with id 7 gets `done` set to true" stays in memory; "the data is processed" does not. Use values from the project's own sample data or tests.

### Why-questions

Examiners ask why far more than what. For each design decision a lesson covers, write a `why` entry:

- **The reason** that is true for this project. If the student or the tool that wrote the code chose nothing and it is simply how the framework does it, say that: "this is the framework's default, and it is the default because...". An invented reason falls apart at the first follow-up.
- **How the code does it**, with the file and the real line.
- **The limits**: what this choice does not cover, what breaks as the project grows, what was left out. Every decision has some. This part is required because it is what the examiner asks next.

Three to five per lesson is enough. They go into the mock defense automatically, with "and what are the limits of this design?" as the follow-up.

## From the outside in

The student did not write this code, so a line by line tour of every file is the slowest way to understand it and the fastest way to lose them. Work in three passes:

1. **Where things are.** Folders, files, screens, routes, tables, and the functions inside each file. No code yet, only names and jobs.
2. **How things connect.** Which function calls which, and one request through the layers with the single line that makes each hop.
3. **Lines that matter.** Read closely only what an examiner will point at: the hop lines, the API call, the queries, validation, the security checks, the AI call, anything unusual.

For every other part of a file, one sentence on what it does is enough. If the student asks for more on a file, go deeper on that file in chat or in an extra section.

Match the depth to the student. For someone who knows the basics, do not explain what a variable or a function is; say what this function is for. For a beginner, the glossary carries the basics so the lesson text can stay on the project.

### Which functions to cover

Cover the functions the student's own code defines, not library code. In a small project that is all of them. In a large one: every function on the requests you teach, every function in the files of the main features, and any function an examiner is likely to open (login, the main create action, the AI call, the queries). Say which files were left out.

Give each function one sentence that states its job, not a restatement of its name. "Checks the password against the stored hash and returns a token or null" is a job; "handles login" is not. Name the callers exactly: search the project for the function's name before you write who calls it. A function that calls nothing from the project, or that nothing calls, is worth a line in the lesson.

## Finding the real architecture

Name the architecture from the code, not from the document or the folder names. Any project fits the same three questions: what are its parts, how does one part reach the next, where does the data end up. The rows below are examples to show how the same course lands on different projects. They are not a list to choose from: a project that matches none of them is handled the same way.

| What you find | The parts to teach | How a part reaches the next | Where the data lives |
|---|---|---|---|
| A front end with its own server (any front end; a server in Node, PHP, Python, Java, C# or anything else) | screen, the code that sends requests, the entry point for each request, the logic, the code that talks to the database | HTTP requests, then function calls inside the server | a database the server owns |
| An app that talks straight to a hosted service (Firebase, Supabase, Appwrite and the like) | screen, state, the files that call the service, the service itself | SDK calls from the app; there is no server code of the student's own | collections or tables in the service, guarded by its security rules or policies |
| Server-rendered pages | entry point, the code that handles the page, the data code, the template | a form post or a link, then function calls | a database |
| Desktop app | window or form, logic classes, data access | event handlers calling methods | a database or files |
| Mobile app | screen, state or view model, repository or service | callbacks and method calls | a hosted service, a local database or files |
| A program that keeps files (JSON, CSV, text) or browser storage | screen or menu, logic, the functions that read and write | plain function calls | the file or the stored value, and its shape |
| Not an app: a model, a game, a script, a device | the stages its data passes through | whatever hands one stage's output to the next | datasets, saved models, logs, sensor readings |

Use the project's own names for the parts. If it calls them "pages", "providers" and "repositories", so do the lessons.

Often the code does not follow its stated architecture: a form runs SQL directly, a controller holds business rules, a "service" folder is empty. Do not hide it and do not present it as a mistake to be ashamed of. Show exactly where the layers are skipped, explain what the layer would have done, and give the student an honest sentence: what we did, why it works at this size, what we would change. An examiner respects a student who knows the weakness; they punish one who discovers it during the discussion.

If the project has no layers at all (one file, or every screen reading and writing data directly), teach it by responsibility instead: where input is read, where rules are applied, where data is stored, where output is drawn. Use the same three questions.

## The lessons

### 1. Architecture and folders

- The architecture in two lines, then a table: layer, folder, job. Use `tbl` with `files` so the folders are checked.
- A `parts` block: each big part, its job, who it sends to, and what can fail in it. The page shows who it receives from.
- A `seq` block with the layers as actors and one generic request.
- A `pick` block: every top-level folder and important file, what is in it, which layer it belongs to. Include the folders students fear to open (`node_modules`, `vendor`, `migrations`, `build`) with one line on why they exist and that they are not edited.
- Where everything is, as one table the student can keep open: every screen and its file, the back end entry point, the routes, the database schema and connection files, the config, the AI call. Then a `match` block: file to layer.
- Document against code: each requirement and whether it is done. See below.
- How to run the project, with `cmd` blocks.

### 2. How the layers talk: one full request

Choose the action the student will demo, usually signing in or the main "create" action. In a project with no network, an action is still a path: from the click or the menu choice, through the logic, to the data.

- `seq` for the whole request, with real file or function names as actors.
- `journey` with `"predict": true`, opened by an `ask` question the student can answer at the last step: the success path with the real line and the `effect` of every hop, then one scenario per failure (wrong input, missing field, not logged in, server stopped). Order the stations from the screen to the data, so the layered view shows the request going down and the answer coming back up, and each failure visibly stops at the part that refuses it.
- A `funcs` block: every function on this path and the ones beside it in the same files. For each: file, definition line, job in one sentence, what it calls. The page works out who calls it and lets the student click from caller to callee. Examiners point at a function and ask what it does and who calls it; this is where the student learns to answer.
- `cx` blocks for each layer's file, in the order the request visits them.
- `trace`: a second, simpler request the student fills in alone.

### 3. The data

Examiners who specialise in databases spend a large part of the discussion here, and they ask why, not only what. Give this lesson as much care as lesson 2. Teach whatever holds the data in this project; the points below are written for a SQL database, and the paragraphs after them say how the same lesson goes for a hosted service, for files, and for a project with no stored data. With a database, the student must be able to draw the tables from memory and write a query by hand.

- **Where it is and who talks to it**: the database type, the file that opens the connection (show it with the password hidden), where the schema is defined (SQL file, migrations, ORM models), and the one layer that runs queries.
- **Every table**, in a `schema` block checked against the schema file: columns, types, primary keys, foreign keys, constraints, and one line on what the table is for. Then the relationships with their kind (`1:1`, `1:N`, `M:N`) and what each means in the real world. Show junction tables as what breaks an `M:N`.
- **Why it is designed this way**, as a table: each constraint (`PRIMARY KEY`, `UNIQUE`, `NOT NULL`, `DEFAULT`, `CHECK`, foreign key, `ON DELETE`) and the mistake it prevents. Why each column has its type. Normalisation: which normal form the schema reaches and one concrete example from their tables; if it is denormalised somewhere, where and why.
- **The queries the code really runs**, in `cx` blocks from the model or repository files: what each returns and which screen needs it. With an ORM, show the ORM call and, in a `free` block marked as an example, the SQL it produces. Then a table: user action, query, table, read or write.
- **Safety**: how values reach the query (parameters, not string joining), how passwords are stored, and transactions where several writes must succeed together.
- **Queries to write by hand**: three to five tasks on their own tables (a `JOIN`, a `GROUP BY` with a count, a filter with `ORDER BY`, an `INSERT`, an `UPDATE`), each with the answer and why it is written that way. Put the hardest in `oral` so they reach the mock defense.
- **The gaps**: tables or columns nothing uses, foreign keys that are not enforced, missing indexes on searched columns, differences from the ERD in the design document, no migrations. One honest sentence for each.
- Questions: what changes if we add a field, what happens to related rows when a row is deleted, which table would a new feature need.

**A document database or a hosted service** (Firestore, MongoDB, Supabase and the like): the same lesson with the service's own words. Collections and documents instead of tables and rows, references or embedded data instead of foreign keys, and why there is no `JOIN` where there is none. A service built on SQL keeps its tables, keys and constraints, so teach those as above. What protects the data is the service's security rules or policies, and these matter more than anything else here, because the app talks to the data directly: teach who may read and write each collection or table, and what a user who is not signed in can reach. Show the config with keys hidden, and explain which key is public by design and what stops it being abused. Leave `file` out of the `schema` block when there is no schema file, and say the structure was read from the code that writes the data.

**Files or browser storage** (JSON, CSV, local storage): the shape of the stored data in a `schema` block checked against a sample file, the functions that read and write it, and when the file is read and written. Then what a database would have done that the code now does itself or does not do: unique ids, required fields, changing one record without rewriting everything, two users at once, a write cut off half way, a file edited by hand into a broken state. See `examples/tasks-json`.

**No stored data at all**: there is no data lesson. Say so in the plan, and say where the values live while the program runs.

Every later lesson returns to the database: each journey ends with the query and the rows it touches.

### 4. How the parts reach each other

Teach the mechanism this project uses. The list below is for a project with an HTTP API of its own. For SDK calls to a hosted service, teach instead: where the service is configured, the file or files that make the calls, what each call sends and gets back, how the signed-in user is known, and what the security rules allow. For a program whose parts are plain function calls, this lesson merges into lesson 2.

- Where the base URL is set and the one function every call goes through.
- The routes file as a table: method, path, handler, who may call it.
- What travels: the JSON sent and the JSON returned, with `free` blocks marked as examples.
- Status codes this project really returns, and where each is produced.
- How login state travels (token header, cookie, session) and the middleware or guard that checks it.
- CORS if the project sets it, in one paragraph: what it is and the line that enables it.
- A request that writes data, as a second `journey`, including validation and what the database refuses (unique, foreign key, not null).

### 5. Screens and small edits

See "Edit exercises" below. Start with a `tbl` of every screen and its files, then go up the ladder.

### 6. The project's own hard parts

One lesson per hard feature, or sections of one lesson. For an AI feature the student must be able to say:

- Is there a model inside the project, or is a service called? Which file calls it.
- Exactly what is sent: show the prompt being built, then a `free` block with one finished example.
- What comes back and which field is used.
- What happens when the service fails or is slow.
- What is not checked (empty input, the truth of the answer, cost as data grows).
- If the "AI" is a fixed reply or a simple rule, say so plainly and teach the honest sentence.

Other common hard parts: permissions and roles, state machines (order or request status), payments, file upload, real-time updates, concurrency (two users, one item).

### 7. Presentation and mock defense

- `rehearsal` with the slides, minutes, what to say and what to show.
- `exam`: it gathers every `oral` question from earlier lessons. Add general ones in `extra`: why this stack, what you would change, what was hardest, who did what, whether AI wrote the code.
- A short list of the known gaps with the honest answer for each.

## Documents and testing

The discussion covers the whole project, not only the code. Tie them together:

- For each requirement in the analysis document: its use case, the screen, the endpoint, the table. Mark it done, partial, missing or a stub. A requirement in the document with no code, and code with no requirement, are both things examiners notice.
- Compare the design to the build: each table in the ERD against the real schema, each screen in the wireframes against the real screen, the stated architecture against the real one. List the differences in lesson 1.
- If the student has no test phase, do not invent results. Write manual test cases they can run and show: steps, input, expected result, and a place to record what happened. Include the failure cases from lesson 2. If tests exist, run them, teach what three of them check, and teach any that fail.

## Edit exercises

Examiners often ask for a small change on the spot. For each exercise give: the file, the line to find, what to replace it with, what to say while doing it, and how to undo it. Go up this ladder:

1. Change a colour or a font size.
2. Change a text or a label.
3. Change a `div`: spacing, a border, hide or show it.
4. Add a button that looks like the others.
5. Show a field the server already sends.
6. Add a button that calls the API.

For a web interface, use `tryit` for 1 to 4 with the real rule and the real element, so the student practises on their own code. For a desktop, mobile or console interface there is no browser preview: show the real file in a `cx` block, name the line or the property to change, and say what the student will see after running it. For a framework (React, Vue, Blade, Flutter) the browser preview is plain HTML and CSS: show the real component file in a `cx` block beside it and say the preview is simplified.

Apply every exercise to a copy of the project and run the project's own checks before teaching it. Remind the student to commit before any edit, and that undoing is `git stash` or re-typing the old line, since they have the old line in the lesson.

Teach the sentence to say while editing: where the change lives and why one edit is enough. "Every button takes its look from the `btn` class, so I change the rule once."

## Questions

Quiz questions test use, not recall. Good forms:

- **Where would you look first?** "The list loads empty and there is no error. Which file do you open first?"
- **Which files change?** "You must add a phone number to registration. List the files."
- **Which layer owns it?** "The rule that a user cannot borrow more than three books: where does it go?"
- **What breaks?** "You rename this route in the back end only. What does the user see?"

File-location questions are allowed here, because examiners ask them. Every option says why it is right or wrong. Never ask about something the lesson did not teach.

Oral questions are what the examiner says. Each has a full answer in the student's plain words and one follow-up, because the follow-up is where memorised answers fail.

## Tutoring in chat

After the lessons, the student comes back with questions or asks to be tested. The aim is still that they can say it themselves.

- **Find the gap before explaining.** When an answer is wrong, one question tells you whether they lack the idea, cannot find it in the code, do not know the term, or misread the question. Each needs a different reply.
- **One step per reply.** One small help and one question. Long replies with several questions make students skim.
- **Rushing or stuck?** A student who has the pieces and wants the answer faster gets a narrower hint and finishes it themself. A student who repeats the same wrong idea or goes quiet gets the first step done for them, then continues.
- **A hint narrows the search.** "Look at what the controller does before it calls the service" is a hint. "The controller validates the email" is the answer.
- **Make them say it and predict.** "Explain this request from the click." "What happens if we delete this line?" Then check the prediction against the code.
- **Stop when it is learned.** When they explain it correctly and apply it to a different case, say so and move to the next weak topic from the mock defense report.
- **Be plain about wrong answers.** Say what was wrong and what to review, with the lesson and section. Praise only what was right, specifically.
- **Time pressure.** If the discussion is tomorrow, pick the three topics the examiners named and drill those. Say what is being skipped.

The student types the edits into their own project. Explain, point at the line, check the result; do not edit it for them.
