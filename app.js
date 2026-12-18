// RightToolGarage client script: vehicle picker (home) and job page checklist
{
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const save = (k, x) => { try { localStorage.setItem(k, JSON.stringify(x)) } catch (e) {} };
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch (e) { return d } };

// Picker
const vd = $("#vdata");
if (vd) {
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
  $("#pk").onsubmit = e => { e.preventDefault(); if (!md.value) return; if (en.value) save("rtg-eng-" + md.value, en.value); location.href = "/" + md.value + "/" };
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
