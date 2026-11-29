import * as THREE from 'three';

/**
 * Orchestrates relentless scripted + dynamic jump scares, thunderstorm lightning,
 * corner-peeking apparitions, behind-you ambushes, ambient horror audio cues,
 * and camera-shake / glitch / flash visual reactions.
 */
export class ScareDirector {
  constructor(engine) {
    this.engine = engine;
    this.intensity = 'relentless'; // 'relentless' | 'psychological'

    this.scaresTriggered = 0;
    this.lightningTimer = 7.0;
    this.ambientNoiseTimer = 5.0;
    this.dynamicScareTimer = 14.0;

    // Active world-scare watchers
    this.pendingPeekScare = null; // { pos, triggered }
    this.pendingBehindAmbush = null; // { spawnPos, timer, triggered }
    this.peepholeRushTimeout = null;

    // One-time room/zone scare flags
    this.seenFlags = new Set();
  }

  setIntensity(mode) {
    this.intensity = mode === 'psychological' ? 'psychological' : 'relentless';
  }

  reset() {
    this.scaresTriggered = 0;
    this.lightningTimer = 6.5;
    this.ambientNoiseTimer = 4.5;
    this.dynamicScareTimer = this.intensity === 'relentless' ? 12.0 : 20.0;
    this.pendingPeekScare = null;
    this.pendingBehindAmbush = null;
    this.seenFlags.clear();
    if (this.peepholeRushTimeout) {
      clearTimeout(this.peepholeRushTimeout);
      this.peepholeRushTimeout = null;
    }
  }

  /**
   * Fires a full-screen 3D close-up jump scare with audio stinger, screen shake,
   * VHS glitch, crimson flash, sanity hit, and heartbeat spike!
   */
  fireFullJumpScare({
    variant = 'shriek',
    duration = 0.92,
    sanityDamage = 12,
    subtitle = null,
    speaker = 'ELENA?'
  } = {}) {
    this.scaresTriggered++;
    this.engine.audio.playJumpScare(variant);
    this.engine.entity.triggerCloseUpScare(duration, 1.15);
    this.engine.postFX.triggerScareGlitch(1.0);
    this.engine.addCameraShake(1.0);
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
   * Evil Dead Rise signature: Looking through the Door 14B fisheye peephole!
   */
  runPeepholeSequence(isFirstTime = true) {
    const { entity, audio, hud } = this.engine;

    // Spawn possessed Elena standing under the flickering hallway fluorescent light
    entity.spawnWorldAt(0.1, 0, -6.15, new THREE.Vector3(0, 0, -3.5), 'peephole_stalk');
    audio.playWhisper(0, 1.6);

    if (isFirstTime) {
      hud.showSubtitle('ELENA?', '"Please... open the door... my skin feels so cold..."', 3.4);
    } else {
      hud.showSubtitle('THE VESSEL', '"I can see your eye through the glass..."', 2.8);
    }

    if (this.peepholeRushTimeout) clearTimeout(this.peepholeRushTimeout);

    // After 2.3 seconds of eerie twitching, she SPRINTS straight into the peephole!
    this.peepholeRushTimeout = setTimeout(() => {
      if (!this.engine.inPeephole) {
        entity.hideWorld();
        return;
      }
      audio.playTensionStinger();
      entity.startWorldRush(new THREE.Vector3(0, 0, -3.72), 11.5, () => {
        if (!this.engine.inPeephole) return;
        // SLAM against door + close-up jumpscare + kick player back from peephole!
        audio.playDoorKnock(1.4, 2);
        this.engine.exitPeephole();
        this.fireFullJumpScare({
          variant: 'shriek',
          duration: 0.95,
          sanityDamage: 10,
          speaker: 'THE VESSEL',
          subtitle: '"LET ME IN!!"'
        });
        this.engine.narrative.onPeepholeScareComplete();
      });
    }, isFirstTime ? 2350 : 1550);
  }

  cancelPeepholeSequence() {
    if (this.peepholeRushTimeout) {
      clearTimeout(this.peepholeRushTimeout);
      this.peepholeRushTimeout = null;
    }
    if (this.engine.entity.worldMode === 'peephole_stalk' || this.engine.entity.worldMode === 'rush') {
      this.engine.entity.hideWorld();
    }
  }

  /**
   * Classic Bathroom Mirror Reflection Scare!
   */
  triggerMirrorScare() {
    if (this.seenFlags.has('mirror_scare')) {
      this.engine.audio.playWhisper(-0.7, 1.3);
      this.engine.hud.showSubtitle('YOU', 'The cracked glass reflects only the empty tub... right?', 2.6);
      return;
    }
    this.seenFlags.add('mirror_scare');
    this.engine.hud.showSubtitle('YOU', 'Wait... who is standing behind me in the glass—', 1.8);
    this.engine.audio.playWhisper(0.4, 1.1);

    // Spawn behind the player in bathroom, then hit violent mirror jump scare
    setTimeout(() => {
      if (this.engine.state !== 'playing') return;
      this.fireFullJumpScare({
        variant: 'violin',
        duration: 0.95,
        sanityDamage: 14,
        speaker: 'THE VESSEL',
        subtitle: '"LOOK AT ME!!"'
      });
      this.engine.world.setBlackout(true);
      setTimeout(() => this.engine.world.setBlackout(false), 1600);
    }, 950);
  }

  /**
   * Bedroom Closet Violent Burst Scare!
   */
  triggerClosetScare() {
    if (this.seenFlags.has('closet_scare')) return;
    this.seenFlags.add('closet_scare');

    this.engine.world.setBedroomClosetOpen(true);
    this.engine.audio.playDoorKnock(1.3, 2);
    this.fireFullJumpScare({
      variant: 'roar',
      duration: 1.0,
      sanityDamage: 15,
      speaker: 'THE VESSEL',
      subtitle: '"FOUND YOU!"'
    });
  }

  /**
   * Corner-Peeker: spawns Entity leaning around a doorway ahead; vanishes with screech when looked at!
   */
  spawnCornerPeeker(x, z) {
    const { entity, camera } = this.engine;
    entity.spawnWorldAt(x, 0, z, camera.position, 'peek');
    this.pendingPeekScare = {
      pos: new THREE.Vector3(x, 1.5, z),
      ttl: 11.0
    };
  }

  /**
   * Behind-You Whisper Ambush: whispers behind the player; when they turn to look, BOOM!
   */
  armBehindYouAmbush() {
    const { camera, audio, hud, entity } = this.engine;
    const forward = new THREE.Vector3();
    camera.getWorldDirection(forward);
    forward.y = 0;
    forward.normalize();

    const behindPos = camera.position.clone().addScaledVector(forward, -1.75);
    behindPos.y = 0;

    // Keep within apartment bounds roughly
    this.engine.world.resolveCollision(behindPos, 0.45);
    entity.spawnWorldAt(behindPos.x, 0, behindPos.z, camera.position, 'idle_twitch');

    audio.playWhisper(Math.random() > 0.5 ? -0.85 : 0.85, 1.5);
    hud.showSubtitle('WHISPER', '"...don\'t turn around..."', 2.4);

    this.pendingBehindAmbush = {
      pos: behindPos.clone().setY(1.5),
      ttl: 6.5
    };
  }

  /**
   * Corridor Hallway Rush (when grabbing a fuse or entering Act III)
   */
  triggerHallwayRush(startPos) {
    const { entity, audio, camera } = this.engine;
    this.engine.world.setBlackout(true);
    audio.playTensionStinger();
    entity.spawnWorldAt(startPos.x, 0, startPos.z, camera.position, 'rush');
    entity.startWorldRush(camera.position.clone(), 9.2, () => {
      this.engine.world.setBlackout(false);
      this.fireFullJumpScare({
        variant: 'snap',
        duration: 0.88,
        sanityDamage: 12
      });
    });
  }

  update(dt, playerPos, camera) {
    if (this.engine.state !== 'playing') return;
    if (this.engine.inChoice || this.engine.inDontMove || this.engine.inQTE || this.engine.inClue) return;

    // 1. Periodic Thunderstorm Lightning + Window Silhouette Scare
    this.lightningTimer -= dt;
    if (this.lightningTimer <= 0) {
      this.lightningTimer = this.intensity === 'relentless' ? 11 + Math.random() * 10 : 16 + Math.random() * 14;
      const inLivingRoom = playerPos.z < 3.5 && playerPos.z > -3.5;
      const showFigure = inLivingRoom && Math.random() < 0.72;
      this.engine.world.triggerLightningFlash(showFigure);
      this.engine.audio.playLightningThunder(inLivingRoom);

      if (showFigure) {
        // Check if player is facing West toward the storm window
        const lookDir = new THREE.Vector3();
        camera.getWorldDirection(lookDir);
        if (lookDir.x < -0.35) {
          this.engine.audio.playTensionStinger();
          this.engine.entity.triggerSubliminalFlash(70);
          this.engine.spikeTension(0.75);
          this.engine.hud.showSubtitle('YOU', 'There was someone standing outside the 14th-floor window!!', 3.0);
        }
      } else if (Math.random() < 0.35) {
        // Subliminal 55ms Exorcist-style single-frame flash on lightning strike!
        this.engine.entity.triggerSubliminalFlash(55);
      }
    }

    // 2. Ambient stereo-panned creaks, wall scratches & whispers
    this.ambientNoiseTimer -= dt;
    if (this.ambientNoiseTimer <= 0) {
      this.ambientNoiseTimer = this.intensity === 'relentless' ? 5.5 + Math.random() * 6 : 8.5 + Math.random() * 8;
      const pan = (Math.random() - 0.5) * 1.8;
      const roll = Math.random();
      if (roll < 0.48) {
        this.engine.audio.playCreakOrScratch(pan);
      } else if (roll < 0.82) {
        this.engine.audio.playWhisper(pan, 1.3);
      } else {
        this.engine.audio.playDoorKnock(0.65, 2);
      }
    }

    // 3. Zone-based scripted scares (first time entering Kitchen, Hallway, Bedroom)
    if (!this.seenFlags.has('hallway_peek') && playerPos.z > 3.6 && playerPos.x > 0.8) {
      this.seenFlags.add('hallway_peek');
      // Spawn her peeking out of the Bedroom doorway at the far end of the hallway!
      this.spawnCornerPeeker(2.15, 11.4);
      this.engine.audio.playCreakOrScratch(0.15);
    }

    if (!this.seenFlags.has('kitchen_whisper') && playerPos.z > 4.2 && playerPos.x < 0.5) {
      this.seenFlags.add('kitchen_whisper');
      this.armBehindYouAmbush();
    }

    if (!this.seenFlags.has('bedroom_rattle') && playerPos.z > 11.8) {
      this.seenFlags.add('bedroom_rattle');
      this.engine.audio.playDoorKnock(1.1, 4);
      this.engine.hud.showSubtitle('YOU', 'Something is pounding from INSIDE Elena\'s closet...', 3.0);
      this.engine.spikeTension(0.7);
    }

    // 4. Active Corner-Peeker gaze detection
    if (this.pendingPeekScare) {
      this.pendingPeekScare.ttl -= dt;
      const toEntity = this.pendingPeekScare.pos.clone().sub(camera.position);
      const dist = toEntity.length();
      toEntity.normalize();
      const lookDir = new THREE.Vector3();
      camera.getWorldDirection(lookDir);

      if (lookDir.dot(toEntity) > 0.86 && dist < 10.5) {
        // Player spotted her peeking! Screaming stinger + blink disappear!
        this.pendingPeekScare = null;
        this.engine.audio.playJumpScare('violin');
        this.engine.addCameraShake(0.5);
        this.engine.hud.triggerFlash(0.28, '#ff2222');
        this.engine.spikeTension(0.9);
        this.scaresTriggered++;
        this.engine.hud.showSubtitle('YOU', 'WHAT WAS THAT AT THE END OF THE HALL?!', 2.4);
        setTimeout(() => {
          this.engine.entity.hideWorld();
        }, 280);
      } else if (this.pendingPeekScare.ttl <= 0) {
        this.pendingPeekScare = null;
        this.engine.entity.hideWorld();
      }
    }

    // 5. Active Behind-You Ambush gaze detection
    if (this.pendingBehindAmbush) {
      this.pendingBehindAmbush.ttl -= dt;
      const toEntity = this.pendingBehindAmbush.pos.clone().sub(camera.position);
      const dist = toEntity.length();
      toEntity.normalize();
      const lookDir = new THREE.Vector3();
      camera.getWorldDirection(lookDir);

      if (lookDir.dot(toEntity) > 0.72 && dist < 4.5) {
        // Turned around right into her face!!
        this.pendingBehindAmbush = null;
        this.engine.entity.hideWorld();
        this.fireFullJumpScare({
          variant: 'shriek',
          duration: 0.9,
          sanityDamage: 12,
          speaker: 'THE VESSEL',
          subtitle: '"I TOLD YOU NOT TO TURN AROUND!"'
        });
      } else if (this.pendingBehindAmbush.ttl <= 0) {
        this.pendingBehindAmbush = null;
        this.engine.entity.hideWorld();
      }
    }

    // 6. Dynamic Stalker Director (keeps terror relentless throughout exploration!)
    this.dynamicScareTimer -= dt;
    if (this.dynamicScareTimer <= 0 && !this.pendingPeekScare && !this.pendingBehindAmbush && !this.engine.inPeephole) {
      const baseCooldown = this.intensity === 'relentless' ? 16 : 27;
      this.dynamicScareTimer = baseCooldown + Math.random() * 10;

      const roll = Math.random();
      if (roll < 0.36) {
        this.armBehindYouAmbush();
      } else if (roll < 0.68) {
        // Trigger a sudden Until Dawn "DON'T MOVE!" stalker ambush!
        this.engine.startDontMoveSequence({
          duration: 5.2,
          reason: 'THE VESSEL IS INCHES FROM YOUR FACE — DON\'T MOVE!'
        });
      } else {
        // Blackout + sudden strobe jumpscare!
        this.engine.world.setBlackout(true);
        this.engine.audio.playWhisper(0, 1.0);
        setTimeout(() => {
          if (this.engine.state !== 'playing') return;
          this.engine.world.setBlackout(false);
          this.fireFullJumpScare({
            variant: Math.random() > 0.5 ? 'snap' : 'roar',
            duration: 0.85,
            sanityDamage: 10
          });
        }, 1100);
      }
    }
  }
}
