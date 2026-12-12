/* ExamRankers site control (12 Dec 2026).
   Admin Panel ke badlaav site par lagata hai:
   - ghoshna (announcement) aur maintenance sandesh
   - test chhupana, naya test jodna
   - sawal edit / jodna / hatana, solution edit
   Badlaav do jagah se aate hain:
   1. Isi browser ka draft (localStorage "erAdminControl") — sirf
      admin ko apne device par preview dikhta hai.
   2. Firebase Firestore "settings/siteControl" — panel se
      "sabke liye live karo" dabate hi sabko dikhta hai. Site
      khulte hi halki REST jaanch se setting aati hai, SDK nahi.
   Config khaali ho to koi network call nahi; draft na ho to
   site par koi asar nahi. */
(function () {
  "use strict";
  var KEY = "erAdminControl";
  var LIVE_KEY = "erSiteControlLive";
  var data = null;
  var dataSource = "none";
  var appliedCatalog = false;

  function empty() {
    return { announcement: "", maintenance: "", hiddenTests: [],
             customTests: [], edits: {}, design: {} };
  }
  function clean(d) {
    var o = empty();
    if (!d || typeof d !== "object") return o;
    o.announcement = String(d.announcement || "").slice(0, 300);
    o.maintenance = String(d.maintenance || "").slice(0, 500);
    if (Array.isArray(d.hiddenTests)) o.hiddenTests = d.hiddenTests.map(String).slice(0, 500);
    if (Array.isArray(d.customTests)) o.customTests = d.customTests.slice(0, 100);
    if (d.edits && typeof d.edits === "object") o.edits = d.edits;
    if (d.design && typeof d.design === "object") {
      var th = ["navy","violet","orange","green","dark"];
      o.design = {
        theme: th.indexOf(d.design.theme) >= 0 ? d.design.theme : "navy",
        bannerText: String(d.design.bannerText || "").slice(0, 200),
        showLogo: d.design.showLogo !== false,
        fontScale: [90,100,110,120].indexOf(Number(d.design.fontScale)) >= 0
          ? Number(d.design.fontScale) : 100
      };
    }
    return o;
  }
  function localDraft() {
    try { return clean(JSON.parse(localStorage.getItem(KEY) || "null")); }
    catch (e) { return empty(); }
  }
  function liveCache() {
    try { return clean(JSON.parse(localStorage.getItem(LIVE_KEY) || "null")); }
    catch (e) { return empty(); }
  }
  function hasContent(d) {
    return !!(d && (d.announcement || d.maintenance ||
      (d.hiddenTests && d.hiddenTests.length) ||
      (d.customTests && d.customTests.length) ||
      (d.edits && Object.keys(d.edits).length) ||
      (d.design && (d.design.bannerText ||
        (d.design.theme && d.design.theme !== "navy") ||
        d.design.showLogo === false ||
        (d.design.fontScale && d.design.fontScale !== 100)))));
  }
  function isAdmin() {
    try {
      var p = JSON.parse(localStorage.getItem("erProfile") || "null");
      return !!(p && String(p.email || "").trim().toLowerCase() ===
        window.erLoginRecordAdminEmail);
    } catch (e) { return false; }
  }
  window.erSiteControlData = function () { return data || localDraft(); };
  window.erSiteControlSaveDraft = function (d) {
    try { localStorage.setItem(KEY, JSON.stringify(clean(d))); } catch (e) {}
  };

  function applyDesign() {
    var old = document.getElementById("er-design-style");
    if (old) old.remove();
    var oldB = document.getElementById("er-design-banner");
    if (oldB) oldB.remove();
    var d = (data && data.design) || {};
    if (!d.theme && !d.bannerText && d.showLogo !== false &&
        (!d.fontScale || d.fontScale === 100)) return;
    var themes = {
      navy:   ["#141e4a", "#3b2fb0", "#ff8a1e"],
      violet: ["#2a1060", "#6d28d9", "#f59e0b"],
      orange: ["#431407", "#c2410c", "#3b2fb0"],
      green:  ["#052e22", "#047857", "#ff8a1e"],
      dark:   ["#05070f", "#1f2937", "#ff8a1e"]
    };
    var t = themes[d.theme] || themes.navy;
    var css = "header,.topbar,.sidebar,aside{background:linear-gradient(120deg," +
      t[0] + "," + t[1] + ")!important}" +
      "button,.btn{background-color:" + t[2] + "}" +
      "a{color:" + t[1] + "}html{font-size:" + (d.fontScale || 100) + "%}";
    if (d.showLogo === false)
      css += 'img[src*="logo"]{display:none!important}';
    var st = document.createElement("style");
    st.id = "er-design-style"; st.textContent = css;
    document.head.appendChild(st);
    if (d.bannerText) {
      var b = document.createElement("div");
      b.id = "er-design-banner"; b.setAttribute("role", "status");
      b.style.cssText = "background:linear-gradient(120deg," + t[0] + "," + t[1] +
        ");color:#fff;font:700 15px/1.6 system-ui,sans-serif;text-align:center;padding:12px 16px";
      b.textContent = d.bannerText;
      document.body.insertBefore(b, document.body.firstChild);
    }
  }
  function showBars() {
    if (!data) return;
    var old = document.getElementById("er-site-control-bar");
    if (old) old.remove();
    var oldM = document.getElementById("er-maintenance-box");
    if (oldM) oldM.remove();
    if (data.announcement) {
      var bar = document.createElement("div");
      bar.id = "er-site-control-bar";
      bar.setAttribute("role", "status");
      bar.style.cssText = "position:sticky;top:0;z-index:9998;background:#ff8a1e;" +
        "color:#1a1200;font:600 14px/1.5 system-ui,sans-serif;text-align:center;" +
        "padding:9px 14px";
      bar.textContent = data.announcement;
      document.body.insertBefore(bar, document.body.firstChild);
    }
    if (data.maintenance && !isAdmin()) {
      var box = document.createElement("div");
      box.id = "er-maintenance-box";
      box.style.cssText = "position:fixed;inset:0;z-index:9999;background:#0d1530;" +
        "color:#eef1ff;display:flex;align-items:center;justify-content:center;" +
        "padding:24px;text-align:center;font:16px/1.7 system-ui,sans-serif";
      var inner = document.createElement("div");
      var h = document.createElement("h1");
      h.textContent = "ExamRankers";
      h.style.cssText = "font-size:26px;margin:0 0 10px";
      var p = document.createElement("p");
      p.textContent = data.maintenance;
      inner.appendChild(h); inner.appendChild(p);
      box.appendChild(inner);
      document.body.appendChild(box);
    }
  }

  /* Catalog aane ke baad: chhupaye test hatao, naye test jodo. */
  window.erSiteControlCatalog = function (categories) {
    if (!data || !Array.isArray(categories)) return categories;
    var hidden = {};
    data.hiddenTests.forEach(function (id) { hidden[id] = true; });
    var out = categories.filter(function (c) { return !hidden[c.id]; });
    var have = {};
    out.forEach(function (c) { have[c.id] = true; });
    data.customTests.forEach(function (t) {
      if (!t || !t.id || have[t.id] || hidden[t.id]) return;
      if (!Array.isArray(t.questions) || !t.questions.length) return;
      out.push({
        id: String(t.id), name: String(t.name || t.id),
        en: String(t.en || ""), desc: String(t.desc || ""),
        minutes: Number(t.minutes) || 30,
        neg: (t.neg != null ? Number(t.neg) : 0.25),
        negLabel: String(t.negLabel || "0.25"),
        marksEach: Number(t.marksEach) || 1,
        questions: t.questions, __src: String(t.id),
        __eff: t.questions.length, __opts: "", __lang: 3
      });
    });
    appliedCatalog = true;
    return out;
  };

  /* Test data load hone ke baad sawal badlaav lagao. */
  window.erSiteControlTest = function (full) {
    if (!data || !full || !Array.isArray(full.questions)) return full;
    var ed = data.edits[full.id];
    if (!ed) return full;
    var qs = full.questions.slice();
    if (ed.edit) {
      Object.keys(ed.edit).forEach(function (k) {
        var i = parseInt(k, 10);
        if (i >= 0 && i < qs.length && ed.edit[k]) qs[i] = ed.edit[k];
      });
    }
    if (Array.isArray(ed.add)) {
      ed.add.forEach(function (q) { if (q && q.q) qs.push(q); });
    }
    if (Array.isArray(ed.del) && ed.del.length) {
      var del = {};
      ed.del.forEach(function (i) { del[i] = true; });
      qs = qs.filter(function (_q, i) { return !del[i]; });
    }
    full.questions = qs;
    full.__eff = qs.filter(function (q) { return !q.del && !q.unv; }).length;
    return full;
  };

  function applyAll() {
    applyDesign();
    showBars();
    if (window.erSiteControlRefresh) {
      try { window.erSiteControlRefresh(); } catch (e) {}
    }
  }

  /* Firestore ke typed value ko aam JavaScript value banao. */
  function fsValue(v) {
    if (!v || typeof v !== "object") return null;
    if ("stringValue" in v) return v.stringValue;
    if ("booleanValue" in v) return v.booleanValue;
    if ("integerValue" in v) return Number(v.integerValue);
    if ("doubleValue" in v) return v.doubleValue;
    if ("nullValue" in v) return null;
    if (v.arrayValue) return (v.arrayValue.values || []).map(fsValue);
    if (v.mapValue) return fsFields(v.mapValue.fields || {});
    return null;
  }
  function fsFields(fields) {
    var o = {};
    Object.keys(fields || {}).forEach(function (k) { o[k] = fsValue(fields[k]); });
    return o;
  }

  /* Live setting server se lao. Firebase SDK nahi, sirf ek halki
     REST jaanch — pehla page bhari nahi hota. Setting na mile ya
     network fail ho to site waise hi chalti hai. */
  var remotePromise = null;
  window.erSiteControlFetchRemote = function () {
    if (remotePromise) return remotePromise;
    var cfg = window.erFirebaseConfig;
    if (!cfg || !cfg.apiKey || !cfg.projectId || !window.fetch) {
      remotePromise = Promise.resolve(null);
      return remotePromise;
    }
    var url = "https://firestore.googleapis.com/v1/projects/" +
      encodeURIComponent(cfg.projectId) +
      "/databases/(default)/documents/settings/siteControl?key=" +
      encodeURIComponent(cfg.apiKey);
    var opts = {};
    try {
      var ctl = new AbortController();
      opts.signal = ctl.signal;
      setTimeout(function () { try { ctl.abort(); } catch (e) {} }, 6000);
    } catch (e) {}
    remotePromise = fetch(url, opts).then(function (r) {
      if (r.status === 404) return { __missing: true };
      if (!r.ok) return null;
      return r.json();
    }).then(function (doc) {
      if (!doc) return null;
      if (doc.__missing) {
        try { localStorage.removeItem(LIVE_KEY); } catch (e) {}
        return { __missing: true };
      }
      var d = clean(fsFields(doc.fields || {}));
      try { localStorage.setItem(LIVE_KEY, JSON.stringify(d)); } catch (e) {}
      return d;
    }).catch(function () { return null; });
    return remotePromise;
  };

  function loadRemote() {
    var run = function () {
      window.erSiteControlFetchRemote().then(function (d) {
        if (!d) return;
        /* Admin ke draft preview ko live setting na kaate.
           login-record ab load ho chuka hai, isliye admin jaanch
           pakki hai; draft yahin lagao. */
        if (isAdmin() && hasContent(localDraft())) {
          if (dataSource !== "draft") {
            data = localDraft(); dataSource = "draft"; applyAll();
          }
          return;
        }
        if (d.__missing) {
          if (dataSource === "live") { data = empty(); dataSource = "none"; applyAll(); }
          return;
        }
        data = d; dataSource = "live";
        applyAll();
      }).catch(function () { /* setting na mile to site aam chale */ });
    };
    /* Page pehle khul jaye, setting peeche se aaye. */
    if (window.requestIdleCallback) requestIdleCallback(run, { timeout: 1500 });
    else setTimeout(run, 600);
  }

  /* Panel ke liye: Firestore mein save (sirf admin, rules rokta hai). */
  window.erSiteControlSaveRemote = function (d) {
    if (!window.erLoginRecordConfigured || !window.erLoginRecordConfigured()) {
      return Promise.reject(new Error("setup-pending"));
    }
    return window.erLoginRecordLoadSdk().then(function (fb) {
      return new Promise(function (resolve, reject) {
        var unsub = fb.auth().onAuthStateChanged(function (user) {
          if (unsub) unsub();
          if (!user) { reject(new Error("not-logged-in")); return; }
          if (String(user.email || "").trim().toLowerCase() !==
              window.erLoginRecordAdminEmail) {
            reject(new Error("not-admin")); return;
          }
          var cleaned = clean(d);
          firebase.firestore().collection("settings").doc("siteControl")
            .set(cleaned, { merge: false }).then(function () {
              try { localStorage.setItem(LIVE_KEY, JSON.stringify(cleaned)); } catch (e) {}
              data = cleaned; dataSource = "live";
              resolve();
            }).catch(reject);
        });
      });
    });
  };

  function init() {
    var draft = localDraft();
    if (isAdmin() && hasContent(draft)) {
      data = draft; dataSource = "draft";
    } else {
      var cached = liveCache();
      if (hasContent(cached)) { data = cached; dataSource = "live"; }
      else { data = empty(); dataSource = "none"; }
    }
    applyDesign();
    showBars();
    /* login-record.js config ke liye; na ho to chup */
    if (!window.erLoginRecordConfigured) {
      var s = document.createElement("script");
      s.src = "assets/login-record.js"; s.async = true;
      s.onload = loadRemote;
      document.head.appendChild(s);
    } else {
      loadRemote();
    }
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else { init(); }
})();
