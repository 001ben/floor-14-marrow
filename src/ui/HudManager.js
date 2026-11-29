/**
 * Manages all UI overlays: Title Screen, Diegetic HUD, Peephole Fisheye Mask,
 * Butterfly Effect Notifications, Timed Branching Choices, DON'T MOVE! reticle,
 * QTE prompts, Totem Premonition flashes, Clues, Pause, and Ending Screen.
 */
export class HudManager {
  constructor() {
    this.el = {
      titleScreen: document.getElementById('title-screen'),
      hud: document.getElementById('hud'),
      actLabel: document.getElementById('hud-act-label'),
      objective: document.getElementById('hud-objective'),
      progress: document.getElementById('hud-progress'),
      bpmValue: document.getElementById('bpm-value'),
      bpmDot: document.querySelector('.bpm-dot'),
      barSanity: document.getElementById('bar-sanity'),
      barBattery: document.getElementById('bar-battery'),
      tagMarcus: document.getElementById('tag-marcus'),
      tagElena: document.getElementById('tag-elena'),
      crosshair: document.getElementById('crosshair'),
      interactPrompt: document.getElementById('interact-prompt'),
      interactKey: document.getElementById('interact-key'),
      interactLabel: document.getElementById('interact-label'),
      subtitleBox: document.getElementById('subtitle-box'),
      subtitleSpeaker: document.getElementById('subtitle-speaker'),
      subtitleText: document.getElementById('subtitle-text'),
      butterflyToast: document.getElementById('butterfly-toast'),
      butterflyDesc: document.getElementById('butterfly-desc'),
      fxBlood: document.getElementById('fx-blood'),
      fxGlitch: document.getElementById('fx-glitch'),
      fxFlash: document.getElementById('fx-flash'),
      peepholeMask: document.getElementById('fx-peephole-mask'),
      premonitionOverlay: document.getElementById('premonition-overlay'),
      premonitionVisual: document.getElementById('premonition-visual'),
      premonitionCaption: document.getElementById('premonition-caption'),
      // DON'T MOVE!
      dmOverlay: document.getElementById('dont-move-overlay'),
      dmProgressRing: document.getElementById('dm-progress-ring'),
      dmSafeZone: document.getElementById('dm-safe-zone'),
      dmCursorDot: document.getElementById('dm-cursor-dot'),
      dmStabilityText: document.getElementById('dm-stability-text'),
      // QTE
      qteOverlay: document.getElementById('qte-overlay'),
      qteActionLabel: document.getElementById('qte-action-label'),
      qteTimerRing: document.getElementById('qte-timer-ring'),
      qteKeyDisplay: document.getElementById('qte-key-display'),
      qteSubhint: document.getElementById('qte-subhint'),
      // Choice
      choiceOverlay: document.getElementById('choice-overlay'),
      choicePrompt: document.getElementById('choice-prompt'),
      choiceTimerBar: document.getElementById('choice-timer-bar'),
      choiceButtons: document.getElementById('choice-buttons'),
      // Clue modal
      clueModal: document.getElementById('clue-modal'),
      clueTag: document.getElementById('clue-tag'),
      clueTitle: document.getElementById('clue-title'),
      clueBody: document.getElementById('clue-body'),
      clueCloseBtn: document.getElementById('clue-close-btn'),
      // Pause & Ending
      pauseOverlay: document.getElementById('pause-overlay'),
      endingScreen: document.getElementById('ending-screen'),
      endingBadge: document.getElementById('ending-badge'),
      endingTitle: document.getElementById('ending-title'),
      endingNarrative: document.getElementById('ending-narrative'),
      endingStats: document.getElementById('ending-stats'),
      endingChoicesList: document.getElementById('ending-choices-list')
    };

    this._subtitleTimer = null;
    this._butterflyTimer = null;
    this._flashTimer = null;
    this._glitchTimer = null;
  }

  showTitle() {
    this.el.titleScreen.classList.remove('hidden');
    this.el.hud.classList.add('hidden');
    this.el.endingScreen.classList.add('hidden');
    this.el.pauseOverlay.classList.add('hidden');
  }

  showGameplayHUD() {
    this.el.titleScreen.classList.add('hidden');
    this.el.endingScreen.classList.add('hidden');
    this.el.pauseOverlay.classList.add('hidden');
    this.el.hud.classList.remove('hidden');
  }

  setPaused(paused) {
    this.el.pauseOverlay.classList.toggle('hidden', !paused);
  }

  setActAndObjective(actText, objectiveText) {
    if (actText) this.el.actLabel.textContent = actText;
    if (objectiveText) this.el.objective.textContent = objectiveText;
  }

  setProgress(fuses, polaroids) {
    this.el.progress.textContent = `Fuses: ${fuses}/3   |   Totem Polaroids: ${polaroids}/3`;
  }

  updateVitals(sanity, battery, bpm) {
    this.el.barSanity.style.width = `${Math.max(0, Math.min(100, sanity))}%`;
    this.el.barBattery.style.width = `${Math.max(0, Math.min(100, battery))}%`;
    this.el.bpmValue.textContent = Math.round(bpm);

    const beatSec = (60 / Math.max(60, bpm)).toFixed(2);
    this.el.bpmDot.style.animationDuration = `${beatSec}s`;

    // Low sanity blood-vignette intensity
    const bloodOpacity = sanity < 55 ? ((55 - sanity) / 55) * 0.72 : 0;
    this.el.fxBlood.style.opacity = bloodOpacity.toFixed(2);
  }

  setSurvivorStatus(character, status) {
    const pill = character === 'marcus' ? this.el.tagMarcus : this.el.tagElena;
    pill.classList.remove('alive', 'dead', 'unknown');
    pill.classList.add(status);
    const name = character.toUpperCase();
    const label = status === 'alive' ? 'ALIVE' : status === 'dead' ? 'DECEASED' : 'POSSESSED?';
    pill.textContent = `${name}: ${label}`;
  }

  setInteractPrompt(visible, label = '', key = 'E') {
    this.el.interactPrompt.classList.toggle('hidden', !visible);
    this.el.crosshair.classList.toggle('active', visible);
    if (visible) {
      this.el.interactKey.textContent = key;
      this.el.interactLabel.textContent = label;
    }
  }

  setPeepholeMask(visible) {
    this.el.peepholeMask.classList.toggle('hidden', !visible);
    this.el.hud.classList.toggle('hud-hidden-soft', visible);
  }

  setHudSoftHidden(hidden) {
    this.el.hud.classList.toggle('hud-hidden-soft', hidden);
  }

  showSubtitle(speaker, text, seconds = 3.2) {
    if (this._subtitleTimer) clearTimeout(this._subtitleTimer);
    this.el.subtitleSpeaker.textContent = speaker ? `${speaker}:` : '';
    this.el.subtitleText.textContent = text;
    this.el.subtitleBox.classList.remove('hidden');
    this._subtitleTimer = setTimeout(() => {
      this.el.subtitleBox.classList.add('hidden');
    }, seconds * 1000);
  }

  showButterflyToast(description) {
    if (this._butterflyTimer) clearTimeout(this._butterflyTimer);
    this.el.butterflyDesc.textContent = description;
    this.el.butterflyToast.classList.remove('hidden');
    this._butterflyTimer = setTimeout(() => {
      this.el.butterflyToast.classList.add('hidden');
    }, 4500);
  }

  triggerFlash(durationSec = 0.25, color = '#ffffff') {
    if (this._flashTimer) clearTimeout(this._flashTimer);
    this.el.fxFlash.style.background = color;
    this.el.fxFlash.style.opacity = '0.78';
    this._flashTimer = setTimeout(() => {
      this.el.fxFlash.style.opacity = '0';
    }, durationSec * 1000);
  }

  triggerJumpScareFX(durationSec = 0.9) {
    if (this._glitchTimer) clearTimeout(this._glitchTimer);
    this.el.fxGlitch.classList.add('active');
    this.el.fxBlood.style.opacity = '0.92';
    this.triggerFlash(0.12, '#ff1822');

    this._glitchTimer = setTimeout(() => {
      this.el.fxGlitch.classList.remove('active');
    }, durationSec * 1000);
  }

  showPremonitionFlash(headline, caption, durationMs = 1750) {
    this.el.premonitionVisual.textContent = headline;
    this.el.premonitionCaption.textContent = caption;
    this.el.premonitionOverlay.classList.remove('hidden');
    setTimeout(() => {
      this.el.premonitionOverlay.classList.add('hidden');
    }, durationMs);
  }

  // ==================== DON'T MOVE! HUD ====================
  showDontMove(visible) {
    this.el.dmOverlay.classList.toggle('hidden', !visible);
  }

  updateDontMove(progress01, offsetX, offsetY, inDanger) {
    const circumference = 553;
    this.el.dmProgressRing.style.strokeDashoffset = (circumference * (1 - progress01)).toFixed(1);
    this.el.dmCursorDot.style.transform = `translate(${offsetX.toFixed(1)}px, ${offsetY.toFixed(1)}px)`;
    this.el.dmCursorDot.classList.toggle('danger', inDanger);
    this.el.dmSafeZone.classList.toggle('danger', inDanger);
    this.el.dmStabilityText.textContent = inDanger ? 'IT HEARS YOU!! STOP MOVING!' : 'HOLD BREATH... DO NOT MOVE';
    this.el.dmStabilityText.style.color = inDanger ? '#ff3842' : '#cde6ff';
  }

  // ==================== QTE HUD ====================
  showQTE(visible, actionLabel = '', keyLabel = 'SPACE', subhint = 'PRESS NOW!') {
    this.el.qteOverlay.classList.toggle('hidden', !visible);
    if (visible) {
      this.el.qteActionLabel.textContent = actionLabel;
      this.el.qteKeyDisplay.textContent = keyLabel;
      this.el.qteSubhint.textContent = subhint;
    }
  }

  updateQTETimer(remaining01) {
    const circumference = 327;
    this.el.qteTimerRing.style.strokeDashoffset = (circumference * (1 - remaining01)).toFixed(1);
  }

  // ==================== TIMED CHOICE HUD ====================
  showChoice(prompt, options, onSelect) {
    this.el.choicePrompt.textContent = prompt;
    this.el.choiceButtons.innerHTML = '';
    options.forEach((opt, idx) => {
      const btn = document.createElement('button');
      btn.className = 'choice-btn';
      btn.innerHTML = `
        <div class="choice-btn-key">PRESS [${idx + 1}] OR CLICK</div>
        <div class="choice-btn-title">${opt.title}</div>
        <div class="choice-btn-sub">${opt.sub}</div>
      `;
      btn.addEventListener('click', () => onSelect(idx));
      this.el.choiceButtons.appendChild(btn);
    });
    this.el.choiceOverlay.classList.remove('hidden');
  }

  updateChoiceTimer(remaining01) {
    this.el.choiceTimerBar.style.width = `${Math.max(0, remaining01 * 100).toFixed(1)}%`;
  }

  hideChoice() {
    this.el.choiceOverlay.classList.add('hidden');
  }

  // ==================== CLUE MODAL ====================
  showClue(tag, title, body, onClose) {
    this.el.clueTag.textContent = tag;
    this.el.clueTitle.textContent = title;
    this.el.clueBody.textContent = body;
    this.el.clueModal.classList.remove('hidden');
    this.el.clueCloseBtn.onclick = () => {
      this.el.clueModal.classList.add('hidden');
      if (onClose) onClose();
    };
  }

  hideClue() {
    this.el.clueModal.classList.add('hidden');
  }

  // ==================== ENDING SCREEN ====================
  showEnding({ badge, title, narrative, statsText, choicesLog }) {
    this.el.hud.classList.add('hidden');
    this.el.endingBadge.textContent = badge;
    this.el.endingTitle.textContent = title;
    this.el.endingNarrative.textContent = narrative;
    this.el.endingStats.textContent = statsText;
    this.el.endingChoicesList.innerHTML = '';
    choicesLog.forEach((entry) => {
      const li = document.createElement('li');
      li.textContent = `❖ ${entry}`;
      this.el.endingChoicesList.appendChild(li);
    });
    this.el.endingScreen.classList.remove('hidden');
  }
}
