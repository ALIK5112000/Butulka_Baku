// js/oyun/klip-secim.js
import { YT_API_KEY, YT_REGION, KLIP_QIYMETI, KLIP_MAKS_SANIYE } from "../core/config.js";

const POPULYAR_KLIPLER = [
  { id: "dQw4w9WgXcQ", title: "Rick Astley - Never Gonna Give You Up", duration: 212, channel: "Rick Astley" },
  { id: "kJQP7kiw5Fk", title: "Luis Fonsi - Despacito ft. Daddy Yankee", duration: 281, channel: "Luis Fonsi" },
  { id: "JGwWNGJdvx8", title: "Ed Sheeran - Shape of You", duration: 233, channel: "Ed Sheeran" },
  { id: "RgKAFK5djSk", title: "Wiz Khalifa - See You Again ft. Charlie Puth", duration: 229, channel: "Wiz Khalifa" },
  { id: "OPf0YbXqDm0", title: "Mark Ronson - Uptown Funk ft. Bruno Mars", duration: 270, channel: "Mark Ronson" }
];

const PIPED_INSTANCES = [
  "https://pipedapi.kavin.rocks",
  "https://pipedapi.adminforge.de",
  "https://pipedapi.moomoo.me"
];

const KESH_KEY = "butulka_klip_kesh_v1";

function keshOxu() {
  try {
    return JSON.parse(localStorage.getItem(KESH_KEY) || "{}") || {};
  } catch {
    return {};
  }
}

function keshYaz(data) {
  try {
    localStorage.setItem(KESH_KEY, JSON.stringify(data));
  } catch {}
}

function vaxtFormat(san) {
  const s = Math.max(0, Math.floor(Number(san) || 0));
  const d = Math.floor(s / 60);
  const q = s % 60;
  return `${d}:${String(q).padStart(2, "0")}`;
}

function sekilUrl(id) {
  return `https://i.ytimg.com/vi/${encodeURIComponent(id)}/hqdefault.jpg`;
}

async function youtubeApiAxtar(sorğu) {
  if (!YT_API_KEY) return null;
  const u = new URL("https://www.googleapis.com/youtube/v3/search");
  u.searchParams.set("part", "snippet");
  u.searchParams.set("type", "video");
  u.searchParams.set("videoEmbeddable", "true");
  u.searchParams.set("maxResults", "16");
  u.searchParams.set("regionCode", YT_REGION || "AZ");
  u.searchParams.set("q", sorğu);
  u.searchParams.set("key", YT_API_KEY);

  const res = await fetch(u.toString());
  if (!res.ok) throw new Error("YT API xətası");
  const json = await res.json();
  const items = Array.isArray(json.items) ? json.items : [];
  return items
    .map((it) => ({
      id: it?.id?.videoId || "",
      title: it?.snippet?.title || "Musiqi",
      channel: it?.snippet?.channelTitle || "",
      duration: 0
    }))
    .filter((x) => x.id);
}

async function pipedAxtar(sorğu) {
  for (const base of PIPED_INSTANCES) {
    try {
      const controller = new AbortController();
      const t = setTimeout(() => controller.abort(), 4500);
      const url = `${base}/search?q=${encodeURIComponent(sorğu)}&filter=videos`;
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(t);
      if (!res.ok) continue;
      const data = await res.json();
      const list = Array.isArray(data?.items) ? data.items : [];
      const mapped = list
        .map((it) => {
          const rawUrl = String(it?.url || "");
          const match =
            rawUrl.match(/[?&]v=([^&]+)/) ||
            rawUrl.match(/\/watch\?v=([^&]+)/) ||
            rawUrl.match(/\/vi\/([^/]+)/);
          const id = it?.id || (match ? match[1] : "");
          const dur = Number(it?.duration || 0);
          return {
            id,
            title: String(it?.title || "Musiqi"),
            channel: String(it?.uploaderName || ""),
            duration: Number.isFinite(dur) ? dur : 0
          };
        })
        .filter((x) => x.id && (!x.duration || x.duration <= KLIP_MAKS_SANIYE));
      if (mapped.length) return mapped;
    } catch {}
  }
  return [];
}

async function mahniAxtar(sorğu) {
  const q = String(sorğu || "").trim();
  if (!q) return POPULYAR_KLIPLER;

  if (window.ButulkaKlipAxtaris && typeof window.ButulkaKlipAxtaris.axtar === "function") {
    try {
      const xarici = await window.ButulkaKlipAxtaris.axtar(q);
      if (Array.isArray(xarici) && xarici.length) return xarici;
    } catch {}
  }

  try {
    const apiList = await youtubeApiAxtar(q);
    if (apiList && apiList.length) return apiList;
  } catch {}

  const pipedList = await pipedAxtar(q);
  if (pipedList.length) return pipedList;

  return POPULYAR_KLIPLER.filter((x) => x.title.toLowerCase().includes(q.toLowerCase()));
}

function klipSifarisEt(klip) {
  const hedef = window.__klipHedef || null;
  window.__klipHedef = null;
  const kesh = keshOxu();
  const history = Array.isArray(kesh.history) ? kesh.history : [];
  kesh.history = [klip, ...history.filter((x) => x.id !== klip.id)].slice(0, 20);
  keshYaz(kesh);

  window.dispatchEvent(
    new CustomEvent("butulka:klip-ifa", {
      detail: {
        klip,
        qiymet: KLIP_QIYMETI,
        hedef
      }
    })
  );
}

(function initKlipPenceresi() {
  const pencere = document.getElementById("klipPenceresi");
  const baglaBtn = document.getElementById("kpBagla");
  const baslikEl = document.getElementById("kpBaslik");
  const axtarQutu = document.getElementById("kpAxtarQutu");
  const axtarInput = document.getElementById("kpAxtarInput");
  const siyahiEl = document.getElementById("kpSiyahi");

  const tesdiq = document.getElementById("klipTesdiq");
  const ktBagla = document.getElementById("ktBagla");
  const ktLegv = document.getElementById("ktLegv");
  const ktIfa = document.getElementById("ktIfa");
  const ktOnizle = document.getElementById("ktOnizle");
  const ktQiymet = document.getElementById("ktQiymet");
  const ktMetn = document.getElementById("ktMetn");
  const ktXeber = document.getElementById("ktXeber");

  if (!pencere || !siyahiEl) return;

  let aktivTab = "popular";
  let secilmisKlip = null;
  let axtarTimer = null;

  function sevimliMi(id) {
    const kesh = keshOxu();
    return Array.isArray(kesh.favorites) && kesh.favorites.some((x) => x.id === id);
  }

  function sevimliDeyis(klip) {
    const kesh = keshOxu();
    const favs = Array.isArray(kesh.favorites) ? kesh.favorites : [];
    const movcuddur = favs.some((x) => x.id === klip.id);
    kesh.favorites = movcuddur ? favs.filter((x) => x.id !== klip.id) : [klip, ...favs];
    keshYaz(kesh);
  }

  function tesdiqAc(klip) {
    secilmisKlip = klip;
    if (!tesdiq) return;
    if (ktQiymet) ktQiymet.textContent = String(KLIP_QIYMETI);
    if (ktMetn) ktMetn.textContent = ` — ${klip.title}`;
    if (ktOnizle) {
      ktOnizle.innerHTML = `<iframe src="https://www.youtube.com/embed/${encodeURIComponent(klip.id)}?autoplay=1&playsinline=1" allow="autoplay; encrypted-media" allowfullscreen></iframe>`;
    }
    if (ktXeber) {
      const kart = document.getElementById("klipKart");
      ktXeber.hidden = !(kart && !kart.hidden);
    }
    tesdiq.hidden = false;
  }

  function tesdiqBagla() {
    if (!tesdiq) return;
    tesdiq.hidden = true;
    if (ktOnizle) ktOnizle.innerHTML = "";
    secilmisKlip = null;
  }

  function kartlariCek(list, bosMetn) {
    siyahiEl.innerHTML = "";
    if (!Array.isArray(list) || !list.length) {
      siyahiEl.classList.add("bos");
      siyahiEl.innerHTML = `<div class="kp-xeta">${bosMetn || "Nəticə tapılmadı"}</div>`;
      return;
    }
    siyahiEl.classList.remove("bos");

    const frag = document.createDocumentFragment();
    list.forEach((klip) => {
      const card = document.createElement("div");
      card.className = "kp-kart";

      const resim = document.createElement("div");
      resim.className = "kp-resim";

      const img = document.createElement("img");
      img.src = sekilUrl(klip.id);
      img.alt = klip.title;
      img.loading = "lazy";
      img.onerror = () => {
        img.src = "images/avatar/nophoto.svg";
      };

      const ulduz = document.createElement("button");
      ulduz.type = "button";
      ulduz.className = "kp-ulduz";
      ulduz.textContent = sevimliMi(klip.id) ? "★" : "☆";
      ulduz.addEventListener("click", (e) => {
        e.stopPropagation();
        sevimliDeyis(klip);
        ulduz.textContent = sevimliMi(klip.id) ? "★" : "☆";
        if (aktivTab === "favorites") tabYukle("favorites");
      });

      resim.append(img, ulduz);
      if (klip.duration > 0) {
        const muddet = document.createElement("span");
        muddet.className = "kp-muddet";
        muddet.textContent = vaxtFormat(klip.duration);
        resim.appendChild(muddet);
      }

      const ad = document.createElement("div");
      ad.className = "kp-ad";
      ad.textContent = klip.title;

      card.append(resim, ad);
      card.addEventListener("click", () => tesdiqAc(klip));
      frag.appendChild(card);
    });

    siyahiEl.appendChild(frag);
  }

  async function tabYukle(tab) {
    aktivTab = tab;
    pencere.querySelectorAll(".kp-tab").forEach((b) => {
      b.classList.toggle("aktiv", b.dataset.tab === tab);
    });

    if (axtarQutu) axtarQutu.hidden = tab !== "search";

    const kesh = keshOxu();
    if (tab === "popular") {
      if (baslikEl) baslikEl.textContent = "Populyar kliplər";
      kartlariCek(POPULYAR_KLIPLER, "Populyar siyahı boşdur");
      return;
    }
    if (tab === "favorites") {
      if (baslikEl) baslikEl.textContent = "Sevimli kliplər";
      kartlariCek(kesh.favorites || [], "Hələ sevimli klip əlavə edilməyib");
      return;
    }
    if (tab === "history") {
      if (baslikEl) baslikEl.textContent = "Son qoşulan kliplər";
      kartlariCek(kesh.history || [], "Hələ klip qoşulmayıb");
      return;
    }
    if (tab === "search") {
      if (baslikEl) baslikEl.textContent = "YouTube-da mahnı axtar";
      const q = axtarInput ? axtarInput.value.trim() : "";
      if (!q) {
        kartlariCek(POPULYAR_KLIPLER, "Mahnı adı yazın");
        return;
      }
      siyahiEl.classList.add("bos");
      siyahiEl.textContent = "Axtarılır...";
      const tapilan = await mahniAxtar(q);
      kartlariCek(tapilan, `"${q}" üzrə mahnı tapılmadı`);
    }
  }

  function pencereAc(ilkTab = "popular") {
    pencere.hidden = false;
    tabYukle(ilkTab);
    if (ilkTab === "search" && axtarInput) {
      setTimeout(() => axtarInput.focus(), 60);
    }
  }

  function pencereBagla() {
    pencere.hidden = true;
    tesdiqBagla();
  }

  pencere.querySelectorAll(".kp-tab").forEach((btn) => {
    btn.addEventListener("click", () => tabYukle(btn.dataset.tab || "popular"));
  });

  if (axtarInput) {
    axtarInput.addEventListener("input", () => {
      clearTimeout(axtarTimer);
      axtarTimer = setTimeout(() => {
        if (aktivTab === "search") tabYukle("search");
      }, 320);
    });
  }

  baglaBtn?.addEventListener("click", pencereBagla);
  ktBagla?.addEventListener("click", tesdiqBagla);
  ktLegv?.addEventListener("click", tesdiqBagla);
  ktIfa?.addEventListener("click", () => {
    if (!secilmisKlip) return;
    const gonderilecek = secilmisKlip;
    tesdiqBagla();
    pencereBagla();
    klipSifarisEt(gonderilecek);
  });

  document.getElementById("musiqiBtn1")?.addEventListener("click", () => pencereAc("popular"));
  document.getElementById("musiqiBtn2")?.addEventListener("click", () => pencereAc("search"));

  window.ButulkaKlipPencere = {
    ac: pencereAc,
    bagla: pencereBagla
  };
})();
