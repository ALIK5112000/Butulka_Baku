/* ciyelek.js — "Çiyələk" hədiyyəsi (gul.js ilə eyni işləmə prinsipi, fırlanma isə meymun.js kimi)
   • Masadakı bütün oyunçulara Firebase ilə canlı görünür
   • Oyunçu ortaya (.orta) çıxanda da, yerinə qayıdanda da çiyələk onun fotosunu izləyir
   • Oyunçu yer dəyişəndə və ya masadan çıxanda hamıda silinir
   • Hər atılanda təsadüfi SON BUCAQ (0..360°) seçilir: dik vəziyyətdən başlayıb saat əqrəbi istiqamətində
     fırlana-fırlana məhz həmin bucağa gəlib oturur (uçuşda nə qədər fırlanırsa, qonanda da elə qalır)
   • Fırlanma yolla eyni əyri ilə gedir (easeOutQuad: əvvəl sürətli, sonra yavaşlayır)
   • Çoxlu atılanda hamısı qalır, sonra tək-tək solur; SONUNCU atılan isə başqa hədiyyə atılana qədər qalır
   • Şəkil üzərinə düşən başqa hədiyyə (opus, pomidor, gül, meymun, qurbağa, begemot və s.) atılanda çiyələk tədricən solur */
(function () {
  'use strict';

  var CIYELEK = {
    id: 'ciyelek',
    ad: 'Çiyələk',
    baha: 1,
    qiymet: 1,
    sira: 10,                           // pəncərədəki yeri (lazım olsa dəyiş)
    sekil: 'images/hediyye/ciyelek.png',
    sekiller: [
      'images/hediyye/ciyelek.png'
    ],
    sesAt: 'sesler/ciyelek.mp3',               // hədiyyə çıxanda
    sesDus: 'sesler/ciyelek_dusme.mp3',        // hədiyyə yerinə oturanda

    uçuşSaniye: 4.9,
    olcu: 0.345,
    sonOlcuCarpani: 0.90,
    kicilmeBaslama: 3.2,
    kicilmeBitme: 4.5,

    sonAciMin: 0, sonAciMax: 360,       // hər atılanda təsadüfi son bucaq (tam çevrə)

    yerMinX: 0.18, yerMaxX: 0.82,
    yerMinY: 0.18, yerMaxY: 0.82,

    // Limit YOXDUR: çoxlu atılanda hamısı qalır.
    // Sonuncu çiyələk qonandan kalmaSaniye sonra əvvəlkilər ən əvvəl atılandan başlayaraq TƏK-TƏK solur.
    // Ən son atılan solmur — yeni hədiyyə atılana qədər qalır.
    kalmaSaniye: 12,
    kohneSolmaSaniye: 1.8,
    solmaUmumiMs: 4000,
    omurSaniye: 30,
    digerSolmaSaniye: 3.5,
    solduranlar: [
      'opus', 'pomidor', 'gul', 'meymun', 'qurbaga', 'begamot',
      'yumurta', 'tort', 'urey', 'urek', 'tac', 'buz', 'alov', 'su'
    ],
    soldurmayanlar: ['klip', 'mahni', 'musiqi', 'ses', 'mesaj', 'gizli']
  };

  var CFG = CIYELEK;
  var CLS = 'hediyye-ciyelek-qonmus';
  var UCAN_CLS = 'hediyye-ciyelek-ucan';
  var ATTR = 'data-ciyelek-uid';

  var sonSekil = -1;
  var db = null;
  var serverOfset = 0;
  var goruldu = {};
  var qonmuslar = [];
  var izleRaf = 0;
  var gozleyenYazilar = [];
  var solmaPlanlari = {};
  var digerAcilanlar = {};
  var ilkBazaOxundu = false;

  function serverVaxt() { return Date.now() + serverOfset; }
  function easeOutQuad(t) { return 1 - (1 - t) * (1 - t); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function rnd(a, b) { return a + Math.random() * (b - a); }

  function tesaduficiIndex() {
    var n = CFG.sekiller.length, i;
    if (n === 1) return 0;
    do { i = Math.floor(Math.random() * n); } while (i === sonSekil);
    sonSekil = i;
    return i;
  }
  CFG.sekiller.forEach(function (s) { var im = new Image(); im.src = s; });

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
      var son = r.width * CFG.olcu * CFG.sonOlcuCarpani;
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

  function izlemeyeElaveEt(el, uid, rx, ry, aci) {
    qonmuslar.push({ el: el, uid: String(uid), rx: rx, ry: ry, aci: aci });
    if (!izleRaf) izleRaf = requestAnimationFrame(izleDongu);
  }

  function tekSoldur(el, saniye) {
    if (!el || el.__solur) return;
    el.__solur = true;
    saniye = saniye || CFG.kohneSolmaSaniye;
    el.style.transition = 'opacity ' + saniye + 's linear';
    requestAnimationFrame(function () {
      el.style.opacity = '0';
    });
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, saniye * 1000 + 80);
  }

  function ciyelekSolsun(uid, saniye, sonuSaxla) {
    if (!uid) return;
    var s = String(uid);
    if (solmaPlanlari[s]) { clearTimeout(solmaPlanlari[s]); delete solmaPlanlari[s]; }
    var list = document.querySelectorAll('.' + CLS + '[' + ATTR + '="' + s + '"], .' + UCAN_CLS + '[' + ATTR + '="' + s + '"]');
    var aktiv = [];
    for (var i = 0; i < list.length; i++) {
      if (!list[i].__solur) aktiv.push(list[i]);
    }
    if (sonuSaxla && aktiv.length) aktiv.pop(); // ən son atılan qalır
    if (!aktiv.length) return;

    // ən əvvəl atılan birinci solur (DOM ardıcıllığı = atılma ardıcıllığı)
    var addim = clamp(CFG.solmaUmumiMs / Math.max(1, aktiv.length), 90, 350);
    aktiv.forEach(function (el, novbe) {
      setTimeout(function () {
        tekSoldur(el, saniye || CFG.kohneSolmaSaniye);
      }, novbe * addim);
    });
  }

  // Hər yeni hədiyyə qonanda sayğac sıfırlanır; sonuncudan kalmaSaniye sonra hamısı tək-tək solur
  function solmaPlanla(uid) {
    if (!uid) return;
    var s = String(uid);
    if (solmaPlanlari[s]) clearTimeout(solmaPlanlari[s]);
    solmaPlanlari[s] = setTimeout(function () {
      delete solmaPlanlari[s];
      ciyelekSolsun(s, CFG.kohneSolmaSaniye, true);
    }, CFG.kalmaSaniye * 1000);
  }

  function ciyelekSilDerhal(uid) {
    if (!uid) return;
    var s = String(uid);
    if (solmaPlanlari[s]) { clearTimeout(solmaPlanlari[s]); delete solmaPlanlari[s]; }
    var list = document.querySelectorAll('.' + CLS + '[' + ATTR + '="' + s + '"], .' + UCAN_CLS + '[' + ATTR + '="' + s + '"]');
    for (var i = 0; i < list.length; i++) {
      if (list[i].parentNode) list[i].parentNode.removeChild(list[i]);
    }
  }

  /* opts.sekil, rx, ry : şəkil indeksi və fotoda düşəcəyi yer
     opts.aci           : son bucaq (dərəcə), verilməsə 0..360 təsadüfi
     opts.baslangic     : uçuşun neçənci saniyəsindən başlasın
     opts.oturmus       : true olsa uçuşsuz, dərhal yerində görünür */
  function ciyelekGonder(gonderen, alan, opts) {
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
      var sekil = CFG.sekiller[sekilIdx] || CFG.sekil;
      var boyuk = (a0.w || 80) * CFG.olcu;
      var rx = (opts.rx != null) ? opts.rx : rnd(CFG.yerMinX, CFG.yerMaxX);
      var ry = (opts.ry != null) ? opts.ry : rnd(CFG.yerMinY, CFG.yerMaxY);
      var sonAci = (opts.aci != null) ? opts.aci : rnd(CFG.sonAciMin, CFG.sonAciMax);

      function hedef() {
        var a = merkez(alanHazirki());
        return { x: a.r.left + a.w * rx, y: a.r.top + a.h * ry, a: a };
      }

      function qon(sessiz, evvelkiSolur) {
        var h = hedef();

        var son = (h.a.w || 80) * CFG.olcu * CFG.sonOlcuCarpani;
        var yer = document.createElement('img');
        yer.className = CLS;
        if (alanUid) {
          yer.setAttribute(ATTR, alanUid);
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
          izlemeyeElaveEt(yer, alanUid, rx, ry, sonAci);
          if (evvelkiSolur) {
            tekSoldur(yer, CFG.digerSolmaSaniye);
          } else {
            solmaPlanla(alanUid);
          }
        }

        if (!sessiz) sesCal(CFG.sesDus);
        resolve();
      }

      if (opts.oturmus) {
        qon(true, false);
        return;
      }

      var img = document.createElement('img');
      img.className = UCAN_CLS;
      if (alanUid) img.setAttribute(ATTR, alanUid);
      img.src = sekil;
      img.alt = '';
      img.draggable = false;
      img.style.cssText =
        'position:fixed;left:0;top:0;z-index:99999;pointer-events:none;' +
        'width:' + boyuk + 'px;height:' + boyuk + 'px;object-fit:contain;' +
        'will-change:transform;transform-origin:50% 50%;opacity:1;' +
        'transform:translate(' + (g.x - boyuk / 2) + 'px,' + (g.y - boyuk / 2) + 'px);';
      document.body.appendChild(img);

      sesCal(CFG.sesAt);

      var t0 = null;
      var dur = CFG.uçuşSaniye * 1000;
      var baslangicMs = (opts.baslangic || 0) * 1000;

      function kadr(ts) {
        if (t0 === null) t0 = ts - baslangicMs;
        var ms = ts - t0;
        var p = clamp(ms / dur, 0, 1);
        var e = easeOutQuad(p);
        var h = hedef();

        var cx = g.x + (h.x - g.x) * e;
        var cy = g.y + (h.y - g.y) * e;

        var s = ms / 1000;
        var k = clamp((s - CFG.kicilmeBaslama) / (CFG.kicilmeBitme - CFG.kicilmeBaslama), 0, 1);
        var scale = 1 - (1 - CFG.sonOlcuCarpani) * k;

        // fırlanma yolla eyni əyri ilə: 0° (dik) → sonAci (saat əqrəbi istiqamətində)
        var aci = sonAci * e;

        img.style.transform =
          'translate(' + (cx - boyuk / 2) + 'px,' + (cy - boyuk / 2) + 'px) ' +
          'rotate(' + aci + 'deg) scale(' + scale + ')';

        if (p < 1) {
          requestAnimationFrame(kadr);
        } else {
          var solurmu = !!img.__solur;
          if (img.parentNode) img.parentNode.removeChild(img);
          qon(false, solurmu);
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

    var itemRef = db.ref(db.rtdb, db.yol + '/' + uidStr + '/ciyelek/' + paketId);
    db.set(itemRef, {
      id: paketId,
      kimden: gonderenUid ? String(gonderenUid) : '',
      sekil: p.sekil,
      rx: p.rx,
      ry: p.ry,
      aci: p.aci,
      vaxt: db.serverTimestamp()
    }).catch(function (e) { console.warn('Çiyələk: bazaya yazılmadı', e); });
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
    if (yas >= CFG.omurSaniye && !son) return; // ən son atılan həmişə göstərilir

    var opt = { sekil: g.sekil, rx: g.rx, ry: g.ry, aci: g.aci };
    if (son && yas >= CFG.omurSaniye) opt.oturmus = true;
    else if (yas >= CFG.uçuşSaniye + 0.5) opt.oturmus = true;
    else opt.baslangic = yas;

    ciyelekGonder(g.kimden || uidStr, uidStr, opt);
  }

  function dinle() {
    db.onValue(db.ref(db.rtdb, '.info/serverTimeOffset'), function (s) { serverOfset = s.val() || 0; });
    db.onValue(db.ref(db.rtdb, db.yol), function (snap) {
      var data = snap.val() || {};
      var aktivUidler = {};

      Object.keys(data).forEach(function (uid) {
        var uNode = data[uid] || {};

        // Başqa oyunçu bu istifadəçiyə şəkil-üstü hədiyyə atıbsa, çiyələk tədricən solsun
        Object.keys(uNode).forEach(function (tip) {
          if (tip === 'ciyelek' || CFG.soldurmayanlar.indexOf(tip) >= 0) return;
          var tNode = uNode[tip];
          if (!tNode || typeof tNode !== 'object') return;
          var acarlar = tNode.vaxt ? ['tek_' + tNode.vaxt] : Object.keys(tNode);
          acarlar.forEach(function (k) {
            var ac = uid + '_' + tip + '_' + k;
            if (digerAcilanlar[ac]) return;
            digerAcilanlar[ac] = true;
            if (!ilkBazaOxundu) return;
            var obj = tNode.vaxt ? tNode : tNode[k];
            var yas = (obj && typeof obj.vaxt === 'number') ? (serverVaxt() - obj.vaxt) / 1000 : 0;
            if (yas < 6) {
              ciyelekSolsun(uid, CFG.digerSolmaSaniye);
              setTimeout(function () {
                if (db) db.remove(db.ref(db.rtdb, db.yol + '/' + uid + '/ciyelek')).catch(function () {});
              }, (CFG.digerSolmaSaniye + 1) * 1000);
            }
          });
        });

        var node = uNode.ciyelek;
        if (!node) return;
        aktivUidler[uid] = true;

        if (node.vaxt) {
          var tekAcar = uid + '_' + (node.id || node.vaxt);
          if (!goruldu[tekAcar]) {
            goruldu[tekAcar] = true;
            bazadanGoster(uid, node.id || node.vaxt, node, 0, true);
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
              (serverVaxt() - g.vaxt) / 1000 > CFG.omurSaniye) {
            db.remove(db.ref(db.rtdb, db.yol + '/' + uid + '/ciyelek/' + paketId)).catch(function () {});
            return;
          }

          if (goruldu[acar]) return;
          goruldu[acar] = true;
          bazadanGoster(uid, paketId, g, 0, paketId === sonId);
        });
      });

      ilkBazaOxundu = true;

      Object.keys(goruldu).forEach(function (acar) {
        var uid = acar.split('_')[0];
        if (!aktivUidler[uid]) {
          delete goruldu[acar];
          ciyelekSilDerhal(uid);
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
    console.warn('Çiyələk: Firebase sinxronu qoşulmadı', e);
  });

  CIYELEK.gonder = function (hedefOyuncu, opts) {
    var uid = hedefOyuncu && hedefOyuncu.uid ? String(hedefOyuncu.uid) : null;
    if (!uid) return Promise.resolve();
    var say = (opts && opts.say) || 1;
    var gonderenUid = (opts && opts.kimdenUid != null) ? opts.kimdenUid : menimUid();

    for (var i = 0; i < say; i++) {
      (function (n) {
        setTimeout(function () {
          var p = {
            sekil: tesaduficiIndex(),
            rx: rnd(CFG.yerMinX, CFG.yerMaxX),
            ry: rnd(CFG.yerMinY, CFG.yerMaxY),
            aci: rnd(CFG.sonAciMin, CFG.sonAciMax)   // hər atılanda yeni təsadüfi son bucaq
          };
          var paketId = Date.now() + '_' + n + '_' + Math.random().toString(36).slice(2, 6);
          if (!(opts && opts.yalnizLokal)) yaz(uid, gonderenUid, p, paketId);
          ciyelekGonder(gonderenUid || uid, uid, p);
        }, n * 400);
      })(i);
    }
    return Promise.resolve();
  };

  CIYELEK.goster = function (d) {
    if (!d || !d.alan) return Promise.resolve();
    return ciyelekGonder(d.gonderen || d.alan, d.alan, { sekil: d.sekil, rx: d.rx, ry: d.ry, aci: d.aci });
  };

  // Başqa şəkil-üstü hədiyyə (opus, pomidor, gül, meymun, qurbağa, begemot və s.) atılanda çiyələk solsun
  function solduranHediyyedir(h) {
    if (!h || h.id === 'ciyelek') return false;
    if (CFG.soldurmayanlar.indexOf(h.id) >= 0) return false;
    if (CFG.solduranlar.indexOf(h.id) >= 0) return true;
    return h.sekilUstu !== false;
  }

  function digeriniSar(h) {
    if (!h || h.__ciyelekSarilmis || typeof h.gonder !== 'function') return h;
    if (!solduranHediyyedir(h)) return h;
    var orig = h.gonder;
    h.gonder = function (hedefOyuncu) {
      if (hedefOyuncu && hedefOyuncu.uid) {
        var u = String(hedefOyuncu.uid);
        ciyelekSolsun(u, CFG.digerSolmaSaniye);
        if (db) {
          setTimeout(function () {
            db.remove(db.ref(db.rtdb, db.yol + '/' + u + '/ciyelek')).catch(function () {});
          }, (CFG.digerSolmaSaniye + 1) * 1000);
        }
      }
      return orig.apply(this, arguments);
    };
    h.__ciyelekSarilmis = true;
    return h;
  }

  function hamisiniSar() {
    (window.HediyyelerBaza || []).forEach(digeriniSar);
    if (window.Hediyyeler && typeof window.Hediyyeler === 'object') {
      Object.keys(window.Hediyyeler).forEach(function (k) { digeriniSar(window.Hediyyeler[k]); });
    }
  }

  function qeydiyyat() {
    hamisiniSar();
    if (typeof window.HediyyeElaveEt !== 'function') return false;

    var origElave = window.HediyyeElaveEt;
    if (!origElave.__ciyelekSarilmis) {
      var yeni = function (h) {
        digeriniSar(h);
        return origElave.apply(this, arguments);
      };
      yeni.__ciyelekSarilmis = true;
      window.HediyyeElaveEt = yeni;
    }

    window.HediyyeElaveEt(CIYELEK);
    return true;
  }

  if (!qeydiyyat()) {
    var deneme = 0;
    var iv = setInterval(function () {
      if (qeydiyyat() || ++deneme > 50) clearInterval(iv);
    }, 200);
  }
  setTimeout(hamisiniSar, 800);
  setTimeout(hamisiniSar, 2500);

  window.CIYELEK_HEDIYYE = CIYELEK;
  window.ciyelekGonder = ciyelekGonder;
  window.ciyelekSolsun = ciyelekSolsun;
})();
