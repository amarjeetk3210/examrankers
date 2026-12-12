/* ExamRankers login record (12 Dec 2026).
   Login par naam/email/samaye Firebase (free) mein record hota hai,
   taaki admin ko pata chale site par kaun login hua.
   Setup 12 Dec 2026 ko poora ho gaya, config lag gayi hai:
   login par record banta hai. SDK sirf login/panel par lazy
   load hota hai, pehla page bhari nahi hota.
   List sirf admin email ko dikhti hai — asal rok Firestore rules
   mein hai, is file mein nahi. */
(function () {
  "use strict";
  var ER_FIREBASE_CONFIG = {
    apiKey: "AIzaSyDsfgLGrfX5cNwkSB0FKc960uWQU0GDV38",
    authDomain: "examrank-517209.firebaseapp.com",
    projectId: "examrank-517209",
    storageBucket: "examrank-517209.firebasestorage.app",
    messagingSenderId: "58868598197",
    appId: "1:58868598197:web:29ae397be44015f92385fc"
  };
  var ER_ADMIN_EMAIL = "amarjitkumar3210@gmail.com";
  var SDK = "https://www.gstatic.com/firebasejs/10.14.1/";

  function configured() {
    return !!(ER_FIREBASE_CONFIG.apiKey && ER_FIREBASE_CONFIG.projectId &&
              ER_FIREBASE_CONFIG.authDomain && ER_FIREBASE_CONFIG.appId);
  }
  window.erLoginRecordConfigured = configured;
  window.erLoginRecordAdminEmail = ER_ADMIN_EMAIL;
  /* Web config secret nahi hai; site-control halki REST jaanch
     ke liye istemal karta hai (SDK har page par nahi). */
  window.erFirebaseConfig = ER_FIREBASE_CONFIG;

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = src; s.async = true;
      s.onload = resolve; s.onerror = reject;
      document.head.appendChild(s);
    });
  }
  var sdkPromise = null;
  function loadSdk() {
    if (sdkPromise) return sdkPromise;
    sdkPromise = loadScript(SDK + "firebase-app-compat.js")
      .then(function () { return loadScript(SDK + "firebase-auth-compat.js"); })
      .then(function () { return loadScript(SDK + "firebase-firestore-compat.js"); })
      .then(function () {
        if (!firebase.apps.length) firebase.initializeApp(ER_FIREBASE_CONFIG);
        return firebase;
      });
    return sdkPromise;
  }
  window.erLoginRecordLoadSdk = loadSdk;

  /* Login screen par saaf notice — sirf tab jab record asal mein
     chalu ho, warna jhootha vaada nahi. */
  window.erLoginRecordNotice = function () {
    if (!configured()) return;
    var card = document.querySelector(".er-login-card");
    if (!card || document.getElementById("er-login-record-notice")) return;
    var en = window.erUiLangPref === "en";
    var p = document.createElement("p");
    p.id = "er-login-record-notice";
    p.style.cssText = "font-size:12px;line-height:1.5;opacity:.75;margin:10px 4px 0";
    p.textContent = en
      ? "When you log in, your name and email are recorded so the site admin can see who has logged in."
      : "लॉगिन करने पर आपका नाम और ईमेल रिकॉर्ड होता है, ताकि साइट के admin को पता चले कि कौन लॉगिन हुआ।";
    card.appendChild(p);
  };

  /* Google login ke baad bulaya jata hai. Access token se Firebase
     mein sign-in karke apna record likhta hai. Fail ho to chup —
     login/test kabhi nahi rukta. */
  window.erRecordLogin = function (profile, accessToken) {
    if (!configured() || !profile || !profile.email || !accessToken) return;
    loadSdk().then(function (fb) {
      var cred = fb.auth.GoogleAuthProvider.credential(null, accessToken);
      return fb.auth().signInWithCredential(cred);
    }).then(function (res) {
      var user = res.user;
      var db = firebase.firestore();
      var ref = db.collection("users").doc(user.uid);
      return ref.get().then(function (snap) {
        var data = {
          name: profile.name || user.displayName || "",
          email: String(profile.email).trim().toLowerCase(),
          lastLogin: firebase.firestore.FieldValue.serverTimestamp(),
          loginCount: firebase.firestore.FieldValue.increment(1)
        };
        if (!snap.exists) {
          data.firstLogin = firebase.firestore.FieldValue.serverTimestamp();
        }
        return ref.set(data, { merge: true });
      });
    }).catch(function () { /* record fail = login phir bhi chale */ });
  };

  /* Admin page ke liye list. Sirf admin email par; asal rok
     Firestore rules mein hai (dusra account list padh hi nahi sakta). */
  window.erLoginRecordList = function () {
    if (!configured()) return Promise.reject(new Error("setup-pending"));
    return loadSdk().then(function (fb) {
      return new Promise(function (resolve, reject) {
        var unsub = fb.auth().onAuthStateChanged(function (user) {
          if (unsub) unsub();
          if (!user) { reject(new Error("not-logged-in")); return; }
          if (String(user.email || "").trim().toLowerCase() !== ER_ADMIN_EMAIL) {
            reject(new Error("not-admin")); return;
          }
          firebase.firestore().collection("users")
            .orderBy("lastLogin", "desc").limit(500).get()
            .then(function (snap) {
              var rows = [];
              snap.forEach(function (doc) {
                var d = doc.data() || {};
                rows.push({
                  name: d.name || "",
                  email: d.email || "",
                  loginCount: d.loginCount || 1,
                  firstLogin: d.firstLogin && d.firstLogin.toDate ? d.firstLogin.toDate() : null,
                  lastLogin: d.lastLogin && d.lastLogin.toDate ? d.lastLogin.toDate() : null
                });
              });
              resolve(rows);
            }).catch(reject);
        });
      });
    });
  };
})();
