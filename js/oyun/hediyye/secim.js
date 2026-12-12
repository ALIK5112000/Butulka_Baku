// js/oyun/hediyye/secim.js
// Çoxlu oyunçu seçib hamısına birdən hədiyyə göndərmə rejimi
(function () {
    if (window.HediyyeSecim) return;

    // Masadakı oyunçu elementlərinin selektoru.
    // Butulka fırlananda ortaya çıxan oyunçuların da öz elementi varsa, bura əlavə et.
    const SELEKTORLAR = ['#masa .yer.dolu'];

    let aktiv = false;
    let timer = null;
    const secilmisler = new Map(); // uid -> oyunçu məlumatı
    const overlaylar = new Map();  // uid -> overlay div

    function menimUidTap() {
        try {
            if (typeof window.cariOyuncu === 'function') {
                const u = window.cariOyuncu();
                if (u && u.docId) return String(u.docId);
            }
        } catch (e) {}
        try {
            const c = JSON.parse(localStorage.getItem('currentUser'));
            return c && c.docId ? String(c.docId) : null;
        } catch (e) {
            return null;
        }
    }

    function uidAl(el) {
        const o = el._oyuncu;
        const d = el.dataset || {};
        const u = d.uid || d.docId || (o && (o.uid || o.docId)) || null;
        return u ? String(u) : null;
    }

    function melumatAl(el, uid) {
        const o = el._oyuncu;
        if (o && o.uid) return o;
        const adEl = el.querySelector ? el.querySelector('.ad') : null;
        const ad = (o && (o.ad || o.name || o.username)) || (adEl && adEl.textContent) || 'Oyunçu';
        return Object.assign({}, o || {}, { uid, ad });
    }

    // Cins sahəsi: oyunçu obyektində hansı ad işlənirsə (cins/gender/jins/pol) onu tapır
    function cinsiTap(info, el) {
        const d = (el && el.dataset) || {};
        const raw = (info && (info.cins ?? info.gender ?? info.jins ?? info.pol ?? info.sex)) ??
            d.cins ?? d.gender ?? d.jins ?? d.pol ?? '';
        const v = String(raw).trim().toLowerCase();
        if (!v) return null;
        if (['qiz', 'qız', 'qadin', 'qadın', 'f', 'female', 'woman', 'girl'].includes(v)) return 'qiz';
        if (['oglan', 'oğlan', 'kisi', 'kişi', 'm', 'male', 'man', 'boy'].includes(v)) return 'oglan';
        return null;
    }

    function oyuncular() {
        const menim = menimUidTap();
        const netice = [];
        const gorulen = new Set();
        document.querySelectorAll(SELEKTORLAR.join(',')).forEach((el) => {
            const uid = uidAl(el);
            if (!uid || gorulen.has(uid)) return;
            gorulen.add(uid);
            const hedef = el.querySelector('.foto') || el.querySelector('img') || el;
            const info = melumatAl(el, uid);
            netice.push({
                uid, el, hedef, info,
                cins: cinsiTap(info, el),
                menim: menim !== null && uid === menim
            });
        });
        return netice;
    }

    function stilElaveEt() {
        if (document.getElementById('hediyye-secim-css')) return;
        const s = document.createElement('style');
        s.id = 'hediyye-secim-css';
        s.textContent = `
            #hediyye-secim-bar {
                position: fixed; left: 0; right: 0;
                background: #f5f5f5;
                display: flex; align-items: center; justify-content: space-between;
                padding: 0 3.5vw; box-sizing: border-box;
                z-index: 9999;
                box-shadow: 0 2px 6px rgba(0,0,0,0.16);
                font-family: Roboto, Arial, sans-serif;
                user-select: none; -webkit-user-select: none;
                touch-action: manipulation;
            }
            .hsb-basliq { font-size: 5vw; color: #b0b0b0; }
            .hsb-sag { display: flex; align-items: center; gap: 2.4vw; }
            .hsb-hamisi {
                background: #7b4fd6; color: #fff; border: none;
                border-radius: 20px; padding: 0 4.2vw; height: 8.4vw;
                max-height: 36px; font-size: 4vw; font-weight: 700; cursor: pointer;
            }
            .hsb-ikon {
                width: 8.4vw; height: 8.4vw; max-width: 36px; max-height: 36px;
                border-radius: 50%; border: none; background: #93c83a;
                display: flex; align-items: center; justify-content: center;
                cursor: pointer; padding: 0; flex-shrink: 0;
            }
            .hsb-ikon svg { width: 70%; height: 70%; }
            .hsb-legv { background: #e5262d; color: #fff; font-size: 4.6vw; font-weight: 700; }
            .hsb-hamisi:active, .hsb-ikon:active { transform: scale(0.92); }

            #hediyye-secim-qat {
                position: fixed; left: 0; top: 0; right: 0; bottom: 0;
                pointer-events: none; z-index: 9997;
            }
            .hsb-ov {
                position: fixed; box-sizing: border-box; border-radius: 2vw;
                display: flex; align-items: center; justify-content: center;
                pointer-events: none;
            }
            .hsb-ov.secili { background: rgba(124,190,30,0.78); }
            .hsb-ov.secilmeyen { border: 0.6vw solid #fff; }
            .hsb-ov svg { width: 45%; height: 45%; max-width: 48px; max-height: 48px; }
        `;
        document.head.appendChild(s);
    }

    const SVG_CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12.5l5 5L20 6.5"/></svg>';
    const SVG_PLUS = '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" style="filter:drop-shadow(0 1px 2px rgba(0,0,0,.6))"><path d="M12 4v16M4 12h16"/></svg>';
    const SVG_OGLAN = '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12.5" r="7.5"/><path d="M4.8 11c.8-5 4.6-6.4 7.2-6.4s6.400 1.400 7.200 6.400c-2-2-4.200-2.600-7.200-2.600S6.800 9 4.800 11z" fill="#fff"/><circle cx="9.3" cy="13" r=".9" fill="#fff" stroke="none"/><circle cx="14.7" cy="13" r=".9" fill="#fff" stroke="none"/><path d="M9.600 16.200c1.400 1 3.400 1 4.800 0"/></svg>';
    const SVG_QIZ = '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12.5" r="7.5"/><path d="M4 15c-.8-7 3-11.500 8-11.500S20.800 8 20 15c-.8-4.500-3-6.500-8-6.500S4.800 10.500 4 15z" fill="#fff"/><circle cx="9.300" cy="13" r=".9" fill="#fff" stroke="none"/><circle cx="14.700" cy="13" r=".9" fill="#fff" stroke="none"/><path d="M9.600 16.200c1.400 1 3.400 1 4.800 0"/></svg>';

    function barYarat() {
        if (document.getElementById('hediyye-secim-bar')) return;
        const bar = document.createElement('div');
        bar.id = 'hediyye-secim-bar';
        bar.innerHTML = `
            <span class="hsb-basliq">Alanları seç</span>
            <div class="hsb-sag">
                <button type="button" class="hsb-hamisi" id="hsb-hamisi">Hamısı</button>
                <button type="button" class="hsb-ikon" id="hsb-qiz" title="Qızlar">${SVG_QIZ}</button>
                <button type="button" class="hsb-ikon" id="hsb-oglan" title="Oğlanlar">${SVG_OGLAN}</button>
                <button type="button" class="hsb-ikon hsb-legv" id="hsb-legv" title="Ləğv et">✕</button>
            </div>
        `;
        document.body.appendChild(bar);
        document.getElementById('hsb-hamisi').addEventListener('click', hamisiniSec);
        document.getElementById('hsb-qiz').addEventListener('click', () => cinseGoreSec('qiz'));
        document.getElementById('hsb-oglan').addEventListener('click', () => cinseGoreSec('oglan'));
        document.getElementById('hsb-legv').addEventListener('click', () => cix());
    }

    function olculer() {
        const bar = document.getElementById('hediyye-secim-bar');
        if (!bar) return;
        const ust = document.getElementById('hediyye-ust-bar');
        bar.style.top = (ust && ust.style.top) ? ust.style.top : '0px';
        bar.style.height = (ust && ust.style.height) ? ust.style.height : (innerWidth * 0.124) + 'px';
    }
    window.addEventListener('resize', () => { if (aktiv) olculer(); });

    function qatTap() {
        let q = document.getElementById('hediyye-secim-qat');
        if (!q) {
            q = document.createElement('div');
            q.id = 'hediyye-secim-qat';
            document.body.appendChild(q);
        }
        return q;
    }

    function yenile() {
        if (!aktiv) return;
        const qat = qatTap();
        const gorulen = new Set();

        oyuncular().forEach((p) => {
            if (p.menim) return;
            gorulen.add(p.uid);
            let ov = overlaylar.get(p.uid);
            if (!ov) {
                ov = document.createElement('div');
                qat.appendChild(ov);
                overlaylar.set(p.uid, ov);
            }
            const r = p.hedef.getBoundingClientRect();
            if (r.width <= 0 || r.height <= 0) {
                ov.style.display = 'none';
                return;
            }
            ov.style.display = 'flex';
            ov.style.left = r.left + 'px';
            ov.style.top = r.top + 'px';
            ov.style.width = r.width + 'px';
            ov.style.height = r.height + 'px';

            const secili = secilmisler.has(p.uid);
            if (ov._secili !== secili) {
                ov._secili = secili;
                ov.className = 'hsb-ov ' + (secili ? 'secili' : 'secilmeyen');
                ov.innerHTML = secili ? SVG_CHECK : SVG_PLUS;
            }
            if (secili) secilmisler.set(p.uid, p.info);
        });

        // Masadan çıxan oyunçuları seçimdən də sil
        Array.from(overlaylar.keys()).forEach((uid) => {
            if (!gorulen.has(uid)) {
                overlaylar.get(uid).remove();
                overlaylar.delete(uid);
                secilmisler.delete(uid);
            }
        });
    }

    function digerleri() {
        return oyuncular().filter((p) => !p.menim);
    }

    function hamisiniSec() {
        const list = digerleri();
        const hamisiSecili = list.length > 0 && list.every((p) => secilmisler.has(p.uid));
        secilmisler.clear();
        if (!hamisiSecili) list.forEach((p) => secilmisler.set(p.uid, p.info));
        yenile();
    }

    function cinseGoreSec(cins) {
        secilmisler.clear();
        digerleri().forEach((p) => {
            if (p.cins === cins) secilmisler.set(p.uid, p.info);
        });
        yenile();
    }

    function ac() {
        const hedef = window.SecilmisHediyyeOyuncu;
        if (!hedef || aktiv) return;
        stilElaveEt();
        aktiv = true;
        secilmisler.clear();
        const menim = menimUidTap();
        if (hedef.uid && String(hedef.uid) !== String(menim)) {
            secilmisler.set(String(hedef.uid), hedef);
        }
        barYarat();
        olculer();
        qatTap();
        yenile();
        timer = setInterval(yenile, 100);
    }

    function cix() {
        aktiv = false;
        if (timer) { clearInterval(timer); timer = null; }
        const bar = document.getElementById('hediyye-secim-bar');
        if (bar) bar.remove();
        const qat = document.getElementById('hediyye-secim-qat');
        if (qat) qat.remove();
        overlaylar.clear();
        secilmisler.clear();
    }

    // Oyunçunun şəklinə toxunanda seçimi dəyişir
    function toxun(uid, info) {
        if (!aktiv || !uid) return;
        const s = String(uid);
        if (s === menimUidTap()) return;
        if (secilmisler.has(s)) {
            secilmisler.delete(s);
        } else {
            const p = oyuncular().find((x) => x.uid === s);
            secilmisler.set(s, p ? p.info : (info && info.uid ? info : { uid: s, ad: 'Oyunçu' }));
        }
        yenile();
    }

    function hamisinaGonder(hediyye) {
        if (!hediyye || typeof hediyye.gonder !== 'function') return;
        Array.from(secilmisler.values()).forEach((o) => {
            try {
                hediyye.gonder(o, { say: 1, rejim: 'auto' });
            } catch (e) {
                console.error('Hədiyyə göndərilmədi:', o && o.uid, e);
            }
        });
    }

    window.HediyyeSecim = {
        ac,
        cix,
        toxun,
        hamisinaGonder,
        aktivdir: () => aktiv
    };
})();
