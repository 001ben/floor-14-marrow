import * as THREE from 'three';
import { loadKeyedEntityTexture } from '../world/Textures.js';

/**
 * Photorealistic Horror Entity ("The Vessel") — v3
 * Supports nuanced spatial horror behaviors:
 * - 'still_stare'        : Uncanny motionless staring (vanishes on light flicker)
 * - 'idle_twitch'        : Subtle eerie head tilt & occasional frame-skip twitch
 * - 'peek' / 'silent_duck': Leaning out from a doorframe, then sliding smoothly out of sight
 * - 'peephole_lens'      : Pale grinning face pressed inches from the Door 14B peephole glass
 * - 'dont_move_face'     : Hovering inches from your face listening during DON'T MOVE!
 * - 'rush'               : Rapid corridor advance
 * Plus a raw 35mm flashbulb full-screen lunge reserved strictly for earned Tier 4 climaxes.
 */
export class HorrorEntity {
  constructor(scene, camera) {
    this.scene = scene;
    this.camera = camera;

    this.standingTex = loadKeyedEntityTexture('./assets/entity_standing.jpg', true);
    this.faceGrinTex = loadKeyedEntityTexture('./assets/scare_face_grin.jpg', true);

    this.worldGroup = new THREE.Group();
    this.worldGroup.visible = false;

    this.bodyMat = new THREE.MeshStandardMaterial({
      map: this.standingTex,
      transparent: true,
      alphaTest: 0.04,
      roughness: 0.72,
      metalness: 0.08,
      emissive: new THREE.Color(0x161a22),
      emissiveMap: this.standingTex,
      emissiveIntensity: 0.48,
      side: THREE.DoubleSide,
      depthWrite: false
    });

    this.bodyMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 2.08), this.bodyMat);
    this.bodyMesh.position.y = 1.04;
    this.worldGroup.add(this.bodyMesh);

    this.faceMat = new THREE.MeshBasicMaterial({
      map: this.faceGrinTex,
      transparent: true,
      opacity: 0.96,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    this.faceMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 0.74), this.faceMat);
    this.faceMesh.position.set(0, 1.62, 0.1);
    this.faceMesh.visible = false;
    this.worldGroup.add(this.faceMesh);

    this.auraLight = new THREE.PointLight(0x88a8cc, 0.65, 3.2);
    this.auraLight.position.set(0, 1.65, 0.45);
    this.worldGroup.add(this.auraLight);

    this.scene.add(this.worldGroup);

    // Full-screen photorealistic Jump Scare DOM compositor (reserved for earned Tier 4 lunges)
    this.scareStage = document.getElementById('jumpscare-stage');
    this.scareImgScream = document.getElementById('jumpscare-img-scream');
    this.scareImgGrin = document.getElementById('jumpscare-img-grin');

    this.scareActive = false;
    this.scareTimer = 0;
    this.scareDuration = 0.85;
    this.scareIntensity = 1.0;

    // World animation state
    this.worldMode = 'hidden';
    this.rushTarget = new THREE.Vector3();
    this.rushSpeed = 9.0;
    this.onRushComplete = null;
    this.duckDir = new THREE.Vector3();
    this.duckElapsed = 0;
  }

  hideWorld() {
    this.worldGroup.visible = false;
    this.worldMode = 'hidden';
    this.onRushComplete = null;
  }

  spawnWorldAt(x, y, z, lookAtTarget, mode = 'still_stare') {
    this.worldGroup.position.set(x, y, z);
    this.worldGroup.visible = true;
    this.worldMode = mode;

    const isFaceOnly = mode === 'dont_move_face' || mode === 'peephole_lens';
    this.bodyMesh.visible = !isFaceOnly;
    this.faceMesh.visible = isFaceOnly;
    this.bodyMesh.rotation.z = 0;
    this.bodyMesh.position.set(0, 1.04, 0);
    this.faceMesh.position.set(0, mode === 'peephole_lens' ? 1.56 : 1.62, 0.05);
    this.faceMesh.scale.set(mode === 'peephole_lens' ? 0.62 : 1.0, mode === 'peephole_lens' ? 0.62 : 1.0, 1);

    this.auraLight.color.setHex(mode === 'rush' ? 0xc82228 : 0x8eaac8);
    this.auraLight.intensity = isFaceOnly ? 0.45 : 0.72;

    if (lookAtTarget) {
      this.worldGroup.lookAt(lookAtTarget.x, y, lookAtTarget.z);
    }
  }

  /**
   * Smoothly slides the leaning entity back behind a doorframe out of sight — pure silent P.T. dread!
   */
  startSilentDuck(slideDirX, slideDirZ) {
    if (!this.worldGroup.visible) return;
    this.worldMode = 'silent_duck';
    this.duckDir.set(slideDirX, 0, slideDirZ).normalize();
    this.duckElapsed = 0;
  }

  startWorldRush(targetVec3, speed = 9.8, onComplete = null) {
    this.worldGroup.visible = true;
    this.bodyMesh.visible = true;
    this.faceMesh.visible = false;
    this.worldMode = 'rush';
    this.rushTarget.copy(targetVec3);
    this.rushSpeed = speed;
    this.onRushComplete = onComplete;
    this.auraLight.color.setHex(0xd83030);
    this.auraLight.intensity = 1.8;
  }

  /**
   * Subtle 50ms subliminal Exorcist-style single-frame flash during lightning.
   */
  triggerSubliminalFlash(durationMs = 52) {
    if (this.scareActive || !this.scareStage) return;
    this.scareStage.classList.remove('hidden');
    this.scareImgGrin.style.opacity = '0.72';
    this.scareImgScream.style.opacity = '0';
    this.scareImgGrin.style.transform = `scale(1.06) rotate(${(Math.random() - 0.5) * 4}deg)`;
    this.scareImgGrin.style.filter = 'contrast(1.6) brightness(0.95) saturate(0.25)';

    setTimeout(() => {
      if (!this.scareActive) {
        this.scareStage.classList.add('hidden');
      }
    }, durationMs);
  }

  /**
   * Earned Tier 4 Full-Screen Flashbulb Lunge (cold realistic 35mm horror lighting, not neon arcade strobe).
   */
  triggerCloseUpScare(duration = 0.85, intensity = 1.0) {
    this.scareActive = true;
    this.scareTimer = 0;
    this.scareDuration = duration;
    this.scareIntensity = intensity;
    if (this.scareStage) {
      this.scareStage.classList.remove('hidden');
    }
  }

  update(dt, elapsed) {
    // 1. Earned Full-Screen Flashbulb Lunge
    if (this.scareActive && this.scareStage) {
      this.scareTimer += dt;
      const t = Math.min(1, this.scareTimer / this.scareDuration);

      // Explosive lunge in first 0.12s, then subtle chilling shudder
      const lunge = Math.min(1, this.scareTimer / 0.12);
      const scale = 0.78 + lunge * 0.62 + Math.sin(elapsed * 48) * 0.035;

      // Opens on uncanny grin for 80ms, snaps into screaming lunge with cold flashbulb flicker
      const showScream = this.scareTimer >= 0.085;
      const rot = (Math.random() - 0.5) * 9 * this.scareIntensity;
      const tx = (Math.random() - 0.5) * 26 * this.scareIntensity;
      const ty = (Math.random() - 0.5) * 18 * this.scareIntensity;

      // Realistic cold camera-flash decay (blinding pale flash -> moody dark shadow)
      const flash = this.scareTimer < 0.14 ? 1.45 : Math.floor(this.scareTimer * 18) % 3 === 0 ? 1.25 : 0.85;
      const transformStr = `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px) scale(${scale.toFixed(3)}) rotate(${rot.toFixed(1)}deg)`;
      const filterStr = `contrast(1.55) brightness(${flash}) saturate(0.55)`;

      this.scareImgScream.style.opacity = showScream ? '1' : '0';
      this.scareImgGrin.style.opacity = showScream ? '0' : '1';
      this.scareImgScream.style.transform = transformStr;
      this.scareImgGrin.style.transform = transformStr;
      this.scareImgScream.style.filter = filterStr;
      this.scareImgGrin.style.filter = filterStr;

      if (t >= 1) {
        this.scareActive = false;
        this.scareStage.classList.add('hidden');
      }
    }

    // 2. World-Space Entity
    if (!this.worldGroup.visible) return;

    this.worldGroup.lookAt(this.camera.position.x, this.worldGroup.position.y, this.camera.position.z);

    if (this.worldMode === 'still_stare') {
      // Unnaturally motionless — only the tiniest breath sway
      this.bodyMesh.rotation.z = Math.sin(elapsed * 0.8) * 0.015;
      this.bodyMesh.position.y = 1.04 + Math.sin(elapsed * 1.4) * 0.008;
    } else if (this.worldMode === 'idle_twitch' || this.worldMode === 'peephole_stalk') {
      // Sparse eerie head-cock twitch (much creepier than constant jitter)
      if (Math.random() < dt * 2.8) {
        this.bodyMesh.rotation.z = (Math.random() - 0.5) * 0.18;
      } else {
        this.bodyMesh.rotation.z *= 0.9;
      }
      this.bodyMesh.position.y = 1.04 + Math.sin(elapsed * 1.6) * 0.015;
    } else if (this.worldMode === 'peek') {
      this.bodyMesh.rotation.z = 0.2;
    } else if (this.worldMode === 'silent_duck') {
      this.duckElapsed += dt;
      this.worldGroup.position.addScaledVector(this.duckDir, dt * 1.9);
      this.bodyMesh.rotation.z += dt * 0.35;
      if (this.duckElapsed >= 0.42) {
        this.hideWorld();
      }
    } else if (this.worldMode === 'peephole_lens') {
      // Unnervingly slow micro-tilt right up against the curved glass
      this.faceMesh.rotation.z = Math.sin(elapsed * 1.1) * 0.08;
      const s = 0.62 + Math.sin(elapsed * 2.2) * 0.018;
      this.faceMesh.scale.set(s, s, 1);
    } else if (this.worldMode === 'dont_move_face') {
      this.faceMesh.position.y = 1.63 + Math.sin(elapsed * 1.6) * 0.025;
      this.faceMesh.rotation.z = Math.sin(elapsed * 1.1) * 0.09 + (Math.random() < dt * 2.2 ? (Math.random() - 0.5) * 0.14 : 0);
      const pulseScale = 1 + Math.sin(elapsed * 2.8) * 0.03;
      this.faceMesh.scale.set(pulseScale, pulseScale, 1);
    } else if (this.worldMode === 'rush') {
      const pos = this.worldGroup.position;
      const dx = this.rushTarget.x - pos.x;
      const dz = this.rushTarget.z - pos.z;
      const dist = Math.hypot(dx, dz);

      this.bodyMesh.rotation.z = (Math.random() - 0.5) * 0.24;
      this.bodyMesh.position.y = 1.04 + Math.abs(Math.sin(elapsed * 20)) * 0.09;

      if (dist < 0.6) {
        const cb = this.onRushComplete;
        this.hideWorld();
        if (cb) cb();
      } else {
        const step = Math.min(dist, this.rushSpeed * dt);
        pos.x += (dx / dist) * step;
        pos.z += (dz / dist) * step;
      }
    }
  }
}
