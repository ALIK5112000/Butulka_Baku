// js/oyun/hediyye/opus.js
import { doc, runTransaction } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { ref, push, onChildAdded, onValue } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js";

(async function () {
    const HEDIYYE_ID = "opus";
    const SEKIL_YOLU = "images/hediyye/opus.png";
    const SES_YOLU = "sesler/opus.mp3";
    const QIYMET = 1;

    const UCHUSH_MUDDETI = 1400;   // Göndərəndən hədəfə uçuş müddəti (1.4 san)
    const QALMA_MUDDETI = 16000;   // Şəklin sağ alt küncündə qalma və tədricən solma müddəti (16 san)
    const MAX_EYNI_ANDA = 6;

    // 1. ÖNCƏ HƏDİYYƏNİ PƏNCƏRƏYƏ QEYDİYYATDAN KEÇİR (dərhal görünsün!)
    function qeydiyyatEt() {
        if (typeof window.HediyyeElaveEt === "function") {
            window.HediyyeElaveEt({
                id: HEDIYYE_ID,
                ad: "Öpüş",
                sekil: SEKIL_YOLU,
                qiymet: QIYMET,
                kateqoriya: "tum",
                sira: 12,
                gonder: opusGonder
            });
        } else {
            setTimeout(qeydiyyatEt, 80);
        }
    }
    qeydiyyatEt();

    // 2. Firebase və Config modullarını yüklə
    let fsdb = null, rtdb = null, MASA_NOMRESI = "masa1";
    try {
        const fb = await import("../../core/firebase.js");
        fsdb = fb.fsdb;
        rtdb = fb.rtdb;
    } catch (e1) {
        try {
            const fb2 = await import("../core/firebase.js");
            fsdb = fb2.fsdb;
            rtdb = fb2.rtdb;
        } catch (e2) {
            console.error("firebase.js tapılmadı:", e2);
        }
    }

    try {
        const cfg = await import("../../core/config.js");
        if (cfg.MASA_NOMRESI) MASA_NOMRESI = cfg.MASA_NOMRESI;
    } catch (e1) {
        try {
            const cfg2 = await import("../core/config.js");
            if (cfg2.MASA_NOMRESI) MASA_NOMRESI = cfg2.MASA_NOMRESI;
        } catch (e2) {}
    }

    const sesObj = new Audio(SES_YOLU);
    sesObj.preload = "auto";

    function sesCal() {
        try {
            const s = sesObj.cloneNode();
            s.volume = 1;
            s.play().catch(() => {});
        } catch (e) {}
    }

    function menimMelumatim() {
        try {
            const c = JSON.parse(localStorage.getItem("currentUser")) || {};
            return {
                uid: c.docId ? String(c.docId) : null,
                ad: c.ad || c.name || "Oyunçu"
            };
        } catch (e) {
            return { uid: null, ad: "Oyunçu" };
        }
    }

    function stilleriElaveEt() {
        if (document.getElementById("hediyye-opus-css")) return;
        const st = document.createElement("style");
        st.id = "hediyye-opus-css";
        st.textContent = `
            .opus-ucan {
                position: fixed;
                left: 0;
                top: 0;
                pointer-events: none;
                z-index: 9500;
                will-change: transform, opacity;
                filter: drop-shadow(0 2px 4px rgba(0,0,0,0.28));
            }
            .opus-ucan img {
                width: 100%;
                height: 100%;
                object-fit: contain;
                display: block;
            }
            .opus-yapishqan {
                position: absolute;
                right: -6%;
                bottom: -4%;
                width: 46%;
                height: 46%;
                pointer-events: none;
                z-index: 15;
                transform-origin: center center;
                will-change: transform, opacity;
                filter: drop-shadow(0 1px 3px rgba(0,0,0,0.35));
            }
            .opus-yapishqan img {
                width: 100%;
                height: 100%;
                object-fit: contain;
                display: block;
            }
        `;
        document.head.appendChild(st);
    }
    stilleriElaveEt();

    function oyuncuElementiTap(uid) {
        if (!uid) return null;
        const sUid = String(uid);
        const ortalar = document.querySelectorAll("#masa .orta.goster");
        for (const o of ortalar) {
            if (o.dataset && String(o.dataset.uid) === sUid) return o;
        }
        return document.querySelector(`#masa .yer.dolu[data-uid="${sUid}"]`) || null;
    }

    function sekileYapisdir(hedefUid, baslangicVaxti) {
        const yerEl = oyuncuElementiTap(hedefUid);
        if (!yerEl) return;

        const fotoQutu = yerEl.querySelector(".foto") || yerEl;
        if (getComputedStyle(fotoQutu).position === "static") {
            fotoQutu.style.position = "relative";
        }

        const kecen = Date.now() - (baslangicVaxti || Date.now());
        const qalan = QALMA_MUDDETI - kecen;
        if (qalan <= 200) return;

        const movcudlar = fotoQutu.querySelectorAll(".opus-yapishqan");
        if (movcudlar.length >= MAX_EYNI_ANDA) {
            movcudlar[0].remove();
        }

        const iz = document.createElement("div");
        iz.className = "opus-yapishqan";
        const bucaq = (Math.random() * 14 - 7).toFixed(1);
        iz.innerHTML = `<img src="${SEKIL_YOLU}" alt="" draggable="false">`;
        fotoQutu.appendChild(iz);

        if (kecen < 400) {
            iz.animate([
                { transform: `scale(1.45) rotate(${bucaq}deg)`, opacity: 0.7 },
                { transform: `scale(0.92) rotate(${bucaq}deg)`, opacity: 1, offset: 0.65 },
                { transform: `scale(1) rotate(${bucaq}deg)`, opacity: 1 }
            ], {
                duration: 350,
                easing: "cubic-bezier(0.2, 1.4, 0.4, 1)",
                fill: "forwards"
            });
        } else {
            iz.style.transform = `scale(1) rotate(${bucaq}deg)`;
        }

        const solmaAnim = iz.animate([
            { opacity: 1, offset: 0 },
            { opacity: 1, offset: 0.35 },
            { opacity: 0.45, offset: 0.72 },
            { opacity: 0, offset: 1 }
        ], {
            duration: qalan,
            easing: "linear",
            fill: "forwards"
        });

        solmaAnim.onfinish = () => {
            iz.remove();
        };
    }

    function ucusAnimasiyasi(gonderenUid, hedefUid) {
        const hedefEl = oyuncuElementiTap(hedefUid);
        if (!hedefEl) return;

        const hedefFoto = hedefEl.querySelector(".foto") || hedefEl;
        const hRect = hedefFoto.getBoundingClientRect();
        if (!hRect.width) return;

        const endW = hRect.width * 0.46;
        const endH = hRect.height * 0.46;
        const endX = hRect.right - endW * 0.88;
        const endY = hRect.bottom - endH * 0.88;

        const gonderenEl = oyuncuElementiTap(gonderenUid);
        let startX = window.innerWidth * 0.2;
        let startY = window.innerHeight * 0.35;

        if (gonderenEl) {
            const gFoto = gonderenEl.querySelector(".foto") || gonderenEl;
            const gRect = gFoto.getBoundingClientRect();
            if (gRect.width) {
                const startW = gRect.width * 0.42;
                startX = gRect.left + (gRect.width - startW) / 2;
                startY = gRect.top + (gRect.height - startW) / 2;
            }
        }

        const midX = (startX + endX) / 2;
        const midY = Math.min(startY, endY) - window.innerHeight * 0.045;

        const ucan = document.createElement("div");
        ucan.className = "opus-ucan";
        ucan.style.width = endW + "px";
        ucan.style.height = endH + "px";
        ucan.innerHTML = `<img src="${SEKIL_YOLU}" alt="" draggable="false">`;
        document.body.appendChild(ucan);

        const anim = ucan.animate([
            { transform: `translate(${startX}px, ${startY}px) scale(0.75) rotate(-10deg)`, opacity: 0.25, offset: 0 },
            { transform: `translate(${startX + (midX - startX) * 0.35}px, ${startY + (midY - startY) * 0.45}px) scale(1.12) rotate(4deg)`, opacity: 1, offset: 0.25 },
            { transform: `translate(${midX}px, ${midY}px) scale(1.18) rotate(-3deg)`, opacity: 1, offset: 0.55 },
            { transform: `translate(${endX}px, ${endY}px) scale(1.05) rotate(0deg)`, opacity: 1, offset: 1 }
        ], {
            duration: UCHUSH_MUDDETI,
            easing: "cubic-bezier(0.25, 0.85, 0.35, 1)",
            fill: "forwards"
        });

        anim.onfinish = () => {
            ucan.remove();
            sesCal();
            sekileYapisdir(hedefUid, Date.now());
        };
    }

    function urekEkrandaYenile(yeniSay) {
        if (typeof window.urekYaz === "function") {
            window.urekYaz(yeniSay);
        } else {
            const el = document.getElementById("urekSayi");
            if (el) el.textContent = yeniSay;
        }
    }

    function urekEkrandanOxu() {
        const el = document.getElementById("urekSayi");
        return el ? (parseInt(el.textContent, 10) || 0) : 0;
    }

    let gonderilir = false;
    async function opusGonder(hedefOyuncu, secimler) {
        const men = menimMelumatim();
        if (!men.uid || !hedefOyuncu || !hedefOyuncu.uid) return;
        if (String(men.uid) === String(hedefOyuncu.uid)) return;
        if (gonderilir) return;

        const say = Math.max(1, Math.min(99, Number(secimler?.say) || 1));
        const umumiQiymet = QIYMET * say;

        if (urekEkrandanOxu() < umumiQiymet) {
            if (window.HeartShop && typeof window.HeartShop.open === "function") {
                window.HeartShop.open();
            } else {
                alert("Bonus ürəyiniz çatmır!");
            }
            return;
        }

        if (!fsdb || !rtdb) {
            ucusAnimasiyasi(men.uid, String(hedefOyuncu.uid));
            return;
        }

        gonderilir = true;
        const evvelkiUrek = urekEkrandanOxu();
        urekEkrandaYenile(evvelkiUrek - umumiQiymet);

        try {
            await runTransaction(fsdb, async (tx) => {
                const gonderenRef = doc(fsdb, "users", men.uid);
                const hedefRef = doc(fsdb, "users", String(hedefOyuncu.uid));

                const [gSnap, hSnap] = await Promise.all([tx.get(gonderenRef), tx.get(hedefRef)]);
                const gData = gSnap.data() || {};
                const hData = hSnap.data() || {};

                const movcudHearts = Number(gData.hearts) || 0;
                if (movcudHearts < umumiQiymet) {
                    throw new Error("YETMIR");
                }

                tx.update(gonderenRef, {
                    hearts: movcudHearts - umumiQiymet
                });

                if (hSnap.exists()) {
                    tx.update(hedefRef, {
                        kisses: (Number(hData.kisses) || 0) + say,
                        giftsReceived: (Number(hData.giftsReceived) || 0) + say
                    });
                }
            });

            const effektRef = ref(rtdb, `masalar/${MASA_NOMRESI}/hediyye_effekt`);
            for (let i = 0; i < say; i++) {
                setTimeout(() => {
                    push(effektRef, {
                        tip: HEDIYYE_ID,
                        gonderenUid: men.uid,
                        gonderenAd: men.ad,
                        hedefUid: String(hedefOyuncu.uid),
                        hedefAd: hedefOyuncu.ad || hedefOyuncu.name || "Oyunçu",
                        vaxt: Date.now()
                    });
                }, i * 260);
            }

            if (secimler?.rejim === "manual" && typeof window.HediyyePenceresiBagla === "function") {
                window.HediyyePenceresiBagla();
            }
        } catch (err) {
            urekEkrandaYenile(evvelkiUrek);
            if (err && err.message === "YETMIR") {
                if (window.HeartShop && typeof window.HeartShop.open === "function") {
                    window.HeartShop.open();
                }
            } else {
                console.error("Öpüş göndərmə xətası:", err);
            }
        } finally {
            gonderilir = false;
        }
    }

    if (rtdb) {
        const dinlemeBaslangici = Date.now();
        const effektListRef = ref(rtdb, `masalar/${MASA_NOMRESI}/hediyye_effekt`);
        onChildAdded(effektListRef, (snap) => {
            const data = snap.val();
            if (!data || data.tip !== HEDIYYE_ID) return;

            const yas = Date.now() - (Number(data.vaxt) || 0);
            if (data.vaxt >= dinlemeBaslangici - 2000 && yas < 4000) {
                ucusAnimasiyasi(data.gonderenUid, data.hedefUid);
            } else if (yas < QALMA_MUDDETI) {
                sekileYapisdir(data.hedefUid, Number(data.vaxt));
            }
        });

        let evvelkiOturacaqlar = {};
        onValue(ref(rtdb, `masalar/${MASA_NOMRESI}/oturacaqlar`), (snap) => {
            const yeni = snap.val() || {};
            for (const k in evvelkiOturacaqlar) {
                const uid = evvelkiOturacaqlar[k]?.uid;
                if (!uid) continue;
                const kohneEl = document.querySelector(`#masa .yer-${k} .foto`) || document.querySelector(`#masa .yer-${k}`);
                if (!kohneEl) continue;
                const izler = kohneEl.querySelectorAll(".opus-yapishqan");
                if (izler.length > 0) {
                    const yeniYer = oyuncuElementiTap(uid);
                    const yeniFoto = yeniYer ? (yeniYer.querySelector(".foto") || yeniYer) : null;
                    if (yeniFoto && yeniFoto !== kohneEl) {
                        if (getComputedStyle(yeniFoto).position === "static") yeniFoto.style.position = "relative";
                        izler.forEach(iz => yeniFoto.appendChild(iz));
                    }
                }
            }
            evvelkiOturacaqlar = yeni;
        });
    }
})();
