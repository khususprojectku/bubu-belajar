/**
 * Konfigurasi Aplikasi Bubu Belajar / Bubu Kids
 *
 * CATATAN MONETISASI (Sakelar Paywall):
 * Selama fase Web Beta / Uji Coba, `unlockAll` diset ke `true`
 * sehingga SEMUA fitur gratis 100% tanpa batas.
 * Nanti saat rilis komersial di Play Store, ubah `unlockAll: false`
 * dan tentukan batas gratis pada `freeLimits`.
 */
export const APP_CONFIG = {
  appNameId: 'Bubu Belajar',
  appNameEn: 'Bubu Kids',
  version: '1.1.0-beta',
  defaultLanguage: 'id',
  supportedLanguages: ['id', 'en'],
  isBetaFree: true,
  unlockAll: true,
  freeLimits: {
    letters: 6,
    syllables: 2,
    numbers: 5,
    mathLevels: 5,
  },
  timerOptions: [0, 10, 15, 20, 30], // menit (0 = tanpa batas)
};

export function isItemUnlocked(category, index) {
  if (APP_CONFIG.unlockAll) return true;
  const limit = APP_CONFIG.freeLimits[category];
  if (limit == null) return true;
  return index < limit;
}
