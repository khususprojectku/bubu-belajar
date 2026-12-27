import { APP_CONFIG, isItemUnlocked } from './config.js';
import { CONTENT_ID } from '../data/content-id.js';
import { CONTENT_EN } from '../data/content-en.js';
import { BUBU_ACCESSORIES, MINI_STORIES, MINI_BOOKS, WORKSHEET_PRESETS } from '../data/extras.js';
import {
  state,
  saveState,
  addStars,
  markUnique,
  unlockSticker,
  resetProgress,
  updateStreak,
} from './state.js';
import {
  playPop,
  playTapCard,
  playSuccess,
  playGentleRetry,
  playLullaby,
  speak,
  onSpeechStateChange,
  updateBgm,
  unlockAudioOnFirstGesture,
} from './audio.js';
import { SmartTracer } from './tracing.js';

const CONTENTS = { id: CONTENT_ID, en: CONTENT_EN };
function getData() {
  return CONTENTS[state.settings.lang] || CONTENT_ID;
}

const topbarEl = document.getElementById('topbar');
const appEl = document.getElementById('app');
const footerNoteEl = document.getElementById('footer-note');
const modalOverlay = document.getElementById('modal-overlay');
const modalCard = document.getElementById('modal-card');
const confettiLayer = document.getElementById('confetti-layer');
const sleepOverlay = document.getElementById('sleep-overlay');
const worksheetOverlay = document.getElementById('worksheet-overlay');
const bubuBuddyEl = document.getElementById('bubu-buddy');
const buddyImgEl = document.getElementById('buddy-img');
const buddyBubbleEl = document.getElementById('buddy-bubble');
const buddyBtnEl = document.getElementById('buddy-btn');

const BUBU_MOODS = {
  happy: './assets/bubu-happy.jpg',
  blink: './assets/bubu-happy-blink.jpg',
  talk: './assets/bubu-happy-talk.jpg',
  encourage: './assets/bubu-encourage.jpg',
  curious: './assets/bubu-curious.jpg',
  celebrate: './assets/bubu-celebrate.jpg',
  sleepy: './assets/bubu-sleepy.jpg',
};

let selectedStoryIdx = 0;
let selectedWorksheetPreset = 'ae';
let readSpeed = 'normal'; // 'slow' (🐢) | 'normal' (🐰)
let activeBookId = null;
let activeBookPage = 0;
let autoReadBook = false;
let isBubuSpeaking = false;
let talkAnimTimer = null;

function getReadRate() {
  return readSpeed === 'slow' ? 0.72 : 0.95;
}

function renderSpeedToggleHtml() {
  const isEn = state.settings.lang === 'en';
  return `
    <div class="speed-toggle" role="group" aria-label="Reading speed">
      <button class="speed-btn ${readSpeed === 'slow' ? 'active' : ''}" data-speed="slow">🐢 ${isEn ? 'Slow' : 'Pelan'}</button>
      <button class="speed-btn ${readSpeed === 'normal' ? 'active' : ''}" data-speed="normal">🐰 ${isEn ? 'Cheerful' : 'Ceria'}</button>
    </div>
  `;
}

function bindSpeedToggle(root, onChange) {
  root.querySelectorAll('[data-speed]').forEach((btn) => {
    btn.onclick = () => {
      playPop();
      readSpeed = btn.dataset.speed;
      root.querySelectorAll('[data-speed]').forEach((b) => b.classList.toggle('active', b.dataset.speed === readSpeed));
      if (onChange) onChange(readSpeed);
    };
  });
}

// Frame-Swap Blink (otomatis berkedip alami setiap 3–5 detik)
function scheduleBlink() {
  const delay = 2800 + Math.random() * 2400;
  setTimeout(() => {
    if (!isBubuSpeaking) {
      const targets = [document.getElementById('bubu-tap'), document.getElementById('buddy-img')].filter(Boolean);
      const happyImgs = targets.filter((el) => el.getAttribute('src')?.includes('bubu-happy.jpg'));
      happyImgs.forEach((el) => { el.src = BUBU_MOODS.blink; });
      if (happyImgs.length > 0) {
        setTimeout(() => {
          happyImgs.forEach((el) => {
            if (!isBubuSpeaking && el.getAttribute('src')?.includes('bubu-happy-blink')) {
              el.src = BUBU_MOODS.happy;
            }
          });
        }, 160);
      }
    }
    scheduleBlink();
  }, delay);
}
scheduleBlink();

// Live Lip-Sync (mulut Bubu buka-tutup otomatis saat suara kartun berbicara!)
onSpeechStateChange((speaking) => {
  isBubuSpeaking = speaking;
  if (talkAnimTimer) {
    clearInterval(talkAnimTimer);
    talkAnimTimer = null;
  }
  const targets = () => [document.getElementById('bubu-tap'), document.getElementById('buddy-img')].filter(Boolean);
  if (speaking) {
    let mouthOpen = true;
    const apply = () => {
      targets().forEach((el) => {
        const s = el.getAttribute('src') || '';
        if (s.includes('bubu-happy')) {
          el.src = mouthOpen ? BUBU_MOODS.talk : BUBU_MOODS.happy;
        }
      });
      mouthOpen = !mouthOpen;
    };
    apply();
    talkAnimTimer = setInterval(apply, 185);
  } else {
    targets().forEach((el) => {
      const s = el.getAttribute('src') || '';
      if (s.includes('bubu-happy-talk') || s.includes('bubu-happy-blink')) {
        el.src = BUBU_MOODS.happy;
      }
    });
  }
});

function getEquippedAcc() {
  const id = state.equippedAccessory || 'none';
  return BUBU_ACCESSORIES.find((a) => a.id === id) || BUBU_ACCESSORIES[0];
}

function renderAccOverlayHtml() {
  const acc = getEquippedAcc();
  if (!acc || acc.id === 'none') return '';
  return `<span class="bubu-acc-badge slot-${acc.slot}" aria-hidden="true">${acc.emoji}</span>`;
}

function syncBuddyAccessory() {
  if (!bubuBuddyEl) return;
  let mini = bubuBuddyEl.querySelector('.buddy-acc-mini');
  const acc = getEquippedAcc();
  if (!acc || acc.id === 'none') {
    if (mini) mini.remove();
    return;
  }
  if (!mini) {
    mini = document.createElement('span');
    mini.className = 'buddy-acc-mini';
    bubuBuddyEl.appendChild(mini);
  }
  mini.textContent = acc.emoji;
}

let buddyResetTimer = null;
function setBubuMood(mood = 'happy', message = '', anim = 'anim-clap', autoResetMs = 0) {
  if (!bubuBuddyEl || !buddyImgEl || !buddyBubbleEl) return;
  buddyImgEl.src = BUBU_MOODS[mood] || BUBU_MOODS.happy;
  syncBuddyAccessory();
  if (message) buddyBubbleEl.textContent = message;
  buddyBtnEl.classList.remove('anim-jump', 'anim-wiggle', 'anim-clap');
  void buddyBtnEl.offsetWidth;
  if (anim) buddyBtnEl.classList.add(anim);
  if (buddyResetTimer) clearTimeout(buddyResetTimer);
  if (autoResetMs > 0) {
    buddyResetTimer = setTimeout(() => {
      buddyImgEl.src = BUBU_MOODS.happy;
    }, autoResetMs);
  }
}

buddyBtnEl?.addEventListener('click', () => {
  playBubuGiggle();
  const isEn = state.settings.lang === 'en';
  const lines = isEn
    ? ['You got this!', 'Let us learn together!', 'Tap any big button!']
    : ['Kamu pasti bisa!', 'Ayo belajar bareng Bubu!', 'Ketuk tombolnya ya!'];
  const line = pickRandom(lines);
  setBubuMood('encourage', line, 'anim-jump', 2600);
  speak(line, { rate: 0.92 });
});

let currentRoute = 'home';
let readingTab = 'letters';   // 'letters' | 'syllables' | 'words'
let writingTab = 'letters';   // 'letters' | 'numbers'
let mathTab = 'count';        // 'count' | 'add' | 'sub'

let selectedLetterIdx = 0;
let selectedSyllableIdx = 0;
let selectedWordIdx = 0;
let wordBuilt = [];
let wordChoicesCache = { lang: '', idx: -1, choices: [] };

let selectedTracingChar = 'A';
let tracingColor = '#3AA6F5';
let activeTracer = null;
let selectedNumberIdx = 0;
let countedSet = new Set();
let currentMathQ = null;

let currentQuiz = null;
let quizStreak = 0;

// Timer Tidur Otomatis
let timerSecondsLeft = state.settings.timerMinutes > 0 ? state.settings.timerMinutes * 60 : null;
let timerInterval = null;

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function updateChromeText() {
  const DATA = getData();
  document.title = `${DATA.appName} — ${state.settings.lang === 'en' ? 'Fun Kids Learning App' : 'Aplikasi Calistung Anak Ceria'}`;
  document.documentElement.lang = state.settings.lang;
  if (footerNoteEl) footerNoteEl.textContent = DATA.ui.footer;
  const st = document.getElementById('sleep-title');
  const sb = document.getElementById('sleep-body');
  const sp = document.getElementById('sleep-parent-btn');
  if (st) st.textContent = DATA.ui.sleepTitle;
  if (sb) sb.textContent = DATA.ui.sleepBody;
  if (sp) sp.textContent = DATA.ui.sleepUnlock;
}

function switchLanguage(newLang) {
  if (!CONTENTS[newLang]) return;
  state.settings.lang = newLang;
  saveState();
  selectedLetterIdx = 0;
  selectedSyllableIdx = 0;
  selectedWordIdx = 0;
  wordBuilt = [];
  wordChoicesCache = { lang: '', idx: -1, choices: [] };
  currentMathQ = null;
  currentQuiz = null;
  updateChromeText();
  renderTopbar();
  navigate(currentRoute);
}

function celebrateBurst() {
  const colors = ['#FF6B6B', '#FFB82E', '#4DC46D', '#3AA6F5', '#FF8A4C', '#9D72E8'];
  for (let i = 0; i < 28; i++) {
    const piece = document.createElement('div');
    piece.className = 'confetti-piece';
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.background = colors[i % colors.length];
    piece.style.animationDelay = `${Math.random() * 0.35}s`;
    piece.style.transform = `rotate(${Math.random() * 360}deg)`;
    confettiLayer.appendChild(piece);
    setTimeout(() => piece.remove(), 2200);
  }
}

function checkStickers() {
  const DATA = getData();
  const newlyUnlocked = [];
  DATA.stickers.forEach((st) => {
    if (st.req(state) && unlockSticker(st.id)) {
      newlyUnlocked.push(st);
    }
  });
  if (newlyUnlocked.length > 0) {
    const s = newlyUnlocked[0];
    setTimeout(() => {
      showCelebrationModal(`${s.title}! ${s.emoji}`, s.desc);
    }, 350);
  }
}

function showModal(html) {
  modalCard.innerHTML = html;
  modalOverlay.classList.remove('hidden');
}

function hideModal() {
  modalOverlay.classList.add('hidden');
  modalCard.innerHTML = '';
}

function showCelebrationModal(title, subtitle, onClose = null) {
  const DATA = getData();
  playSuccess();
  celebrateBurst();
  showModal(`
    <img src="./assets/bubu-celebrate.jpg" alt="Bubu merayakan" class="modal-mascot" />
    <h2>${title}</h2>
    <p style="font-weight:700; color:#7B6A58; margin:0 0 18px;">${subtitle}</p>
    <button class="toy-btn leaf" id="modal-ok-btn">${DATA.ui.continuePlay}</button>
  `);
  document.getElementById('modal-ok-btn').onclick = () => {
    playPop();
    hideModal();
    if (onClose) onClose();
  };
}

function formatTimer(sec) {
  if (sec == null) return '';
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function startSleepTimer() {
  if (timerInterval) clearInterval(timerInterval);
  if (state.settings.timerMinutes <= 0) {
    timerSecondsLeft = null;
    renderTopbar();
    return;
  }
  if (timerSecondsLeft == null || timerSecondsLeft <= 0) {
    timerSecondsLeft = state.settings.timerMinutes * 60;
  }
  timerInterval = setInterval(() => {
    if (timerSecondsLeft == null) return;
    if (!sleepOverlay.classList.contains('hidden')) return;
    timerSecondsLeft -= 1;
    const pill = document.getElementById('timer-pill');
    if (pill) pill.textContent = `🌙 ${formatTimer(Math.max(0, timerSecondsLeft))}`;
    if (timerSecondsLeft <= 0) {
      clearInterval(timerInterval);
      triggerSleepScreen();
    }
  }, 1000);
}

function triggerSleepScreen() {
  playLullaby();
  const msg = state.settings.lang === 'en'
    ? 'Yawn, Bubu is sleepy. Let us rest our eyes now!'
    : 'Hoaam, Bubu sudah mengantuk. Yuk kita istirahat dulu ya!';
  speak(msg, { rate: 0.82 });
  sleepOverlay.classList.remove('hidden');
}

document.getElementById('sleep-parent-btn').onclick = () => {
  playPop();
  openParentalGate(() => {
    sleepOverlay.classList.add('hidden');
    timerSecondsLeft = state.settings.timerMinutes > 0 ? state.settings.timerMinutes * 60 : null;
    startSleepTimer();
    openParentPanel();
  });
};

modalOverlay.addEventListener('click', (e) => {
  if (e.target === modalOverlay) {
    playPop();
    hideModal();
  }
});

// ======================== TOP BAR ========================
function renderTopbar() {
  const DATA = getData();
  const showBack = currentRoute !== 'home';
  const isEn = state.settings.lang === 'en';

  topbarEl.innerHTML = `
    <div class="topbar-left">
      ${showBack
        ? `<button class="btn-back" id="nav-back">⬅️ ${DATA.ui.backHome}</button>`
        : `<button class="brand-chip" id="nav-home">
             <img src="./assets/bubu-happy.jpg" alt="Bubu" class="brand-mini-avatar" />
             <span>${DATA.appName}</span>
           </button>`}
    </div>
    <div class="topbar-right">
      <button class="lang-btn" id="quick-lang" title="Ganti Bahasa / Switch Language">
        ${isEn ? '🇬🇧 EN' : '🇮🇩 ID'}
      </button>
      ${timerSecondsLeft != null ? `<div class="stat-pill timer" id="timer-pill" title="Timer Tidur">🌙 ${formatTimer(timerSecondsLeft)}</div>` : ''}
      <div class="stat-pill stars" id="star-pill">⭐ <span>${state.stars}</span></div>
      <button class="icon-btn ${state.settings.bgmEnabled ? '' : 'is-off'}" id="toggle-bgm" title="Musik Latar">
        ${state.settings.bgmEnabled ? '🎵' : '🔇'}
      </button>
      <button class="icon-btn" id="open-parent" title="Orang Tua">🛡️</button>
    </div>
  `;

  document.getElementById('nav-back')?.addEventListener('click', () => {
    playPop();
    navigate('home');
  });
  document.getElementById('nav-home')?.addEventListener('click', () => {
    playPop();
    speak(isEn ? `Hi ${state.childName}! Let us learn with Bubu!` : `Halo ${state.childName}! Yuk belajar bareng Bubu!`);
  });
  document.getElementById('quick-lang').addEventListener('click', () => {
    playPop();
    switchLanguage(isEn ? 'id' : 'en');
  });
  document.getElementById('toggle-bgm').addEventListener('click', () => {
    state.settings.bgmEnabled = !state.settings.bgmEnabled;
    saveState();
    playPop();
    updateBgm();
    renderTopbar();
  });
  document.getElementById('open-parent').addEventListener('click', () => {
    playPop();
    openParentalGate(openParentPanel);
  });
}

function pulseStarPill() {
  renderTopbar();
  const pill = document.getElementById('star-pill');
  if (pill) {
    pill.classList.remove('bounce');
    void pill.offsetWidth;
    pill.classList.add('bounce');
  }
}

// ======================== NAVIGATION ========================
function navigate(route) {
  if (activeTracer) {
    activeTracer.destroy();
    activeTracer = null;
  }
  currentRoute = route;
  updateChromeText();
  renderTopbar();
  if (bubuBuddyEl) {
    const showBuddy = route !== 'home';
    bubuBuddyEl.classList.toggle('hidden', !showBuddy);
    if (showBuddy) {
      const isEn = state.settings.lang === 'en';
      const msgMap = {
        reading: isEn ? 'Tap a letter or sound!' : 'Ketuk huruf atau suku kata!',
        writing: isEn ? 'Follow the dashed lines!' : 'Ikuti garis putus-putusnya ya!',
        math: isEn ? 'Let us count together!' : 'Yuk berhitung bareng Bubu!',
        quiz: isEn ? 'Listen & pick the right one!' : 'Dengarkan & tebak jawabannya!',
        stickers: isEn ? 'So many shiny stickers!' : 'Wah, stikernya lucu-lucu!',
        closet: isEn ? 'Pick a cute outfit for me!' : 'Pilih aksesori lucu untuk Bubu!',
      };
      setBubuMood('happy', msgMap[route] || '', 'anim-clap');
    }
  }
  if (route === 'home') renderHome();
  else if (route === 'reading') renderReading();
  else if (route === 'writing') renderWriting();
  else if (route === 'math') renderMath();
  else if (route === 'quiz') renderQuiz();
  else if (route === 'stickers') renderStickers();
  else if (route === 'closet') renderCloset();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ======================== HOME SCREEN ========================
function renderHome() {
  const DATA = getData();
  const ui = DATA.ui;
  const readPct = Math.round(
    ((state.completedLetters.length + state.completedSyllables.length + state.completedWords.length) /
      (DATA.letters.length + DATA.syllableGroups.length + DATA.words.length)) * 100
  );
  const writePct = Math.round((state.completedTracing.length / DATA.tracingChars.length) * 100);
  const mathPct = Math.min(100, Math.round(((state.completedNumbers.length + Math.min(state.completedMath, 10)) / 20) * 100));
  const quizPct = Math.min(100, Math.round(((state.completedQuiz || 0) / 10) * 100));

  appEl.innerHTML = `
    <section class="screen">
      <div class="home-hero">
        <div class="hero-mascot-wrap">
          <img src="./assets/bubu-happy.jpg" alt="Bubu si beruang kecil" class="hero-mascot" id="bubu-tap" />
        </div>
        <div class="hero-copy">
          <h1>${ui.greeting(state.childName)}</h1>
          <p>${ui.heroSubtitle}</p>
          <div class="hero-badges">
            <span class="mini-badge">${ui.streakBadge(state.streakDays)}</span>
            <span class="mini-badge">${ui.freeBadge}</span>
            <span class="mini-badge">${ui.adFreeBadge}</span>
          </div>
        </div>
      </div>

      <div class="module-grid">
        <button class="module-card reading" id="go-reading">
          <div class="module-icon">📖</div>
          <div class="module-info">
            <h2>${ui.reading}</h2>
            <p>${ui.readingDesc}</p>
            <div class="module-progress"><div class="module-progress-fill" style="width:${readPct}%"></div></div>
          </div>
        </button>

        <button class="module-card writing" id="go-writing">
          <div class="module-icon">✏️</div>
          <div class="module-info">
            <h2>${ui.writing}</h2>
            <p>${ui.writingDesc}</p>
            <div class="module-progress"><div class="module-progress-fill" style="width:${writePct}%"></div></div>
          </div>
        </button>

        <button class="module-card math" id="go-math">
          <div class="module-icon">🧮</div>
          <div class="module-info">
            <h2>${ui.math}</h2>
            <p>${ui.mathDesc}</p>
            <div class="module-progress"><div class="module-progress-fill" style="width:${mathPct}%"></div></div>
          </div>
        </button>

        <button class="module-card quiz" id="go-quiz">
          <div class="module-icon">🎯</div>
          <div class="module-info">
            <h2>${ui.quiz}</h2>
            <p>${ui.quizDesc}</p>
            <div class="module-progress"><div class="module-progress-fill" style="width:${quizPct}%"></div></div>
          </div>
        </button>
      </div>

      <div class="home-footer-actions">
        <button class="secondary-tile" id="go-closet">
          👑 ${state.settings.lang === 'en' ? 'Bubu Closet' : 'Lemari Bubu'}
        </button>
        <button class="secondary-tile" id="go-stickers">
          🏅 ${ui.stickers} (${state.unlockedStickers.length}/${DATA.stickers.length})
        </button>
        <button class="secondary-tile" id="go-parent-tile">
          👨‍👩‍👧 ${ui.parents}
        </button>
      </div>
    </section>
  `;

  const isEn = state.settings.lang === 'en';
  document.getElementById('bubu-tap').onclick = (e) => {
    playBubuGiggle();
    const img = e.currentTarget;
    img.src = img.src.includes('encourage') ? BUBU_MOODS.happy : BUBU_MOODS.encourage;
    img.classList.remove('anim-jump');
    void img.offsetWidth;
    img.classList.add('anim-jump');
    speak(isEn ? `Hi ${state.childName}! Let us play and learn!` : `Halo ${state.childName}! Ayo kita belajar sambil bermain!`);
  };
  document.getElementById('go-reading').onclick = () => { playTapCard(); speak(isEn ? 'Let us learn to read!' : 'Ayo belajar membaca!'); navigate('reading'); };
  document.getElementById('go-writing').onclick = () => { playTapCard(); speak(isEn ? 'Let us learn to write!' : 'Ayo belajar menulis!'); navigate('writing'); };
  document.getElementById('go-math').onclick = () => { playTapCard(); speak(isEn ? 'Let us learn math!' : 'Ayo belajar berhitung!'); navigate('math'); };
  document.getElementById('go-quiz').onclick = () => {
    playTapCard();
    speak(isEn ? 'Let us play the guessing game!' : 'Ayo main tebak seru!');
    currentQuiz = generateQuiz();
    navigate('quiz');
  };
  document.getElementById('go-closet').onclick = () => { playTapCard(); navigate('closet'); };
  document.getElementById('go-stickers').onclick = () => { playTapCard(); navigate('stickers'); };
  document.getElementById('go-parent-tile').onclick = () => { playPop(); openParentalGate(openParentPanel); };
}

// ======================== READING MODULE ========================
function renderReading() {
  const DATA = getData();
  const ui = DATA.ui;
  const isEn = state.settings.lang === 'en';
  appEl.innerHTML = `
    <section class="screen">
      <div class="section-header">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
          <h1 class="section-title">${ui.readingTitle}</h1>
          ${renderSpeedToggleHtml()}
        </div>
        <div class="tab-bar">
          <button class="tab-btn ${readingTab === 'letters' ? 'active' : ''}" data-rtab="letters">${ui.tabLetters}</button>
          <button class="tab-btn ${readingTab === 'syllables' ? 'active' : ''}" data-rtab="syllables">${ui.tabSyllables}</button>
          <button class="tab-btn ${readingTab === 'words' ? 'active' : ''}" data-rtab="words">${isEn ? 'Words' : 'Kata'}</button>
          <button class="tab-btn ${readingTab === 'stories' ? 'active' : ''}" data-rtab="stories">${isEn ? 'Sentences' : 'Kalimat'}</button>
          <button class="tab-btn ${readingTab === 'books' ? 'active' : ''}" data-rtab="books">📚 ${isEn ? 'Books' : 'Buku'}</button>
        </div>
      </div>
      <div id="reading-body"></div>
    </section>
  `;

  bindSpeedToggle(appEl);

  appEl.querySelectorAll('[data-rtab]').forEach((btn) => {
    btn.onclick = () => {
      playPop();
      autoReadBook = false;
      readingTab = btn.dataset.rtab;
      if (readingTab !== 'books') activeBookId = null;
      renderReading();
    };
  });

  const body = document.getElementById('reading-body');
  if (readingTab === 'letters') renderLettersTab(body);
  else if (readingTab === 'syllables') renderSyllablesTab(body);
  else if (readingTab === 'words') renderWordsTab(body);
  else if (readingTab === 'stories') renderStoriesTab(body);
  else renderBooksTab(body);
}

function renderLettersTab(container) {
  const DATA = getData();
  const ui = DATA.ui;
  const item = DATA.letters[selectedLetterIdx] || DATA.letters[0];
  container.innerHTML = `
    <div class="learning-split">
      <div class="panel-card">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
          <strong style="font-family:var(--font-display); font-size:1.1rem;">${ui.pickLetter}</strong>
          <span style="font-size:0.82rem; font-weight:800; color:#DF4B4B;">${ui.vowelsLabel}</span>
        </div>
        <div class="letter-grid">
          ${DATA.letters.map((l, i) => `
            <button class="tile-btn ${l.isVowel ? 'vowel' : ''} ${i === selectedLetterIdx ? 'selected' : ''} ${state.completedLetters.includes(l.char) ? 'done' : ''}"
              data-lidx="${i}" ${isItemUnlocked('letters', i) ? '' : 'disabled'}>
              ${l.char}
            </button>
          `).join('')}
        </div>
      </div>

      <div class="panel-card">
        <div class="showcase-card">
          <div class="showcase-big" id="letter-big" style="color:${item.color}">${item.char} ${item.char.toLowerCase()}</div>
          <div class="showcase-emoji" id="letter-emoji">${item.emoji}</div>
          <h2 class="showcase-word" style="color:${item.color}">${item.word}</h2>
          <p class="showcase-hint">${item.hint}</p>
          <div class="showcase-actions">
            <button class="toy-btn" id="btn-hear-letter">${ui.listen}</button>
            <button class="toy-btn mango" id="btn-trace-this">${ui.trace(item.char)}</button>
            <button class="toy-btn soft sm" id="btn-next-letter">${ui.next}</button>
          </div>
        </div>
      </div>
    </div>
  `;

  const announce = () => {
    speak(`${item.char}. ${item.word}.`, { rate: 0.86 });
    if (markUnique('completedLetters', item.char, 1)) {
      pulseStarPill();
      checkStickers();
    }
  };

  container.querySelectorAll('[data-lidx]').forEach((btn) => {
    btn.onclick = () => {
      playPop();
      selectedLetterIdx = Number(btn.dataset.lidx);
      const chosen = DATA.letters[selectedLetterIdx];
      markUnique('completedLetters', chosen.char, 1);
      pulseStarPill();
      checkStickers();
      renderLettersTab(container);
      speak(`${chosen.char}. ${chosen.word}.`, { rate: 0.86 });
    };
  });

  document.getElementById('btn-hear-letter').onclick = () => { playPop(); announce(); };
  document.getElementById('letter-big').onclick = () => { playPop(); announce(); };
  document.getElementById('letter-emoji').onclick = () => { playPop(); speak(item.word, { rate: 0.86 }); };
  document.getElementById('btn-trace-this').onclick = () => {
    playTapCard();
    writingTab = 'letters';
    selectedTracingChar = item.char;
    navigate('writing');
  };
  document.getElementById('btn-next-letter').onclick = () => {
    playPop();
    selectedLetterIdx = (selectedLetterIdx + 1) % DATA.letters.length;
    const chosen = DATA.letters[selectedLetterIdx];
    renderLettersTab(container);
    speak(`${chosen.char}. ${chosen.word}.`, { rate: 0.86 });
  };
}

function renderSyllablesTab(container) {
  const DATA = getData();
  const ui = DATA.ui;
  const grp = DATA.syllableGroups[selectedSyllableIdx] || DATA.syllableGroups[0];
  container.innerHTML = `
    <div class="panel-card">
      <div class="tab-bar" style="margin-bottom:14px;">
        ${DATA.syllableGroups.map((g, i) => `
          <button class="tab-btn ${i === selectedSyllableIdx ? 'active' : ''}" data-sgrp="${i}">
            ${g.label} ${state.completedSyllables.includes(g.key) ? '★' : ''}
          </button>
        `).join('')}
      </div>

      <div style="text-align:center;">
        <p style="margin:0; font-weight:800; color:var(--text-muted);">${ui.tapSyllableHint}</p>
        <div class="syllable-row">
          ${grp.syllables.map((sy) => `
            <button class="syllable-btn" data-syl="${sy}">${sy}</button>
          `).join('')}
        </div>
        <button class="toy-btn" id="btn-read-all-syl">${ui.readAll}</button>

        <div class="showcase-card" style="margin-top:18px;">
          <div style="font-size:0.9rem; font-weight:800; color:var(--text-muted);">${ui.exampleWord}</div>
          <div class="showcase-emoji">${grp.emoji}</div>
          <h2 class="showcase-word" style="color:${grp.color}">${grp.example}</h2>
          <button class="toy-btn soft sm" id="btn-hear-example">${ui.hearWord(grp.example)}</button>
        </div>
      </div>
    </div>
  `;

  container.querySelectorAll('[data-sgrp]').forEach((btn) => {
    btn.onclick = () => {
      playPop();
      selectedSyllableIdx = Number(btn.dataset.sgrp);
      renderSyllablesTab(container);
    };
  });

  container.querySelectorAll('[data-syl]').forEach((btn) => {
    btn.onclick = () => {
      playPop();
      btn.classList.add('lit');
      setTimeout(() => btn.classList.remove('lit'), 420);
      speak(btn.dataset.syl, { rate: 0.78 });
      if (markUnique('completedSyllables', grp.key, 2)) {
        pulseStarPill();
        checkStickers();
      }
    };
  });

  document.getElementById('btn-read-all-syl').onclick = () => {
    playPop();
    const btns = Array.from(container.querySelectorAll('[data-syl]'));
    btns.forEach((b, idx) => {
      setTimeout(() => {
        b.classList.add('lit');
        speak(b.dataset.syl, { rate: 0.8 });
        setTimeout(() => b.classList.remove('lit'), 520);
      }, idx * 780);
    });
    if (markUnique('completedSyllables', grp.key, 2)) {
      pulseStarPill();
      checkStickers();
    }
  };

  document.getElementById('btn-hear-example').onclick = () => {
    playPop();
    speak(grp.example, { rate: 0.85 });
  };
}

function getWordChoices(target) {
  const pool = state.settings.lang === 'en'
    ? ['CA', 'KE', 'MI', 'LK', 'ST', 'AR', 'BO', 'LA', 'FI', 'SH']
    : ['MA', 'KU', 'SI', 'LA', 'TO', 'PI', 'BO', 'NA', 'GI', 'DA'];
  const distractors = pool.filter((s) => !target.syllables.includes(s));
  const shuffledDist = distractors.sort(() => Math.random() - 0.5).slice(0, 2);
  return [...target.syllables, ...shuffledDist].sort(() => Math.random() - 0.5);
}

function renderWordsTab(container) {
  const DATA = getData();
  const ui = DATA.ui;
  const target = DATA.words[selectedWordIdx] || DATA.words[0];
  if (wordChoicesCache.lang !== state.settings.lang || wordChoicesCache.idx !== selectedWordIdx) {
    wordChoicesCache = { lang: state.settings.lang, idx: selectedWordIdx, choices: getWordChoices(target) };
    wordBuilt = [];
  }
  const palette = ['', 'coral', 'leaf', 'orange', 'berry'];

  const isEn = state.settings.lang === 'en';
  container.innerHTML = `
    <div class="panel-card word-builder">
      <div class="showcase-emoji" id="wb-emoji">${target.emoji}</div>

      <div class="word-colored">
        ${target.syllables.map((sy, i) => `
          <button class="syl-pill c${i % 3}" data-read-syl="${sy}">${sy}</button>
        `).join('')}
      </div>

      <button class="toy-btn mango big-read-btn" id="wb-hear">🔊 ${isEn ? `Read "${target.word}"` : `Baca Kata "${target.word}"`}</button>

      <p style="margin:6px 0 0; font-size:0.98rem; font-weight:800; color:var(--text-muted);">${ui.buildWordPrompt}</p>

      <div class="word-slots">
        ${target.syllables.map((_, i) => `
          <div class="word-slot ${wordBuilt[i] ? 'filled' : ''}">${wordBuilt[i] || '?'}</div>
        `).join('')}
      </div>

      <div class="choice-row">
        ${wordChoicesCache.choices.map((ch, idx) => `
          <button class="choice-chip ${palette[idx % palette.length]} ${wordBuilt.includes(ch) && target.syllables.filter((s) => s === ch).length <= wordBuilt.filter((s) => s === ch).length ? 'used' : ''}"
            data-choice="${ch}">
            ${ch}
          </button>
        `).join('')}
      </div>

      <div style="display:flex; gap:10px; margin-top:8px;">
        <button class="toy-btn soft sm" id="wb-reset">${ui.reset}</button>
        <button class="toy-btn soft sm" id="wb-skip">${ui.otherWord}</button>
      </div>
    </div>
  `;

  container.querySelectorAll('[data-read-syl]').forEach((btn) => {
    btn.onclick = () => {
      playPop();
      speak(btn.dataset.readSyl, { rate: getReadRate() });
    };
  });

  document.getElementById('wb-hear').onclick = () => { playPop(); speak(target.word, { rate: getReadRate() }); };
  document.getElementById('wb-emoji').onclick = () => { playPop(); speak(target.word, { rate: getReadRate() }); };
  document.getElementById('wb-reset').onclick = () => { playPop(); wordBuilt = []; renderWordsTab(container); };
  document.getElementById('wb-skip').onclick = () => {
    playPop();
    selectedWordIdx = (selectedWordIdx + 1) % DATA.words.length;
    wordChoicesCache.idx = -1;
    renderWordsTab(container);
  };

  container.querySelectorAll('[data-choice]').forEach((btn) => {
    btn.onclick = () => {
      const picked = btn.dataset.choice;
      const needed = target.syllables[wordBuilt.length];
      if (picked === needed) {
        playPop();
        speak(picked, { rate: 0.82 });
        wordBuilt.push(picked);
        renderWordsTab(container);

        if (wordBuilt.length === target.syllables.length) {
          if (!markUnique('completedWords', target.word, 3)) addStars(1);
          pulseStarPill();
          checkStickers();
          setTimeout(() => {
            speak(`${target.word}! ${pickRandom(DATA.praisePhrases)}`, { rate: 0.9 });
            showCelebrationModal(`"${target.word}" ${target.emoji}`, pickRandom(DATA.praisePhrases), () => {
              selectedWordIdx = (selectedWordIdx + 1) % DATA.words.length;
              wordChoicesCache.idx = -1;
              renderWordsTab(container);
            });
          }, 300);
        }
      } else {
        playGentleRetry();
        btn.classList.remove('wobble');
        void btn.offsetWidth;
        btn.classList.add('wobble');
        const msg = pickRandom(DATA.retryPhrases);
        setBubuMood('curious', msg, 'anim-wiggle', 2600);
        speak(msg, { rate: 0.9 });
      }
    };
  });
}

// ======================== WRITING (SMART TRACING) ========================
function renderWriting() {
  const DATA = getData();
  const ui = DATA.ui;
  const isEn = state.settings.lang === 'en';
  const list = writingTab === 'letters'
    ? DATA.letters.map((l) => l.char)
    : writingTab === 'lower'
      ? DATA.letters.map((l) => l.char.toLowerCase())
      : ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

  if (!list.includes(selectedTracingChar)) {
    selectedTracingChar = list[0];
  }
  const swatches = ['#E04848', '#3AA6F5', '#4DC46D', '#FF8A4C', '#9D72E8'];

  appEl.innerHTML = `
    <section class="screen">
      <div class="section-header">
        <h1 class="section-title">${ui.writingTitle}</h1>
        <div class="tab-bar">
          <button class="tab-btn ${writingTab === 'letters' ? 'active' : ''}" data-wtab="letters">${isEn ? 'ABC Uppercase' : 'ABC Huruf Besar'}</button>
          <button class="tab-btn ${writingTab === 'lower' ? 'active' : ''}" data-wtab="lower">${isEn ? 'abc Lowercase' : 'abc Huruf Kecil'}</button>
          <button class="tab-btn ${writingTab === 'numbers' ? 'active' : ''}" data-wtab="numbers">${ui.tabNumbers}</button>
        </div>
      </div>

      <div class="tracing-layout">
        <div class="panel-card tracing-stage">
          <div style="display:flex; justify-content:space-between; align-items:center; width:min(100%, 272px);">
            <strong style="font-family:var(--font-display); font-size:1.2rem;">${ui.traceLabel(selectedTracingChar)}</strong>
            <span id="trace-pct" style="font-family:var(--font-display); font-weight:700; color:var(--sky-dark);">0%</span>
          </div>

          <div class="trace-steps-bar" id="trace-steps-bar"></div>

          <div class="canvas-wrap">
            <canvas id="tracing-canvas"></canvas>
          </div>

          <div class="progress-track">
            <div class="progress-fill" id="trace-bar"></div>
          </div>

          <div class="color-palette">
            ${swatches.map((c) => `
              <button class="swatch ${tracingColor === c ? 'active' : ''}" style="background:${c}" data-color="${c}" aria-label="Color ${c}"></button>
            `).join('')}
          </div>

          <div style="display:flex; gap:8px; flex-wrap:wrap; justify-content:center;">
            <button class="toy-btn mango sm" id="trace-demo">🐾 ${isEn ? 'Demo' : 'Contoh'}</button>
            <button class="toy-btn soft sm" id="trace-hear">${ui.soundBtn}</button>
            <button class="toy-btn coral sm" id="trace-clear">${ui.clearBtn}</button>
            <button class="toy-btn leaf sm" id="trace-next">${ui.next}</button>
          </div>
        </div>

        <div class="panel-card">
          <strong style="display:block; font-family:var(--font-display); font-size:1.05rem; margin-bottom:10px;">
            ${writingTab === 'numbers' ? ui.pickNumber : ui.pickLetter}
          </strong>
          <div class="letter-grid">
            ${list.map((ch) => `
              <button class="tile-btn ${ch === selectedTracingChar ? 'selected' : ''} ${state.completedTracing.includes(ch) ? 'done' : ''}"
                data-tchar="${ch}">
                ${ch}
              </button>
            `).join('')}
          </div>
        </div>
      </div>
    </section>
  `;

  appEl.querySelectorAll('[data-wtab]').forEach((btn) => {
    btn.onclick = () => {
      playPop();
      writingTab = btn.dataset.wtab;
      selectedTracingChar = writingTab === 'letters' ? 'A' : writingTab === 'lower' ? 'a' : '1';
      renderWriting();
    };
  });

  const canvas = document.getElementById('tracing-canvas');
  const bar = document.getElementById('trace-bar');
  const pct = document.getElementById('trace-pct');
  const stepsBar = document.getElementById('trace-steps-bar');

  const renderStepChips = (activeIdx, total) => {
    if (!stepsBar || !total) return;
    const label = isEn ? 'Steps:' : 'Urutan:';
    let html = `<span class="trace-step-label">${label}</span>`;
    for (let i = 0; i < total; i++) {
      const cls = i < activeIdx ? 'done' : i === activeIdx ? 'active' : '';
      const txt = i < activeIdx ? '✓' : String(i + 1);
      html += `<span class="trace-step-chip ${cls}">${txt}</span>`;
      if (i < total - 1) html += `<span class="trace-step-arrow">→</span>`;
    }
    stepsBar.innerHTML = html;
  };

  activeTracer = new SmartTracer(canvas, {
    onProgress: (p) => {
      const val = Math.round(p * 100);
      bar.style.width = `${val}%`;
      pct.textContent = `${val}%`;
    },
    onStrokeChange: (activeIdx, total) => {
      renderStepChips(activeIdx, total);
    },
    onStrokeComplete: (doneNum, total) => {
      playPop();
      const nextNum = doneNum + 1;
      setBubuMood(
        'encourage',
        isEn ? `Nice! Now line ${nextNum}/${total}!` : `Bagus! Lanjut garis ${nextNum}/${total}!`,
        'anim-clap'
      );
    },
    onComplete: (ch) => {
      if (!markUnique('completedTracing', ch, 3)) addStars(1);
      pulseStarPill();
      checkStickers();
      const msg = isEn ? `Awesome! You traced ${ch}!` : `Hebat! Kamu sudah bisa menulis ${ch}!`;
      setBubuMood('celebrate', msg, 'anim-jump', 2600);
      speak(msg, { rate: 0.9 });
      showCelebrationModal(`"${ch}" ✨`, pickRandom(DATA.praisePhrases), () => {
        const idx = list.indexOf(ch);
        selectedTracingChar = list[(idx + 1) % list.length];
        renderWriting();
      });
    },
  });
  activeTracer.setColor(tracingColor);
  activeTracer.setChar(selectedTracingChar, true);

  appEl.querySelectorAll('[data-color]').forEach((sw) => {
    sw.onclick = () => {
      playPop();
      tracingColor = sw.dataset.color;
      activeTracer.setColor(tracingColor);
      appEl.querySelectorAll('[data-color]').forEach((s) => s.classList.remove('active'));
      sw.classList.add('active');
    };
  });

  appEl.querySelectorAll('[data-tchar]').forEach((btn) => {
    btn.onclick = () => {
      playPop();
      selectedTracingChar = btn.dataset.tchar;
      renderWriting();
      speak(selectedTracingChar, { rate: 0.86 });
    };
  });

  document.getElementById('trace-demo').onclick = () => {
    playPop();
    activeTracer.playDemo();
    setBubuMood('happy', isEn ? 'Watch Bubu paw!' : 'Lihat jejak cakar Bubu ya! 🐾', 'anim-clap');
  };
  document.getElementById('trace-hear').onclick = () => { playPop(); speak(selectedTracingChar, { rate: 0.85 }); };
  document.getElementById('trace-clear').onclick = () => { playPop(); activeTracer.clear(); };
  document.getElementById('trace-next').onclick = () => {
    playPop();
    const idx = list.indexOf(selectedTracingChar);
    selectedTracingChar = list[(idx + 1) % list.length];
    renderWriting();
  };
}

// ======================== MATH MODULE ========================
function generateMathQuestion(mode) {
  const DATA = getData();
  const item = pickRandom(DATA.countingItems);
  if (mode === 'add') {
    const a = 1 + Math.floor(Math.random() * 5);
    const b = 1 + Math.floor(Math.random() * 4);
    const ans = a + b;
    return { mode, a, b, ans, item, opts: makeMathOptions(ans) };
  }
  const a = 3 + Math.floor(Math.random() * 6);
  const b = 1 + Math.floor(Math.random() * (a - 1));
  const ans = a - b;
  return { mode, a, b, ans, item, opts: makeMathOptions(ans) };
}

function makeMathOptions(ans) {
  const set = new Set([ans]);
  while (set.size < 3) {
    const cand = Math.max(1, ans + Math.floor(Math.random() * 5) - 2);
    if (cand !== ans) set.add(cand);
  }
  return Array.from(set).sort(() => Math.random() - 0.5);
}

function renderMath() {
  const ui = getData().ui;
  appEl.innerHTML = `
    <section class="screen">
      <div class="section-header">
        <h1 class="section-title">${ui.mathTitle}</h1>
        <div class="tab-bar">
          <button class="tab-btn ${mathTab === 'count' ? 'active' : ''}" data-mtab="count">${ui.tabCount}</button>
          <button class="tab-btn ${mathTab === 'add' ? 'active' : ''}" data-mtab="add">${ui.tabAdd}</button>
          <button class="tab-btn ${mathTab === 'sub' ? 'active' : ''}" data-mtab="sub">${ui.tabSub}</button>
        </div>
      </div>
      <div id="math-body"></div>
    </section>
  `;

  appEl.querySelectorAll('[data-mtab]').forEach((btn) => {
    btn.onclick = () => {
      playPop();
      mathTab = btn.dataset.mtab;
      if (mathTab !== 'count') currentMathQ = generateMathQuestion(mathTab);
      renderMath();
    };
  });

  const body = document.getElementById('math-body');
  if (mathTab === 'count') renderCountTab(body);
  else renderArithmeticTab(body);
}

function renderCountTab(container) {
  const DATA = getData();
  const ui = DATA.ui;
  const num = DATA.numbers[selectedNumberIdx] || DATA.numbers[0];
  container.innerHTML = `
    <div class="learning-split">
      <div class="panel-card">
        <strong style="display:block; font-family:var(--font-display); font-size:1.1rem; margin-bottom:12px;">
          ${ui.pickNumber}
        </strong>
        <div class="letter-grid">
          ${DATA.numbers.map((n, i) => `
            <button class="tile-btn ${i === selectedNumberIdx ? 'selected' : ''} ${state.completedNumbers.includes(n.value) ? 'done' : ''}"
              data-nidx="${i}">
              ${n.value}
            </button>
          `).join('')}
        </div>
      </div>

      <div class="panel-card">
        <div class="showcase-card">
          <div class="showcase-big" style="color:${num.color}" id="num-big">${num.value}</div>
          <h2 class="showcase-word" style="color:${num.color}">${num.word}</h2>
          <p class="showcase-hint">${ui.countHint(countedSet.size, num.value)}</p>
          <div class="objects-stage">
            ${Array.from({ length: num.value }).map((_, idx) => `
              <span class="count-obj ${countedSet.has(idx) ? 'counted' : ''}" data-oidx="${idx}">${num.emoji}</span>
            `).join('')}
          </div>
          <div class="showcase-actions">
            <button class="toy-btn" id="num-hear">${ui.listen}</button>
            <button class="toy-btn mango" id="num-trace">${ui.trace(num.value)}</button>
          </div>
        </div>
      </div>
    </div>
  `;

  container.querySelectorAll('[data-nidx]').forEach((btn) => {
    btn.onclick = () => {
      playPop();
      selectedNumberIdx = Number(btn.dataset.nidx);
      countedSet = new Set();
      const chosen = DATA.numbers[selectedNumberIdx];
      renderCountTab(container);
      speak(`${chosen.value}. ${chosen.word}.`, { rate: 0.88 });
    };
  });

  container.querySelectorAll('[data-oidx]').forEach((obj) => {
    obj.onclick = () => {
      const idx = Number(obj.dataset.oidx);
      if (!countedSet.has(idx)) {
        countedSet.add(idx);
        const countNow = countedSet.size;
        playPop();
        speak(String(countNow), { rate: 0.92 });
        setBubuMood('encourage', `${countNow}! ${countNow === num.value ? '🎉' : '👏'}`, 'anim-clap', 1800);
        obj.classList.add('counted');
        const pop = document.createElement('span');
        pop.className = 'count-pop';
        pop.textContent = String(countNow);
        obj.appendChild(pop);
        setTimeout(() => renderCountTab(container), 420);
        if (countNow === num.value) {
          markUnique('completedNumbers', num.value, 2);
          pulseStarPill();
          checkStickers();
          setTimeout(() => {
            showCelebrationModal(`${num.value} ${num.emoji}!`, pickRandom(DATA.praisePhrases));
          }, 520);
        }
      }
    };
  });

  document.getElementById('num-hear').onclick = () => { playPop(); speak(`${num.value}. ${num.word}.`); };
  document.getElementById('num-big').onclick = () => { playPop(); speak(`${num.value}. ${num.word}.`); };
  document.getElementById('num-trace').onclick = () => {
    playTapCard();
    writingTab = 'numbers';
    selectedTracingChar = String(num.value === 10 ? 0 : num.value);
    navigate('writing');
  };
}

function renderArithmeticTab(container) {
  const DATA = getData();
  const ui = DATA.ui;
  if (!currentMathQ || currentMathQ.mode !== mathTab) {
    currentMathQ = generateMathQuestion(mathTab);
  }
  const q = currentMathQ;
  const isAdd = q.mode === 'add';
  const colors = ['', 'coral', 'leaf'];

  container.innerHTML = `
    <div class="panel-card" style="text-align:center;">
      <p style="margin:0 0 14px; font-weight:800; color:var(--text-muted); font-size:1.05rem;">
        ${isAdd ? ui.addPrompt(q.item.name) : ui.subPrompt(q.a, q.b, q.item.name)}
      </p>

      <div class="math-equation">
        <div class="math-group">
          ${Array.from({ length: q.a }).map((_, i) => `
            <span class="count-obj ${!isAdd && i >= q.ans ? 'removed' : ''}" style="font-size:2.2rem;">${q.item.emoji}</span>
          `).join('')}
        </div>
        <span class="math-op">${isAdd ? '+' : '−'}</span>
        ${isAdd ? `
          <div class="math-group">
            ${Array.from({ length: q.b }).map(() => `<span class="count-obj" style="font-size:2.2rem;">${q.item.emoji}</span>`).join('')}
          </div>
        ` : `<span style="color:var(--coral);">${q.b}</span>`}
        <span>=</span>
        <span style="color:var(--sky-dark);">?</span>
      </div>

      <p style="font-family:var(--font-display); font-size:1.4rem; margin:14px 0;">
        ${q.a} ${isAdd ? '+' : '−'} ${q.b} = ?
      </p>

      <div class="choice-row">
        ${q.opts.map((val, i) => `
          <button class="choice-chip ${colors[i % colors.length]}" data-ans="${val}" style="min-width:104px;">
            ${val}
          </button>
        `).join('')}
      </div>

      <div style="margin-top:16px;">
        <button class="toy-btn soft sm" id="math-skip">${ui.otherQ}</button>
      </div>
    </div>
  `;

  document.getElementById('math-skip').onclick = () => {
    playPop();
    currentMathQ = generateMathQuestion(mathTab);
    renderArithmeticTab(container);
  };

  container.querySelectorAll('[data-ans]').forEach((btn) => {
    btn.onclick = () => {
      const picked = Number(btn.dataset.ans);
      if (picked === q.ans) {
        state.completedMath += 1;
        addStars(2);
        pulseStarPill();
        checkStickers();
        speak(`${q.ans}! ${pickRandom(DATA.praisePhrases)}`, { rate: 0.9 });
        showCelebrationModal(`${q.a} ${isAdd ? '+' : '−'} ${q.b} = ${q.ans} 🎉`, pickRandom(DATA.praisePhrases), () => {
          currentMathQ = generateMathQuestion(mathTab);
          renderArithmeticTab(container);
        });
      } else {
        playGentleRetry();
        btn.classList.remove('wobble');
        void btn.offsetWidth;
        btn.classList.add('wobble');
        const msg = pickRandom(DATA.retryPhrases);
        setBubuMood('curious', msg, 'anim-wiggle', 2600);
        speak(msg, { rate: 0.9 });
      }
    };
  });
}

// ======================== QUIZ MINI-GAME (TEBAK SERU) ========================
function generateQuiz() {
  const DATA = getData();
  const types = ['letter', 'number', 'count'];
  const type = pickRandom(types);

  if (type === 'letter') {
    const target = pickRandom(DATA.letters);
    const others = DATA.letters.filter((l) => l.char !== target.char).sort(() => Math.random() - 0.5).slice(0, 3);
    const opts = [target, ...others].sort(() => Math.random() - 0.5);
    return {
      type,
      prompt: DATA.ui.quizPromptLetter,
      speakText: `${target.char}. ${target.word}`,
      visual: '🔊',
      answer: target.char,
      opts: opts.map((o) => ({ key: o.char, label: o.char, sub: o.emoji })),
    };
  }

  if (type === 'number') {
    const target = pickRandom(DATA.numbers);
    const others = DATA.numbers.filter((n) => n.value !== target.value).sort(() => Math.random() - 0.5).slice(0, 3);
    const opts = [target, ...others].sort(() => Math.random() - 0.5);
    return {
      type,
      prompt: DATA.ui.quizPromptNumber,
      speakText: `${target.value}. ${target.word}`,
      visual: '🔊',
      answer: String(target.value),
      opts: opts.map((o) => ({ key: String(o.value), label: String(o.value), sub: o.word })),
    };
  }

  const count = 1 + Math.floor(Math.random() * 8);
  const item = pickRandom(DATA.countingItems);
  const set = new Set([count]);
  while (set.size < 4) {
    const c = 1 + Math.floor(Math.random() * 9);
    set.add(c);
  }
  const opts = Array.from(set).sort((a, b) => a - b);
  return {
    type,
    prompt: DATA.ui.quizPromptCount(item.name),
    speakText: DATA.ui.quizPromptCount(item.name),
    visualObjects: Array(count).fill(item.emoji),
    answer: String(count),
    opts: opts.map((v) => ({ key: String(v), label: String(v), sub: item.emoji })),
  };
}

function renderQuiz() {
  const DATA = getData();
  const ui = DATA.ui;
  if (!currentQuiz) currentQuiz = generateQuiz();
  const q = currentQuiz;

  appEl.innerHTML = `
    <section class="screen">
      <div class="section-header">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
          <h1 class="section-title">${ui.quizTitle}</h1>
          <span class="mini-badge" style="background:#FFF7DE; color:#8E5B00;">🔥 ${ui.quizScoreLabel}: ${quizStreak}</span>
        </div>
      </div>

      <div class="panel-card quiz-stage">
        <p style="margin:0; font-family:var(--font-display); font-size:1.35rem; color:var(--text);">
          ${q.prompt}
        </p>

        ${q.visualObjects
          ? `<div class="objects-stage" style="max-width:480px;">${q.visualObjects.map((e) => `<span class="count-obj">${e}</span>`).join('')}</div>`
          : `<button class="toy-btn mango" id="quiz-hear" style="font-size:1.25rem; padding:16px 28px;">${ui.quizHearAgain}</button>`}

        <div class="quiz-option-grid">
          ${q.opts.map((o) => `
            <button class="quiz-option-card" data-qopt="${o.key}">
              <span>${o.label}</span>
              <span class="sub">${o.sub}</span>
            </button>
          `).join('')}
        </div>

        <button class="toy-btn soft sm" id="quiz-skip">${ui.otherQ}</button>
      </div>
    </section>
  `;

  document.getElementById('quiz-hear')?.addEventListener('click', () => {
    playPop();
    speak(q.speakText, { rate: 0.86 });
  });

  document.getElementById('quiz-skip').onclick = () => {
    playPop();
    currentQuiz = generateQuiz();
    renderQuiz();
  };

  appEl.querySelectorAll('[data-qopt]').forEach((btn) => {
    btn.onclick = () => {
      if (btn.dataset.qopt === q.answer) {
        quizStreak += 1;
        state.completedQuiz = (state.completedQuiz || 0) + 1;
        addStars(2);
        pulseStarPill();
        checkStickers();
        speak(`${q.answer}! ${pickRandom(DATA.praisePhrases)}`, { rate: 0.9 });
        showCelebrationModal(`🎯 ${q.answer}!`, pickRandom(DATA.praisePhrases), () => {
          currentQuiz = generateQuiz();
          renderQuiz();
          if (currentQuiz.type !== 'count') {
            setTimeout(() => speak(currentQuiz.speakText, { rate: 0.86 }), 250);
          }
        });
      } else {
        quizStreak = 0;
        playGentleRetry();
        btn.classList.remove('wobble');
        void btn.offsetWidth;
        btn.classList.add('wobble');
        const msg = pickRandom(DATA.retryPhrases);
        setBubuMood('curious', msg, 'anim-wiggle', 2600);
        speak(msg, { rate: 0.9 });
      }
    };
  });
}

// ======================== KARAOKE MINI STORIES ========================
function renderStoriesTab(container) {
  const DATA = getData();
  const isEn = state.settings.lang === 'en';
  const stories = MINI_STORIES[state.settings.lang] || MINI_STORIES.id;
  const story = stories[selectedStoryIdx % stories.length];

  container.innerHTML = `
    <div class="panel-card word-builder">
      <div class="showcase-emoji">${story.emoji}</div>
      <p style="margin:0; font-size:1.02rem; font-weight:800; color:var(--text-muted);">
        ${isEn ? 'Tap any word or press Read Together!' : 'Ketuk kata satu per satu atau tekan Baca Bareng!'}
      </p>

      <div class="story-words" id="story-words">
        ${story.words.map((w, i) => `
          <button class="story-word" data-widx="${i}">${w}</button>
        `).join('')}
      </div>

      <div style="display:flex; gap:10px; flex-wrap:wrap; justify-content:center;">
        <button class="toy-btn mango" id="story-read-all">🎶 ${isEn ? 'Read Together' : 'Baca Bareng'}</button>
        <button class="toy-btn soft sm" id="story-next">${DATA.ui.next}</button>
      </div>
    </div>
  `;

  container.querySelectorAll('[data-widx]').forEach((btn) => {
    btn.onclick = () => {
      playPop();
      container.querySelectorAll('.story-word').forEach((el) => el.classList.remove('active-word'));
      btn.classList.add('active-word');
      speak(btn.textContent, { rate: getReadRate() });
      setTimeout(() => btn.classList.remove('active-word'), 650);
    };
  });

  document.getElementById('story-read-all').onclick = () => {
    playPop();
    const btns = Array.from(container.querySelectorAll('.story-word'));
    const gap = readSpeed === 'slow' ? 1050 : 760;
    btns.forEach((b, idx) => {
      setTimeout(() => {
        btns.forEach((el) => el.classList.remove('active-word'));
        b.classList.add('active-word');
        speak(b.textContent, { rate: getReadRate() });
        if (idx === btns.length - 1) {
          setTimeout(() => {
            b.classList.remove('active-word');
            if (markUnique('completedStories', story.id, 3)) {
              pulseStarPill();
              checkStickers();
            }
            setBubuMood('encourage', isEn ? 'Wonderful reading!' : 'Lancar banget bacanya! 👏', 'anim-jump', 2600);
          }, 700);
        }
      }, idx * gap);
    });
  };

  document.getElementById('story-next').onclick = () => {
    playPop();
    selectedStoryIdx = (selectedStoryIdx + 1) % stories.length;
    renderStoriesTab(container);
  };
}

// ======================== RAK BUKU CERITA MINI (READ-TO-ME) ========================
function renderBooksTab(container) {
  const isEn = state.settings.lang === 'en';
  const books = MINI_BOOKS[state.settings.lang] || MINI_BOOKS.id;

  // Tampilan Rak Buku
  if (!activeBookId) {
    container.innerHTML = `
      <div class="books-grid">
        ${books.map((bk) => `
          <button class="book-cover-card" style="border-top-color:${bk.color}" data-openbook="${bk.id}">
            <div class="book-cover-emoji">${bk.coverEmoji}</div>
            <h3 style="margin:0; font-family:var(--font-display); font-size:1.3rem;">${bk.title}</h3>
            <span class="mini-badge">${bk.pages.length} ${isEn ? 'pages' : 'halaman'}</span>
            <span class="toy-btn sm" style="background:${bk.color}; margin-top:4px;">
              📖 ${isEn ? 'Open Book' : 'Buka Buku'}
            </span>
          </button>
        `).join('')}
      </div>
    `;

    container.querySelectorAll('[data-openbook]').forEach((card) => {
      card.onclick = () => {
        playTapCard();
        activeBookId = card.dataset.openbook;
        activeBookPage = 0;
        autoReadBook = false;
        renderBooksTab(container);
        const chosen = books.find((b) => b.id === activeBookId);
        if (chosen) speak(chosen.title, { rate: getReadRate() });
      };
    });
    return;
  }

  // Tampilan Halaman Buku
  const book = books.find((b) => b.id === activeBookId) || books[0];
  const page = book.pages[activeBookPage] || book.pages[0];
  const isFirst = activeBookPage === 0;
  const isLast = activeBookPage === book.pages.length - 1;

  container.innerHTML = `
    <div class="panel-card word-builder">
      <div style="display:flex; justify-content:space-between; align-items:center; width:min(100%, 620px); gap:8px;">
        <button class="toy-btn soft sm" id="bk-shelf">⬅️ ${isEn ? 'Bookshelf' : 'Rak Buku'}</button>
        <strong style="font-family:var(--font-display); color:${book.color};">${book.title}</strong>
        <span class="mini-badge">${activeBookPage + 1}/${book.pages.length}</span>
      </div>

      <div class="book-page-stage">
        <div class="book-page-art">${page.emoji}</div>
        <p class="book-page-text">${page.text}</p>

        <div style="display:flex; gap:10px; flex-wrap:wrap; justify-content:center;">
          <button class="toy-btn mango big-read-btn" id="bk-read-page">
            🔊 ${isEn ? 'Read This Page' : 'Bacakan Halaman Ini'}
          </button>
          <button class="toy-btn ${autoReadBook ? 'coral' : 'leaf'} sm" id="bk-read-all">
            ${autoReadBook ? (isEn ? '⏹ Stop' : '⏹ Berhenti') : (isEn ? '📖 Read All' : '📖 Baca Otomatis')}
          </button>
        </div>
      </div>

      <div class="book-page-dots">
        ${book.pages.map((_, idx) => `<span class="book-dot ${idx === activeBookPage ? 'active' : ''}"></span>`).join('')}
      </div>

      <div style="display:flex; gap:12px; justify-content:center;">
        <button class="toy-btn soft sm" id="bk-prev" ${isFirst ? 'disabled style="opacity:0.4;"' : ''}>⬅️ ${isEn ? 'Prev' : 'Sebelumnya'}</button>
        <button class="toy-btn sm" id="bk-next">${isLast ? (isEn ? 'Finish Book! 🎉' : 'Selesai! 🎉') : `${isEn ? 'Next' : 'Berikutnya'} ➡️`}</button>
      </div>
    </div>
  `;

  const finishBook = () => {
    autoReadBook = false;
    markUnique('completedStories', book.id, 4);
    pulseStarPill();
    checkStickers();
    showCelebrationModal(
      isEn ? `Finished "${book.title}"! 📚` : `Selesai Baca "${book.title}"! 📚`,
      pickRandom(getData().praisePhrases),
      () => {
        activeBookId = null;
        renderBooksTab(container);
      }
    );
  };

  document.getElementById('bk-shelf').onclick = () => {
    playPop();
    autoReadBook = false;
    activeBookId = null;
    renderBooksTab(container);
  };

  document.getElementById('bk-read-page').onclick = () => {
    playPop();
    autoReadBook = false;
    setBubuMood('happy', isEn ? 'Listen closely!' : 'Dengarkan Bubu ya!', 'anim-clap');
    speak(page.text, { rate: getReadRate() });
  };

  document.getElementById('bk-read-all').onclick = () => {
    playPop();
    if (autoReadBook) {
      autoReadBook = false;
      window.speechSynthesis?.cancel();
      renderBooksTab(container);
      return;
    }
    autoReadBook = true;
    renderBooksTab(container);
    const readCurrent = () => {
      if (!autoReadBook || activeBookId !== book.id) return;
      const p = book.pages[activeBookPage];
      speak(p.text, {
        rate: getReadRate(),
        onEnd: () => {
          if (!autoReadBook || activeBookId !== book.id) return;
          if (activeBookPage < book.pages.length - 1) {
            setTimeout(() => {
              if (!autoReadBook) return;
              activeBookPage += 1;
              renderBooksTab(container);
              readCurrent();
            }, 650);
          } else {
            finishBook();
          }
        },
      });
    };
    readCurrent();
  };

  document.getElementById('bk-prev').onclick = () => {
    if (isFirst) return;
    playPop();
    autoReadBook = false;
    activeBookPage -= 1;
    renderBooksTab(container);
  };

  document.getElementById('bk-next').onclick = () => {
    playPop();
    autoReadBook = false;
    if (isLast) finishBook();
    else {
      activeBookPage += 1;
      renderBooksTab(container);
    }
  };
}

// ======================== BUBU CLOSET (STAR REWARDS) ========================
function renderCloset() {
  const isEn = state.settings.lang === 'en';
  const owned = Array.isArray(state.ownedAccessories) ? state.ownedAccessories : ['none'];
  const current = state.equippedAccessory || 'none';

  appEl.innerHTML = `
    <section class="screen">
      <div class="section-header">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
          <h1 class="section-title">👑 ${isEn ? 'Bubu Closet' : 'Lemari Bubu'}</h1>
          <span class="mini-badge" style="background:#FFF7DE; color:#8E5B00;">⭐ ${state.stars}</span>
        </div>
        <p style="margin:0; font-weight:700; color:var(--text-muted);">
          ${isEn
            ? 'Spend your learning stars to dress up Bubu! (100% free — stars only)'
            : 'Tukar bintang belajarmu untuk mendandani Bubu! (100% gratis, hanya pakai bintang)'}
        </p>
      </div>

      <div class="panel-card" style="text-align:center; margin-bottom:16px;">
        <div class="hero-mascot-wrap" style="display:inline-flex;">
          <img src="${BUBU_MOODS.happy}" alt="Bubu" class="hero-mascot" style="width:150px; height:150px;" />
          ${renderAccOverlayHtml()}
        </div>
      </div>

      <div class="closet-grid">
        ${BUBU_ACCESSORIES.map((acc) => {
          const isOwned = owned.includes(acc.id);
          const isEquipped = current === acc.id;
          const label = isEn ? acc.nameEn : acc.nameId;
          return `
            <div class="closet-card ${isEquipped ? 'equipped' : ''}">
              <div class="closet-emoji">${acc.emoji}</div>
              <h3>${label}</h3>
              ${isEquipped
                ? `<button class="toy-btn leaf sm" data-acc="${acc.id}" disabled>${isEn ? 'Wearing ✓' : 'Dipakai ✓'}</button>`
                : isOwned
                  ? `<button class="toy-btn sm" data-acc="${acc.id}">${isEn ? 'Wear' : 'Pakai'}</button>`
                  : `<button class="toy-btn mango sm" data-buy="${acc.id}">⭐ ${acc.cost}</button>`}
            </div>
          `;
        }).join('')}
      </div>
    </section>
  `;

  appEl.querySelectorAll('[data-acc]').forEach((btn) => {
    btn.onclick = () => {
      playPop();
      state.equippedAccessory = btn.dataset.acc;
      saveState();
      syncBuddyAccessory();
      setBubuMood('encourage', isEn ? 'I love this look!' : 'Wah, Bubu jadi keren! ✨', 'anim-jump', 2600);
      renderCloset();
    };
  });

  appEl.querySelectorAll('[data-buy]').forEach((btn) => {
    btn.onclick = () => {
      const acc = BUBU_ACCESSORIES.find((a) => a.id === btn.dataset.buy);
      if (!acc) return;
      if (state.stars >= acc.cost) {
        state.stars -= acc.cost;
        if (!Array.isArray(state.ownedAccessories)) state.ownedAccessories = ['none'];
        state.ownedAccessories.push(acc.id);
        state.equippedAccessory = acc.id;
        saveState();
        pulseStarPill();
        syncBuddyAccessory();
        celebrateBurst();
        playSuccess();
        setBubuMood('celebrate', isEn ? 'Yay! New outfit unlocked!' : 'Yeay! Aksesori baru! 🎉', 'anim-jump', 2800);
        renderCloset();
      } else {
        playGentleRetry();
        btn.classList.remove('wobble');
        void btn.offsetWidth;
        btn.classList.add('wobble');
        const need = acc.cost - state.stars;
        setBubuMood('curious', isEn ? `Need ${need} more stars!` : `Kurang ${need} bintang lagi ya!`, 'anim-wiggle', 2600);
      }
    };
  });
}

// ======================== STICKERS ========================
function renderStickers() {
  const DATA = getData();
  const ui = DATA.ui;
  appEl.innerHTML = `
    <section class="screen">
      <div class="section-header">
        <h1 class="section-title">${ui.stickerTitle(state.childName)}</h1>
        <p style="margin:0; font-weight:700; color:var(--text-muted);">
          ${ui.stickerSubtitle(state.unlockedStickers.length, DATA.stickers.length)}
        </p>
      </div>
      <div class="sticker-grid">
        ${DATA.stickers.map((s) => {
          const unlocked = state.unlockedStickers.includes(s.id);
          return `
            <div class="sticker-card ${unlocked ? '' : 'locked'}">
              <div class="sticker-emoji">${s.emoji}</div>
              <h3>${s.title}</h3>
              <p>${unlocked ? ui.earned : s.desc}</p>
            </div>
          `;
        }).join('')}
      </div>
    </section>
  `;
}

// ======================== PRINTABLE WORKSHEET (A4 PDF) ========================
function openWorksheetPreview() {
  const DATA = getData();
  const isEn = state.settings.lang === 'en';
  const traceChars = ['A', 'B', 'C', 'D', 'E', '1', '2', '3'];
  const mathProblems = [
    '🍎🍎 + 🍎 = ',
    '⭐⭐ + ⭐⭐ = ',
    '🍓🍓🍓 − 1 = ',
    '🐟🐟🐟 + 🐟🐟 = ',
    '🎈🎈🎈🎈 − 2 = ',
    '🍊🍊🍊 + 🍊 = ',
  ];

  worksheetOverlay.innerHTML = `
    <div class="worksheet-toolbar">
      <button class="toy-btn soft sm" id="ws-close">⬅️ ${isEn ? 'Back' : 'Kembali'}</button>
      <div style="display:flex; gap:10px;">
        <button class="toy-btn leaf sm" id="ws-print">🖨️ ${isEn ? 'Print / Save PDF' : 'Cetak / Simpan PDF'}</button>
      </div>
    </div>

    <div class="worksheet-page">
      <div class="ws-header">
        <div>
          <h2>🐻 ${DATA.appName} — ${isEn ? 'Practice Worksheet' : 'Lembar Kerja Latihan'}</h2>
          <p style="margin:4px 0 0; font-size:0.9rem; color:#7B6A58; font-weight:700;">
            ${isEn ? 'Trace neatly with a pencil, then count the pictures!' : 'Tebalkan garis dengan pensil, lalu hitung gambarnya ya!'}
          </p>
        </div>
        <div class="ws-meta">
          ${isEn ? 'Name' : 'Nama'}: ${state.childName}<br/>
          ${isEn ? 'Date' : 'Tanggal'}: _____________
        </div>
      </div>

      <h3 class="ws-section-title">1. ${isEn ? 'Trace Letters & Numbers' : 'Latihan Menebalkan Huruf & Angka'}</h3>
      ${traceChars.map((ch) => `
        <div class="ws-trace-row">
          <div class="ws-trace-box solid">${ch}</div>
          <div class="ws-trace-box">${ch}</div>
          <div class="ws-trace-box">${ch}</div>
          <div class="ws-trace-box">${ch}</div>
          <div class="ws-trace-box">${ch}</div>
          <div class="ws-trace-box"></div>
        </div>
      `).join('')}

      <h3 class="ws-section-title">2. ${isEn ? 'Count & Write the Answer' : 'Hitung & Tulis Jawabannya'}</h3>
      <div class="ws-math-grid">
        ${mathProblems.map((p) => `
          <div class="ws-math-box">
            <span>${p}</span>
            <span class="ws-answer-line"></span>
          </div>
        `).join('')}
      </div>

      <p style="text-align:center; margin:20px 0 0; font-size:0.82rem; color:#7B6A58; font-weight:700;">
        ${DATA.appName} • ${isEn ? 'Give yourself a star when finished! ⭐' : 'Beri 1 bintang di sini kalau sudah selesai! ⭐'}
      </p>
    </div>
  `;

  worksheetOverlay.classList.remove('hidden');
  document.getElementById('ws-close').onclick = () => {
    playPop();
    worksheetOverlay.classList.add('hidden');
  };
  document.getElementById('ws-print').onclick = () => {
    playPop();
    window.print();
  };
}

// ======================== PARENTAL GATE & SETTINGS ========================
function openParentalGate(onSuccess) {
  const ui = getData().ui;
  const a = 6 + Math.floor(Math.random() * 8);
  const b = 5 + Math.floor(Math.random() * 8);
  const answer = a + b;

  showModal(`
    <h2>${ui.gateTitle}</h2>
    <p style="font-weight:700; color:#7B6A58; margin:0 0 14px;">${ui.gateDesc}</p>
    <div style="font-family:var(--font-display); font-size:2rem; margin-bottom:12px;">
      ${a} + ${b} = ?
    </div>
    <input type="number" id="gate-input" class="text-input" inputmode="numeric" placeholder="${ui.gatePlaceholder}" style="text-align:center; margin-bottom:14px;" />
    <p id="gate-err" style="color:#DF4B4B; font-weight:800; margin:0 0 10px; min-height:20px;"></p>
    <div style="display:flex; gap:10px; justify-content:center;">
      <button class="toy-btn soft sm" id="gate-cancel">${ui.cancel}</button>
      <button class="toy-btn leaf sm" id="gate-ok">${ui.open}</button>
    </div>
  `);

  const input = document.getElementById('gate-input');
  input.focus();
  const submit = () => {
    if (Number(input.value) === answer) {
      playPop();
      hideModal();
      onSuccess();
    } else {
      playGentleRetry();
      document.getElementById('gate-err').textContent = ui.gateWrong;
      input.value = '';
      input.focus();
    }
  };
  document.getElementById('gate-ok').onclick = submit;
  input.onkeydown = (e) => { if (e.key === 'Enter') submit(); };
  document.getElementById('gate-cancel').onclick = () => { playPop(); hideModal(); };
}

function openParentPanel() {
  const ui = getData().ui;
  showModal(`
    <h2>${ui.parentTitle}</h2>
    <p style="font-weight:700; color:#7B6A58; font-size:0.92rem; margin:0 0 10px;">
      ${ui.parentDesc(state.childName)}
    </p>

    <div class="parent-section">
      <h4>${ui.progressHeading}</h4>
      <div class="parent-stats-grid">
        <div class="parent-stat-box"><strong>${state.stars} ⭐</strong><span>${ui.statStars}</span></div>
        <div class="parent-stat-box"><strong>${state.completedLetters.length}/26</strong><span>${ui.statLetters}</span></div>
        <div class="parent-stat-box"><strong>${state.completedTracing.length}</strong><span>${ui.statTracing}</span></div>
        <div class="parent-stat-box"><strong>${state.completedMath} / ${state.completedQuiz || 0}</strong><span>${ui.statMath} / ${ui.statQuiz}</span></div>
      </div>
    </div>

    <div class="parent-section">
      <h4>${ui.languageHeading}</h4>
      <div class="timer-chips">
        <button class="timer-chip ${state.settings.lang === 'id' ? 'active' : ''}" data-lang="id">🇮🇩 Bahasa Indonesia</button>
        <button class="timer-chip ${state.settings.lang === 'en' ? 'active' : ''}" data-lang="en">🇬🇧 English</button>
      </div>
    </div>

    <div class="parent-section">
      <h4>${ui.childNameHeading}</h4>
      <input type="text" id="parent-name-input" class="text-input" maxlength="20" value="${state.childName}" />
    </div>

    <div class="parent-section">
      <h4>${ui.timerHeading}</h4>
      <div class="timer-chips">
        ${APP_CONFIG.timerOptions.map((m) => `
          <button class="timer-chip ${state.settings.timerMinutes === m ? 'active' : ''}" data-topt="${m}">
            ${m === 0 ? ui.timerFree : `${m} mnt`}
          </button>
        `).join('')}
      </div>
    </div>

    <div class="parent-section">
      <h4>${ui.worksheetHeading}</h4>
      <p style="margin:0 0 10px; font-size:0.86rem; font-weight:700; color:#7B6A58;">${ui.worksheetDesc}</p>
      <button class="toy-btn mango sm" id="p-worksheet" style="width:100%;">🖨️ ${ui.worksheetBtn}</button>
    </div>

    <div class="parent-section">
      <h4>${ui.soundHeading}</h4>
      <div class="toggle-row">
        <span>${ui.voiceLabel}</span>
        <button class="toy-btn sm ${state.settings.voiceEnabled ? 'leaf' : 'soft'}" id="p-toggle-voice">
          ${state.settings.voiceEnabled ? 'ON' : 'OFF'}
        </button>
      </div>
      <div class="toggle-row">
        <span>${ui.sfxLabel}</span>
        <button class="toy-btn sm ${state.settings.sfxEnabled ? 'leaf' : 'soft'}" id="p-toggle-sfx">
          ${state.settings.sfxEnabled ? 'ON' : 'OFF'}
        </button>
      </div>
      <div class="toggle-row">
        <span>${ui.bgmLabel}</span>
        <button class="toy-btn sm ${state.settings.bgmEnabled ? 'leaf' : 'soft'}" id="p-toggle-bgm">
          ${state.settings.bgmEnabled ? 'ON' : 'OFF'}
        </button>
      </div>
    </div>

    <div style="display:flex; gap:10px; justify-content:space-between; margin-top:16px; flex-wrap:wrap;">
      <button class="toy-btn coral sm" id="p-reset">${ui.resetProgress}</button>
      <button class="toy-btn sm" id="p-save">${ui.saveClose}</button>
    </div>
  `);

  modalCard.querySelectorAll('[data-lang]').forEach((btn) => {
    btn.onclick = () => {
      playPop();
      switchLanguage(btn.dataset.lang);
      openParentPanel();
    };
  });

  modalCard.querySelectorAll('[data-topt]').forEach((btn) => {
    btn.onclick = () => {
      playPop();
      const mins = Number(btn.dataset.topt);
      state.settings.timerMinutes = mins;
      timerSecondsLeft = mins > 0 ? mins * 60 : null;
      saveState();
      startSleepTimer();
      openParentPanel();
    };
  });

  document.getElementById('p-worksheet').onclick = () => {
    playPop();
    hideModal();
    openWorksheetPreview();
  };

  document.getElementById('p-toggle-voice').onclick = () => {
    state.settings.voiceEnabled = !state.settings.voiceEnabled;
    saveState(); playPop(); openParentPanel();
  };
  document.getElementById('p-toggle-sfx').onclick = () => {
    state.settings.sfxEnabled = !state.settings.sfxEnabled;
    saveState(); openParentPanel();
  };
  document.getElementById('p-toggle-bgm').onclick = () => {
    state.settings.bgmEnabled = !state.settings.bgmEnabled;
    saveState(); updateBgm(); playPop(); openParentPanel();
  };
  document.getElementById('p-reset').onclick = () => {
    if (confirm(state.settings.lang === 'en' ? 'Reset all progress and stars?' : 'Yakin ingin mengulang semua progres & bintang dari awal?')) {
      resetProgress();
      playPop();
      hideModal();
      navigate('home');
    }
  };
  document.getElementById('p-save').onclick = () => {
    const val = document.getElementById('parent-name-input').value.trim();
    if (val) state.childName = val;
    saveState();
    playPop();
    hideModal();
    renderTopbar();
    if (currentRoute === 'home') renderHome();
  };
}

// ======================== INIT ========================
document.addEventListener('pointerdown', unlockAudioOnFirstGesture, { once: true });
updateStreak();
updateChromeText();
renderTopbar();
navigate('home');
startSleepTimer();
