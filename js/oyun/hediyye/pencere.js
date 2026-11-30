// js/oyun/hediyye/pencere.js

(function () {
    window.HediyyelerBaza = window.HediyyelerBaza || [];
    window.SecilmisHediyyeOyuncu = null;
    window.HediyyeSayi = 1;
    window.HediyyeRejimi = 'auto';
    window.HediyyeKateqoriya = 'tum';

    let ozSmaylAciqdir = false; // Öz şəklinə 1-ci dəfə toxunanda true olur

    // Öz UID-imizi tapmaq üçün yardımçı
    function menimUidTap() {
        try {
            const c = JSON.parse(localStorage.getItem('currentUser'));
            return c && c.docId ? String(c.docId) : null;
        } catch (e) {
            return null;
        }
    }

    // Yeni hədiyyə fayllarının (opus.js, tac.js və s.) özünü qeydiyyatdan keçirməsi
    window.HediyyeElaveEt = function (hediyyeObyekti) {
        const movcudIndex = window.HediyyelerBaza.findIndex(h => h.id === hediyyeObyekti.id);
        if (movcudIndex > -1) {
            window.HediyyelerBaza[movcudIndex] = hediyyeObyekti;
        } else {
            window.HediyyelerBaza.push(hediyyeObyekti);
        }
        if (document.getElementById('hediyye-grid-list')) {
            hediyyeSiyahisiniCek();
        }
    };

    // Dizayn (CSS)
    function stilleriElaveEt() {
        if (document.getElementById('hediyye-pencere-css')) return;
        const style = document.createElement('style');
        style.id = 'hediyye-pencere-css';
        style.textContent = `
            /* Yuxarı məlumat paneli */
            #hediyye-ust-bar {
                position: fixed;
                top: 0;
                left: 0;
                width: 100%;
                height: 12.5vw;
                max-height: 56px;
                background: #f5f5f5;
                display: none;
                align-items: center;
                justify-content: space-between;
                padding: 0 3.5vw;
                box-sizing: border-box;
                z-index: 9998;
                box-shadow: 0 2px 6px rgba(0,0,0,0.16);
                font-family: Roboto, Arial, sans-serif;
            }
            .hediyye-ust-sol {
                display: flex;
                align-items: center;
                gap: 2.8vw;
            }
            .hediyye-ust-profil-ikon {
                width: 8.5vw;
                height: 8.5vw;
                max-width: 36px;
                max-height: 36px;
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
                width: 5vw;
                height: 5vw;
                max-width: 20px;
                max-height: 20px;
            }
            .hediyye-ust-metn {
                display: flex;
                flex-direction: column;
                line-height: 1.25;
            }
            .hediyye-ust-basliq {
                font-size: 3.1vw;
                color: #9e9e9e;
            }
            .hediyye-ust-ad {
                font-size: 3.8vw;
                font-weight: 700;
                color: #424242;
            }
            .hediyye-ust-plus {
                width: 8.5vw;
                height: 8.5vw;
                max-width: 36px;
                max-height: 36px;
                border-radius: 50%;
                background: #93c83a;
                color: #fff;
                border: none;
                font-size: 5.5vw;
                font-weight: 700;
                display: flex;
                align-items: center;
                justify-content: center;
                cursor: pointer;
                flex-shrink: 0;
            }

            /* Aşağı hədiyyələr pəncərəsi */
            #hediyye-alt-pencere {
                position: fixed;
                bottom: 0;
                left: 0;
                width: 100%;
                height: 44.5vh;
                background: #ffffff;
                border-top-left-radius: 3.2vw;
                border-top-right-radius: 3.2vw;
                box-shadow: 0 -3px 14px rgba(0,0,0,0.22);
                z-index: 9998;
                display: none;
                flex-direction: column;
                box-sizing: border-box;
                font-family: Roboto, Arial, sans-serif;
                user-select: none;
            }

            /* Üst filtr və rejim sətri */
            .hediyye-filter-bar {
                display: flex;
                align-items: center;
                justify-content: space-between;
                padding: 2.2vw 2.8vw 1.2vw 2.8vw;
                gap: 1.5vw;
            }
            .hediyye-tabs {
                display: flex;
                background: #f0f0f0;
                border-radius: 2vw;
                padding: 0.6vw;
                gap: 0.5vw;
            }
            .hediyye-tab {
                border: none;
                background: transparent;
                padding: 1.2vw 2.4vw;
                border-radius: 1.6vw;
                font-size: 3.1vw;
                font-weight: 500;
                color: #555;
                cursor: pointer;
            }
            .hediyye-tab.aktiv {
                background: #f7c63e;
                color: #222;
                font-weight: 700;
            }
            .hediyye-rejim-qrup {
                display: flex;
                background: #f0f0f0;
                border-radius: 2vw;
                padding: 0.6vw;
            }
            .hediyye-rejim-btn {
                border: none;
                background: transparent;
                padding: 1.2vw 2.4vw;
                border-radius: 1.6vw;
                font-size: 3.1vw;
                font-weight: 500;
                color: #555;
                cursor: pointer;
            }
            .hediyye-rejim-btn.aktiv {
                background: #673ab7;
                color: #fff;
                font-weight: 700;
            }

            /* Say (- 1 +) sətri */
            .hediyye-say-bar {
                display: flex;
                align-items: center;
                justify-content: flex-end;
                padding: 0.5vw 3.2vw 1.5vw 3.2vw;
                gap: 2.2vw;
                font-size: 3.4vw;
                color: #444;
                font-weight: 500;
            }
            .hediyye-say-qutu {
                display: flex;
                align-items: center;
                gap: 2.5vw;
            }
            .hediyye-say-btn {
                width: 6.8vw;
                height: 6.8vw;
                max-width: 28px;
                max-height: 28px;
                border-radius: 50%;
                border: none;
                background: #eeeeee;
                color: #333;
                font-size: 4.2vw;
                font-weight: 700;
                display: flex;
                align-items: center;
                justify-content: center;
                cursor: pointer;
            }
            .hediyye-say-btn:active {
                background: #dcdcdc;
            }
            #hediyye-say-reqem {
                min-width: 7vw;
                text-align: center;
                padding: 0.8vw 2vw;
                border: 1px solid #e0e0e0;
                border-radius: 1.5vw;
                font-weight: 700;
                color: #222;
            }

            /* Hədiyyələr şəbəkəsi (5 sütun) */
            #hediyye-grid-list {
                flex: 1;
                overflow-y: auto;
                padding: 1vw 2vw 14vw 2vw;
                display: grid;
                grid-template-columns: repeat(5, 1fr);
                gap: 2.5vw 1.2vw;
                align-content: start;
            }
            .hediyye-item {
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                cursor: pointer;
                padding: 1vw 0.5vw;
                border-radius: 2vw;
                transition: transform 0.1s ease, background 0.1s ease;
            }
            .hediyye-item:active {
                transform: scale(0.92);
                background: #f3f3f3;
            }
            .hediyye-item img {
                width: 12.5vw;
                height: 12.5vw;
                max-width: 54px;
                max-height: 54px;
                object-fit: contain;
                margin-bottom: 1vw;
            }
            .hediyye-qiymet {
                display: flex;
                align-items: center;
                gap: 0.8vw;
                font-size: 3.3vw;
                font-weight: 700;
                color: #222;
            }
            .hediyye-urek {
                color: #ff5722;
                font-size: 3.2vw;
            }

            /* Sağ alt küncdəki yaşıl bağlama (X) düyməsi */
            #hediyye-bagla-btn {
                position: absolute;
                bottom: 3vw;
                right: 3.5vw;
                width: 11.5vw;
                height: 11.5vw;
                max-width: 48px;
                max-height: 48px;
                border-radius: 50%;
                background: #93c83a;
                color: #ffffff;
                border: none;
                font-size: 5vw;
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

    // HTML strukturunun yaradılması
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
            <button class="hediyye-ust-plus" id="hediyye-balans-plus-btn" title="Ürək al">+</button>
        `;

        const altPencere = document.createElement('div');
        altPencere.id = 'hediyye-alt-pencere';
        altPencere.innerHTML = `
            <div class="hediyye-filter-bar">
                <div class="hediyye-tabs">
                    <button type="button" class="hediyye-tab" data-kat="ozel">Özəl</button>
                    <button type="button" class="hediyye-tab" data-kat="yeni">Yeni</button>
                    <button type="button" class="hediyye-tab aktiv" data-kat="tum">Tüm</button>
                    <button type="button" class="hediyye-tab" data-kat="ok">OK</button>
                </div>
                <div class="hediyye-rejim-qrup">
                    <button type="button" class="hediyye-rejim-btn aktiv" data-rejim="auto">Avtomatik</button>
                    <button type="button" class="hediyye-rejim-btn" data-rejim="manual">Əl ilə</button>
                </div>
            </div>
            <div class="hediyye-say-bar">
                <span>Say</span>
                <div class="hediyye-say-qutu">
                    <button type="button" class="hediyye-say-btn" id="hediyye-say-azalt">−</button>
                    <span id="hediyye-say-reqem">1</span>
                    <button type="button" class="hediyye-say-btn" id="hediyye-say-artir">+</button>
                </div>
            </div>
            <div id="hediyye-grid-list"></div>
            <button type="button" id="hediyye-bagla-btn">✕</button>
        `;

        document.body.appendChild(ustBar);
        document.body.appendChild(altPencere);

        document.getElementById('hediyye-bagla-btn').addEventListener('click', window.HediyyePenceresiBagla);

        document.getElementById('hediyye-balans-plus-btn').addEventListener('click', () => {
            if (window.HeartShop && typeof window.HeartShop.open === 'function') {
                window.HeartShop.open();
            }
        });

        document.getElementById('hediyye-profil-ac-btn').addEventListener('click', () => {
            const hedef = window.SecilmisHediyyeOyuncu;
            if (!hedef) return;
            window.HediyyePenceresiBagla();
            oyuncuProfiliniAc(hedef.uid);
        });

        document.getElementById('hediyye-say-azalt').addEventListener('click', () => {
            if (window.HediyyeSayi > 1) {
                window.HediyyeSayi--;
                document.getElementById('hediyye-say-reqem').textContent = window.HediyyeSayi;
            }
        });
        document.getElementById('hediyye-say-artir').addEventListener('click', () => {
            if (window.HediyyeSayi < 99) {
                window.HediyyeSayi++;
                document.getElementById('hediyye-say-reqem').textContent = window.HediyyeSayi;
            }
        });

        altPencere.querySelectorAll('.hediyye-tab').forEach(btn => {
            btn.addEventListener('click', () => {
                altPencere.querySelectorAll('.hediyye-tab').forEach(b => b.classList.remove('aktiv'));
                btn.classList.add('aktiv');
                window.HediyyeKateqoriya = btn.dataset.kat;
                hediyyeSiyahisiniCek();
            });
        });

        altPencere.querySelectorAll('.hediyye-rejim-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                altPencere.querySelectorAll('.hediyye-rejim-btn').forEach(b => b.classList.remove('aktiv'));
                btn.classList.add('aktiv');
                window.HediyyeRejimi = btn.dataset.rejim;
            });
        });
    }

    // Hədiyyələri pəncərəyə düzmək
    function hediyyeSiyahisiniCek() {
        const grid = document.getElementById('hediyye-grid-list');
        if (!grid) return;
        grid.innerHTML = '';

        let siyahi = [...window.HediyyelerBaza].sort((a, b) => (a.sira || 99) - (b.sira || 99));
        if (window.HediyyeKateqoriya !== 'tum') {
            const filtrli = siyahi.filter(h => !h.kateqoriya || h.kateqoriya === window.HediyyeKateqoriya || h.kateqoriya === 'tum');
            if (filtrli.length > 0) siyahi = filtrli;
        }

        if (siyahi.length === 0) {
            grid.innerHTML = `<div style="grid-column: 1 / -1; text-align:center; color:#999; padding:8vw 0; font-size:3.5vw;">Hədiyyələr yüklənir...</div>`;
            return;
        }

        siyahi.forEach(hediyye => {
            const item = document.createElement('div');
            item.className = 'hediyye-item';
            item.innerHTML = `
                <img src="${hediyye.sekil}" alt="${hediyye.ad || hediyye.id}">
                <div class="hediyye-qiymet">
                    <span class="hediyye-urek">🧡</span>
                    <span>${hediyye.qiymet}</span>
                </div>
            `;
            item.addEventListener('click', () => {
                if (!window.SecilmisHediyyeOyuncu) return;
                if (typeof hediyye.gonder === 'function') {
                    hediyye.gonder(window.SecilmisHediyyeOyuncu, {
                        say: window.HediyyeSayi,
                        rejim: window.HediyyeRejimi
                    });
                }
            });
            grid.appendChild(item);
        });
    }

    // Seçilmiş oyunçunun profil modalını açmaq
    let icazeliProfilKeçidi = false;
    function oyuncuProfiliniAc(uid) {
        if (!uid) return;
        const yerEl = document.querySelector(`.yer[data-uid="${uid}"]`);
        if (yerEl) {
            icazeliProfilKeçidi = true;
            yerEl.click();
            setTimeout(() => { icazeliProfilKeçidi = false; }, 100);
        }
    }

    // Öz şəklinə toxunanda smayl.js panelini açıb-bağlamaq
    function smaylPaneliAc() {
        const smayPanel = document.getElementById('smayPanel');
        const smayBtn = document.getElementById('smayBtn');
        if (smayBtn) {
            // Əgər panel gizlidirsə düyməyə klikləyib açırıq
            const gorunur = smayPanel && (smayPanel.classList.contains('open') || smayPanel.classList.contains('aktiv') || smayPanel.style.display === 'block' || smayPanel.style.display === 'flex' || smayPanel.offsetHeight > 0);
            if (!gorunur) {
                smayBtn.click();
            }
        }
        ozSmaylAciqdir = true;
    }

    function smaylPaneliBagla() {
        const smayPanel = document.getElementById('smayPanel');
        const smayBtn = document.getElementById('smayBtn');
        const gorunur = smayPanel && (smayPanel.classList.contains('open') || smayPanel.classList.contains('aktiv') || smayPanel.style.display === 'block' || smayPanel.style.display === 'flex' || smayPanel.offsetHeight > 0);
        if (gorunur && smayBtn) {
            smayBtn.click();
        }
        ozSmaylAciqdir = false;
    }

    // Pəncərəni açmaq və bağlamaq
    window.HediyyePenceresiAc = function (oyuncuMelumat) {
        htmlYarat();
        smaylPaneliBagla();
        window.SecilmisHediyyeOyuncu = oyuncuMelumat;
        window.HediyyeSayi = 1;
        const saySpan = document.getElementById('hediyye-say-reqem');
        if (saySpan) saySpan.textContent = '1';

        const adSpan = document.getElementById('hediyye-hedef-ad');
        if (adSpan) {
            adSpan.textContent = oyuncuMelumat.ad || oyuncuMelumat.name || 'Oyunçu';
        }

        hediyyeSiyahisiniCek();
        document.getElementById('hediyye-ust-bar').style.display = 'flex';
        document.getElementById('hediyye-alt-pencere').style.display = 'flex';
    };

    window.HediyyePenceresiBagla = function () {
        const ust = document.getElementById('hediyye-ust-bar');
        const alt = document.getElementById('hediyye-alt-pencere');
        if (ust) ust.style.display = 'none';
        if (alt) alt.style.display = 'none';
        window.SecilmisHediyyeOyuncu = null;
    };

    // ƏSAS KLİK İDARƏETMƏSİ
    document.addEventListener('click', function (e) {
        if (icazeliProfilKeçidi) return;

        const pencereAciqdir = document.getElementById('hediyye-alt-pencere')?.style.display === 'flex';
        const yerEl = e.target.closest ? e.target.closest('.yer.dolu') : null;

        if (yerEl) {
            const toxunulanUid = yerEl.dataset.uid;
            const menimUid = menimUidTap();

            // 1. ÖZ ŞƏKLİNƏ TOXUNDUQDA:
            if (toxunulanUid && menimUid && String(toxunulanUid) === String(menimUid)) {
                if (pencereAciqdir) window.HediyyePenceresiBagla();

                // 2-ci toxunuşdursa -> Smayl panelini bağla və Profil Kartını (profile-modal.js) aç!
                if (ozSmaylAciqdir) {
                    smaylPaneliBagla();
                    return; // stopPropagation etmirik ki, profile-modal.js açılsın
                }

                // 1-ci toxunuşdursa -> Profil kartını dayandır, smayl.js-i aç!
                e.stopImmediatePropagation();
                e.stopPropagation();
                e.preventDefault();
                smaylPaneliAc();
                return;
            }

            // 2. BAŞQASININ ŞƏKLİNƏ TOXUNDUQDA:
            if (toxunulanUid) {
                if (ozSmaylAciqdir) smaylPaneliBagla();

                // 2-ci toxunuşdursa -> Hədiyyə pəncərəsini bağla və oyunçunun Profil Kartını aç!
                if (pencereAciqdir && window.SecilmisHediyyeOyuncu && String(window.SecilmisHediyyeOyuncu.uid) === String(toxunulanUid)) {
                    window.HediyyePenceresiBagla();
                    return; // stopPropagation etmirik ki, profile-modal.js açılsın
                }

                // 1-ci toxunuşdursa -> Profil kartını dayandır, Hədiyyə pəncərəsini aç!
                e.stopImmediatePropagation();
                e.stopPropagation();
                e.preventDefault();

                const oyuncuMelumat = yerEl._oyuncu || {
                    uid: toxunulanUid,
                    ad: yerEl.querySelector('.ad')?.textContent || 'Oyunçu'
                };
                window.HediyyePenceresiAc(oyuncuMelumat);
                return;
            }
        }

        // 3. MASADA BOŞ YERƏ TOXUNDUQDA:
        if (pencereAciqdir) {
            const icinde = e.target.closest('#hediyye-alt-pencere') || e.target.closest('#hediyye-ust-bar');
            if (!icinde) {
                window.HediyyePenceresiBagla();
            }
        }
        if (ozSmaylAciqdir) {
            const smayIcinde = e.target.closest('#smayPanel') || e.target.closest('#smayBtn');
            if (!smayIcinde) {
                smaylPaneliBagla();
            }
        }
    }, true);

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', htmlYarat);
    } else {
        htmlYarat();
    }
})();
