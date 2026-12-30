# What the examiners focus on

Use this list when the student has not said what their supervisors asked for. If they give their own list, theirs replaces this one. Either way, copy the final list into `<lessons>/_src/map.md` and order the lessons, the quiz questions and the mock defense by it.

Apply each point to what the project actually has. Where a point names something this project lacks (its own API, a back end, a database, AI), teach what does that job instead and say plainly that the project has none: for an app on a hosted service, the SDK calls and security rules; for a program with files, the functions that read and write them.

These points come from supervisors of closed code discussions for graduation projects:

1. **How the layers of the architecture talk to each other.** The student must explain, for the architecture actually used, which layer calls which and with what.
2. **The database, or whatever holds the data.** The examiners are database specialists and ask a great deal here: the tables, columns, keys and relationships, why the design is this way, the queries, and writing a query on the spot.
3. **Where the API is and how it is reached**: the base URL, the routes, the function that sends the request.
4. **How the back end and the front end are linked.**
5. **What every folder contains.**
6. **Which folder and which exact file every screen is in**, and where everything else is: back end, API, database files. For any function: where it is, what it does, what it calls and what calls it.
7. **Small edits to the front end**: change a colour, add a control such as a button, change a particular `div`.
8. **How the AI works in the project**, if it has any.

Points 1 and 2 are the two most important by far.

How the points map to the default plan:

| Point | Lesson | Blocks that carry it |
|---|---|---|
| 1 | 1 for the parts, 2 for a full action, and again in every later lesson | `parts`, `seq`, `journey` with `predict`, `ask` and `effect`, `funcs`, `cx` per layer, `trace`, `why` |
| 2 | 3, and the last step of every journey | `schema`, `tbl` of constraints, `cx` on the queries, `free` practice queries, `match` |
| 3, 4 | 4 | `cx` on the API client and routes, `tbl` of endpoints, a second `journey` |
| 5, 6 | 1, and a `funcs` block wherever code is introduced | `pick`, `tbl` with `files`, `match`, `funcs` |
| 7 | 5 | `tryit`, `cx` |
| 8 | 6 | `journey` with a failure scenario, `free` example of the prompt |

Give points 1 and 2 together at least half of the study time and at least half of the mock defense questions.

The order of study is from the outside in: first where everything is (lesson 1), then how it connects, then the lines that matter.
