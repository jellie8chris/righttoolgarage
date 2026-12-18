// RightToolGarage client script: vehicle picker (home) and job page checklist
{
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const save = (k, x) => { try { localStorage.setItem(k, JSON.stringify(x)) } catch (e) {} };
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch (e) { return d } };

// Picker
const vd = $("#vdata");
if (vd && $("#pk")) {
  const V = JSON.parse(vd.textContent), y = $("#y"), mk = $("#mk"), md = $("#md"), en = $("#en"), go = $("#gobtn");
  const fit = () => V.filter(v => y.value && +y.value >= v.y[0] && +y.value <= v.y[1]);
  const fillMake = () => {
    const makes = [...new Set(fit().map(v => v.make))].sort();
    mk.innerHTML = `<option value="">Choose make</option>` + makes.map(m => `<option>${esc(m)}</option>`).join("");
    mk.disabled = !makes.length; fillModel();
  };
  const fillModel = () => {
    const models = fit().filter(v => v.make == mk.value);
    md.innerHTML = `<option value="">Choose model</option>` + models.map(v => `<option value="${esc(v.id)}">${esc(v.model)}</option>`).join("");
    md.disabled = !models.length; fillEng();
  };
  const fillEng = () => {
    const v = V.find(x => x.id == md.value), es = v ? v.e : [];
    en.innerHTML = `<option value="">Choose engine</option>` + es.map(e => `<option>${esc(e)}</option>`).join("");
    en.disabled = !es.length; go.disabled = !md.value;
    const h = $("#hint"); if (h) h.textContent = md.value ? "" : !y.value ? "Choose year, make and model to continue." : !mk.value ? "Now choose the make." : "Now choose the model.";
  };
  y.onchange = fillMake; mk.onchange = fillModel; md.onchange = fillEng;
  $("#pk").onsubmit = e => { e.preventDefault(); if (!md.value) return; if (en.value) save("rtg-eng-" + md.value, en.value); location.href = "/" + md.value + "/?y=" + y.value };
  if (y.value) { const m = mk.value; fillMake(); mk.value = m; fillModel(); }
}

// Search
const q = $("#q"), qr = $("#qr");
if (q) {
  let idx = null;
  const get = async () => idx ??= await fetch("/search.json").then(r => r.json()).catch(() => []);
  const run = async () => {
    const words = q.value.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter(Boolean).map(w => w.length > 3 ? w.replace(/s$/, "") : w);
    if (!words.length) { qr.innerHTML = ""; return; }
    const norm = s => s.toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ");
    const hits = (await get()).filter(x => { const t = norm(x.t + " " + (x.s || "")), tc = t.replace(/ /g, ""); return words.every(w => t.includes(w) || tc.includes(w)); }).slice(0, 8);
    qr.innerHTML = hits.length ? hits.map(x => `<a href="${esc(x.u)}">${esc(x.t)}${x.s ? `<small>${esc(x.s)}</small>` : ""}</a>`).join("") : `<a href="/all/">No match. See all vehicles</a>`;
  };
  q.addEventListener("input", run); q.addEventListener("focus", get);
  q.addEventListener("keydown", e => { if (e.key == "Enter") { const a = qr.querySelector("a"); if (a) location.href = a.href; } if (e.key == "Escape") qr.innerHTML = ""; });
  document.addEventListener("click", e => { if (!e.target.closest(".srch")) qr.innerHTML = ""; });
}

// Job page
const job = $(".job");
if (job) {
  const key = "rtg-need-" + job.dataset.key, have = load(key, {});
  const boxes = [...document.querySelectorAll("input[data-k]")];
  boxes.forEach(c => c.checked = !!have[c.dataset.k]);
  const draw = () => {
    const n = boxes.filter(c => c.checked).map(c => c.dataset.n);
    $("#need").innerHTML = n.length ? `<p class="sub">${n.length} item${n.length == 1 ? "" : "s"} to buy</p><ul style="margin:0;padding-left:18px">${n.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : `<p class="sub">Nothing yet. Tick the parts and tools you need to buy.</p>`;
    return n;
  };
  draw();
  boxes.forEach(c => c.onchange = () => { have[c.dataset.k] = c.checked; save(key, have); draw() });
  $("#cp").onclick = async () => {
    const t = job.dataset.title + "\n" + draw().map(x => "- " + x).join("\n");
    try { await navigator.clipboard.writeText(t); $("#cpm").textContent = "Copied" } catch (e) { $("#cpm").textContent = "Copy blocked" }
  };
  const f = $("#fbf");
  const send = () => fetch("/", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(new FormData(f)).toString() });
  document.querySelectorAll("[data-f]").forEach(b => b.onclick = async () => {
    $("#worked").value = b.dataset.f;
    if (b.dataset.f == "yes") {
      f.hidden = true;
      try { await send(); } catch (e) {}
      $("#fb").innerHTML = `<p class="sub">Thanks for letting us know.</p>`;
    } else { f.hidden = false; $("#fb").textContent = ""; $("#miss").focus(); }
  });
  f.onsubmit = async e => {
    e.preventDefault();
    try { const r = await send(); if (!r.ok) throw 0; f.hidden = true; f.reset(); $("#fb").innerHTML = `<p class="sub">Thanks. We'll check this list and fix it.</p>`; }
    catch (e) { $("#fb").innerHTML = `<p class="sub">Couldn't send right now. Please try again later.</p>`; }
  };
  const es = $(".eng select");
  if (es) {
    const k = "rtg-eng-" + es.dataset.v, upd = () => {
      document.querySelectorAll("a[data-eng]").forEach(a => a.href = "https://www.amazon.com/s?k=" + encodeURIComponent(a.dataset.q + (es.value ? " " + es.value : "")));
    };
    const saved = load(k, ""); if ([...es.options].some(o => o.value == saved)) es.value = saved;
    es.onchange = () => { save(k, es.value); upd() }; upd();
  }
  const pr = $("#pr"); if (pr) pr.onclick = () => window.print();
}
}

// Vehicle page: repair tabs
{
  const r = document.querySelector(".repairs"), tabs = r && r.querySelector(".tabs");
  if (tabs) {
    tabs.hidden = false;
    const set = t => {
      r.dataset.a = t;
      tabs.querySelectorAll("[role=tab]").forEach(b => b.setAttribute("aria-selected", b.dataset.t == t));
    };
    r.addEventListener("click", e => { const b = e.target.closest("[data-t]"); if (b) set(b.dataset.t); });
    set("common");
  }
}

// My Garage (saved on this device; shape kept simple so accounts can sync it later)
{
  const $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const save = (k, x) => { try { localStorage.setItem(k, JSON.stringify(x)) } catch (e) {} };
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch (e) { return d } };
  const GK = "rtg-garage";
  const get = () => { const g = load(GK, null); return g && Array.isArray(g.cars) ? g : { v: 1, cars: [], def: null }; };
  const put = g => { if (!g.cars.some(c => c.id == g.def)) g.def = g.cars[0] ? g.cars[0].id : null; save(GK, g); badge(); };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const ordered = g => [...g.cars].sort((a, b) => (b.id == g.def) - (a.id == g.def));
  const badge = () => { const c = $("#gc"), n = get().cars.length; if (c) { c.textContent = n; c.hidden = !n; } };
  const vdEl = $("#vdata"), VD = vdEl ? JSON.parse(vdEl.textContent) : [];
  const vname = (car, name) => { const v = VD.find(x => x.id == car.vid); return `${car.year || ""} ${name || car.name || (v ? v.make + " " + v.model : car.vid)}`.trim(); };
  const label = (car, name) => car.nick ? `${car.nick} · ${vname(car, name)}` : vname(car, name);
  const go = car => { if (car.eng) save("rtg-eng-" + car.vid, car.eng); location.href = "/" + car.vid + "/" + (car.year ? "?y=" + car.year : ""); };
  const chips = (g, skip) => ordered(g).filter(c => c.id != skip).map(c => `<button type="button" class="gchip" data-go="${esc(c.id)}">${c.id == g.def ? "★ " : ""}${esc(label(c))}</button>`).join("");
  const onGo = el => el.addEventListener("click", e => { const b = e.target.closest("[data-go]"); if (!b) return; const c = get().cars.find(x => x.id == b.dataset.go); if (c) go(c); });
  badge();

  // Home: quick switch
  const mg = $("#mygar");
  if (mg) { const g = get(); if (g.cars.length) { mg.innerHTML = `<span class="gl">My Garage</span>${chips(g)}<a href="/garage/">Manage</a>`; mg.hidden = false; onGo(mg); } }

  // Vehicle page: save
  const box = $("#gsave");
  if (box) {
    box.hidden = false;
    const vid = box.dataset.vid, name = box.dataset.name, f = $("#gsform"), btn = $("#gsbtn"), msg = $("#gsmsg"), oth = $("#gother");
    const qy = new URLSearchParams(location.search).get("y");
    const show = () => {
      const g = get(), mine = g.cars.filter(c => c.vid == vid);
      if (mine.length) { btn.textContent = "Save another"; btn.className = "btn"; msg.innerHTML = `✓ In My Garage as <b>${esc(label(mine[0], name))}</b>. <a href="/garage/">Edit</a>`; }
      else { btn.textContent = "Save to My Garage"; btn.className = "btn r"; msg.textContent = ""; }
      const others = g.cars.filter(c => c.vid != vid), o = others.length ? chips({ ...g, cars: others }) : "";
      oth.innerHTML = o ? `<span class="gl">Switch to</span>${o}` : ""; oth.hidden = !o;
    };
    onGo(oth);
    btn.onclick = () => {
      f.hidden = false; btn.hidden = true;
      if (qy && [...f.elements.year.options].some(o => o.value == qy)) f.elements.year.value = qy;
      const e = load("rtg-eng-" + vid, ""); if ([...f.elements.eng.options].some(o => o.value == e)) f.elements.eng.value = e;
      f.elements.year.focus();
    };
    $("#gscancel").onclick = () => { f.hidden = true; btn.hidden = false; };
    f.onsubmit = e => {
      e.preventDefault();
      const g = get(), car = { id: uid(), vid, name, year: +f.elements.year.value || null, eng: f.elements.eng.value || "", nick: f.elements.nick.value.trim().slice(0, 30), at: new Date().toISOString() };
      g.cars.push(car); if (!g.def) g.def = car.id; put(g);
      if (car.eng) save("rtg-eng-" + vid, car.eng);
      f.reset(); f.hidden = true; btn.hidden = false; show();
    };
    show();
  }

  // Garage page
  const gp = $("#garage");
  if (gp) {
    const yearsOf = v => { const a = []; for (let y = v.y[1]; y >= v.y[0]; y--) a.push(y); return a; };
    const render = () => {
      const g = get();
      if (!g.cars.length) { gp.innerHTML = `<div class="gempty"><p><b>No vehicles yet.</b></p><p>Pick your vehicle, then tap <b>Save to My Garage</b> on its page.</p><a class="btn r" href="/">Pick your vehicle</a></div>`; return; }
      gp.innerHTML = ordered(g).map(c => {
        const v = VD.find(x => x.id == c.vid) || { y: [c.year, c.year], e: [] };
        return `<div class="gcar" data-id="${esc(c.id)}"><div class="gtop"><div><b class="gn">${esc(c.nick || vname(c))}</b>${c.id == g.def ? ' <span class="gdef">★ Default</span>' : ""}<div class="sub">${esc(c.nick ? vname(c) : "")}${c.nick && c.eng ? " · " : ""}${esc(c.eng || "")}</div></div>
<div class="gact"><button type="button" class="btn r" data-act="open">Open repairs</button>${c.id == g.def ? "" : '<button type="button" class="btn" data-act="def">Make default</button>'}<button type="button" class="btn" data-act="edit">Edit</button><button type="button" class="btn" data-act="rm">Remove</button></div></div>
<form class="gform" hidden><label>Year<select name="year"><option value="">Not set</option>${yearsOf(v).map(y => `<option${y == c.year ? " selected" : ""}>${y}</option>`).join("")}</select></label>
<label>Engine<select name="eng"><option value="">Not sure</option>${v.e.map(e => `<option${e == c.eng ? " selected" : ""}>${esc(e)}</option>`).join("")}</select></label>
<label class="wide">Nickname<input name="nick" maxlength="30" value="${esc(c.nick || "")}" autocomplete="off"></label>
<div class="wide gbtns"><button class="btn r" type="submit">Save changes</button><button class="btn" type="button" data-act="cancel">Cancel</button></div></form></div>`;
      }).join("");
    };
    gp.addEventListener("click", e => {
      const b = e.target.closest("[data-act]"); if (!b) return;
      const card = b.closest(".gcar"), id = card.dataset.id, g = get(), c = g.cars.find(x => x.id == id); if (!c) return;
      const act = b.dataset.act;
      if (act == "open") go(c);
      else if (act == "def") { g.def = id; put(g); render(); }
      else if (act == "edit") { card.querySelector("form").hidden = false; card.querySelector(".gact").hidden = true; }
      else if (act == "cancel") { card.querySelector("form").hidden = true; card.querySelector(".gact").hidden = false; }
      else if (act == "rm") {
        if (b.dataset.sure) { g.cars = g.cars.filter(x => x.id != id); put(g); render(); }
        else { b.dataset.sure = 1; b.textContent = "Tap again to remove"; setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.textContent = "Remove"; } }, 4000); }
      }
    });
    gp.addEventListener("submit", e => {
      e.preventDefault();
      const f = e.target, id = f.closest(".gcar").dataset.id, g = get(), c = g.cars.find(x => x.id == id); if (!c) return;
      c.year = +f.elements.year.value || null; c.eng = f.elements.eng.value || ""; c.nick = f.elements.nick.value.trim().slice(0, 30); put(g);
      if (c.eng) save("rtg-eng-" + c.vid, c.eng);
      render();
    });
    render();
  }
}
