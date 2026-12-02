/* pomidor.js — "Pomidor" hədiyyəsi (yer: js/oyun/hediyye/pomidor.js) — pomidor/begemot ilə eyni videodan-ölçülmüş mühərrik
   • Hədiyyələr pəncərəsində qeydiyyatdan keçir (window.HediyyeElaveEt + gonder())
   • Masadakı bütün oyunçulara Firebase ilə canlı görünür
   • Göndərənin fotosunun MƏRKƏZİNDƏN çıxır, düz xətlə alanın fotosundakı təsadüfi nöqtəyə uçur
   • Uçuş ~5.1 san, sürət easeOutQuad (əvvəl sürətli, sonra yavaşlayır); fırlanma və kiçilmə eyni əyri ilə gedir
   • Hər atılanda təsadüfi SON BUCAQ (0..360°) seçilir: dik vəziyyətdən başlayıb saat əqrəbi istiqamətində
     fırlana-fırlana məhz həmin bucağa gəlib oturur (uçuşda nə qədər fırlanırsa, qonanda da elə qalır)
   • Ölçü fotonun eninə görə hesablanır; PNG-nin şəffaf kənarları nəzərə alınır (görünən sahə ölçülür)
   • Düşəndə əzilir (pomidor_ezik.png). Çıxanda 0.62-dən böyüyür, uçuşda sabit, qonmağa yaxın (~88%-dən) 0.76 nisbətinə qədər kiçilir
   • Foto üzərində qonur, oyunçu ortaya çıxanda/yerinə qayıdanda onu izləyir
   • Oyunçu yer dəyişəndə və ya masadan çıxanda hamıda silinir
   • Çoxlu atılanda hamısı qalır, sonra tək-tək solur; SONUNCU atılan isə başqa hədiyyə atılana qədər qalır
   • Şəkil üzərinə düşən başqa hədiyyə (opus, gül, çiyələk, meymun, ördək, pinqvin, qurbağa, begamot və s.) atılanda Pomidor tədricən solur */
(function () {
  'use strict';

  var POM = {
    id: 'pomidor',
    ad: 'Pomidor',
    baha: 1,
    qiymet: 1,
    sira: 4,                              // pəncərədəki yeri (lazım olsa dəyiş)
    sekil: 'images/hediyye/pomidor.png',
    sekiller: ['images/hediyye/pomidor.png'],
    ezikSekil: 'images/hediyye/pomidor_ezik.png',
    ezikOlcek: 0.85,          // əzik şəklin görünən ölçüsü (uçuşdakı ölçüyə nisbətən)
    sesAt: 'sesler/tomato.mp3',                          // hədiyyə çıxanda
    sesDus: 'sesler/tomato_dusme.mp3',                        // hədiyyə yerinə oturanda

    // ---------- videodan ölçülən dəyərlər ----------
    ucusSaniye: 5.1,          // uçuş müddəti (göndərənin fotosundan alanın fotosuna)
    ucusUstu: 2,              // p = 1-(1-t)^2  → easeOutQuad (videodakı sürət əyrisi)
    sesUcusVaxt: 0.28,        // çıxış səsi (uçuşun başlanğıcından saniyə)
    sesQonmaVaxt: 5.23,       // oturma səsi (uçuşun başlanğıcından saniyə)

    ucusOlcuSahe: 0.122,      // uçuşdakı görünən sahə = bu × (foto eni)²   (videoda 4050px² / 182px² foto)
    sonOlcek: 0.76,            // qonanda uçuşdakı ölçüyə nisbətən (videoda ölçülüb)
    baslangicOlcek: 0.62,     // çıxanda başlanğıc ölçü
    popSaniye: 0.85,          // başlanğıc ölçüdən tam ölçüyə böyümə müddəti
    kicilmeBasla: 0.88,       // yolun neçə faizində (p) kiçilmə başlayır

    sonAciMin: 0, sonAciMax: 360,    // hər atılanda təsadüfi son bucaq (tam çevrə)

    yerMinX: 0.02, yerMaxX: 0.92,    // foto üzərində düşə biləcəyi sahə (fotonun eninə/hündürlüyünə nisbətən)
    yerMinY: 0.08, yerMaxY: 0.94,

    // Limit YOXDUR: çoxlu atılanda hamısı qalır.
    // Sonuncu qonandan kalmaSaniye sonra əvvəlkilər ən əvvəl atılandan başlayaraq TƏK-TƏK solur.
    // Ən son atılan solmur — yeni hədiyyə atılana qədər qalır.
    kalmaSaniye: 12,
    kohneSolmaSaniye: 1.8,   // hər birinin solma müddəti
    solmaUmumiMs: 4000,      // bütün yığının tam solması təxminən bu qədər çəkir
    omurSaniye: 30,          // bazada qeydin saxlanma müddəti (uçuş + kalma + solma-dan uzun olmalıdır)
    digerSolmaSaniye: 3.5,
    solduranlar: [
      'opus', 'gul', 'topaz', 'ciyelek', 'meymun', 'ordek', 'pinqvin', 'qurbaga', 'begamot',
      'yumurta', 'tort', 'urey', 'urek', 'tac', 'buz', 'alov', 'su'
    ],
    soldurmayanlar: ['klip', 'mahni', 'musiqi', 'ses', 'mesaj', 'gizli']
  };

  var CFG = POM;
  var CLS = 'hediyye-pomidor-qonmus';
  var UCAN_CLS = 'hediyye-pomidor-ucan';
  var ATTR = 'data-pomidor-uid';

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
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function rnd(a, b) { return a + Math.random() * (b - a); }

  function tesaduficiIndex() {
    var n = CFG.sekiller.length, i;
    if (n === 1) return 0;
    do { i = Math.floor(Math.random() * n); } while (i === sonSekil);
    sonSekil = i;
    return i;
  }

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

  /* ---------------- Şəklin ölçüsü: şəffaf kənarlar nəzərə alınır ----------------
     Görünən (alfa) sahə və görünən hissənin ağırlıq mərkəzi ölçülür.
     Beləliklə PNG-də boş kənar olsa belə, ölçü və yer videodakı kimi çıxır. */
  var olcuKesh = {};
  function sekilOlcu(src, cb) {
    var m = olcuKesh[src];
    if (m && m.hazir) { cb(m); return; }
    if (m) { m.gozle.push(cb); return; }
    m = olcuKesh[src] = { hazir: false, gozle: [cb] };

    function bitir(nw, nh, gx, gy, dolu) {
      m.nw = nw; m.nh = nh; m.gx = gx; m.gy = gy; m.dolu = dolu; m.hazir = true;
      var q = m.gozle; m.gozle = [];
      for (var i = 0; i < q.length; i++) {
        try { q[i](m); } catch (e) { console.warn('Pomidor:', e); }
      }
    }

    var im = new Image();
    im.onload = function () {
      var nw = im.naturalWidth || 100, nh = im.naturalHeight || 100;
      var gx = 0.5, gy = 0.5, dolu = 0.62;
      try {
        var sc = Math.min(1, 160 / Math.max(nw, nh));
        var cw = Math.max(1, Math.round(nw * sc)), ch = Math.max(1, Math.round(nh * sc));
        var cv = document.createElement('canvas');
        cv.width = cw; cv.height = ch;
        var cx = cv.getContext('2d');
        cx.drawImage(im, 0, 0, cw, ch);
        var px = cx.getImageData(0, 0, cw, ch).data;
        var n = 0, sx = 0, sy = 0;
        for (var y = 0; y < ch; y++) {
          for (var x = 0; x < cw; x++) {
            if (px[(y * cw + x) * 4 + 3] >= 90) { n++; sx += x + 0.5; sy += y + 0.5; }
          }
        }
        if (n > 20) { gx = sx / n / cw; gy = sy / n / ch; dolu = n / (cw * ch); }
      } catch (e) {}
      bitir(nw, nh, gx, gy, dolu);
    };
    im.onerror = function () { bitir(100, 100, 0.5, 0.5, 0.62); };
    im.src = src;
  }
  CFG.sekiller.concat([CFG.ezikSekil]).forEach(function (s) { sekilOlcu(s, function () {}); });
  var EZIK_SAHE = CFG.ucusOlcuSahe * CFG.ezikOlcek * CFG.ezikOlcek;

  // fotoEn-ə görə şəklin elementinin ölçü vuruğu (tam ölçüdə görünən sahə = ucusOlcuSahe × fotoEn²)
  function olcuK(m, fotoEn, sahe) {
    return Math.sqrt((sahe || CFG.ucusOlcuSahe) * fotoEn * fotoEn / (m.dolu * m.nw * m.nh));
  }

  // Elementi elə yerləşdirir ki, şəklin görünən mərkəzi (X,Y) nöqtəsində olsun; fırlanma/ölçü həmin mərkəz ətrafındadır
  function yerlestir(el, m, fotoEn, X, Y, aci, olcek, sahe) {
    var k = olcuK(m, fotoEn, sahe);
    var w = m.nw * k, h = m.nh * k;
    var gx = m.gx * w, gy = m.gy * h;
    el.style.width = w + 'px';
    el.style.height = h + 'px';
    el.style.transformOrigin = gx + 'px ' + gy + 'px';
    el.style.transform =
      'translate(' + (X - gx) + 'px,' + (Y - gy) + 'px) ' +
      'rotate(' + aci + 'deg) scale(' + olcek + ')';
  }

  // Videodakı ölçü əyrisi: çıxanda böyüyür, uçuşda sabit, qonmağa yaxın kiçilir
  function olcekHesabla(s, p) {
    var x = clamp(s / CFG.popSaniye, 0, 1);
    var pop = CFG.baslangicOlcek + (1 - CFG.baslangicOlcek) * (1 - (1 - x) * (1 - x));
    var k = clamp((p - CFG.kicilmeBasla) / (1 - CFG.kicilmeBasla), 0, 1);
    return pop * (1 - (1 - CFG.sonOlcek) * k);
  }

  /* ---------------- Avatar tapma ---------------- */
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

  /* ---------------- Qonmuş hədiyyələr fotonu izləyir ---------------- */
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
      item.el.style.visibility = 'visible';
      yerlestir(item.el, item.m, r.width,
        r.left + r.width * item.rx, r.top + r.height * item.ry, item.aci, 1, EZIK_SAHE);
    }
    if (qonmuslar.length > 0) {
      izleRaf = requestAnimationFrame(izleDongu);
    } else {
      izleRaf = 0;
    }
  }

  function izlemeyeElaveEt(el, uid, rx, ry, m, aci) {
    qonmuslar.push({ el: el, uid: String(uid), rx: rx, ry: ry, m: m, aci: aci });
    if (!izleRaf) izleRaf = requestAnimationFrame(izleDongu);
  }

  /* ---------------- Solma ---------------- */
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

  function pomidorSolsun(uid, saniye, sonuSaxla) {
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
      pomidorSolsun(s, CFG.kohneSolmaSaniye, true);
    }, CFG.kalmaSaniye * 1000);
  }

  function silDerhal(uid) {
    if (!uid) return;
    var s = String(uid);
    if (solmaPlanlari[s]) { clearTimeout(solmaPlanlari[s]); delete solmaPlanlari[s]; }
    var list = document.querySelectorAll('.' + CLS + '[' + ATTR + '="' + s + '"], .' + UCAN_CLS + '[' + ATTR + '="' + s + '"]');
    for (var i = 0; i < list.length; i++) {
      if (list[i].parentNode) list[i].parentNode.removeChild(list[i]);
    }
  }

  /* ---------------- Uçuş + qonma ----------------
     gonderen / alan : uid (string) və ya element
     opts.sekil      : şəkil indeksi (verilməsə təsadüfi)
     opts.rx, ry     : fotoda düşəcəyi yer (0..1), verilməsə təsadüfi
     opts.aci        : son bucaq (dərəcə), verilməsə 0..360 təsadüfi
     opts.baslangic  : uçuşun neçənci saniyəsindən başlasın (başqa oyunçuda gec görünəndə)
     opts.oturmus    : true olsa uçuşsuz, dərhal yerində görünür
     opts.sessiz     : true olsa səs çalınmır */
  function pomidorGonder(gonderen, alan, opts) {
    return new Promise(function (resolve) {
      opts = opts || {};
      var alanUid = (typeof alan === 'string') ? alan : null;
      var alanSon = (typeof alan === 'string') ? avatarTap(alan) : fotoOf(alan);
      var gonderenEl = (typeof gonderen === 'string') ? avatarTap(gonderen) : fotoOf(gonderen);

      if (!alanSon) return resolve();

      var sekilIdx = (opts.sekil != null) ? opts.sekil : tesaduficiIndex();
      var sekil = CFG.sekiller[sekilIdx] || CFG.sekil;

      sekilOlcu(sekil, function (m) {
        sekilOlcu(CFG.ezikSekil, function (me) { basla(m, me); });
      });

      function basla(m, me) {
        var UCUS = CFG.ucusSaniye;
        var baslangic = opts.baslangic || 0;

        var g = gonderenEl
          ? merkez(gonderenEl)
          : { x: innerWidth / 2, y: innerHeight * 0.65, w: 60, h: 60 };

        var rx = (opts.rx != null) ? opts.rx : rnd(CFG.yerMinX, CFG.yerMaxX);
        var ry = (opts.ry != null) ? opts.ry : rnd(CFG.yerMinY, CFG.yerMaxY);
        var sonAci = (opts.aci != null) ? opts.aci : rnd(CFG.sonAciMin, CFG.sonAciMax);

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

        function qon(evvelkiSolur) {
          var h = hedef();
          var yer = document.createElement('img');
          yer.className = CLS;
          if (alanUid) {
            yer.setAttribute(ATTR, alanUid);
            yer.setAttribute('data-yapisan-uid', alanUid);
          }
          yer.src = CFG.ezikSekil;
          yer.alt = '';
          yer.draggable = false;
          yer.style.cssText =
            'position:fixed;left:0;top:0;pointer-events:none;z-index:45;' +
            'max-width:none;max-height:none;margin:0;opacity:1;';
          yerlestir(yer, me, h.a.w, h.x, h.y, sonAci, 1, EZIK_SAHE);
          document.body.appendChild(yer);

          if (alanUid) {
            izlemeyeElaveEt(yer, alanUid, rx, ry, me, sonAci);
            if (evvelkiSolur) {
              tekSoldur(yer, CFG.digerSolmaSaniye);
            } else {
              solmaPlanla(alanUid);
            }
            if (window.SekilHediyyeSolsun) {
              document.querySelectorAll('[data-yapisan-uid="' + String(alanUid) + '"]:not(.' + CLS + ')').forEach(function (el, idx) {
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
          qon(false);
          return;
        }

        var img = document.createElement('img');
        img.className = UCAN_CLS;
        if (alanUid) img.setAttribute(ATTR, alanUid);
        img.src = sekil;
        img.alt = '';
        img.draggable = false;
        img.style.cssText =
          'position:fixed;left:0;top:0;z-index:99999;pointer-events:none;user-select:none;' +
          '-webkit-user-select:none;will-change:transform;max-width:none;max-height:none;margin:0;opacity:0;' +
          'filter:drop-shadow(0 2px 3px rgba(0,0,0,.35));';
        document.body.appendChild(img);

        if (!opts.sessiz) {
          if (CFG.sesUcusVaxt >= baslangic) {
            setTimeout(function () { sesCal(CFG.sesAt); }, (CFG.sesUcusVaxt - baslangic) * 1000);
          }
          if (CFG.sesQonmaVaxt >= baslangic) {
            setTimeout(function () { sesCal(CFG.sesDus); }, (CFG.sesQonmaVaxt - baslangic) * 1000);
          }
        }

        var t0 = null, acildi = false;

        function kadr(ts) {
          if (t0 === null) t0 = ts - baslangic * 1000;
          var s = (ts - t0) / 1000;
          var tau = clamp(s / UCUS, 0, 1);
          // videodakı sürət əyrisi: easeOutQuad (əvvəl sürətli, sonda yavaşlayır)
          var p = 1 - Math.pow(1 - tau, CFG.ucusUstu);
          var h = hedef();

          // göndərənin fotosunun mərkəzindən → düşəcəyi nöqtəyə DÜZ XƏTT
          var x = g.x + (h.x - g.x) * p;
          var y = g.y + (h.y - g.y) * p;

          // fırlanma yolla eyni əyri ilə: 0° (dik) → sonAci; ölçü: böyüyür → sabit → kiçilir
          if (!acildi) {
            acildi = true;
            if (!img.__solur) img.style.opacity = '1';
          }
          yerlestir(img, m, h.a.w, x, y, sonAci * p, olcekHesabla(s, p));

          if (tau < 1) {
            requestAnimationFrame(kadr);
          } else {
            var solurmu = !!img.__solur;
            if (img.parentNode) img.parentNode.removeChild(img);
            qon(solurmu);
          }
        }

        requestAnimationFrame(kadr);
      }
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
      sekil: p.sekil || 0,
      rx: p.rx,
      ry: p.ry,
      aci: p.aci,
      vaxt: db.serverTimestamp()
    }).catch(function (e) { console.warn('Pomidor: bazaya yazılmadı', e); });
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
    else if (yas >= CFG.ucusSaniye + 0.5) opt.oturmus = true;
    else opt.baslangic = yas;

    pomidorGonder(g.kimden || uidStr, uidStr, opt);
  }

  function dinle() {
    db.onValue(db.ref(db.rtdb, '.info/serverTimeOffset'), function (s) { serverOfset = s.val() || 0; });
    db.onValue(db.ref(db.rtdb, db.yol), function (snap) {
      var data = snap.val() || {};
      var aktivUidler = {};

      Object.keys(data).forEach(function (uid) {
        var uNode = data[uid] || {};

        // Başqa oyunçu bu istifadəçiyə şəkil-üstü hədiyyə atıbsa, Pomidor tədricən solsun
        Object.keys(uNode).forEach(function (tip) {
          if (tip === 'pomidor' || CFG.soldurmayanlar.indexOf(tip) >= 0) return;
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
              pomidorSolsun(uid, CFG.digerSolmaSaniye);
              setTimeout(function () {
                if (db) db.remove(db.ref(db.rtdb, db.yol + '/' + uid + '/pomidor')).catch(function () {});
              }, (CFG.digerSolmaSaniye + 1) * 1000);
            }
          });
        });

        var node = uNode.pomidor;
        if (!node) return;
        aktivUidler[uid] = true;

        // köhnə tək-qeyd formatı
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
            db.remove(db.ref(db.rtdb, db.yol + '/' + uid + '/pomidor/' + paketId)).catch(function () {});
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
          silDerhal(uid);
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
    console.warn('Pomidor: Firebase sinxronu qoşulmadı', e);
  });

  // ---------------- Hədiyyələr pəncərəsi bunu çağırır ----------------
  POM.gonder = function (hedefOyuncu, opts) {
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
          pomidorGonder(gonderenUid || uid, uid, p);
        }, n * 400);
      })(i);
    }
    return Promise.resolve();
  };

  POM.goster = function (d) {
    if (!d || !d.alan) return Promise.resolve();
    return pomidorGonder(d.gonderen || d.alan, d.alan, { sekil: d.sekil, rx: d.rx, ry: d.ry, aci: d.aci, baslangic: d.baslangic, sessiz: d.sessiz });
  };

  // Başqa şəkil-üstü hədiyyə (opus, gül, topaz, çiyələk, meymun, ördək, pinqvin, qurbağa, begamot və s.) atılanda Pomidor solsun
  function solduranHediyyedir(h) {
    if (!h || h.id === 'pomidor') return false;
    if (CFG.soldurmayanlar.indexOf(h.id) >= 0) return false;
    if (CFG.solduranlar.indexOf(h.id) >= 0) return true;
    return h.sekilUstu !== false;
  }

  function digeriniSar(h) {
    if (!h || h.__pomidorSarilmis || typeof h.gonder !== 'function') return h;
    if (!solduranHediyyedir(h)) return h;
    var orig = h.gonder;
    h.gonder = function (hedefOyuncu) {
      if (hedefOyuncu && hedefOyuncu.uid) {
        var u = String(hedefOyuncu.uid);
        pomidorSolsun(u, CFG.digerSolmaSaniye);
        if (db) {
          setTimeout(function () {
            db.remove(db.ref(db.rtdb, db.yol + '/' + u + '/pomidor')).catch(function () {});
          }, (CFG.digerSolmaSaniye + 1) * 1000);
        }
      }
      return orig.apply(this, arguments);
    };
    h.__pomidorSarilmis = true;
    return h;
  }

  function hamisiniSar() {
    (window.HediyyelerBaza || []).forEach(digeriniSar);
    if (window.Hediyyeler && typeof window.Hediyyeler === 'object') {
      Object.keys(window.Hediyyeler).forEach(function (k) { digeriniSar(window.Hediyyeler[k]); });
    }
  }

  // Hədiyyələr kataloquna qoş və əlavə et (sonradan yüklənən hədiyyələri də tutur)
  function qeydiyyat() {
    hamisiniSar();
    if (typeof window.HediyyeElaveEt !== 'function') return false;

    var origElave = window.HediyyeElaveEt;
    if (!origElave.__pomidorSarilmis) {
      var yeni = function (h) {
        digeriniSar(h);
        return origElave.apply(this, arguments);
      };
      yeni.__pomidorSarilmis = true;
      window.HediyyeElaveEt = yeni;
    }

    window.HediyyeElaveEt(POM);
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

  window.POM_HEDIYYE = POM;
  window.pomidorGonder = pomidorGonder;
  window.pomidorSolsun = pomidorSolsun;
})();
