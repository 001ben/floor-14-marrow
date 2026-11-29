import * as THREE from 'three';

/**
 * 4-Tier Horror Pacing Director (v3)
 * Eliminates repetitive timer-spam PNG slaps and builds genuine P.T. / Evil Dead Rise dread:
 * - Tier 1 (Silent / Environmental): Vinyl abruptly cutting out, doorknob rattling, overhead footsteps, silent doorframe duck.
 * - Tier 2 (Spatial Stalker): Close-mic wet breathing behind your ear + motionless figure staring when you turn (vanishes on blink).
 * - Tier 3 (Unique Location Setpieces): Blink-advance Peephole creep, Bathroom Mirror vanish-behind-you, Rattling Bedroom Closet.
 * - Tier 4 (Rare Earned Climaxes): Full-screen flashbulb lunge reserved strictly for failed QTEs, failed DON'T MOVE!, Closet Burst, and Finale.
 */
export class ScareDirector {
  constructor(engine) {
    this.engine = engine;
    this.intensity = 'relentless'; // 'relentless' | 'psychological'

    this.scaresTriggered = 0;
    this.lightningTimer = 9.0;
    this.ambientNoiseTimer = 8.0;
    this.pacingTimer = 26.0;
    this.lastDynamicType = null;

    this.pendingPeekScare = null;
    this.pendingBehindStare = null;
    this.peepholeTimers = [];

    this.seenFlags = new Set();
  }

  setIntensity(mode) {
    this.intensity = mode === 'psychological' ? 'psychological' : 'relentless';
  }

  reset() {
    this.scaresTriggered = 0;
    this.lightningTimer = 8.5;
    this.ambientNoiseTimer = 7.5;
    this.pacingTimer = this.intensity === 'relentless' ? 24.0 : 38.0;
    this.lastDynamicType = null;
    this.pendingPeekScare = null;
    this.pendingBehindStare = null;
    this.seenFlags.clear();
    this._clearPeepholeTimers();
  }

  _clearPeepholeTimers() {
    this.peepholeTimers.forEach((id) => clearTimeout(id));
    this.peepholeTimers = [];
  }

  /**
   * TIER 4 — Earned Full-Screen Flashbulb Lunge (wordless, raw, organic horror sound).
   * Reserved for high-stakes failures, Bedroom Closet burst, and Act climaxes.
   */
  fireFullJumpScare({
    variant = 'shriek',
    duration = 0.85,
    sanityDamage = 12,
    subtitle = null,
    speaker = ''
  } = {}) {
    this.scaresTriggered++;
    this.engine.audio.playJumpScare(variant);
    this.engine.entity.triggerCloseUpScare(duration, 1.05);
    this.engine.postFX.triggerScareGlitch(0.9);
    this.engine.addCameraShake(0.85);
    this.engine.hud.triggerJumpScareFX(duration);
    this.engine.spikeTension(1.0);
    if (sanityDamage > 0) {
      this.engine.damageSanity(sanityDamage);
    }
    if (subtitle) {
      this.engine.hud.showSubtitle(speaker, subtitle, 2.8);
    }
  }

  /**
   * UNIQUE SETPIECE #1 — Door 14B Peephole Blink-Advance Creep!
   * Instead of a generic PNG popup, the hallway fluorescent tube flicks out twice:
   * each blink she is closer, until her pale grinning face is pressed right against
   * the curved glass while the doorknob violently rattles!
   */
  runPeepholeSequence(isFirstTime = true) {
    const { entity, audio, hud, world } = this.engine;
    this._clearPeepholeTimers();

    // Stage 1: Standing motionless far down the flickering corridor
    entity.spawnWorldAt(0.15, 0, -6.3, new THREE.Vector3(0, 0, -3.5), 'peephole_stalk');

    if (isFirstTime) {
      audio.playWhisper(0, 1.8);
      hud.showSubtitle('ELENA?', '"Please... open the door... it\'s so cold out here..."', 3.2);
    } else {
      audio.playCloseBreathing(0, 1);
    }

    // Stage 2: Unnatural dead silence + hallway fluorescent flicks dark -> she's halfway closer!
    this.peepholeTimers.push(
      setTimeout(() => {
        if (!this.engine.inPeephole) return;
        audio.triggerVacuumSilence(1.6);
        world.setBlackout(true);
        audio.playCreakOrScratch(0);

        this.peepholeTimers.push(
          setTimeout(() => {
            if (!this.engine.inPeephole) return;
            world.setBlackout(false);
            entity.spawnWorldAt(-0.08, 0, -4.85, new THREE.Vector3(0, 0, -3.5), 'still_stare');
            audio.playWaterphone(0);
          }, 240)
        );
      }, isFirstTime ? 2000 : 1200)
    );

    // Stage 3: Second blink -> pale grinning face pressed RIGHT against the peephole glass + doorknob jiggling!
    this.peepholeTimers.push(
      setTimeout(() => {
        if (!this.engine.inPeephole) return;
        world.setBlackout(true);

        this.peepholeTimers.push(
          setTimeout(() => {
            if (!this.engine.inPeephole) return;
            world.setBlackout(false);
            entity.spawnWorldAt(0, 0, -3.96, new THREE.Vector3(0, 0, -3.5), 'peephole_lens');
            audio.playJumpScare('snap'); // Sharp close-mic inhale gasp + eerie waterphone!
            audio.playDoorknobRattle(0);
            this.engine.addCameraShake(0.45);
            this.engine.spikeTension(0.95);
            this.scaresTriggered++;

            // Stage 4: Heavy hollow thud against Door 14B pushes you back into the living room
            this.peepholeTimers.push(
              setTimeout(() => {
                if (!this.engine.inPeephole) return;
                audio.playDoorKnock(1.15, 1);
                this.engine.exitPeephole();
                this.engine.addCameraShake(0.55);
                this.engine.narrative.onPeepholeScareComplete();
              }, 1150)
            );
          }, 210)
        );
      }, isFirstTime ? 3600 : 2500)
    );
  }

  cancelPeepholeSequence() {
    this._clearPeepholeTimers();
    this.engine.world.setBlackout(false);
    if (
      this.engine.entity.worldMode === 'peephole_stalk' ||
      this.engine.entity.worldMode === 'peephole_lens' ||
      this.engine.entity.worldMode === 'still_stare'
    ) {
      this.engine.entity.hideWorld();
    }
  }

  /**
   * UNIQUE SETPIECE #2 — Bathroom Cracked Mirror Vanish-Behind-You Scare!
   * Vacuum silence -> wet breathing right behind your neck -> she stands motionless
   * behind you in the bathroom; when you spin around, the bulb flicks and she's GONE!
   */
  triggerMirrorScare() {
    const { audio, hud, entity, camera } = this.engine;
    if (this.seenFlags.has('mirror_scare')) {
      audio.playCreakOrScratch(-0.4);
      hud.showSubtitle('YOU', 'Nothing in the cracked glass now. Just the dripping tub.', 2.6);
      return;
    }
    this.seenFlags.add('mirror_scare');

    audio.triggerVacuumSilence(1.8);
    hud.showSubtitle('YOU', '...something is breathing right behind me.', 2.2);

    setTimeout(() => {
      if (this.engine.state !== 'playing') return;
      audio.playCloseBreathing(0.35, 1);
      // Spawn her silently standing in the bathroom doorway behind the player!
      const behindPos = new THREE.Vector3(-1.8, 0, 9.4);
      entity.spawnWorldAt(behindPos.x, 0, behindPos.z, camera.position, 'still_stare');
      this.pendingBehindStare = {
        pos: behindPos.clone().setY(1.5),
        ttl: 7.5,
        silentVanish: true
      };
      this.engine.spikeTension(0.85);
    }, 650);
  }

  /**
   * UNIQUE SETPIECE #3 — Rattling Bedroom Closet (Earned Tier 4 Lunge!)
   * Player heard it rattling and chose to open it -> visceral guttural burst!
   */
  triggerClosetScare() {
    if (this.seenFlags.has('closet_scare')) return;
    this.seenFlags.add('closet_scare');

    this.engine.world.setBedroomClosetOpen(true);
    this.engine.audio.playDoorKnock(1.0, 1);
    this.fireFullJumpScare({
      variant: 'roar',
      duration: 0.9,
      sanityDamage: 14
    });
  }

  /**
   * UNIQUE SETPIECE #4 — Pure Silent Peripheral Corner-Peeker (P.T. style!)
   * Leaning out of a doorway; when your gaze sweeps over her, ZERO loud bang —
   * just dead silence, a dry creak, and she smoothly slides back behind the wall!
   */
  spawnCornerPeeker(x, z, slideX = 1, slideZ = 0) {
    const { entity, camera } = this.engine;
    entity.spawnWorldAt(x, 0, z, camera.position, 'peek');
    this.pendingPeekScare = {
      pos: new THREE.Vector3(x, 1.5, z),
      slideX,
      slideZ,
      ttl: 14.0
    };
  }

  /**
   * TIER 2 SPATIAL STALKER — Close-mic breathing right behind your ear.
   * She stands frozen behind you; when you turn, bowed string swell + light blink vanish!
   */
  armBehindYouStare() {
    const { camera, audio, entity } = this.engine;
    const forward = new THREE.Vector3();
    camera.getWorldDirection(forward);
    forward.y = 0;
    forward.normalize();

    const behindPos = camera.position.clone().addScaledVector(forward, -1.9);
    behindPos.y = 0;
    this.engine.world.resolveCollision(behindPos, 0.48);

    audio.triggerVacuumSilence(1.3);
    audio.playCloseBreathing(Math.random() > 0.5 ? -0.8 : 0.8, 1);
    entity.spawnWorldAt(behindPos.x, 0, behindPos.z, camera.position, 'still_stare');

    this.pendingBehindStare = {
      pos: behindPos.clone().setY(1.5),
      ttl: 6.5,
      silentVanish: false
    };
  }

  /**
   * Hallway Rush (used once during Fuse #3 climax — lights drop, footsteps charge down the hall)
   */
  triggerHallwayRush(startPos) {
    const { entity, audio, camera, world } = this.engine;
    audio.triggerVacuumSilence(0.7);
    audio.playStalkerSteps(5, 0.2, 0, 0.16);
    world.setBlackout(true);

    setTimeout(() => {
      if (this.engine.state !== 'playing') return;
      world.setBlackout(false);
      entity.spawnWorldAt(startPos.x, 0, startPos.z, camera.position, 'rush');
      entity.startWorldRush(camera.position.clone(), 9.2, () => {
        this.fireFullJumpScare({
          variant: 'violin',
          duration: 0.82,
          sanityDamage: 12
        });
      });
    }, 550);
  }

  update(dt, playerPos, camera) {
    if (this.engine.state !== 'playing') return;
    if (this.engine.inChoice || this.engine.inDontMove || this.engine.inQTE || this.engine.inClue) return;

    // 1. Storm Lightning + Window Silhouette + Rare Subliminal Flash
    this.lightningTimer -= dt;
    if (this.lightningTimer <= 0) {
      this.lightningTimer = this.intensity === 'relentless' ? 14 + Math.random() * 12 : 18 + Math.random() * 15;
      const inLivingRoom = playerPos.z < 3.5 && playerPos.z > -3.5;
      const showFigure = inLivingRoom && Math.random() < 0.65;
      this.engine.world.triggerLightningFlash(showFigure);
      this.engine.audio.playLightningThunder(inLivingRoom);

      if (showFigure) {
        const lookDir = new THREE.Vector3();
        camera.getWorldDirection(lookDir);
        if (lookDir.x < -0.35) {
          this.engine.audio.playWaterphone(-0.7);
          this.engine.spikeTension(0.72);
          this.scaresTriggered++;
          this.engine.hud.showSubtitle('YOU', 'Someone was standing outside the 14th-floor glass...', 2.8);
        }
      } else if (this.engine.tension > 0.5 && Math.random() < 0.28) {
        this.engine.entity.triggerSubliminalFlash(48);
      }
    }

    // 2. Subtle organic apartment ambience (creaks, distant overhead steps, doorknob test — NO rapid knocks!)
    this.ambientNoiseTimer -= dt;
    if (this.ambientNoiseTimer <= 0) {
      this.ambientNoiseTimer = this.intensity === 'relentless' ? 9 + Math.random() * 9 : 13 + Math.random() * 11;
      const pan = (Math.random() - 0.5) * 1.7;
      const roll = Math.random();
      if (roll < 0.42) {
        this.engine.audio.playCreakOrScratch(pan);
      } else if (roll < 0.68) {
        this.engine.audio.playWhisper(pan, 1.5);
      } else if (roll < 0.85) {
        this.engine.audio.playDoorknobRattle(pan * 0.5);
      } else {
        this.engine.audio.playStalkerSteps(4, -0.5, 0.4, 0.52);
      }
    }

    // 3. Unique Zone-Based Scripted Setpieces
    if (!this.seenFlags.has('hallway_peek') && playerPos.z > 3.6 && playerPos.x > 0.8) {
      this.seenFlags.add('hallway_peek');
      // Leaning out of Bedroom doorway -> silently slides behind east wall when spotted!
      this.spawnCornerPeeker(2.45, 11.45, 1, 0);
      this.engine.audio.playCreakOrScratch(0.15);
    }

    if (!this.seenFlags.has('kitchen_overhead') && playerPos.z > 4.2 && playerPos.x < 0.5) {
      this.seenFlags.add('kitchen_overhead');
      // Unique Kitchen Setpiece: Heavy footsteps pace overhead and stop dead + vinyl abruptly cuts!
      this.engine.audio.playStalkerSteps(5, -0.7, 0.1, 0.36);
      setTimeout(() => {
        if (this.engine.state !== 'playing') return;
        this.engine.audio.triggerVacuumSilence(1.6);
        this.engine.hud.showSubtitle('YOU', 'Footsteps... directly on the ceiling above me.', 2.8);
        this.engine.spikeTension(0.65);
      }, 1700);
    }

    if (!this.seenFlags.has('bedroom_rattle') && playerPos.z > 11.8) {
      this.seenFlags.add('bedroom_rattle');
      this.engine.audio.playDoorknobRattle(0.75);
      setTimeout(() => {
        if (this.engine.state === 'playing') this.engine.audio.playDoorKnock(0.95, 2);
      }, 650);
      this.engine.hud.showSubtitle('YOU', 'The closet knob is turning from the inside...', 3.0);
      this.engine.spikeTension(0.7);
    }

    // 4. Silent Peripheral Corner-Peeker Gaze Detection (NO loud bang!)
    if (this.pendingPeekScare) {
      this.pendingPeekScare.ttl -= dt;
      const toEntity = this.pendingPeekScare.pos.clone().sub(camera.position);
      const dist = toEntity.length();
      toEntity.normalize();
      const lookDir = new THREE.Vector3();
      camera.getWorldDirection(lookDir);

      if (lookDir.dot(toEntity) > 0.86 && dist < 11.0) {
        const { slideX, slideZ } = this.pendingPeekScare;
        this.pendingPeekScare = null;
        this.engine.audio.triggerVacuumSilence(1.1);
        this.engine.audio.playCreakOrScratch(0.25);
        this.engine.entity.startSilentDuck(slideX, slideZ);
        this.engine.spikeTension(0.75);
        this.scaresTriggered++;
      } else if (this.pendingPeekScare.ttl <= 0) {
        this.pendingPeekScare = null;
        this.engine.entity.hideWorld();
      }
    }

    // 5. Motionless Behind-You Stare Detection (turns around -> chilling stare -> light flickers & she's GONE!)
    if (this.pendingBehindStare) {
      this.pendingBehindStare.ttl -= dt;
      const toEntity = this.pendingBehindStare.pos.clone().sub(camera.position);
      const dist = toEntity.length();
      toEntity.normalize();
      const lookDir = new THREE.Vector3();
      camera.getWorldDirection(lookDir);

      if (lookDir.dot(toEntity) > 0.72 && dist < 5.5) {
        const silent = this.pendingBehindStare.silentVanish;
        this.pendingBehindStare = null;
        this.scaresTriggered++;
        this.engine.spikeTension(0.92);

        if (silent) {
          this.engine.audio.playWaterphone(0);
        } else {
          this.engine.audio.playJumpScare('violin');
          this.engine.addCameraShake(0.35);
        }

        // Let the player ACTUALLY SEE her standing frozen for 420ms, then snap lights out & vanish!
        setTimeout(() => {
          this.engine.world.setBlackout(true);
          this.engine.entity.hideWorld();
          setTimeout(() => this.engine.world.setBlackout(false), 380);
        }, 420);
      } else if (this.pendingBehindStare.ttl <= 0) {
        this.pendingBehindStare = null;
        this.engine.entity.hideWorld();
      }
    }

    // 6. 4-Tier Dynamic Pacing Director (Measured dread — ZERO cheap random PNG slaps!)
    this.pacingTimer -= dt;
    if (this.pacingTimer <= 0 && !this.pendingPeekScare && !this.pendingBehindStare && !this.engine.inPeephole) {
      const base = this.intensity === 'relentless' ? 28 : 44;
      this.pacingTimer = base + Math.random() * 14;

      const pool = ['environmental', 'behind_stare', 'dont_move'].filter((t) => t !== this.lastDynamicType);
      const pick = pool[Math.floor(Math.random() * pool.length)];
      this.lastDynamicType = pick;

      if (pick === 'environmental') {
        // Tier 1: Sudden dead silence + doorknob rattle or distant dragging steps
        this.engine.audio.triggerVacuumSilence(1.6);
        this.engine.audio.playDoorknobRattle((Math.random() - 0.5) * 1.2);
        this.engine.spikeTension(0.62);
      } else if (pick === 'behind_stare') {
        // Tier 2: Wet breathing behind ear + frozen stare behind you (no cheap damage!)
        this.armBehindYouStare();
      } else {
        // Tier 3: Earned Until Dawn DON'T MOVE! encounter (player agency determines outcome!)
        this.engine.startDontMoveSequence({
          duration: 5.0,
          reason: "IT'S RIGHT IN FRONT OF YOU — DON'T MOVE!"
        });
      }
    }
  }
}
