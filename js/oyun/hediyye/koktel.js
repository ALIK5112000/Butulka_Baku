/* koktel.js — "Kokteyl" hədiyyəsi (gul.js formatında)
   Hədiyyə pəncərəsində görünməsi üçün window.HediyyeElaveEt(KOKTEL) ilə qeydiyyatdan keçir.
   Uçuş ölçüləri videodan götürülüb:
     - uçuş 3 san, əvvəl sürətli sonra yavaş (easeOutSine)
     - ~60px aşağı düşür
     - çatan kimi 0.8 san ərzində solur və silinir (qalıcı deyil)
     - şəkil eni ≈ avatar enin 41%-i
   Fayllar:
     images/hediyye/koktel_pencere.png  (pəncərədə, yaşıl 999+ ilə)
     images/hediyye/koktel.png          (uçanda, yaşılsız)
     sesler/koktel_dusme.mp3
*/
(function () {
  'use strict';

  var KOKTEL = {
    id: 'koktel',
    ad: 'Kokteyl',
    baha: 2,
    qiymet: 2,
    sira: 3,                                      // siyahıda başa yaxın (sonda olsa aşağı sürüşdürmək lazım olur)
    sekil: 'images/hediyye/koktel_pencere.png',   // HƏDİYYƏ PƏNCƏRƏSİ (999+ ilə)
    sekiller: ['images/hediyye/koktel.png'],      // UÇAN (999+ siz)
    sesAt: 'sesler/koktel_dusme.mp3',
    sesDus: null,

    // gul.js bunu oxuyub başqa hədiyyələrin atılanda gülü soldurur.
    // Kokteyl gülü soldurmasın deyə false olmalıdır.
    sekilUstu: false,

    uçuşSaniye: 3.0,
    qalmaSaniye: 0,
    solmaSaniye: 0.8,

    olcu: 80 / 194,          // şəkil eni / avatar eni
    aspect: 519 / 730,       // en / hündürlük

    // nöqtələr: avatarın mərkəzindən, masanın mərkəzinə doğru (avatar eni ilə),
    // y isə avatar hündürlüyü ilə
    basX: 0.66, basY: -0.23,
    bitisX: 1.17, bitisY: 0.07,

    yolAdi: 'hediyyeUcan'    // Firebase: masalar/<masa>/hediyyeUcan/<uid>/koktel/<id>
  };

  var db = null;
  var serverOfset = 0;
  var goruldu = {};
  var gozleyenYazilar = [];

  function serverVaxt() { return Date.now() + serverOfset; }
  function easeOutSine(t) { return Math.sin(t * Math.PI / 2); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function toplamMs() { return (KOKTEL.uçuşSaniye + KOKTEL.qalmaSaniye + KOKTEL.solmaSaniye) * 1000; }

  // şəkilləri əvvəlcədən yüklə
  KOKTEL.sekiller.forEach(function (s) { var im = new Image(); im.src = s; });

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

  function sesCal(src) {
    if (!src) return;
    try {
      var a = new Audio(src);
      a.volume = 1;
      var p = a.play();
      if (p && p.catch) p.catch(function () {});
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

  /* ---------- animasiya ---------- */
  function koktelGonder(gonderen, alan, opts) {
    return new Promise(function (resolve) {
      opts = opts || {};
      var gonderenUid = (typeof gonderen === 'string') ? gonderen : null;
      var alanUid = (typeof alan === 'string') ? alan : null;

      function alanEl() { return alanUid ? avatarTap(alanUid) : fotoOf(alan); }
      function gonderenEl() { return gonderenUid ? avatarTap(gonderenUid) : fotoOf(gonderen); }

      if (!alanEl()) return resolve();

      var sekil = KOKTEL.sekiller[0];
      var img = document.createElement('img');
      img.className = 'hediyye-koktel-ucan';
      img.src = sekil;
      img.alt = '';
      img.draggable = false;
      img.style.cssText =
        'position:fixed;left:0;top:0;z-index:99999;pointer-events:none;object-fit:contain;' +
        'will-change:transform,opacity;opacity:1;visibility:hidden;';
      document.body.appendChild(img);

      var baslangicMs = (opts.baslangic || 0) * 1000;
      if (baslangicMs < 500) sesCal(KOKTEL.sesAt);

      var ucusMs = KOKTEL.uçuşSaniye * 1000;
      var solmaBasMs = ucusMs + KOKTEL.qalmaSaniye * 1000;
      var toplam = toplamMs();
      var t0 = null;
      var sonBas = null;

      function kadr(ts) {
        if (t0 === null) t0 = ts - baslangicMs;
        var ms = ts - t0;

        if (ms >= toplam || !img.isConnected) {
          if (img.parentNode) img.parentNode.removeChild(img);
          return resolve();
        }

        var a = alanEl();
        if (!a || !gorunur(a)) {
          img.style.visibility = 'hidden';
          return requestAnimationFrame(kadr);
        }

        var bit = noqte(a, KOKTEL.bitisX, KOKTEL.bitisY);

        var g = gonderenEl();
        var bas;
        if (g && gorunur(g)) {
          bas = noqte(g, KOKTEL.basX, KOKTEL.basY);
          sonBas = bas;
        } else {
          bas = sonBas || { x: innerWidth / 2, y: innerHeight * 0.65, w: bit.w };
        }

        var p = easeOutSine(clamp(ms / ucusMs, 0, 1));
        var cx = bas.x + (bit.x - bas.x) * p;
        var cy = bas.y + (bit.y - bas.y) * p;

        var w = bit.w * KOKTEL.olcu;
        var h = w / KOKTEL.aspect;

        var alpha = 1;
        if (ms > solmaBasMs) alpha = clamp(1 - (ms - solmaBasMs) / (KOKTEL.solmaSaniye * 1000), 0, 1);

        img.style.width = w + 'px';
        img.style.height = h + 'px';
        img.style.opacity = alpha;
        img.style.visibility = 'visible';
        img.style.transform = 'translate(' + (cx - w / 2) + 'px,' + (cy - h / 2) + 'px)';

        requestAnimationFrame(kadr);
      }
      requestAnimationFrame(kadr);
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
    import('https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js')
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
    dinle();

    while (gozleyenYazilar.length > 0) {
      var it = gozleyenYazilar.shift();
      yaz(it.alanUid, it.gonderenUid, it.paketId);
    }
  }).catch(function (e) {
    console.warn('Kokteyl: Firebase sinxronu qoşulmadı', e);
  });

  /* ---------- hədiyyə API-si (gul.js ilə eyni) ---------- */
  KOKTEL.gonder = function (hedefOyuncu, opts) {
    var uid = hedefOyuncu && hedefOyuncu.uid ? String(hedefOyuncu.uid) : null;
    if (!uid) return Promise.resolve();
    var say = (opts && opts.say) || 1;
    var gonderenUid = (opts && opts.kimdenUid != null) ? opts.kimdenUid : menimUid();

    for (var i = 0; i < say; i++) {
      (function (n) {
        setTimeout(function () {
          var paketId = Date.now() + '_' + n + '_' + Math.random().toString(36).slice(2, 6);
          if (!(opts && opts.yalnizLokal)) yaz(uid, gonderenUid, paketId);
          koktelGonder(gonderenUid || uid, uid, {});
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
