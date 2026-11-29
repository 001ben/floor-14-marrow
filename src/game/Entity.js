import * as THREE from 'three';
import { loadKeyedEntityTexture } from '../world/Textures.js';

/**
 * Photorealistic Horror Entity ("The Vessel" / Possessed Elena)
 * - World-space actor uses luma-keyed photorealistic `entity_standing.jpg`
 *   and `scare_face_grin.jpg` (for DON'T MOVE! face-to-face tension) reacting
 *   to scene lighting with erratic Evil Dead / Jacob's Ladder twitching & rushes.
 * - Full-screen jump scares drive a 0ms-latency cinema compositor (`#jumpscare-stage`)
 *   violently lunging & strobing between `scare_face_scream.jpg` and `scare_face_grin.jpg`
 *   plus 55ms subliminal single-frame Exorcist-style terror flashes!
 */
export class HorrorEntity {
  constructor(scene, camera) {
    this.scene = scene;
    this.camera = camera;

    // Load luma-keyed photorealistic 3D textures (zero rectangular border!)
    this.standingTex = loadKeyedEntityTexture('./assets/entity_standing.jpg', true);
    this.faceGrinTex = loadKeyedEntityTexture('./assets/scare_face_grin.jpg', true);

    // World-space photorealistic stalker billboard group
    this.worldGroup = new THREE.Group();
    this.worldGroup.visible = false;

    this.bodyMat = new THREE.MeshStandardMaterial({
      map: this.standingTex,
      transparent: true,
      alphaTest: 0.04,
      roughness: 0.72,
      metalness: 0.08,
      emissive: new THREE.Color(0x181c24),
      emissiveMap: this.standingTex,
      emissiveIntensity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false
    });

    this.bodyMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 2.08), this.bodyMat);
    this.bodyMesh.position.y = 1.04;
    this.worldGroup.add(this.bodyMesh);

    // Dedicated close-up haunting grinning face plane for DON'T MOVE!
    this.faceMat = new THREE.MeshBasicMaterial({
      map: this.faceGrinTex,
      transparent: true,
      opacity: 0.96,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    this.faceMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.76), this.faceMat);
    this.faceMesh.position.set(0, 1.62, 0.1);
    this.faceMesh.visible = false;
    this.worldGroup.add(this.faceMesh);

    // Subtle eerie cold rim glow around entity so her pale face catches the dark
    this.auraLight = new THREE.PointLight(0x88b4ff, 0.75, 3.2);
    this.auraLight.position.set(0, 1.65, 0.45);
    this.worldGroup.add(this.auraLight);

    this.scene.add(this.worldGroup);

    // Full-screen photorealistic Jump Scare DOM compositor elements
    this.scareStage = document.getElementById('jumpscare-stage');
    this.scareImgScream = document.getElementById('jumpscare-img-scream');
    this.scareImgGrin = document.getElementById('jumpscare-img-grin');

    this.scareActive = false;
    this.scareTimer = 0;
    this.scareDuration = 0.95;
    this.scareIntensity = 1.0;

    // World entity AI/animation state
    this.worldMode = 'hidden'; // 'hidden' | 'idle_twitch' | 'peek' | 'rush' | 'peephole_stalk' | 'dont_move_face'
    this.rushTarget = new THREE.Vector3();
    this.rushSpeed = 9.0;
    this.onRushComplete = null;
  }

  hideWorld() {
    this.worldGroup.visible = false;
    this.worldMode = 'hidden';
    this.onRushComplete = null;
  }

  spawnWorldAt(x, y, z, lookAtTarget, mode = 'idle_twitch') {
    this.worldGroup.position.set(x, y, z);
    this.worldGroup.visible = true;
    this.worldMode = mode;

    const isFaceOnly = mode === 'dont_move_face';
    this.bodyMesh.visible = !isFaceOnly;
    this.faceMesh.visible = isFaceOnly;
    this.bodyMesh.rotation.z = 0;
    this.bodyMesh.position.x = 0;
    this.auraLight.color.setHex(mode === 'rush' ? 0xff2228 : 0x99b8d8);
    this.auraLight.intensity = isFaceOnly ? 0.35 : 0.95;

    if (lookAtTarget) {
      this.worldGroup.lookAt(lookAtTarget.x, y, lookAtTarget.z);
    }
  }

  startWorldRush(targetVec3, speed = 10.5, onComplete = null) {
    this.worldGroup.visible = true;
    this.bodyMesh.visible = true;
    this.faceMesh.visible = false;
    this.worldMode = 'rush';
    this.rushTarget.copy(targetVec3);
    this.rushSpeed = speed;
    this.onRushComplete = onComplete;
    this.auraLight.color.setHex(0xff1e24);
    this.auraLight.intensity = 2.4;
  }

  /**
   * 55ms subliminal Exorcist-style single-frame horror flash!
   */
  triggerSubliminalFlash(durationMs = 65) {
    if (this.scareActive || !this.scareStage) return;
    this.scareStage.classList.remove('hidden');
    this.scareImgGrin.style.opacity = '0.88';
    this.scareImgScream.style.opacity = '0';
    this.scareImgGrin.style.transform = `scale(1.12) rotate(${(Math.random() - 0.5) * 6}deg)`;
    this.scareImgGrin.style.filter = 'contrast(1.85) brightness(1.15) saturate(0.4)';

    setTimeout(() => {
      if (!this.scareActive) {
        this.scareStage.classList.add('hidden');
      }
    }, durationMs);
  }

  /**
   * Full-screen photorealistic jump scare lunging straight at the player!
   */
  triggerCloseUpScare(duration = 0.95, intensity = 1.0) {
    this.scareActive = true;
    this.scareTimer = 0;
    this.scareDuration = duration;
    this.scareIntensity = intensity;
    if (this.scareStage) {
      this.scareStage.classList.remove('hidden');
    }
  }

  update(dt, elapsed) {
    // 1. Update Full-Screen Photorealistic Jump Scare Compositor
    if (this.scareActive && this.scareStage) {
      this.scareTimer += dt;
      const t = Math.min(1, this.scareTimer / this.scareDuration);

      // Explosive lunge curve: rockets from 0.72x to 1.48x in the first 0.11 seconds!
      const lunge = Math.min(1, this.scareTimer / 0.11);
      const scale = 0.72 + lunge * 0.74 + Math.sin(elapsed * 60) * 0.06;

      // Rapid erratic thrashing + flashbulb strobing between Grin & Scream!
      const showScream = this.scareTimer < 0.09 ? false : Math.floor(this.scareTimer * 22) % 3 !== 0;
      const rot = (Math.random() - 0.5) * 16 * this.scareIntensity;
      const tx = (Math.random() - 0.5) * 42 * this.scareIntensity;
      const ty = (Math.random() - 0.5) * 32 * this.scareIntensity;

      const strobeBright = Math.floor(this.scareTimer * 30) % 2 === 0 ? 1.55 : 0.95;
      const redShift = Math.floor(this.scareTimer * 18) % 2 === 0 ? 'sepia(0.35) hue-rotate(-35deg) saturate(2.4)' : 'saturate(0.75)';
      const transformStr = `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px) scale(${scale.toFixed(3)}) rotate(${rot.toFixed(1)}deg)`;
      const filterStr = `contrast(1.65) brightness(${strobeBright}) ${redShift}`;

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

    // 2. Update World-Space Photorealistic Entity
    if (!this.worldGroup.visible) return;

    // Always face camera cleanly on Y-axis so the photorealistic silhouette has zero paper-thin side artifact!
    this.worldGroup.lookAt(this.camera.position.x, this.worldGroup.position.y, this.camera.position.z);

    if (this.worldMode === 'idle_twitch' || this.worldMode === 'peephole_stalk') {
      // Uncanny Jacob's Ladder violent frame-skip twitching!
      if (Math.random() < dt * 9) {
        this.bodyMesh.rotation.z = (Math.random() - 0.5) * 0.22;
        this.bodyMesh.position.x = (Math.random() - 0.5) * 0.08;
      } else {
        this.bodyMesh.rotation.z *= 0.84;
        this.bodyMesh.position.x *= 0.84;
      }
      this.bodyMesh.position.y = 1.04 + Math.sin(elapsed * 2.1) * 0.02;
    } else if (this.worldMode === 'peek') {
      this.bodyMesh.rotation.z = 0.22 + (Math.random() < dt * 4 ? (Math.random() - 0.5) * 0.14 : 0);
    } else if (this.worldMode === 'dont_move_face') {
      // Hovering inches in front of your face, silently grinning & twitching as it listens!
      this.faceMesh.position.y = 1.63 + Math.sin(elapsed * 1.8) * 0.03;
      this.faceMesh.rotation.z = Math.sin(elapsed * 1.3) * 0.11 + (Math.random() < dt * 5 ? (Math.random() - 0.5) * 0.16 : 0);
      const pulseScale = 1 + Math.sin(elapsed * 3.4) * 0.04;
      this.faceMesh.scale.set(pulseScale, pulseScale, 1);
    } else if (this.worldMode === 'rush') {
      const pos = this.worldGroup.position;
      const dx = this.rushTarget.x - pos.x;
      const dz = this.rushTarget.z - pos.z;
      const dist = Math.hypot(dx, dz);

      this.bodyMesh.rotation.z = (Math.random() - 0.5) * 0.34;
      this.bodyMesh.position.x = (Math.random() - 0.5) * 0.14;
      this.bodyMesh.position.y = 1.04 + Math.abs(Math.sin(elapsed * 24)) * 0.12;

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
