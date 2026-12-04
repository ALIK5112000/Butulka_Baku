import { masaniBasla } from "./masa.js";

// Masa dəyişəndə: yalnız logo və fon görünür, yükləmə barı yoxdur
const tez = location.search.includes("masa=");

// Fon naxışı (tək DOM əlavəsi ilə sürətli yaradılır)
const emojiler = ["🍾", "💋", "🎁", "👑", "🎵", "❤️"];
const naxis = document.getElementById("naxis");
if (naxis) {
  const frag = document.createDocumentFragment();
  for (let i = 0; i < 120; i++) {
    const s = document.createElement("span");
    s.textContent = emojiler[i % emojiler.length];
    frag.appendChild(s);
  }
  naxis.appendChild(frag);
}

let acildi = false;
function oyunuAc() {
  if (acildi) return;
  acildi = true;
  const ye = document.getElementById("yuklemeEkrani");
  const oe = document.getElementById("oyunEkrani");
  if (ye) ye.classList.remove("aktiv");
  if (oe) oe.classList.add("aktiv");
}

if (tez) {
  const bar = document.querySelector(".bar");
  if (bar) bar.style.display = "none";
  masaniBasla().then(oyunuAc, oyunuAc);
  setTimeout(oyunuAc, 2500);
} else {
  const barDolu = document.getElementById("barDolu");
  let faiz = 0;
  let masaHazirdir = false;

  masaniBasla().then(
    () => {
      masaHazirdir = true;
      if (faiz >= 60) {
        faiz = 100;
        if (barDolu) barDolu.style.width = "100%";
        setTimeout(oyunuAc, 120);
      }
    },
    () => {
      masaHazirdir = true;
    }
  );

  const timer = setInterval(() => {
    faiz += masaHazirdir ? 25 : 8;
    if (barDolu) barDolu.style.width = Math.min(faiz, 100) + "%";
    if (faiz >= 100) {
      clearInterval(timer);
      setTimeout(oyunuAc, 150);
    }
  }, 80);

  setTimeout(oyunuAc, 3200);
}
