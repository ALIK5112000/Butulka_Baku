// js/oyun/hediyye/pencere.js

(function () {
    // 1. Bütün ayrı-ayrı hədiyyə fayllarının (opus.js, tac.js və s.) toplanacağı baza
    window.HediyyelerBaza = window.HediyyelerBaza || [];
    window.SecilmisHediyyeOyuncu = null;

    // Yeni hədiyyə fayllarının özünü qeydiyyatdan keçirməsi üçün funksiya
    window.HediyyeElaveEt = function (hediyyeObyekti) {
        // Eyni ID-li hədiyyə təkrar əlavə olunmasın
        const movcudIndex = window.HediyyelerBaza.findIndex(h => h.id === hediyyeObyekti.id);
        if (movcudIndex > -1) {
            window.HediyyelerBaza[movcudIndex] = hediyyeObyekti;
        } else {
            window.HediyyelerBaza.push(hediyyeObyekti);
        }
        // Əgər pəncərə artıq yaradılıbsa, siyahını yenilə
        if (document.getElementById('hediyye-grid-list')) {
            hediyyeSiyahisiniCek();
        }
    };

    // 2. Dizayn (CSS) əlavə edilməsi (2-ci şəkildəki kimi)
    function stilleriElaveEt() {
        if (document.getElementById('hediyye-pencere-css')) return;
        const style = document.createElement('style');
        style.id = 'hediyye-pencere-css';
        style.textContent = `
            /* Yuxarı məlumat paneli: "Отправить подарок [Ad]" */
            #hediyye-ust-bar {
                position: fixed;
                top: 0;
                left: 0;
                width: 100%;
                height: 54px;
                background: #f5f5f5;
                display: none;
                align-items: center;
                justify-content: space-between;
                padding: 0 14px;
                box-sizing: border-box;
                z-index: 9999;
                box-shadow: 0 2px 6px rgba(0,0,0,0.18);
                font-family: Arial, sans-serif;
            }
            .hediyye-ust-sol {
                display: flex;
                align-items: center;
                gap: 10px;
            }
            .hediyye-ust-profil-ikon {
                width: 34px;
                height: 34px;
                border-radius: 50%;
                background: #2196F3;
                color: #fff;
                display: flex;
                align-items: center;
                justify-content: center;
                font-size: 18px;
                cursor: pointer;
            }
            .hediyye-ust-metn {
                display: flex;
                flex-direction: column;
                line-height: 1.2;
            }
            .hediyye-ust-basliq {
                font-size: 12px;
                color: #9e9e9e;
            }
            .hediyye-ust-ad {
                font-size: 15px;
                font-weight: bold;
                color: #424242;
            }
            .hediyye-ust-plus {
                width: 34px;
                height: 34px;
                border-radius: 50%;
                background: #8bc34a;
                color: #fff;
                border: none;
                font-size: 22px;
                font-weight: bold;
                display: flex;
                align-items: center;
                justify-content: center;
                cursor: pointer;
            }

            /* Aşağı hədiyyələr pəncərəsi */
            #hediyye-alt-pencere {
                position: fixed;
                bottom: 0;
                left: 0;
                width: 100%;
                height: 46vh;
                max-height: 360px;
                background: #ffffff;
                border-top-left-radius: 14px;
                border-top-right-radius: 14px;
                box-shadow: 0 -4px 16px rgba(0,0,0,0.25);
                z-index: 9999;
                display: none;
                flex-direction: column;
                box-sizing: border-box;
                font-family: Arial, sans-serif;
            }
            #hediyye-grid-list {
                flex: 1;
                overflow-y: auto;
                padding: 14px 10px 65px 10px;
                display: grid;
                grid-template-columns: repeat(5, 1fr);
                gap: 12px 6px;
                align-content: start;
            }
            .hediyye-item {
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                cursor: pointer;
                padding: 4px;
                border-radius: 10px;
                transition: transform 0.12s ease, background 0.12s ease;
                user-select: none;
            }
            .hediyye-item:active {
                transform: scale(0.92);
                background: #f0f0f0;
            }
            .hediyye-item img {
                width: 48px;
                height: 48px;
                object-fit: contain;
                margin-bottom: 4px;
            }
            .hediyye-qiymet {
                display: flex;
                align-items: center;
                gap: 3px;
                font-size: 13px;
                font-weight: bold;
                color: #333;
            }
            .hediyye-urek {
                color: #ff5722;
                font-size: 13px;
            }

            /* Sağ alt küncdəki yaşıl bağlama (X) düyməsi */
            #hediyye-bagla-btn {
                position: absolute;
                bottom: 14px;
                right: 16px;
                width: 46px;
                height: 46px;
                border-radius: 50%;
                background: #8bc34a;
                color: #ffffff;
                border: none;
                font-size: 22px;
                font-weight: bold;
                box-shadow: 0 3px 8px rgba(0,0,0,0.25);
                cursor: pointer;
                display: flex;
                align-items: center;
                justify-content: center;
                z-index: 10000;
            }
        `;
        document.head.appendChild(style);
    }

    // 3. HTML strukturunun yaradılması
    function htmlYarat() {
        if (document.getElementById('hediyye-alt-pencere')) return;
        stilleriElaveEt();

        const ustBar = document.createElement('div');
        ustBar.id = 'hediyye-ust-bar';
        ustBar.innerHTML = `
            <div class="hediyye-ust-sol">
                <div class="hediyye-ust-profil-ikon" id="hediyye-profil-ac-btn" title="Profilə bax">👤</div>
                <div class="hediyye-ust-metn">
                    <span class="hediyye-ust-basliq">Отправить подарок</span>
                    <span class="hediyye-ust-ad" id="hediyye-hedef-ad">Oyunçu</span>
                </div>
            </div>
            <button class="hediyye-ust-plus" id="hediyye-balans-plus-btn" title="Balans artır">+</button>
        `;

        const altPencere = document.createElement('div');
        altPencere.id = 'hediyye-alt-pencere';
        altPencere.innerHTML = `
            <div id="hediyye-grid-list"></div>
            <button id="hediyye-bagla-btn">✕</button>
        `;

        document.body.appendChild(ustBar);
        document.body.appendChild(altPencere);

        // Bağlama düyməsi
        document.getElementById('hediyye-bagla-btn').addEventListener('click', window.HediyyePenceresiBagla);
    }

    // 4. Qeydiyyatdan keçmiş hədiyyələri (opus.js, tac.js və s.) ekrana düzmək
    function hediyyeSiyahisiniCek() {
        const grid = document.getElementById('hediyye-grid-list');
        if (!grid) return;
        grid.innerHTML = '';

        // Sıra nömrəsinə görə düz (əgər sira verilibsə)
        const sirali = [...window.HediyyelerBaza].sort((a, b) => (a.sira || 99) - (b.sira || 99));

        if (sirali.length === 0) {
            grid.innerHTML = `<div style="grid-column: 1 / -1; text-align:center; color:#999; padding:30px 0;">Hələ hədiyyə faylı əlavə edilməyib</div>`;
            return;
        }

        sirali.forEach(hediyye => {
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
                // Hədiyyənin öz faylındakı göndərmə funksiyasını işə sal
                if (typeof hediyye.gonder === 'function') {
                    hediyye.gonder(window.SecilmisHediyyeOyuncu);
                }
            });
            grid.appendChild(item);
        });
    }

    // 5. Pəncərəni açmaq və bağlamaq üçün qlobal funksiyalar
    window.HediyyePenceresiAc = function (oyuncuMelumat) {
        htmlYarat();
        window.SecilmisHediyyeOyuncu = oyuncuMelumat;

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

    // Səhifə yüklənəndə hazır vəziyyətə gətir
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', htmlYarat);
    } else {
        htmlYarat();
    }
})();
