# HostelDB — Hostel Management System (DBMS mini-project)

SQL backend (SQLite) + zero-dependency Python API + a dashboard that runs in any browser.
**Entries:** 2,030 seeded rows across 7 tables (hostels, rooms, students, allocations, payments, complaints, visitors).

## Project structure
```
hostel-db/
├── sql/
│   ├── schema.sql        tables, constraints, indexes, view `stay`, 2 triggers
│   ├── generate_seed.py  generates seed.sql (deterministic)
│   ├── seed.sql          2,030 INSERT rows
│   └── queries.sql       every query the app uses, as named, parameterized statements
├── server.py             backend: serves the dashboard + JSON API (Python standard library only)
├── static/               dashboard: index.html, style.css, data.js, app.js, roadmap.json
├── tools/build_demo.py   bundles everything into ONE html file (in-browser SQLite) for static hosting
├── Dockerfile, Procfile  deployment
└── README.md
```

## Run it (live, on your machine)
```
python server.py          # needs Python 3.8+, nothing to install
# open http://localhost:8000
```
`hostel.db` is created from `schema.sql` + `seed.sql` on first start. "Reset to seed data" in the SQL Console rebuilds it.

## Make it live on the internet
* **Render / Railway / Fly.io:** push this folder to GitHub, create a *Web Service*, start command `python server.py`
  (the `PORT` variable is read automatically). Use a persistent disk if you want data to survive restarts.
* **Docker:** `docker build -t hosteldb . && docker run -p 8000:8000 hosteldb`
* **Static hosting only (GitHub Pages / Netlify):** `python tools/build_demo.py` → upload `dist/hostel_demo.html`.
  It runs SQLite in the browser, so data resets on refresh.
* On a public server set `ALLOW_SQL_CONSOLE=0` to disable the free-form SQL console.

## How it works
Browser (`app.js`) → `POST /api/q/<name>` with JSON parameters → `server.py` runs the named statement from
`sql/queries.sql` with bound parameters (no string concatenation → no SQL injection) → JSON rows → UI.

| Dashboard page | What you can do | Main SQL concepts |
|---|---|---|
| Dashboard | KPIs, occupancy, fee trend, complaints, visitors, defaulters | aggregates, GROUP BY, subqueries, views |
| Residents | search, admit + auto-allocate a bed, vacate | INSERT … SELECT, LIKE, joins, triggers |
| Rooms | colour-coded room map, see who lives where | LEFT JOIN, COUNT |
| Fees | filter, mark pending dues as paid | UPDATE, CHECK constraints |
| Complaints | raise, start, resolve | CASE, workflow status |
| Visitors | check in / check out, who is inside now | NULL handling, datetime, triggers |
| SQL Console | run any SQL, trigger tests | everything |
| SQL Roadmap | 12-stage learning path, runnable examples | beginner → production |

## Business rules enforced by the database itself
1. `trg_capacity` — a room can never hold more students than its capacity.
2. `trg_visitor_resident` — visitors can only be registered for active residents.
3. `CHECK` constraints — valid statuses, positive rent, check-out never before check-in.

## Suggested viva questions
Why is `allocations` a separate table? Which normal form is each table in? What does the `stay` view save you from
repeating? Why do triggers beat checking the rule only in application code? What does `EXPLAIN QUERY PLAN` show for `idx_pay_student`?
