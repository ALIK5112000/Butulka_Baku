/* ayarlar.js — hediyye.js-dən ayrılıb (js/oyun/hediyye/). Kod dəyişdirilməyib, yalnız import/export əlavə olunub. */

/* ---------- AYARLAR ---------- */
export const SEKIL_PAPKA = "images/hediyye/";

/* YER (ZONA) QAYDASI: hədiyyələr yalnız EYNİ yerə düşən başqa növ hədiyyə ilə bir-birini solub silir.
   "yuz"   = şəklin üstünə düşənlər (öpüş, pomidor, çiyələk, topaz) – bir-birini əvəz edir.
   "bas"   = başa qoyulan (tac, kovboy papağı, rasta papağı) – yalnız başa qoyulan başqa hədiyyə köhnəni silir.
   "yan"   = şəklin sağ-aşağı yanı (kokteyl və soska) – bu yerə düşən başqa növ hədiyyə (kokteyl ↔ soska) köhnəni silir,
             eyni növ (kokteyl→kokteyl, soska→soska) də köhnəni əvəz edir.
   "ordek" = ördəyin öz zonası – yalnız yeni ördək köhnə ördəyi əvəz edir.
   Yeni hədiyyə üçün zona yazılmasa, ona ayrıca yer verilir (heç kimi silmir, heç kim onu silmir). */
export const zonaDe = g => g.zona || g.qrup || g.id;

/* GÖNDƏRMƏ ANINDA SOLMA: burada adı yazılan zonalarda köhnə hədiyyə, yeni hədiyyə DÜŞƏNDƏ yox, GÖNDƏRİLƏN anda solmağa başlayır
   (kokteyl belə solurdu, soska da eləcə solur). Başqa zonalar ("yuz", "bas") əvvəlki kimi yeni hədiyyənin düşmə anında solur;
   onları da bu şəkildə solmaq istəsən zonanın adını bura yaz, məsələn { yan: true, yuz: true }.
   Bütöv zonanı dəyişmədən TƏK BİR hədiyyəni belə solmaq üçün hədiyyənin özünə gonderSolma: true yaz (rasta papağı belədir):
   o hədiyyə başqa hədiyyə ilə əvəz olunanda, əvəz edən GÖNDƏRİLƏN anda solmağa başlayır. */
export const ZONA_GONDER_SOLMA = { yan: true };

export const SES_PAPKA = "sesler/";

/* ÇATDA HƏDİYYƏ SƏTRİ: eyni göndərən → eyni alan → eyni hədiyyə ardıcıl bu müddət (ms) ərzində göndərilirsə
   yeni sətir açılmır, mövcud sətrin sayı (xN) artır. Basıb saxlayanda sətir tək qalır və say artır. */
export const CHAT_PENCERE = 3500;

export const QAL_OMUR = 15000, QAL_SOLMA = 2500, QAL_ADDIM = 400;

/* Başqa növ hədiyyə düşəndə şəkildəki köhnə növün hədiyyələri (məs. topaz atılanda pomidor) ən köhnədən başlayaraq
   bir-bir solur, YENİ atılan növ qalır. Solmaların başlanğıcı arasında CAPRAZ_ADDIM ms (çox olsa CAPRAZ_PENCERE-yə sıxılır). */
export const CAPRAZ_ADDIM = 600, CAPRAZ_PENCERE = 20000;

/* şəklin üstündə TƏK nöqtədə oturan hədiyyələr (hər alan üçün yer sabitdir: noqte() hesablayır, bazaya təsadüfi yer yazılmır) */
export const SABIT_YER = g => !!(g.koktel || g.soska || g.ordek || g.oyuncaq);

/* "stk" üslubunda (şrift ölçüsü + noqte ilə) çəkilən hədiyyələr */
export const STK_NOV = g => !!(g.yapis || g.koktel || g.soska || g.ordek || g.oyuncaq);

/* basıb saxlama: bu müddətdən uzun saxlasa davamlı göndərməyə başlayır, sonra hər ARALIQ ms-dən bir göndərir */
export const BASMA_GECIKME = 300;

export const BASMA_ARALIQ = 320;

/* bir neçə barmaqla eyni anda göndərəndə bazaya yazmalar arasında ən azı bu qədər ms fasilə (biri o birini ÜSTÜNDƏN yazıb
   itirməsin deyə: hər göndərən üçün bazada tək "hediyye/{uid}" qovluğu var) */
export const YAZ_ARALIQ = 90;

export const OTURAN_SEKIL = {
  g15: SEKIL_PAPKA + "tac2.png",
  g3: SEKIL_PAPKA + "pomidor_ezik.png"
};

export const KLIP_QIYMETI = 9, MAHNI_QIYMETI = 5;
