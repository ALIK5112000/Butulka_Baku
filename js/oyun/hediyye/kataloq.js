/* js/oyun/hediyye/kataloq.js — Bütün hədiyyələrin yığcam siyahısı */
export const HEDIYYE_KATALOQ = [
  // ==================== 1. BAŞ ÜSTÜ (Tac, Papaq və s.) ====================
  {
    id: 'tac',
    ad: 'Tac',
    zona: 'bas_ustu',
    qiymet: 3,
    sira: 6,
    sekil: 'images/hediyye/tac.png',
    sesAt: 'sesler/tac_ucus.mp3',
    sesDus: 'sesler/tac_dusme.mp3'
  },

  // ==================== 2. KƏNAR ALT / İÇKİLƏR (Kokteyl, Viski, Çay, Kofe, Süd, Şərab) ====================
  {
    id: 'koktel',
    ad: 'Kokteyl',
    zona: 'kenar_alt',
    effekt: 'dolma',
    qiymet: 2,
    urekBonus: 1,
    sira: 3,
    sekil: 'images/hediyye/koktel_pencere.png',
    ucanSekil: 'images/hediyye/koktel.png',
    sesAt: 'sesler/koktel_getme.mp3',
    sesDus: 'sesler/koktel_dusme.mp3'
  },
  {
    id: 'viski',
    ad: 'Viski',
    zona: 'kenar_alt',
    effekt: 'dolma',
    qiymet: 1,
    urekBonus: 0,
    sira: 4,
    sekil: 'images/hediyye/viski_pencere.png',
    bosSekil: 'images/hediyye/viski_bos.png',
    ucanSekil: 'images/hediyye/viski.png',
    sesAt: 'sesler/viski_ucus.mp3',
    sesDus: 'sesler/viski_dusme.mp3'
  },
  {
    id: 'cay',
    ad: 'Çay',
    zona: 'kenar_alt',
    effekt: 'dolma',
    qiymet: 1,
    urekBonus: 0,
    sira: 5,
    sekil: 'images/hediyye/cay.png',
    bosSekil: 'images/hediyye/cay_bos.png',
    ucanSekil: 'images/hediyye/cay.png',
    sesAt: 'sesler/cay.mp3',
    sesDus: 'sesler/cay_dusme.mp3'
  },
  {
    id: 'kofe',
    ad: 'Kofe',
    zona: 'kenar_alt',
    effekt: 'duz',
    qiymet: 1,
    urekBonus: 0,
    sira: 6,
    sekil: 'images/hediyye/kofe.png',
    ucanSekil: 'images/hediyye/kofe.png',
    sesAt: 'sesler/kofe_getme.mp3',
    sesDus: 'sesler/kofe_dusme.mp3'
  },
  {
    id: 'sud',
    ad: 'Süd',
    zona: 'kenar_alt',
    effekt: 'dolma',
    qiymet: 1,
    urekBonus: 0,
    sira: 7,
    sekil: 'images/hediyye/sud.png',
    bosSekil: 'images/hediyye/sud_bos.png',
    ucanSekil: 'images/hediyye/sud.png',
    sesAt: 'sesler/sud.mp3',
    sesDus: 'sesler/sud_dusme.mp3'
  },
  {
    id: 'serab',
    ad: 'Şərab',
    zona: 'kenar_alt',
    effekt: 'dolma',
    qiymet: 1,
    urekBonus: 0,
    sira: 8,
    sekil: 'images/hediyye/serab.png',
    bosSekil: 'images/hediyye/serab_bos.png',
    ucanSekil: 'images/hediyye/serab.png',
    sesAt: 'sesler/serab.mp3',
    sesDus: 'sesler/serab_dusme.mp3'
  },

  // ==================== 3. ŞƏKİL ÜSTÜ (Avatar üzərinə yapışanlar) ====================
  {
    id: 'pomidor',
    ad: 'Pomidor',
    zona: 'sekil_ustu',
    tip: 'firlanan',
    qiymet: 1,
    sira: 4,
    sekil: 'images/hediyye/pomidor.png',
    ezikSekil: 'images/hediyye/pomidor_ezik.png',
    ezikOlcek: 0.85,
    sesAt: 'sesler/tomato.mp3',
    sesDus: 'sesler/tomato_dusme.mp3'
  },
  {
    id: 'gul',
    ad: 'Gül',
    zona: 'sekil_ustu',
    tip: 'duz',
    qiymet: 1,
    sira: 5,
    olcu: 0.345,
    sekil: 'images/hediyye/gul.png',
    sekiller: [
      'images/hediyye/gul.png',
      'images/hediyye/gul_qirmizi.png',
      'images/hediyye/gul_romashka.png'
    ],
    sesAt: 'sesler/gul.mp3',
    sesDus: 'sesler/gul_dusme.mp3'
  },
  {
    id: 'topaz',
    ad: 'Topaz',
    zona: 'sekil_ustu',
    tip: 'duz',
    qiymet: 1,
    sira: 6,
    olcu: 0.32,
    sekil: 'images/hediyye/topaz_dair_firuze.png',
    sekiller: [
      'images/hediyye/topaz_dair_benovse.png', 'images/hediyye/topaz_dair_firuze.png',
      'images/hediyye/topaz_dair_mavi.png',    'images/hediyye/topaz_dair_pembe.png',
      'images/hediyye/topaz_dair_qirmizi.png', 'images/hediyye/topaz_dair_yasil.png',
      'images/hediyye/topaz_romb_benovse.png', 'images/hediyye/topaz_romb_firuze.png',
      'images/hediyye/topaz_romb_mavi.png',    'images/hediyye/topaz_romb_pembe.png',
      'images/hediyye/topaz_romb_qirmizi.png', 'images/hediyye/topaz_romb_yasil.png',
      'images/hediyye/topaz_urek_benovse.png', 'images/hediyye/topaz_urek_firuze.png',
      'images/hediyye/topaz_urek_mavi.png',    'images/hediyye/topaz_urek_pembe.png',
      'images/hediyye/topaz_urek_qirmizi.png', 'images/hediyye/topaz_urek_yasil.png'
    ],
    sesAt: 'sesler/topaz.mp3',
    sesDus: 'sesler/topaz_dusme.mp3'
  },
  {
    id: 'meymun',
    ad: 'Meymun',
    zona: 'sekil_ustu',
    tip: 'firlanan',
    qiymet: 1,
    sira: 7,
    sonOlcek: 0.70,
    sekil: 'images/hediyye/meymun.png',
    sesAt: 'sesler/meymun.mp3',
    sesDus: 'sesler/meymun_dusme.mp3'
  },
  {
    id: 'begamot',
    ad: 'Begemot',
    zona: 'sekil_ustu',
    tip: 'firlanan',
    qiymet: 1,
    sira: 8,
    sonOlcek: 0.76,
    sekil: 'images/hediyye/begamot.png',
    sesAt: 'sesler/begamot-ucus.mp3',
    sesDus: 'sesler/begamot-qonma.mp3'
  },
  {
    id: 'ordek',
    ad: 'Ördək',
    zona: 'sekil_ustu',
    tip: 'firlanan',
    qiymet: 1,
    sira: 8,
    sonOlcek: 0.70,
    sekil: 'images/hediyye/ordek.png',
    sesAt: 'sesler/ordek.mp3',
    sesDus: 'sesler/ordek_dusme.mp3'
  },
  {
    id: 'qurbaga',
    ad: 'Qurbağa',
    zona: 'sekil_ustu',
    tip: 'firlanan',
    qiymet: 2,
    sira: 8,
    ucusSaniye: 4.95,
    ucusUstu: 2.4,
    sonOlcek: 0.65,
    sekil: 'images/hediyye/qurbaga.png',
    sesAt: 'sesler/qurbaga.mp3',
    sesDus: 'sesler/qurbaga_dusme.mp3'
  },
  {
    id: 'pinqvin',
    ad: 'Pinqvin',
    zona: 'sekil_ustu',
    tip: 'firlanan',
    qiymet: 1,
    sira: 9,
    sonOlcek: 0.70,
    sekil: 'images/hediyye/pinqvin.png',
    sesAt: 'sesler/pinqvin.mp3',
    sesDus: 'sesler/pinqvin_dusme.mp3'
  },
  {
    id: 'ciyelek',
    ad: 'Çiyələk',
    zona: 'sekil_ustu',
    tip: 'firlanan',
    qiymet: 1,
    sira: 10,
    olcu: 0.345,
    sekil: 'images/hediyye/ciyelek.png',
    sesAt: 'sesler/ciyelek.mp3',
    sesDus: 'sesler/ciyelek_dusme.mp3'
  },
  {
    id: 'opus',
    ad: 'Öpüş',
    zona: 'sekil_ustu',
    tip: 'opus',
    qiymet: 1,
    sira: 10,
    sekil: 'images/hediyye/opus.png',
    sesAt: 'sesler/opus_ucus.mp3',
    sesDus: 'sesler/opus_dusme.mp3'
  }
];
