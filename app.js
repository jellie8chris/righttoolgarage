// RightToolGarage client script: vehicle picker (home) and job page checklist

// Year > make > model > engine dropdowns, shared by the home picker and the My Garage add form
const rtgCascade = (V, y, mk, md, en, onState) => {
  const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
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
    en.disabled = !es.length; onState();
  };
  y.addEventListener("change", fillMake); mk.addEventListener("change", fillModel); md.addEventListener("change", fillEng);
  const hint = () => md.value ? "" : !y.value ? "Choose year, make and model to continue." : !mk.value ? "Now choose the make." : "Now choose the model.";
  // refresh keeps any choices the browser restored (back button), or clears the lists after a form reset
  const refresh = () => { const m = mk.value, d = md.value, e = en.value; fillMake(); mk.value = m; fillModel(); md.value = d; fillEng(); en.value = e; onState(); };
  return { refresh, hint, pick: () => V.find(v => v.id == md.value) };
};

{
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const save = (k, x) => { try { localStorage.setItem(k, JSON.stringify(x)) } catch (e) {} };
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch (e) { return d } };

// Picker
const vd = $("#vdata");
if (vd && $("#pk")) {
  const V = JSON.parse(vd.textContent), y = $("#y"), mk = $("#mk"), md = $("#md"), en = $("#en"), go = $("#gobtn");
  const c = rtgCascade(V, y, mk, md, en, () => { go.disabled = !md.value; const h = $("#hint"); if (h) h.textContent = c.hint(); });
  $("#pk").onsubmit = e => { e.preventDefault(); if (!md.value) return; if (en.value) save("rtg-eng-" + md.value, en.value); location.href = "/" + md.value + "/?y=" + y.value };
  c.refresh();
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
    const on = boxes.filter(c => c.checked), n = on.map(c => c.dataset.n);
    $("#need").innerHTML = n.length ? `<p class="sub">${n.length} item${n.length == 1 ? "" : "s"} to buy. Shop each one below.</p><ul class="slist">${on.map(c => { const a = c.closest("li").querySelector(".buy"); return `<li><span>${esc(c.dataset.n)}</span><a class="buy" href="${esc(a.href)}" target="_blank" rel="nofollow sponsored noopener">Shop</a></li>` }).join("")}</ul>` : `<p class="sub">Nothing yet. Tick the parts and tools you need to buy.</p>`;
    const sb = $("#sbar");
    if (sb) { sb.hidden = !n.length || listSeen; $("#sbn").textContent = n.length + " item" + (n.length == 1 ? "" : "s") + " on your list"; }
    return n;
  };
  let listSeen = false;
  if ("IntersectionObserver" in window && $("#list")) new IntersectionObserver(es => { listSeen = es[0].isIntersecting; draw(); }).observe($("#list"));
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
      document.querySelectorAll("a[data-eng]").forEach(a => a.href = "https://www.amazon.com/s?k=" + encodeURIComponent(a.dataset.q + (es.value ? " " + es.value : "")) + "&tag=righttoolgara-20");
      document.querySelectorAll("a[data-yt]").forEach(a => a.href = "https://www.youtube.com/results?search_query=" + encodeURIComponent(a.dataset.yt + (es.value ? " " + es.value : "")));
    };
    const saved = load(k, ""); if ([...es.options].some(o => o.value == saved)) es.value = saved;
    es.onchange = () => { save(k, es.value); upd(); draw() }; upd(); draw();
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

// My Garage: saved on the device, synced to a Supabase account when signed in
{
  const $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const save = (k, x) => { try { localStorage.setItem(k, JSON.stringify(x)) } catch (e) {} };
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch (e) { return d } };

  // --- account (Supabase), loaded only when needed ---
  const SB_URL = "https://lxcfkxnknbvavszyqidl.supabase.co", SB_KEY = "sb_publishable_GRwwfbCINLaro2R0p-XQnQ__CgnD4n3";
  const SB_TOKEN = "sb-lxcfkxnknbvavszyqidl-auth-token";
  let sbp = null;
  const sb = () => sbp ??= new Promise((res, rej) => {
    const make = () => res(window.supabase.createClient(SB_URL, SB_KEY));
    if (window.supabase) return make();
    const s = document.createElement("script"); s.src = "/vendor/supabase-2.120.1.js"; s.onload = make; s.onerror = () => { sbp = null; rej(new Error("Couldn't load sign-in. Check your connection.")); };
    document.head.append(s);
  });
  const hasSession = () => { try { return !!localStorage.getItem(SB_TOKEN) } catch (e) { return false } };
  // Links from our emails (password reset) land with details in the URL hash
  const AH = location.hash, hp = new URLSearchParams(AH.slice(1));
  let recovery = hp.get("type") == "recovery" && hp.has("access_token");
  let linkErr = hp.get("error_description") ? (/expired|invalid/i.test(hp.get("error_description")) ? "That link has expired or was already used. Enter your email to get a new one." : hp.get("error_description")) : "";
  if ((recovery || linkErr) && location.pathname != "/account/") location.replace("/account/" + AH);
  const user = async () => { if (!hasSession()) return null; try { const c = await sb(); const { data } = await c.auth.getSession(); return data.session ? data.session.user : null; } catch (e) { return null } };

  const GK = "rtg-garage";
  const get = () => { const g = load(GK, null); return g && Array.isArray(g.cars) ? g : { v: 1, cars: [], def: null }; };
  const fixDef = g => { if (!g.cars.some(c => c.id == g.def)) g.def = g.cars[0] ? g.cars[0].id : null; return g; };
  const announce = () => document.dispatchEvent(new Event("rtg-garage"));
  let pushT = null;
  const put = g => { save(GK, fixDef(g)); announce(); if (hasSession()) { clearTimeout(pushT); pushT = setTimeout(() => push(get()).catch(() => {}), 300); } };
  const toRows = (g, uid) => g.cars.map(c => ({ user_id: uid, id: c.id, vid: c.vid, name: c.name || null, year: c.year || null, eng: c.eng || null, nick: c.nick || null, is_default: c.id == g.def }));
  const fromRows = rows => fixDef({ v: 1, cars: rows.map(r => ({ id: r.id, vid: r.vid, name: r.name || "", year: r.year || null, eng: r.eng || "", nick: r.nick || "", at: r.created_at })), def: (rows.find(r => r.is_default) || {}).id || null });
  async function push(g) {
    const u = await user(); if (!u) return; const c = await sb();
    const rows = toRows(g, u.id);
    if (rows.length) { const { error } = await c.from("garage_cars").upsert(rows, { onConflict: "user_id,id" }); if (error) throw error; }
    const ids = g.cars.map(x => x.id).filter(x => /^[a-z0-9]+$/i.test(x));
    const q = c.from("garage_cars").delete().eq("user_id", u.id);
    const { error } = ids.length ? await q.not("id", "in", `(${ids.join(",")})`) : await q;
    if (error) throw error;
  }
  async function pull() {
    const u = await user(); if (!u) return null; const c = await sb();
    const { data, error } = await c.from("garage_cars").select("*").order("created_at");
    if (error) throw error; return data;
  }
  async function mergeAfterLogin() {
    const rows = await pull(); if (!rows) return;
    const srv = fromRows(rows), loc = get(), ids = new Set(srv.cars.map(c => c.id));
    const g = { v: 1, cars: [...srv.cars, ...loc.cars.filter(c => !ids.has(c.id))], def: srv.def || loc.def };
    save(GK, fixDef(g)); announce(); await push(get());
  }
  // On load: if signed in, refresh the garage from the account
  if (hasSession()) pull().then(rows => { if (rows) { save(GK, fromRows(rows)); announce(); } }).catch(() => {});

  // Sign-up / sign-in form, used on the account page and when saving a vehicle
  const friendly = m => /Invalid login/i.test(m) ? "That email and password don't match." : /already registered/i.test(m) ? "That email already has an account. Try Sign in." : /rate limit/i.test(m) ? "Too many emails were sent just now. Please try again in a little while." : /should be different/i.test(m) ? "Pick a password that's different from your old one." : m;
  const authForm = (el, onDone, mode = "signup", note = "") => {
    let email = "";
    const draw = () => {
      const reset = mode == "reset", su = mode == "signup";
      el.innerHTML = `<div class="atabs" role="tablist"><button type="button" role="tab" data-m="signup" aria-selected="${su}">Create account</button><button type="button" role="tab" data-m="signin" aria-selected="${!su}">Sign in</button></div>
${note ? `<p class="aerr">${esc(note)}</p>` : ""}${reset ? `<p class="sub" style="margin:10px 0 0">Enter your email and we'll send you a link to set a new password.</p>` : ""}
<form class="gform aform"><label class="wide">Email<input type="email" name="email" required autocomplete="email" value="${esc(email)}"></label>
${reset ? "" : `<label class="wide">Password${su ? ' <span class="opt">(8+ characters)</span>' : ""}<input type="password" name="pw" required minlength="${su ? 8 : 1}" autocomplete="${su ? "new-password" : "current-password"}"></label>`}
<div class="wide gbtns"><button class="btn r" type="submit">${su ? "Create account" : reset ? "Send reset link" : "Sign in"}</button>${mode == "signin" ? '<button type="button" class="linkbtn" data-m="reset">Forgot password?</button>' : reset ? '<button type="button" class="linkbtn" data-m="signin">Back to sign in</button>' : ""}</div><p class="wide aerr" aria-live="polite"></p></form>`;
      note = "";
      el.querySelectorAll("[data-m]").forEach(b => b.onclick = () => { email = el.querySelector("input[name=email]").value; mode = b.dataset.m; draw(); });
      const f = el.querySelector("form"), err = el.querySelector("form .aerr"), btn = f.querySelector("button[type=submit]");
      f.onsubmit = async e => {
        e.preventDefault(); err.textContent = ""; err.classList.remove("aok"); btn.disabled = true;
        email = f.elements.email.value.trim();
        try {
          const c = await sb();
          if (reset) {
            const { error } = await c.auth.resetPasswordForEmail(email, { redirectTo: location.origin + "/account/" });
            if (error) throw error;
            err.classList.add("aok"); err.textContent = "If that email has an account, a reset link is on its way. Check your inbox and spam folder."; btn.disabled = false; return;
          }
          const password = f.elements.pw.value;
          const { data, error } = su ? await c.auth.signUp({ email, password }) : await c.auth.signInWithPassword({ email, password });
          if (error) throw error;
          if (!data.session) { err.textContent = "Check your email to confirm your account, then sign in."; btn.disabled = false; return; }
          await mergeAfterLogin().catch(() => {});
          onDone(data.session.user);
        } catch (x) {
          err.textContent = friendly(String(x && x.message || x));
          btn.disabled = false;
        }
      };
    };
    draw();
  };
  // New password form, used after a reset link and for "Change password"
  const pwForm = (el, onDone, onCancel) => {
    el.innerHTML = `<form class="gform aform"><label class="wide">New password <span class="opt">(8+ characters)</span><input type="password" name="pw" required minlength="8" autocomplete="new-password"></label>
<div class="wide gbtns"><button class="btn r" type="submit">Save new password</button>${onCancel ? '<button type="button" class="btn" data-x>Cancel</button>' : ""}</div><p class="wide aerr" aria-live="polite"></p></form>`;
    const f = el.querySelector("form"), err = f.querySelector(".aerr"), btn = f.querySelector("button[type=submit]");
    if (onCancel) f.querySelector("[data-x]").onclick = onCancel;
    f.onsubmit = async e => {
      e.preventDefault(); err.textContent = ""; btn.disabled = true;
      try { const c = await sb(); const { error } = await c.auth.updateUser({ password: f.elements.pw.value }); if (error) throw error; onDone(); }
      catch (x) { err.textContent = friendly(String(x && x.message || x)); btn.disabled = false; }
    };
    f.elements.pw.focus();
  };

  // --- garage helpers ---
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const localOk = () => { try { return !!sessionStorage.getItem("rtg-local-ok") } catch (e) { return false } };
  const setLocalOk = () => { try { sessionStorage.setItem("rtg-local-ok", "1") } catch (e) {} };
  const ordered = g => [...g.cars].sort((a, b) => (b.id == g.def) - (a.id == g.def));
  const badge = () => { const c = $("#gc"), n = get().cars.length; if (c) { c.textContent = n; c.hidden = !n; } };
  const vdEl = $("#vdata"), VD = vdEl ? JSON.parse(vdEl.textContent) : [];
  const vname = (car, name) => { const v = VD.find(x => x.id == car.vid); return `${car.year || ""} ${name || car.name || (v ? v.make + " " + v.model : car.vid)}`.trim(); };
  const label = (car, name) => car.nick ? `${car.nick} · ${vname(car, name)}` : vname(car, name);
  const go = car => { if (car.eng) save("rtg-eng-" + car.vid, car.eng); location.href = "/" + car.vid + "/" + (car.year ? "?y=" + car.year : ""); };
  const chips = g => ordered(g).map(c => `<button type="button" class="gchip" data-go="${esc(c.id)}">${c.id == g.def ? "★ " : ""}${esc(label(c))}</button>`).join("");
  const onGo = el => el.addEventListener("click", e => { const b = e.target.closest("[data-go]"); if (!b) return; const c = get().cars.find(x => x.id == b.dataset.go); if (c) go(c); });
  document.addEventListener("rtg-garage", badge); badge();

  // Home: quick switch
  const mg = $("#mygar");
  if (mg) {
    const draw = () => { const g = get(); mg.innerHTML = g.cars.length ? `<span class="gl">My Garage</span>${chips(g)}<a href="/garage/#add">+ Add</a><a href="/garage/">Manage</a>` : ""; mg.hidden = !g.cars.length; };
    onGo(mg); draw(); document.addEventListener("rtg-garage", draw);
  }

  // Vehicle page: save
  const box = $("#gsave");
  if (box) {
    box.hidden = false;
    const vid = box.dataset.vid, name = box.dataset.name, f = $("#gsform"), btn = $("#gsbtn"), msg = $("#gsmsg"), oth = $("#gother"), ga = $("#gsauth");
    const qy = new URLSearchParams(location.search).get("y");
    const show = () => {
      const g = get(), mine = g.cars.filter(c => c.vid == vid);
      if (mine.length) { btn.textContent = "Save another"; btn.className = "btn"; msg.innerHTML = `✓ In My Garage as <b>${esc(label(mine[0], name))}</b>. <a href="/garage/">Edit</a> · <a href="/garage/#add">Add another vehicle</a>`; }
      else { btn.textContent = "Save to My Garage"; btn.className = "btn sv"; msg.textContent = ""; }
      const others = g.cars.filter(c => c.vid != vid), o = others.length ? chips({ ...g, cars: others }) : "";
      oth.innerHTML = o ? `<span class="gl">Switch to</span>${o}` : ""; oth.hidden = !o;
    };
    onGo(oth); document.addEventListener("rtg-garage", show);
    let pending = null;
    const finish = car => { const g = get(); g.cars.push(car); if (!g.def) g.def = car.id; put(g); if (car.eng) save("rtg-eng-" + vid, car.eng); pending = null; ga.hidden = true; f.reset(); f.hidden = true; btn.hidden = false; show(); };
    btn.onclick = () => {
      f.hidden = false; btn.hidden = true; ga.hidden = true;
      if (qy && [...f.elements.year.options].some(o => o.value == qy)) f.elements.year.value = qy;
      const e = load("rtg-eng-" + vid, ""); if ([...f.elements.eng.options].some(o => o.value == e)) f.elements.eng.value = e;
      f.elements.year.focus();
    };
    $("#gscancel").onclick = () => { f.hidden = true; ga.hidden = true; btn.hidden = false; pending = null; };
    f.onsubmit = e => {
      e.preventDefault();
      const car = { id: uid(), vid, name, year: +f.elements.year.value || null, eng: f.elements.eng.value || "", nick: f.elements.nick.value.trim().slice(0, 30), at: new Date().toISOString() };
      if (hasSession() || localOk()) return finish(car);
      // Signed out: offer an account, keep the vehicle ready to save
      pending = car; f.hidden = true; ga.hidden = false;
      authForm(ga.querySelector(".authbox"), () => finish(pending));
    };
    $("#gslocal").onclick = () => { setLocalOk(); if (pending) finish(pending); };
    show();
  }

  // Garage page
  const gp = $("#garage");
  if (gp) {
    const yearsOf = v => { const a = []; for (let y = v.y[1]; y >= v.y[0]; y--) a.push(y); return a; };
    const syncNote = async () => {
      const el = $("#gsync"); if (!el) return;
      const u = await user();
      el.innerHTML = u ? `Synced to your account (<b>${esc(u.email || "")}</b>). <a href="/account/">Account</a>` : `Saved on this device only. <a href="/account/?next=/garage/">Create an account or sign in</a> to keep your garage on all your devices.`;
    };
    let fresh = null;
    const render = () => {
      const g = get(), nw = fresh; fresh = null;
      const h = $("#gah"); if (h) h.textContent = g.cars.length ? "Add another vehicle" : "Add your first vehicle";
      if (!g.cars.length) { gp.innerHTML = `<div class="gempty"><p><b>No vehicles yet.</b> Add your first one below. You can add as many as you like.</p></div>`; return; }
      gp.innerHTML = ordered(g).map(c => {
        const v = VD.find(x => x.id == c.vid) || { y: [c.year, c.year], e: [] };
        return `<div class="gcar${c.id == nw ? " gnew" : ""}" data-id="${esc(c.id)}"><div class="gtop"><div><b class="gn">${esc(c.nick || vname(c))}</b>${c.id == g.def ? ' <span class="gdef">★ Default</span>' : ""}<div class="sub">${esc(c.nick ? vname(c) : "")}${c.nick && c.eng ? " · " : ""}${esc(c.eng || "")}</div></div>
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
      else if (act == "def") { g.def = id; put(g); }
      else if (act == "edit") { card.querySelector("form").hidden = false; card.querySelector(".gact").hidden = true; }
      else if (act == "cancel") { card.querySelector("form").hidden = true; card.querySelector(".gact").hidden = false; }
      else if (act == "rm") {
        if (b.dataset.sure) { g.cars = g.cars.filter(x => x.id != id); put(g); }
        else { b.dataset.sure = 1; b.textContent = "Tap again to remove"; setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.textContent = "Remove"; } }, 4000); }
      }
    });
    gp.addEventListener("submit", e => {
      e.preventDefault();
      const f = e.target, id = f.closest(".gcar").dataset.id, g = get(), c = g.cars.find(x => x.id == id); if (!c) return;
      c.year = +f.elements.year.value || null; c.eng = f.elements.eng.value || ""; c.nick = f.elements.nick.value.trim().slice(0, 30); put(g);
      if (c.eng) save("rtg-eng-" + c.vid, c.eng);
    });
    document.addEventListener("rtg-garage", () => { render(); syncNote(); });
    render(); syncNote();

    // Add vehicles right here, one after another
    const af = $("#gaform");
    if (af) {
      const sec = $("#add"), ay = $("#gay"), amk = $("#gamk"), amd = $("#gamd"), aen = $("#gaen"), abtn = $("#gabtn"), aga = $("#gaauth"), amsg = $("#gamsg");
      sec.hidden = false;
      const ac = rtgCascade(VD, ay, amk, amd, aen, () => { abtn.disabled = !amd.value; $("#gahint").textContent = ac.hint(); });
      let pending = null;
      const finish = car => {
        const g = get(); g.cars.push(car); if (!g.def) g.def = car.id; fresh = car.id; put(g);
        if (car.eng) save("rtg-eng-" + car.vid, car.eng);
        pending = null; aga.hidden = true; af.hidden = false; af.reset(); ac.refresh();
        amsg.innerHTML = `✓ Added <b>${esc(label(car))}</b>. Add another below, or <a href="/${esc(car.vid)}/${car.year ? "?y=" + car.year : ""}">open its repairs</a>.`;
        amsg.hidden = false;
      };
      af.onsubmit = e => {
        e.preventDefault(); const v = ac.pick(); if (!v) return;
        const car = { id: uid(), vid: v.id, name: v.make + " " + v.model, year: +ay.value || null, eng: aen.value || "", nick: af.elements.nick.value.trim().slice(0, 30), at: new Date().toISOString() };
        amsg.hidden = true;
        if (hasSession() || localOk()) return finish(car);
        // Signed out: offer an account once, keep the vehicle ready to save
        pending = car; af.hidden = true; aga.hidden = false;
        authForm(aga.querySelector(".authbox"), () => finish(pending));
      };
      $("#galocal").onclick = () => { setLocalOk(); if (pending) finish(pending); };
      ac.refresh();
      if (location.hash == "#add") sec.scrollIntoView();
    }
  }

  // Account page
  const ac = $("#acct");
  if (ac) {
    const next = new URLSearchParams(location.search).get("next");
    const safeNext = next && /^\/[a-z0-9\-\/]*$/i.test(next) ? next : null;
    let done = "";
    const draw = async () => {
      ac.innerHTML = `<p class="sub">Loading...</p>`;
      if (recovery) {
        // Arrived from a password reset email: supabase-js reads the link and signs the person in
        let ok = false; try { const c = await sb(); const { data } = await c.auth.getSession(); ok = !!data.session; } catch (e) {}
        recovery = false;
        if (ok) {
          ac.innerHTML = `<h2 style="margin-top:0">Set a new password</h2><div class="authbox"></div>`;
          pwForm(ac.querySelector(".authbox"), async () => { await mergeAfterLogin().catch(() => {}); done = "Your password was updated. You're signed in."; draw(); });
          return;
        }
        ac.innerHTML = `<div class="authbox"></div>`;
        authForm(ac.querySelector(".authbox"), () => draw(), "reset", "That reset link didn't work. Enter your email to get a new one.");
        return;
      }
      if (linkErr) {
        const m = linkErr; linkErr = ""; try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {}
        ac.innerHTML = `<div class="authbox"></div>`;
        authForm(ac.querySelector(".authbox"), () => { if (safeNext) location.href = safeNext; else draw(); }, "reset", m);
        return;
      }
      const u = await user();
      if (!u) {
        ac.innerHTML = `<p>Create a free account to keep <b>My Garage</b> on your phone and computer. Repair guides never need an account.</p><div class="authbox"></div>`;
        authForm(ac.querySelector(".authbox"), () => { if (safeNext) location.href = safeNext; else draw(); });
        return;
      }
      ac.innerHTML = `${done ? `<p class="aok">${esc(done)}</p>` : ""}<p>Signed in as <b>${esc(u.email || "")}</b>.</p><p><a class="btn r" href="/garage/">Go to My Garage</a> <button type="button" class="btn" id="so">Sign out</button></p>
<h2>Password</h2><div id="cpw"></div>
<h2>Delete account</h2><p class="sub">This removes your account and your saved vehicles from our servers. It can't be undone.</p><button type="button" class="btn" id="del">Delete my account</button><p class="aerr" id="derr" aria-live="polite"></p>`;
      done = "";
      const cpw = () => { $("#cpw").innerHTML = `<button type="button" class="btn" id="cpb">Change password</button>`; $("#cpb").onclick = () => pwForm($("#cpw"), () => { done = "Your password was updated."; draw(); }, cpw); };
      cpw();
      $("#so").onclick = async () => { const c = await sb(); await c.auth.signOut(); save(GK, { v: 1, cars: [], def: null }); announce(); draw(); };
      $("#del").onclick = async e => {
        const b = e.target;
        if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = "Tap again to delete for good"; return; }
        b.disabled = true;
        try { const c = await sb(); const { error } = await c.rpc("delete_my_account"); if (error) throw error; await c.auth.signOut(); save(GK, { v: 1, cars: [], def: null }); announce(); ac.innerHTML = `<p><b>Your account was deleted.</b></p><p><a href="/">Back to RightToolGarage</a></p>`; }
        catch (x) { $("#derr").textContent = "Couldn't delete right now: " + (x.message || x); b.disabled = false; }
      };
    };
    draw();
  }
}
