// Data layer. Normal mode: calls the Python API (POST /api/q/<name>).
// Single-file demo mode (window.EMBED set by tools/build_demo.py): runs the same SQL in an in-browser SQLite.
let Q, ROADMAP;
async function initData() {
  if (window.EMBED) {
    const SQL = await initSqlJs(), named = {};
    for (const m of EMBED.queries.matchAll(/^-- name: (\w+)\s*\n([\s\S]*?)(?=^-- name:|$(?![\s\S]))/gm)) named[m[1]] = m[2].trim();
    let db; const boot = () => { db = new SQL.Database(); db.run(EMBED.schema); db.run(EMBED.seed); }; boot();
    const toObjs = (cols, vals) => vals.map(v => Object.fromEntries(cols.map((c, i) => [c, v[i]])));
    Q = async (name, p = {}) => {
      if (name === "__reset") { boot(); return []; }
      if (name === "__sql") { const res = db.exec(p.sql), l = res[res.length - 1];
        return l ? toObjs(l.columns, l.values) : [{ id: null, changes: db.getRowsModified() }]; }
      const sql = named[name]; if (!sql) throw new Error("unknown query: " + name);
      const st = db.prepare(sql);
      try {
        const b = {}; for (const k in p) b[":" + k] = p[k];
        if (Object.keys(b).length) st.bind(b);
        const rows = []; while (st.step()) rows.push(st.getAsObject());
        if (!rows.length && !/^\s*select/i.test(sql))
          return [{ id: db.exec("SELECT last_insert_rowid()")[0].values[0][0], changes: db.getRowsModified() }];
        return rows;
      } finally { st.free(); }
    };
    ROADMAP = EMBED.roadmap;
  } else {
    Q = async (name, p = {}) => {
      const r = await fetch("/api/q/" + name, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(p) });
      const j = await r.json(); if (j.error) throw new Error(j.error); return j.rows;
    };
    ROADMAP = await (await fetch("roadmap.json")).json();
  }
}
