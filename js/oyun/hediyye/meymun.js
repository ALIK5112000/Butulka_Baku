/* meymun.js — "Meymun" (Çeburaşka) hədiyyəsi
   • Masadakı bütün oyunçulara Firebase ilə canlı görünür
   • Göndərənin şəklindən çıxıb qövslə, fırlana-fırlana alanın fotosuna düşür
   • Foto üzərində təsadüfi yerə qonur, oyunçu ortaya çıxanda/yerinə qayıdanda onu izləyir
   • Oyunçu yer dəyişəndə və ya masadan çıxanda hamıda silinir
   • Çoxlu atılanda hamısı qalır, sonra tək-tək solur; SONUNCU atılan isə başqa hədiyyə atılana qədər qalır
   • Opus, pomidor və ya gül atılanda meymun tədricən solur */
(function () {
  'use strict';

  var MEYMUN = {
    id: 'meymun',
    ad: 'Meymun',
    baha: 1,
    qiymet: 1,
    sira: 7,
    sekil: 'images/hediyye/meymun.png',
    sekiller: ['images/hediyye/meymun.png'],
    sesAt: 'sesler/meymun.mp3',          // atılanda (səs faylının adını dəyiş)
    sesDus: 'sesler/meymun_dusme.mp3',   // fotoya düşəndə (səs faylının adını dəyiş)

    uçuşSaniye: 2.2,        // uçuş müddəti (videodakı kimi)
    olcu: 0.38,             // fotonun enine nisbətən ölçü (videodan ölçülüb: ~0.38)
    sonOlcuCarpani: 1.0,     // videoda ölçü uçuş boyu və qonduqdan sonra dəyişmir
    kicilmeBaslama: 1.5,
    kicilmeBitme: 2.1,
    baslangicOlcu: 1.0,     // uçuşun əvvəlində ölçü (videoda sabitdir)
    qövsYuksekliyi: 0.06,   // videoda uçuş demək olar düz xətdir (çox yüngül qövs)
    donusDerece: 0,         // videoda uçuş zamanı fırlanma YOXDUR (əyilmə uçuş boyu sabit qalır)
    sonAciMin: -35, sonAciMax: 20, // hər hədiyyənin təsadüfi əyilməsi (uçuşda da, qonanda da eyni)

    yerMinX: 0.08, yerMaxX: 0.92,   // videoda yığın fotonun bütün sahəsini tutur
    yerMinY: 0.08, yerMaxY: 0.92,

    // Limit YOXDUR: çoxlu atılanda hamısı qalır.
    // Sonuncu hədiyyə qonandan kalmaSaniye sonra əvvəlkilər ən əvvəl atılandan başlayaraq TƏK-TƏK solur.
    // Ən son atılan solmur — yeni hədiyyə atılana qədər qalır.
    kalmaSaniye: 12,
    kohneSolmaSaniye: 1.8,   // hər birinin solma müddəti
    solmaUmumiMs: 4000,      // bütün yığının tam solması təxminən bu qədər çəkir
    omurSaniye: 30,          // bazada qeydin saxlanma müddəti (kalma + solma-dan uzun olmalıdır)
    digerSolmaSaniye: 3.5,
    solduranlar: ['opus', 'pomidor', 'gul']
  };

  var sonSekil = -1;
  var db = null;
  var serverOfset = 0;
  var goruldu = {};
  var qonmuslar = [];
  var izleRaf = 0;
  var gozleyenYazilar = [];

  function serverVaxt() { return Date.now() + serverOfset; }
  function easeOutQuad(t) { return 1 - (1 - t) * (1 - t); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function rnd(a, b) { return a + Math.random() * (b - a); }

  function tesaduficiIndex() {
    var n = MEYMUN.sekiller.length, i;
    if (n === 1) return 0;
    do { i = Math.floor(Math.random() * n); } while (i === sonSekil);
    sonSekil = i;
    return i;
  }
  MEYMUN.sekiller.forEach(function (s) { var im = new Image(); im.src = s; });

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
      var son = r.width * MEYMUN.olcu * MEYMUN.sonOlcuCarpani;
      item.el.style.visibility = 'visible';
      item.el.style.width = son + 'px';
      item.el.style.height = son + 'px';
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

  function tekSoldur(el, saniye) {
    if (!el || el.__solur) return;
    el.__solur = true;
    saniye = saniye || MEYMUN.kohneSolmaSaniye;
    el.style.transition = 'opacity ' + saniye + 's linear';
    el.style.opacity = '0';
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, saniye * 1000 + 60);
  }

  function meymunSolsun(uid, saniye, sonuSaxla) {
    if (!uid) return;
    var s = String(uid);
    if (solmaPlanlari[s]) { clearTimeout(solmaPlanlari[s]); delete solmaPlanlari[s]; }
    var list = document.querySelectorAll('.hediyye-meymun-qonmus[data-meymun-uid="' + s + '"]');
    var aktiv = [];
    for (var i = 0; i < list.length; i++) {
      if (!list[i].__solur) aktiv.push(list[i]);
    }
    if (sonuSaxla && aktiv.length) aktiv.pop(); // ən son atılan qalır
    // ən əvvəl atılan birinci solur (DOM ardıcıllığı = atılma ardıcıllığı)
    var addim = clamp(MEYMUN.solmaUmumiMs / Math.max(1, aktiv.length), 90, 350);
    aktiv.forEach(function (el, novbe) {
      setTimeout(function () {
        tekSoldur(el, saniye || MEYMUN.kohneSolmaSaniye);
      }, novbe * addim);
    });
  }

  // Hər yeni hədiyyə qonanda sayğac sıfırlanır; sonuncudan kalmaSaniye sonra hamısı tək-tək solur
  var solmaPlanlari = {};
  function solmaPlanla(uid) {
    if (!uid) return;
    var s = String(uid);
    if (solmaPlanlari[s]) clearTimeout(solmaPlanlari[s]);
    solmaPlanlari[s] = setTimeout(function () {
      delete solmaPlanlari[s];
      meymunSolsun(s, MEYMUN.kohneSolmaSaniye, true);
    }, MEYMUN.kalmaSaniye * 1000);
  }

  function meymunSilDerhal(uid) {
    if (!uid) return;
    var s = String(uid);
    if (solmaPlanlari[s]) { clearTimeout(solmaPlanlari[s]); delete solmaPlanlari[s]; }
    var list = document.querySelectorAll('.hediyye-meymun-qonmus[data-meymun-uid="' + s + '"]');
    for (var i = 0; i < list.length; i++) {
      if (list[i].parentNode) list[i].parentNode.removeChild(list[i]);
    }
  }

  function meymunGonder(gonderen, alan, opts) {
    return new Promise(function (resolve) {
      opts = opts || {};
      var alanUid = (typeof alan === 'string') ? alan : null;
      var alanSon = (typeof alan === 'string') ? avatarTap(alan) : fotoOf(alan);
      var gonderenEl = (typeof gonderen === 'string') ? avatarTap(gonderen) : fotoOf(gonderen);

      if (!alanSon) return resolve();

      var g = gonderenEl
        ? merkez(gonderenEl)
        : { x: innerWidth / 2, y: innerHeight * 0.65, w: 60, h: 60 };

      function alanHazirki() {
        if (alanUid) {
          var t = avatarTap(alanUid);
          if (t) alanSon = t;
        }
        return alanSon;
      }

      var a0 = merkez(alanSon);
      var sekilIdx = (opts.sekil != null) ? opts.sekil : tesaduficiIndex();
      var sekil = MEYMUN.sekiller[sekilIdx] || MEYMUN.sekil;
      var boyuk = (a0.w || 80) * MEYMUN.olcu;
      var rx = (opts.rx != null) ? opts.rx : rnd(MEYMUN.yerMinX, MEYMUN.yerMaxX);
      var ry = (opts.ry != null) ? opts.ry : rnd(MEYMUN.yerMinY, MEYMUN.yerMaxY);
      var sonAci = (opts.aci != null) ? opts.aci : rnd(MEYMUN.sonAciMin, MEYMUN.sonAciMax);

      function hedef() {
        var a = merkez(alanHazirki());
        return { x: a.r.left + a.w * rx, y: a.r.top + a.h * ry, a: a };
      }

      function qon(sessiz) {
        var h = hedef();

        var son = (h.a.w || 80) * MEYMUN.olcu * MEYMUN.sonOlcuCarpani;
        var yer = document.createElement('img');
        yer.className = 'hediyye-meymun-qonmus';
        if (alanUid) {
          yer.setAttribute('data-meymun-uid', alanUid);
          yer.setAttribute('data-yapisan-uid', alanUid);
        }
        yer.src = sekil;
        yer.alt = '';
        yer.draggable = false;
        yer.style.cssText =
          'position:fixed;pointer-events:none;z-index:45;object-fit:contain;' +
          'width:' + son + 'px;height:' + son + 'px;' +
          'left:' + h.x + 'px;top:' + h.y + 'px;' +
          'transform:translate(-50%,-50%) rotate(' + sonAci + 'deg);opacity:1;';
        document.body.appendChild(yer);

        if (alanUid) {
          izlemeyeElaveEt(yer, alanUid, rx, ry);
          solmaPlanla(alanUid);
          if (window.SekilHediyyeSolsun) {
            document.querySelectorAll('[data-yapisan-uid="' + String(alanUid) + '"]:not(.hediyye-meymun-qonmus)').forEach(function (el, idx) {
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

        if (!sessiz) sesCal(MEYMUN.sesDus);
        resolve();
      }

      if (opts.oturmus) {
        qon(true);
        return;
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

      sesCal(MEYMUN.sesAt);

      var t0 = null;
      var dur = MEYMUN.uçuşSaniye * 1000;
      var baslangicMs = (opts.baslangic || 0) * 1000;

      function kadr(ts) {
        if (t0 === null) t0 = ts - baslangicMs;
        var ms = ts - t0;
        var p = clamp(ms / dur, 0, 1);
        // videodakı kimi: demək olar bərabər sürət, sonda yumşaq yavaşlama
        var e = 0.5 * p + 0.5 * easeOutQuad(p);
        var h = hedef();

        // qövs: göndərəndən yuxarı qalxıb alana enir (kvadratik Bezier)
        var mx = (g.x + h.x) / 2;
        var my = (g.y + h.y) / 2;
        var mesafe = Math.sqrt((h.x - g.x) * (h.x - g.x) + (h.y - g.y) * (h.y - g.y));
        var kx = mx, ky = my - mesafe * MEYMUN.qövsYuksekliyi;
        var u = 1 - e;
        var cx = u * u * g.x + 2 * u * e * kx + e * e * h.x;
        var cy = u * u * g.y + 2 * u * e * ky + e * e * h.y;

        var s = ms / 1000;
        var k = clamp((s - MEYMUN.kicilmeBaslama) / (MEYMUN.kicilmeBitme - MEYMUN.kicilmeBaslama), 0, 1);
        var scale = MEYMUN.baslangicOlcu + (MEYMUN.sonOlcuCarpani - MEYMUN.baslangicOlcu) * e;
        scale = scale * (1 - (1 - MEYMUN.sonOlcuCarpani) * k * 0);

        // fırlanma: sonda təsadüfi son bucağa oturur
        var aci = sonAci - MEYMUN.donusDerece * (1 - e);

        img.style.transform =
          'translate(' + (cx - boyuk / 2) + 'px,' + (cy - boyuk / 2) + 'px) ' +
          'rotate(' + aci + 'deg) scale(' + scale + ')';

        if (p < 1) {
          requestAnimationFrame(kadr);
        } else {
          if (img.parentNode) img.parentNode.removeChild(img);
          qon(false);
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

    var itemRef = db.ref(db.rtdb, db.yol + '/' + uidStr + '/meymun/' + paketId);
    db.set(itemRef, {
      id: paketId,
      kimden: gonderenUid ? String(gonderenUid) : '',
      sekil: p.sekil,
      rx: p.rx,
      ry: p.ry,
      aci: p.aci,
      vaxt: db.serverTimestamp()
    }).catch(function (e) { console.warn('Meymun: bazaya yazılmadı', e); });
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
    if (yas >= MEYMUN.omurSaniye && !son) return; // ən son atılan həmişə göstərilir

    var opt = { sekil: g.sekil, rx: g.rx, ry: g.ry, aci: g.aci };
    if (son && yas >= MEYMUN.omurSaniye) opt.oturmus = true;
    else if (yas >= MEYMUN.uçuşSaniye + 0.5) opt.oturmus = true;
    else opt.baslangic = yas;

    meymunGonder(g.kimden || uidStr, uidStr, opt);
  }

  function dinle() {
    db.onValue(db.ref(db.rtdb, '.info/serverTimeOffset'), function (s) { serverOfset = s.val() || 0; });
    db.onValue(db.ref(db.rtdb, db.yol), function (snap) {
      var data = snap.val() || {};
      var aktivUidler = {};

      Object.keys(data).forEach(function (uid) {
        var node = data[uid] && data[uid].meymun;
        if (!node) return;
        aktivUidler[uid] = true;

        if (node.vaxt) {
          var tekAcar = uid + '_' + (node.id || node.vaxt);
          if (!goruldu[tekAcar]) {
            goruldu[tekAcar] = true;
            bazadanGoster(uid, node.id || node.vaxt, node, 0);
          }
          return;
        }

        var paketIdler = Object.keys(node).sort();
        var sonId = paketIdler[paketIdler.length - 1];
        paketIdler.forEach(function (paketId) {
          var g = node[paketId];
          if (!g || !g.vaxt) return;
          var acar = uid + '_' + paketId;

          // köhnəlmiş (və artıq ən son olmayan) qeydləri bazadan təmizlə
          if (paketId !== sonId && typeof g.vaxt === 'number' &&
              (serverVaxt() - g.vaxt) / 1000 > MEYMUN.omurSaniye) {
            db.remove(db.ref(db.rtdb, db.yol + '/' + uid + '/meymun/' + paketId)).catch(function () {});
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
          meymunSilDerhal(uid);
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
    console.warn('Meymun: Firebase sinxronu qoşulmadı', e);
  });

  MEYMUN.gonder = function (hedefOyuncu, opts) {
    var uid = hedefOyuncu && hedefOyuncu.uid ? String(hedefOyuncu.uid) : null;
    if (!uid) return Promise.resolve();
    var say = (opts && opts.say) || 1;
    var gonderenUid = (opts && opts.kimdenUid != null) ? opts.kimdenUid : menimUid();

    for (var i = 0; i < say; i++) {
      (function (n) {
        setTimeout(function () {
          var p = {
            sekil: tesaduficiIndex(),
            rx: rnd(MEYMUN.yerMinX, MEYMUN.yerMaxX),
            ry: rnd(MEYMUN.yerMinY, MEYMUN.yerMaxY),
            aci: rnd(MEYMUN.sonAciMin, MEYMUN.sonAciMax)
          };
          var paketId = Date.now() + '_' + n + '_' + Math.random().toString(36).slice(2, 6);
          if (!(opts && opts.yalnizLokal)) yaz(uid, gonderenUid, p, paketId);
          meymunGonder(gonderenUid || uid, uid, p);
        }, n * 400);
      })(i);
    }
    return Promise.resolve();
  };

  MEYMUN.goster = function (d) {
    if (!d || !d.alan) return Promise.resolve();
    return meymunGonder(d.gonderen || d.alan, d.alan, { sekil: d.sekil, rx: d.rx, ry: d.ry, aci: d.aci });
  };

  // Opus / pomidor / gül atılanda meymun solsun
  function digeriniSar(h) {
    if (!h || h.id === 'meymun' || h.__meymunSarilmis || typeof h.gonder !== 'function') return h;
    if (MEYMUN.solduranlar.indexOf(h.id) < 0 && h.sekilUstu !== true) return h;
    var orig = h.gonder;
    h.gonder = function (hedefOyuncu) {
      if (hedefOyuncu && hedefOyuncu.uid) {
        var u = String(hedefOyuncu.uid);
        meymunSolsun(u, MEYMUN.digerSolmaSaniye);
        if (db) {
          setTimeout(function () {
            db.remove(db.ref(db.rtdb, db.yol + '/' + u + '/meymun')).catch(function () {});
          }, (MEYMUN.digerSolmaSaniye + 1) * 1000);
        }
      }
      return orig.apply(this, arguments);
    };
    h.__meymunSarilmis = true;
    return h;
  }

  (window.HediyyelerBaza || []).forEach(digeriniSar);

  var origElave = window.HediyyeElaveEt;
  if (typeof origElave === 'function' && !origElave.__meymunSarilmis) {
    window.HediyyeElaveEt = function (h) {
      digeriniSar(h);
      return origElave.apply(this, arguments);
    };
    window.HediyyeElaveEt.__meymunSarilmis = true;
  }

  if (typeof window.HediyyeElaveEt === 'function') window.HediyyeElaveEt(MEYMUN);

  window.MEYMUN_HEDIYYE = MEYMUN;
  window.meymunGonder = meymunGonder;
  window.meymunSolsun = meymunSolsun;
})();
