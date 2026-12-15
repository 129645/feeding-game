/* 叢林餵食大作戰：遊戲主程式 */
(function () {
  'use strict';

  /* ======================= 可調整的設定 ======================= */
  var CFG = {
    comboWindowMs: 300,     // 老師兩個圖案在幾毫秒內按下，算「同時出兩題」
    systemDisplayMs: 2500,  // 系統出題：動物最多停留幾毫秒
    systemGapMin: 1500,     // 系統出題：下一題前的最短間隔
    systemGapMax: 3000,     // 系統出題：下一題前的最長間隔
    systemDoubleRate: 0.25, // 系統出題：出現兩隻動物的機率
    accHigh: 0.8,           // 答對率多少以上算「高」
    fixedFastSec: 1.2,      // 學生少於 3 人時，幾秒內算「快」
    minForMedian: 3,        // 幾位以上學生才用「同場中位數」比較
    dropLastMs: 1000,       // 結束前不到幾毫秒出現的題目不計分
    resultWaitMs: 6000      // 老師等待學生回傳成績的最長時間
  };

  /* ======================= 小工具 ======================= */
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  var fmtTime = function (ms) {
    var s = Math.max(0, Math.ceil(ms / 1000));
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  };
  var pct = function (x) { return x == null ? '—' : Math.round(x * 100) + '%'; };
  var sec = function (x) { return x == null ? '—' : x.toFixed(2) + ' 秒'; };
  var rid = function () { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); };
  var animalNames = function (arr) { return arr.map(function (a) { return ANIMALS[a].name; }).join('＋'); };
  var foodNames = function (arr) { return arr.map(function (f) { return FOODS[f].name; }).join('＋'); };

  function paintArt(root) {
    $$('[data-art]', root).forEach(function (el) {
      if (!el.dataset.painted) { el.innerHTML = ART[el.dataset.art] || ''; el.dataset.painted = '1'; }
    });
  }

  var current = null;
  function show(id) {
    $$('.screen').forEach(function (s) { s.classList.toggle('active', s.id === id); });
    current = id;
  }

  // 讓螢幕不要自動變暗（支援的手機才有效）
  var wakeLock = null;
  function keepAwake(on) {
    try {
      if (on && 'wakeLock' in navigator && !wakeLock) {
        navigator.wakeLock.request('screen').then(function (w) {
          wakeLock = w; w.addEventListener('release', function () { wakeLock = null; });
        }).catch(function () {});
      } else if (!on && wakeLock) { wakeLock.release(); wakeLock = null; }
    } catch (e) {}
  }
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible' && (T.playing || St.playing)) keepAwake(true);
  });

  var db = null;
  var subs = [];
  function track(unsub) { subs.push(unsub); return unsub; }
  function unsubAll() { subs.forEach(function (u) { try { u(); } catch (e) {} }); subs = []; }

  /* ======================= 老師端 ======================= */
  var T = {
    code: null, duration: 3, mode: 'custom', round: 0, players: {},
    playing: false, qCount: 0, timerId: null, endAt: 0, sysTimer: null,
    combo: null, comboTimer: null, results: {}, expected: [], resultUnsub: null, waitTimer: null
  };

  function genCode() { return String(1000 + Math.floor(Math.random() * 9000)); }

  function teacherOpen() {
    show('s-t-lobby');
    $('#t-code').textContent = '----';
    $('#t-qr').innerHTML = '';
    tryCreate(0);
  }

  function tryCreate(attempt) {
    var code = genCode();
    db.get('rooms/' + code + '/meta').then(function (m) {
      if (m && Date.now() - (m.createdAt || 0) < 6 * 3600e3 && attempt < 20) return tryCreate(attempt + 1);
      T.code = code; T.round = 0; T.players = {};
      return db.set('rooms/' + code, {
        meta: { status: 'lobby', round: 0, duration: T.duration, mode: T.mode, createdAt: Date.now() }
      }).then(function () {
        db.onDisconnectRemove('rooms/' + code);
        $('#t-code').textContent = code;
        renderQR(code);
        track(db.onValue('rooms/' + code + '/players', function (p) {
          T.players = p || {};
          renderPlayers();
        }));
      });
    }).catch(function (e) {
      showMsg('無法建立房間，請檢查網路後再試一次。');
      console.error(e);
    });
  }

  function joinUrl(code) {
    return location.origin + location.pathname.replace(/index\.html$/, '') + '?room=' + code;
  }

  function renderQR(code) {
    var box = $('#t-qr'), hint = $('#t-qr-hint');
    var url = joinUrl(code);
    if (location.protocol === 'file:') {
      box.style.display = 'none';
      hint.textContent = '（上傳到網路後才會出現 QR Code）請學生輸入房間號碼';
      return;
    }
    hint.textContent = '請學生用手機掃描，或輸入房間號碼';
    function draw() {
      try {
        var qr = qrcode(0, 'M'); qr.addData(url); qr.make();
        box.innerHTML = qr.createSvgTag(4, 2);
        box.style.display = '';
      } catch (e) { box.style.display = 'none'; }
    }
    if (window.qrcode) return draw();
    var s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js';
    s.onload = draw;
    s.onerror = function () { box.style.display = 'none'; };
    document.head.appendChild(s);
  }

  function renderPlayers() {
    var ids = Object.keys(T.players);
    $('#t-count').textContent = ids.length;
    var ul = $('#t-players');
    if (!ids.length) { ul.innerHTML = '<li class="empty">等待學生加入…</li>'; }
    else {
      ul.innerHTML = ids.sort(function (a, b) { return (T.players[a].joinedAt || 0) - (T.players[b].joinedAt || 0); })
        .map(function (id) { return '<li>' + esc(T.players[id].name) + '</li>'; }).join('');
    }
    $('#btn-start').disabled = !ids.length;
  }

  function teacherStart() {
    if (!T.code) return;
    T.round += 1;
    T.qCount = 0;
    T.results = {};
    T.expected = Object.keys(T.players);
    var base = 'rooms/' + T.code;
    db.remove(base + '/q').then(function () { return db.remove(base + '/r'); }).then(function () {
      return db.set(base + '/meta', {
        status: 'playing', round: T.round, duration: T.duration, mode: T.mode,
        createdAt: Date.now(), startedAt: Date.now()
      });
    }).then(function () {
      T.playing = true;
      keepAwake(true);
      var scr = $('#s-t-play');
      scr.classList.toggle('mode-system', T.mode === 'system');
      $('#t-mode-label').textContent = T.mode === 'system' ? '系統出題' : '自行出題';
      $('#t-qcount').textContent = '0';
      $('#t-last').textContent = T.mode === 'system' ? '' : '按下動物就會出現在學生畫面';
      show('s-t-play');
      T.endAt = performance.now() + T.duration * 60000;
      tickTeacher();
      T.timerId = setInterval(tickTeacher, 250);
      if (T.mode === 'system') scheduleSystem(1200);
    });
  }

  function tickTeacher() {
    var left = T.endAt - performance.now();
    $('#t-timer').textContent = fmtTime(left);
    if (left <= 0) teacherEnd();
  }

  function pushQuestion(animals) {
    if (!T.playing) return;
    T.qCount += 1;
    $('#t-qcount').textContent = T.qCount;
    $('#t-last').textContent = '剛出：' + animalNames(animals);
    db.push('rooms/' + T.code + '/q/' + T.round, { animals: animals, n: T.qCount });
  }

  // 自行出題：0.3 秒內按下的圖案合成一題
  function teacherTap(animal, btn) {
    if (!T.playing) return;
    btn.classList.add('hit');
    setTimeout(function () { btn.classList.remove('hit'); }, 180);
    if (!T.combo) {
      T.combo = [animal];
      T.comboTimer = setTimeout(flushCombo, CFG.comboWindowMs);
    } else if (T.combo.indexOf(animal) < 0) {
      T.combo.push(animal);
      if (T.combo.length >= 2) flushCombo();
    }
  }
  function flushCombo() {
    clearTimeout(T.comboTimer);
    var c = T.combo; T.combo = null;
    if (c && c.length) pushQuestion(c);
  }

  // 系統出題
  var lastSingles = [];
  function randomQuestion() {
    var all = ['tiger', 'dog', 'bear'];
    if (Math.random() < CFG.systemDoubleRate) {
      var a = all.slice().sort(function () { return Math.random() - 0.5; });
      return [a[0], a[1]];
    }
    var pool = all;
    // 避免同一隻動物連續出現 3 次
    if (lastSingles.length >= 2 && lastSingles[0] === lastSingles[1]) {
      pool = all.filter(function (x) { return x !== lastSingles[0]; });
    }
    var pick = pool[Math.floor(Math.random() * pool.length)];
    lastSingles.unshift(pick); lastSingles.length = Math.min(lastSingles.length, 2);
    return [pick];
  }
  function scheduleSystem(delay) {
    T.sysTimer = setTimeout(function () {
      if (!T.playing) return;
      pushQuestion(randomQuestion());
      var gap = CFG.systemGapMin + Math.random() * (CFG.systemGapMax - CFG.systemGapMin);
      scheduleSystem(CFG.systemDisplayMs + gap);
    }, delay);
  }

  function teacherEnd() {
    if (!T.playing) return;
    T.playing = false;
    clearInterval(T.timerId);
    clearTimeout(T.sysTimer);
    clearTimeout(T.comboTimer); T.combo = null;
    keepAwake(false);
    db.update('rooms/' + T.code + '/meta', { status: 'ended', endedAt: Date.now() });
    show('s-t-result');
    $('#t-collect').textContent = '收集成績中…';
    renderResults();
    if (T.resultUnsub) T.resultUnsub();
    T.resultUnsub = db.onValue('rooms/' + T.code + '/r/' + T.round, function (r) {
      T.results = r || {};
      renderResults();
      var got = Object.keys(T.results).length;
      if (got >= T.expected.length) $('#t-collect').textContent = '';
    });
    clearTimeout(T.waitTimer);
    T.waitTimer = setTimeout(function () { $('#t-collect').textContent = ''; renderResults(); }, CFG.resultWaitMs);
  }

  /* ---------- 成績分析 ---------- */
  function median(arr) {
    var a = arr.slice().sort(function (x, y) { return x - y; });
    var m = Math.floor(a.length / 2);
    return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
  }

  function analyze(results) {
    var list = Object.keys(results).map(function (sid) {
      var r = results[sid];
      return {
        sid: sid, name: r.name, total: r.total || 0, correct: r.correct || 0, wrong: r.wrong || 0,
        miss: r.miss || 0, falseTaps: r.falseTaps || 0, avgRt: r.avgRt == null ? null : r.avgRt,
        acc: r.total ? r.correct / r.total : null, trials: r.trials || []
      };
    });
    var rts = list.filter(function (x) { return x.avgRt != null; }).map(function (x) { return x.avgRt; });
    var useMedian = rts.length >= CFG.minForMedian;
    var threshold = useMedian ? median(rts) : CFG.fixedFastSec;
    list.forEach(function (x) {
      if (!x.total) { x.judge = '資料不足'; x.jcls = 'j-na'; return; }
      if (x.avgRt == null) { x.judge = '全部沒有作答'; x.jcls = 'j-na'; return; }
      var high = x.acc >= CFG.accHigh;
      // 和中間值一樣快也算「快」，避免剛好在中間的學生被判成慢
      var fast = x.avgRt <= threshold;
      if (high && fast) { x.judge = 'OK'; x.jcls = 'j-ok'; }
      else if (high && !fast) { x.judge = '疑似反應力不佳'; x.jcls = 'j-slow'; }
      else if (!high && fast) { x.judge = '疑似衝動控制不佳'; x.jcls = 'j-imp'; }
      else { x.judge = '疑似視覺區辨力不佳'; x.jcls = 'j-vis'; }
    });
    // 綜合排名：答對率高優先，相同再比反應快
    list.sort(function (a, b) {
      var aa = a.acc == null ? -1 : a.acc, ba = b.acc == null ? -1 : b.acc;
      if (ba !== aa) return ba - aa;
      var ar = a.avgRt == null ? Infinity : a.avgRt, br = b.avgRt == null ? Infinity : b.avgRt;
      return ar - br;
    });
    list.forEach(function (x, i) {
      var p = list[i - 1];
      x.rank = (p && p.acc === x.acc && p.avgRt === x.avgRt) ? p.rank : i + 1;
    });
    return {
      list: list, useMedian: useMedian, threshold: threshold
    };
  }

  function renderResults() {
    var a = analyze(T.results);
    $('#t-basis').textContent = a.useMedian
      ? '平均反應比全場中間值（' + a.threshold.toFixed(2) + ' 秒）快或一樣，算「快」。'
      : '學生少於 3 人，平均反應在 ' + CFG.fixedFastSec + ' 秒以內算「快」。';
    var rows = a.list.map(function (x) {
      return '<tr><td class="rank">' + x.rank + '</td>' +
        '<td><div class="name">' + esc(x.name) + '</div><span class="judge ' + x.jcls + '">' + x.judge + '</span></td>' +
        '<td class="num">' + pct(x.acc) + '<div class="hint">' + x.correct + '/' + x.total + ' 題</div></td>' +
        '<td class="num">' + sec(x.avgRt) + '</td></tr>';
    });
    T.expected.forEach(function (sid) {
      if (!T.results[sid] && T.players[sid]) {
        rows.push('<tr class="pending"><td class="rank">…</td><td>' + esc(T.players[sid].name) +
          '</td><td colspan="2">尚未收到成績</td></tr>');
      }
    });
    $('#t-result-body').innerHTML = rows.join('') || '<tr><td colspan="4" class="hint">還沒有成績</td></tr>';
  }

  function downloadCSV() {
    var a = analyze(T.results);
    var q = function (v) { v = v == null ? '' : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var line = function (arr) { return arr.map(q).join(','); };
    var out = [];
    var now = new Date();
    out.push(line(['叢林餵食大作戰 成績', now.toLocaleString('zh-TW'),
      '時間 ' + T.duration + ' 分', T.mode === 'system' ? '系統出題' : '自行出題']));
    out.push(line(['綜合排名', '姓名', '總題數', '答對', '答錯', '未反應', '答對率', '平均反應(秒)', '判斷', '沒有動物時誤按次數']));
    a.list.forEach(function (x) {
      out.push(line([x.rank, x.name, x.total, x.correct, x.wrong, x.miss,
        x.acc == null ? '' : Math.round(x.acc * 100) + '%',
        x.avgRt == null ? '' : x.avgRt.toFixed(3), x.judge, x.falseTaps]));
    });
    out.push('');
    out.push(line(['姓名', '題號', '題目', '學生按的', '結果', '反應(秒)']));
    a.list.forEach(function (x) {
      x.trials.forEach(function (t) {
        out.push(line([x.name, t.n, t.q, t.taps, t.result, t.rt == null ? '' : t.rt.toFixed(3)]));
      });
    });
    out.push('');
    out.push(line(['此結果僅供課堂觀察參考，不是醫療診斷。']));
    var blob = new Blob(['﻿' + out.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    var link = document.createElement('a');
    var stamp = now.getFullYear() + String(now.getMonth() + 1).padStart(2, '0') + String(now.getDate()).padStart(2, '0') +
      '_' + String(now.getHours()).padStart(2, '0') + String(now.getMinutes()).padStart(2, '0');
    link.href = URL.createObjectURL(blob);
    link.download = '餵食遊戲成績_' + stamp + '.csv';
    document.body.appendChild(link); link.click(); link.remove();
    setTimeout(function () { URL.revokeObjectURL(link.href); }, 5000);
  }

  function teacherAgain() {
    clearTimeout(T.waitTimer);
    if (T.resultUnsub) { T.resultUnsub(); T.resultUnsub = null; }
    db.update('rooms/' + T.code + '/meta', { status: 'lobby' });
    show('s-t-lobby');
  }

  function teacherClose() {
    T.playing = false;
    clearInterval(T.timerId); clearTimeout(T.sysTimer); clearTimeout(T.waitTimer);
    if (T.resultUnsub) { T.resultUnsub(); T.resultUnsub = null; }
    unsubAll();
    if (T.code) { db.cancelDisconnect('rooms/' + T.code); db.remove('rooms/' + T.code); }
    T.code = null;
    keepAwake(false);
    goHome();
  }

  /* ======================= 學生端 ======================= */
  var St = {
    sid: null, name: '', code: null, mode: 'custom', round: -1, playing: false,
    qUnsub: null, endAt: 0, timerId: null,
    cur: null, trials: [], falseTaps: 0, qn: 0
  };

  function studentOpen() {
    show('s-s-join');
    $('#s-error').textContent = '';
    var saved = '';
    try { saved = localStorage.getItem('feedgame_name') || ''; } catch (e) {}
    if (saved && !$('#s-name').value) $('#s-name').value = saved;
    var m = location.search.match(/room=(\d{4})/);
    if (m) $('#s-room').value = m[1];
  }

  function studentJoin() {
    var name = $('#s-name').value.trim();
    var code = $('#s-room').value.trim();
    var err = $('#s-error');
    if (!name) { err.textContent = '請輸入你的名字或座號'; return; }
    if (!/^\d{4}$/.test(code)) { err.textContent = '房間號碼是 4 位數字'; return; }
    err.textContent = '連線中…';
    $('#btn-join').disabled = true;
    db.get('rooms/' + code + '/meta').then(function (meta) {
      $('#btn-join').disabled = false;
      if (!meta) { err.textContent = '找不到這個房間，請再確認號碼'; return; }
      if (meta.status === 'playing') { err.textContent = '這一場已經開始了，請等這一場結束再加入'; return; }
      err.textContent = '';
      try { localStorage.setItem('feedgame_name', name); } catch (e) {}
      St.sid = St.sid || rid();
      St.name = name; St.code = code; St.round = meta.round;
      return db.set('rooms/' + code + '/players/' + St.sid, { name: name, joinedAt: Date.now() }).then(function () {
        db.onDisconnectRemove('rooms/' + code + '/players/' + St.sid);
        $('#s-hello').textContent = '嗨，' + name + '！';
        $('#s-wait-msg').textContent = '等老師開始…';
        $('#s-name-label').textContent = name;
        show('s-s-wait');
        track(db.onValue('rooms/' + code + '/meta', onStudentMeta));
      });
    }).catch(function (e) {
      $('#btn-join').disabled = false;
      err.textContent = '連線失敗，請檢查網路後再試一次';
      console.error(e);
    });
  }

  function onStudentMeta(meta) {
    if (!meta) { // 老師關閉房間
      if (St.code) { studentStop(); showMsg('老師已經結束這個房間了'); }
      return;
    }
    St.mode = meta.mode;
    if (meta.status === 'playing' && meta.round !== St.round) {
      St.round = meta.round;
      studentPlay(meta);
    } else if (meta.status === 'ended' && St.playing) {
      studentFinish();
    } else if (meta.status === 'lobby' && !St.playing && current === 's-s-end') {
      show('s-s-wait');
    }
  }

  function studentPlay(meta) {
    St.playing = true;
    St.trials = []; St.falseTaps = 0; St.qn = 0; St.cur = null;
    $('#stage').innerHTML = '';
    $('#stage').className = 'stage';
    show('s-s-play');
    keepAwake(true);
    St.endAt = performance.now() + meta.duration * 60000;
    tickStudent();
    clearInterval(St.timerId);
    St.timerId = setInterval(tickStudent, 250);
    if (St.qUnsub) St.qUnsub();
    St.qUnsub = db.onChildAdded('rooms/' + St.code + '/q/' + meta.round, onQuestion);
  }

  function tickStudent() {
    $('#s-timer').textContent = fmtTime(St.endAt - performance.now());
  }

  function onQuestion(key, q) {
    if (!St.playing || !q || !q.animals) return;
    if (St.cur && !St.cur.done) finishTrial('miss');
    var animals = q.animals.slice(0, 2);
    var need = {};
    animals.forEach(function (a) { need[ANIMALS[a].food] = a; });
    var cur = {
      n: ++St.qn, animals: animals, need: need, got: {}, gotCount: 0, taps: [],
      done: false, shownAt: null, timeout: null
    };
    St.cur = cur;
    var stage = $('#stage');
    stage.className = 'stage' + (animals.length > 1 ? ' two' : '');
    stage.innerHTML = animals.map(function (a) {
      return '<div class="beast" data-a="' + a + '"><span>' + ART[a] + '</span></div>';
    }).join('');
    // 畫面真的畫出來之後才開始計時
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { if (St.cur === cur && cur.shownAt == null) cur.shownAt = performance.now(); });
    });
    if (St.mode === 'system') {
      cur.timeout = setTimeout(function () { if (St.cur === cur && !cur.done) finishTrial('miss'); }, CFG.systemDisplayMs);
    }
  }

  function studentTap(food, btn) {
    btn.classList.add('press');
    setTimeout(function () { btn.classList.remove('press'); }, 140);
    if (!St.playing) return;
    var cur = St.cur;
    if (!cur || cur.done) {
      // 動物離開畫面後才按，才算「誤按」（剛作答完的連按不算）
      if (!cur || performance.now() - cur.doneAt > 750) St.falseTaps += 1;
      return;
    }
    if (cur.shownAt == null) cur.shownAt = performance.now();
    var rt = (performance.now() - cur.shownAt) / 1000;
    if (cur.need[food]) {
      if (cur.got[food]) return; // 同一個按兩次不算
      cur.got[food] = true; cur.gotCount += 1; cur.taps.push(food);
      var el = $('.beast[data-a="' + cur.need[food] + '"]');
      if (el) el.classList.add('fed');
      if (cur.gotCount === Object.keys(cur.need).length) finishTrial('correct', rt);
    } else {
      cur.taps.push(food);
      finishTrial('wrong', rt);
    }
  }

  function finishTrial(result, rt) {
    var cur = St.cur;
    if (!cur || cur.done) return;
    cur.done = true;
    cur.doneAt = performance.now();
    clearTimeout(cur.timeout);
    St.trials.push({
      n: cur.n, q: animalNames(cur.animals), taps: cur.taps.length ? foodNames(cur.taps) : '（沒按）',
      result: result === 'correct' ? '答對' : result === 'wrong' ? '答錯' : '未反應',
      code: result, rt: result === 'miss' ? null : rt, shownAt: cur.shownAt
    });
    var stage = $('#stage');
    var beasts = $$('.beast', stage);
    if (result === 'correct') {
      var p = document.createElement('div');
      p.className = 'praise'; p.textContent = '吃得好開心！';
      stage.appendChild(p);
      setTimeout(function () { beasts.forEach(function (b) { b.classList.add('leave'); }); }, 350);
    } else if (result === 'wrong') {
      beasts.forEach(function (b) { b.classList.add('shake'); });
      setTimeout(function () { beasts.forEach(function (b) { b.classList.add('leave'); }); }, 320);
    } else {
      beasts.forEach(function (b) { b.classList.add('leave'); });
    }
    setTimeout(function () {
      if (St.cur === cur) { stage.innerHTML = ''; }
    }, 750);
  }

  function studentFinish() {
    // 結束前不到 1 秒才出現、還沒作答的題目不計分
    if (St.cur && !St.cur.done) {
      var age = St.cur.shownAt == null ? 0 : performance.now() - St.cur.shownAt;
      if (age < CFG.dropLastMs) { St.cur.done = true; clearTimeout(St.cur.timeout); St.qn -= 1; }
      else finishTrial('miss');
    }
    St.playing = false;
    clearInterval(St.timerId);
    if (St.qUnsub) { St.qUnsub(); St.qUnsub = null; }
    keepAwake(false);
    var tr = St.trials;
    var correct = tr.filter(function (t) { return t.code === 'correct'; }).length;
    var wrong = tr.filter(function (t) { return t.code === 'wrong'; }).length;
    var miss = tr.filter(function (t) { return t.code === 'miss'; }).length;
    var rts = tr.filter(function (t) { return t.rt != null; }).map(function (t) { return t.rt; });
    var avg = rts.length ? rts.reduce(function (s, x) { return s + x; }, 0) / rts.length : null;
    var result = {
      name: St.name, total: tr.length, correct: correct, wrong: wrong, miss: miss,
      avgRt: avg, falseTaps: St.falseTaps,
      trials: tr.map(function (t) { return { n: t.n, q: t.q, taps: t.taps, result: t.result, rt: t.rt }; })
    };
    db.set('rooms/' + St.code + '/r/' + St.round + '/' + St.sid, result);
    $('#stage').innerHTML = '';
    $('#s-end-msg').textContent = correct ? '你餵飽了 ' + correct + ' 次動物！' : '謝謝你的參與！';
    show('s-s-end');
  }

  function studentStop() {
    St.playing = false;
    clearInterval(St.timerId);
    if (St.qUnsub) { St.qUnsub(); St.qUnsub = null; }
    if (St.cur) clearTimeout(St.cur.timeout);
    unsubAll();
    keepAwake(false);
    St.code = null;
  }

  function studentLeave() {
    if (St.code && St.sid) {
      db.cancelDisconnect('rooms/' + St.code + '/players/' + St.sid);
      db.remove('rooms/' + St.code + '/players/' + St.sid);
    }
    studentStop();
  }

  /* ======================= 共用 ======================= */
  function showMsg(text) { $('#msg-text').textContent = text; show('s-msg'); }
  function goHome() {
    if (St.code) studentLeave();
    show('s-home');
  }

  function bind() {
    if (ART.preload) ART.preload();
    paintArt(document);
    $('#btn-teacher').addEventListener('click', teacherOpen);
    $('#btn-student').addEventListener('click', studentOpen);
    $('#btn-join').addEventListener('click', studentJoin);
    $('#s-room').addEventListener('keydown', function (e) { if (e.key === 'Enter') studentJoin(); });
    $('#btn-start').addEventListener('click', teacherStart);
    $('#btn-stop').addEventListener('click', teacherEnd);
    $('#btn-again').addEventListener('click', teacherAgain);
    $('#btn-csv').addEventListener('click', downloadCSV);
    $$('[data-act="home"]').forEach(function (b) { b.addEventListener('click', goHome); });
    $$('[data-act="t-close"]').forEach(function (b) { b.addEventListener('click', teacherClose); });

    function seg(id, cb) {
      $$('#' + id + ' button').forEach(function (b) {
        b.addEventListener('click', function () {
          $$('#' + id + ' button').forEach(function (x) { x.classList.toggle('on', x === b); });
          cb(b.dataset.v);
        });
      });
    }
    seg('t-duration', function (v) { T.duration = Number(v); });
    seg('t-mode', function (v) { T.mode = v; });

    // 用 pointerdown：反應最快，也支援兩指同時按
    $$('.animal-btn').forEach(function (b) {
      b.addEventListener('pointerdown', function (e) { e.preventDefault(); teacherTap(b.dataset.animal, b); });
    });
    $$('.food-btn').forEach(function (b) {
      b.addEventListener('pointerdown', function (e) { e.preventDefault(); studentTap(b.dataset.food, b); });
    });
    document.addEventListener('contextmenu', function (e) {
      if (e.target.closest('.food-btn, .animal-btn')) e.preventDefault();
    });

    // 從 QR Code 進來：直接打開學生畫面
    if (/room=\d{4}/.test(location.search)) studentOpen();
    else show('s-home');
  }

  Net.init().then(function (d) {
    db = d;
    var badge = $('#mode-badge');
    if (d.mode === 'local') {
      badge.textContent = d.fallback
        ? '⚠ 無法連上 Firebase，暫時使用單機測試模式'
        : '單機測試模式：可在同一台電腦開多個分頁模擬老師與學生';
    } else {
      badge.textContent = '';
    }
    bind();
  });

  // 給測試工具使用
  window.__feedgame = { CFG: CFG, analyze: analyze, T: T, St: St };
})();
