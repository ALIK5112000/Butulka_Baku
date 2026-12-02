/* begamot.js — "Begemot" (çəhrayı begemot) hədiyyəsi
   • Hədiyyələr pəncərəsində meymun.js kimi qeydiyyatdan keçir (window.HediyyeElaveEt + gonder())
   • Masadakı bütün oyunçulara Firebase ilə canlı görünür
   • Göndərənin şəklindən çıxıb alanın fotosuna uçur (uçuş yolu, ölçü və səs vaxtları videodan ölçülüb)
   • Meymun kimi: uçuşda fırlanma yoxdur, hər begemotun təsadüfi sabit əyilməsi var (uçuşda da, qonanda da eyni)
   • Foto üzərində TƏSADÜFİ yerə qonur, oyunçu ortaya çıxanda/yerinə qayıdanda onu izləyir
   • Oyunçu yer dəyişəndə və ya masadan çıxanda hamıda silinir
   • Çoxlu atılanda hamısı qalır, sonra tək-tək solur; SONUNCU atılan isə başqa hədiyyə atılana qədər qalır
   • Opus, pomidor və ya gül atılanda begemot tədricən solur */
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

    sonAciMin: -35, sonAciMax: 20,   // hər begemotun təsadüfi əyilməsi (meymun ilə eyni)

    yerMinX: 0.08, yerMaxX: 0.92,    // foto üzərində düşə biləcəyi sahə (fotonun eninə/hündürlüyünə nisbətən)
    yerMinY: 0.08, yerMaxY: 0.92,

    // Limit YOXDUR: çoxlu atılanda hamısı qalır.
    // Sonuncu begemot qonandan kalmaSaniye sonra əvvəlkilər ən əvvəl atılandan başlayaraq TƏK-TƏK solur.
    // Ən son atılan solmur — yeni hədiyyə atılana qədər qalır.
    kalmaSaniye: 12,
    kohneSolmaSaniye: 1.8,   // hər birinin solma müddəti
    solmaUmumiMs: 4000,      // bütün yığının tam solması təxminən bu qədər çəkir
    omurSaniye: 30,          // bazada qeydin saxlanma müddəti (kalma + solma-dan uzun olmalıdır)
    digerSolmaSaniye: 3.5,
    solduranlar: ['opus', 'pomidor', 'gul']
  };

  /* ---------------- Videodan ölçülmüş açar kadrlar ----------------
     [t saniyə, dəyər]. x,y = başlanğıc nöqtədən yerdəyişmə (videonun 1080px eninə görə),
     olcek = 1 tam ölçü. (Videodakı fırlanma meymun kimi sabit təsadüfi əyilmə ilə əvəz olunub.) */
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

  var KADR_OLCEK = [
    [0.000, 0.77],   // pop: kiçik başlayır
    [0.270, 1.00],   // 0.27 saniyəyə tam ölçü
    [3.600, 1.00],
    [4.570, 0.69]    // yerinə oturanda kiçilir
  ];
  var SON_OLCEK = KADR_OLCEK[KADR_OLCEK.length - 1][1];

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
  var qonmuslar = [];
  var izleRaf = 0;
  var gozleyenYazilar = [];
  var solmaPlanlari = {};

  function serverVaxt() { return Date.now() + serverOfset; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function rnd(a, b) { return a + Math.random() * (b - a); }

  BEGAMOT.sekiller.forEach(function (s) { var im = new Image(); im.src = s; });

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

  /* ---------------- Qonmuş begemotlar fotonu izləyir ---------------- */
  function olcuPx() {
    var vw = innerWidth / 100;
    return { en: BEGAMOT.olcuEnVw * vw * SON_OLCEK, hun: BEGAMOT.olcuHundurVw * vw * SON_OLCEK };
  }

  function izleDongu() {
    for (var i = qonmuslar.length - 1; i >= 0; i--) {
      var item = qonmuslar[i];
      if (!item.el || !item.el.isConnected) {
        qonmuslar.splice(i, 1);
        continue;
      }
      var hedefEl = avatarTap(item.uid);
      if (!hedefEl || !gorunur(hedefEl)) {
        item.el.style.visibility = 'hidden';
        continue;
      }
      var r = hedefEl.getBoundingClientRect();
      var o = olcuPx();
      item.el.style.visibility = 'visible';
      item.el.style.width = o.en + 'px';
      item.el.style.height = o.hun + 'px';
      item.el.style.left = (r.left + r.width * item.rx) + 'px';
      item.el.style.top = (r.top + r.height * item.ry) + 'px';
    }
    if (qonmuslar.length > 0) {
      izleRaf = requestAnimationFrame(izleDongu);
    } else {
      izleRaf = 0;
    }
  }

  function izlemeyeElaveEt(el, uid, rx, ry) {
    qonmuslar.push({ el: el, uid: String(uid), rx: rx, ry: ry });
    if (!izleRaf) izleRaf = requestAnimationFrame(izleDongu);
  }

  /* ---------------- Solma (meymun ilə eyni məntiq) ---------------- */
  function tekSoldur(el, saniye) {
    if (!el || el.__solur) return;
    el.__solur = true;
    saniye = saniye || BEGAMOT.kohneSolmaSaniye;
    el.style.transition = 'opacity ' + saniye + 's linear';
    el.style.opacity = '0';
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, saniye * 1000 + 60);
  }

  function begamotSolsun(uid, saniye, sonuSaxla) {
    if (!uid) return;
    var s = String(uid);
    if (solmaPlanlari[s]) { clearTimeout(solmaPlanlari[s]); delete solmaPlanlari[s]; }
    var list = document.querySelectorAll('.hediyye-begamot-qonmus[data-begamot-uid="' + s + '"]');
    var aktiv = [];
    for (var i = 0; i < list.length; i++) {
      if (!list[i].__solur) aktiv.push(list[i]);
    }
    if (sonuSaxla && aktiv.length) aktiv.pop(); // ən son atılan qalır
    // ən əvvəl atılan birinci solur (DOM ardıcıllığı = atılma ardıcıllığı)
    var addim = clamp(BEGAMOT.solmaUmumiMs / Math.max(1, aktiv.length), 90, 350);
    aktiv.forEach(function (el, novbe) {
      setTimeout(function () {
        tekSoldur(el, saniye || BEGAMOT.kohneSolmaSaniye);
      }, novbe * addim);
    });
  }

  // Hər yeni begemot qonanda sayğac sıfırlanır; sonuncudan kalmaSaniye sonra hamısı tək-tək solur
  function solmaPlanla(uid) {
    if (!uid) return;
    var s = String(uid);
    if (solmaPlanlari[s]) clearTimeout(solmaPlanlari[s]);
    solmaPlanlari[s] = setTimeout(function () {
      delete solmaPlanlari[s];
      begamotSolsun(s, BEGAMOT.kohneSolmaSaniye, true);
    }, BEGAMOT.kalmaSaniye * 1000);
  }

  function begamotSilDerhal(uid) {
    if (!uid) return;
    var s = String(uid);
    if (solmaPlanlari[s]) { clearTimeout(solmaPlanlari[s]); delete solmaPlanlari[s]; }
    var list = document.querySelectorAll('.hediyye-begamot-qonmus[data-begamot-uid="' + s + '"]');
    for (var i = 0; i < list.length; i++) {
      if (list[i].parentNode) list[i].parentNode.removeChild(list[i]);
    }
  }

  /* ---------------- Uçuş + qonma ----------------
     gonderen / alan : uid (string) və ya element
     opts.rx, ry     : fotoda düşəcəyi yer (0..1), verilməsə təsadüfi
     opts.aci        : sabit əyilmə (dərəcə), verilməsə təsadüfi
     opts.baslangic  : uçuşun neçənci saniyəsindən başlasın (başqa oyunçuda gec görünəndə)
     opts.oturmus    : true olsa uçuşsuz, dərhal yerində görünür
     opts.sessiz     : true olsa səs çalınmır */
  function begamotGonder(gonderen, alan, opts) {
    return new Promise(function (resolve) {
      opts = opts || {};
      var alanUid = (typeof alan === 'string') ? alan : null;
      var alanSon = (typeof alan === 'string') ? avatarTap(alan) : fotoOf(alan);
      var gonderenEl = (typeof gonderen === 'string') ? avatarTap(gonderen) : fotoOf(gonderen);

      if (!alanSon) return resolve();

      var UCUS = BEGAMOT.ucusSaniye;
      var baslangic = opts.baslangic || 0;

      var g = gonderenEl
        ? merkez(gonderenEl)
        : { x: innerWidth * 0.87, y: innerHeight * 0.37 };

      var rx = (opts.rx != null) ? opts.rx : rnd(BEGAMOT.yerMinX, BEGAMOT.yerMaxX);
      var ry = (opts.ry != null) ? opts.ry : rnd(BEGAMOT.yerMinY, BEGAMOT.yerMaxY);
      var sonAci = (opts.aci != null) ? opts.aci : rnd(BEGAMOT.sonAciMin, BEGAMOT.sonAciMax);

      function alanHazirki() {
        if (alanUid) {
          var t = avatarTap(alanUid);
          if (t) alanSon = t;
        }
        return alanSon;
      }

      var sonH = null;
      function hedef() {
        var el = alanHazirki();
        if (sonH && !gorunur(el)) return sonH;       // foto görünməzdirsə son bilinən yeri saxla
        var a = merkez(el);
        sonH = { x: a.r.left + a.w * rx, y: a.r.top + a.h * ry, a: a };
        return sonH;
      }

      function qon() {
        var h = hedef();
        var o = olcuPx();
        var yer = document.createElement('img');
        yer.className = 'hediyye-begamot-qonmus';
        if (alanUid) {
          yer.setAttribute('data-begamot-uid', alanUid);
          yer.setAttribute('data-yapisan-uid', alanUid);
        }
        yer.src = BEGAMOT.sekil;
        yer.alt = '';
        yer.draggable = false;
        yer.style.cssText =
          'position:fixed;pointer-events:none;z-index:45;object-fit:contain;' +
          'width:' + o.en + 'px;height:' + o.hun + 'px;' +
          'left:' + h.x + 'px;top:' + h.y + 'px;' +
          'transform:translate(-50%,-50%) rotate(' + sonAci + 'deg);opacity:1;';
        document.body.appendChild(yer);

        if (alanUid) {
          izlemeyeElaveEt(yer, alanUid, rx, ry);
          solmaPlanla(alanUid);
          if (window.SekilHediyyeSolsun) {
            document.querySelectorAll('[data-yapisan-uid="' + String(alanUid) + '"]:not(.hediyye-begamot-qonmus)').forEach(function (el, idx) {
              if (el.__solur) return;
              el.__solur = true;
              setTimeout(function () {
                el.style.transition = 'opacity 2.5s linear';
                el.style.opacity = '0';
                setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 2560);
              }, idx * 350);
            });
          }
        }
        resolve();
      }

      if (opts.oturmus) {
        qon();
        return;
      }

      var br = innerWidth / REF_EN;          // videodakı px -> bu ekranın px
      var vw = innerWidth / 100;
      var en = BEGAMOT.olcuEnVw * vw;
      var hun = BEGAMOT.olcuHundurVw * vw;

      var img = document.createElement('img');
      img.src = BEGAMOT.sekil;
      img.alt = '';
      img.draggable = false;
      img.style.cssText =
        'position:fixed;left:0;top:0;z-index:99999;pointer-events:none;user-select:none;' +
        '-webkit-user-select:none;will-change:transform;object-fit:contain;opacity:0;' +
        'width:' + en + 'px;height:' + hun + 'px;';
      document.body.appendChild(img);

      if (!opts.sessiz) {
        if (BEGAMOT.sesUcusVaxt >= baslangic) {
          setTimeout(function () { sesCal(BEGAMOT.sesAt); }, (BEGAMOT.sesUcusVaxt - baslangic) * 1000);
        }
        if (BEGAMOT.sesQonmaVaxt >= baslangic) {
          setTimeout(function () { sesCal(BEGAMOT.sesDus); }, (BEGAMOT.sesQonmaVaxt - baslangic) * 1000);
        }
      }

      var t0 = null, acildi = false;

      function kadr(ts) {
        if (t0 === null) t0 = ts - baslangic * 1000;
        var s = (ts - t0) / 1000;
        var tf = Math.min(UCUS, s);
        var h = hedef();

        // göndərən -> düşəcəyi nöqtə xətti boyu irəliləmə + videodakı yan əyri (bow)
        var p = egri(KADR_YOL, tf, 2) / YOL_SON[2];
        var bowX = (egri(KADR_YOL, tf, 1) - YOL_SON[1] * p) * br;
        var cx = g.x + (h.x - g.x) * p + bowX;
        var cy = g.y + (h.y - g.y) * p;
        var sc = egri(KADR_OLCEK, tf, 1);

        if (!acildi) { acildi = true; img.style.opacity = '1'; }
        // fırlanma yoxdur: əyilmə uçuş boyu sabit qalır (meymun kimi)
        img.style.transform =
          'translate(' + (cx - en / 2) + 'px,' + (cy - hun / 2) + 'px) ' +
          'rotate(' + sonAci + 'deg) scale(' + sc + ')';

        if (s < UCUS) {
          requestAnimationFrame(kadr);
        } else {
          if (img.parentNode) img.parentNode.removeChild(img);
          qon();
        }
      }

      requestAnimationFrame(kadr);
    });
  }

  // ---------------- Firebase: masadakı hamıya göstər ----------------
  function yaz(alanUid, gonderenUid, p, paketId) {
    var uidStr = String(alanUid);
    var acar = uidStr + '_' + paketId;
    goruldu[acar] = true;

    if (!db) {
      gozleyenYazilar.push({ alanUid: uidStr, gonderenUid: gonderenUid, p: p, paketId: paketId });
      return;
    }

    var itemRef = db.ref(db.rtdb, db.yol + '/' + uidStr + '/begamot/' + paketId);
    db.set(itemRef, {
      id: paketId,
      kimden: gonderenUid ? String(gonderenUid) : '',
      rx: p.rx,
      ry: p.ry,
      aci: p.aci,
      vaxt: db.serverTimestamp()
    }).catch(function (e) { console.warn('Begemot: bazaya yazılmadı', e); });
  }

  function bazadanGoster(uid, paketId, g, deneme, son) {
    deneme = deneme || 0;
    var uidStr = String(uid);
    var kime = avatarTap(uidStr);
    if (!kime) {
      if (deneme < 25) setTimeout(function () { bazadanGoster(uidStr, paketId, g, deneme + 1, son); }, 300);
      return;
    }

    var yas = typeof g.vaxt === 'number' ? Math.max(0, (serverVaxt() - g.vaxt) / 1000) : 0;
    if (yas >= BEGAMOT.omurSaniye && !son) return; // ən son atılan həmişə göstərilir

    var opt = { rx: g.rx, ry: g.ry, aci: g.aci };
    if (son && yas >= BEGAMOT.omurSaniye) opt.oturmus = true;
    else if (yas >= BEGAMOT.ucusSaniye + 0.5) opt.oturmus = true;
    else opt.baslangic = yas;

    begamotGonder(g.kimden || uidStr, uidStr, opt);
  }

  function dinle() {
    db.onValue(db.ref(db.rtdb, '.info/serverTimeOffset'), function (s) { serverOfset = s.val() || 0; });
    db.onValue(db.ref(db.rtdb, db.yol), function (snap) {
      var data = snap.val() || {};
      var aktivUidler = {};

      Object.keys(data).forEach(function (uid) {
        var node = data[uid] && data[uid].begamot;
        if (!node) return;
        aktivUidler[uid] = true;

        var paketIdler = Object.keys(node).sort();
        var sonId = paketIdler[paketIdler.length - 1];
        paketIdler.forEach(function (paketId) {
          var g = node[paketId];
          if (!g || !g.vaxt) return;
          var acar = uid + '_' + paketId;

          // köhnəlmiş (və artıq ən son olmayan) qeydləri bazadan təmizlə
          if (paketId !== sonId && typeof g.vaxt === 'number' &&
              (serverVaxt() - g.vaxt) / 1000 > BEGAMOT.omurSaniye) {
            db.remove(db.ref(db.rtdb, db.yol + '/' + uid + '/begamot/' + paketId)).catch(function () {});
            return;
          }

          if (goruldu[acar]) return;
          goruldu[acar] = true;
          bazadanGoster(uid, paketId, g, 0, paketId === sonId);
        });
      });

      Object.keys(goruldu).forEach(function (acar) {
        var uid = acar.split('_')[0];
        if (!aktivUidler[uid]) {
          delete goruldu[acar];
          begamotSilDerhal(uid);
        }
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
      yaz(item.alanUid, item.gonderenUid, item.p, item.paketId);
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
          var p = {
            rx: rnd(BEGAMOT.yerMinX, BEGAMOT.yerMaxX),
            ry: rnd(BEGAMOT.yerMinY, BEGAMOT.yerMaxY),
            aci: rnd(BEGAMOT.sonAciMin, BEGAMOT.sonAciMax)
          };
          var paketId = Date.now() + '_' + n + '_' + Math.random().toString(36).slice(2, 6);
          if (!(opts && opts.yalnizLokal)) yaz(uid, gonderenUid, p, paketId);
          begamotGonder(gonderenUid || uid, uid, p);
        }, n * 400);
      })(i);
    }
    return Promise.resolve();
  };

  BEGAMOT.goster = function (d) {
    if (!d || !d.alan) return Promise.resolve();
    return begamotGonder(d.gonderen || d.alan, d.alan, { rx: d.rx, ry: d.ry, aci: d.aci, baslangic: d.baslangic, sessiz: d.sessiz });
  };

  // Opus / pomidor / gül atılanda begemot solsun
  function digeriniSar(h) {
    if (!h || h.id === 'begamot' || h.__begamotSarilmis || typeof h.gonder !== 'function') return h;
    if (BEGAMOT.solduranlar.indexOf(h.id) < 0 && h.sekilUstu !== true) return h;
    var orig = h.gonder;
    h.gonder = function (hedefOyuncu) {
      if (hedefOyuncu && hedefOyuncu.uid) {
        var u = String(hedefOyuncu.uid);
        begamotSolsun(u, BEGAMOT.digerSolmaSaniye);
        if (db) {
          setTimeout(function () {
            db.remove(db.ref(db.rtdb, db.yol + '/' + u + '/begamot')).catch(function () {});
          }, (BEGAMOT.digerSolmaSaniye + 1) * 1000);
        }
      }
      return orig.apply(this, arguments);
    };
    h.__begamotSarilmis = true;
    return h;
  }

  // Hədiyyələr kataloquna qoş və əlavə et (katalog sonra yüklənərsə 10 saniyəyə qədər gözləyir)
  function qeydiyyat() {
    if (typeof window.HediyyeElaveEt !== 'function') return false;

    (window.HediyyelerBaza || []).forEach(digeriniSar);

    var origElave = window.HediyyeElaveEt;
    if (!origElave.__begamotSarilmis) {
      var yeni = function (h) {
        digeriniSar(h);
        return origElave.apply(this, arguments);
      };
      yeni.__begamotSarilmis = true;
      window.HediyyeElaveEt = yeni;
    }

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
  window.begamotSolsun = begamotSolsun;
})();
