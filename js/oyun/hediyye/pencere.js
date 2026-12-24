// js/oyun/hediyye/pencere.js

(function () {
    window.HediyyelerBaza = window.HediyyelerBaza || [];
    window.SecilmisHediyyeOyuncu = null;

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

    // Şəklin kənarındakı şəffaf boşluqları avtomatik kəsir ki, bütün ikonlar eyni böyüklükdə görünsün.
    // YÜNGÜL VARIANT: şəkil kiçik ölçüdə (SKAN_OLCU) skan olunur, tam ölçüdə yox.
    const kesilmisSekilKesh = {};
    const SKAN_OLCU = 160;
    function sekilKesmeliYukle(imgEl, src) {
        if (!src) return;
        if (kesilmisSekilKesh[src]) {
            imgEl.src = kesilmisSekilKesh[src];
            return;
        }
        imgEl.src = src;
        const im = new Image();
        im.decoding = 'async';
        im.crossOrigin = 'anonymous';
        im.onload = function () {
            try {
                const nw = im.naturalWidth;
                const nh = im.naturalHeight;
                if (!nw || !nh) return;

                const olcek = Math.min(1, SKAN_OLCU / Math.max(nw, nh));
                const w = Math.max(1, Math.round(nw * olcek));
                const h = Math.max(1, Math.round(nh * olcek));

                const cv = document.createElement('canvas');
                cv.width = w;
                cv.height = h;
                const ctx = cv.getContext('2d');
                ctx.drawImage(im, 0, 0, w, h);

                const data = ctx.getImageData(0, 0, w, h).data;
                let minX = w, maxX = 0, minY = h, maxY = 0, tapildi = false;

                for (let y = 0; y < h; y++) {
                    for (let x = 0; x < w; x++) {
                        if (data[(y * w + x) * 4 + 3] > 20) {
                            if (x < minX) minX = x;
                            if (x > maxX) maxX = x;
                            if (y < minY) minY = y;
                            if (y > maxY) maxY = y;
                            tapildi = true;
                        }
                    }
                }

                if (!tapildi) {
                    kesilmisSekilKesh[src] = src;
                    return;
                }
                const bw = maxX - minX + 1;
                const bh = maxY - minY + 1;

                if (bw < w * 0.94 || bh < h * 0.94) {
                    const out = document.createElement('canvas');
                    out.width = bw;
                    out.height = bh;
                    out.getContext('2d').drawImage(cv, minX, minY, bw, bh, 0, 0, bw, bh);
                    const dataUrl = out.toDataURL('image/png');
                    kesilmisSekilKesh[src] = dataUrl;
                    if (imgEl.isConnected) imgEl.src = dataUrl;
                } else {
                    kesilmisSekilKesh[src] = src;
                }
            } catch (e) {
                kesilmisSekilKesh[src] = src;
            }
        };
        im.src = src;
    }

    // Hər barmaq (pointerId) üçün aktiv basılı saxlama vəziyyəti
    const aktivBarmaqlar = new Map();
    const DAVAMLI_GECIKME_MS = 260;
    const DAVAMLI_ARALIQ_MS = 175; // basılı saxlayanda hədiyyələr arasındakı vaxt (videodakı kimi)

    function birHediyyeGonder(hediyye) {
        if (!hediyye || typeof hediyye.gonder !== 'function') return;

        // Çoxlu seçim rejimi aktivdirsə, hədiyyə seçilmiş hamıya göndərilir
        if (window.HediyyeSecim && window.HediyyeSecim.aktivdir()) {
            window.HediyyeSecim.hamisinaGonder(hediyye);
            return;
        }

        if (!window.SecilmisHediyyeOyuncu) return;
        hediyye.gonder(window.SecilmisHediyyeOyuncu, {
            say: 1,
            rejim: 'auto'
        });
    }

    function barmaqTemizle(pointerId, tetikleKlik = false) {
        const state = aktivBarmaqlar.get(pointerId);
        if (!state) return;
        aktivBarmaqlar.delete(pointerId);

        if (state.baslangicTimer) {
            clearTimeout(state.baslangicTimer);
            state.baslangicTimer = null;
        }
        if (state.tekrarTimer) {
            clearInterval(state.tekrarTimer);
            state.tekrarTimer = null;
        }
        if (state.itemEl) {
            state.itemEl.classList.remove('basili-aktiv');
        }

        if (tetikleKlik && !state.davamliBasladi && state.hediyye) {
            birHediyyeGonder(state.hediyye);
        }
    }

    function butunBarmaqlariTemizle() {
        const ids = Array.from(aktivBarmaqlar.keys());
        ids.forEach((id) => barmaqTemizle(id, false));
    }

    // Yeni hədiyyələrin qeydiyyatı
    window.HediyyeElaveEt = function (hediyyeObyekti) {
        const movcudIndex = window.HediyyelerBaza.findIndex(h => h.id === hediyyeObyekti.id);
        if (movcudIndex > -1) {
            window.HediyyelerBaza[movcudIndex] = hediyyeObyekti;
        } else {
            window.HediyyelerBaza.push(hediyyeObyekti);
        }
        const alt = document.getElementById('hediyye-alt-pencere');
        if (document.getElementById('hediyye-grid-list') && alt && alt.style.display === 'flex') {
            hediyyeSiyahisiniCek();
        }
    };

    const HEDIYYE_FAYLLARI = [
        "./klip.js",
        "./mahni.js",
        "./muherrik.js?v=6",
        "./secim.js"
    ];
    HEDIYYE_FAYLLARI.forEach(fayl => {
        import(fayl).catch(err => console.error("Hədiyyə faylı yüklənmədi:", fayl, err));
    });

    function stilleriElaveEt() {
        if (document.getElementById('hediyye-pencere-css')) return;
        const style = document.createElement('style');
        style.id = 'hediyye-pencere-css';
        style.textContent = `
            #hediyye-ust-bar {
                position: fixed;
                top: 0;
                left: 0;
                right: 0;
                background: #f5f5f5;
                display: none;
                align-items: center;
                justify-content: space-between;
                padding: 0 3.5vw;
                box-sizing: border-box;
                z-index: 9998;
                box-shadow: 0 2px 6px rgba(0,0,0,0.16);
                font-family: Roboto, Arial, sans-serif;
                user-select: none;
                -webkit-user-select: none;
                touch-action: manipulation;
            }
            .hediyye-ust-sol {
                display: flex;
                align-items: center;
                gap: 2.8vw;
            }
            .hediyye-ust-profil-ikon {
                width: 8vw;
                height: 8vw;
                max-width: 34px;
                max-height: 34px;
                border-radius: 50%;
                background: #2b8be6;
                color: #fff;
                display: flex;
                align-items: center;
                justify-content: center;
                cursor: pointer;
                flex-shrink: 0;
            }
            .hediyye-ust-profil-ikon svg {
                width: 4.8vw;
                height: 4.8vw;
                max-width: 19px;
                max-height: 19px;
            }
            .hediyye-ust-metn {
                display: flex;
                flex-direction: column;
                line-height: 1.2;
            }
            .hediyye-ust-basliq {
                font-size: 3vw;
                color: #9e9e9e;
            }
            .hediyye-ust-ad {
                font-size: 3.7vw;
                font-weight: 700;
                color: #424242;
            }
            .hediyye-ust-plus {
                width: 8vw;
                height: 8vw;
                max-width: 34px;
                max-height: 34px;
                border-radius: 50%;
                background: #93c83a;
                color: #fff;
                border: none;
                font-size: 5.2vw;
                font-weight: 700;
                display: flex;
                align-items: center;
                justify-content: center;
                cursor: pointer;
                flex-shrink: 0;
            }

            #hediyye-alt-pencere {
                position: fixed;
                bottom: 0;
                left: 0;
                right: 0;
                background: #ffffff;
                box-shadow: 0 -2px 10px rgba(0,0,0,0.18);
                z-index: 9998;
                display: none;
                flex-direction: column;
                box-sizing: border-box;
                font-family: Roboto, Arial, sans-serif;
                user-select: none;
                -webkit-user-select: none;
                -webkit-touch-callout: none;
                overflow: hidden;
            }

            #hediyye-grid-list {
                flex: 1;
                min-height: 0;
                overflow-y: auto;
                overflow-x: hidden;
                -webkit-overflow-scrolling: touch;
                overscroll-behavior: contain;
                padding: 2.5vw 2vw 12vw 2vw;
                display: grid;
                grid-template-columns: repeat(5, 1fr);
                gap: 3vw 1.2vw;
                align-content: start;
                touch-action: pan-y;
            }
            .hediyye-item {
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                cursor: pointer;
                padding: 0.8vw 0.4vw;
                border-radius: 2vw;
                transition: transform 0.1s ease, background 0.1s ease;
                touch-action: pan-y;
            }
            .hediyye-item:active,
            .hediyye-item.basili-aktiv {
                transform: scale(0.92);
                background: #f3f3f3;
            }
            .hediyye-item img {
                width: 15.5vw;
                height: 15.5vw;
                max-width: 72px;
                max-height: 72px;
                object-fit: contain;
                margin-bottom: 0.8vw;
                pointer-events: none;
            }
            .hediyye-qiymet {
                display: flex;
                align-items: center;
                gap: 0.8vw;
                font-size: 4.2vw;
                font-weight: 700;
                color: #222;
                pointer-events: none;
            }
            .hediyye-urek {
                width: 4.4vw;
                height: 4.4vw;
                max-width: 20px;
                max-height: 20px;
                flex-shrink: 0;
                display: block;
            }

            #hediyye-bagla-btn {
                position: absolute;
                bottom: 2.4vw;
                right: 2.6vw;
                width: 10.5vw;
                height: 10.5vw;
                max-width: 44px;
                max-height: 44px;
                border-radius: 50%;
                background: #93c83a;
                color: #ffffff;
                border: none;
                font-size: 4.8vw;
                font-weight: 700;
                box-shadow: 0 3px 8px rgba(0,0,0,0.25);
                cursor: pointer;
                display: flex;
                align-items: center;
                justify-content: center;
                z-index: 10000;
            }
            #hediyye-bagla-btn:active {
                transform: scale(0.92);
            }
        `;
        document.head.appendChild(style);
    }

    function olculeriYenile() {
        const ustBar = document.getElementById('hediyye-ust-bar');
        const altPencere = document.getElementById('hediyye-alt-pencere');
        if (!ustBar || !altPencere) return;

        const u = document.getElementById('ustPanel');
        const c = document.getElementById('chatYeri');
        const ur = u ? u.getBoundingClientRect() : null;
        const cr = c ? c.getBoundingClientRect() : null;

        ustBar.style.top = (ur && ur.height > 0 ? ur.top : 0) + 'px';
        ustBar.style.height = (ur && ur.height > 0 ? ur.height : innerWidth * 0.124) + 'px';

        const chatTop = (cr && cr.height > 0) ? cr.top : (innerHeight * 0.55);
        altPencere.style.top = chatTop + 'px';
        altPencere.style.bottom = '0px';
        altPencere.style.height = 'auto';
    }

    window.addEventListener('resize', () => {
        const altPencere = document.getElementById('hediyye-alt-pencere');
        if (altPencere && altPencere.style.display === 'flex') {
            olculeriYenile();
        }
    });

    function htmlYarat() {
        if (document.getElementById('hediyye-alt-pencere')) return;
        stilleriElaveEt();

        const ustBar = document.createElement('div');
        ustBar.id = 'hediyye-ust-bar';
        ustBar.innerHTML = `
            <div class="hediyye-ust-sol">
                <div class="hediyye-ust-profil-ikon" id="hediyye-profil-ac-btn" title="Profilə bax">
                    <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 12c2.7 0 4.8-2.1 4.8-4.8S14.7 2.4 12 2.4 7.2 4.5 7.2 7.2 9.3 12 12 12zm0 2.4c-3.2 0-9.6 1.6-9.6 4.8v2.4h19.2v-2.4c0-3.2-6.4-4.8-9.6-4.8z"/></svg>
                </div>
                <div class="hediyye-ust-metn">
                    <span class="hediyye-ust-basliq">üçün hədiyyə göndər</span>
                    <span class="hediyye-ust-ad" id="hediyye-hedef-ad">Oyunçu</span>
                </div>
            </div>
            <div style="display:flex;align-items:center;gap:2vw;">
                <button class="hediyye-ust-plus" id="hediyye-urek-al-btn" title="Ürək al" style="background:#ec8139;font-size:4vw;">❤</button>
                <button class="hediyye-ust-plus" id="hediyye-balans-plus-btn" title="Çoxlu seçim">+</button>
            </div>
        `;

        const altPencere = document.createElement('div');
        altPencere.id = 'hediyye-alt-pencere';
        altPencere.innerHTML = `
            <div id="hediyye-grid-list"></div>
            <button type="button" id="hediyye-bagla-btn">✕</button>
        `;

        document.body.appendChild(ustBar);
        document.body.appendChild(altPencere);
        olculeriYenile();

        document.getElementById('hediyye-bagla-btn').addEventListener('click', window.HediyyePenceresiBagla);

        document.getElementById('hediyye-urek-al-btn').addEventListener('click', () => {
            if (window.HeartShop && typeof window.HeartShop.open === 'function') {
                window.HeartShop.open();
            }
        });

        document.getElementById('hediyye-balans-plus-btn').addEventListener('click', () => {
            if (window.HediyyeSecim && typeof window.HediyyeSecim.ac === 'function') {
                window.HediyyeSecim.ac();
            }
        });

        // Profil ikonuna basanda hədiyyə pəncərəsi AÇIQ qalır, profil kartı üstündən açılır
        document.getElementById('hediyye-profil-ac-btn').addEventListener('click', () => {
            const hedef = window.SecilmisHediyyeOyuncu;
            if (!hedef) return;
            profilKartiniAc(hedef.uid);
        });
    }

    function siraOnceliyi(h) {
        if (!h || !h.id) return 999;
        const id = String(h.id).toLowerCase();
        if (id === 'klip') return -20;
        if (id === 'mahni') return -10;
        return (typeof h.sira === 'number') ? h.sira : 99;
    }

    function hediyyeSiyahisiniCek() {
        butunBarmaqlariTemizle();
        const grid = document.getElementById('hediyye-grid-list');
        if (!grid) return;

        const siyahi = [...window.HediyyelerBaza].sort((a, b) => siraOnceliyi(a) - siraOnceliyi(b));

        if (siyahi.length === 0) {
            grid.innerHTML = `<div style="grid-column: 1 / -1; text-align:center; color:#999; padding:8vw 0; font-size:3.5vw;">Hədiyyələr yüklənir...</div>`;
            return;
        }

        const frag = document.createDocumentFragment();

        siyahi.forEach(hediyye => {
            const item = document.createElement('div');
            item.className = 'hediyye-item';

            const img = document.createElement('img');
            img.alt = hediyye.ad || hediyye.id;
            // Şəkil dərhal yüklənmir: yalnız ekrana yaxınlaşanda (aşağıdakı IntersectionObserver)
            img.decoding = 'async';
            img.dataset.src = hediyye.sekil || '';

            const qiymetDiv = document.createElement('div');
            qiymetDiv.className = 'hediyye-qiymet';
            qiymetDiv.innerHTML = `
                <svg class="hediyye-urek" viewBox="0 0 24 24">
                    <defs>
                        <linearGradient id="hediyyeUrekGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stop-color="#ec8139"/>
                            <stop offset="100%" stop-color="#cc481b"/>
                        </linearGradient>
                    </defs>
                    <path d="M12 21.5s-9-5.6-9-12A5 5 0 0 1 12 6.4 5 5 0 0 1 21 9.5c0 6.4-9 12-9 12z" fill="url(#hediyyeUrekGrad)"/>
                </svg>
                <span>${hediyye.qiymet}</span>
            `;

            item.appendChild(img);
            item.appendChild(qiymetDiv);

            item.addEventListener('pointerdown', (e) => {
                e.stopPropagation();
                if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
                if (!window.SecilmisHediyyeOyuncu) return;

                const pid = e.pointerId != null ? e.pointerId : 'mouse';
                barmaqTemizle(pid, false);

                item.classList.add('basili-aktiv');

                const state = {
                    hediyye,
                    itemEl: item,
                    startX: e.clientX,
                    startY: e.clientY,
                    davamliBasladi: false,
                    baslangicTimer: null,
                    tekrarTimer: null
                };

                state.baslangicTimer = setTimeout(() => {
                    if (!aktivBarmaqlar.has(pid) || !window.SecilmisHediyyeOyuncu) return;
                    state.davamliBasladi = true;
                    birHediyyeGonder(hediyye);
                    state.tekrarTimer = setInterval(() => {
                        if (!aktivBarmaqlar.has(pid) || !window.SecilmisHediyyeOyuncu) {
                            barmaqTemizle(pid, false);
                            return;
                        }
                        birHediyyeGonder(hediyye);
                    }, DAVAMLI_ARALIQ_MS);
                }, DAVAMLI_GECIKME_MS);

                aktivBarmaqlar.set(pid, state);
            });

            item.addEventListener('pointermove', (e) => {
                const pid = e.pointerId != null ? e.pointerId : 'mouse';
                const state = aktivBarmaqlar.get(pid);
                if (!state) return;
                const dx = Math.abs((e.clientX || 0) - state.startX);
                const dy = Math.abs((e.clientY || 0) - state.startY);
                if (dx > 16 || dy > 16) {
                    barmaqTemizle(pid, false);
                }
            });

            item.addEventListener('pointerup', (e) => {
                e.stopPropagation();
                const pid = e.pointerId != null ? e.pointerId : 'mouse';
                barmaqTemizle(pid, true);
            });

            // Sürüşdürmə başlayanda brauzer pointercancel göndərir - hədiyyə göndərilmir
            item.addEventListener('pointercancel', (e) => {
                const pid = e.pointerId != null ? e.pointerId : 'mouse';
                barmaqTemizle(pid, false);
            });

            item.addEventListener('contextmenu', (e) => {
                e.preventDefault();
            });

            frag.appendChild(item);
        });

        grid.innerHTML = '';
        grid.appendChild(frag);

        // Şəkillər yalnız ekrana yaxınlaşanda yüklənir (lazy loading)
        if (window.__hediyyeObs) window.__hediyyeObs.disconnect();
        const obs = new IntersectionObserver((entries) => {
            entries.forEach((en) => {
                if (!en.isIntersecting) return;
                const im = en.target;
                obs.unobserve(im);
                sekilKesmeliYukle(im, im.dataset.src);
            });
        }, { root: grid, rootMargin: '300px 0px' });
        window.__hediyyeObs = obs;
        grid.querySelectorAll('img[data-src]').forEach((i) => obs.observe(i));
    }

    window.addEventListener('pointerup', (e) => {
        const pid = e.pointerId != null ? e.pointerId : 'mouse';
        if (aktivBarmaqlar.has(pid)) barmaqTemizle(pid, false);
    });
    window.addEventListener('pointercancel', (e) => {
        const pid = e.pointerId != null ? e.pointerId : 'mouse';
        if (aktivBarmaqlar.has(pid)) barmaqTemizle(pid, false);
    });
    window.addEventListener('blur', butunBarmaqlariTemizle);

    let sonToxunusVaxti = 0;

    function profilKartiniAc(uid) {
        if (!uid) return;
        if (window.ProfilKart && typeof window.ProfilKart.ac === 'function') {
            window.__profilIcaze = true;
            try { window.ProfilKart.ac(uid); } finally { window.__profilIcaze = false; }
        }
    }

    function smaylBagla() {
        if (window.SmaylPanel && typeof window.SmaylPanel.bagla === 'function') {
            window.SmaylPanel.bagla();
        }
    }

    function smaylAc() {
        if (window.SmaylPanel && typeof window.SmaylPanel.ac === 'function') {
            window.SmaylPanel.ac();
        }
    }

    function smaylAciqdirmi() {
        if (window.SmaylPanel && typeof window.SmaylPanel.acikdir === 'function') {
            return !!window.SmaylPanel.acikdir();
        }
        const spRoot = document.querySelector('.sp-root');
        return !!(spRoot && spRoot.classList.contains('open'));
    }

    function hediyyePenceresiAciqdirmi() {
        const alt = document.getElementById('hediyye-alt-pencere');
        return !!(alt && alt.style.display === 'flex');
    }

    window.HediyyePenceresiAc = function (oyuncuMelumat) {
        if (!oyuncuMelumat || !oyuncuMelumat.uid) return;
        butunBarmaqlariTemizle();
        htmlYarat();
        olculeriYenile();
        smaylBagla();
        window.SecilmisHediyyeOyuncu = oyuncuMelumat;

        const adSpan = document.getElementById('hediyye-hedef-ad');
        if (adSpan) {
            adSpan.textContent = oyuncuMelumat.ad || oyuncuMelumat.name || 'Oyunçu';
        }

        // Əvvəl pəncərə göstərilir, siyahı sonra doldurulur ki, açılış gecikməsin
        const ust = document.getElementById('hediyye-ust-bar');
        const alt = document.getElementById('hediyye-alt-pencere');
        if (ust) ust.style.display = 'flex';
        if (alt) alt.style.display = 'flex';
        hediyyeSiyahisiniCek();
    };

    window.HediyyePenceresiBagla = function () {
        // Çoxlu seçim rejimi açıqdırsa, onu da bağla
        if (window.HediyyeSecim && typeof window.HediyyeSecim.cix === 'function') {
            window.HediyyeSecim.cix();
        }
        butunBarmaqlariTemizle();
        const ust = document.getElementById('hediyye-ust-bar');
        const alt = document.getElementById('hediyye-alt-pencere');
        if (ust) ust.style.display = 'none';
        if (alt) alt.style.display = 'none';
        window.SecilmisHediyyeOyuncu = null;
    };

    // Oyunçuya toxunuş məntiqi: həm oturacaqdakı, həm ortadakı (butulka fırlananda) şəkillər üçün eyni qayda
    function oyuncuToxunuldu(toxunulanUid, oyuncuMelumat) {
        if (!toxunulanUid) return;

        const indi = Date.now();
        if (indi - sonToxunusVaxti < 130) return;
        sonToxunusVaxti = indi;

        // Çoxlu seçim rejimində toxunuş yalnız oyunçunu seçir / seçimini götürür
        if (window.HediyyeSecim && window.HediyyeSecim.aktivdir()) {
            window.HediyyeSecim.toxun(toxunulanUid, oyuncuMelumat);
            return;
        }

        const pencereAciqdir = hediyyePenceresiAciqdirmi();
        const menimUid = menimUidTap();

        // 1. Oyunçu ÖZ şəklinə toxunanda:
        //    1-ci toxunuş -> smaylik pəncərəsi açılır
        //    2-ci toxunuş -> smaylik pəncərəsi AÇIQ qalır, üstündən profil kartı açılır
        if (menimUid && String(toxunulanUid) === String(menimUid)) {
            if (pencereAciqdir) {
                window.HediyyePenceresiBagla();
            }

            if (smaylAciqdirmi()) {
                profilKartiniAc(menimUid);
                return;
            }

            smaylAc();
            return;
        }

        // 2. BAŞQASININ şəklinə toxunanda:
        //    1-ci toxunuş -> hədiyyə pəncərəsi açılır
        //    2-ci toxunuş -> hədiyyə pəncərəsi AÇIQ qalır, üstündən profil kartı açılır
        if (smaylAciqdirmi()) {
            smaylBagla();
        }

        if (pencereAciqdir && window.SecilmisHediyyeOyuncu && String(window.SecilmisHediyyeOyuncu.uid) === String(toxunulanUid)) {
            profilKartiniAc(toxunulanUid);
            return;
        }

        window.HediyyePenceresiAc(oyuncuMelumat && oyuncuMelumat.uid ? oyuncuMelumat : { uid: toxunulanUid, ad: 'Oyunçu' });
    }

    // Profil kartı faylı (ortadakı oyunçular üçün) bu funksiyanı çağırır
    window.OyuncuyaToxun = oyuncuToxunuldu;

    // Toxunuş oyunçu şəklinin üstündəki başqa qata (hədiyyə effekti, tac, çərçivə və s.) düşəndə
    // brauzer elementi oturacaq kimi görmür. Bu halda oyunçunu koordinatla tapırıq.
    function koordinatlaYerTap(x, y) {
        if (typeof x !== 'number' || typeof y !== 'number') return null;
        const yerler = document.querySelectorAll('#masa .yer.dolu:not(.gizli)');
        for (const el of yerler) {
            const hedefler = [el.querySelector('.foto'), el.querySelector('img'), el];
            for (const t of hedefler) {
                if (!t) continue;
                const r = t.getBoundingClientRect();
                if (r.width > 0 && r.height > 0 && x >= r.left - 4 && x <= r.right + 4 && y >= r.top - 4 && y <= r.bottom + 4) {
                    return el;
                }
            }
        }
        return null;
    }

    function yerdenUid(yerEl) {
        const o = yerEl._oyuncu;
        const d = yerEl.dataset || {};
        return d.uid || d.docId || (o && (o.uid || o.docId)) || null;
    }

    function yerdenMelumat(yerEl, uid) {
        const o = yerEl._oyuncu;
        if (o && o.uid) return o;
        const adEl = yerEl.querySelector ? yerEl.querySelector('.ad') : null;
        const ad = (o && (o.ad || o.name || o.username)) || (adEl && adEl.textContent) || 'Oyunçu';
        return Object.assign({}, o || {}, { uid, ad });
    }

    function toxunusIdareEt(e) {
        if (e.type !== 'pointerdown') return;
        const hedef = e.target;
        if (!hedef || !hedef.closest) return;

        let yerEl = hedef.closest('.yer.dolu');

        if (!yerEl && hedef.closest('#masa, #taxta') && !hedef.closest('#masa .orta, #taxta .orta')) {
            yerEl = koordinatlaYerTap(e.clientX, e.clientY);
        }

        if (yerEl) {
            const toxunulanUid = yerdenUid(yerEl);
            if (!toxunulanUid) return;

            e.stopImmediatePropagation();
            e.stopPropagation();

            oyuncuToxunuldu(toxunulanUid, yerdenMelumat(yerEl, toxunulanUid));
            return;
        }

        // Hədiyyə pəncərəsi yalnız masanın boş yerinə toxunanda bağlanır.
        // Profil kartına və ya başqa pəncərələrə toxunmaq onu bağlamır.
        // Çoxlu seçim rejimində isə pəncərə bağlanmır.
        if (hediyyePenceresiAciqdirmi()) {
            const masada = e.target.closest ? e.target.closest('#masa') : null;
            const ortada = e.target.closest ? e.target.closest('#masa .orta') : null;
            const secimAktiv = !!(window.HediyyeSecim && window.HediyyeSecim.aktivdir());
            if (masada && !ortada && !secimAktiv) {
                window.HediyyePenceresiBagla();
            }
        }
    }

    window.addEventListener('pointerdown', toxunusIdareEt, { capture: true });

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', htmlYarat);
    } else {
        htmlYarat();
    }
})();
