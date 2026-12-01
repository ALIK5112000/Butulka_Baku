/* pomidor.js — "Pomidor" hədiyyəsi  (yer: js/oyun/hediyye/pomidor.js)
   • Hədiyyə pəncərəsində görünür (HediyyeElaveEt ilə qeydiyyat), 1 ürək
   • Masadakı hamıya Firebase ilə canlı görünür (hediyyeYapisan/{uid}/pomidor)
   • Göndərənin şəklindən çıxır, yavaş fırlana-fırlana alanın şəklinin təsadüfi yerinə uçur
   • Düşəndə əzilir (pomidor_ezik.png); çoxlu atılanda hamısı qalır, sonra tək-tək solur
   • SONUNCU atılan pomidor başqa hədiyyə atılana qədər qalır
   • Oyunçu ortaya çıxanda / yerinə qayıdanda əzik pomidor fotonu izləyir */
(function () {
  'use strict';

  var POM = {
    id: 'pomidor',
    ad: 'Pomidor',
    baha: 1,
    qiymet: 1,
    sira: 4,
    sekil: 'images/hediyye/pomidor.png',
    ezikSekil: 'images/hediyye/pomidor_ezik.png',
    sesAt: 'sesler/tomato.mp3',
    sesDus: 'sesler/tomato_dusme.mp3',

    popSaniye: 0.2,
    ucusSaniye: 2.3,
    olcu: 0.33,
    uchusKicilme: 0.88,
    ezikCarpani: 1.35,
    donme: 140,

    yerMinX: 0.18, yerMaxX: 0.82,
    yerMinY: 0.18, yerMaxY: 0.82,

    // Limit YOXDUR: çoxlu atılanda hamısı qalır.
    // Sonuncu pomidor qonandan kalmaSaniye sonra əvvəlkilər ən əvvəl atılandan başlayaraq TƏK-TƏK solur.
    // Ən son atılan solmur — yeni hədiyyə atılana qədər qalır.
    kalmaSaniye: 12,
    kohneSolmaSaniye: 1.8,   // hər birinin solma müddəti
    solmaUmumiMs: 4000,      // bütün yığının tam solması təxminən bu qədər çəkir
    omurSaniye: 30,          // bazada qeydin saxlanma müddəti (kalma + solma-dan uzun olmalıdır)
    digerSolmaSaniye: 3.5,
    solduranlar: ['opus', 'gul', 'topaz']
  };

  var db = null;
  var serverOfset = 0;
  var goruldu = {};
  var qonmuslar = [];
  var izleRaf = 0;
  var gozleyenYazilar = []; // Firebase qoşulana qədər gözləyən sorğular
  var solmaPlanlari = {};

  function serverVaxt() { return Date.now() + serverOfset; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function rnd(a, b) { return a + Math.random() * (b - a); }

  [POM.sekil, POM.ezikSekil].forEach(function (s) { var im = new Image(); im.src = s; });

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
    return el.querySelector('.foto, img') || el;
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

  // Oyunçunun indi görünən fotosu: ortadadırsa ortadakı, yoxsa öz yerindəki
  function avatarTap(uid) {
    if (!uid) return null;
    var s = String(uid).replace(/"/g, '');

    var ortaList = document.querySelectorAll('.orta[data-uid="' + s + '"]');
    for (var i = ortaList.length - 1; i >= 0; i--) {
      var ofoto = fotoOf(ortaList[i]);
      if (gorunur(ofoto)) return ofoto;
    }

    var yerEl = document.querySelector('.yer.dolu[data-uid="' + s + '"]') ||
                document.querySelector('.yer[data-uid="' + s + '"]');
    if (yerEl) {
      var yerSekil = sekilUrl(fotoOf(yerEl));
      if (yerSekil) {
        var butunOrta = document.querySelectorAll('#masa .orta, .orta');
        for (var j = butunOrta.length - 1; j >= 0; j--) {
          var mf = fotoOf(butunOrta[j]);
          if (gorunur(mf) && eyniSekil(sekilUrl(mf), yerSekil)) return mf;
        }
      }
    }

    var yerList = document.querySelectorAll('.yer[data-uid="' + s + '"], [data-uid="' + s + '"]');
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

  // ---------- qonmuş (əzik) pomidorlar foto ilə birlikdə hərəkət etsin ----------
  function izleDongu() {
    for (var i = qonmuslar.length - 1; i >= 0; i--) {
      var item = qonmuslar[i];
      if (!item.el || !item.el.isConnected) { qonmuslar.splice(i, 1); continue; }
      var hedefEl = avatarTap(item.uid);
      if (!hedefEl || !gorunur(hedefEl)) { item.el.style.visibility = 'hidden'; continue; }
      var r = hedefEl.getBoundingClientRect();
      var son = r.width * POM.olcu * POM.ezikCarpani;
      item.el.style.visibility = 'visible';
      item.el.style.width = son + 'px';
      item.el.style.height = son + 'px';
      item.el.style.left = (r.left + r.width * item.rx) + 'px';
      item.el.style.top = (r.top + r.height * item.ry) + 'px';
    }
    izleRaf = qonmuslar.length > 0 ? requestAnimationFrame(izleDongu) : 0;
  }

  function izlemeyeElaveEt(el, uid, rx, ry) {
    qonmuslar.push({ el: el, uid: String(uid), rx: rx, ry: ry });
    if (!izleRaf) izleRaf = requestAnimationFrame(izleDongu);
  }

  // Tək bir pomidoru yavaşca soldurub silir
  function tekPomidoruSoldur(el, saniye) {
    if (!el || el.__solur) return;
    el.__solur = true;
    saniye = saniye || POM.kohneSolmaSaniye;
    el.style.transition = 'opacity ' + saniye + 's linear';
    el.style.opacity = '0';
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, saniye * 1000 + 60);
  }

  // Pomidorları ən əvvəl atılandan başlayaraq tək-tək soldurur.
  // sonuSaxla = true olarsa ən son atılan qalır.
  function pomidorSolsun(uid, saniye, sonuSaxla) {
    if (!uid) return;
    var s = String(uid);
    if (solmaPlanlari[s]) { clearTimeout(solmaPlanlari[s]); delete solmaPlanlari[s]; }
    var list = document.querySelectorAll('.hediyye-pomidor-qonmus[data-pom-uid="' + s + '"]');
    var aktiv = [];
    for (var i = 0; i < list.length; i++) {
      if (!list[i].__solur) aktiv.push(list[i]);
    }
    if (sonuSaxla && aktiv.length) aktiv.pop(); // ən son atılan qalır
    var addim = clamp(POM.solmaUmumiMs / Math.max(1, aktiv.length), 90, 350);
    aktiv.forEach(function (el, novbe) {
      setTimeout(function () {
        tekPomidoruSoldur(el, saniye || POM.kohneSolmaSaniye);
      }, novbe * addim);
    });
  }

  // Hər yeni pomidor qonanda sayğac sıfırlanır; sonuncudan kalmaSaniye sonra əvvəlkilər tək-tək solur
  function solmaPlanla(uid) {
    if (!uid) return;
    var s = String(uid);
    if (solmaPlanlari[s]) clearTimeout(solmaPlanlari[s]);
    solmaPlanlari[s] = setTimeout(function () {
      delete solmaPlanlari[s];
      pomidorSolsun(s, POM.kohneSolmaSaniye, true);
    }, POM.kalmaSaniye * 1000);
  }

  function pomidorSilDerhal(uid) {
    if (!uid) return;
    var s = String(uid);
    if (solmaPlanlari[s]) { clearTimeout(solmaPlanlari[s]); delete solmaPlanlari[s]; }
    var list = document.querySelectorAll('.hediyye-pomidor-qonmus[data-pom-uid="' + s + '"]');
    for (var i = 0; i < list.length; i++) {
      if (list[i].parentNode) list[i].parentNode.removeChild(list[i]);
    }
  }

  // ---------- uçuş ----------
  function pomidorGonder(gonderen, alan, opts) {
    return new Promise(function (resolve) {
      opts = opts || {};
      var alanUid = (typeof alan === 'string') ? alan : null;
      var alanSon = (typeof alan === 'string') ? avatarTap(alan) : fotoOf(alan);
      var gonderenEl = (typeof gonderen === 'string') ? avatarTap(gonderen) : fotoOf(gonderen);
      if (!alanSon) return resolve();

      var g = gonderenEl ? merkez(gonderenEl) : { x: innerWidth / 2, y: innerHeight * 0.65, w: 60, h: 60 };

      function alanHazirki() {
        if (alanUid) { var t = avatarTap(alanUid); if (t) alanSon = t; }
        return alanSon;
      }

      var a0 = merkez(alanSon);
      var boyuk = (a0.w || 80) * POM.olcu;
      var rx = (opts.rx != null) ? opts.rx : rnd(POM.yerMinX, POM.yerMaxX);
      var ry = (opts.ry != null) ? opts.ry : rnd(POM.yerMinY, POM.yerMaxY);
      var rot0 = (opts.rot0 != null) ? opts.rot0 : rnd(-30, 30);
      var rot1 = (opts.rot1 != null) ? opts.rot1 : rot0 + (Math.random() < 0.5 ? -1 : 1) * rnd(POM.donme * 0.6, POM.donme);

      function hedef() {
        var a = merkez(alanHazirki());
        return { x: a.r.left + a.w * rx, y: a.r.top + a.h * ry, a: a };
      }

      function qon(sessiz) {
        var h = hedef();

        var son = (h.a.w || 80) * POM.olcu * POM.ezikCarpani;
        var yer = document.createElement('img');
        yer.className = 'hediyye-pomidor-qonmus';
        if (alanUid) {
          yer.setAttribute('data-pom-uid', alanUid);
          yer.setAttribute('data-yapisan-uid', alanUid);
        }
        yer.src = POM.ezikSekil;
        yer.alt = '';
        yer.draggable = false;
        yer.style.cssText =
          'position:fixed;pointer-events:none;z-index:45;object-fit:contain;' +
          'width:' + son + 'px;height:' + son + 'px;' +
          'left:' + h.x + 'px;top:' + h.y + 'px;' +
          'transform:translate(-50%,-50%) rotate(' + (rot1 % 360) + 'deg);opacity:1;';
        document.body.appendChild(yer);

        if (!sessiz && yer.animate) {
          var R = 'translate(-50%,-50%) rotate(' + (rot1 % 360) + 'deg) ';
          yer.animate([
            { transform: R + 'scale(.6)', opacity: 0 },
            { transform: R + 'scale(1.12)', opacity: 1, offset: 0.55 },
            { transform: R + 'scale(1)', opacity: 1 }
          ], { duration: 260, easing: 'ease-out' });
        }

        if (alanUid) {
          izlemeyeElaveEt(yer, alanUid, rx, ry);
          solmaPlanla(alanUid);
          // Şəkildəki başqa növ hədiyyələri (öpüş, gül, topaz və s.) tədricən soldur
          if (window.SekilHediyyeSolsun) {
            document.querySelectorAll('[data-yapisan-uid="' + String(alanUid) + '"]:not(.hediyye-pomidor-qonmus)').forEach(function (el, idx) {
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
        if (!sessiz) sesCal(POM.sesDus);
        resolve();
      }

      if (opts.oturmus) { qon(true); return; }

      var img = document.createElement('img');
      img.src = POM.sekil;
      img.alt = '';
      img.draggable = false;
      img.style.cssText =
        'position:fixed;left:0;top:0;z-index:99999;pointer-events:none;opacity:0;' +
        'width:' + boyuk + 'px;height:' + boyuk + 'px;object-fit:contain;will-change:transform;' +
        'filter:drop-shadow(0 2px 3px rgba(0,0,0,.35));' +
        'transform:translate(' + (g.x - boyuk / 2) + 'px,' + (g.y - boyuk / 2) + 'px) scale(.45);';
      document.body.appendChild(img);

      if (!(opts.baslangic > POM.popSaniye)) sesCal(POM.sesAt);

      var pop = POM.popSaniye * 1000;
      var dur = POM.ucusSaniye * 1000;
      var t0 = null;
      var baslangicMs = (opts.baslangic || 0) * 1000;

      function kadr(ts) {
        if (t0 === null) t0 = ts - baslangicMs;
        var ms = ts - t0;

        if (ms < pop) {
          var k = clamp(ms / pop, 0, 1);
          img.style.opacity = String(Math.min(1, k * 1.6));
          img.style.transform =
            'translate(' + (g.x - boyuk / 2) + 'px,' + (g.y - boyuk / 2) + 'px) ' +
            'rotate(' + rot0 + 'deg) scale(' + (0.45 + 0.55 * k) + ')';
          requestAnimationFrame(kadr);
          return;
        }

        var u = clamp((ms - pop) / dur, 0, 1);
        var e = u * 0.85 + (0.5 - Math.cos(u * Math.PI) / 2) * 0.15;
        var h = hedef();
        var cx = g.x + (h.x - g.x) * e;
        var cy = g.y + (h.y - g.y) * e - Math.sin(u * Math.PI) * Math.min(14, boyuk * 0.25);
        var sc = 1 - (1 - POM.uchusKicilme) * u;

        img.style.opacity = '1';
        img.style.transform =
          'translate(' + (cx - boyuk / 2) + 'px,' + (cy - boyuk / 2) + 'px) ' +
          'rotate(' + (rot0 + (rot1 - rot0) * u) + 'deg) scale(' + sc + ')';

        if (u < 1) requestAnimationFrame(kadr);
        else {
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

    var itemRef = db.ref(db.rtdb, db.yol + '/' + uidStr + '/pomidor/' + paketId);
    db.set(itemRef, {
      id: paketId,
      kimden: gonderenUid ? String(gonderenUid) : '',
      rx: p.rx,
      ry: p.ry,
      rot0: p.rot0,
      rot1: p.rot1,
      vaxt: db.serverTimestamp()
    }).catch(function (e) { console.warn('Pomidor: bazaya yazılmadı', e); });
    // Köhnə qeydlər yeni atılanda dinle() içində təmizlənir; ən son qeyd bazada qalır
  }

  function bazadanGoster(uid, paketId, g, deneme, son) {
    deneme = deneme || 0;
    var uidStr = String(uid);
    var kime = avatarTap(uidStr);
    if (!kime) {
      if (deneme < 30) setTimeout(function () { bazadanGoster(uidStr, paketId, g, deneme + 1, son); }, 300);
      return;
    }

    var yas = typeof g.vaxt === 'number' ? Math.max(0, (serverVaxt() - g.vaxt) / 1000) : 0;
    if (yas >= POM.omurSaniye && !son) return; // ən son atılan həmişə göstərilir

    var opt = { rx: g.rx, ry: g.ry, rot0: g.rot0, rot1: g.rot1 };
    if (son && yas >= POM.omurSaniye) opt.oturmus = true;
    else if (yas >= POM.popSaniye + POM.ucusSaniye + 0.3) opt.oturmus = true;
    else opt.baslangic = yas;

    pomidorGonder(g.kimden || uidStr, uidStr, opt);
  }

  function dinle() {
    db.onValue(db.ref(db.rtdb, '.info/serverTimeOffset'), function (s) {
      serverOfset = s.val() || 0;
    });

    db.onValue(db.ref(db.rtdb, db.yol), function (snap) {
      var data = snap.val() || {};
      var aktivUidler = {};

      Object.keys(data).forEach(function (uid) {
        var pomNode = data[uid] && data[uid].pomidor;
        if (!pomNode) return;
        aktivUidler[uid] = true;

        // Köhnə tək-obyekt formatı ilə uyğunluq
        if (pomNode.vaxt) {
          var tekAcar = uid + '_' + (pomNode.id || pomNode.vaxt);
          if (!goruldu[tekAcar]) {
            goruldu[tekAcar] = true;
            bazadanGoster(uid, pomNode.id || pomNode.vaxt, pomNode, 0, true);
          }
          return;
        }

        // Çoxlu pomidor siyahısı (xronoloji ardıcıllıqla)
        var paketIdler = Object.keys(pomNode).sort();
        var sonId = paketIdler[paketIdler.length - 1];
        paketIdler.forEach(function (paketId) {
          var g = pomNode[paketId];
          if (!g || !g.vaxt) return;
          var acar = uid + '_' + paketId;

          // köhnəlmiş (və artıq ən son olmayan) qeydləri bazadan təmizlə
          if (paketId !== sonId && typeof g.vaxt === 'number' &&
              (serverVaxt() - g.vaxt) / 1000 > POM.omurSaniye) {
            db.remove(db.ref(db.rtdb, db.yol + '/' + uid + '/pomidor/' + paketId)).catch(function () {});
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
          pomidorSilDerhal(uid);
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

    // Firebase qoşulana qədər növbəyə düşən pomidorları indi bazaya göndər
    while (gozleyenYazilar.length > 0) {
      var item = gozleyenYazilar.shift();
      yaz(item.alanUid, item.gonderenUid, item.p, item.paketId);
    }
  }).catch(function (e) {
    console.warn('Pomidor: Firebase sinxronu qoşulmadı', e);
  });

  POM.gonder = function (hedefOyuncu, opts) {
    var uid = hedefOyuncu && (hedefOyuncu.uid || hedefOyuncu.id) ? String(hedefOyuncu.uid || hedefOyuncu.id) : null;
    if (!uid) return Promise.resolve();
    var say = (opts && opts.say) || 1;
    var gonderenUid = (opts && opts.kimdenUid != null) ? opts.kimdenUid : menimUid();

    for (var i = 0; i < say; i++) {
      (function (n) {
        setTimeout(function () {
          var r0 = rnd(-30, 30);
          var p = {
            rx: rnd(POM.yerMinX, POM.yerMaxX),
            ry: rnd(POM.yerMinY, POM.yerMaxY),
            rot0: r0,
            rot1: r0 + (Math.random() < 0.5 ? -1 : 1) * rnd(POM.donme * 0.6, POM.donme)
          };
          var paketId = Date.now() + '_' + n + '_' + Math.random().toString(36).slice(2, 7);
          if (!(opts && opts.yalnizLokal)) yaz(uid, gonderenUid, p, paketId);
          pomidorGonder(gonderenUid || uid, uid, p);
        }, n * 400);
      })(i);
    }
    return Promise.resolve();
  };

  POM.goster = function (d) {
    if (!d || !d.alan) return Promise.resolve();
    return pomidorGonder(d.gonderen || d.alan, d.alan, { rx: d.rx, ry: d.ry });
  };

  // Opus / gül / topaz atılanda pomidor solsun (hamısı, sonuncu da daxil)
  function digeriniSar(h) {
    if (!h || h.id === 'pomidor' || h.__pomSarilmis || typeof h.gonder !== 'function') return h;
    if (POM.solduranlar.indexOf(h.id) < 0 && h.sekilUstu !== true) return h;
    var orig = h.gonder;
    h.gonder = function (hedefOyuncu) {
      if (hedefOyuncu && hedefOyuncu.uid) {
        var u = String(hedefOyuncu.uid);
        pomidorSolsun(u, POM.digerSolmaSaniye);
        if (db) {
          setTimeout(function () {
            db.remove(db.ref(db.rtdb, db.yol + '/' + u + '/pomidor')).catch(function () {});
          }, (POM.digerSolmaSaniye + 1) * 1000);
        }
      }
      return orig.apply(this, arguments);
    };
    h.__pomSarilmis = true;
    return h;
  }

  (window.HediyyelerBaza || []).forEach(digeriniSar);

  var origElave = window.HediyyeElaveEt;
  if (typeof origElave === 'function' && !origElave.__pomSarilmis) {
    window.HediyyeElaveEt = function (h) {
      digeriniSar(h);
      return origElave.apply(this, arguments);
    };
    window.HediyyeElaveEt.__pomSarilmis = true;
  }

  if (typeof window.HediyyeElaveEt === 'function') window.HediyyeElaveEt(POM);

  window.POMIDOR_HEDIYYE = POM;
  window.pomidorGonder = pomidorGonder;
  window.pomidorSolsun = pomidorSolsun;
})();
