/* begamot.js — "Begemot" (çəhrayı begemot) hədiyyəsi
   • Hədiyyələr pəncərəsində meymun.js kimi qeydiyyatdan keçir (window.HediyyeElaveEt + gonder())
   • Masadakı bütün oyunçulara Firebase ilə canlı görünür
   • Göndərənin şəklindən çıxıb fırlana-fırlana alanın fotosuna uçur
     (uçuş, fırlanma, ölçü və səs vaxtları videodan kadr-kadr ölçülüb, 30 kadr/san)
   • Foto üzərinə düşəndən sonra alanı izləyir, 8 saniyə qalır və solur
   • Alan görünməz olanda (yer dəyişəndə / masadan çıxanda) gizlənir */
(function () {
  'use strict';

  var BEGAMOT = {
    id: 'begamot',
    ad: 'Begemot',
    baha: 1,
    qiymet: 1,
    sira: 8,                                  // pəncərədəki yeri (lazım olsa dəyiş)
    sekil: 'images/hediyye/begamot.png',
    sekiller: ['images/hediyye/begamot.png'],
    sesAt: 'sesler/begamot-ucus.mp3',         // hədiyyə çıxanda (pop)
    sesDus: 'sesler/begamot-qonma.mp3',       // hədiyyə yerinə oturanda

    // Videoda uçan begemotun eni 63px / 1080px = 5.85vw, hündürlüyü 67px = 6.2vw
    olcuEnVw: 5.85,
    olcuHundurVw: 6.2,

    ucusSaniye: 4.867,     // hərəkət bitir
    sesUcusVaxt: 0.18,     // çıxış səsi (saniyə)
    sesQonmaVaxt: 5.15,    // oturma səsi (saniyə)
    qalmaSaniye: 8,        // yerinə oturandan sonra neçə saniyə qalsın
    omurSaniye: 30         // bazada qeydin saxlanma müddəti
  };

  /* ---------------- Videodan ölçülmüş açar kadrlar ----------------
     [t saniyə, dəyər]. x,y = başlanğıc nöqtədən yerdəyişmə (videonun 1080px eninə görə),
     rotate = dərəcə (CSS rotate), olcek = 1 tam ölçü */
  var REF_EN = 1080;

  var KADR_YOL = [
    // t,     x,    y
    [0.000,    0,    0],
    [0.233,    2,  -25],
    [0.567,    4,  -53],
    [0.867,    3,  -75],
    [1.367,   -4, -108],
    [1.867,  -14, -140],
    [2.367,  -22, -173],
    [2.867,  -27, -201],
    [3.367,  -33, -230],
    [3.867,  -34, -242],
    [4.367,  -34, -249],
    [4.600,  -28, -252],
    [4.867,  -28, -253]
  ];
  var YOL_SON = KADR_YOL[KADR_YOL.length - 1];

  var KADR_FIRLANMA = [
    [0.000,   0],
    [0.567,  66],
    [0.867,  96],
    [1.167, 125],
    [1.367, 144],
    [1.667, 171],
    [1.867, 186],
    [2.067, 200],
    [2.367, 221],
    [2.667, 239],
    [2.867, 249],
    [3.367, 271],
    [3.667, 287],
    [3.867, 288],
    [4.367, 290],
    [4.567, 298],
    [4.867, 300]
  ];

  var KADR_OLCEK = [
    [0.000, 0.77],   // pop: kiçik başlayır
    [0.270, 1.00],   // 0.27 saniyəyə tam ölçü
    [3.600, 1.00],
    [4.570, 0.69]    // yerinə oturanda kiçilir
  ];

  /* ---------------- Hamar interpolyasiya (kubik Hermit) ---------------- */
  function egri(kadrlar, t, d) {
    var n = kadrlar.length;
    if (t <= kadrlar[0][0]) return kadrlar[0][d];
    if (t >= kadrlar[n - 1][0]) return kadrlar[n - 1][d];
    var i = 0;
    while (i < n - 2 && t > kadrlar[i + 1][0]) i++;
    var t0 = kadrlar[i][0], t1 = kadrlar[i + 1][0];
    var v0 = kadrlar[i][d], v1 = kadrlar[i + 1][d];
    function tg(k) {
      if (k <= 0) return (kadrlar[1][d] - kadrlar[0][d]) / (kadrlar[1][0] - kadrlar[0][0]);
      if (k >= n - 1) return (kadrlar[n - 1][d] - kadrlar[n - 2][d]) / (kadrlar[n - 1][0] - kadrlar[n - 2][0]);
      return (kadrlar[k + 1][d] - kadrlar[k - 1][d]) / (kadrlar[k + 1][0] - kadrlar[k - 1][0]);
    }
    var h = t1 - t0, u = (t - t0) / h;
    var u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * v0 + (u3 - 2 * u2 + u) * h * tg(i) +
           (-2 * u3 + 3 * u2) * v1 + (u3 - u2) * h * tg(i + 1);
  }

  var db = null;
  var serverOfset = 0;
  var goruldu = {};
  var gozleyenYazilar = [];

  function serverVaxt() { return Date.now() + serverOfset; }

  function sesCal(src) {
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

  /* ---------------- Avatar tapma (meymun.js ilə eyni məntiq) ---------------- */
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

  function merkez(el) {
    var r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, r: r };
  }

  /* ---------------- Uçuş animasiyası ----------------
     gonderen / alan : uid (string) və ya element
     opts.baslangic  : uçuşun neçənci saniyəsindən başlasın (başqa oyunçuda gec görünəndə)
     opts.sessiz     : true olsa səs çalınmır */
  function begamotGonder(gonderen, alan, opts) {
    return new Promise(function (resolve) {
      opts = opts || {};
      var alanUid = (typeof alan === 'string') ? alan : null;
      var alanEl = (typeof alan === 'string') ? avatarTap(alan) : fotoOf(alan);
      var gonderenEl = (typeof gonderen === 'string') ? avatarTap(gonderen) : fotoOf(gonderen);

      if (!alanEl) return resolve();

      var UCUS = BEGAMOT.ucusSaniye;
      var QALMA = BEGAMOT.qalmaSaniye;
      var baslangic = opts.baslangic || 0;
      if (baslangic >= UCUS + QALMA) return resolve();

      var br = innerWidth / REF_EN;          // videodakı px -> bu ekranın px
      var vw = innerWidth / 100;
      var en = BEGAMOT.olcuEnVw * vw;
      var hun = BEGAMOT.olcuHundurVw * vw;

      var g = gonderenEl
        ? merkez(gonderenEl)
        : { x: innerWidth * 0.87, y: innerHeight * 0.37 };
      var hedefSon = merkez(alanEl);

      // alanın cari mərkəzi (uçuş zamanı yer dəyişsə izləyir)
      function hedef() {
        if (alanUid) {
          var t = avatarTap(alanUid);
          if (t) alanEl = t;
        }
        if (alanEl && gorunur(alanEl)) {
          var m = merkez(alanEl);
          hedefSon = { x: m.x, y: m.y };
          return { x: m.x, y: m.y, ok: true };
        }
        return { x: hedefSon.x, y: hedefSon.y, ok: false };
      }

      var img = document.createElement('img');
      img.className = 'hediyye-begamot';
      img.src = BEGAMOT.sekil;
      img.alt = '';
      img.draggable = false;
      img.style.cssText =
        'position:fixed;left:0;top:0;z-index:99999;pointer-events:none;user-select:none;' +
        '-webkit-user-select:none;will-change:transform;object-fit:contain;opacity:0;' +
        'width:' + en + 'px;height:' + hun + 'px;';
      document.body.appendChild(img);

      var timers = [];
      if (!opts.sessiz) {
        if (BEGAMOT.sesUcusVaxt >= baslangic) {
          timers.push(setTimeout(function () { sesCal(BEGAMOT.sesAt); },
            (BEGAMOT.sesUcusVaxt - baslangic) * 1000));
        }
        if (BEGAMOT.sesQonmaVaxt >= baslangic) {
          timers.push(setTimeout(function () { sesCal(BEGAMOT.sesDus); },
            (BEGAMOT.sesQonmaVaxt - baslangic) * 1000));
        }
      }

      var t0 = null, acildi = false, qondu = false, solur = false, bitdi = false;

      function bitir() {
        if (bitdi) return;
        bitdi = true;
        timers.forEach(clearTimeout);
        if (img.parentNode) img.parentNode.removeChild(img);
        resolve();
      }

      function kadr(now) {
        if (bitdi) return;
        if (!img.isConnected) return bitir();   // kənardan silinibsə (başqa hədiyyə solduranda)
        if (t0 === null) t0 = now - baslangic * 1000;

        var s = (now - t0) / 1000;
        var tf = Math.min(UCUS, s);
        var h = hedef();
        var x, y;

        if (tf >= UCUS) {
          x = h.x; y = h.y;                      // oturub, alanı izləyir
        } else {
          // göndərən -> alan xətti boyu irəliləmə + videodakı yan əyri (bow)
          var p = egri(KADR_YOL, tf, 2) / YOL_SON[2];
          var bowX = (egri(KADR_YOL, tf, 1) - YOL_SON[1] * p) * br;
          x = g.x + (h.x - g.x) * p + bowX;
          y = g.y + (h.y - g.y) * p;
        }

        var rot = egri(KADR_FIRLANMA, tf, 1);
        var sc = egri(KADR_OLCEK, tf, 1);

        if (!acildi) { acildi = true; img.style.opacity = '1'; }
        img.style.visibility = h.ok ? 'visible' : 'hidden';
        img.style.transform =
          'translate(' + (x - en / 2) + 'px,' + (y - hun / 2) + 'px) ' +
          'rotate(' + rot + 'deg) scale(' + sc + ')';

        if (s >= UCUS && !qondu) {
          qondu = true;
          img.style.zIndex = '45';               // meymun kimi: oturandan sonra interfeysin altında
          if (alanUid) img.setAttribute('data-yapisan-uid', alanUid);
          resolve();
        }

        if (s >= UCUS + QALMA && !solur) {
          solur = true;
          if (!img.__solur) {
            img.__solur = true;
            img.style.transition = 'opacity .4s linear';
            img.style.opacity = '0';
            timers.push(setTimeout(bitir, 450));
          }
        }

        requestAnimationFrame(kadr);
      }

      requestAnimationFrame(kadr);
    });
  }

  // ---------------- Firebase: masadakı hamıya göstər ----------------
  function yaz(alanUid, gonderenUid, paketId) {
    var uidStr = String(alanUid);
    goruldu[uidStr + '_' + paketId] = Date.now();

    if (!db) {
      gozleyenYazilar.push({ alanUid: uidStr, gonderenUid: gonderenUid, paketId: paketId });
      return;
    }

    var itemRef = db.ref(db.rtdb, db.yol + '/' + uidStr + '/begamot/' + paketId);
    db.set(itemRef, {
      id: paketId,
      kimden: gonderenUid ? String(gonderenUid) : '',
      vaxt: db.serverTimestamp()
    }).then(function () {
      setTimeout(function () {
        db.remove(itemRef).catch(function () {});
      }, BEGAMOT.omurSaniye * 1000);
    }).catch(function (e) { console.warn('Begemot: bazaya yazılmadı', e); });
  }

  function bazadanGoster(uid, g, deneme) {
    deneme = deneme || 0;
    var uidStr = String(uid);
    var yas = typeof g.vaxt === 'number' ? Math.max(0, (serverVaxt() - g.vaxt) / 1000) : 0;
    if (yas >= BEGAMOT.ucusSaniye + BEGAMOT.qalmaSaniye) return;   // artıq bitib

    if (!avatarTap(uidStr)) {
      if (deneme < 25) setTimeout(function () { bazadanGoster(uidStr, g, deneme + 1); }, 300);
      return;
    }
    begamotGonder(g.kimden || uidStr, uidStr, { baslangic: yas });
  }

  function dinle() {
    db.onValue(db.ref(db.rtdb, '.info/serverTimeOffset'), function (s) { serverOfset = s.val() || 0; });
    db.onValue(db.ref(db.rtdb, db.yol), function (snap) {
      var data = snap.val() || {};

      Object.keys(data).forEach(function (uid) {
        var node = data[uid] && data[uid].begamot;
        if (!node) return;

        Object.keys(node).forEach(function (paketId) {
          var g = node[paketId];
          if (!g || typeof g.vaxt !== 'number') return;

          var yas = (serverVaxt() - g.vaxt) / 1000;
          if (yas > BEGAMOT.omurSaniye) {
            // köhnəlmiş qeydi bazadan təmizlə
            db.remove(db.ref(db.rtdb, db.yol + '/' + uid + '/begamot/' + paketId)).catch(function () {});
            return;
          }

          var acar = uid + '_' + paketId;
          if (goruldu[acar]) return;
          goruldu[acar] = Date.now();
          bazadanGoster(uid, g, 0);
        });
      });

      // yaddaş şişməsin: 2 dəqiqədən köhnə "görüldü" qeydlərini sil
      var indi = Date.now();
      Object.keys(goruldu).forEach(function (acar) {
        if (indi - goruldu[acar] > 120000) delete goruldu[acar];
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
      yol: 'masalar/' + m[1].MASA_NOMRESI + '/hediyyeYapisan'
    };
    dinle();

    while (gozleyenYazilar.length > 0) {
      var item = gozleyenYazilar.shift();
      yaz(item.alanUid, item.gonderenUid, item.paketId);
    }
  }).catch(function (e) {
    console.warn('Begemot: Firebase sinxronu qoşulmadı', e);
  });

  // ---------------- Hədiyyələr pəncərəsi bunu çağırır (meymun.js ilə eyni) ----------------
  BEGAMOT.gonder = function (hedefOyuncu, opts) {
    var uid = hedefOyuncu && hedefOyuncu.uid ? String(hedefOyuncu.uid) : null;
    if (!uid) return Promise.resolve();
    var say = (opts && opts.say) || 1;
    var gonderenUid = (opts && opts.kimdenUid != null) ? opts.kimdenUid : menimUid();

    for (var i = 0; i < say; i++) {
      (function (n) {
        setTimeout(function () {
          var paketId = Date.now() + '_' + n + '_' + Math.random().toString(36).slice(2, 6);
          if (!(opts && opts.yalnizLokal)) yaz(uid, gonderenUid, paketId);
          begamotGonder(gonderenUid || uid, uid, {});
        }, n * 400);
      })(i);
    }
    return Promise.resolve();
  };

  BEGAMOT.goster = function (d) {
    if (!d || !d.alan) return Promise.resolve();
    return begamotGonder(d.gonderen || d.alan, d.alan, { baslangic: d.baslangic, sessiz: d.sessiz });
  };

  // Hədiyyələr kataloquna əlavə et (katalog sonra yüklənərsə 10 saniyəyə qədər gözləyir)
  function qeydiyyat() {
    if (typeof window.HediyyeElaveEt !== 'function') return false;
    window.HediyyeElaveEt(BEGAMOT);
    return true;
  }
  if (!qeydiyyat()) {
    var deneme = 0;
    var iv = setInterval(function () {
      if (qeydiyyat() || ++deneme > 50) clearInterval(iv);
    }, 200);
  }

  window.BEGAMOT_HEDIYYE = BEGAMOT;
  window.begamotGonder = begamotGonder;
})();
