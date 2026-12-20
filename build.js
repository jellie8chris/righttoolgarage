// Builds the static RightToolGarage site into ../site-out
// Run: node build.js
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { T, V, J } from "./data.js";

const SITE = "https://righttoolgarage.com";
const OUT = path.resolve(path.dirname(new URL(import.meta.url).pathname), process.env.OUT_DIR || "../site-out");
const here = path.dirname(new URL(import.meta.url).pathname);
const truck = fs.readFileSync(path.join(here, "truck.svg.txt"), "utf8");

const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const yrs = v => v.y[0] + "-" + v.y[1];
const vName = v => v.make + " " + v.model;
// keep "F-150" and "2015-2020" from breaking at the hyphen in big titles
const nb = s => esc(s).replace(/(\S+-\S+)/g, '<span class="nw">$1</span>');
const AMZ_TAG = "righttoolgara-20";
const amz = q => "https://www.amazon.com/s?k=" + encodeURIComponent(q) + "&tag=" + AMZ_TAG;
const yt = q => "https://www.youtube.com/results?search_query=" + encodeURIComponent(q);
const ytName = v => v.model.replace(/\s*\(.*?\)/g, "").split(" / ")[0];
const ytJob = j => /replacement|change/i.test(j.name) ? j.name.toLowerCase() : j.name.toLowerCase() + " replacement";
const vUrl = v => `/${v.id}/`;
const jUrl = (v, j) => `/${v.id}/${j.id}/`;
const rUrl = j => `/repairs/${j.id}/`;
const engines = v => v.eng.split(/,\s*(?![^()]*\))/).map(s => s.trim()).filter(Boolean);
// short job names for page titles and searches ("2015-2020 Ford F-150 front brakes")
const SHORT = { "front-brakes": "Front Brakes", "rear-brakes": "Rear Brakes", "battery": "Battery", "oil-change": "Oil Change", "spark-plugs": "Spark Plugs", "alternator": "Alternator", "starter": "Starter", "serpentine-belt": "Serpentine Belt", "headlight-bulb": "Headlight Bulb", "cabin-air-filter": "Cabin Air Filter", "engine-air-filter": "Engine Air Filter" };
const short = j => SHORT[j.id] || j.name;
const shortS = j => short(j)[0] + short(j).slice(1).toLowerCase();
const yearList = v => Array.from({ length: v.y[1] - v.y[0] + 1 }, (_, i) => v.y[0] + i);
const fitsLine = v => `Fits ${yearList(v).join(", ")} ${vName(v)}.`;
const baseModel = v => ytName(v).toLowerCase();
const siblings = v => V.filter(x => x.id != v.id && x.make == v.make && baseModel(x) == baseModel(v)).sort((a, b) => b.y[0] - a.y[0]);
const sameMake = (v, n) => V.filter(x => x.make == v.make && baseModel(x) != baseModel(v) && x.y[1] >= v.y[0] - 3 && x.y[0] <= v.y[1] + 3).sort((a, b) => a.model.localeCompare(b.model)).filter((x, i, a) => a.findIndex(y => baseModel(y) == baseModel(x)) == i).slice(0, n);
const ldScript = o => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, "\\u003c")}</script>`;
const crumbLd = list => ({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: list.map(([name, url], i) => ({ "@type": "ListItem", position: i + 1, name, item: SITE + url })) });
const ENG = new Set(["oil-change", "spark-plugs", "alternator", "starter", "serpentine-belt", "engine-air-filter"]);

function page({ title, desc, url, body, extraHead = "" }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE}${url}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${SITE}${url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="RightToolGarage">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700&family=Barlow:wght@400;500;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/style.css">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<meta name="theme-color" content="#16181b">
${extraHead}
</head>
<body>
<nav><div class="w"><a href="/" class="logo"><img src="/favicon.svg" alt="" width="28" height="28"><b>Right<span>Tool</span>Garage</b></a><div class="srch"><label for="q" class="vh">Search vehicles and repairs</label><input id="q" type="search" placeholder="Search: civic oil change" autocomplete="off"><div id="qr" role="listbox"></div></div><div class="links"><a href="/all/">Vehicles</a><a href="/repairs/">Repairs</a><a href="/garage/" class="glink">My Garage<span id="gc" class="gc" hidden></span></a></div></div></nav>
<div class="note"><div class="w">Beta: guides are still being checked. Confirm sizes with your service manual.</div></div>
${body}
<footer><div class="w"><div><b class="fb"><img src="/favicon.svg" alt="" width="22" height="22">Right<span>Tool</span>Garage</b><p>Parts and tool checklists for DIY car repairs.</p><p class="disc">As an Amazon Associate, RightToolGarage earns from qualifying purchases.</p></div><div class="fl"><a href="/all/">All vehicles</a><a href="/repairs/">All repairs</a><a href="/garage/">My Garage</a><a href="/account/">Account</a><a href="/about/">About and disclaimer</a></div></div></footer>
<script src="/app.js" defer></script>
</body>
</html>
`;
}

const card = (href, small, h, tag) => `<a class="card" href="${href}"><small>${esc(small)}</small><h3>${esc(h)}</h3>${tag ? `<span class="tag">${esc(tag)}</span>` : ""}</a>`;

function home() {
  const years = [...new Set(V.flatMap(v => { const a = []; for (let i = v.y[0]; i <= v.y[1]; i++) a.push(i); return a; }))].sort((a, b) => b - a);
  const pickData = V.map(v => ({ id: v.id, make: v.make, model: v.model, y: v.y, e: engines(v) }));
  const pop = ["front-brakes", "oil-change", "battery", "spark-plugs", "serpentine-belt", "rear-brakes"].map(id => J.find(j => j.id == id)).filter(Boolean);
  const body = `<section class="hero"><div class="w"><div>
<h1>Know what you need before you start the repair</h1>
<p>Pick your car and a repair to get the parts list, the tools and socket sizes, and short steps.</p>
<div id="mygar" class="mygar" hidden></div>
<form class="pick" id="pk"><label>Year<select id="y"><option value="">Choose year</option>${years.map(y => `<option>${y}</option>`).join("")}</select></label>
<label>Make<select id="mk" disabled><option value="">Choose make</option></select></label>
<label>Model<select id="md" disabled><option value="">Choose model</option></select></label>
<label><span>Engine <span class="opt">(optional)</span></span><select id="en" disabled><option value="">Choose engine</option></select></label>
<button class="go" id="gobtn" disabled>Show repairs for my car</button>
<p class="hint" id="hint" aria-live="polite">Choose year, make and model to continue.</p></form></div>${truck}</div></section>
<main><div class="w"><div class="hrow"><h2>Popular repairs</h2><a href="/repairs/">All repairs &rarr;</a></div><div class="rows pop">
${pop.map(j => `<a class="rl" href="${rUrl(j)}"><b>${esc(j.name)}</b><span class="meta">${esc(j.diff)} · ${esc(j.time)}</span></a>`).join("")}
</div><p class="more">Looking for a specific vehicle? <a href="/all/">Browse all ${V.length} vehicles</a> or use the search at the top.</p>
</div></main>
<script type="application/json" id="vdata">${JSON.stringify(pickData).replace(/</g, "\\u003c")}</script>`;
  return page({ title: "RightToolGarage: parts and tools for your car repair", desc: "Choose your car and repair to get a parts list, the tools and socket sizes you need, and step-by-step guidance.", url: "/", body, extraHead: ldScript({ "@context": "https://schema.org", "@graph": [{ "@type": "WebSite", name: "RightToolGarage", url: SITE + "/" }, { "@type": "Organization", name: "RightToolGarage", url: SITE + "/", logo: SITE + "/icon-512.png" }] }) });
}

function garage() {
  const pickData = V.map(v => ({ id: v.id, make: v.make, model: v.model, y: v.y, e: engines(v) }));
  const years = [...new Set(V.flatMap(v => { const a = []; for (let i = v.y[0]; i <= v.y[1]; i++) a.push(i); return a; }))].sort((a, b) => b - a);
  const body = `<main><div class="w" style="max-width:900px"><div class="crumb"><a href="/">Home</a> / My Garage</div><h1 style="font-size:clamp(34px,5vw,48px)">My Garage</h1>
<p class="sub">Save all your vehicles to jump straight to their repairs. Your default vehicle shows first.</p>
<div id="garage"><noscript><p>My Garage needs JavaScript turned on.</p></noscript></div>
<p class="sub gnote" id="gsync"></p>
<section class="gadd" id="add" hidden><h2 id="gah">Add a vehicle</h2><p class="sub">Add as many as you like. Each one is saved as soon as you add it.</p>
<p class="gamsg" id="gamsg" aria-live="polite" hidden></p>
<form id="gaform" class="gform"><label>Year<select id="gay" name="year"><option value="">Choose year</option>${years.map(y => `<option>${y}</option>`).join("")}</select></label>
<label>Make<select id="gamk" disabled><option value="">Choose make</option></select></label>
<label>Model<select id="gamd" disabled><option value="">Choose model</option></select></label>
<label><span>Engine <span class="opt">(optional)</span></span><select id="gaen" disabled><option value="">Choose engine</option></select></label>
<label class="wide"><span>Nickname <span class="opt">(optional)</span></span><input name="nick" maxlength="30" placeholder="Truck, Daily driver..." autocomplete="off"></label>
<button class="go wide" id="gabtn" disabled>Add to My Garage</button><p class="wide hint" id="gahint" aria-live="polite">Choose year, make and model to continue.</p></form>
<div id="gaauth" class="gauth" hidden><p><b>Keep your garage on every device.</b> Create a free account or sign in, and your vehicle is saved right after.</p><div class="authbox"></div><button type="button" class="linkbtn" id="galocal">No thanks, just save it on this device</button></div>
</section></div></main>
<script type="application/json" id="vdata">${JSON.stringify(pickData).replace(/</g, "\\u003c")}</script>`;
  return page({ title: "My Garage | RightToolGarage", desc: "Your saved vehicles on RightToolGarage.", url: "/garage/", body, extraHead: '<meta name="robots" content="noindex">' });
}

function account() {
  const body = `<main><div class="w" style="max-width:640px"><div class="crumb"><a href="/">Home</a> / Account</div><h1 style="font-size:clamp(34px,5vw,48px)">Your account</h1>
<div id="acct"><noscript><p>Accounts need JavaScript turned on.</p></noscript></div>
<p class="sub" style="margin-top:24px">We only store your email and the vehicles you save. See <a href="/about/#privacy">privacy</a>.</p></div></main>`;
  return page({ title: "Your account | RightToolGarage", desc: "Sign in to keep My Garage on all your devices.", url: "/account/", body, extraHead: '<meta name="robots" content="noindex">' });
}

function all() {
  const body = `<main><div class="w"><div class="crumb"><a href="/">Home</a> / All vehicles</div><h1 style="font-size:44px">All vehicles</h1><p class="sub">${V.length} vehicles and ${J.length} repair jobs so far.</p><div class="grid">${[...V].sort((a, b) => vName(a).localeCompare(vName(b))).map(v => card(vUrl(v), yrs(v), vName(v), v.eng)).join("")}</div></div></main>`;
  return page({ title: "All vehicles | RightToolGarage", desc: "Every vehicle on RightToolGarage with parts and tool lists for common DIY repairs.", url: "/all/", body });
}

const GROUPS = [["common", "Most common", ["oil-change", "battery", "front-brakes"]], ["maint", "Maintenance", ["oil-change", "engine-air-filter", "cabin-air-filter", "spark-plugs", "serpentine-belt"]], ["brakes", "Brakes", ["front-brakes", "rear-brakes"]], ["elec", "Electrical & starting", ["battery", "alternator", "starter", "headlight-bulb"]]];
const splitTop = s => String(s).split(/,\s*(?![^()]*\))/).map(x => x.trim()).filter(Boolean);
function vehicle(v) {
  const row = j => `<a class="rl" href="${jUrl(v, j)}"><b>${esc(j.name)}</b><span class="meta">${esc(j.diff)} · ${esc(j.time)}</span></a>`;
  const panel = ([g, label, ids]) => `<div class="rp" data-g="${g}"><h3>${esc(label)}</h3><div class="rows">${ids.map(id => J.find(j => j.id == id)).filter(Boolean).map(row).join("")}</div>${g == "common" ? `<button type="button" class="seeall" data-t="all">See all ${J.length} repairs &rarr;</button>` : ""}</div>`;
  const engs = splitTop(v.eng), wheel = [`${v.lug} lug ${/lug bolts/.test(v.lugNote || "") ? "bolts" : "nuts"}`, `${v.lugT} lb-ft torque`];
  const body = `<main><div class="w"><div class="crumb"><a href="/">Home</a> / ${esc(vName(v))}</div>
<h1 style="font-size:clamp(32px,5vw,48px)">${nb(yrs(v) + " " + vName(v))} repair jobs</h1>
<p class="sub fitsv">${esc(fitsLine(v))}</p>
<dl class="specs" aria-label="Vehicle details"><div><dt>${engs.length > 1 ? "Engines" : "Engine"}</dt><dd>${engs.map(e => `<span>${esc(e)}</span>`).join("")}</dd></div><div><dt>Wheels</dt><dd>${wheel.map(x => `<span>${esc(x)}</span>`).join("")}</dd></div></dl>
<div class="gsave" id="gsave" hidden data-vid="${v.id}" data-name="${esc(vName(v))}"><div class="gsrow"><button type="button" class="btn sv" id="gsbtn">Save to My Garage</button><span id="gsmsg" class="sub" aria-live="polite"></span></div>
<form id="gsform" class="gform" hidden><label>Year<select name="year" required><option value="">Choose year</option>${Array.from({ length: v.y[1] - v.y[0] + 1 }, (_, i) => v.y[1] - i).map(y => `<option>${y}</option>`).join("")}</select></label>
<label><span>Engine <span class="opt">(optional)</span></span><select name="eng"><option value="">Not sure</option>${engines(v).map(e => `<option>${esc(e)}</option>`).join("")}</select></label>
<label class="wide"><span>Nickname <span class="opt">(optional)</span></span><input name="nick" maxlength="30" placeholder="Truck, Daily driver..." autocomplete="off"></label>
<div class="wide gbtns"><button class="btn r" type="submit">Save</button><button class="btn" type="button" id="gscancel">Cancel</button></div></form>
<div id="gsauth" class="gauth" hidden><p><b>Keep your garage on every device.</b> Create a free account or sign in, and your vehicle is saved right after.</p><div class="authbox"></div><button type="button" class="linkbtn" id="gslocal">No thanks, just save it on this device</button></div>
<div id="gother" class="gother" hidden></div></div>
<section class="repairs" aria-labelledby="ch"><h2 id="ch">Choose a repair <span class="cnt">(${J.length})</span></h2>
<div class="tabs" role="tablist" hidden>${GROUPS.map(([g, label]) => `<button type="button" role="tab" data-t="${g}">${esc(label)}</button>`).join("")}<button type="button" role="tab" data-t="all">All ${J.length}</button></div>
${GROUPS.map(panel).join("\n")}
</section>
${siblings(v).length ? `<h2>Other ${esc(vName(v))} years</h2><div class="grid">${siblings(v).map(x => card(vUrl(x), yrs(x), x.make + " " + x.model, x.eng)).join("")}</div>` : ""}
</div></main>`;
  return page({ title: `${yrs(v)} ${vName(v)} DIY Repairs: Socket Sizes, Parts & Tools`, desc: `Socket sizes, parts lists and tools for ${J.length} DIY repairs on the ${yrs(v)} ${vName(v)}: brakes, battery, oil change, spark plugs, belt and filters. ${v.lug} lug nuts, ${v.lugT} lb-ft.`, url: vUrl(v), body, extraHead: ldScript(crumbLd([["Home", "/"], [yrs(v) + " " + vName(v), vUrl(v)]])) });
}

function safety(j, tools) {
  const a = ["Park on flat ground with the engine off and cool."];
  if (tools.some(t => t.name.startsWith("Jack stands"))) a.push("Never get under a vehicle held up only by a jack. Use jack stands on solid ground.");
  if (["battery", "alternator", "starter"].includes(j.id)) a.push("Disconnect the negative battery terminal first, and keep metal tools off both terminals.");
  if (j.id.includes("brakes")) a.push("Brakes are safety parts. Torque every bolt and test the pedal before you drive.");
  a.push("Wear safety glasses and gloves.");
  return a;
}
function sizes(v, tools) {
  const m = new Map([[v.lug, /lug bolts/.test(v.lugNote || "") ? "Lug bolts" : "Lug nuts"]]);
  for (const t of tools) {
    if (!t.size || !/^\d/.test(t.size)) continue;
    const label = t.name.replace(t.size, "").replace(/ (socket|wrench).*/i, "").trim() || "Battery terminals";
    m.set(t.size, m.has(t.size) ? m.get(t.size) + ", " + label.toLowerCase() : label);
  }
  return [...m].sort((a, b) => parseFloat(a[0]) - parseFloat(b[0]));
}
// The short answer people search for: socket sizes, lug torque, parts. Unchecked sizes say so.
function quick(v, j, tools, parts) {
  const chk = v.chk || [];
  const lugTool = tools.find(t => /lug (nut|bolt) socket/.test(t.note));
  const bolt = /lug bolts/.test(v.lugNote || "") ? "lug bolt" : "lug nut";
  const sized = tools.filter(t => t.size && /\d/.test(t.size)).map(t => ({ txt: `${t.size} ${t.name.replace(t.size, "").replace(/\s+/g, " ").trim().replace(/^(\w)/, c => c.toLowerCase())}`, unsure: t.unsure }));
  if (lugTool) sized.unshift({ txt: `${v.lug} ${bolt} socket`, unsure: !chk.includes("lug") });
  const mark = x => x.txt + (x.unsure ? " (to confirm)" : "");
  const list = a => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1];
  const torque = lugTool ? `${bolt[0].toUpperCase() + bolt.slice(1)} torque is ${v.lugT} lb-ft${chk.includes("lugT") ? "" : " (typical, confirm)"}.` : "";
  const otherTools = tools.filter(t => !t.size && !/lug (nut|bolt) socket/.test(t.note) && !/^(Nitrile gloves|Safety glasses|Wheel chocks)/.test(t.name)).slice(0, 3).map(t => t.name.replace(/^(\w)/, c => c.toLowerCase()));
  const toolTxt = sized.length ? `you need a ${list(sized.map(mark))}` : `tools are ${list(otherTools)}`;
  const partTxt = parts.slice(0, 3).map(p => p[0].split(",")[0].replace(/ \(.*\)$/, "").toLowerCase());
  const extra = j.id == "oil-change" && v.oil ? `Oil: ${v.oil.type}, ${v.oil.cap}.` : j.id == "battery" && v.batt ? `Battery: ${v.batt}.` : j.id == "spark-plugs" && v.plugT ? `Plug torque: ${v.plugT}.` : "";
  const html = `${esc(shortS(j))} on a ${esc(yrs(v) + " " + vName(v))}: ${esc(toolTxt)}. ${esc(torque)} ${esc(extra)} Parts: ${esc(list(partTxt))}. ${esc(j.diff)} job, about ${esc(j.time)}.`.replace(/\s+/g, " ");
  const sock = sized.map(x => x.txt.replace(/ socket$/, "").replace(/ wrench or socket for terminals$/, " terminal").replace(/ socket or wrench$/, "") + (x.unsure ? " (confirm)" : ""));
  const plain = (sized.length ? `Sockets: ${sock.join(", ")}.` : `Tools: ${otherTools.join(", ")}.`) + (torque ? " " + torque.replace(" is ", " ") : "") + (extra ? " " + extra : "");
  return { html, plain };
}
// One-set suggestion for jobs that need several sockets
function kit(tools) {
  const n = tools.filter(t => /socket|ratchet|breaker|wrench/i.test(t.name)).length;
  if (n < 3) return "";
  return `<div class="kit"><div><b>Missing several of these?</b><span class="sub">A mechanic's tool set with metric sockets, a ratchet and extensions often costs less than buying them one at a time, and covers most jobs on this site.</span></div><a class="buy" href="${amz("mechanics tool set metric sockets ratchet")}" target="_blank" rel="nofollow sponsored noopener">Shop tool sets</a></div>`;
}

function job(v, j) {
  const chk = v.chk || [];
  const tools = j.tools(v).map(([id, note, size, key]) => { const t = T[id]; return { name: t ? t[0] : note, note: t ? (note || "") : "", size: size || "", unsure: !!key && !chk.includes(key), ok: !!key && chk.includes(key) }; });
  const parts = j.parts(v);
  const q = n => `${v.make} ${v.model} ${v.y[0]}-${v.y[1]} ${n}`;
  const vq = `${v.y[0]}-${v.y[1]} ${v.make} ${ytName(v)} ${ytJob(j)}`;
  const li = (k, name, size, sub, unsure, query, ok) => `<li><input type="checkbox" data-k="${k}" data-n="${esc((size ? size + " " : "") + name)}" aria-label="I need ${esc(name)}"><div><span class="nm">${esc(name)}</span>${size ? `<span class="sz">${esc(size)}</span>` : ""}${unsure ? `<span class="q">size to confirm</span>` : ""}${ok ? `<span class="ok">checked</span>` : ""}${sub ? `<div class="sub">${esc(sub)}</div>` : ""}</div><a class="buy" href="${amz(query)}" data-q="${esc(query)}"${k[0] == "p" && ENG.has(j.id) ? ' data-eng="1"' : ""} target="_blank" rel="nofollow sponsored noopener">Shop<span class="oa">on Amazon</span></a></li>`;
  const hasSizes = tools.some(t => t.size && /\d/.test(t.size)) || tools.some(t => /lug (nut|bolt) socket/.test(t.note));
  const title = `${yrs(v)} ${vName(v)} ${short(j).toLowerCase()}: ${hasSizes ? "socket sizes, parts and tools" : "parts and tools you need"}`;
  let htmlTitle = `${yrs(v)} ${vName(v)} ${short(j)}: ${hasSizes ? "Socket Sizes, Parts & Tools" : "Parts & Tools"}`;
  if (htmlTitle.length > 65 && hasSizes) htmlTitle = `${yrs(v)} ${vName(v)} ${short(j)}: Socket Sizes & Parts`;
  const qa = quick(v, j, tools, parts);
  let desc = `${yrs(v)} ${vName(v)} ${short(j).toLowerCase()}. ${qa.plain} Full parts list, tools, steps and a video.`;
  if (desc.length > 160) desc = `${yrs(v)} ${vName(v)} ${short(j).toLowerCase()}. ${qa.plain}`;
  if (desc.length > 160) desc = desc.slice(0, 157).replace(/[ ,.(]+\S*$/, "") + "...";
  const ld = { "@context": "https://schema.org", "@type": "HowTo", name: title, description: qa.plain, tool: tools.map(t => ({ "@type": "HowToTool", name: (t.size ? t.size + " " : "") + t.name })), supply: parts.map(p => ({ "@type": "HowToSupply", name: p[0] })), step: j.steps.map(s => ({ "@type": "HowToStep", text: s })) };
  const body = `<main><div class="w"><div class="crumb"><a href="/">Home</a> / <a href="${vUrl(v)}">${esc(vName(v))}</a> / ${esc(j.name)}</div>
<div class="job" data-key="${v.id}-${j.id}" data-title="${esc(yrs(v) + " " + vName(v) + ": " + j.name)}"><div>
${chk.length ? `<div class="draft part"><b>Partly checked.</b> Items marked "checked" match the sources listed at the bottom of this page. Items marked "to confirm" still need checking.</div>` : `<div class="draft"><b>Draft guide.</b> Not yet checked against the service manual. Items marked "to confirm" need checking before you rely on them.</div>`}
<h1>${nb(title)}</h1>
<div class="qa"><p><b>Quick answer.</b> ${qa.html}</p><p class="fits">${esc(fitsLine(v))}</p></div>
<a class="jump" href="#buy">See the parts and tools to buy <span aria-hidden="true">&darr;</span></a>
<div class="facts"><div class="fact"><b>${j.diff}</b><span>Difficulty</span></div><div class="fact"><b>${esc(j.time)}</b><span>Time</span></div><div class="fact"><b>${esc(v.lug)}</b><span>Lug nut socket ${chk.includes("lug") ? "(checked)" : "(typical, confirm)"}</span></div><div class="fact"><b>${v.lugT} lb-ft</b><span>Lug nut torque ${chk.includes("lugT") ? "(checked)" : "(typical, confirm)"}</span></div></div>
<div class="vid"><a class="vbtn" href="${yt(vq)}" data-yt="${esc(vq)}" target="_blank" rel="noopener"><span class="play" aria-hidden="true"></span><span><b>Watch this job on YouTube</b><small>Videos for the ${esc(yrs(v) + " " + v.make + " " + ytName(v))}. Pause at each step and match the tools to the list below.</small></span></a><a class="valt" href="${yt("1A Auto " + vq)}" data-yt="${esc("1A Auto " + vq)}" target="_blank" rel="noopener">1A Auto videos</a></div>
${ENG.has(j.id) ? `<div class="eng"><label for="en">Your engine<select id="en" data-v="${v.id}"><option value="">Choose engine</option>${engines(v).map(e => `<option>${esc(e)}</option>`).join("")}</select></label><span class="sub">Parts for this job depend on the engine. Shop links will include it.</span></div>` : ""}
<h2 id="buy">Parts to buy</h2><p class="sub">Tick what you need. Shop on Amazon opens the part for your ${esc(yrs(v) + " " + v.make + " " + v.model)}. Use Amazon's fit check for your exact trim before you buy. Paid links.</p><ul class="items">${parts.map((p, i) => li("p" + i, p[0], "", p[1], 0, q(p[0].includes("/") ? p[0].split(",")[0] : p[0]))).join("")}</ul>
<h2>Tools you need</h2><p class="sub">Tick each tool you don't have yet. Ticked items go on your shopping list.</p>
<ul class="items">${tools.map((t, i) => li("t" + i, t.name, t.size, t.note, t.unsure, t.size ? t.size + " " + t.name : t.name, t.ok)).join("")}</ul>
${kit(tools)}
${j.note ? `<p class="callout">${esc(j.note)}</p>` : ""}
${j.id == "front-brakes" && v.brakeT ? `<p class="callout">Torque: ${esc(v.brakeT)}.</p>` : ""}
${v.lugNote ? `<p class="callout">${/lug bolts/.test(v.lugNote) ? "Lug bolts" : "Lug nuts"}: ${esc(v.lugNote.replace(/\.\s*$/, ""))}.</p>` : ""}
${j.id == "oil-change" && v.drainNote ? `<p class="callout">${esc(v.drainNote)}</p>` : ""}
${j.id == "spark-plugs" && v.plugT ? `<p class="callout">Spark plug torque: ${esc(v.plugT)}. Overtightening can strip the head threads.</p>` : ""}
<h2>The steps, in short</h2><ol class="steps">${j.steps.map(s => `<li>${esc(s)}</li>`).join("")}</ol>
<p class="sub">Other torque specs (caliper bracket, drain plug, spark plugs) will be added from the service manual before this page is marked verified.</p>
${v.src ? `<h2>Sources checked</h2><ul class="srcs">${v.src.map(([t, u]) => `<li><a href="${esc(u)}" rel="nofollow noopener" target="_blank">${esc(t)}</a></li>`).join("")}</ul>` : ""}
<h2>Other jobs on this ${esc(v.model)}</h2><div class="grid">${J.filter(x => x.id != j.id).map(x => card(jUrl(v, x), x.diff, x.name, x.time)).join("")}</div>
${siblings(v).length ? `<h2>${esc(shortS(j))} on other ${esc(vName(v))} years</h2><div class="grid">${siblings(v).map(x => card(jUrl(x, j), yrs(x), x.make + " " + x.model, short(j))).join("")}</div>` : ""}
${sameMake(v, 8).length ? `<h2>${esc(shortS(j))} on other ${esc(v.make)} vehicles</h2><div class="grid">${sameMake(v, 8).map(x => card(jUrl(x, j), yrs(x), x.make + " " + x.model, short(j))).join("")}</div>` : ""}
<p class="sub"><a href="${rUrl(j)}">${esc(j.name)} on all vehicles</a></p>
</div><aside>
<div class="box safe"><h3>Before you start</h3><ul>${safety(j, tools).map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>
<div class="box"><h3>Sockets and wrenches by size</h3>${tools.some(t => t.unsure) ? `<p class="sub">Some sizes still to confirm.</p>` : ""}<ul class="sizes">${sizes(v, tools).map(x => `<li><b>${esc(x[0])}</b> ${esc(x[1])}</li>`).join("")}</ul></div>
<div class="box list" id="list"><h3>Your shopping list</h3><div id="need"></div><div class="row" style="margin-top:10px"><button class="btn p" id="cp" type="button">Copy list</button><button class="btn" id="pr" type="button">Print page</button><span id="cpm" class="sub" aria-live="polite"></span></div></div>
<div class="box"><h3>Did this list work for you?</h3><div class="row"><button class="btn" type="button" data-f="yes">Yes, it worked</button><button class="btn" type="button" data-f="no">Something was missing</button></div>
<form name="feedback" method="POST" data-netlify="true" netlify-honeypot="bot-field" id="fbf" hidden>
<input type="hidden" name="form-name" value="feedback"><input type="hidden" name="page" value="${esc(jUrl(v, j))}"><input type="hidden" name="worked" id="worked" value="">
<p class="vh"><label>Leave empty <input name="bot-field"></label></p>
<label class="sub" for="miss">What was missing or wrong?</label><textarea id="miss" name="message" rows="3"></textarea>
<button class="btn p" type="submit" style="margin-top:8px">Send</button></form><div id="fb" aria-live="polite"></div></div>
</aside></div></div><div class="sbar" id="sbar" hidden><span id="sbn"></span><a href="#list" class="buy">See my list</a></div></main>`;
  return page({ title: htmlTitle, desc, url: jUrl(v, j), body, extraHead: ldScript(ld) + "\n" + ldScript(crumbLd([["Home", "/"], [yrs(v) + " " + vName(v), vUrl(v)], [j.name, jUrl(v, j)]])) });
}

function repairsIndex() {
  const body = `<main><div class="w"><div class="crumb"><a href="/">Home</a> / Repairs</div><h1 style="font-size:44px">Pick a repair</h1><p class="sub">Then choose your vehicle to see the parts and tools.</p><div class="grid">${J.map(j => card(rUrl(j), j.diff + " · " + j.time, j.name)).join("")}</div></div></main>`;
  return page({ title: "DIY car repairs: parts and tools lists | RightToolGarage", desc: "Common DIY car repairs with parts lists and the tools you need, by vehicle.", url: "/repairs/", body });
}
function repair(j) {
  const common = [...new Set(j.tools(V[0]).filter(t => t[0] && T[t[0]]).map(t => T[t[0]][0]))];
  const body = `<main><div class="w"><div class="crumb"><a href="/">Home</a> / <a href="/repairs/">Repairs</a> / ${esc(j.name)}</div>
<h1 style="font-size:clamp(32px,5vw,48px)">${esc(j.name)}: choose your vehicle</h1><p class="sub">${j.diff} job, about ${esc(j.time)}. Socket sizes and parts depend on your vehicle.</p>
<div class="grid">${[...V].sort((a, b) => vName(a).localeCompare(vName(b))).map(v => card(jUrl(v, j), yrs(v), vName(v))).join("")}</div>
<h2>Tools most vehicles need for this job</h2><ul>${common.map(t => `<li>${esc(t)}</li>`).join("")}</ul></div></main>`;
  return page({ title: `${j.name} DIY: parts and tools by vehicle | RightToolGarage`, desc: `${j.name} for your car or truck. Choose your vehicle to see the parts, socket sizes and tools you need.`, url: rUrl(j), body, extraHead: ldScript(crumbLd([["Home", "/"], ["Repairs", "/repairs/"], [j.name, rUrl(j)]])) });
}
function about() {
  const body = `<main><div class="w" style="max-width:760px"><h1 style="font-size:44px">About RightToolGarage</h1>
<p>RightToolGarage helps DIYers get ready for a repair: the parts to buy, the tools and socket sizes to have on hand, and the steps in short.</p>
<h2>How accurate are the guides?</h2><p>Guides are drafts until they are checked against the service manual for that vehicle. Sizes marked "to confirm" have not been checked. Vehicles can differ by engine, trim and drivetrain, so always confirm with your service manual or a mechanic, especially for brakes.</p>
<h2>Shop links</h2><p>Shop links open a product search on Amazon. Check the store's fitment tool for your exact vehicle before buying. As an Amazon Associate, RightToolGarage earns from qualifying purchases. If you buy through a Shop link, we may earn a small commission at no extra cost to you. It doesn't change what we list: parts and tools are chosen for the job, not for the commission.</p>
<h2>Found a mistake?</h2><p>Use the "Something was missing" button on any guide. Every report is read and used to fix the list.</p>
<h2 id="privacy">Privacy</h2><p>You can use every guide without an account. If you create one, we store your email address and the vehicles you save in My Garage, so they show up on all your devices. We don't sell your data. Your "need to buy" checklists stay on your device. You can delete your account and saved vehicles at any time from the <a href="/account/">account page</a>.</p>
<h2>Safety</h2><p>Car repair carries risk. Use jack stands, wear eye protection, and get professional help if you're unsure. You are responsible for work you do on your vehicle.</p></div></main>`;
  return page({ title: "About and disclaimer | RightToolGarage", desc: "How RightToolGarage guides are made, how accurate they are, and how shop links work.", url: "/about/", body });
}

// write
fs.rmSync(OUT, { recursive: true, force: true });
const lmFile = path.join(here, "lastmod.json");
const lmOld = fs.existsSync(lmFile) ? JSON.parse(fs.readFileSync(lmFile, "utf8")) : {};
const lmNew = {}, today = new Date().toISOString().slice(0, 10);
const track = (rel, s) => { if (!rel.endsWith("index.html")) return; const u = "/" + rel.replace(/index\.html$/, ""); const h = crypto.createHash("sha1").update(s).digest("hex").slice(0, 12); lmNew[u] = lmOld[u] && lmOld[u][0] == h ? lmOld[u] : [h, today]; };
const w = (rel, s) => { track(rel, s); const p = path.join(OUT, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); };
const urls = ["/", "/all/"];
w("index.html", home());
w("all/index.html", all());
w("repairs/index.html", repairsIndex()); urls.push("/repairs/");
for (const j of J) { w(`repairs/${j.id}/index.html`, repair(j)); urls.push(rUrl(j)); }
w("about/index.html", about()); urls.push("/about/");
w("garage/index.html", garage());
w("account/index.html", account());
for (const f of fs.readdirSync(path.join(here, "vendor"))) w("vendor/" + f, fs.readFileSync(path.join(here, "vendor", f)));
for (const f of fs.readdirSync(path.join(here, "icons"))) w(f, fs.readFileSync(path.join(here, "icons", f)));
for (const v of V) {
  w(v.id + "/index.html", vehicle(v)); urls.push(vUrl(v));
  for (const j of J) { w(`${v.id}/${j.id}/index.html`, job(v, j)); urls.push(jUrl(v, j)); }
}
w("style.css", fs.readFileSync(path.join(here, "style.css"), "utf8") + "nav a b{color:#fff}\n");
w("app.js", fs.readFileSync(path.join(here, "app.js"), "utf8"));
w("404.html", page({ title: "Page not found | RightToolGarage", desc: "Page not found.", url: "/404.html", body: `<main><div class="w"><h1 style="font-size:44px">That page isn't here</h1><p><a href="/">Pick your vehicle</a> to find the job you need.</p></div></main>` }));
w("search.json", JSON.stringify([...J.map(j => ({ t: j.name, s: "All vehicles", u: rUrl(j) })), ...V.map(v => ({ t: `${yrs(v)} ${vName(v)}`, u: vUrl(v) })), ...V.flatMap(v => J.map(j => ({ t: `${vName(v)} ${j.name}`, s: yrs(v), u: jUrl(v, j) })))]));
w("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `<url><loc>${SITE}${u}</loc><lastmod>${(lmNew[u] || [0, today])[1]}</lastmod></url>`).join("\n")}\n</urlset>\n`);
w("robots.txt", `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
if (!process.env.NETLIFY) fs.writeFileSync(lmFile, JSON.stringify(lmNew, null, 0).replace(/\],"/g, '],\n"') + "\n");
console.log("Built", urls.length, "pages into", OUT);
