import './style.css';
import { GameEngine } from './game/GameEngine.js';

const engine = new GameEngine();

// Title Screen option state
let selectedIntensity = 'relentless';
let selectedAudioMode = 'full';

// Segmented button bindings
document.querySelectorAll('#intensity-select .seg-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#intensity-select .seg-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    selectedIntensity = btn.dataset.intensity;
  });
});

document.querySelectorAll('#audio-mode-select .seg-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#audio-mode-select .seg-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    selectedAudioMode = btn.dataset.mode;
  });
});

// Start Game
document.getElementById('btn-start-game').addEventListener('click', () => {
  engine.startNewGame({
    intensity: selectedIntensity,
    audioMode: selectedAudioMode
  });
});

// Play Again from Ending Screen
document.getElementById('btn-play-again').addEventListener('click', () => {
  engine.startNewGame({
    intensity: selectedIntensity,
    audioMode: selectedAudioMode
  });
});

// Pause Screen controls
document.getElementById('btn-resume').addEventListener('click', () => {
  engine.resumeGame();
});

document.getElementById('btn-restart-pause').addEventListener('click', () => {
  engine.startNewGame({
    intensity: selectedIntensity,
    audioMode: selectedAudioMode
  });
});

document.getElementById('btn-trigger-scare').addEventListener('click', () => {
  engine.resumeGame();
  setTimeout(() => {
    engine.scares.fireFullJumpScare({
      variant: 'shriek',
      duration: 0.95,
      sanityDamage: 0,
      speaker: 'THE VESSEL',
      subtitle: '"DID I SCARE YOU?"'
    });
  }, 220);
});

document.getElementById('pause-volume').addEventListener('input', (e) => {
  engine.audio.setVolume(parseFloat(e.target.value));
});

document.getElementById('pause-sens').addEventListener('input', (e) => {
  engine.mouseSens = parseFloat(e.target.value);
});

// Brightness sync across Title Screen, Pause Menu, hotkeys, and localStorage
const titleBrightnessInput = document.getElementById('title-brightness');
const titleBrightnessVal = document.getElementById('title-brightness-val');
const pauseBrightnessInput = document.getElementById('pause-brightness');
const pauseBrightnessVal = document.getElementById('pause-brightness-val');

function syncBrightnessUI(val) {
  const pct = `${Math.round(val * 100)}%`;
  if (titleBrightnessInput) titleBrightnessInput.value = String(val);
  if (titleBrightnessVal) titleBrightnessVal.textContent = pct;
  if (pauseBrightnessInput) pauseBrightnessInput.value = String(val);
  if (pauseBrightnessVal) pauseBrightnessVal.textContent = pct;
}

const savedBrightness = (() => {
  try {
    const raw = parseFloat(localStorage.getItem('floor14_brightness'));
    return Number.isFinite(raw) ? raw : 1.35;
  } catch {
    return 1.35;
  }
})();

engine.setBrightness(savedBrightness, false);
syncBrightnessUI(engine.brightness);

titleBrightnessInput?.addEventListener('input', (e) => {
  engine.setBrightness(parseFloat(e.target.value), false);
});

pauseBrightnessInput?.addEventListener('input', (e) => {
  engine.setBrightness(parseFloat(e.target.value), false);
});

window.addEventListener('floor14:brightness', (e) => {
  syncBrightnessUI(e.detail);
});
