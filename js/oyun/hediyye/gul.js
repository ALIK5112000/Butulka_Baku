/* gul.js — "Gül" hədiyyəsi
   • Gül oyunçu HARADADIRSA ora düşür (oturduğu yerdə və ya masanın ortasında)
   • Uçuş zamanı oyunçu yerini dəyişsə, gül onu izləyir
   • Hər basanda təsadüfi gül şəkli, şəklin içində təsadüfi yer
   • Həmin oyunçuya Opus atılanda gül tədricən solur */
(function () {
  'use strict';

  var GUL = {
    id: 'gul',
    ad: 'Gül',
    baha: 1,
    qiymet: 1,
    sira: 5,
    sekil: 'images/hediyye/gul.png',
    sekiller: [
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

    yerMinX: 0.15, yerMaxX: 0.85,
    yerMinY: 0.15, yerMaxY: 0.85,

    kohneSolmaSaniye: 1.2,   // yeni gül düşəndə köhnə gül solması
    digerSolmaSaniye: 3.5,   // başqa hədiyyə şəkilə düşəndə gül solması
    solduranlar: ['opus', 'pomidor']  // yalnız ŞƏKİL ÜZƏRİNƏ düşən hədiyyələrin id-si (tac, klip, mahni soldurmur)
  };

  var songul = -1;

  function easeOutQuad(t) { return 1 - (1 - t) * (1 - t); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function rnd(a, b) { return a + Math.random() * (b - a); }

  function tesaduficiIndex() {
    var n = GUL.sekiller.length, i;
    if (n === 1) return 0;
    do { i = Math.floor(Math.random() * n); } while (i === songul);
    songul = i;
    return i;
  }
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

  function menimUid() {
    try {
      var c = JSON.parse(localStorage.getItem('currentUser'));
      return c && c.docId ? String(c.docId) : null;
    } catch (e) { return null; }
  }

  // Oyunçunun İNDİKİ yeri: əvvəl masanın ortasına (.orta) baxır, yoxsa oturduğu yerə
  function avatarTap(uid) {
    if (!uid) return null;
    var list = document.querySelectorAll('[data-uid="' + String(uid) + '"]');
    var best = null;
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      var r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) continue;
      if (el.closest && el.closest('.orta')) return el;
      if (!best) best = el;
    }
    return best;
  }

  function kapTap(el) {
    return (el.tagName === 'IMG' && el.parentElement) ? el.parentElement : el;
  }

  // oyunçunun bütün güllərini yavaş-yavaş sil
  function gulSolsun(uid, saniye) {
    if (!uid) return;
    var list = document.querySelectorAll('.hediyye-gul-qonmus[data-gul-uid="' + String(uid) + '"]');
    for (var i = 0; i < list.length; i++) {
      (function (el) {
        if (el.__solur) return;
        el.__solur = true;
        el.style.transition = 'opacity ' + saniye + 's linear';
        el.style.opacity = '0';
        setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, saniye * 1000 + 50);
      })(list[i]);
    }
  }

  /**
   * gulGonder(gonderen, alan)
   *   gonderen : element və ya uid
   *   alan     : element və ya uid (uid verilsə yeri hər kadrda yenidən tapılır)
   */
  function gulGonder(gonderen, alan, opts) {
    return new Promise(function (resolve) {
      var gonderenEl = (typeof gonderen === 'string') ? avatarTap(gonderen) : gonderen;
      var alanUid = (typeof alan === 'string') ? alan : null;
      var alanSon = (typeof alan === 'string') ? avatarTap(alan) : alan;
      if (!gonderenEl || !alanSon) return resolve();

      function alanHazirki() {
        if (alanUid) {
          var t = avatarTap(alanUid);
          if (t) alanSon = t;
        }
        return alanSon;
      }

      var g = merkez(gonderenEl);
      var a0 = merkez(alanSon);
      opts = opts || {};
      var sekilIdx = (opts.sekil != null) ? opts.sekil : tesaduficiIndex();
      var sekil = GUL.sekiller[sekilIdx] || GUL.sekil;
      var boyuk = a0.w * GUL.olcu;
      var rx = (opts.rx != null) ? opts.rx : rnd(GUL.yerMinX, GUL.yerMaxX);
      var ry = (opts.ry != null) ? opts.ry : rnd(GUL.yerMinY, GUL.yerMaxY);

      function hedef() {
        var a = merkez(alanHazirki());
        return { x: a.r.left + a.w * rx, y: a.r.top + a.h * ry, a: a };
      }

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
        var h = hedef();

        var cx = g.x + (h.x - g.x) * e;
        var cy = g.y + (h.y - g.y) * e;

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

        var h = hedef();
        var el = alanHazirki();
        var kap = kapTap(el);
        var kr = kap.getBoundingClientRect();

        var cs = window.getComputedStyle(kap);
        if (cs.position === 'static') kap.style.position = 'relative';

        // bu oyunçunun köhnə gülləri yavaş-yavaş itsin
        if (alanUid) gulSolsun(alanUid, GUL.kohneSolmaSaniye);

        var son = h.a.w * GUL.olcu * GUL.sonOlcuCarpani;
        var yer = document.createElement('img');
        yer.className = 'hediyye-gul-qonmus';
        if (alanUid) yer.setAttribute('data-gul-uid', alanUid);
        yer.src = sekil;
        yer.alt = '';
        yer.draggable = false;
        yer.style.cssText =
          'position:absolute;pointer-events:none;z-index:30;object-fit:contain;' +
          'width:' + son + 'px;height:' + son + 'px;' +
          'left:' + (h.x - kr.left) + 'px;top:' + (h.y - kr.top) + 'px;' +
          'transform:translate(-50%,-50%);';
        kap.appendChild(yer);

        sesCal(GUL.sesDus);
        resolve();
      }

      requestAnimationFrame(kadr);
    });
  }

  GUL.gonder = function (hedefOyuncu) {
    var uid = hedefOyuncu && hedefOyuncu.uid ? String(hedefOyuncu.uid) : null;
    if (!uid) return Promise.resolve();
    var p = {
      sekil: tesaduficiIndex(),
      rx: rnd(GUL.yerMinX, GUL.yerMaxX),
      ry: rnd(GUL.yerMinY, GUL.yerMaxY)
    };
    // bütün oyunçulara yaymaq üçün: serverə/Firebase-ə göndərən funksiya burada çağırılır
    if (typeof GUL.yayimla === 'function') {
      try { GUL.yayimla({ gonderen: menimUid(), alan: uid, sekil: p.sekil, rx: p.rx, ry: p.ry }); } catch (e) {}
    }
    return gulGonder(menimUid() || uid, uid, p);
  };

  // başqa oyunçunun atdığı gülü (serverdən gələn məlumatla) hamıda göstər
  GUL.goster = function (d) {
    if (!d || !d.alan) return Promise.resolve();
    return gulGonder(d.gonderen || d.alan, d.alan, { sekil: d.sekil, rx: d.rx, ry: d.ry });
  };

  // ---- Şəkilə düşən BAŞQA hədiyyə atılanda gül tədricən solur ----
  function digeriniSar(h) {
    if (!h || h.id === 'gul' || h.__gulSarilmis || typeof h.gonder !== 'function') return h;
    // yalnız siyahıdakı və ya özü sekilUstu:true deyən hədiyyələr gülü soldurur
    if (GUL.solduranlar.indexOf(h.id) < 0 && h.sekilUstu !== true) return h;
    var orig = h.gonder;
    h.gonder = function (hedefOyuncu) {
      if (hedefOyuncu && hedefOyuncu.uid) gulSolsun(String(hedefOyuncu.uid), GUL.digerSolmaSaniye);
      return orig.apply(this, arguments);
    };
    h.__gulSarilmis = true;
    return h;
  }

  (window.HediyyelerBaza || []).forEach(digeriniSar);

  var origElave = window.HediyyeElaveEt;
  if (typeof origElave === 'function' && !origElave.__gulSarilmis) {
    window.HediyyeElaveEt = function (h) {
      digeriniSar(h);
      return origElave.apply(this, arguments);
    };
    window.HediyyeElaveEt.__gulSarilmis = true;
  }

  if (typeof window.HediyyeElaveEt === 'function') window.HediyyeElaveEt(GUL);

  window.GUL_HEDIYYE = GUL;
  window.gulGonder = gulGonder;
  window.gulSolsun = gulSolsun;
})();
