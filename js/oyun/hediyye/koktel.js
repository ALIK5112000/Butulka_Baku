/* koktel.js — "Kokteyl" hədiyyəsi (gul.js formatında)
   Hədiyyə pəncərəsində görünməsi üçün window.HediyyeElaveEt(KOKTEL) ilə qeydiyyatdan keçir.

   Bütün ölçülər yeni videodan (1080x2340 ekran yazısı) kadr-kadr götürülüb:
     - uçuş göndərənin şəklinin üstündən başlayır, şəkildən çıxıb masanın ortasına doğru gedir,
       alanın şəklinin SAĞ-ALT kənarına enir (easeOutSine: əvvəl sürətli, sonra yavaş)
     - uçuş ≈ 4.6 san, enmə anı (ürək + düşmə səsi) başlanğıcdan ≈ 4.9 san sonra
     - uçanda şüşə ≈ şəkil enin 43%-i, enəndə 34.8%-ə kiçilir
     - uçuş zamanı şüşənin İÇİ DOLUR (kokteyl əvvəlcə boşdur, ≈ 0.3 → 3.2 san arası bərabər dolur)
     - enəndə şüşənin üstündən narıncı ürək çıxıb ≈ 0.9 san ərzində yuxarı qalxır və itir (+1 bonus)
     - şüşə qalıcıdır: eyni oyunçuya yeni kokteyl atılanda 1 san ərzində solub silinir
   Bonus: göndərəndən 2 ürək çıxılır, alana 1 ürək verilir (Firestore, users/<docId>.hearts)
   Fayllar:
     images/hediyye/koktel_pencere.png  (pəncərədə, yaşıl 999+ ilə)
     images/hediyye/koktel.png          (uçanda, yaşılsız, DOLU şüşə)
     sesler/koktel_getme.mp3            (uçuş səsi — videodan kəsilib)
     sesler/koktel_dusme.mp3            (düşmə səsi — videodan kəsilib)
*/
(function () {
  'use strict';

  var KOKTEL = {
    id: 'koktel',
    ad: 'Kokteyl',
    baha: 2,
    qiymet: 2,
    sira: 3,                                      // siyahıda başa yaxın
    sekil: 'images/hediyye/koktel_pencere.png',   // HƏDİYYƏ PƏNCƏRƏSİ (999+ ilə)
    sekiller: ['images/hediyye/koktel.png'],      // UÇAN (999+ siz, dolu şüşə)
    sesAt: 'sesler/koktel_getme.mp3',             // uçuş səsi (atılan anda)
    sesDus: 'sesler/koktel_dusme.mp3',            // düşmə səsi (enən anda)

    // gul.js bunu oxuyub başqa hədiyyələrin atılanda gülü soldurur.
    // Kokteyl gülü soldurmasın deyə false olmalıdır.
    sekilUstu: false,

    /* ---- vaxtlar (saniyə) ---- */
    uçuşSaniye: 4.6,        // hərəkət (easeOutSine)
    enmeSaniye: 4.9,        // ürək + düşmə səsi başlanğıcdan bu qədər sonra
    qalmaSaniye: 30,        // yeni kokteyl atılmasa da bu qədər qalıb solur (təhlükəsizlik)
    solmaSaniye: 1.0,       // solma müddəti

    /* ---- ölçülər (avatar eninə nisbətən) ---- */
    olcu: 64 / 184,         // (köhnə ad, enən ölçü) — başqa fayllar oxuya bilər
    olcuBas: 80 / 184,      // uçanda şüşənin eni / avatar eni  (≈ 0.43)
    olcuSon: 64 / 184,      // yerə enəndə                       (≈ 0.348)
    olcuDeyismeBas: 0.6,    // uçuşun neçə hissəsindən sonra kiçilməyə başlayır
    aspect: 519 / 730,      // en / hündürlük

    /* ---- nöqtələr: avatarın mərkəzindən masanın mərkəzinə doğru (avatar eni ilə),
       y isə avatar hündürlüyü ilə. Şüşənin MƏRKƏZİ ---- */
    basX: 0.16, basY: -0.30,       // göndərənin şəklinin üstü (şəklin içindən çıxır)
    bitisX: 0.59, bitisY: 0.26,    // alanın şəklinin SAĞ-ALT kənarı:
                                   //   şüşənin ≈ 25%-i şəklin içində, 75%-i kənarda;
                                   //   alt tərəfi şəklin alt kənarı ilə eyni səviyyədə

    /* ---- şüşənin içi dolma (uçuşun başlanğıcından saniyə) ---- */
    dolmaBas: 0.3,
    dolmaSon: 3.2,

    /* ---- ürək effekti (enəndə) ---- */
    urekOlcu: 0.168,        // ürəyin eni / avatar eni
    urekBasY: -0.21,        // enmiş şüşənin mərkəzindən yuxarı (avatar hündürlüyü ilə)
    urekYuksel: 0.30,       // qalxma məsafəsi (avatar eni ilə)
    urekSaniye: 0.9,

    /* ---- bonus ---- */
    bonusAktiv: true,       // əgər çıxma/vermə artıq başqa faylda (panel.js) edilirsə → false
    urekGonderen: 2,        // göndərəndən çıxılan
    urekAlan: 1,            // alana verilən
    fsKolleksiya: 'users',
    fsSahe: 'hearts',

    yolAdi: 'hediyyeUcan'   // Firebase: masalar/<masa>/hediyyeUcan/<uid>/koktel/<id>
  };

  var db = null;
  var serverOfset = 0;
  var goruldu = {};
  var gozleyenYazilar = [];
  var qalan = {};          // alanUid -> [sprite, ...]  (enmiş / uçan şüşələr)

  function serverVaxt() { return Date.now() + serverOfset; }
  function easeOutSine(t) { return Math.sin(t * Math.PI / 2); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  // Firebase qeydinin ömrü: uçuş + enmə + ürək effekti
  function toplamMs() { return (KOKTEL.enmeSaniye + KOKTEL.urekSaniye) * 1000; }

  /* ---------- şəkillər ---------- */
  var FILL = null;   // dolma effekti üçün hazırlanmış piksel məlumatı

  KOKTEL.sekiller.forEach(function (s) {
    var im = new Image();
    im.onload = function () { try { fillHazirla(im); } catch (e) { FILL = null; } };
    im.src = s;
  });

  // pəncərə şəkli tapılmasa (fayl adı/qovluq səhvi), uçan şəklə keç ki, boş qalmasın
  (function () {
    var test = new Image();
    test.onerror = function () {
      console.warn('Kokteyl: pəncərə şəkli tapılmadı:', KOKTEL.sekil, '→ koktel.png istifadə olunur');
      KOKTEL.sekil = KOKTEL.sekiller[0];
      if (typeof window.HediyyeElaveEt === 'function') window.HediyyeElaveEt(KOKTEL);
    };
    test.src = KOKTEL.sekil;
  })();

  /* ---------- DOLMA EFFEKTİ ----------
     koktel.png dolu şüşədir. Şüşənin içindəki çəhrayı maye pikselləri tapılır (albalılar və
     şüşənin özü toxunulmaz qalır), maye başda gizlədilir və aşağıdan yuxarı açılır.
     Maye tapılmasa (şəkil fərqlidirsə) effekt söndürülür, şüşə sadəcə dolu uçur. */
  var CW = 128, CH = Math.round(128 / KOKTEL.aspect);

  function fillHazirla(im) {
    var c = document.createElement('canvas');
    c.width = CW; c.height = CH;
    var x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(im, 0, 0, CW, CH);
    var id = x.getImageData(0, 0, CW, CH);
    var d = id.data, liq = [], minY = 1e9, maxY = -1;
    for (var y = 0; y < CH; y++) {
      for (var xx = 0; xx < CW; xx++) {
        var i = (y * CW + xx) * 4;
        var r = d[i], g = d[i + 1], b = d[i + 2], a = d[i + 3];
        // çəhrayı maye: albalı (tünd qırmızı, g<95) və şüşə/ayaq (b≤g) daxil deyil
        if (a >= 60 && r >= 190 && g >= 95 && g <= 225 && b > g + 6 && (r - g) >= 25) {
          liq.push(y * CW + xx);
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (liq.length < 40) { FILL = null; return; }
    liq.sort(function (p, q) { return Math.floor(q / CW) - Math.floor(p / CW); }); // aşağıdan yuxarı
    FILL = { base: new Uint8ClampedArray(d), liq: liq, minY: minY, maxY: maxY };
  }

  function yeniSprite() {
    if (FILL) {
      try {
        var cv = document.createElement('canvas');
        cv.width = CW; cv.height = CH;
        var cx = cv.getContext('2d');
        var work = new ImageData(new Uint8ClampedArray(FILL.base), CW, CH);
        var wd = work.data, liq = FILL.liq, n = liq.length, k;
        for (k = 0; k < n; k++) {            // maye gizli: boş şüşə kimi şəffaf ağ
          var p = liq[k] * 4;
          wd[p] = 255; wd[p + 1] = 255; wd[p + 2] = 255; wd[p + 3] = 38;
        }
        cx.putImageData(work, 0, 0);
        var ptr = 0;
        return {
          el: cv,
          set: function (h) {
            var yLim = FILL.maxY - h * (FILL.maxY - FILL.minY + 1);
            var deyisdi = false;
            while (ptr < n && Math.floor(liq[ptr] / CW) >= yLim) {
              var q = liq[ptr] * 4, bs = FILL.base;
              wd[q] = bs[q]; wd[q + 1] = bs[q + 1]; wd[q + 2] = bs[q + 2]; wd[q + 3] = bs[q + 3];
              ptr++; deyisdi = true;
            }
            if (deyisdi) cx.putImageData(work, 0, 0);
          }
        };
      } catch (e) { /* aşağıdakı sadə şəkilə keç */ }
    }
    var im = document.createElement('img');
    im.src = KOKTEL.sekiller[0];
    im.alt = '';
    im.draggable = false;
    return { el: im, set: function () {} };
  }

  var UREK_SVG =
    '<svg viewBox="0 0 32 29" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">' +
    '<defs><linearGradient id="kuG" x1="0" y1="0" x2="0" y2="1">' +
    '<stop offset="0" stop-color="#ffa95a"/><stop offset="1" stop-color="#f1650c"/></linearGradient></defs>' +
    '<path d="M16 28C16 28 2 18.5 2 9.5C2 5 5.4 2 9.2 2C12 2 14.6 3.6 16 6C17.4 3.6 20 2 22.8 2C26.6 2 30 5 30 9.5C30 18.5 16 28 16 28Z" fill="url(#kuG)"/>' +
    '<ellipse cx="9.5" cy="8" rx="3" ry="2" fill="#fff" opacity=".35"/></svg>';

  function sesCal(src) {
    if (!src) return;
    try {
      var a = new Audio(src);
      a.volume = 1;
      var p = a.play();
      if (p && p.catch) p.catch(function () {});
    } catch (e) {}
  }

  function toast(msg) {
    try {
      var t = document.createElement('div');
      t.textContent = msg;
      t.style.cssText =
        'position:fixed;left:50%;bottom:90px;transform:translateX(-50%);z-index:100000;' +
        'background:rgba(30,30,30,.92);color:#fff;padding:10px 16px;border-radius:12px;' +
        'font:600 14px system-ui,sans-serif;max-width:80vw;text-align:center;pointer-events:none;';
      document.body.appendChild(t);
      setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 2600);
    } catch (e) {}
  }

  function menimUid() {
    try {
      var c = JSON.parse(localStorage.getItem('currentUser'));
      return c && c.docId ? String(c.docId) : null;
    } catch (e) { return null; }
  }

  /* ---------- avatar tapma (gul.js ilə eyni məntiq) ---------- */
  function fotoOf(el) {
    if (!el) return null;
    if (el.classList && el.classList.contains('foto')) return el;
    return el.querySelector('.foto') || el;
  }

  function gorunur(el) {
    if (!el || el.isConnected === false) return false;
    var r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) return false;
    if (r.right < 0 || r.bottom < 0 || r.left > innerWidth || r.top > innerHeight) return false;
    var p = el, n = 0;
    while (p && n++ < 8) {
      var cs = window.getComputedStyle(p);
      if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.05) return false;
      p = p.parentElement;
    }
    return true;
  }

  function sekilUrl(el) {
    if (!el) return '';
    if (el.tagName === 'IMG') return el.currentSrc || el.src || '';
    var b = (el.style && el.style.backgroundImage) || window.getComputedStyle(el).backgroundImage || '';
    var m = /url\((['"]?)(.*?)\1\)/.exec(b);
    return m ? m[2] : '';
  }

  function eyniSekil(a, b) {
    if (!a || !b) return false;
    if (a === b) return true;
    if (a.length < 8 || b.length < 8) return false;
    return a.slice(-b.length) === b || b.slice(-a.length) === a;
  }

  function avatarTap(uid) {
    if (!uid) return null;
    var s = String(uid).replace(/"/g, '');

    var ortaList = document.querySelectorAll('.orta[data-uid="' + s + '"]');
    for (var i = ortaList.length - 1; i >= 0; i--) {
      var ofoto = fotoOf(ortaList[i]);
      if (gorunur(ofoto)) return ofoto;
    }

    var yerEl = document.querySelector('.yer.dolu[data-uid="' + s + '"]');
    if (yerEl) {
      var yerSekil = sekilUrl(fotoOf(yerEl));
      if (yerSekil) {
        var butunOrta = document.querySelectorAll('#masa .orta');
        for (var j = butunOrta.length - 1; j >= 0; j--) {
          var mf = fotoOf(butunOrta[j]);
          if (gorunur(mf) && eyniSekil(sekilUrl(mf), yerSekil)) return mf;
        }
      }
    }

    var yerList = document.querySelectorAll('.yer[data-uid="' + s + '"]');
    for (var k = yerList.length - 1; k >= 0; k--) {
      var yf = fotoOf(yerList[k]);
      if (gorunur(yf)) return yf;
    }

    return yerEl ? fotoOf(yerEl) : null;
  }

  /* avatarın mərkəzindən masanın mərkəzinə doğru ofsetli nöqtə */
  function noqte(el, ox, oy) {
    var r = el.getBoundingClientRect();
    var cx = r.left + r.width / 2;
    var d = cx < innerWidth / 2 ? 1 : -1;
    return {
      x: cx + d * ox * r.width,
      y: r.top + r.height / 2 + oy * r.height,
      w: r.width
    };
  }

  /* ---------- yeni kokteyl atılanda köhnələri solur ---------- */
  function kohneleriSolur(key) {
    var list = qalan[key];
    if (!list) return;
    var now = performance.now();
    list.forEach(function (sp) { if (sp.sol0 === null) sp.sol0 = now; });
  }

  /* ---------- animasiya ---------- */
  function koktelGonder(gonderen, alan, opts) {
    return new Promise(function (resolve) {
      opts = opts || {};
      var gonderenUid = (typeof gonderen === 'string') ? gonderen : null;
      var alanUid = (typeof alan === 'string') ? alan : null;

      function alanEl() { return alanUid ? avatarTap(alanUid) : fotoOf(alan); }
      function gonderenEl() { return gonderenUid ? avatarTap(gonderenUid) : fotoOf(gonderen); }

      if (!alanEl()) return resolve();

      var key = alanUid || String((alan && alan.getAttribute && alan.getAttribute('data-uid')) || 'x');
      kohneleriSolur(key);

      var sprite = yeniSprite();
      var img = sprite.el;
      img.className = 'hediyye-koktel-ucan';
      img.style.cssText =
        'position:fixed;left:0;top:0;z-index:99999;pointer-events:none;object-fit:contain;' +
        'will-change:transform,opacity;opacity:1;visibility:hidden;';
      document.body.appendChild(img);
      sprite.set(0);

      var sp = { el: img, sol0: null, urek: null };
      (qalan[key] = qalan[key] || []).push(sp);

      var baslangicMs = (opts.baslangic || 0) * 1000;
      if (baslangicMs < 500) sesCal(KOKTEL.sesAt);

      var ucusMs = KOKTEL.uçuşSaniye * 1000;
      var enmeMs = KOKTEL.enmeSaniye * 1000;
      var solBasMs = enmeMs + KOKTEL.qalmaSaniye * 1000;
      var solMs = KOKTEL.solmaSaniye * 1000;
      var urekMs = KOKTEL.urekSaniye * 1000;
      var t0 = null;
      var sonBas = null;
      var enmeOldu = false;
      var yoxT0 = null;
      var hallolundu = false;

      function bitir() {
        if (img.parentNode) img.parentNode.removeChild(img);
        if (sp.urek && sp.urek.el.parentNode) sp.urek.el.parentNode.removeChild(sp.urek.el);
        var l = qalan[key];
        if (l) { var ix = l.indexOf(sp); if (ix >= 0) l.splice(ix, 1); if (!l.length) delete qalan[key]; }
        if (!hallolundu) { hallolundu = true; resolve(); }
      }

      function kadr(ts) {
        if (t0 === null) t0 = ts - baslangicMs;
        var ms = ts - t0;

        if (!img.isConnected) return bitir();

        // qalma vaxtı bitdi → solmağa başla
        if (sp.sol0 === null && ms > solBasMs) sp.sol0 = ts;

        var alpha = 1;
        if (sp.sol0 !== null) {
          alpha = clamp(1 - (ts - sp.sol0) / solMs, 0, 1);
          if (alpha <= 0) return bitir();
        }

        var a = alanEl();
        if (!a || !gorunur(a)) {
          img.style.visibility = 'hidden';
          if (sp.urek) sp.urek.el.style.visibility = 'hidden';
          // oyunçu masadan getdi → enmişdən sonra 1.5 san gözlə, sonra sil
          if (ms > enmeMs) {
            if (yoxT0 === null) yoxT0 = ts;
            if (ts - yoxT0 > 1500) return bitir();
          }
          return requestAnimationFrame(kadr);
        }
        yoxT0 = null;

        var bit = noqte(a, KOKTEL.bitisX, KOKTEL.bitisY);

        var g = gonderenEl();
        var bas;
        if (g && gorunur(g)) {
          bas = noqte(g, KOKTEL.basX, KOKTEL.basY);
          sonBas = bas;
        } else {
          bas = sonBas || { x: innerWidth / 2, y: innerHeight * 0.65, w: bit.w };
        }

        var s = clamp(ms / ucusMs, 0, 1);
        var p = easeOutSine(s);
        var cx = bas.x + (bit.x - bas.x) * p;
        var cy = bas.y + (bit.y - bas.y) * p;

        // uçanda böyük, enəndə kiçilir
        var k = clamp((s - KOKTEL.olcuDeyismeBas) / (1 - KOKTEL.olcuDeyismeBas), 0, 1);
        var w = bit.w * (KOKTEL.olcuBas + (KOKTEL.olcuSon - KOKTEL.olcuBas) * k);
        var h = w / KOKTEL.aspect;

        // şüşənin içi dolur
        sprite.set(clamp((ms / 1000 - KOKTEL.dolmaBas) / (KOKTEL.dolmaSon - KOKTEL.dolmaBas), 0, 1));

        img.style.width = w + 'px';
        img.style.height = h + 'px';
        img.style.opacity = alpha;
        img.style.visibility = 'visible';
        img.style.transform = 'translate(' + (cx - w / 2) + 'px,' + (cy - h / 2) + 'px)';

        // enmə anı: düşmə səsi + ürək
        if (!enmeOldu && ms >= enmeMs) {
          enmeOldu = true;
          sesCal(KOKTEL.sesDus);
          var he = document.createElement('div');
          he.className = 'hediyye-koktel-urek';
          he.innerHTML = UREK_SVG;
          he.style.cssText =
            'position:fixed;left:0;top:0;z-index:100000;pointer-events:none;will-change:transform,opacity;';
          document.body.appendChild(he);
          sp.urek = { el: he, t0: ts };
          if (!hallolundu) { hallolundu = true; resolve(); }
        }

        if (sp.urek) {
          var q = clamp((ts - sp.urek.t0) / urekMs, 0, 1);
          if (q >= 1) {
            if (sp.urek.el.parentNode) sp.urek.el.parentNode.removeChild(sp.urek.el);
            sp.urek = null;
          } else {
            var uw = bit.w * KOKTEL.urekOlcu;
            var ux = bit.x;
            var uy = bit.y + KOKTEL.urekBasY * bit.w - KOKTEL.urekYuksel * bit.w * easeOutSine(q);
            var ua = q < 0.4 ? 1 : 1 - (q - 0.4) / 0.6;
            var ue = sp.urek.el;
            ue.style.width = uw + 'px';
            ue.style.height = (uw * 29 / 32) + 'px';
            ue.style.opacity = ua * alpha;
            ue.style.visibility = 'visible';
            ue.style.transform = 'translate(' + (ux - uw / 2) + 'px,' + (uy - uw * 29 / 64) + 'px)';
          }
        }

        requestAnimationFrame(kadr);
      }
      requestAnimationFrame(kadr);
    });
  }

  /* ---------- BONUS: göndərəndən çıxılır, alana verilir ---------- */
  var fsRes = null, fsRej = null;
  var fsHazir = new Promise(function (res, rej) { fsRes = res; fsRej = rej; });
  fsHazir.catch(function () {});   // işlənməmiş rədd xətası yaranmasın

  // true → davam et (animasiya + bazaya yazı), false → dayan
  function bonusVer(gonderenUid, alanUid) {
    if (!KOKTEL.bonusAktiv) return Promise.resolve(true);
    if (!gonderenUid) { toast('Bonus verilmədi: istifadəçi tapılmadı'); return Promise.resolve(false); }

    var cixan = KOKTEL.urekGonderen, gelen = KOKTEL.urekAlan;

    return fsHazir.then(function (f) {
      var sRef = f.doc(f.fs, KOKTEL.fsKolleksiya, String(gonderenUid));
      var aRef = f.doc(f.fs, KOKTEL.fsKolleksiya, String(alanUid));
      var oz = String(gonderenUid) === String(alanUid);
      var sahe = KOKTEL.fsSahe;

      return f.runTransaction(f.fs, function (tx) {
        return tx.get(sRef).then(function (sSnap) {
          if (!sSnap.exists()) throw new Error('GONDEREN_YOX');
          var u = Number(sSnap.data()[sahe]) || 0;
          if (u < cixan) throw new Error('YETERSIZ');

          var up = {};
          if (oz) {                                   // özünə atırsa xalis fərq
            up[sahe] = f.increment(gelen - cixan);
            tx.update(sRef, up);
            return;
          }
          return tx.get(aRef).then(function (aSnap) {
            up[sahe] = f.increment(-cixan);
            tx.update(sRef, up);
            if (aSnap.exists()) {
              var up2 = {};
              up2[sahe] = f.increment(gelen);
              tx.update(aRef, up2);
            }
          });
        });
      });
    }).then(function () {
      return true;
    }).catch(function (e) {
      if (e && e.message === 'YETERSIZ') toast('Kifayət qədər ürək bonusunuz yoxdur');
      else toast('Bonus verilmədi: ' + ((e && (e.code || e.message)) || 'xəta'));
      console.warn('Kokteyl: bonus əməliyyatı alınmadı', e);
      return false;
    });
  }

  /* ---------- Firebase: masadakı hamıya göstər ---------- */
  function yaz(alanUid, gonderenUid, paketId) {
    var uidStr = String(alanUid);
    goruldu[uidStr + '_' + paketId] = true;

    if (!db) {
      gozleyenYazilar.push({ alanUid: uidStr, gonderenUid: gonderenUid, paketId: paketId });
      return;
    }

    var yol = db.yol + '/' + uidStr + '/koktel/' + paketId;
    db.set(db.ref(db.rtdb, yol), {
      id: paketId,
      kimden: gonderenUid ? String(gonderenUid) : '',
      vaxt: db.serverTimestamp()
    }).catch(function (e) { console.warn('Kokteyl: bazaya yazılmadı', e); });

    // animasiya bitəndən sonra qeydi sil
    setTimeout(function () {
      db.remove(db.ref(db.rtdb, yol)).catch(function () {});
    }, toplamMs() + 1500);
  }

  function bazadanGoster(uid, g, deneme) {
    deneme = deneme || 0;
    var uidStr = String(uid);
    if (!avatarTap(uidStr)) {
      if (deneme < 25) setTimeout(function () { bazadanGoster(uidStr, g, deneme + 1); }, 300);
      return;
    }
    var yas = typeof g.vaxt === 'number' ? Math.max(0, (serverVaxt() - g.vaxt) / 1000) : 0;
    if (yas * 1000 >= toplamMs()) return;
    koktelGonder(g.kimden || uidStr, uidStr, { baslangic: yas });
  }

  function dinle() {
    db.onValue(db.ref(db.rtdb, '.info/serverTimeOffset'), function (s) { serverOfset = s.val() || 0; });
    db.onValue(db.ref(db.rtdb, db.yol), function (snap) {
      var data = snap.val() || {};
      Object.keys(data).forEach(function (uid) {
        var node = (data[uid] || {}).koktel;
        if (!node || typeof node !== 'object') return;
        Object.keys(node).forEach(function (paketId) {
          var g = node[paketId];
          if (!g || !g.vaxt) return;
          var acar = uid + '_' + paketId;
          if (goruldu[acar]) return;
          goruldu[acar] = true;

          var yas = (serverVaxt() - g.vaxt) / 1000;
          if (yas * 1000 > toplamMs() + 5000) {   // köhnə qalıq
            db.remove(db.ref(db.rtdb, db.yol + '/' + uid + '/koktel/' + paketId)).catch(function () {});
            return;
          }
          bazadanGoster(uid, g, 0);
        });
      });
    });
  }

  Promise.all([
    import('../../core/firebase.js'),
    import('../../core/config.js'),
    import('https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js'),
    import('https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js')
  ]).then(function (m) {
    db = {
      rtdb: m[0].rtdb,
      ref: m[2].ref,
      set: m[2].set,
      remove: m[2].remove,
      onValue: m[2].onValue,
      serverTimestamp: m[2].serverTimestamp,
      yol: 'masalar/' + m[1].MASA_NOMRESI + '/' + KOKTEL.yolAdi
    };

    if (m[0].fsdb) {
      fsRes({
        fs: m[0].fsdb,
        doc: m[3].doc,
        runTransaction: m[3].runTransaction,
        increment: m[3].increment
      });
    } else {
      fsRej(new Error('fsdb tapılmadı'));
    }

    dinle();

    while (gozleyenYazilar.length > 0) {
      var it = gozleyenYazilar.shift();
      yaz(it.alanUid, it.gonderenUid, it.paketId);
    }
  }).catch(function (e) {
    console.warn('Kokteyl: Firebase sinxronu qoşulmadı', e);
    fsRej(e);
  });

  /* ---------- hədiyyə API-si (gul.js ilə eyni) ---------- */
  KOKTEL.gonder = function (hedefOyuncu, opts) {
    var uid = hedefOyuncu && hedefOyuncu.uid ? String(hedefOyuncu.uid) : null;
    if (!uid) return Promise.resolve();
    var say = (opts && opts.say) || 1;
    var gonderenUid = (opts && opts.kimdenUid != null) ? opts.kimdenUid : menimUid();
    var lokal = !!(opts && opts.yalnizLokal);
    var dayandi = false;   // bonus çatmasa qalan atışlar da ləğv olur

    for (var i = 0; i < say; i++) {
      (function (n) {
        setTimeout(function () {
          if (dayandi) return;
          var paketId = Date.now() + '_' + n + '_' + Math.random().toString(36).slice(2, 6);
          var hazir = lokal ? Promise.resolve(true) : bonusVer(gonderenUid, uid);
          hazir.then(function (ok) {
            if (!ok) { dayandi = true; return; }
            if (!lokal) yaz(uid, gonderenUid, paketId);
            koktelGonder(gonderenUid || uid, uid, {});
          });
        }, n * 400);
      })(i);
    }
    return Promise.resolve();
  };

  KOKTEL.goster = function (d) {
    if (!d || !d.alan) return Promise.resolve();
    return koktelGonder(d.gonderen || d.alan, d.alan, {});
  };

  /* ---------- hədiyyə pəncərəsinə qeydiyyat ---------- */
  var qeydli = false;
  function qeydiyyat() {
    if (qeydli) return true;
    if (typeof window.HediyyeElaveEt !== 'function') return false;
    window.HediyyeElaveEt(KOKTEL);
    qeydli = true;
    return true;
  }

  if (!qeydiyyat()) {
    var deneme = 0;
    var iv = setInterval(function () {
      if (qeydiyyat() || ++deneme > 50) clearInterval(iv);
    }, 200);
  }

  window.KOKTEL_HEDIYYE = KOKTEL;
  window.koktelGonder = koktelGonder;
})();
