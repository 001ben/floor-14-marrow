import * as THREE from 'three';

/**
 * Manages the 3-Act Until Dawn × Evil Dead Rise branching storyline,
 * Butterfly Effect choices, Totem Polaroid premonitions, Fuse objectives,
 * Marcus's fate, and 4 distinct endings.
 */
export class NarrativeSystem {
  constructor(engine) {
    this.engine = engine;
    this.reset();
  }

  reset() {
    this.act = 1;
    this.peepholeSeen = false;
    this.vinylHandled = false;
    this.vinylSmashed = false;
    this.listenedToRitual = false;

    this.fusesCollected = 0;
    this.polaroidsCollected = 0;
    this.powerRestored = false;

    this.marcusAlive = true;
    this.marcusEventTriggered = false;
    this.escapeRoute = null; // 'fire_escape' | 'elevator' | 'banish'

    this.choicesLog = [];
  }

  startIntro() {
    const { audio, hud } = this.engine;
    hud.setActAndObjective(
      'ACT I — APARTMENT 14B (02:14 AM)',
      'Investigate the frantic knocking at Front Door 14B (Look through Peephole)'
    );
    hud.setProgress(0, 0);
    hud.setSurvivorStatus('marcus', 'alive');
    hud.setSurvivorStatus('elena', 'unknown');

    // Start creepy cursed vinyl softly + heavy knocking on Door 14B!
    audio.setVinylPlaying(true);
    setTimeout(() => {
      if (this.engine.state !== 'playing') return;
      audio.playDoorKnock(1.1, 4);
      hud.showSubtitle('ELENA?', '"Please... open Door 14B... the stairwell collapsed, something is in the hall..."', 4.5);
    }, 1100);
  }

  onPeepholeScareComplete() {
    if (this.peepholeSeen) return;
    this.peepholeSeen = true;

    const { hud, audio } = this.engine;
    hud.setSurvivorStatus('elena', 'unknown');
    hud.setActAndObjective(
      'ACT I — SHE IS NOT ELENA',
      'Inspect the spinning antique vinyl record in the Living Room'
    );
    setTimeout(() => {
      if (this.engine.state !== 'playing') return;
      audio.playWhisper(0.7, 1.5);
      hud.showSubtitle('YOU', 'That face... those eyes... that wasn\'t Elena. And why is the record player spinning louder?!', 4.2);
    }, 1200);
  }

  handleInteract(id) {
    const { world, audio, hud, scares } = this.engine;

    // 1. Front Door Peephole
    if (id === 'peephole') {
      if (world.frontDoorOpen) {
        hud.showSubtitle('YOU', 'Door 14B is already unbolted.', 2.2);
        return;
      }
      this.engine.enterPeephole();
      scares.runPeepholeSequence(!this.peepholeSeen);
      return;
    }

    // 2. Cursed Vinyl Turntable (Choice #1 OR Banishment Finale!)
    if (id === 'vinyl') {
      if (this.escapeRoute === 'banish') {
        this._runBanishmentFinale();
        return;
      }
      if (!this.vinylHandled) {
        this._triggerVinylChoice();
      } else {
        hud.showSubtitle('YOU', this.vinylSmashed ? 'Shattered black vinyl shards slick with dark ooze.' : 'The record spins backwards... whispering a name.', 3.0);
      }
      return;
    }

    // 3. Cracked Bathroom Mirror
    if (id === 'mirror') {
      scares.triggerMirrorScare();
      return;
    }

    // 4. Bedroom Closet
    if (id === 'closet_bedroom') {
      if (!world.closetOpen) {
        scares.triggerClosetScare();
      } else {
        hud.showSubtitle('YOU', 'Nothing inside except fingernail gouges carved into the drywall.', 2.8);
      }
      return;
    }

    // 5. Collectible Breaker Fuses
    if (id.startsWith('fuse_') && id !== 'fuse_box') {
      const item = world.getInteractable(id);
      if (!item || !item.active) return;
      item.active = false;
      if (item.mesh) item.mesh.visible = false;

      this.fusesCollected++;
      audio.playQteSuccess();
      hud.setProgress(this.fusesCollected, this.polaroidsCollected);
      hud.showSubtitle('YOU', `Picked up Breaker Fuse (${this.fusesCollected}/3).`, 2.6);

      // Fuse #1 triggers a sudden claw-dodge QTE!
      if (this.fusesCollected === 1) {
        setTimeout(() => {
          if (this.engine.state !== 'playing') return;
          audio.playTensionStinger();
          this.engine.startQTE({
            actionLabel: 'DODGE THE LUNGE!',
            key: 'Space',
            keyLabel: 'SPACE',
            duration: 2.3,
            onSuccess: () => {
              audio.playQteSuccess();
              hud.showSubtitle('YOU', 'Barely ducked past her claws in the dark!', 2.8);
            },
            onFail: () => {
              scares.fireFullJumpScare({
                variant: 'roar',
                duration: 0.95,
                sanityDamage: 18,
                speaker: 'THE VESSEL',
                subtitle: '"YOU CAN\'T RUN FOREVER!"'
              });
            }
          });
        }, 1200);
      }

      // Fuse #2 triggers UNTIL DAWN Butterfly Choice #2: MARCUS AT THE DOOR!
      if (this.fusesCollected === 2 && !this.marcusEventTriggered) {
        this.marcusEventTriggered = true;
        setTimeout(() => {
          if (this.engine.state === 'playing') this._triggerMarcusChoice();
        }, 1100);
      }

      // Fuse #3 triggers an intense hallway rush scare!
      if (this.fusesCollected === 3) {
        hud.setActAndObjective(
          'ACT II — RESTORE POWER',
          'Return to the Kitchen Breaker Panel and install all 3 Fuses!'
        );
        setTimeout(() => {
          if (this.engine.state === 'playing') {
            scares.triggerHallwayRush(new THREE.Vector3(2.2, 0, 5.2));
          }
        }, 900);
      }
      return;
    }

    // 6. Kitchen Breaker Panel
    if (id === 'fuse_box') {
      if (this.powerRestored) {
        hud.showSubtitle('YOU', 'Emergency red power is already online. Escape Floor 14!', 2.6);
        return;
      }
      if (this.fusesCollected < 3) {
        audio.playCreakOrScratch(-0.5);
        hud.showSubtitle('YOU', `The breaker panel is blown. Need ${3 - this.fusesCollected} more fuse(s) from the Kitchen, Bathroom, and Bedroom.`, 3.5);
        return;
      }

      // Restore Power -> ACT III Climax!
      this.powerRestored = true;
      this.act = 3;
      world.setPowerRestored(true);
      audio.playLightningThunder(true);
      hud.triggerFlash(0.3, '#ff2a2a');
      hud.showSubtitle('SYSTEM', 'EMERGENCY POWER RESTORED — ELEVATOR & FIRE ESCAPE UNLOCKED', 3.4);

      // Immediate Until Dawn DON'T MOVE! while Vessel stalks right in front of you!
      setTimeout(() => {
        if (this.engine.state !== 'playing') return;
        this.engine.startDontMoveSequence({
          duration: 5.8,
          reason: 'THE LIGHTS DREW IT STRAIGHT TO YOU — DON\'T MOVE!',
          onComplete: () => {
            if (this.engine.state === 'playing') this._triggerFinalEscapeChoice();
          }
        });
      }, 1500);
      return;
    }

    // 7. Collectible Totem Polaroids (Until Dawn Premonitions!)
    if (id.startsWith('polaroid_')) {
      const item = world.getInteractable(id);
      if (!item || !item.active) return;
      item.active = false;
      if (item.mesh) item.mesh.visible = false;

      this.polaroidsCollected++;
      hud.setProgress(this.fusesCollected, this.polaroidsCollected);
      audio.playButterflyChime();

      const premonitions = {
        polaroid_1: {
          headline: 'DEATH TOTEM: THE ELEVATOR',
          caption: 'A flash of crimson metal doors closing... blood pouring from the ceiling... yellow eyes smiling in the brass.',
          title: 'Totem Polaroid #1 — "Floor 14 Lift"',
          body: 'Back of photo (Elena\'s handwriting):\n\n"The Marrow feeds inside the elevator shaft. When power returns, DO NOT ride the lift alone unless you want it inside your skull."'
        },
        polaroid_2: {
          headline: 'GUIDANCE TOTEM: HOLD STILL',
          caption: 'A figure breathing inches away in pitch dark... blind to the motionless, lethal to the trembling.',
          title: 'Totem Polaroid #2 — "The Naturom Vinyl"',
          body: 'Scrawled across the wet Polaroid:\n\n"Three verses etched into the black record bind the Vessel. Find all three Polaroids — or play the chant — and you can shatter it at the turntable."'
        },
        polaroid_3: {
          headline: 'FORTUNE TOTEM: DAWN ON THE IRON STAIRS',
          caption: 'Rain hammering rusted fire-escape steel... grey dawn breaking over the skyline... footsteps surviving.',
          title: 'Totem Polaroid #3 — "Bedroom Fire Escape"',
          body: 'Torn note pinned to Elena\'s mattress:\n\n"The main stairwell is gone, but the South Bedroom window leads to the exterior storm fire escape. Save Marcus if you can."'
        }
      };

      const p = premonitions[id];
      hud.showPremonitionFlash(p.headline, p.caption, 1900);
      audio.playTensionStinger();
      setTimeout(() => {
        if (this.engine.state !== 'playing') return;
        this.engine.openClueModal('TOTEM PREMONITION FOUND', p.title, p.body);
      }, 1850);
      return;
    }

    // 8. Act III Escape: Bedroom Fire Escape
    if (id === 'fire_escape') {
      const item = world.getInteractable('fire_escape');
      if (!item.active) return;
      this.engine.startQTE({
        actionLabel: 'PRY OPEN STORM WINDOW!',
        key: 'KeyE',
        keyLabel: 'E',
        duration: 2.2,
        onSuccess: () => {
          if (this.marcusAlive) {
            this._finishGame('dawn_breaks');
          } else {
            this._finishGame('sole_survivor');
          }
        },
        onFail: () => {
          scares.fireFullJumpScare({
            variant: 'shriek',
            duration: 1.0,
            sanityDamage: 24,
            speaker: 'THE VESSEL',
            subtitle: '"YOU AREN\'T LEAVING FLOOR 14!"'
          });
        }
      });
      return;
    }

    // 9. Act III Escape: Exterior Corridor Elevator
    if (id === 'elevator') {
      const item = world.getInteractable('elevator');
      if (!item.active) return;
      if (this.listenedToRitual && !this.marcusAlive) {
        this._finishGame('the_vessel');
      } else {
        // Final jumpscare right before the elevator doors slam shut!
        scares.fireFullJumpScare({
          variant: 'roar',
          duration: 0.85,
          sanityDamage: 0,
          speaker: 'THE VESSEL',
          subtitle: '"GOING DOWN..."'
        });
        setTimeout(() => {
          this._finishGame(this.marcusAlive ? 'dawn_breaks' : 'the_vessel');
        }, 900);
      }
    }
  }

  // ==================== BUTTERFLY CHOICE #1: CURSED VINYL ====================
  _triggerVinylChoice() {
    this.vinylHandled = true;
    const { audio, hud, scares, world } = this.engine;

    this.engine.startTimedChoice({
      prompt: 'The cracked vinyl record spins faster on its own — a guttural chant echoes through Apartment 14B.',
      duration: 11.0,
      options: [
        {
          title: 'SMASH THE RECORD',
          sub: 'Silence the chant immediately. Risks enraging whatever is in the apartment.'
        },
        {
          title: 'LET IT PLAY TO THE END',
          sub: 'Endure the psychic static (-14 Sanity) to learn the banishment verse.'
        }
      ],
      onChoose: (idx) => {
        audio.playButterflyChime();
        if (idx === 0) {
          this.vinylSmashed = true;
          audio.setVinylPlaying(false);
          this.choicesLog.push('Smashed the Cursed Vinyl Record — enraged the Vessel in the dark.');
          hud.showButterflyToast('You shattered the Marrow record. It is furious.');

          // Immediate blackout + DON'T MOVE! survival test
          world.setBlackout(true);
          scares.fireFullJumpScare({
            variant: 'roar',
            duration: 0.85,
            sanityDamage: 8,
            speaker: 'THE VESSEL',
            subtitle: '"YOU BROKE MY SONG!!"'
          });
          setTimeout(() => {
            world.setBlackout(false);
            if (this.engine.state === 'playing') {
              this.engine.startDontMoveSequence({
                duration: 4.8,
                reason: 'IT IS IN THE LIVING ROOM WITH YOU — DON\'T MOVE!',
                onComplete: () => this._enterActTwo()
              });
            }
          }, 1100);
        } else {
          this.listenedToRitual = true;
          this.engine.damageSanity(14);
          this.choicesLog.push('Listened to the Marrow Chant — learned how to banish the Vessel, at a cost.');
          hud.showButterflyToast('You memorized the banishment verse. Your mind fractures.');
          audio.playWhisper(-0.9, 1.8);
          hud.showSubtitle('MARROW CHANT', '"...ash to bone, lock the throat, break the spindle at midnight..."', 4.0);
          this._enterActTwo();
        }
      }
    });
  }

  _enterActTwo() {
    this.act = 2;
    this.engine.hud.setActAndObjective(
      'ACT II — BLACKWOOD BLACKOUT',
      'Find 3 Breaker Fuses (Kitchen, Bathroom, Elena\'s Bedroom) to restore power'
    );
  }

  // ==================== BUTTERFLY CHOICE #2: MARCUS AT THE DOOR ====================
  _triggerMarcusChoice() {
    const { audio, hud, scares } = this.engine;
    audio.playDoorKnock(1.4, 5);
    hud.showSubtitle('MARCUS', '"OPEN UP! IT\'S RIGHT BEHIND ME IN THE HALLWAY! PLEASE!!"', 4.0);

    this.engine.startTimedChoice({
      prompt: 'Marcus is pounding frantically on Door 14B. Heavy footsteps are sprinting down the exterior corridor behind him.',
      duration: 10.0,
      options: [
        {
          title: 'UNBOLT DOOR 14B FOR MARCUS',
          sub: 'Risk opening the door to pull him inside (Requires fast QTE reflex!)'
        },
        {
          title: 'KEEP THE DEADBOLT LOCKED',
          sub: 'Stay safe inside 14B and abandon Marcus to the hallway.'
        }
      ],
      onChoose: (idx) => {
        audio.playButterflyChime();
        if (idx === 0) {
          // High-stakes QTE rescue!
          this.engine.startQTE({
            actionLabel: 'PULL MARCUS IN & SLAM DOOR!',
            key: 'Space',
            keyLabel: 'SPACE',
            duration: 2.1,
            onSuccess: () => {
              this.marcusAlive = true;
              this.engine.battery = 100;
              this.choicesLog.push('Unbolted Door 14B and pulled Marcus to safety in time.');
              hud.setSurvivorStatus('marcus', 'alive');
              hud.showButterflyToast('Marcus survived! He shares fresh flashlight batteries.');
              audio.playDoorKnock(1.5, 2);
              audio.playQteSuccess();
              hud.showSubtitle('MARCUS', '"Jesus Christ—she crawled across the ceiling! Get that last fuse, I\'ll hold the lock!"', 4.5);
            },
            onFail: () => {
              this.marcusAlive = false;
              this.choicesLog.push('Tried to save Marcus, but the Vessel tore him back into the hallway.');
              hud.setSurvivorStatus('marcus', 'dead');
              hud.showButterflyToast('Marcus was dragged into Floor 14\'s dark.');
              scares.fireFullJumpScare({
                variant: 'shriek',
                duration: 1.0,
                sanityDamage: 20,
                speaker: 'MARCUS',
                subtitle: '"NO—GET OFF ME!! ARGH—"'
              });
            }
          });
        } else {
          this.marcusAlive = false;
          this.engine.damageSanity(14);
          this.choicesLog.push('Left Door 14B bolted — listened as Marcus died in the corridor.');
          hud.setSurvivorStatus('marcus', 'dead');
          hud.showButterflyToast('You left Marcus outside. His screams stop abruptly.');
          audio.playJumpScare('violin');
          hud.triggerFlash(0.22, '#990008');
          hud.showSubtitle('MARCUS', '"Please... don\'t leave me out here... NO—!!"', 3.8);
        }
      }
    });
  }

  // ==================== BUTTERFLY CHOICE #3: FINAL ESCAPE ====================
  _triggerFinalEscapeChoice() {
    const { audio, hud, world } = this.engine;
    const canBanish = this.polaroidsCollected >= 3 || this.listenedToRitual;

    const options = [
      {
        title: 'FORCE THE BEDROOM FIRE ESCAPE',
        sub: 'Sprint to Elena\'s South Bedroom window and climb down into the storm.'
      },
      {
        title: 'RUSH THE 14TH-FLOOR ELEVATOR',
        sub: 'Unbolt Door 14B and race down the blood-soaked corridor to the lift.'
      }
    ];

    if (canBanish) {
      options.push({
        title: 'PERFORM THE MARROW BANISHMENT',
        sub: 'Return to the Living Room turntable and sever the Vessel forever!'
      });
    }

    this.engine.startTimedChoice({
      prompt: 'Emergency crimson lights flood Floor 14. The Vessel is tearing through the walls — choose how this night ends.',
      duration: 12.0,
      options,
      onChoose: (idx) => {
        audio.playButterflyChime();
        if (idx === 0) {
          this.escapeRoute = 'fire_escape';
          world.getInteractable('fire_escape').active = true;
          this.choicesLog.push('Chose the storm-swept Fire Escape in Elena\'s Bedroom.');
          hud.showButterflyToast('Fire Escape unlocked! Run to Elena\'s Bedroom!');
          hud.setActAndObjective('ACT III — FINAL ESCAPE', 'SPRINT to Elena\'s Bedroom South Window and force the Fire Escape!');
        } else if (idx === 1) {
          this.escapeRoute = 'elevator';
          world.setFrontDoorOpen(true);
          world.getInteractable('elevator').active = true;
          this.choicesLog.push('Unbolted Door 14B and made a break for the Floor 14 Elevator.');
          hud.showButterflyToast('Door 14B is open! Sprint into the exterior corridor to the Elevator!');
          hud.setActAndObjective('ACT III — FINAL ESCAPE', 'EXIT Door 14B and sprint RIGHT to the blood-soaked Elevator!');
          // Spawn Vessel lurking down the left side of the exterior hallway!
          this.engine.entity.spawnWorldAt(-4.2, 0, -5.5, new THREE.Vector3(3.8, 0, -6.5), 'idle_twitch');
        } else {
          this.escapeRoute = 'banish';
          this.choicesLog.push('Chose to stand your ground and banish the Marrow at the turntable.');
          hud.showButterflyToast('Return to the Living Room vinyl turntable to banish the Vessel!');
          hud.setActAndObjective('ACT III — THE BANISHMENT', 'Return to the Living Room Turntable and perform the Ritual!');
        }
      }
    });
  }

  _runBanishmentFinale() {
    const { audio, hud, scares } = this.engine;
    audio.setVinylPlaying(true);
    hud.showSubtitle('YOU', '"Ash to bone... break the spindle... LEAVE MY SISTER!!"', 3.2);
    this.engine.startQTE({
      actionLabel: 'SHATTER THE MARROW SPINDLE!',
      key: 'Space',
      keyLabel: 'SPACE',
      duration: 2.0,
      onSuccess: () => {
        audio.setVinylPlaying(false);
        audio.playLightningThunder(true);
        hud.triggerFlash(0.45, '#cce6ff');
        this._finishGame('dawn_breaks', true);
      },
      onFail: () => {
        scares.fireFullJumpScare({
          variant: 'roar',
          duration: 1.0,
          sanityDamage: 30,
          speaker: 'THE VESSEL',
          subtitle: '"YOUR VOICE IS MINE NOW!"'
        });
      }
    });
  }

  triggerDeathEnding() {
    this._finishGame('consumed');
  }

  _finishGame(endingId, banished = false) {
    const endings = {
      dawn_breaks: {
        badge: banished ? 'TRUE ENDING 1 OF 4 — BANISHED' : 'ENDING 1 OF 4 — SURVIVED UNTIL DAWN',
        title: 'DAWN BREAKS',
        narrative: banished
          ? 'With a final crack of thunder, the cursed spindle shatters in blinding white-blue static. The thing wearing Elena\'s skin collapses into black ash on the floorboards. As pale grey dawn cuts through the storm clouds over Blackwood Towers, you and Marcus stumble down the fire escape alive.'
          : 'You pry open the rusted storm window and drag Marcus out onto the rain-lashed iron stairs just as clawed hands slam the glass behind you. Sirens flicker fourteen stories below as dawn finally breaks over Blackwood Towers.'
      },
      sole_survivor: {
        badge: 'ENDING 2 OF 4 — ALONE IN THE RAIN',
        title: 'SOLE SURVIVOR',
        narrative:
          'You throw yourself onto the freezing fire escape and climb down into the storm as Apartment 14B goes dark above you. You made it off Floor 14 alive — yet every time thunder rolls, you still hear Marcus pounding on the other side of Door 14B.'
      },
      the_vessel: {
        badge: 'ENDING 3 OF 4 — EVIL DEAD RISE',
        title: 'THE VESSEL',
        narrative:
          'The blood-slick elevator doors groan shut, sealing out the 14th-floor hallway. You catch your breath — until the fluorescent tube flickers and you look at your reflection in the brass doors. Your eyes have narrowed to glowing yellow pinpricks, and your mouth stretches into Elena\'s smile as the lift chimes at the lobby.'
      },
      consumed: {
        badge: 'ENDING 4 OF 4 — CONSUMED',
        title: 'SWALLOWED BY FLOOR 14',
        narrative:
          'Your flashlight dies. In the pitch black of Apartment 14B, cold fingers clamp around your ankles and drag you backward across the floorboards toward the spinning vinyl record. Tomorrow night, someone else will hear your voice knocking on Door 14B.'
      }
    };

    const e = endings[endingId] || endings.consumed;
    const statsText = `Jump Scares Survived: ${this.engine.scares.scaresTriggered}   |   Totems: ${this.polaroidsCollected}/3   |   Marcus: ${
      this.marcusAlive ? 'ALIVE' : 'DECEASED'
    }   |   Final Sanity: ${Math.max(0, Math.round(this.engine.sanity))}%`;

    this.engine.endGame({
      badge: e.badge,
      title: e.title,
      narrative: e.narrative,
      statsText,
      choicesLog: this.choicesLog.length ? this.choicesLog : ['Floor 14 claimed you before dawn.']
    });
  }
}
