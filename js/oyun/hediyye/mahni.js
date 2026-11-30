// js/oyun/hediyye/mahni.js
// Hədiyyə pəncərəsində "Mahnı" ikonu. Hələlik basanda heç nə olmur (sonra funksiya əlavə olunacaq).
const QIYMET = 5;

window.HediyyeElaveEt({
    id: "mahni",
    ad: "Mahnı",
    sekil: "images/hediyye/mahni.png",
    qiymet: QIYMET,
    sira: 60,

    gonder(hedef) {
        // Hələlik boşdur: basanda heç yerə girmir, pəncərə də bağlanmır
    }
});
