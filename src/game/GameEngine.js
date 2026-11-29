import * as THREE from 'three';
import { HorrorAudio } from '../audio/HorrorAudio.js';
import { ApartmentWorld } from '../world/ApartmentWorld.js';
import { HorrorEntity } from './Entity.js';
import { ScareDirector } from './ScareDirector.js';
import { NarrativeSystem } from './NarrativeSystem.js';
import { HudManager } from '../ui/HudManager.js';
import { PostFX } from './PostFX.js';

export class GameEngine {
  constructor() {
    this.canvas = document.getElementById('webgl-canvas');
    this.hud = new HudManager();
    this.audio = new HorrorAudio();

    // Three.js core setup
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.28;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x06080d);
    this.scene.fog = new THREE.FogExp2(0x070a10, 0.072);

    this.camera = new THREE.PerspectiveCamera(74, window.innerWidth / window.innerHeight, 0.08, 45);
    this.scene.add(this.camera);

    // Handheld Flashlight + Realistic 3D Viewmodel & Subtle Light Cone attached to camera
    this.flashlight = new THREE.SpotLight(0xfff3dc, 8.8, 24, Math.PI * 0.29, 0.68, 1.25);
    this.flashlight.position.set(0.22, -0.18, -0.1);
    this.flashlight.castShadow = true;
    this.flashlight.shadow.mapSize.set(1024, 1024);
    this.flashlight.shadow.bias = -0.0005;
    this.flashlightTarget = new THREE.Object3D();
    this.flashlightTarget.position.set(0, -0.04, -5);
    this.camera.add(this.flashlight);
    this.camera.add(this.flashlightTarget);
    this.flashlight.target = this.flashlightTarget;
    this.flashlightOn = true;

    // 3D Tactical Metal Flashlight Viewmodel in lower-right hand
    this.flashlightModel = new THREE.Group();
    const flMetal = new THREE.MeshStandardMaterial({ color: 0x1e2024, roughness: 0.35, metalness: 0.85 });
    const flGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.22, 12), flMetal);
    flGrip.rotation.x = Math.PI / 2;
    const flHead = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.024, 0.06, 14), flMetal);
    flHead.rotation.x = Math.PI / 2;
    flHead.position.z = -0.12;
    const flLens = new THREE.Mesh(
      new THREE.CircleGeometry(0.028, 12),
      new THREE.MeshBasicMaterial({ color: 0xfff4d8 })
    );
    flLens.position.z = -0.151;
    flLens.rotation.y = Math.PI;
    // Soft volumetric beam cone illusion
    this.beamCone = new THREE.Mesh(
      new THREE.ConeGeometry(0.62, 3.6, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xdde8ff,
        transparent: true,
        opacity: 0.032,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      })
    );
    this.beamCone.rotation.x = Math.PI / 2;
    this.beamCone.position.z = -1.96;
    this.flashlightModel.add(flGrip, flHead, flLens, this.beamCone);
    this.flashlightModel.position.set(0.24, -0.22, -0.34);
    this.camera.add(this.flashlightModel);

    // Subtle close-range personal fill light so player never feels totally blind
    this.playerGlow = new THREE.PointLight(0x889ab8, 0.98, 6.4);
    this.camera.add(this.playerGlow);

    // WebGL Cinema Post-Processing Pipeline (Bloom + Horror Filmic Shader)
    this.postFX = new PostFX(this.renderer, this.scene, this.camera);
    this.brightness = 1.35;

    // World, Entity, ScareDirector, Narrative
    this.world = new ApartmentWorld(this.scene);
    this.entity = new HorrorEntity(this.scene, this.camera);
    this.scares = new ScareDirector(this);
    this.narrative = new NarrativeSystem(this);

    // Game State
    this.state = 'title'; // 'title' | 'playing' | 'paused' | 'ended'
    this.playerPos = new THREE.Vector3(0, 1.65, 1.6);
    this.yaw = 0; // looking toward -Z (Door 14B!)
    this.pitch = 0;
    this.mouseSens = 1.0;

    // Survival vitals
    this.sanity = 100;
    this.battery = 100;
    this.tension = 0.2; // 0..1
    this.bpm = 74;

    // Sub-states
    this.inPeephole = false;
    this.savedCameraPos = new THREE.Vector3();
    this.savedYaw = 0;
    this.savedPitch = 0;

    this.inDontMove = false;
    this.dmState = null;

    this.inQTE = false;
    this.qteState = null;

    this.inChoice = false;
    this.choiceState = null;

    this.inClue = false;
    this.clueCloseCb = null;

    // Input & camera juice
    this.keys = {};
    this.isDragging = false;
    this.lastDragX = 0;
    this.lastDragY = 0;
    this.bobTimer = 0;
    this.footstepTimer = 0;
    this.shakeAmount = 0;
    this.activeInteractable = null;

    this.clock = new THREE.Clock();
    this.elapsed = 0;

    this._bindEvents();
    this._loop();
  }

  _bindEvents() {
    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
      this.postFX.resize(window.innerWidth, window.innerHeight);
    });

    // Keyboard input
    window.addEventListener('keydown', (e) => {
      this.keys[e.code] = true;

      if (this.state !== 'playing') {
        if (this.state === 'paused' && (e.code === 'KeyP' || e.code === 'Escape')) {
          this.resumeGame();
        }
        return;
      }

      // 1. Clue modal dismiss
      if (this.inClue) {
        if (e.code === 'KeyE' || e.code === 'Escape' || e.code === 'Space') {
          this.closeClueModal();
        }
        return;
      }

      // 2. Active Timed Choice keyboard shortcuts (1, 2, 3)
      if (this.inChoice && this.choiceState) {
        const num = parseInt(e.key, 10);
        if (!Number.isNaN(num) && num >= 1 && num <= this.choiceState.options.length) {
          this._resolveChoice(num - 1);
        }
        return;
      }

      // 3. Active QTE key detection
      if (this.inQTE && this.qteState) {
        if (e.code === this.qteState.key) {
          e.preventDefault();
          this._resolveQTE(true);
        }
        return;
      }

      // 4. Peephole exit
      if (this.inPeephole) {
        if (e.code === 'KeyE' || e.code === 'Escape') {
          this.exitPeephole();
        }
        return;
      }

      // 5. Normal gameplay controls
      if (e.code === 'KeyF') {
        this.flashlightOn = !this.flashlightOn;
        this.audio.playFlashlightClick();
      } else if (e.code === 'KeyE') {
        if (this.activeInteractable && !this.inDontMove) {
          this.narrative.handleInteract(this.activeInteractable.id);
        }
      } else if (e.code === 'BracketRight' || e.code === 'Equal') {
        this.setBrightness(this.brightness + 0.1, true);
      } else if (e.code === 'BracketLeft' || e.code === 'Minus') {
        this.setBrightness(this.brightness - 0.1, true);
      } else if (e.code === 'KeyP') {
        this.pauseGame();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
    });

    // Mouse look (Pointer Lock + Drag Fallback + DON'T MOVE tracking!)
    this.canvas.addEventListener('mousedown', (e) => {
      if (this.state !== 'playing' || this.inChoice || this.inClue) return;
      if (!document.pointerLockElement && !this.inPeephole && !this.inDontMove) {
        this._requestPointerLock();
      }
      this.isDragging = true;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
    });

    window.addEventListener('mouseup', () => {
      this.isDragging = false;
    });

    window.addEventListener('mousemove', (e) => {
      if (this.state !== 'playing') return;

      // Track micro-movement during UNTIL DAWN: DON'T MOVE!
      if (this.inDontMove && this.dmState) {
        const dx = e.movementX || 0;
        const dy = e.movementY || 0;
        this.dmState.offsetX += dx * 0.65;
        this.dmState.offsetY += dy * 0.65;
        return;
      }

      if (this.inChoice || this.inClue || this.inPeephole) return;

      let dx = 0;
      let dy = 0;
      if (document.pointerLockElement === this.canvas) {
        dx = e.movementX;
        dy = e.movementY;
      } else if (this.isDragging) {
        dx = e.clientX - this.lastDragX;
        dy = e.clientY - this.lastDragY;
        this.lastDragX = e.clientX;
        this.lastDragY = e.clientY;
      } else {
        return;
      }

      const sens = 0.0022 * this.mouseSens;
      this.yaw -= dx * sens;
      this.pitch = Math.max(-Math.PI * 0.44, Math.min(Math.PI * 0.44, this.pitch - dy * sens));
    });
  }

  // ==================== GAME LIFECYCLE ====================
  startNewGame({ intensity = 'relentless', audioMode = 'full' } = {}) {
    this.audio.init();
    this.audio.setAudioMode(audioMode);
    this.scares.setIntensity(intensity);

    // Reset world & state cleanly
    this.playerPos.set(0, 1.65, 1.8);
    this.yaw = 0;
    this.pitch = 0;
    this.sanity = 100;
    this.battery = 100;
    this.tension = 0.22;
    this.bpm = 76;
    this.flashlightOn = true;

    this.inPeephole = false;
    this.inDontMove = false;
    this.inQTE = false;
    this.inChoice = false;
    this.inClue = false;
    this.keys = {};

    // Reset world props
    this.world.setFrontDoorOpen(false);
    this.world.setBedroomClosetOpen(false);
    this.world.setBlackout(false);
    this.world.powerRestored = false;
    this.world.fuseBoxLight.color.setHex(0xff2222);
    this.world.elevatorLight.intensity = 0.4;
    for (const item of this.world.interactables) {
      if (item.id === 'fire_escape' || item.id === 'elevator') {
        item.active = false;
      } else {
        item.active = true;
        if (item.mesh) item.mesh.visible = true;
      }
    }

    this.entity.hideWorld();
    this.scares.reset();
    this.narrative.reset();

    this.hud.showGameplayHUD();
    this.hud.setPeepholeMask(false);
    this.hud.showDontMove(false);
    this.hud.showQTE(false);
    this.hud.hideChoice();
    this.hud.hideClue();

    this.state = 'playing';
    this.narrative.startIntro();
    this._requestPointerLock();
  }

  _requestPointerLock() {
    try {
      const p = this.canvas.requestPointerLock?.();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch {
      // fallback drag handles look seamlessly
    }
  }

  pauseGame() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.hud.setPaused(true);
    if (document.pointerLockElement) document.exitPointerLock();
  }

  resumeGame() {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    this.hud.setPaused(false);
    this._requestPointerLock();
  }

  endGame(endingData) {
    this.state = 'ended';
    this.inPeephole = false;
    this.inDontMove = false;
    this.inQTE = false;
    this.inChoice = false;
    this.audio.setVinylPlaying(false);
    this.hud.setPeepholeMask(false);
    this.hud.showDontMove(false);
    this.hud.showQTE(false);
    this.hud.hideChoice();
    if (document.pointerLockElement) document.exitPointerLock();
    this.hud.showEnding(endingData);
  }

  // ==================== PEEPHOLE FISHEYE CAMERA ====================
  enterPeephole() {
    this.inPeephole = true;
    this.savedCameraPos.copy(this.playerPos);
    this.savedYaw = this.yaw;
    this.savedPitch = this.pitch;

    this.camera.fov = 112;
    this.camera.updateProjectionMatrix();
    this.hud.setPeepholeMask(true);
    this.hud.setInteractPrompt(false);
  }

  exitPeephole() {
    if (!this.inPeephole) return;
    this.inPeephole = false;
    this.scares.cancelPeepholeSequence();
    this.camera.fov = 74;
    this.camera.updateProjectionMatrix();
    this.hud.setPeepholeMask(false);
  }

  // ==================== UNTIL DAWN: DON'T MOVE! ====================
  startDontMoveSequence({ duration = 5.0, reason = "DON'T MOVE!", onComplete = null } = {}) {
    if (this.inDontMove || this.inChoice || this.inQTE) return;
    this.inDontMove = true;
    this.keys = {};
    this.spikeTension(1.0);
    this.audio.playTensionStinger();
    this.hud.showSubtitle('SYSTEM', reason, 3.0);

    // Position the Vessel hovering terrifyingly inches in front of the player's gaze!
    const forward = new THREE.Vector3();
    this.camera.getWorldDirection(forward);
    forward.y = 0;
    if (forward.lengthSq() < 0.01) forward.set(0, 0, -1);
    forward.normalize();

    const stalkerPos = this.playerPos.clone().addScaledVector(forward, 1.15);
    stalkerPos.y = 0;
    this.entity.spawnWorldAt(stalkerPos.x, 0, stalkerPos.z, this.playerPos, 'dont_move_face');
    this.audio.playWhisper(0, 2.0);

    this.dmState = {
      elapsed: 0,
      duration,
      offsetX: 0,
      offsetY: 0,
      dangerTime: 0,
      onComplete
    };
    this.hud.showDontMove(true);
  }

  _updateDontMove(dt) {
    const s = this.dmState;
    s.elapsed += dt;

    // Gentle heart-pounding tremor pulling slightly, plus spring centering
    s.offsetX += Math.sin(this.elapsed * 5.2) * dt * 10;
    s.offsetY += Math.cos(this.elapsed * 6.4) * dt * 10;
    s.offsetX *= Math.pow(0.28, dt);
    s.offsetY *= Math.pow(0.28, dt);

    // Clamp display dot
    const dist = Math.hypot(s.offsetX, s.offsetY);
    const maxSafe = 44;
    const inDanger = dist > maxSafe;

    if (inDanger) {
      s.dangerTime += dt;
    } else {
      s.dangerTime = Math.max(0, s.dangerTime - dt * 1.4);
    }

    const clampedX = Math.max(-78, Math.min(78, s.offsetX));
    const clampedY = Math.max(-78, Math.min(78, s.offsetY));
    this.hud.updateDontMove(Math.min(1, s.elapsed / s.duration), clampedX, clampedY, inDanger);

    // Failed DON'T MOVE! -> Brutal jumpscare!
    if (s.dangerTime > 0.34) {
      const cb = s.onComplete;
      this.inDontMove = false;
      this.dmState = null;
      this.hud.showDontMove(false);
      this.entity.hideWorld();

      this.scares.fireFullJumpScare({
        variant: 'shriek',
        duration: 1.0,
        sanityDamage: 20,
        speaker: 'THE VESSEL',
        subtitle: '"I HEARD YOU BREATHE!!"'
      });
      if (cb) setTimeout(cb, 1100);
      return;
    }

    // Survived DON'T MOVE!
    if (s.elapsed >= s.duration) {
      const cb = s.onComplete;
      this.inDontMove = false;
      this.dmState = null;
      this.hud.showDontMove(false);
      this.entity.hideWorld();
      this.audio.playQteSuccess();
      this.hud.showSubtitle('YOU', 'It backed away into the shadows...', 2.8);
      if (cb) cb();
    }
  }

  // ==================== UNTIL DAWN: QTE ====================
  startQTE({ actionLabel, key = 'Space', keyLabel = 'SPACE', duration = 2.2, onSuccess, onFail }) {
    this.inQTE = true;
    this.spikeTension(0.95);
    this.qteState = {
      key,
      elapsed: 0,
      duration,
      onSuccess,
      onFail
    };
    this.hud.showQTE(true, actionLabel, keyLabel);
  }

  _resolveQTE(success) {
    if (!this.inQTE || !this.qteState) return;
    const s = this.qteState;
    this.inQTE = false;
    this.qteState = null;
    this.hud.showQTE(false);
    if (success) {
      if (s.onSuccess) s.onSuccess();
    } else {
      if (s.onFail) s.onFail();
    }
  }

  // ==================== UNTIL DAWN: TIMED CHOICES ====================
  startTimedChoice({ prompt, options, duration = 10.0, onChoose }) {
    this.inChoice = true;
    this.keys = {};
    if (document.pointerLockElement) document.exitPointerLock();

    this.choiceState = {
      options,
      elapsed: 0,
      duration,
      onChoose
    };
    this.hud.showChoice(prompt, options, (idx) => this._resolveChoice(idx));
  }

  _resolveChoice(idx) {
    if (!this.inChoice || !this.choiceState) return;
    const cb = this.choiceState.onChoose;
    this.inChoice = false;
    this.choiceState = null;
    this.hud.hideChoice();
    this._requestPointerLock();
    if (cb) cb(idx);
  }

  // ==================== CLUE MODAL ====================
  openClueModal(tag, title, body, onClose = null) {
    this.inClue = true;
    this.keys = {};
    this.clueCloseCb = onClose;
    if (document.pointerLockElement) document.exitPointerLock();
    this.hud.showClue(tag, title, body, () => this.closeClueModal());
  }

  closeClueModal() {
    if (!this.inClue) return;
    this.inClue = false;
    this.hud.hideClue();
    const cb = this.clueCloseCb;
    this.clueCloseCb = null;
    this._requestPointerLock();
    if (cb) cb();
  }

  // ==================== HELPERS ====================
  setBrightness(val, showToast = false) {
    const clamped = Math.max(0.8, Math.min(2.2, Math.round(val * 20) / 20));
    this.brightness = clamped;
    this.postFX.setBrightness(clamped);
    this.renderer.toneMappingExposure = 0.98 + clamped * 0.24;
    try {
      localStorage.setItem('floor14_brightness', String(clamped));
    } catch {
      // ignore storage errors
    }
    window.dispatchEvent(new CustomEvent('floor14:brightness', { detail: clamped }));
    if (showToast) {
      this.hud.showSubtitle('DISPLAY', `Brightness: ${Math.round(clamped * 100)}%  (Use [ and ] or Pause menu to adjust)`, 1.8);
    }
  }

  addCameraShake(amount) {
    this.shakeAmount = Math.min(1.4, this.shakeAmount + amount);
  }

  spikeTension(level) {
    this.tension = Math.max(this.tension, Math.min(1, level));
  }

  damageSanity(amount) {
    this.sanity = Math.max(0, this.sanity - amount);
    if (this.sanity <= 0 && this.state === 'playing') {
      this.narrative.triggerDeathEnding();
    }
  }

  _findLookedAtInteractable() {
    const forward = new THREE.Vector3();
    this.camera.getWorldDirection(forward);

    let best = null;
    let bestScore = -Infinity;

    for (const item of this.world.interactables) {
      if (!item.active) continue;
      const toItem = item.pos.clone().sub(this.camera.position);
      const dist = toItem.length();
      if (dist > item.radius) continue;
      toItem.normalize();
      const dot = forward.dot(toItem);
      if (dot < 0.72) continue;
      const score = dot - dist * 0.12;
      if (score > bestScore) {
        bestScore = score;
        best = item;
      }
    }
    return best;
  }

  // ==================== MAIN UPDATE & RENDER LOOP ====================
  _updateGameplay(dt) {
    // 1. Sub-state updates
    if (this.inChoice && this.choiceState) {
      this.choiceState.elapsed += dt;
      const rem = 1 - this.choiceState.elapsed / this.choiceState.duration;
      this.hud.updateChoiceTimer(rem);
      if (rem <= 0) {
        this._resolveChoice(this.choiceState.options.length - 1);
      }
    }

    if (this.inQTE && this.qteState) {
      this.qteState.elapsed += dt;
      const rem = 1 - this.qteState.elapsed / this.qteState.duration;
      this.hud.updateQTETimer(Math.max(0, rem));
      if (rem <= 0) {
        this._resolveQTE(false);
      }
    }

    if (this.inDontMove && this.dmState) {
      this._updateDontMove(dt);
    }

    // 2. First-person movement (when not locked in Peephole, Choice, Clue, or DON'T MOVE)
    const canMove = !this.inPeephole && !this.inDontMove && !this.inChoice && !this.inClue;
    let moving = false;
    let sprinting = false;

    if (canMove) {
      const moveForward = (this.keys['KeyW'] || this.keys['ArrowUp'] ? 1 : 0) - (this.keys['KeyS'] || this.keys['ArrowDown'] ? 1 : 0);
      const moveRight = (this.keys['KeyD'] || this.keys['ArrowRight'] ? 1 : 0) - (this.keys['KeyA'] || this.keys['ArrowLeft'] ? 1 : 0);

      if (moveForward !== 0 || moveRight !== 0) {
        moving = true;
        sprinting = Boolean(this.keys['ShiftLeft'] || this.keys['ShiftRight']);
        const speed = sprinting ? 4.35 : 2.65;

        const dir = new THREE.Vector3();
        const fwdX = -Math.sin(this.yaw);
        const fwdZ = -Math.cos(this.yaw);
        const rightX = Math.cos(this.yaw);
        const rightZ = -Math.sin(this.yaw);

        dir.x = fwdX * moveForward + rightX * moveRight;
        dir.z = fwdZ * moveForward + rightZ * moveRight;
        dir.normalize();

        this.playerPos.x += dir.x * speed * dt;
        this.playerPos.z += dir.z * speed * dt;
        this.world.resolveCollision(this.playerPos, 0.36);

        // Footstep bob & audio
        this.bobTimer += dt * (sprinting ? 12.5 : 8.2);
        this.footstepTimer -= dt;
        if (this.footstepTimer <= 0) {
          this.audio.playFootstep(sprinting);
          this.footstepTimer = sprinting ? 0.32 : 0.5;
        }
      }
    }

    // 3. Camera positioning (Peephole vs First-Person + Shake)
    if (this.inPeephole) {
      this.camera.position.set(0, 1.56, -3.56);
      this.camera.rotation.set(0, 0, 0, 'YXZ');
    } else {
      const bobY = moving ? Math.sin(this.bobTimer) * 0.048 : Math.sin(this.elapsed * 1.8) * 0.009;
      const shakeX = (Math.random() - 0.5) * 0.16 * this.shakeAmount;
      const shakeY = (Math.random() - 0.5) * 0.16 * this.shakeAmount;

      this.camera.position.set(
        this.playerPos.x + shakeX,
        this.playerPos.y + bobY + shakeY,
        this.playerPos.z
      );
      this.camera.rotation.order = 'YXZ';
      this.camera.rotation.y = this.yaw + (Math.random() - 0.5) * 0.08 * this.shakeAmount;
      this.camera.rotation.x = this.pitch + (Math.random() - 0.5) * 0.08 * this.shakeAmount;
      this.camera.rotation.z = (Math.random() - 0.5) * 0.12 * this.shakeAmount;
    }

    this.shakeAmount = Math.max(0, this.shakeAmount - dt * 2.2);

    // 4. Flashlight battery, swaying viewmodel & horror flicker
    if (this.flashlightModel) {
      this.flashlightModel.visible = !this.inPeephole && this.state === 'playing';
      const swayX = Math.sin(this.bobTimer * 0.5) * 0.012 + Math.sin(this.elapsed * 1.4) * 0.004;
      const swayY = Math.cos(this.bobTimer) * 0.01 + Math.cos(this.elapsed * 1.1) * 0.004;
      this.flashlightModel.position.set(0.24 + swayX, -0.22 + swayY, -0.34);
    }

    if (this.flashlightOn && !this.inPeephole) {
      this.battery = Math.max(12, this.battery - dt * 0.52);
      const lowFlicker = this.battery < 22 || this.tension > 0.72;
      const blink = lowFlicker && Math.random() < dt * 7 ? 0.18 : 1.0;
      this.flashlight.intensity = 8.8 * blink * (0.64 + (this.battery / 100) * 0.36);
      if (this.beamCone) this.beamCone.visible = blink > 0.3;
    } else {
      this.flashlight.intensity = 0;
      if (this.beamCone) this.beamCone.visible = false;
      this.battery = Math.min(100, this.battery + dt * 2.4);
    }

    // 5. Tension decay & dynamic heartbeat BPM
    const baseTension = this.narrative.act === 3 ? 0.68 : this.narrative.act === 2 ? 0.36 : 0.22;
    this.tension += (baseTension - this.tension) * Math.min(1, dt * 0.35);
    const targetBpm = 72 + this.tension * 98 + (100 - this.sanity) * 0.22;
    this.bpm += (targetBpm - this.bpm) * Math.min(1, dt * 2.5);

    this.audio.setTension(this.tension);
    this.audio.updateHeartbeat(this.bpm);
    this.hud.updateVitals(this.sanity, this.battery, this.bpm);

    // 6. Interactable raycast/proximity check (hidden during peephole or active close-up jump scare!)
    this.hud.setHudSoftHidden(this.inPeephole || this.entity.scareActive);
    if (canMove && !this.entity.scareActive) {
      this.activeInteractable = this._findLookedAtInteractable();
      if (this.activeInteractable) {
        this.hud.setInteractPrompt(true, this.activeInteractable.label);
      } else {
        this.hud.setInteractPrompt(false);
      }
    } else {
      this.hud.setInteractPrompt(false);
    }

    // 7. Update World, Entity & ScareDirector
    this.world.update(dt, this.elapsed, this.tension, this.audio.vinylActive);
    this.entity.update(dt, this.elapsed);
    this.scares.update(dt, this.playerPos, this.camera);
  }

  _updateTitleCamera(dt) {
    if (this.flashlightModel) this.flashlightModel.visible = false;
    this.camera.position.set(
      Math.sin(this.elapsed * 0.22) * 1.2,
      1.65 + Math.sin(this.elapsed * 0.6) * 0.06,
      2.1
    );
    this.camera.lookAt(0.4, 1.45, -3.5);
    this.flashlight.intensity = 2.4;
    this.world.update(dt, this.elapsed, 0.3, true);
  }

  _loop() {
    requestAnimationFrame(() => this._loop());
    const dt = Math.min(0.05, this.clock.getDelta());
    this.elapsed += dt;

    if (this.state === 'title') {
      this._updateTitleCamera(dt);
    } else if (this.state === 'playing') {
      this._updateGameplay(dt);
    }

    this.postFX.update(dt, this.elapsed, {
      inPeephole: this.inPeephole,
      tension: this.tension,
      sanity: this.sanity,
      scareActive: this.entity.scareActive
    });
    this.postFX.render();
  }
}
