// HostelDB dashboard — vanilla JS, no build step, no libraries.
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const inr = n => "₹" + Number(n || 0).toLocaleString("en-IN");
const deb = (f, t = 250) => { let x; return () => { clearTimeout(x); x = setTimeout(f, t); }; };
const vals = o => Object.values(o);
const opt = a => a.map(o => `<option>${esc(o)}</option>`).join("");
function toast(m, bad) { const t = document.createElement("div"); t.className = "toast" + (bad ? " bad" : ""); t.textContent = m; document.body.append(t); setTimeout(() => t.remove(), 3500); }
const act = async fn => { try { await fn(); } catch (e) { toast(e.message, 1); } };
const badge = s => `<span class="b b-${String(s).replace(/\W/g, "")}">${esc(s)}</span>`;
const bars = (rows, fmt = v => v) => { const m = Math.max(1, ...rows.map(r => r[1]));
  return rows.map(r => `<div class="bar"><span title="${esc(r[0])}">${esc(r[0])}</span><div><i style="width:${100 * r[1] / m}%"></i></div><b>${fmt(r[1])}</b></div>`).join(""); };
const cols = (rows, fmt = v => v) => { const m = Math.max(1, ...rows.map(r => r[1]));
  return `<div class="cols">${rows.map(r => `<div><b>${fmt(r[1])}</b><i style="height:${88 * r[1] / m}%"></i><span>${esc(r[0])}</span></div>`).join("")}</div>`; };
const tbl = (head, rows) => rows.length ? `<div class="tw"><table><tr>${head.map(h => `<th>${h}</th>`).join("")}</tr>${rows.map(r => `<tr>${r.map(c => `<td>${c ?? ""}</td>`).join("")}</tr>`).join("")}</table></div>` : `<p class="empty">Nothing to show.</p>`;
const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
const mon = m => MONTHS[+m.slice(5) - 1];

async function overview(v) {
  const [[k], occ, fees, cmp, vis, def] = await Promise.all(["kpis", "occupancy", "fees_by_month", "complaints_by_category", "visitors_by_month", "defaulters"].map(n => Q(n)));
  const kp = [["🎓", "Students", k.students], ["🛏️", "Residents", k.residents], ["📊", "Occupancy", (100 * k.residents / k.beds).toFixed(1) + "%"],
    ["💰", "Fees collected", inr(k.collected)], ["⏳", "Pending dues", inr(k.dues)], ["🛠️", "Open complaints", k.open_complaints], ["🚪", "Visitors inside now", k.visitors_inside]];
  v.innerHTML = `<div class="kpis">${kp.map(x => `<div class="card kpi"><em>${x[0]}</em><small>${x[1]}</small><b>${x[2]}</b></div>`).join("")}</div>
  <div class="grid2">
   <div class="card"><h3>Occupancy by hostel</h3>${bars(occ.map(r => [r.hostel, r.pct]), x => x + "%")}</div>
   <div class="card"><h3>Fees collected per month (₹ thousands)</h3>${cols(fees.map(r => [mon(r.month), r.collected]), x => Math.round(x / 1000))}</div>
   <div class="card"><h3>Complaints by category</h3>${bars(cmp.map(vals))}</div>
   <div class="card"><h3>Visitors per month</h3>${cols(vis.map(r => [mon(r.month), r.n]))}</div>
   <div class="card wide"><h3>Fee defaulters — follow up first</h3>${tbl(["Student", "Hostel", "Months pending", "Amount due"], def.map(r => [esc(r.student), esc(r.hostel), r.months, inr(r.due)]))}</div></div>`;
}

async function residents(v) {
  const hs = await Q("hostels");
  v.innerHTML = `<div class="tools"><input id="q" placeholder="Search by student name or room number…"><select id="h"><option value="">All hostels</option>${opt(hs.map(h => h.name))}</select></div>
  <details class="card"><summary>＋ Admit a new student (auto-allocates a bed)</summary><form id="f" class="form">
   <input name="name" placeholder="Full name" required><select name="gender"><option value="M">Male</option><option value="F">Female</option></select>
   <select name="course">${opt(["B.Tech", "BCA", "MBA", "B.Sc", "B.Com", "M.Tech"])}</select><select name="year">${opt([1, 2, 3, 4])}</select>
   <input name="city" placeholder="Home city" required><button class="btn">Admit</button></form></details><div id="list"></div>`;
  const load = () => act(async () => {
    const rows = await Q("residents", { q: $("#q").value.trim(), hostel: $("#h").value });
    $("#list").innerHTML = tbl(["Student", "Course", "Hostel", "Room", "Since", ""], rows.map(r => [esc(r.student), `${esc(r.course)} · Year ${r.year}`, esc(r.hostel), `${esc(r.room_no)} ${badge(r.room_type)}`, r.start_date, `<button class="btn g s" data-v="${r.alloc_id}">Vacate</button>`]));
    $$("[data-v]").forEach(b => b.onclick = () => act(async () => { await Q("vacate", { id: b.dataset.v }); toast("Bed vacated"); load(); }));
  });
  $("#q").oninput = deb(load); $("#h").onchange = load;
  $("#f").onsubmit = e => { e.preventDefault(); act(async () => {
    const d = Object.fromEntries(new FormData(e.target));
    const [{ id }] = await Q("add_student", d);
    const [{ changes }] = await Q("allocate", { sid: id, htype: d.gender == "M" ? "Boys" : "Girls" });
    toast(changes ? "Student admitted and bed allocated" : "Student saved, but no vacant bed is available", !changes);
    e.target.reset(); load(); }); };
  load();
}

async function rooms(v) {
  const rs = await Q("rooms_map"), g = {}; rs.forEach(r => (g[r.hostel] ??= []).push(r));
  v.innerHTML = `<div class="legend"><span>🟩 Empty</span><span>🟧 Partly occupied</span><span>🟥 Full</span><span>Click a room to see who lives there</span></div><div class="card" id="rp" hidden></div>` +
    Object.entries(g).map(([h, l]) => `<div class="card"><h3>${esc(h)}</h3><div class="rooms">${l.map(r =>
      `<button class="room ${r.occupied >= r.capacity ? "full" : r.occupied ? "part" : "empty"}" data-id="${r.room_id}" data-t="${esc(h)} · Room ${r.room_no} (${r.room_type})">${r.room_no}<small>${r.occupied}/${r.capacity}</small></button>`).join("")}</div></div>`).join("");
  $$(".room", v).forEach(b => b.onclick = () => act(async () => {
    const p = await Q("room_residents", { id: b.dataset.id }), bx = $("#rp"); bx.hidden = false;
    bx.innerHTML = `<h3>${b.dataset.t}</h3>` + (p.length ? p.map(x => `<div>👤 ${esc(x.student)} <small class="empty">${esc(x.course)} · Year ${x.year}</small></div>`).join("") : `<p class="empty">This room is empty.</p>`);
    bx.scrollIntoView({ behavior: "smooth", block: "nearest" }); }));
}

async function fees(v) {
  v.innerHTML = `<div class="tools"><input id="q" placeholder="Search student…"><select id="s"><option value="">All payments</option>${opt(["Pending", "Late", "Paid"])}</select></div><div id="list"></div>`;
  const load = () => act(async () => {
    const rows = await Q("payments_list", { q: $("#q").value.trim(), status: $("#s").value });
    $("#list").innerHTML = tbl(["Student", "Month", "Amount", "Status", "Paid on", "Action"], rows.map(r => [esc(r.student), r.month, inr(r.amount), badge(r.status), r.paid_date || "—",
      r.status == "Pending" ? `<select>${opt(["UPI", "Cash", "Card", "NetBanking"])}</select> <button class="btn s" data-p="${r.payment_id}">Mark paid</button>` : ""]));
    $$("[data-p]").forEach(b => b.onclick = () => act(async () => { await Q("pay", { id: b.dataset.p, mode: b.previousElementSibling.value }); toast("Payment recorded"); load(); }));
  });
  $("#q").oninput = deb(load); $("#s").onchange = load; load();
}

async function complaints(v) {
  const ro = await Q("resident_options");
  v.innerHTML = `<details class="card"><summary>＋ Raise a complaint</summary><form id="f" class="form">
   <select name="sid">${ro.map(o => `<option value="${o.student_id}">${esc(o.student)} — ${esc(o.hostel)} ${esc(o.room_no)}</option>`).join("")}</select>
   <select name="category">${opt(["Electricity", "Water", "Cleanliness", "Wi-Fi", "Furniture", "Food", "Noise"])}</select><button class="btn">Submit</button></form></details>
   <div class="tools"><select id="s"><option value="">All complaints</option>${opt(["Open", "In Progress", "Resolved"])}</select></div><div id="list"></div>`;
  const load = () => act(async () => {
    const rows = await Q("complaints_list", { status: $("#s").value });
    $("#list").innerHTML = tbl(["#", "Student", "Category", "Status", "Raised", "Resolved", "Action"], rows.map(r => [r.complaint_id, esc(r.student), esc(r.category), badge(r.status), r.raised_date, r.resolved_date || "—",
      (r.status == "Open" ? `<button class="btn g s" data-c="${r.complaint_id}" data-s="In Progress">Start</button> ` : "") + (r.status != "Resolved" ? `<button class="btn s" data-c="${r.complaint_id}" data-s="Resolved">Resolve</button>` : "")]));
    $$("[data-c]").forEach(b => b.onclick = () => act(async () => { await Q("set_complaint", { id: b.dataset.c, status: b.dataset.s }); toast("Complaint updated"); load(); }));
  });
  $("#s").onchange = load;
  $("#f").onsubmit = e => { e.preventDefault(); act(async () => { await Q("add_complaint", Object.fromEntries(new FormData(e.target))); toast("Complaint raised"); load(); }); };
  load();
}

async function visitors(v) {
  const ro = await Q("resident_options");
  v.innerHTML = `<details class="card" open><summary>＋ Register a visitor (check-in)</summary><form id="f" class="form">
   <select name="sid">${ro.map(o => `<option value="${o.student_id}">Visiting ${esc(o.student)} — ${esc(o.hostel)} ${esc(o.room_no)}</option>`).join("")}</select>
   <input name="vname" placeholder="Visitor name" required><select name="relation">${opt(["Parent", "Sibling", "Guardian", "Relative", "Friend"])}</select>
   <select name="purpose">${opt(["Meeting", "Delivery of items", "Fee discussion", "Outing", "Medical visit"])}</select><button class="btn">Check in</button></form></details>
   <div class="tools"><label><input type="checkbox" id="in"> Show only visitors currently inside</label></div><div id="list"></div>`;
  const load = () => act(async () => {
    const rows = await Q("visitors_list", { inside: $("#in").checked ? 1 : 0 });
    $("#list").innerHTML = tbl(["Visitor", "Relation", "Visiting", "Purpose", "Check-in", "Check-out"], rows.map(r => [esc(r.visitor_name), esc(r.relation), esc(r.student), esc(r.purpose), r.check_in.slice(0, 16),
      r.check_out ? r.check_out.slice(0, 16) : `<button class="btn s" data-o="${r.visitor_id}">Check out</button>`]));
    $$("[data-o]").forEach(b => b.onclick = () => act(async () => { await Q("checkout", { id: b.dataset.o }); toast("Visitor checked out"); load(); }));
  });
  $("#in").onchange = load;
  $("#f").onsubmit = e => { e.preventDefault(); act(async () => { await Q("add_visitor", Object.fromEntries(new FormData(e.target))); toast("Visitor checked in"); e.target.vname.value = ""; load(); }); };
  load();
}

let pending = null;
const EX = [["Over-fill a room (trigger test)", "INSERT INTO allocations(student_id,room_id,start_date,status)\nSELECT 1, room_id, date('now'), 'Active' FROM allocations WHERE status='Active'\nGROUP BY room_id HAVING COUNT(*) >= (SELECT capacity FROM rooms r WHERE r.room_id = allocations.room_id) LIMIT 1;"],
  ["Visitor to a non-resident (trigger test)", "INSERT INTO visitors(student_id,visitor_name,relation,purpose,check_in)\nSELECT student_id,'Test','Friend','Meeting',datetime('now') FROM allocations WHERE status='Vacated' LIMIT 1;"],
  ["Busiest visiting hours", "SELECT strftime('%H',check_in) AS hour, COUNT(*) AS visits\nFROM visitors GROUP BY hour ORDER BY visits DESC;"],
  ["Average stay of a visitor (minutes)", "SELECT relation, ROUND(AVG((julianday(check_out)-julianday(check_in))*1440)) AS avg_minutes, COUNT(*) AS visits\nFROM visitors WHERE check_out IS NOT NULL GROUP BY relation;"],
  ["Students with most visitors", "SELECT s.name, COUNT(*) AS visits FROM visitors v JOIN students s ON s.student_id=v.student_id\nGROUP BY s.student_id ORDER BY visits DESC LIMIT 10;"]];
async function consolePage(v) {
  const T = ["hostels", "rooms", "students", "allocations", "payments", "complaints", "visitors"];
  const counts = await Promise.all(T.map(t => Q("__sql", { sql: `SELECT COUNT(*) AS n FROM ${t}` })));
  const total = counts.reduce((a, c) => a + c[0].n, 0);
  v.innerHTML = `<div class="card"><h3>Database — ${total.toLocaleString()} rows in ${T.length} tables</h3>${T.map((t, i) => `<span class="tag">${t}: ${counts[i][0].n}</span>`).join("")}</div>
  <div class="card"><textarea id="sql" spellcheck="false">SELECT hostel, room_type, COUNT(*) AS residents\nFROM stay WHERE status = 'Active'\nGROUP BY hostel, room_type ORDER BY hostel, room_type;</textarea>
   <div class="tools" style="margin-top:8px"><button class="btn" id="run">▶ Run (Ctrl/⌘ + Enter)</button><button class="btn g" id="reset">↺ Reset to seed data</button><span id="info" class="empty"></span></div>
   <div class="chips">${EX.map((e, i) => `<button class="btn g s" data-e="${i}">${e[0]}</button>`).join("")}</div><div id="out"></div></div>`;
  const run = async () => { const t = performance.now(), o = $("#out"); o.innerHTML = "";
    try { const rows = await Q("__sql", { sql: $("#sql").value }), ms = (performance.now() - t).toFixed(0);
      if (rows.length && Object.keys(rows[0]).join() == "id,changes") $("#info").textContent = `Done · ${rows[0].changes} row(s) changed · ${ms} ms`;
      else { $("#info").textContent = `${rows.length} row(s) · ${ms} ms`; o.innerHTML = rows.length ? tbl(Object.keys(rows[0]), rows.map(r => vals(r).map(x => x === null ? "<i>NULL</i>" : esc(x)))) : `<p class="empty">No rows.</p>`; }
    } catch (e) { $("#info").textContent = ""; o.innerHTML = `<p class="err">${esc(e.message)}</p>`; } };
  $("#run").onclick = run; $("#sql").addEventListener("keydown", e => { if ((e.ctrlKey || e.metaKey) && e.key == "Enter") run(); });
  $$("[data-e]").forEach(b => b.onclick = () => { $("#sql").value = EX[b.dataset.e][1]; });
  $("#reset").onclick = () => act(async () => { await Q("__reset"); toast("Database reset"); show(); });
  if (pending) { $("#sql").value = pending; pending = null; run(); }
}

async function roadmap(v) {
  v.innerHTML = ROADMAP.map((s, i) => `<div class="card stage"><div class="num">${i + 1}</div><div><h3>${esc(s.t)}</h3><p>${esc(s.d)}</p>${s.tags.map(t => `<span class="tag">${esc(t)}</span>`).join("")}
   ${s.sql ? `<pre>${esc(s.sql)}</pre><button class="btn g s" data-i="${i}">▶ Try in SQL console</button>` : ""}</div></div>`).join("");
  $$("[data-i]", v).forEach(b => b.onclick = () => { pending = ROADMAP[b.dataset.i].sql; location.hash = "console"; });
}

const NAV = [["overview", "📊", "Dashboard"], ["residents", "🎓", "Residents"], ["rooms", "🛏️", "Rooms"], ["fees", "💰", "Fees"], ["complaints", "🛠️", "Complaints"], ["visitors", "🚪", "Visitors"], ["console", "⌨️", "SQL Console"], ["roadmap", "🗺️", "SQL Roadmap"]];
const PAGES = { overview, residents, rooms, fees, complaints, visitors, console: consolePage, roadmap };
async function show() {
  const p = NAV.find(n => n[0] == location.hash.slice(1)) || NAV[0];
  $$("#nav a").forEach(a => a.classList.toggle("on", a.dataset.p == p[0]));
  $("#title").textContent = p[1] + " " + p[2]; $("#view").innerHTML = `<p class="empty">Loading…</p>`;
  try { await PAGES[p[0]]($("#view")); } catch (e) { $("#view").innerHTML = `<p class="err">${esc(e.message)}</p>`; }
}
$("#nav").innerHTML = NAV.map(n => `<a href="#${n[0]}" data-p="${n[0]}">${n[1]}  ${n[2]}</a>`).join("");
$("#theme").onclick = () => { const d = document.documentElement, dark = (d.dataset.theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")) == "dark"; d.dataset.theme = dark ? "light" : "dark"; };
window.addEventListener("hashchange", show);
initData().then(show).catch(e => { $("#view").innerHTML = `<p class="err">Could not start: ${esc(e.message)}</p>`; });
