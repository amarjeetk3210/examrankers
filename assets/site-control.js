/* ExamRankers site control (12 Dec 2026).
   Admin Panel ke badlaav site par lagata hai:
   - ghoshna (announcement) aur maintenance sandesh
   - test chhupana, naya test jodna
   - sawal edit / jodna / hatana, solution edit
   Badlaav do jagah se aate hain:
   1. Isi browser ka draft (localStorage "erAdminControl") — sirf
      admin ko apne device par preview dikhta hai.
   2. Firebase Firestore "settings/siteControl" — setup ke baad
      panel se save karte hi sabke liye live.
   Config khaali ho to koi network call nahi; draft na ho to
   site par koi asar nahi. */
(function () {
  "use strict";
  var KEY = "erAdminControl";
  var data = null;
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
  function isAdmin() {
    try {
      var p = JSON.parse(localStorage.getItem("erProfile") || "null");
      return !!(p && String(p.email || "").trim().toLowerCase() ===
        (window.erLoginRecordAdminEmail || "amarjitkumar3210@gmail.com"));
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

  function loadRemote() {
    if (!window.erLoginRecordConfigured || !window.erLoginRecordConfigured()) return;
    if (!window.erLoginRecordLoadSdk) return;
    window.erLoginRecordLoadSdk().then(function () {
      return firebase.firestore().collection("settings").doc("siteControl").get();
    }).then(function (snap) {
      if (snap && snap.exists) {
        data = clean(snap.data());
        applyAll();
      }
    }).catch(function () { /* remote na mile to draft/site aam chale */ });
  }

  /* Panel ke liye: Firestore mein save (sirf admin, rules rokta hai). */
  window.erSiteControlSaveRemote = function (d) {
    if (!window.erLoginRecordConfigured || !window.erLoginRecordConfigured()) {
      return Promise.reject(new Error("setup-pending"));
    }
    return window.erLoginRecordLoadSdk().then(function (fb) {
      return new Promise(function (resolve, reject) {
        var unsub = fb.auth().onAuthStateChanged(function (user) {
          unsub();
          if (!user) { reject(new Error("not-logged-in")); return; }
          if (String(user.email || "").trim().toLowerCase() !==
              window.erLoginRecordAdminEmail) {
            reject(new Error("not-admin")); return;
          }
          firebase.firestore().collection("settings").doc("siteControl")
            .set(clean(d), { merge: false }).then(resolve).catch(reject);
        });
      });
    });
  };

  function init() {
    data = localDraft();
    var hasDraft = data.announcement || data.maintenance ||
      data.hiddenTests.length || data.customTests.length ||
      Object.keys(data.edits).length ||
      (data.design && (data.design.bannerText || data.design.theme !== "navy" ||
        data.design.showLogo === false || data.design.fontScale !== 100));
    if (!hasDraft) data = empty();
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
