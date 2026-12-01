/* gul.js — "Gül" hədiyyəsi (təsadüfi gül şəkli + təsadüfi düşmə yeri) */
(function () {
  'use strict';

  var GUL = {
    id: 'gul',
    ad: 'Gül',
    baha: 1,
    qiymet: 1,                             // pəncərə bunu oxuyur
    sira: 5,                               // siyahıda yeri
    sekil: 'images/hediyye/gul.png',      // hədiyyələr pəncərəsində göstərilən şəkil
    sekiller: [                            // hər basanda bunlardan biri çıxır
      'images/hediyye/gul.png',
      'images/hediyye/gul_qirmizi.png',
      'images/hediyye/gul_romashka.png'
    ],
    sesAt: 'sesler/gul.mp3',
    sesDus: 'sesler/gul_dusme.mp3',

    uçuşSaniye: 4.9,
    olcu: 0.345,
    sonOlcuCarpani: 0.90,
    kicilmeBaslama: 3.2,
    kicilmeBitme: 4.5,

    // düşmə yeri: avatarın daxilində təsadüfi (0..1 nisbət)
    yerMinX: 0.15, yerMaxX: 0.85,
    yerMinY: 0.15, yerMaxY: 0.85,

    kohneSolmaSaniye: 1.2
  };

  var songul = -1;

  function easeOutQuad(t) { return 1 - (1 - t) * (1 - t); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function rnd(a, b) { return a + Math.random() * (b - a); }

  // əvvəlki ilə eyni olmayan təsadüfi gül seç
  function tesaduficiSekil() {
    var n = GUL.sekiller.length, i;
    if (n === 1) return GUL.sekiller[0];
    do { i = Math.floor(Math.random() * n); } while (i === songul);
    songul = i;
    return GUL.sekiller[i];
  }

  // şəkilləri əvvəlcədən yüklə
  GUL.sekiller.forEach(function (s) { var im = new Image(); im.src = s; });

  function sesCal(src) {
    try {
      var a = new Audio(src);
      a.volume = 1;
      var p = a.play();
      if (p && p.catch) p.catch(function () {});
    } catch (e) {}
  }

  function merkez(el) {
    var r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, r: r };
  }

  function gulGonder(gonderenEl, alanEl) {
    return new Promise(function (resolve) {
      if (!gonderenEl || !alanEl) return resolve();

      var g = merkez(gonderenEl);
      var a = merkez(alanEl);
      var sekil = tesaduficiSekil();

      var boyuk = a.w * GUL.olcu;
      var hedefX = a.r.left + a.w * rnd(GUL.yerMinX, GUL.yerMaxX);
      var hedefY = a.r.top + a.h * rnd(GUL.yerMinY, GUL.yerMaxY);

      var img = document.createElement('img');
      img.src = sekil;
      img.alt = '';
      img.draggable = false;
      img.style.cssText =
        'position:fixed;left:0;top:0;z-index:99999;pointer-events:none;' +
        'width:' + boyuk + 'px;height:' + boyuk + 'px;object-fit:contain;' +
        'will-change:transform;transform:translate(' + (g.x - boyuk / 2) + 'px,' + (g.y - boyuk / 2) + 'px);';
      document.body.appendChild(img);

      sesCal(GUL.sesAt);

      var t0 = null;
      var dur = GUL.uçuşSaniye * 1000;

      function kadr(ts) {
        if (t0 === null) t0 = ts;
        var ms = ts - t0;
        var p = clamp(ms / dur, 0, 1);
        var e = easeOutQuad(p);

        var cx = g.x + (hedefX - g.x) * e;
        var cy = g.y + (hedefY - g.y) * e;

        var s = ms / 1000;
        var k = clamp((s - GUL.kicilmeBaslama) / (GUL.kicilmeBitme - GUL.kicilmeBaslama), 0, 1);
        var scale = 1 - (1 - GUL.sonOlcuCarpani) * k;

        img.style.transform =
          'translate(' + (cx - boyuk / 2) + 'px,' + (cy - boyuk / 2) + 'px) scale(' + scale + ')';

        if (p < 1) requestAnimationFrame(kadr);
        else qon();
      }

      function qon() {
        if (img.parentNode) img.parentNode.removeChild(img);

        var cs = window.getComputedStyle(alanEl);
        if (cs.position === 'static') alanEl.style.position = 'relative';

        var kohne = alanEl.querySelectorAll('.hediyye-gul-qonmus');
        for (var i = 0; i < kohne.length; i++) {
          (function (el) {
            el.style.transition = 'opacity ' + GUL.kohneSolmaSaniye + 's linear';
            el.style.opacity = '0';
            setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); },
              GUL.kohneSolmaSaniye * 1000 + 50);
          })(kohne[i]);
        }

        var son = a.w * GUL.olcu * GUL.sonOlcuCarpani;
        var yer = document.createElement('img');
        yer.className = 'hediyye-gul-qonmus';
        yer.src = sekil;
        yer.alt = '';
        yer.draggable = false;
        yer.style.cssText =
          'position:absolute;pointer-events:none;z-index:30;object-fit:contain;' +
          'width:' + son + 'px;height:' + son + 'px;' +
          'left:' + (hedefX - a.r.left) + 'px;top:' + (hedefY - a.r.top) + 'px;' +
          'transform:translate(-50%,-50%);';
        alanEl.appendChild(yer);

        sesCal(GUL.sesDus);
        resolve();
      }

      requestAnimationFrame(kadr);
    });
  }


  // ---- hədiyyələr pəncərəsinə qeydiyyat ----
  function yerTap(uid) {
    return document.querySelector('.yer.dolu[data-uid="' + String(uid) + '"]');
  }
  function menimUid() {
    try { var c = JSON.parse(localStorage.getItem('currentUser')); return c && c.docId ? String(c.docId) : null; }
    catch (e) { return null; }
  }

  GUL.gonder = function (hedefOyuncu, secim) {
    var alan = yerTap(hedefOyuncu && hedefOyuncu.uid);
    var gonderen = yerTap(menimUid()) || alan;
    if (!alan) return Promise.resolve();
    return gulGonder(gonderen, alan);
  };

  if (typeof window.HediyyeElaveEt === 'function') window.HediyyeElaveEt(GUL);

  window.GUL_HEDIYYE = GUL;
  window.gulGonder = gulGonder;
})();
