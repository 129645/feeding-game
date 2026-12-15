/* 叢林餵食大作戰：所有圖案（自行繪製的 SVG，無版權問題） */
(function () {
  var INK = '#2b1d14';
  var eye = function (x, y) {
    return '<circle cx="' + x + '" cy="' + y + '" r="5" fill="' + INK + '"/>' +
      '<circle cx="' + (x + 1.6) + '" cy="' + (y - 1.6) + '" r="1.6" fill="#fff"/>';
  };
  var mouth = function (y) {
    return '<path d="M60 ' + y + ' v5 M60 ' + (y + 5) + ' q-5 5 -10 1 M60 ' + (y + 5) + ' q5 5 10 1" stroke="' + INK +
      '" stroke-width="2.6" fill="none" stroke-linecap="round"/>';
  };
  var svg = function (body) {
    return '<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' + body + '</svg>';
  };

  var ART = {
    tiger: svg(
      '<circle cx="28" cy="34" r="14" fill="#e8893a"/><circle cx="28" cy="34" r="7" fill="#f6d9b8"/>' +
      '<circle cx="92" cy="34" r="14" fill="#e8893a"/><circle cx="92" cy="34" r="7" fill="#f6d9b8"/>' +
      '<ellipse cx="60" cy="66" rx="42" ry="40" fill="#e8893a"/>' +
      '<g stroke="' + INK + '" stroke-width="5" stroke-linecap="round">' +
      '<path d="M60 29 v12"/><path d="M47 32 l4 9"/><path d="M73 32 l-4 9"/>' +
      '<path d="M19 60 h11"/><path d="M19 72 h10"/><path d="M101 60 h-11"/><path d="M101 72 h-10"/></g>' +
      '<ellipse cx="60" cy="85" rx="23" ry="16" fill="#fbf3e6"/>' +
      eye(45, 61) + eye(75, 61) +
      '<path d="M53 76 h14 l-7 7z" fill="' + INK + '" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/>' +
      mouth(83)
    ),
    dog: svg(
      '<ellipse cx="60" cy="64" rx="38" ry="40" fill="#d9a46b"/>' +
      '<ellipse cx="76" cy="56" rx="12" ry="13" fill="#bd844f"/>' +
      '<path d="M28 30 q-18 4 -16 36 q2 14 15 10 q8 -22 6 -44z" fill="#7a5233"/>' +
      '<path d="M92 30 q18 4 16 36 q-2 14 -15 10 q-8 -22 -6 -44z" fill="#7a5233"/>' +
      '<ellipse cx="60" cy="85" rx="21" ry="15" fill="#f6e6cf"/>' +
      eye(46, 58) + eye(74, 58) +
      '<ellipse cx="60" cy="77" rx="7.5" ry="5.5" fill="' + INK + '"/>' +
      '<path d="M55 91 q5 10 10 0z" fill="#e57b7b"/>' +
      mouth(82)
    ),
    bear: svg(
      '<circle cx="27" cy="32" r="15" fill="#8a5a3b"/><circle cx="27" cy="32" r="7.5" fill="#c99a6e"/>' +
      '<circle cx="93" cy="32" r="15" fill="#8a5a3b"/><circle cx="93" cy="32" r="7.5" fill="#c99a6e"/>' +
      '<circle cx="60" cy="66" r="42" fill="#8a5a3b"/>' +
      '<ellipse cx="60" cy="83" rx="21" ry="16" fill="#d9b48a"/>' +
      eye(44, 60) + eye(76, 60) +
      '<ellipse cx="60" cy="76" rx="8.5" ry="6" fill="' + INK + '"/>' +
      mouth(81)
    ),
    chicken: svg(
      '<path d="M34 72 q-20 -20 -8 -48 q8 20 22 28z" fill="#2f6b4f"/>' +
      '<path d="M34 78 q-26 -6 -26 -32 q14 12 30 14z" fill="#c8553d"/>' +
      '<path d="M44 66 q2 -6 10 -6" stroke="#e9b949" stroke-width="0"/>' +
      '<ellipse cx="58" cy="78" rx="32" ry="25" fill="#f8f3e8" stroke="#dccfb6" stroke-width="2"/>' +
      '<path d="M66 56 q2 -12 16 -10 l4 18 q-10 8 -20 2z" fill="#f8f3e8"/>' +
      '<circle cx="82" cy="44" r="15" fill="#f8f3e8" stroke="#dccfb6" stroke-width="2"/>' +
      '<path d="M66 60 q2 -8 10 -10" stroke="#f8f3e8" stroke-width="8" stroke-linecap="round"/>' +
      '<path d="M71 31 q1 -11 8 -5 q3 -10 9 -2 q7 -6 7 5 q-12 6 -24 2z" fill="#d63c2f"/>' +
      '<path d="M96 41 l12 4 l-12 5z" fill="#e9b949" stroke="#e9b949" stroke-width="1.5" stroke-linejoin="round"/>' +
      '<path d="M94 51 q5 10 -1 13 q-6 -4 -3 -13z" fill="#d63c2f"/>' +
      '<circle cx="86" cy="41" r="3.6" fill="' + INK + '"/>' +
      '<path d="M44 74 q14 -8 28 2 q-10 16 -28 6z" fill="#ece2cf"/>' +
      '<g stroke="#e0a531" stroke-width="4" stroke-linecap="round"><path d="M52 101 v11"/><path d="M66 101 v11"/><path d="M47 112 h9"/><path d="M61 112 h9"/></g>'
    ),
    can: svg(
      '<ellipse cx="60" cy="98" rx="32" ry="9" fill="#7c8a8f"/>' +
      '<rect x="28" y="34" width="64" height="64" fill="#b8c3c6"/>' +
      '<rect x="28" y="46" width="64" height="40" fill="#c8553d"/>' +
      '<path d="M45 66 h30" stroke="#f8f3e8" stroke-width="7" stroke-linecap="round"/>' +
      '<g fill="#f8f3e8"><circle cx="44" cy="62" r="5"/><circle cx="44" cy="70" r="5"/><circle cx="76" cy="62" r="5"/><circle cx="76" cy="70" r="5"/></g>' +
      '<path d="M34 40 v52" stroke="#dfe6e8" stroke-width="4" stroke-linecap="round" opacity=".7"/>' +
      '<ellipse cx="60" cy="34" rx="32" ry="9" fill="#e4eaec" stroke="#9aa6aa" stroke-width="2"/>' +
      '<ellipse cx="60" cy="34" rx="20" ry="5" fill="none" stroke="#9aa6aa" stroke-width="2"/>' +
      '<rect x="55" y="30" width="10" height="5" rx="2.5" fill="#9aa6aa"/>'
    ),
    honey: svg(
      '<path d="M32 42 q0 -5 6 -5 h44 q6 0 6 5 v50 q0 15 -15 15 h-26 q-15 0 -15 -15z" fill="#e9a72b"/>' +
      '<path d="M40 50 v36" stroke="#f6cf73" stroke-width="5" stroke-linecap="round"/>' +
      '<rect x="33" y="22" width="54" height="16" rx="5" fill="#a87c4f"/>' +
      '<path d="M37 30 h46" stroke="#8a6440" stroke-width="2" stroke-linecap="round"/>' +
      '<path d="M48 38 v9 q0 5 4 5 q4 0 4 -5 v-9z" fill="#d48e17"/>' +
      '<path d="M66 38 v5 q0 4 3 4 q3 0 3 -4 v-5z" fill="#d48e17"/>' +
      '<path d="M62 61 l13 7.5 v15 l-13 7.5 l-13 -7.5 v-15z" fill="#fbf3e6"/>' +
      '<ellipse cx="62" cy="76" rx="6" ry="4.5" fill="' + INK + '"/>' +
      '<path d="M59 72 v8 M63 71.5 v9" stroke="#e9b949" stroke-width="2"/>' +
      '<ellipse cx="59" cy="70" rx="3.5" ry="2.4" fill="#ffffff" opacity=".9"/>' +
      '<ellipse cx="65" cy="70" rx="3.5" ry="2.4" fill="#ffffff" opacity=".9"/>'
    ),
    leaf: svg(
      '<path d="M20 100 q0 -70 80 -80 q-6 78 -80 80z" fill="#4f7a4a"/>' +
      '<path d="M24 96 q30 -34 70 -72" stroke="#7fa36b" stroke-width="3" fill="none" stroke-linecap="round"/>'
    )
  };

  var ANIMALS = {
    tiger: { name: '老虎', food: 'chicken' },
    dog: { name: '狗', food: 'can' },
    bear: { name: '熊', food: 'honey' }
  };
  var FOODS = {
    chicken: { name: '公雞' },
    can: { name: '狗罐頭' },
    honey: { name: '蜂蜜' }
  };

  // 使用老師提供的圖片（assets/img/），上面的手繪圖留作備用
  var IMG_VER = '3';
  ['tiger', 'dog', 'bear', 'chicken', 'can', 'honey'].forEach(function (k) {
    ART[k] = '<img src="assets/img/' + k + '.webp?v=' + IMG_VER + '" alt="" draggable="false">';
  });
  // 先把圖片載好，避免第一次出題時圖片還沒出現就開始計時
  ART.preload = function () {
    return Promise.all(['tiger', 'dog', 'bear', 'chicken', 'can', 'honey'].map(function (k) {
      var im = new Image();
      im.src = 'assets/img/' + k + '.webp?v=' + IMG_VER;
      return (im.decode ? im.decode() : Promise.resolve()).catch(function () {});
    }));
  };

  window.ART = ART;
  window.ANIMALS = ANIMALS;
  window.FOODS = FOODS;
})();
