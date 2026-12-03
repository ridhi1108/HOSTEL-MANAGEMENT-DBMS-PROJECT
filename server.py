"""HostelDB backend — zero dependencies (Python 3.8+ standard library only).
Run:  python server.py   then open http://localhost:8000
"""
import json, os, re, sqlite3
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler

ROOT = os.path.dirname(os.path.abspath(__file__))
DB = os.environ.get("DB_PATH", os.path.join(ROOT, "hostel.db"))
PORT = int(os.environ.get("PORT", 8000))
ALLOW_CONSOLE = os.environ.get("ALLOW_SQL_CONSOLE", "1") == "1"
read = lambda *p: open(os.path.join(ROOT, *p), encoding="utf-8").read()

def init_db(force=False):
    if force and os.path.exists(DB): os.remove(DB)
    if not os.path.exists(DB):
        con = sqlite3.connect(DB)
        con.executescript(read("sql", "schema.sql")); con.executescript(read("sql", "seed.sql"))
        con.commit(); con.close()

QUERIES = {m.group(1): m.group(2).strip() for m in
           re.finditer(r"^-- name: (\w+)\s*\n(.*?)(?=^-- name:|\Z)", read("sql", "queries.sql"), re.S | re.M)}

def connect():
    con = sqlite3.connect(DB); con.row_factory = sqlite3.Row
    con.execute("PRAGMA foreign_keys=ON"); return con

def fetch(cur):
    if cur.description: return [dict(r) for r in cur.fetchall()]
    return [{"id": cur.lastrowid, "changes": cur.rowcount}]

def run(sql, params=None):
    con = connect()
    try:
        rows = fetch(con.execute(sql, params or {})); con.commit(); return rows
    finally: con.close()

def run_script(script):                      # SQL console: runs every statement, returns the last result
    con, buf, rows = connect(), "", []
    try:
        for line in script.splitlines(True):
            buf += line
            if sqlite3.complete_statement(buf): rows = fetch(con.execute(buf)); buf = ""
        if buf.strip(): rows = fetch(con.execute(buf))
        con.commit(); return rows
    finally: con.close()

class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=os.path.join(ROOT, "static"), **k)
    def reply(self, obj, code=200):
        data = json.dumps(obj).encode()
        self.send_response(code); self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data))); self.end_headers(); self.wfile.write(data)
    def do_GET(self):
        if self.path == "/api/health": return self.reply({"ok": True, "queries": len(QUERIES)})
        if self.path == "/sql/queries.sql": self.path = "/queries.sql"
        super().do_GET()
    def do_POST(self):
        try:
            body = json.loads(self.rfile.read(int(self.headers.get("Content-Length", 0))) or b"{}")
            name = self.path.rstrip("/").rsplit("/", 1)[-1]
            if name == "__reset": init_db(True); return self.reply({"rows": []})
            if name == "__sql":
                if not ALLOW_CONSOLE: return self.reply({"error": "SQL console is disabled on this server"}, 403)
                return self.reply({"rows": run_script(body["sql"])})
            if name not in QUERIES: return self.reply({"error": "unknown query: " + name}, 404)
            self.reply({"rows": run(QUERIES[name], body)})
        except sqlite3.Error as e: self.reply({"error": str(e)}, 400)
        except Exception as e: self.reply({"error": "bad request: " + str(e)}, 400)
    def log_message(self, fmt, *a): print("%s %s" % (self.address_string(), fmt % a))

if __name__ == "__main__":
    init_db()
    print(f"HostelDB running on http://localhost:{PORT}  (db: {DB})")
    ThreadingHTTPServer(("0.0.0.0", PORT), Handler).serve_forever()
