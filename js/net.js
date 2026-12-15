/*
  連線層：同一套介面，兩種做法
  - Firebase：真正的多支手機連線（填好 firebase-config.js 後啟用）
  - 單機測試：同一個瀏覽器的多個分頁互相連線（不需任何帳號）
*/
(function () {
  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = src;
      s.onload = resolve;
      s.onerror = function () { reject(new Error('無法載入 ' + src)); };
      document.head.appendChild(s);
    });
  }

  /* ---------------- 單機測試（localStorage + BroadcastChannel） ---------------- */
  function LocalDB() {
    var KEY = 'feedgame_localdb_v1';
    var listeners = [];
    var ch = null;
    try { ch = new BroadcastChannel('feedgame'); } catch (e) { ch = null; }

    function read() {
      try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; }
    }
    function parts(path) { return path.split('/').filter(Boolean); }
    function getAt(tree, path) {
      var n = tree, p = parts(path);
      for (var i = 0; i < p.length; i++) {
        if (n == null || typeof n !== 'object') return null;
        n = n[p[i]];
      }
      return n === undefined ? null : n;
    }
    function setAt(tree, path, val) {
      var p = parts(path), n = tree;
      for (var i = 0; i < p.length - 1; i++) {
        if (typeof n[p[i]] !== 'object' || n[p[i]] === null) n[p[i]] = {};
        n = n[p[i]];
      }
      var last = p[p.length - 1];
      if (val === null || val === undefined) delete n[last];
      else n[last] = JSON.parse(JSON.stringify(val));
    }
    function fire(l, tree) {
      var v = getAt(tree, l.path);
      if (l.type === 'value') {
        var s = JSON.stringify(v);
        if (s !== l.last) { l.last = s; l.cb(v); }
      } else {
        var obj = v || {};
        Object.keys(obj).sort().forEach(function (k) {
          if (!l.seen[k]) { l.seen[k] = true; l.cb(k, obj[k]); }
        });
      }
    }
    function notify() {
      var tree = read();
      listeners.slice().forEach(function (l) { if (listeners.indexOf(l) >= 0) fire(l, tree); });
    }
    function write(tree) {
      localStorage.setItem(KEY, JSON.stringify(tree));
      notify();
      if (ch) ch.postMessage('changed');
    }
    if (ch) ch.onmessage = notify;
    window.addEventListener('storage', function (e) { if (e.key === KEY) notify(); });

    // 清掉一天以前的舊房間
    (function cleanup() {
      var t = read(), rooms = t.rooms || {}, changed = false;
      Object.keys(rooms).forEach(function (k) {
        var m = rooms[k] && rooms[k].meta;
        if (!m || Date.now() - (m.createdAt || 0) > 864e5) { delete rooms[k]; changed = true; }
      });
      if (changed) { t.rooms = rooms; localStorage.setItem(KEY, JSON.stringify(t)); }
    })();

    var counter = 0;
    var unloadRemovals = [];
    window.addEventListener('pagehide', function () {
      if (!unloadRemovals.length) return;
      var t = read();
      unloadRemovals.forEach(function (p) { setAt(t, p, null); });
      write(t);
    });

    function sub(l) {
      listeners.push(l);
      setTimeout(function () { if (listeners.indexOf(l) >= 0) fire(l, read()); }, 0);
      return function () { var i = listeners.indexOf(l); if (i >= 0) listeners.splice(i, 1); };
    }

    return {
      mode: 'local',
      get: function (path) { return Promise.resolve(getAt(read(), path)); },
      set: function (path, val) { var t = read(); setAt(t, path, val); write(t); return Promise.resolve(); },
      update: function (path, obj) {
        var t = read();
        Object.keys(obj).forEach(function (k) { setAt(t, path + '/' + k, obj[k]); });
        write(t);
        return Promise.resolve();
      },
      push: function (path, val) {
        var key = String(Date.now()).padStart(15, '0') + '_' + String(counter++).padStart(6, '0') +
          Math.random().toString(36).slice(2, 6);
        var t = read(); setAt(t, path + '/' + key, val); write(t);
        return Promise.resolve(key);
      },
      remove: function (path) { var t = read(); setAt(t, path, null); write(t); return Promise.resolve(); },
      onValue: function (path, cb) { return sub({ path: path, type: 'value', cb: cb, last: undefined }); },
      onChildAdded: function (path, cb) { return sub({ path: path, type: 'child', cb: cb, seen: {} }); },
      onDisconnectRemove: function (path) { unloadRemovals.push(path); },
      cancelDisconnect: function (path) {
        unloadRemovals = unloadRemovals.filter(function (p) { return p !== path; });
      }
    };
  }

  /* ---------------- Firebase Realtime Database ---------------- */
  function FirebaseDB(config) {
    var V = '10.12.2';
    return loadScript('https://www.gstatic.com/firebasejs/' + V + '/firebase-app-compat.js')
      .then(function () { return loadScript('https://www.gstatic.com/firebasejs/' + V + '/firebase-database-compat.js'); })
      .then(function () {
        if (!firebase.apps.length) firebase.initializeApp(config);
        var db = firebase.database();
        return {
          mode: 'firebase',
          get: function (p) { return db.ref(p).get().then(function (s) { return s.val(); }); },
          set: function (p, v) { return db.ref(p).set(v); },
          update: function (p, o) { return db.ref(p).update(o); },
          push: function (p, v) { var r = db.ref(p).push(); return r.set(v).then(function () { return r.key; }); },
          remove: function (p) { return db.ref(p).remove(); },
          onValue: function (p, cb) {
            var r = db.ref(p), h = function (s) { cb(s.val()); };
            r.on('value', h);
            return function () { r.off('value', h); };
          },
          onChildAdded: function (p, cb) {
            var r = db.ref(p), h = function (s) { cb(s.key, s.val()); };
            r.on('child_added', h);
            return function () { r.off('child_added', h); };
          },
          onDisconnectRemove: function (p) { db.ref(p).onDisconnect().remove(); },
          cancelDisconnect: function (p) { db.ref(p).onDisconnect().cancel(); }
        };
      });
  }

  window.Net = {
    init: function () {
      var cfg = window.FIREBASE_CONFIG;
      if (cfg && cfg.apiKey && cfg.databaseURL) {
        return FirebaseDB(cfg).catch(function (err) {
          console.warn('Firebase 載入失敗，改用單機測試模式', err);
          var db = LocalDB(); db.fallback = true; return db;
        });
      }
      return Promise.resolve(LocalDB());
    }
  };
})();
