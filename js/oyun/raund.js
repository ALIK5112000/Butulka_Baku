import { rtdb, fsdb } from "../core/firebase.js";
import { MASA_NOMRESI, YER_XY } from "../core/config.js";
import { cariOyuncu } from "./yardimci.js";
import { ref, onValue, set, runTransaction, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js";
import { doc, runTransaction as fsRunTransaction } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const cari = cariOyuncu();
if (cari && cari.docId) {
  const B = `masalar/${MASA_NOMRESI}`;
  // ---- Zamanlar (ms). Sürəti buradan tənzimlə ----
  const GOZLE = 8000, SPIN = 5000, ARA = 2200;
  const HOLD = 2200;           // ikisi də seçəndən sonra ortada qalma müddəti
  const UCUS = 950;            // cütün ortaya uçma müddəti
  const QAYIT = 600;           // yerinə qayıtma müddəti
  const CUT = 9000 + UCUS;     // 9 san sayğac + uçuş
  const GRACE = 20000;         // oyunçu masada yoxdursa, öpüş sayğacı bu müddətdən sonra silinir
  const EASE = "cubic-bezier(.25,.46,.45,.94)"; // orijinaldakı kimi: sürətli başlayır, yavaş dayanır
  const $ = (id) => document.getElementById(id);
  const butulka = $("butulka"), masa = $("masa");
  const OPAC = ", opacity .9s";
  let yerler = {}, raund = null, opus = {}, offset = 0, hazir = 0;
  let bucaq = 0, spinAktiv = false, ortada = false, ortaIdx = null, secildi = 0, sesBas = 0;
  let benYer = null;           // mənim son oturduğum yer (yer dəyişəni tapmaq üçün)
  const indi = () => Date.now() + offset;
  const temiz = (v) => { const o = {}; Object.entries(v || {}).forEach(([k, x]) => { if (x) o[k] = x; }); return o; };
  const rnd = (a) => a[Math.floor(Math.random() * a.length)];
  const num = (v) => Number(v) || 0;
  // Ortadakı mərhələnin bitmə vaxtı (sp.t-dən ms): ikisi də seçibsə tez bitir
  const cutSon = (r) => (r && r.spin && r.bt) ? Math.min(SPIN + CUT, r.bt - r.spin.t + HOLD) : SPIN + CUT;
  const bitisYaz = () => runTransaction(ref(rtdb, B + "/raund/bt"), (c) => c ? undefined : serverTimestamp()).catch(() => {});

  // Növbə səsi (brauzer icazəsi üçün ilk toxunuşda "hazırlanır")
  const novbeSes = new Audio("sesler/novbe.mp3");
  novbeSes.preload = "auto";
  document.addEventListener("pointerdown", () => {
    novbeSes.muted = true;
    novbeSes.play().then(() => { novbeSes.pause(); novbeSes.currentTime = 0; novbeSes.muted = false; }).catch(() => { novbeSes.muted = false; });
  }, { once: true });

  // Öz yerim dəyişibsə (başqa yerə keçib) öz öpüş sayğacımı sıfırla.
  // Qısa müddət çıxıb eyni yerə qayıdanda benYer dəyişmir, sayğac qalır.
  function menimYer() {
    const k = Object.keys(yerler).find((i) => yerler[i].uid === cari.docId);
    if (k === undefined) return;
    const n = +k;
    if (benYer !== null && benYer !== n) set(ref(rtdb, B + "/opus/" + cari.docId), null).catch(() => {});
    benYer = n;
  }

  onValue(ref(rtdb, ".info/serverTimeOffset"), (s) => { offset = s.val() || 0; });
  onValue(ref(rtdb, B + "/oturacaqlar"), (s) => { yerler = temiz(s.val()); hazir |= 1; menimYer(); });
  onValue(ref(rtdb, B + "/raund"), (s) => { raund = s.val(); hazir |= 2; });
  onValue(ref(rtdb, B + "/opus"), (s) => { opus = s.val() || {}; });

  // 30 günlük freeze_kisses yoxlanışı ilə Firestore-da kisses xalını artır
  // (DİQQƏT: şüşə öpüşü üçün artıq çağırılmır; RTDB opus sayğacı profil faylındakı dinləyici ilə Firestore-a yazılır)
  async function firestoreOpusArtir(uid, delta = 1) {
    if (!uid || !delta || delta <= 0) return;
    const uRef = doc(fsdb, "users", uid);
    try {
      await fsRunTransaction(fsdb, async (tx) => {
        const snap = await tx.get(uRef);
        if (!snap.exists()) return;
        const d = snap.data() || {};
        const now = indi();
        const fUntil = num(d.freeze_kisses);
        const curKisses = num(d.kisses);
        const savedKisses = num(d.saved_kisses);

        if (fUntil > now) {
          if (curKisses !== 0) tx.update(uRef, { kisses: 0 });
          return;
        }
        if (fUntil > 0 && fUntil <= now) {
          tx.update(uRef, {
            kisses: savedKisses + delta,
            freeze_kisses: 0,
            saved_kisses: 0
          });
          return;
        }
        tx.update(uRef, { kisses: curKisses + delta });
      });
    } catch (e) {
      console.error("Firestore kisses artım xətası:", e);
    }
  }

  const OK = 'stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"';
  const OXU = "M41.04 12.3Q49.62 5.28 59.72 13.14M59.72 10.74L59.72 13.14L57.32 13.14";
  const OXA = "M58.7 29.96Q50.55 36.67 40.2 29.03M42.6 29.03L40.2 29.03L40.2 31.43";
  const DODAQ = '<svg viewBox="-2 -2 104 64" style="width:3.85vw;height:2.4vw;display:block"><path d="M1 29C8 18 22 4 33 4C40 4 45 6 50 8C55 6 60 4 67 4C78 4 92 18 99 28C90 46 70 59 50 59C30 59 10 46 1 29Z" fill="#d94a2b" stroke="#fff" stroke-width="2.4" stroke-linejoin="round"/><path d="M25 29Q50 23.5 75 29Q50 37 25 29Z" fill="#fff"/></svg>';
  const IKS = '<svg viewBox="0 0 20 20" style="width:2.4vw;height:2.4vw;display:block"><path d="M3.2 3.2L16.8 16.8M16.8 3.2L3.2 16.8" stroke="#fff" stroke-width="3.2" stroke-linecap="round" fill="none"/></svg>';
  masa.insertAdjacentHTML("beforeend",
    '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>' +
    '<filter id="kissRough" x="-8%" y="-8%" width="116%" height="116%">' +
    '<feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="4" result="n"/>' +
    '<feDisplacementMap in="SourceGraphic" in2="n" scale="4" xChannelSelector="R" yChannelSelector="G" result="d"/>' +
    '<feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  6 0 0 0 -1.5" result="m"/>' +
    '<feComposite in="d" in2="m" operator="in"/></filter></defs></svg>');
  masa.insertAdjacentHTML("beforeend",
    '<div id="oxlar"><svg viewBox="0 0 100 42">' +
    '<g id="oxU"><path class="ow" d="' + OXU + '"/><path class="oc" d="' + OXU + '"/></g>' +
    '<g id="oxA"><path class="ow" d="' + OXA + '"/><path class="oc" d="' + OXA + '"/></g></svg>' +
    '<div id="bdU" class="bd"></div><div id="bdA" class="bd"></div></div>' +
    '<style>' +
    '#masa #novbeYazi{display:none!important}' +
    '#masa #novbeYan,#masa #firlatYazi{position:absolute;display:none;align-items:center;justify-content:center;gap:1vw;z-index:6;pointer-events:none;color:#fff;font:500 3vw/1.15 Roboto,Arial,sans-serif;text-shadow:0 .2vw .6vw rgba(0,0,0,.7);width:auto;height:auto;margin:0;white-space:nowrap}' +
    '#masa #novbeYan svg,#masa #firlatYazi svg{width:6vw;height:3.6vw;flex:none;display:block;position:static;transform-origin:50% 50%}' +
    '#masa #firlatYazi{left:50vw!important;top:84vw!important;right:auto!important;bottom:auto!important;flex-direction:column!important;text-align:center;transform:translate(-50%,-50%)!important}' +
    '#masa #firlatYazi svg{transform:rotate(90deg)}' +
    // DÜZƏLİŞ: ortadakı yazı/effekt qatları oturacaq şəkillərinə toxunuşu tutmasın
    '#masa #gozleYazi,#masa #sayac,#masa #sizinSecim,#masa #araYazi,#masa #oxlar,#masa #oxlar *,#masa #dugmeler{pointer-events:none!important}' +
    '#masa #dugmeler button{pointer-events:auto!important}' +
    '</style>' +
    `<div id="novbeYazi"></div>` +
    `<div id="novbeYan"><svg id="novbeOk" viewBox="0 0 40 24"><path d="M38 12C26 8 18 16 4 12M12 4L3 12L12 20" ${OK}/></svg><div id="novbeMetn">Butulkanı<br>fırladır</div></div>` +
    `<div id="firlatYazi"><svg viewBox="0 0 40 24"><path d="M38 12C26 8 18 16 4 12M12 4L3 12L12 20" ${OK}/></svg><div>Butulkanı<br>fırlat</div></div>` +
    '<div id="butulkaDokun"></div><div id="araYazi">Növbəti fırlanmanı<br>gözləyirlər</div>');

  const yz = (el, v) => { v = String(v); if (el._v !== v) { el._v = v; el.textContent = v; } };
  function ox(pid, bid, v) {
    const p = $(pid), b = $(bid);
    const key = v || ""; if (p._k === key) return; p._k = key;
    if (!v) { p.style.display = "none"; b.style.display = "none"; return; }
    p.style.display = "";
    p.querySelector(".oc").setAttribute("stroke", v === "op" ? "#9bcc34" : "#e03d1c");
    b.style.display = "flex"; b.className = "bd " + v;
    b.innerHTML = v === "op" ? DODAQ : IKS;
  }

  const DUDAQ = '<svg viewBox="0 0 100 88" style="transform:rotate(-6deg)"><g filter="url(#kissRough)"><path d="M4 48C14 28 30 16 42 24C46 27 48 29 50 29C52 29 54 27 58 24C70 16 86 28 96 48C84 72 66 82 50 82C34 82 16 72 4 48Z" fill="#ec4a2c"/><path d="M8 49C28 40 40 46 50 47C60 46 72 40 92 49" fill="none" stroke="#7a1a0c" stroke-opacity=".75" stroke-width="2.6" stroke-linecap="round"/></g></svg>';
  function nishan(foto, n) {
    let b = foto.querySelector(".opus");
    if (!b && !n) return;
    if (b && b._n === n) return;
    if (n && !b) { foto.insertAdjacentHTML("beforeend", '<span class="opus">' + DUDAQ + "<b></b></span>"); b = foto.querySelector(".opus"); }
    if (b) { b._n = n; b.style.display = n ? "flex" : "none"; b.querySelector("b").textContent = n; }
  }

  function yarat() {
    const d = document.createElement("div"); d.className = "orta";
    d.innerHTML = '<div class="foto"></div><div class="ad"></div>';
    masa.appendChild(d); return d;
  }
  const oQ = yarat(), oO = yarat();
  const MQ = [38.3, 61], MO = [61.7, 61];
  const gizle = (i, b) => { const e = document.querySelector(".yer-" + i); if (e) e.classList.toggle("gizli", b); };

  function gotur(d, i, m) {
    const y = yerler[i] || {};
    d.querySelector(".foto").style.backgroundImage = y.sekil ? `url("${y.sekil}")` : "";
    d.querySelector(".ad").textContent = y.ad || "";
    const [x, z] = YER_XY[i];
    d.style.transition = "none"; d.style.left = x + "vw"; d.style.top = z + "vw";
    d.classList.add("goster"); gizle(i, true); void d.offsetWidth;
    d.style.transition = `left ${UCUS}ms ${EASE}, top ${UCUS}ms ${EASE}`;
    d.style.left = m[0] + "vw"; d.style.top = m[1] + "vw";
  }
  function geri(d, i) {
    const [x, z] = YER_XY[i];
    d.style.transition = `left ${QAYIT}ms ${EASE}, top ${QAYIT}ms ${EASE}`;
    d.style.left = x + "vw"; d.style.top = z + "vw";
    setTimeout(() => { gizle(i, false); d.style.transition = "none"; d.classList.remove("goster"); }, QAYIT);
  }

  function kadr() {
    if (hazir < 3 || document.hidden) return;
    const ben = cari.docId;
    const idx = Object.keys(yerler).map(Number);
    const qiz = idx.filter((i) => yerler[i].cins === "q").length;
    const gozle = !qiz || idx.length - qiz === 0;
    const yazi = $("gozleYazi");
    yazi.style.display = gozle ? "block" : "none";
    const yt = "Oyuna başlamaq üçün<br>" + (!qiz ? "qızları" : "oğlanları") + " gözləyirik";
    if (yazi._t !== yt) { yazi._t = yt; yazi.innerHTML = yt; }

    const sp = raund && raund.spin;
    const spOK = raund && yerler[raund.sp] && yerler[raund.sp].uid === raund.spu;
    const cutOK = sp && yerler[sp.q] && yerler[sp.o] && yerler[sp.q].uid === sp.qu && yerler[sp.o].uid === sp.ou;
    const t = sp ? indi() - sp.t : -1;
    const faza = gozle || !spOK ? "yox" : !sp ? "gozle" : !cutOK ? "yox"
      : t < SPIN ? "spin" : t < cutSon(raund) ? "cut" : "ara";
    const cut = faza === "cut";
    $("araYazi").style.display = faza === "ara" ? "block" : "none";

    // DÜZƏLİŞ: spin / cut fazasından çıxanda bayraq sıfırlanır (sp.t dəyişsə də animasiya təkrar başlamır)
    if (faza !== "spin" && faza !== "cut") spinAktiv = false;

    if (faza === "spin" && !spinAktiv) {
      spinAktiv = true;
      const [x, y] = YER_XY[sp.hedef];
      const a = Math.atan2(x - 50, -(y - 61.6)) * 180 / Math.PI;
      bucaq += 1800 + ((((a - bucaq) % 360) + 360) % 360);
      // DÜZƏLİŞ: gec qoşulan telefon da qalan vaxta sığdırır, hamı eyni anda bitirir
      const qalan = Math.max(800, SPIN - Math.max(0, t));
      butulka.style.transition = `transform ${qalan}ms cubic-bezier(.12,.55,.12,1)` + OPAC;
      butulka.style.transform = `translate(-50%,-50%) rotate(${bucaq}deg)`;
    } else if ((faza === "gozle" || faza === "yox" || faza === "ara") && bucaq !== 0) {
      bucaq = 0;
      butulka.style.transition = "transform .6s" + OPAC;
      butulka.style.transform = "translate(-50%,-50%) rotate(0deg)";
    }
    const opN = cut ? 0 : 1; if (butulka._op !== opN) { butulka._op = opN; butulka.style.opacity = opN; }

    const sol = sp && yerler[sp.q] ? YER_XY[sp.q][0] <= YER_XY[sp.o][0] : true;

    if (cut && !ortada) {
      ortada = true; ortaIdx = { q: sp.q, o: sp.o };
      gotur(oQ, sp.q, sol ? MQ : MO); gotur(oO, sp.o, sol ? MO : MQ);
      setTimeout(() => {
        if (bucaq !== 0) { butulka.style.transition = "opacity .9s"; butulka.style.transform = "translate(-50%,-50%) rotate(0deg)"; bucaq = 0; }
      }, 1100);
    }
    if (!cut && ortada) {
      ortada = false; const z = ortaIdx;
      geri(oQ, z.q); geri(oO, z.o);
    }

    const menFirlat = faza === "gozle" && raund.spu === ben;
    if (menFirlat && raund.bas !== sesBas) {
      sesBas = raund.bas;
      novbeSes.currentTime = 0;
      novbeSes.play().catch(() => {});
    }
    $("firlatYazi").style.display = menFirlat ? "flex" : "none";
    $("butulkaDokun").style.display = menFirlat ? "block" : "none";
    // DÜZƏLİŞ: butulka yalnız mənim növbəmdə toxunuşu qəbul edir, qalan vaxt oturacaqlara mane olmur
    const bPE = menFirlat ? "auto" : "none";
    if (butulka._pe !== bPE) { butulka._pe = bPE; butulka.style.pointerEvents = bPE; }

    const ny = $("novbeYan");
    if (faza === "gozle" && !menFirlat) {
      const [sx, sy] = YER_XY[raund.sp];
      const sol = sx < 25, sag = sx > 75;
      let X, Y, tf, fd, ta, ax, ay;
      if (sol || sag) {
        const kunc = sy < 40 || sy > 85;
        Y = kunc ? (sy < 40 ? 42 : 88) : sy;
        X = sol ? 25 : 75;
        tf = sol ? "translate(0,-50%)" : "translate(-100%,-50%)";
        fd = sol ? "row" : "row-reverse"; ta = sol ? "left" : "right";
        ax = sol ? X + 3 : X - 3; ay = Y;
      } else {
        const alt = sy > 60;
        X = sx; Y = alt ? 82 : 45;
        tf = "translate(-50%,-50%)"; fd = alt ? "column-reverse" : "column"; ta = "center";
        ax = X; ay = alt ? Y + 4.8 : Y - 4.8;
      }
      const ang = Math.atan2(sy - ay, sx - ax) * 180 / Math.PI;
      $("novbeOk").style.transform = `rotate(${ang - 180}deg)`;
      ny.style.left = X + "vw"; ny.style.top = Y + "vw";
      ny.style.transform = tf; ny.style.flexDirection = fd; ny.style.textAlign = ta;
      ny.style.display = "flex";
    } else ny.style.display = "none";

    const sec = (cut && raund.sec) || {};
    const sayDa = cut && t >= SPIN + UCUS;
    $("sayac").style.display = sayDa ? "block" : "none";
    $("sizinSecim").style.display = cut ? "block" : "none";
    $("oxlar").style.display = sayDa ? "block" : "none";
    let goster = false;
    if (cut) {
      if (sayDa) yz($("sayac"), Math.ceil((SPIN + CUT - t) / 1000));
      const sq = sec[sp.qu], so = sec[sp.ou];
      const oynayan = ben === sp.qu || ben === sp.ou;
      let metn;
      if (sq && so) metn = "";
      else if (sq || so) metn = "öpüşə\nöpüşlə cavab verəcək?";
      else if (oynayan) metn = "Sənin\nseçimin";
      else metn = "Onlar öpəcəklər\nya yox?";
      let lim = 0;
      for (const k in yerler) {
        const i = +k; if (i === sp.q || i === sp.o || !YER_XY[i]) continue;
        const [px, py] = YER_XY[i];
        if (py < 46 && Math.abs(px - 50) < 30) lim = Math.max(lim, py + 11.6);
      }
      const iki = metn.indexOf("\n") >= 0 && 45.3 - lim >= 8.8;
      const mt = iki ? metn : metn.replace("\n", " ");
      yz($("sizinSecim"), mt);
      const tp = (45.3 - (iki ? 8.7 : 4.4)) + "vw", szEl = $("sizinSecim");
      if (szEl._tp !== tp) { szEl._tp = tp; szEl.style.top = tp; }
      if (sq && so) $("sayac").style.display = "none";
      goster = sayDa && oynayan && !sec[ben] && secildi !== sp.t;
      ox("oxU", "bdU", sol ? sq : so);
      ox("oxA", "bdA", sol ? so : sq);
      nishan(oQ.querySelector(".foto"), opus[sp.qu] || 0);
      nishan(oO.querySelector(".foto"), opus[sp.ou] || 0);
    }
    $("dugmeler").style.display = goster ? "block" : "none";

    for (let i = 0; i < 12; i++) {
      const e = document.querySelector(".yer-" + i + " .foto"); if (!e) continue;
      nishan(e, yerler[i] ? opus[yerler[i].uid] || 0 : 0);
    }
  }
  setInterval(kadr, 100);

  function secimYaz(n) {
    const s = raund && raund.spin; if (!s) return;
    secildi = s.t;
    const o = cari.docId === s.qu ? s.ou : s.qu;
    set(ref(rtdb, B + "/raund/sec/" + cari.docId), n);
    if (raund.sec && raund.sec[o]) bitisYaz();
    if (n === "op") {
      // yalnız RTDB sayğacı artırılır; Firestore "kisses" xalını profil faylındakı dinləyici yazır (təkrar saymasın deyə)
      runTransaction(ref(rtdb, B + "/opus/" + o), (v) => (v || 0) + 1);
    }
  }
  $("btnOp").onclick = () => secimYaz("op");
  $("btnImtina").onclick = () => secimYaz("yox");

  function firlatYaz(spIdx) {
    const s = yerler[spIdx]; if (!s) return;
    const q = s.cins === "q";
    const ad = Object.keys(yerler).map(Number).filter((i) => i !== spIdx && (yerler[i].cins === "q") !== q);
    if (!ad.length) return;
    const h = rnd(ad), qi = q ? spIdx : h, oi = q ? h : spIdx;
    runTransaction(ref(rtdb, B + "/raund/spin"), (cur) => cur ? undefined : {
      q: qi, o: oi, qu: yerler[qi].uid, ou: yerler[oi].uid, hedef: h, t: serverTimestamp()
    });
  }
  const toxun = () => { if (raund && !raund.spin && raund.spu === cari.docId) firlatYaz(raund.sp); };
  $("butulkaDokun").onclick = toxun;
  butulka.onclick = toxun;

  const sonYer = {}, yoxdan = {};
  function opusTemizle(idx) {
    const indiki = Date.now(), var_ = {};
    idx.forEach((i) => { var_[yerler[i].uid] = i; });
    for (const u in var_) {
      if (sonYer[u] !== undefined && sonYer[u] !== var_[u] && opus[u]) set(ref(rtdb, B + "/opus/" + u), null).catch(() => {});
      sonYer[u] = var_[u]; delete yoxdan[u];
    }
    for (const u in opus) {
      if (var_[u] !== undefined) continue;
      if (!yoxdan[u]) yoxdan[u] = indiki;
      else if (indiki - yoxdan[u] > GRACE) {
        set(ref(rtdb, B + "/opus/" + u), null).catch(() => {});
        delete yoxdan[u]; delete sonYer[u];
      }
    }
  }

  setInterval(() => {
    if (hazir < 3) return;
    const idx = Object.keys(yerler).map(Number).sort((a, b) => a - b);
    if (!idx.length || yerler[idx[0]].uid !== cari.docId) return;
    opusTemizle(idx);
    const qiz = idx.filter((i) => yerler[i].cins === "q").length;
    if (!qiz || idx.length - qiz === 0) { if (raund) set(ref(rtdb, B + "/raund"), null); return; }

    const sp = raund && raund.spin;
    const spOK = raund && yerler[raund.sp] && yerler[raund.sp].uid === raund.spu;
    const cutOK = !sp || (yerler[sp.q] && yerler[sp.o] && yerler[sp.q].uid === sp.qu && yerler[sp.o].uid === sp.ou);
    if (sp && raund.sec && raund.sec[sp.qu] && raund.sec[sp.ou] && !raund.bt) bitisYaz();
    const bitdi = sp && indi() - sp.t > cutSon(raund) + ARA;
    if (!raund || !spOK || !cutOK || bitdi) {
      const prev = raund && raund.sp !== undefined ? raund.sp : -1;
      const n = idx.find((i) => i > prev);
      const sira = n === undefined ? idx[0] : n;
      set(ref(rtdb, B + "/raund"), { sp: sira, spu: yerler[sira].uid, bas: serverTimestamp() });
      return;
    }
    if (!sp && indi() - raund.bas > GOZLE) firlatYaz(raund.sp);
  }, 1000);
  }
