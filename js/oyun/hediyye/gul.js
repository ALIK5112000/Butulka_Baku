/* =====================================================================
   hediyye-gul.js  —  "Gül" (qırmızı qızılgül) hədiyyəsi
   Rəqib oyunun videosundan ölçülüb (1080x2340 ekran, avatar ≈ 180px):

   • Uçuş      : göndərənin şəklinin MƏRKƏZİNDƏN başlayır, alanın şəklinə
                 çox yavaş uçur (~4.9 saniyə), sürət əvvəldə çox, sonda 0
                 (easeOutQuad) — sabit sürətlə yox, yavaşlaya-yavaşlaya
   • Ölçü      : avatarın ~0.345-i (62px/180px); uçuşun sonuna yaxın
                 (3.2s → 4.5s) 0.90-a qədər kiçilir
   • Düşmə yeri: alanın şəklinin sağ-yuxarı küncü (x≈0.935, y≈0.27)
   • Səslər    : atanda sesler/gul.mp3, qonanda sesler/gul_dusme.mp3
   • Qiymət    : 1 ürək
   • Şəkil     : images/hediyye/gul.png
   ===================================================================== */
(function () {
  'use strict';

  var GUL = {
    id: 'gul',
    ad: 'Gül',
    baha: 1,                              // ürək
    sekil: 'images/hediyye/gul.png',
    sesAt: 'sesler/gul.mp3',
    sesDus: 'sesler/gul_dusme.mp3',

    uçuşSaniye: 4.9,                      // videoda 12.3s → 17.2s
    olcu: 0.345,                          // uçuş ölçüsü (avatar eninə nisbət)
    sonOlcuCarpani: 0.90,                 // qonanda 0.345 * 0.90 ≈ 0.31
    kicilmeBaslama: 3.2,                  // saniyə (uçuşun başından)
    kicilmeBitme: 4.5,

    // düşmə yeri: avatarın sol-yuxarı küncündən nisbət (0..1)
    yerX: 0.935,
    yerY: 0.27,
    yerSapma: 0.05,                       // ±5% təsadüfi sapma (0 yaz = hər dəfə eyni yer)

    // əvvəlki gül (eyni alan üzərində) yeni gül düşəndə yavaş-yavaş itsin
    kohneSolmaSaniye: 1.2
  };

  function easeOutQuad(t) { return 1 - (1 - t) * (1 - t); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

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

  /**
   * gulGonder(gonderenSekilEl, alanSekilEl)
   *   gonderenSekilEl : göndərən oyunçunun avatar elementi
   *   alanSekilEl     : alan oyunçunun avatar elementi (gül onun üstündə qalacaq)
   * Qaytarır: Promise (gül qonanda resolve olur)
   */
  function gulGonder(gonderenEl, alanEl) {
    return new Promise(function (resolve) {
      if (!gonderenEl || !alanEl) return resolve();

      var g = merkez(gonderenEl);
      var a = merkez(alanEl);

      var boyuk = a.w * GUL.olcu;                    // uçuş ölçüsü (px)
      var sapX = (Math.random() * 2 - 1) * GUL.yerSapma;
      var sapY = (Math.random() * 2 - 1) * GUL.yerSapma;
      var hedefX = a.r.left + a.w * clamp(GUL.yerX + sapX, 0.05, 1.0);
      var hedefY = a.r.top + a.h * clamp(GUL.yerY + sapY, 0.0, 0.95);

      var img = document.createElement('img');
      img.src = GUL.sekil;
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

        // kiçilmə: 3.2s → 4.5s arasında 1 → 0.90
        var s = ms / 1000;
        var k = clamp((s - GUL.kicilmeBaslama) / (GUL.kicilmeBitme - GUL.kicilmeBaslama), 0, 1);
        var scale = 1 - (1 - GUL.sonOlcuCarpani) * k;

        img.style.transform =
          'translate(' + (cx - boyuk / 2) + 'px,' + (cy - boyuk / 2) + 'px) scale(' + scale + ')';

        if (p < 1) {
          requestAnimationFrame(kadr);
        } else {
          qon();
        }
      }

      function qon() {
        // uçan şəkli sil, alanın şəklinin içinə daimi gül qoy
        if (img.parentNode) img.parentNode.removeChild(img);

        var cs = window.getComputedStyle(alanEl);
        if (cs.position === 'static') alanEl.style.position = 'relative';

        // eyni alandakı köhnə güllər yavaş-yavaş itsin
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
        yer.src = GUL.sekil;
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

  window.GUL_HEDIYYE = GUL;          // qiymət/şəkil/səs kataloqa bağlamaq üçün
  window.gulGonder = gulGonder;
})();
