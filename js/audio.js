/**
 * Mesin Suara Karakter Kartun "Bubu" (Web Audio API + Auto MP3 + TTS Fallback)
 * - 100% gratis, bebas klaim hak cipta, ukuran 0 KB untuk SFX
 * - Auto-ducking BGM saat Bubu berbicara
 * - Jika file MP3 rekaman suara kartun ditaruh di ./audio/..., otomatis diputar lebih dulu!
 */
import { state } from './state.js';

let audioCtx = null;
let bgmTimer = null;
let bgmGainNode = null;
let bgmStep = 0;

// Melodi kalimba/marimba ceria & lembut (C major pentatonic)
const BGM_NOTES = [523.25, 659.25, 783.99, 659.25, 587.33, 698.46, 880.0, 783.99];

function ensureAudioContext() {
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) {
      audioCtx = new Ctx();
      bgmGainNode = audioCtx.createGain();
      bgmGainNode.gain.value = 0.06;
      bgmGainNode.connect(audioCtx.destination);
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(freq, duration = 0.14, type = 'sine', volume = 0.16, slideTo = null, delay = 0) {
  if (!state.settings.sfxEnabled) return;
  const ctx = ensureAudioContext();
  if (!ctx) return;

  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (slideTo) {
    osc.frequency.exponentialRampToValueAtTime(slideTo, start + duration);
  }

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

export function playPop() {
  playTone(460, 0.08, 'sine', 0.14, 720);
}

export function playTapCard() {
  playTone(540, 0.1, 'triangle', 0.12, 760);
}

// Efek ceria kartun saat Bubu disentuh
export function playBubuGiggle() {
  playTone(520, 0.08, 'sine', 0.12, 780, 0);
  playTone(620, 0.08, 'sine', 0.12, 920, 0.09);
  playTone(740, 0.12, 'sine', 0.12, 1080, 0.18);
}

export function playSparkle(progress = 0.5) {
  const base = 560 + progress * 520;
  playTone(base, 0.07, 'sine', 0.06, base + 140);
}

export function playSuccess() {
  playTone(523.25, 0.14, 'triangle', 0.16, null, 0);
  playTone(659.25, 0.14, 'triangle', 0.16, null, 0.09);
  playTone(783.99, 0.18, 'triangle', 0.18, null, 0.18);
  playTone(1046.5, 0.34, 'sine', 0.18, null, 0.27);
}

export function playGentleRetry() {
  // Suara "boing" kartun lembut (tidak pernah memakai buzzer keras)
  playTone(360, 0.14, 'sine', 0.13, 270, 0);
  playTone(290, 0.18, 'sine', 0.1, 250, 0.12);
}

export function playLullaby() {
  const ctx = ensureAudioContext();
  if (!ctx) return;
  const lullaby = [659.25, 587.33, 523.25, 440, 392, 440, 523.25];
  lullaby.forEach((n, i) => {
    const start = ctx.currentTime + i * 0.42;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(n, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(0.11, start + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.55);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.6);
  });
}

function duckBgm(ducked) {
  if (!audioCtx || !bgmGainNode) return;
  const target = ducked ? 0.015 : 0.06;
  bgmGainNode.gain.cancelScheduledValues(audioCtx.currentTime);
  bgmGainNode.gain.linearRampToValueAtTime(target, audioCtx.currentTime + 0.15);
}

export function updateBgm() {
  if (bgmTimer) {
    clearInterval(bgmTimer);
    bgmTimer = null;
  }
  if (!state.settings.bgmEnabled) return;

  bgmTimer = setInterval(() => {
    if (!state.settings.bgmEnabled) return;
    const ctx = ensureAudioContext();
    if (!ctx || ctx.state !== 'running') return;
    const freq = BGM_NOTES[bgmStep % BGM_NOTES.length];
    bgmStep += 1;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const noteGain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    noteGain.gain.setValueAtTime(0.0001, now);
    noteGain.gain.linearRampToValueAtTime(0.8, now + 0.03);
    noteGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
    osc.connect(noteGain);
    noteGain.connect(bgmGainNode);
    osc.start(now);
    osc.stop(now + 0.48);
  }, 540);
}

function pickVoice(lang = 'id-ID') {
  if (!('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  const prefix = lang.slice(0, 2).toLowerCase();
  const matched = voices.filter((v) => v.lang && v.lang.toLowerCase().startsWith(prefix));
  // Utamakan suara Google yang lebih natural & hangat
  return (
    matched.find((v) => /google/i.test(v.name)) ||
    matched[0] ||
    (prefix === 'id' ? voices.find((v) => v.lang && v.lang.toLowerCase().includes('ind')) : null) ||
    null
  );
}

const speechListeners = new Set();
export function onSpeechStateChange(fn) {
  speechListeners.add(fn);
  return () => speechListeners.delete(fn);
}

function notifySpeech(speaking) {
  speechListeners.forEach((fn) => {
    try { fn(speaking); } catch {}
  });
}

function speakTtsFallback(text, rate, pitch, targetLang, onEnd = null) {
  if (!('speechSynthesis' in window)) {
    if (onEnd) setTimeout(onEnd, 900);
    return;
  }
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    const voice = pickVoice(targetLang);
    if (voice) utter.voice = voice;
    utter.lang = targetLang;
    utter.volume = 1.0; // Suara maksimal kuat & jelas
    utter.rate = Math.min(1.08, Math.max(0.68, rate));
    utter.pitch = Math.min(1.42, Math.max(1.2, pitch));
    utter.onstart = () => { duckBgm(true); notifySpeech(true); };
    utter.onend = () => { duckBgm(false); notifySpeech(false); if (onEnd) onEnd(); };
    utter.onerror = () => { duckBgm(false); notifySpeech(false); if (onEnd) onEnd(); };
    window.speechSynthesis.speak(utter);
  } catch {
    duckBgm(false);
    notifySpeech(false);
    if (onEnd) onEnd();
  }
}

/**
 * Bacakan teks dengan gaya suara kartun Bubu.
 * Prioritas 1: File MP3 rekaman karakter kartun (`audioSrc`)
 * Prioritas 2: TTS perangkat (diutamakan Google Voice) dengan volume maksimal & pitch kartun
 */
export function speak(text, { rate = 0.92, pitch = 1.32, lang = null, audioSrc = null, onEnd = null } = {}) {
  if (!state.settings.voiceEnabled) {
    if (onEnd) setTimeout(onEnd, 1200);
    return;
  }
  const targetLang = lang || (state.settings.lang === 'en' ? 'en-US' : 'id-ID');

  if (audioSrc) {
    duckBgm(true);
    notifySpeech(true);
    const el = new Audio(audioSrc);
    el.volume = 1.0;
    el.onended = () => { duckBgm(false); notifySpeech(false); if (onEnd) onEnd(); };
    el.onerror = () => speakTtsFallback(text, rate, pitch, targetLang, onEnd);
    el.play().catch(() => speakTtsFallback(text, rate, pitch, targetLang, onEnd));
    return;
  }

  speakTtsFallback(text, rate, pitch, targetLang, onEnd);
}

export function unlockAudioOnFirstGesture() {
  ensureAudioContext();
  if ('speechSynthesis' in window) {
    window.speechSynthesis.getVoices();
  }
  updateBgm();
}
