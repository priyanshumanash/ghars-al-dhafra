/* Ghars Al Dhafra — hackathon prototype (Tatweer Edition 2, Track 2: Community)
 * Single-page app. All data is stored in the browser (localStorage) for the demo.
 * Coins are test coins only: no real money changes hands. */
(function () {
  "use strict";

  // ---------- Constants ----------
  var KEY = "ghars-v1";
  var TOKEN_AED = 10;
  var COIN_RATE = 0.10;          // 10% of a stall purchase returns as coins
  var LOCK_DAYS = 90;            // coins locked for 3 months
  var MAX_MULT = 3.0;
  var MAX_COIN_SHARE = 0.5;      // coins can pay up to 50% of a bill
  var VALID_DAYS_AFTER_UNLOCK = 456; // ~15 months
  var PASSPORT_FREE_TREES = 5;

  var SPECIES = {
    palm:  { name: "Date palm", ar: "نخلة", tokens: 60, grove: "liwa-farm", earns: "A share of its dates, once it fruits (about year 4)" },
    sidr:  { name: "Sidr", ar: "سدر", tokens: 5, grove: "mz-grove", earns: "A share of sidr honey sales" },
    samr:  { name: "Samr (desert acacia)", ar: "سمر", tokens: 5, grove: "ghayathi-grove", earns: "A share of samr honey sales" },
    ghaf:  { name: "Ghaf", ar: "غاف", tokens: 5, grove: "sila-grove", earns: "Green coins from a sponsor each year it is alive" },
    arak:  { name: "Arak (miswak)", ar: "أراك", tokens: 5, grove: "ghayathi-grove", earns: "A share of miswak stick sales" }
  };

  var PLACES = [
    { id: "liwa-farm", name: "Liwa crescent family farm", area: "Mezaira'a, Liwa", remote: false },
    { id: "dhafeer", name: "Dhafeer Fort", area: "Liwa", remote: false },
    { id: "almeel", name: "Al Meel Fort", area: "Liwa", remote: false },
    { id: "yabana", name: "Al Yabana Fort", area: "Liwa", remote: false },
    { id: "khanour", name: "Khanour Fort", area: "Liwa", remote: false },
    { id: "mz-grove", name: "Sidr grove", area: "Madinat Zayed", remote: true },
    { id: "ghayathi-grove", name: "Samr and arak grove", area: "Ghayathi", remote: true },
    { id: "sila-grove", name: "Ghaf grove", area: "Road to Sila", remote: true }
  ];

  var STALLS = [
    { id: "s1", name: "Liwa dates stall (demo)", area: "Liwa Village", remote: false },
    { id: "s2", name: "Local honey stall (demo)", area: "Liwa Village", remote: false },
    { id: "s3", name: "Khoos palm-frond crafts (demo)", area: "Heritage Village", remote: false },
    { id: "s4", name: "Home kitchen (demo)", area: "Ghayathi", remote: true },
    { id: "s5", name: "Coffee corner (demo)", area: "Sila", remote: true }
  ];

  // ---------- State ----------
  function blank() {
    return {
      visitors: {}, trees: [], coins: [], spends: [], purchases: [],
      checkins: {}, scans: {}, passportRewarded: {},
      current: null, simDays: 0, seq: { visitor: 0, tree: 0, coin: 0 }
    };
  }
  var S;
  function load() {
    try { S = JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) { S = null; }
    if (!S) { S = blank(); seed(); save(); }
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* storage unavailable: keep in memory */ } }

  // ---------- Dates (with demo time travel) ----------
  function today() { var d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + S.simDays); return d; }
  function iso(d) { return d.toISOString().slice(0, 10); }
  function addDays(isoStr, n) { var d = new Date(isoStr + "T12:00:00"); d.setDate(d.getDate() + n); return iso(d); }
  function fmtDate(isoStr) { var d = new Date(isoStr + "T12:00:00"); return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }); }

  // ---------- Helpers ----------
  function pad(n, w) { var s = String(n); while (s.length < w) s = "0" + s; return s; }
  function nextId(kind, prefix) { S.seq[kind] += 1; return prefix + pad(S.seq[kind], 4); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function aed(n) { return "AED " + (Math.round(n * 100) / 100).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 }); }
  function place(id) { for (var i = 0; i < PLACES.length; i++) if (PLACES[i].id === id) return PLACES[i]; return null; }
  function stall(id) { for (var i = 0; i < STALLS.length; i++) if (STALLS[i].id === id) return STALLS[i]; return null; }
  function tree(id) { for (var i = 0; i < S.trees.length; i++) if (S.trees[i].id === id) return S.trees[i]; return null; }
  function me() { return S.current ? S.visitors[S.current] : null; }
  function treesOf(vid) { return S.trees.filter(function (t) { return t.holders[vid]; }); }
  function tokensOf(vid) { return treesOf(vid).reduce(function (a, t) { return a + t.holders[vid]; }, 0); }

  // ---------- Core rules ----------
  function createVisitor(name, contact, kind) {
    var id = nextId("visitor", "V");
    S.visitors[id] = { id: id, name: name, contact: contact, kind: kind, joined: iso(today()) };
    return id;
  }

  // Allocate tokens of a species to open trees (fill partly funded trees first)
  function buyTokens(vid, species, n, source) {
    var sp = SPECIES[species]; var left = n; var touched = [];
    while (left > 0) {
      var open = S.trees.filter(function (t) { return t.species === species && t.filled < t.needed; })[0];
      if (!open) {
        open = { id: nextId("tree", "GHR-"), species: species, needed: sp.tokens, filled: 0, holders: {},
                 grove: sp.grove, planted: null, status: "funding", source: source || "purchase" };
        S.trees.push(open);
      }
      var take = Math.min(left, open.needed - open.filled);
      open.filled += take; open.holders[vid] = (open.holders[vid] || 0) + take; left -= take;
      if (open.filled === open.needed && !open.planted) { open.planted = iso(today()); open.status = "healthy"; }
      if (touched.indexOf(open.id) < 0) touched.push(open.id);
    }
    if (source !== "passport") S.purchases.push({ vid: vid, species: species, tokens: n, aed: n * TOKEN_AED, date: iso(today()) });
    // coins earned before owning a tree now attach to the first tree
    S.coins.forEach(function (c) { if (c.vid === vid && !c.treeId) c.treeId = touched[0]; });
    save();
    return touched;
  }

  function recordPurchase(vid, stallId, amount) {
    var base = Math.round(amount * COIN_RATE * 100) / 100;
    // attach coins to a planted tree first; a tree still being funded comes last
    var ts = treesOf(vid).slice().sort(function (a, b) { return (a.planted ? 0 : 1) - (b.planted ? 0 : 1); });
    var c = { id: nextId("coin", "C"), vid: vid, stall: stallId, purchase: amount, base: base,
              earned: iso(today()), unlock: addDays(iso(today()), LOCK_DAYS),
              treeId: ts.length ? ts[0].id : null, mult: null, breakdown: null, used: 0 };
    S.coins.push(c); save(); return c;
  }

  // Multiplier decided at unlock, from what the visitor did during the 3 months
  function multiplierFor(c) {
    var b = [{ label: "Starting value", v: 1.0 }];
    var t = c.treeId ? tree(c.treeId) : null;
    if (!t || !t.planted) t = treesOf(c.vid).filter(function (x) { return x.planted; })[0] || t;
    if (t && t.status === "healthy") b.push({ label: "Tree alive and healthy at the 3-month check", v: 0.5 });
    var sc = (S.scans[c.vid] || []).some(function (s) { return s.date > c.earned && s.date <= c.unlock; });
    if (sc) b.push({ label: "Came back and scanned the tree's QR code", v: 0.5 });
    var remote = (S.checkins[c.vid] || []).some(function (k) { var p = place(k.place); return p && p.remote && k.date > c.earned && k.date <= c.unlock; })
      || S.spends.some(function (sp) { var st = stall(sp.stall); return sp.vid === c.vid && st && st.remote && sp.date > c.earned && sp.date <= c.unlock; });
    if (remote) b.push({ label: "Visited a town outside the Liwa crescent", v: 0.5 });
    var species = {}; treesOf(c.vid).forEach(function (x) { species[x.species] = 1; });
    if (Object.keys(species).length >= 2) b.push({ label: "Owns two or more species", v: 0.5 });
    var total = Math.min(MAX_MULT, b.reduce(function (a, x) { return a + x.v; }, 0));
    return { total: total, parts: b };
  }

  function refreshUnlocks() {
    var t = iso(today()); var changed = false;
    S.coins.forEach(function (c) {
      if (c.mult === null && c.unlock <= t) { var m = multiplierFor(c); c.mult = m.total; c.breakdown = m.parts; changed = true; }
    });
    if (changed) save();
  }

  function wallet(vid) {
    var t = iso(today());
    var locked = 0, available = 0, expired = 0;
    S.coins.forEach(function (c) {
      if (c.vid !== vid) return;
      if (c.mult === null) { locked += c.base; return; }
      var value = c.base * c.mult - c.used;
      if (addDays(c.unlock, VALID_DAYS_AFTER_UNLOCK) < t) expired += value; else available += value;
    });
    return { locked: locked, available: Math.max(0, available), expired: expired };
  }

  function spendCoins(vid, stallId, bill) {
    var w = wallet(vid);
    var maxCoins = Math.min(w.available, bill * MAX_COIN_SHARE);
    var remaining = maxCoins;
    S.coins.filter(function (c) { return c.vid === vid && c.mult !== null; })
      .sort(function (a, b) { return a.unlock < b.unlock ? -1 : 1; })
      .forEach(function (c) {
        var free = c.base * c.mult - c.used;
        if (remaining > 0 && free > 0) { var take = Math.min(free, remaining); c.used += take; remaining -= take; }
      });
    var paid = Math.round((maxCoins - remaining) * 100) / 100;
    S.spends.push({ vid: vid, stall: stallId, bill: bill, coinsUsed: paid, date: iso(today()) });
    save();
    return { coinsUsed: paid, cash: Math.round((bill - paid) * 100) / 100 };
  }

  function checkIn(vid, placeId) {
    S.checkins[vid] = S.checkins[vid] || [];
    if (!S.checkins[vid].some(function (k) { return k.place === placeId; })) S.checkins[vid].push({ place: placeId, date: iso(today()) });
    var done = PLACES.every(function (p) { return S.checkins[vid].some(function (k) { return k.place === p.id; }); });
    var rewarded = false;
    if (done && !S.passportRewarded[vid] && tokensOf(vid) > 0) {
      buyTokens(vid, "ghaf", PASSPORT_FREE_TREES * SPECIES.ghaf.tokens, "passport");
      S.passportRewarded[vid] = iso(today()); rewarded = true;
    }
    save(); return { done: done, rewarded: rewarded };
  }

  function scanTree(vid, treeId) {
    S.scans[vid] = S.scans[vid] || [];
    S.scans[vid].push({ tree: treeId, date: iso(today()) }); save();
  }

  // ---------- Seed demo data (other visitors, for leaderboard and impact) ----------
  function seed() {
    var a = createVisitor("Mariam (demo)", "SMS", "phone");
    var b = createVisitor("Saeed (demo)", "Emirates ID", "eid");
    var c = createVisitor("Al Dhafra school class (demo)", "School", "school");
    buyTokens(a, "sidr", 5); buyTokens(a, "palm", 10);
    buyTokens(b, "ghaf", 10); buyTokens(b, "samr", 5);
    buyTokens(c, "ghaf", 25); buyTokens(c, "palm", 20);
    recordPurchase(a, "s1", 240); recordPurchase(a, "s2", 180);
    recordPurchase(b, "s3", 120); recordPurchase(c, "s1", 600);
    S.current = null;
  }

  // ---------- QR ----------
  function qrSvg(text) {
    /* global qrcode */
    var q = qrcode(0, "M"); q.addData(text); q.make();
    return q.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
  }
  function treeUrl(id) { return location.href.split("#")[0] + "#/tree/" + id; }

  // ---------- Rendering ----------
  var app = document.getElementById("app");
  function nav(active) {
    var links = [["#/", "Home"], ["#/plant", "Plant"], ["#/wallet", "My coins"], ["#/passport", "Passport"], ["#/stall", "Stall"], ["#/board", "Awards"], ["#/impact", "Impact"]];
    return '<nav class="nav">' + links.map(function (l) { return '<a href="' + l[0] + '"' + (active === l[0] ? ' class="on"' : "") + ">" + l[1] + "</a>"; }).join("") + "</nav>";
  }
  function demoBar() {
    return '<div class="demo"><span>Demo date: <b>' + fmtDate(iso(today())) + "</b>" + (S.simDays ? " (+" + S.simDays + " days)" : "") +
      '</span><button data-act="t30">+30 days</button><button data-act="t90">+90 days</button><button data-act="t0">Today</button><button data-act="reset" class="ghost">Reset demo</button></div>';
  }
  function shell(active, body) {
    var u = me();
    app.innerHTML = '<header class="top"><a href="#/" class="brand"><span class="leaf">&#127793;</span> Ghars Al Dhafra <span class="ar">غرس الظفرة</span></a>' +
      '<div class="who">' + (u ? "Signed in: <b>" + esc(u.name) + '</b> <button data-act="logout" class="ghost sm">Switch</button>' : '<a href="#/">Join</a>') + "</div></header>" +
      nav(active) + '<main>' + body + "</main>" + demoBar() +
      '<footer>Prototype for Tatweer Hackathon Edition 2, Track 2. Test coins only: no real money. Data stays in this browser.</footer>';
  }

  function viewHome() {
    var u = me();
    if (!u) {
      shell("#/", '<section class="hero"><h1>Plant a tree in Al Dhafra.<br>Grow your coins. Come back.</h1>' +
        '<p>Buy an AED 10 token for a real tree, follow it by QR code, and earn coins at local stalls that unlock after 3 months at 1x to 3x.</p></section>' +
        '<section class="card"><h2>Join in seconds</h2><form id="join">' +
        '<label>Your name<input name="name" required maxlength="40" placeholder="e.g. Fatima"></label>' +
        '<label>Join with<select name="kind"><option value="app">Ghars app</option><option value="eid">Emirates ID scan at a stall</option><option value="phone">Phone number (tourists)</option></select></label>' +
        '<label>Contact (demo only, do not enter real ID numbers)<input name="contact" maxlength="30" placeholder="e.g. last 4 digits or a phone"></label>' +
        '<button class="primary">Join Ghars</button></form></section>' +
        '<section class="card"><h2>Or continue as</h2><div class="chips">' +
        Object.keys(S.visitors).map(function (k) { return '<button data-act="as" data-id="' + k + '">' + esc(S.visitors[k].name) + "</button>"; }).join("") + "</div></section>");
      document.getElementById("join").onsubmit = function (e) {
        e.preventDefault(); var f = e.target;
        S.current = createVisitor(f.name.value.trim() || "Visitor", f.contact.value.trim() || f.kind.value, f.kind.value); save(); location.hash = "#/plant";
      };
      return;
    }
    var w = wallet(u.id); var ts = treesOf(u.id);
    shell("#/", '<section class="hero small"><h1>Marhaba, ' + esc(u.name) + "</h1><p>Your trees and coins in Al Dhafra.</p></section>" +
      '<div class="stats">' + stat(ts.length, "trees") + stat(tokensOf(u.id), "tokens") + stat(aed(w.locked), "coins locked") + stat(aed(w.available), "coins to spend") + "</div>" +
      '<section class="card"><h2>My trees</h2>' + (ts.length ? '<div class="grid">' + ts.map(treeCard).join("") + "</div>" : '<p>No trees yet. <a href="#/plant">Plant your first tree</a>.</p>') + "</section>");
  }
  function stat(v, l) { return '<div class="stat"><b>' + v + "</b><span>" + l + "</span></div>"; }
  function treeCard(t) {
    var sp = SPECIES[t.species]; var mine = me() ? (t.holders[me().id] || 0) : 0;
    return '<a class="tree" href="#/tree/' + t.id + '"><div class="tid">' + t.id + "</div><b>" + sp.name + ' <span class="ar">' + sp.ar + "</span></b>" +
      "<span>" + place(t.grove).area + "</span>" +
      '<div class="bar"><i style="width:' + Math.round(100 * t.filled / t.needed) + '%"></i></div>' +
      "<small>" + (t.planted ? statusLabel(t.status) + " · planted " + fmtDate(t.planted) : t.filled + " of " + t.needed + " tokens funded") +
      (mine ? " · you hold " + mine : "") + "</small></a>";
  }
  function statusLabel(s) { return { healthy: "Healthy", care: "Needs care", replanted: "Replanted", funding: "Funding" }[s] || s; }

  function viewPlant() {
    var u = me(); if (!u) { location.hash = "#/"; return; }
    shell("#/plant", '<section class="hero small"><h1>Choose your tree</h1><p>One token is AED 10. Native trees need 5 tokens; a date palm needs 60, shared by many holders.</p></section>' +
      '<div class="grid">' + Object.keys(SPECIES).map(function (k) {
        var sp = SPECIES[k];
        return '<div class="card sp"><h3>' + sp.name + ' <span class="ar">' + sp.ar + "</span></h3><p>" + sp.tokens + " tokens (" + aed(sp.tokens * TOKEN_AED) + ") per tree</p>" +
          "<p class='muted'>Planted at: " + place(sp.grove).area + "</p><p class='muted'>Earns: " + sp.earns + "</p>" +
          '<div class="row"><input type="number" min="1" max="60" value="' + Math.min(5, sp.tokens) + '" id="n-' + k + '"><button class="primary" data-act="buy" data-sp="' + k + '">Buy tokens</button></div></div>';
      }).join("") + "</div>" +
      '<p class="muted">Prototype: payment is simulated. In the pilot, tokens are paid at the stand or in the app.</p>');
  }

  function viewTree(id) {
    var t = tree(id); if (!t) { shell("", '<section class="card"><h2>Tree not found</h2></section>'); return; }
    var sp = SPECIES[t.species]; var u = me(); var mine = u ? t.holders[u.id] || 0 : 0;
    var holders = Object.keys(t.holders).length;
    shell("", '<section class="card tree-page"><div class="tp-left"><div class="tid big">' + t.id + "</div><h1>" + sp.name + ' <span class="ar">' + sp.ar + "</span></h1>" +
      "<p><b>Grove:</b> " + place(t.grove).name + ", " + place(t.grove).area + "</p>" +
      "<p><b>Status:</b> " + (t.planted ? statusLabel(t.status) + " (planted " + fmtDate(t.planted) + ")" : "Funding: " + t.filled + " of " + t.needed + " tokens") + "</p>" +
      "<p><b>Holders:</b> " + holders + (mine ? " · you hold " + mine + " token" + (mine > 1 ? "s" : "") : "") + "</p>" +
      "<p><b>Earns:</b> " + sp.earns + "</p>" +
      '<div class="photo">&#128247; Steward photo appears here after planting</div>' +
      (mine ? '<button class="primary" data-act="scan" data-id="' + t.id + '">I am at my tree: record a return visit</button>' : "") +
      (u ? '<div class="row"><label class="muted">Steward update (demo):</label><select data-act="status" data-id="' + t.id + '"><option value="healthy"' + sel(t.status, "healthy") + '>Healthy</option><option value="care"' + sel(t.status, "care") + '>Needs care</option><option value="replanted"' + sel(t.status, "replanted") + ">Replanted</option></select></div>" : "") +
      '</div><div class="tp-right"><div class="qr">' + qrSvg(treeUrl(t.id)) + '</div><small>Scan to open this tree. The tag on the tree carries this code.</small></div></section>');
  }
  function sel(a, b) { return a === b ? " selected" : ""; }

  function viewWallet() {
    var u = me(); if (!u) { location.hash = "#/"; return; }
    refreshUnlocks(); var w = wallet(u.id);
    var mine = S.coins.filter(function (c) { return c.vid === u.id; });
    shell("#/wallet", '<section class="hero small"><h1>My coins</h1><p>10% of what you spend at registered Al Dhafra stalls comes back as coins tied to your tree. They unlock after 3 months.</p></section>' +
      '<div class="stats">' + stat(aed(w.locked), "locked (growing)") + stat(aed(w.available), "available to spend") + stat(PASSPORT_FREE_TREES + " trees", "passport reward") + "</div>" +
      '<section class="card"><h2>How your multiplier grows</h2><ul class="rules"><li>Start at 1.0x</li><li>+0.5x tree alive and healthy at 3 months</li><li>+0.5x come back and scan your tree</li><li>+0.5x visit a town outside the Liwa crescent</li><li>+0.5x own two or more species</li><li><b>Maximum 3.0x</b>, capped by a funded reserve. Coins pay up to 50% of a bill at Al Dhafra stalls only, no cash-out.</li></ul></section>' +
      '<section class="card"><h2>Coin history</h2>' + (mine.length ? '<table><thead><tr><th>Earned</th><th>Stall</th><th>Purchase</th><th>Coins</th><th>Unlocks</th><th>Multiplier</th><th>Value</th></tr></thead><tbody>' +
        mine.map(function (c) {
          var pending = c.mult === null; var preview = multiplierFor(c);
          return "<tr><td>" + fmtDate(c.earned) + "</td><td>" + esc(stall(c.stall).name) + "</td><td>" + aed(c.purchase) + "</td><td>" + aed(c.base) + "</td><td>" + fmtDate(c.unlock) + "</td><td>" +
            (pending ? '<span class="pill">locked</span> on track for ' + preview.total.toFixed(1) + "x" : '<b>' + c.mult.toFixed(1) + "x</b>") +
            "</td><td>" + (pending ? "-" : aed(c.base * c.mult - c.used) + (c.used ? " left" : "")) + "</td></tr>";
        }).join("") + "</tbody></table>" : '<p>No coins yet. Pay at a registered stall (try the <a href="#/stall">Stall</a> screen).</p>') + "</section>");
  }

  function viewStall() {
    var opts = Object.keys(S.visitors).map(function (k) { return '<option value="' + k + '"' + (S.current === k ? " selected" : "") + ">" + esc(S.visitors[k].name) + " (" + k + ")</option>"; }).join("");
    var sOpts = STALLS.map(function (s) { return '<option value="' + s.id + '">' + esc(s.name) + " · " + s.area + (s.remote ? " (outside Liwa)" : "") + "</option>"; }).join("");
    shell("#/stall", '<section class="hero small"><h1>Stall screen</h1><p>For registered Al Dhafra sellers. Scan the visitor\'s app code or Emirates ID, then record the sale.</p></section>' +
      '<section class="card"><form id="sale"><h2>Record a sale (earn coins)</h2><label>Stall<select name="stall">' + sOpts + '</select></label><label>Visitor<select name="vid">' + opts + '</select></label>' +
      '<label>Amount paid (AED)<input name="amt" type="number" min="1" step="1" value="150" required></label><button class="primary">Record sale</button></form><div id="saleOut"></div></section>' +
      '<section class="card"><form id="spend"><h2>Pay with coins</h2><label>Stall<select name="stall">' + sOpts + '</select></label><label>Visitor<select name="vid">' + opts + '</select></label>' +
      '<label>Bill (AED)<input name="bill" type="number" min="1" step="1" value="100" required></label><button class="primary">Apply coins (up to 50%)</button></form><div id="spendOut"></div></section>');
    document.getElementById("sale").onsubmit = function (e) {
      e.preventDefault(); var f = e.target; var c = recordPurchase(f.vid.value, f.stall.value, Number(f.amt.value));
      document.getElementById("saleOut").innerHTML = '<p class="ok">' + aed(c.base) + " in coins added for " + esc(S.visitors[c.vid].name) + ". They unlock on " + fmtDate(c.unlock) + "." + (c.treeId ? "" : " (Visitor has no tree yet: coins wait until they plant.)") + "</p>";
    };
    document.getElementById("spend").onsubmit = function (e) {
      e.preventDefault(); refreshUnlocks(); var f = e.target; var r = spendCoins(f.vid.value, f.stall.value, Number(f.bill.value));
      document.getElementById("spendOut").innerHTML = '<p class="ok">Coins used: <b>' + aed(r.coinsUsed) + "</b>. Visitor pays " + aed(r.cash) + ".</p>";
    };
  }

  function viewPassport() {
    var u = me(); if (!u) { location.hash = "#/"; return; }
    var ck = S.checkins[u.id] || [];
    var n = PLACES.filter(function (p) { return ck.some(function (k) { return k.place === p.id; }); }).length;
    shell("#/passport", '<section class="hero small"><h1>Grove passport</h1><p>Visit every place on the list and get ' + PASSPORT_FREE_TREES + ' free ghaf trees in your name (you need at least one token first). Visiting a town outside the Liwa crescent also adds +0.5x to your coins.</p></section>' +
      '<div class="stats">' + stat(n + " / " + PLACES.length, "places visited") + stat(S.passportRewarded[u.id] ? "Earned" : "Not yet", "5 free trees") + "</div>" +
      '<section class="card"><ul class="places">' + PLACES.map(function (p) {
        var k = ck.filter(function (x) { return x.place === p.id; })[0];
        return "<li><div><b>" + p.name + "</b><span>" + p.area + (p.remote ? " · outside Liwa" : "") + "</span></div>" +
          (k ? '<span class="pill ok">Visited ' + fmtDate(k.date) + "</span>" : '<button data-act="checkin" data-id="' + p.id + '">Check in (scan QR)</button>') + "</li>";
      }).join("") + "</ul></section>");
  }

  function viewBoard() {
    var rows = Object.keys(S.visitors).map(function (k) {
      var w = wallet(k);
      return { v: S.visitors[k], coins: w.locked + w.available, trees: treesOf(k).filter(function (t) { return t.planted && t.status !== "care"; }).length, visits: (S.scans[k] || []).length + (S.checkins[k] || []).length };
    });
    function top(key, label, fmt) {
      var r = rows.slice().sort(function (a, b) { return b[key] - a[key]; }).slice(0, 5);
      return '<section class="card"><h2>' + label + "</h2><ol>" + r.map(function (x) { return "<li><span>" + esc(x.v.name) + "</span><b>" + fmt(x[key]) + "</b></li>"; }).join("") + "</ol></section>";
    }
    shell("#/board", '<section class="hero small"><h1>Ghars Awards</h1><p>Winners are honoured at the closing ceremony of the next Liwa International Festival.</p></section>' +
      '<div class="grid">' + top("coins", "Ghars Champion (coin balance)", aed) + top("trees", "Greenest grove (trees alive)", function (x) { return x + " trees"; }) + top("visits", "Most loyal visitor (return visits)", function (x) { return x + " visits"; }) + "</div>");
  }

  function viewImpact() {
    var planted = S.trees.filter(function (t) { return t.planted; }).length;
    var tokenAed = S.purchases.reduce(function (a, p) { return a + p.aed; }, 0);
    var spend = S.coins.reduce(function (a, c) { return a + c.purchase; }, 0);
    var issued = S.coins.reduce(function (a, c) { return a + c.base; }, 0);
    var used = S.spends.reduce(function (a, s) { return a + s.coinsUsed; }, 0);
    var visitors = Object.keys(S.visitors).length;
    var returned = Object.keys(S.visitors).filter(function (k) { return (S.scans[k] || []).length || (S.checkins[k] || []).length; }).length;
    shell("#/impact", '<section class="hero small"><h1>Impact counter</h1><p>What Ghars has done for Al Dhafra so far (this demo).</p></section>' +
      '<div class="stats">' + stat(planted, "trees planted") + stat(S.trees.length - planted, "trees funding") + stat(aed(tokenAed), "token sales") + stat(aed(tokenAed * 0.85), "to farms, nurseries, stewards (85%)") +
      stat(aed(spend), "spent at local stalls") + stat(aed(issued), "coins issued") + stat(aed(used), "coins spent locally") + stat(visitors ? Math.round(100 * returned / visitors) + "%" : "0%", "visitors who came back") + "</div>" +
      '<p class="muted">Pilot targets: 50,000 tokens, 90% of native trees alive, 15% of holders return in person, 70% of coins spent, 25% spent outside the Liwa crescent.</p>');
  }

  // ---------- Router and actions ----------
  function route() {
    refreshUnlocks();
    var h = location.hash || "#/";
    if (h.indexOf("#/tree/") === 0) return viewTree(decodeURIComponent(h.slice(7)));
    ({ "#/": viewHome, "#/plant": viewPlant, "#/wallet": viewWallet, "#/stall": viewStall, "#/passport": viewPassport, "#/board": viewBoard, "#/impact": viewImpact }[h] || viewHome)();
  }
  app.addEventListener("click", function (e) {
    var b = e.target.closest("[data-act]"); if (!b || b.tagName === "SELECT") return;
    var a = b.getAttribute("data-act");
    if (a === "t30" || a === "t90") { S.simDays += a === "t30" ? 30 : 90; save(); route(); }
    else if (a === "t0") { S.simDays = 0; save(); route(); }
    else if (a === "reset") {
      if (b.getAttribute("data-armed")) { S = blank(); seed(); save(); location.hash = "#/"; route(); toast("Demo data reset."); }
      else { b.setAttribute("data-armed", "1"); b.textContent = "Tap again to reset"; }
    }
    else if (a === "logout") { S.current = null; save(); location.hash = "#/"; route(); }
    else if (a === "as") { S.current = b.getAttribute("data-id"); save(); route(); }
    else if (a === "buy") {
      var sp = b.getAttribute("data-sp"); var n = Math.max(1, Math.min(60, parseInt(document.getElementById("n-" + sp).value, 10) || 1));
      var ids = buyTokens(S.current, sp, n); location.hash = "#/tree/" + ids[ids.length - 1];
    }
    else if (a === "scan") { scanTree(S.current, b.getAttribute("data-id")); toast("Return visit recorded. This adds +0.5x to coins unlocking in the next 3 months."); }
    else if (a === "checkin") {
      var r = checkIn(S.current, b.getAttribute("data-id")); route();
      if (r.rewarded) toast("Passport complete! " + PASSPORT_FREE_TREES + " free ghaf trees are planted in your name.");
      else if (r.done && !tokensOf(S.current)) toast("Passport complete. Buy at least one token to claim your free trees.");
    }
  });
  app.addEventListener("change", function (e) {
    var t = e.target; if (t.getAttribute("data-act") === "status") { var tr = tree(t.getAttribute("data-id")); tr.status = t.value; save(); route(); }
  });
  function toast(msg) { var d = document.createElement("div"); d.className = "toast"; d.textContent = msg; document.body.appendChild(d); setTimeout(function () { d.remove(); }, 3500); }

  load();
  window.addEventListener("hashchange", route);
  route();
})();
