"""Builds dist/hostel_demo.html — ONE self-contained file (UI + SQL + data) that runs entirely in the browser
using SQLite compiled to JS (sql.js). Host it on any static site (GitHub Pages, Netlify). Usage: python tools/build_demo.py"""
import json, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
rd = lambda *p: open(os.path.join(ROOT, *p), encoding="utf-8").read()
embed = {"schema": rd("sql", "schema.sql"), "seed": rd("sql", "seed.sql"), "queries": rd("sql", "queries.sql"), "roadmap": json.loads(rd("static", "roadmap.json"))}
blob = json.dumps(embed).replace("</", "<\\/")
html = rd("static", "index.html")
html = html.replace('<link rel="stylesheet" href="style.css">', "<style>\n" + rd("static", "style.css") + "</style>")
html = html.replace("<!--EMBED-->", '<script src="https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.8.0/sql-asm.js"></script>\n<script>window.EMBED=' + blob + ";</script>")
html = html.replace('<script src="data.js"></script>', "<script>\n" + rd("static", "data.js") + "</script>")
html = html.replace('<script src="app.js"></script>', "<script>\n" + rd("static", "app.js") + "</script>")
os.makedirs(os.path.join(ROOT, "dist"), exist_ok=True)
out = os.path.join(ROOT, "dist", "hostel_demo.html"); open(out, "w", encoding="utf-8").write(html)
print("wrote", out, round(len(html) / 1024), "KB")
