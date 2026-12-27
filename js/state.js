/**
 * Penyimpanan Lokal (Offline-First) untuk Progres Anak & Pengaturan Orang Tua
 */
const STORAGE_KEY = 'bubu_belajar_state_v1';

const DEFAULT_STATE = {
  childName: 'Adek',
  stars: 0,
  totalCompleted: 0,
  completedLetters: [],     // ['A', 'B', ...]
  completedSyllables: [],   // ['b', 'c', ...]
  completedWords: [],       // ['BUKU', ...]
  completedTracing: [],     // ['A', '1', ...]
  completedNumbers: [],     // [1, 2, ...]
  completedMath: 0,         // jumlah soal matematika benar
  completedQuiz: 0,         // jumlah soal tebak seru benar
  completedStories: [],     // ['s1', ...]
  ownedAccessories: ['none'],
  equippedAccessory: 'none',
  unlockedStickers: [],     // ['star_first', ...]
  settings: {
    lang: 'id',             // 'id' | 'en'
    sfxEnabled: true,
    voiceEnabled: true,
    bgmEnabled: false,      // default mati agar tenang, bisa dinyalakan 1 ketuk
    timerMinutes: 15,       // Timer Tidur Otomatis (menit)
  },
  streakDays: 1,
  lastPlayDate: new Date().toISOString().slice(0, 10),
};

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_STATE);
    const parsed = JSON.parse(raw);
    return {
      ...structuredClone(DEFAULT_STATE),
      ...parsed,
      settings: {
        ...DEFAULT_STATE.settings,
        ...(parsed.settings || {}),
      },
    };
  } catch {
    return structuredClone(DEFAULT_STATE);
  }
}

export const state = loadState();

export function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Abaikan jika storage penuh / mode privat
  }
}

export function addStars(amount = 1) {
  state.stars += amount;
  state.totalCompleted += 1;
  saveState();
  return state.stars;
}

export function markUnique(listKey, value, starsReward = 1) {
  if (!Array.isArray(state[listKey])) state[listKey] = [];
  const isNew = !state[listKey].includes(value);
  if (isNew) {
    state[listKey].push(value);
    state.stars += starsReward;
    state.totalCompleted += 1;
    saveState();
  }
  return isNew;
}

export function unlockSticker(id) {
  if (!state.unlockedStickers.includes(id)) {
    state.unlockedStickers.push(id);
    saveState();
    return true;
  }
  return false;
}

export function resetProgress() {
  const keptSettings = { ...state.settings };
  const keptName = state.childName;
  const fresh = structuredClone(DEFAULT_STATE);
  fresh.settings = keptSettings;
  fresh.childName = keptName;
  Object.keys(state).forEach((k) => delete state[k]);
  Object.assign(state, fresh);
  saveState();
}

export function updateStreak() {
  const today = new Date().toISOString().slice(0, 10);
  if (state.lastPlayDate === today) return;
  const last = new Date(state.lastPlayDate);
  const now = new Date(today);
  const diffDays = Math.round((now - last) / (1000 * 60 * 60 * 24));
  state.streakDays = diffDays === 1 ? state.streakDays + 1 : 1;
  state.lastPlayDate = today;
  saveState();
}
