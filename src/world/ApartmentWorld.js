import * as THREE from 'three';
import { createHorrorMaterials, loadKeyedEntityTexture } from './Textures.js';

/**
 * Upgraded Photorealistic PBR 3D Apartment 14B & Exterior 14th-Floor Corridor
 * Features Sobel normal/roughness mapped decaying wallpaper, hardwood & concrete,
 * baseboards & crown moldings, recessed 3D doorframes with brass hardware,
 * caged fluorescent fixtures, detailed multi-part furniture, rain-streaked storm
 * window with distant skyline glow, and floating 3D dust motes.
 */
export class ApartmentWorld {
  constructor(scene) {
    this.scene = scene;
    this.mats = createHorrorMaterials();

    this.colliders = [];
    this.interactables = [];

    this.flickerLights = [];
    this.vinylDisc = null;
    this.vinylLight = null;
    this.frontDoorPivot = null;
    this.frontDoorCollider = null;
    this.frontDoorOpen = false;
    this.bedroomClosetDoor = null;
    this.closetOpen = false;
    this.fuseBoxLight = null;
    this.elevatorLight = null;
    this.lightningLight = null;
    this.windowSilhouette = null;
    this.emergencyLights = [];
    this.pendantLamp = null;
    this.dustPoints = null;
    this.powerRestored = false;
    this.blackoutActive = false;

    this._buildEnvironment();
    this._buildLighting();
    this._buildPropsAndInteractables();
    this._buildDustParticles();
  }

  _addBox(w, h, d, x, y, z, mat, collide = true, id = null) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    this.scene.add(mesh);
    if (collide) {
      const col = {
        id,
        minX: x - w / 2,
        maxX: x + w / 2,
        minZ: z - d / 2,
        maxZ: z + d / 2,
        enabled: true
      };
      this.colliders.push(col);
      return { mesh, collider: col };
    }
    return { mesh, collider: null };
  }

  _addWall(x1, z1, x2, z2, mat, height = 3.2, thickness = 0.22, addTrim = true) {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const cx = (x1 + x2) / 2;
    const cz = (z1 + z2) / 2;
    const isHorizontal = Math.abs(dx) >= Math.abs(dz);
    const res = isHorizontal
      ? this._addBox(len, height, thickness, cx, height / 2, cz, mat, true)
      : this._addBox(thickness, height, len, cx, height / 2, cz, mat, true);

    // Architectural baseboards & crown moldings for authentic interior realism!
    if (addTrim && len > 0.45) {
      const trimMat = this.trimMat;
      if (isHorizontal) {
        this._addBox(len, 0.14, thickness + 0.05, cx, 0.07, cz, trimMat, false);
        this._addBox(len, 0.1, thickness + 0.06, cx, height - 0.05, cz, trimMat, false);
      } else {
        this._addBox(thickness + 0.05, 0.14, len, cx, 0.07, cz, trimMat, false);
        this._addBox(thickness + 0.06, 0.1, len, cx, height - 0.05, cz, trimMat, false);
      }
    }
    return res;
  }

  _addDoorFrame(cx, cz, width, isAlongX = true) {
    const h = 2.45;
    const frameDepth = 0.28;
    const jambW = 0.09;
    const mat = this.trimMat;
    if (isAlongX) {
      this._addBox(jambW, h, frameDepth, cx - width / 2, h / 2, cz, mat, false);
      this._addBox(jambW, h, frameDepth, cx + width / 2, h / 2, cz, mat, false);
      this._addBox(width + jambW * 2, 0.11, frameDepth + 0.03, cx, h + 0.04, cz, mat, false);
    } else {
      this._addBox(frameDepth, h, jambW, cx, h / 2, cz - width / 2, mat, false);
      this._addBox(frameDepth, h, jambW, cx, h / 2, cz + width / 2, mat, false);
      this._addBox(frameDepth + 0.03, 0.11, width + jambW * 2, cx, h + 0.04, cz, mat, false);
    }
  }

  _buildEnvironment() {
    this.trimMat = new THREE.MeshStandardMaterial({ color: 0x17110d, roughness: 0.72, metalness: 0.08 });
    const { wallMat, floorMat, concreteMat, extFloorMat, tileMat } = this.mats;

    const ceilingMat = new THREE.MeshStandardMaterial({
      color: 0x181716,
      roughness: 0.94
    });

    // Main apartment hardwood floor
    const aptFloor = new THREE.Mesh(new THREE.PlaneGeometry(11, 21), floorMat);
    aptFloor.rotation.x = -Math.PI / 2;
    aptFloor.position.set(0, 0, 6.2);
    aptFloor.receiveShadow = true;
    this.scene.add(aptFloor);

    // Exterior damp concrete hallway floor
    const extFloor = new THREE.Mesh(new THREE.PlaneGeometry(13, 4.4), extFloorMat);
    extFloor.rotation.x = -Math.PI / 2;
    extFloor.position.set(0, 0.01, -5.4);
    extFloor.receiveShadow = true;
    this.scene.add(extFloor);

    // Bathroom grimy tile floor
    const bathFloor = new THREE.Mesh(new THREE.PlaneGeometry(5.3, 3.2), tileMat);
    bathFloor.rotation.x = -Math.PI / 2;
    bathFloor.position.set(-1.85, 0.015, 9.6);
    bathFloor.receiveShadow = true;
    this.scene.add(bathFloor);

    // Ceiling + dark structural concrete ceiling beams in exterior hallway
    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(14, 24), ceilingMat);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(0, 3.2, 4.5);
    this.scene.add(ceiling);

    // Exposed rusted conduit pipes along exterior hallway ceiling (Evil Dead Rise industrial grit)
    const pipeMat = new THREE.MeshStandardMaterial({ color: 0x2c2926, roughness: 0.55, metalness: 0.72 });
    const pipe1 = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 11.8, 8), pipeMat);
    pipe1.rotation.z = Math.PI / 2;
    pipe1.position.set(0, 3.06, -6.5);
    this.scene.add(pipe1);
    const pipe2 = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 11.8, 8), pipeMat);
    pipe2.rotation.z = Math.PI / 2;
    pipe2.position.set(0, 3.02, -4.2);
    this.scene.add(pipe2);

    // ==================== APARTMENT 14B WALLS ====================
    this._addWall(-4.5, -3.5, -0.65, -3.5, wallMat);
    this._addWall(0.65, -3.5, 4.5, -3.5, wallMat);
    this._addBox(1.3, 0.75, 0.22, 0, 2.82, -3.5, wallMat, false);
    this._addDoorFrame(0, -3.5, 1.3, true);

    this._addWall(-4.5, -3.5, -4.5, 11.2, wallMat);
    this._addWall(4.5, -3.5, 4.5, 3.5, wallMat);

    // South Living Room partition (Kitchen & Interior Hallway doorways)
    this._addWall(-4.5, 3.5, -3.5, 3.5, wallMat);
    this._addWall(-1.9, 3.5, 1.2, 3.5, wallMat);
    this._addWall(2.9, 3.5, 4.5, 3.5, wallMat);
    this._addBox(1.6, 0.75, 0.22, -2.7, 2.82, 3.5, wallMat, false);
    this._addBox(1.7, 0.75, 0.22, 2.05, 2.82, 3.5, wallMat, false);
    this._addDoorFrame(-2.7, 3.5, 1.6, true);
    this._addDoorFrame(2.05, 3.5, 1.7, true);

    this._addWall(0.8, 3.5, 0.8, 8.0, wallMat);
    this._addWall(-4.5, 8.0, 0.8, 8.0, wallMat);
    this._addWall(3.6, 3.5, 3.6, 11.2, wallMat);

    // Bathroom partition
    this._addWall(0.8, 8.0, 0.8, 8.5, tileMat, 3.2, 0.22, false);
    this._addWall(0.8, 10.1, 0.8, 11.2, tileMat, 3.2, 0.22, false);
    this._addBox(0.22, 0.75, 1.6, 0.8, 2.82, 9.3, tileMat, false);
    this._addDoorFrame(0.8, 9.3, 1.6, false);

    const bathWest = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), tileMat);
    bathWest.rotation.y = Math.PI / 2;
    bathWest.position.set(-4.36, 1.6, 9.6);
    this.scene.add(bathWest);

    // Bedroom partition
    this._addWall(-4.5, 11.2, 1.4, 11.2, wallMat);
    this._addWall(3.0, 11.2, 4.5, 11.2, wallMat);
    this._addBox(1.6, 0.75, 0.22, 2.2, 2.82, 11.2, wallMat, false);
    this._addDoorFrame(2.2, 11.2, 1.6, true);

    this._addWall(-1.5, 11.2, -1.5, 16.0, wallMat);
    this._addWall(4.5, 11.2, 4.5, 16.0, wallMat);
    this._addWall(-1.5, 16.0, 4.5, 16.0, wallMat);

    // ==================== EXTERIOR 14TH-FLOOR CONCRETE CORRIDOR ====================
    this._addWall(-6.0, -7.2, 6.0, -7.2, concreteMat, 3.2, 0.24, true);
    this._addWall(-6.0, -7.2, -6.0, -3.5, concreteMat, 3.2, 0.24, true);
    this._addWall(6.0, -7.2, 6.0, -3.5, concreteMat, 3.2, 0.24, true);
    this._addWall(-6.0, -3.5, -4.5, -3.5, concreteMat, 3.2, 0.24, true);
    this._addWall(4.5, -3.5, 6.0, -3.5, concreteMat, 3.2, 0.24, true);

    // ==================== MOVABLE FRONT DOOR 14B WITH BRASS HARDWARE ====================
    this.frontDoorPivot = new THREE.Group();
    this.frontDoorPivot.position.set(-0.65, 0, -3.5);
    const doorMat = new THREE.MeshStandardMaterial({
      map: this.mats.doorTex,
      roughness: 0.65,
      metalness: 0.08
    });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xa8863d, roughness: 0.32, metalness: 0.85 });

    const doorMesh = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.42, 0.11), doorMat);
    doorMesh.position.set(0.65, 1.21, 0);
    doorMesh.castShadow = true;
    doorMesh.receiveShadow = true;
    this.frontDoorPivot.add(doorMesh);

    // 3D brass doorknob, deadbolt & peephole bezel
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 12), brassMat);
    knob.position.set(1.12, 1.05, 0.09);
    const deadbolt = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.04, 12), brassMat);
    deadbolt.rotation.x = Math.PI / 2;
    deadbolt.position.set(1.12, 1.22, 0.07);
    const peepBezel = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.14, 14), brassMat);
    peepBezel.rotation.x = Math.PI / 2;
    peepBezel.position.set(0.65, 1.56, 0);
    this.frontDoorPivot.add(knob, deadbolt, peepBezel);

    this.scene.add(this.frontDoorPivot);

    this.frontDoorCollider = {
      id: 'front_door',
      minX: -0.7,
      maxX: 0.7,
      minZ: -3.72,
      maxZ: -3.28,
      enabled: true
    };
    this.colliders.push(this.frontDoorCollider);

    // ==================== WALL WARNINGS, BLOOD & PORTRAITS ====================
    const addDecal = (tex, x, y, z, rotY, w = 2.0, h = 1.0) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.45, metalness: 0.15, depthWrite: false })
      );
      m.position.set(x, y, z);
      m.rotation.y = rotY;
      this.scene.add(m);
    };

    addDecal(this.mats.warningNotElena, 3.45, 1.75, 7.6, -Math.PI / 2, 2.4, 1.15);
    addDecal(this.mats.warningDontMove, -0.5, 1.7, 3.36, Math.PI, 2.1, 1.0);
    addDecal(this.mats.warningDontOpen, 2.0, 1.75, -3.36, 0, 2.0, 0.95);

    const addBloodFloor = (x, z, size = 1.6) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(size, size),
        new THREE.MeshStandardMaterial({
          map: this.mats.bloodPuddle,
          transparent: true,
          roughness: 0.16,
          metalness: 0.25,
          depthWrite: false
        })
      );
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, 0.025, z);
      this.scene.add(m);
    };
    addBloodFloor(0.1, -4.4, 2.3);
    addBloodFloor(-2.8, 5.2, 1.6);
    addBloodFloor(2.2, 8.8, 1.5);
    addBloodFloor(3.7, -6.2, 2.4);

    // Framed glass-covered portraits
    const addPortrait = (x, y, z, rotY, tilt = 0.08) => {
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(0.66, 0.82, 0.05),
        new THREE.MeshStandardMaterial({ color: 0x1a120c, roughness: 0.65, metalness: 0.1 })
      );
      const art = new THREE.Mesh(
        new THREE.PlaneGeometry(0.54, 0.7),
        new THREE.MeshStandardMaterial({ map: this.mats.portraitTex, roughness: 0.22, metalness: 0.15 })
      );
      art.position.z = 0.03;
      frame.add(art);
      frame.position.set(x, y, z);
      frame.rotation.y = rotY;
      frame.rotation.z = tilt;
      this.scene.add(frame);
    };
    addPortrait(0.95, 1.72, 5.2, Math.PI / 2, 0.16);
    addPortrait(0.95, 1.72, 6.7, Math.PI / 2, -0.09);
    addPortrait(3.45, 1.75, 5.8, -Math.PI / 2, 0.12);
  }

  _buildLighting() {
    // Balanced moody ambient light so decaying wallpaper, doors & props stay clearly legible
    const ambient = new THREE.AmbientLight(0x2b364a, 0.92);
    this.scene.add(ambient);

    // Hemisphere bounce so ceiling & floor have realistic moody separation
    const hemi = new THREE.HemisphereLight(0x455873, 0x2a221c, 0.72);
    this.scene.add(hemi);

    const fixtureMetal = new THREE.MeshStandardMaterial({ color: 0x26282a, roughness: 0.5, metalness: 0.8 });

    const addFluorescentFixture = (x, y, z, color, intensity, distance, flickerRate = 0.25, rotateY = 0) => {
      const light = new THREE.PointLight(color, intensity, distance, 1.75);
      light.position.set(x, y - 0.14, z);
      this.scene.add(light);

      const group = new THREE.Group();
      group.position.set(x, y + 0.12, z);
      group.rotation.y = rotateY;
      const housing = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.08, 0.2), fixtureMetal);
      const tube = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.025, 1.05, 8),
        new THREE.MeshBasicMaterial({ color })
      );
      tube.rotation.z = Math.PI / 2;
      tube.position.y = -0.055;
      group.add(housing, tube);
      this.scene.add(group);

      const entry = { light, bulb: tube, baseIntensity: intensity, flickerRate, phase: Math.random() * 100 };
      this.flickerLights.push(entry);
      return entry;
    };

    // Living Room swaying vintage pendant lamp
    const pendantGroup = new THREE.Group();
    pendantGroup.position.set(-0.2, 3.2, -0.2);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.65, 6), fixtureMetal);
    cord.position.y = -0.32;
    const shade = new THREE.Mesh(
      new THREE.ConeGeometry(0.24, 0.18, 16, 1, true),
      new THREE.MeshStandardMaterial({ color: 0x241d17, roughness: 0.7, side: THREE.DoubleSide })
    );
    shade.position.y = -0.68;
    const bulbMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xffb870 })
    );
    bulbMesh.position.y = -0.74;
    const livLight = new THREE.PointLight(0xffad66, 3.6, 13.5, 1.45);
    livLight.position.y = -0.82;
    pendantGroup.add(cord, shade, bulbMesh, livLight);
    this.scene.add(pendantGroup);
    this.pendantLamp = pendantGroup;
    this.flickerLights.push({ light: livLight, bulb: bulbMesh, baseIntensity: 3.6, flickerRate: 0.12, phase: 1.2 });

    // Exterior corridor sickly green-yellow flickering fluorescent (iconic Evil Dead Rise peephole light!)
    addFluorescentFixture(0, 3.04, -5.5, 0xc8ffd6, 4.6, 14.5, 0.42, 0);
    // Kitchen dim sickly overhead fluorescent so Breaker Panel & counter are readable
    addFluorescentFixture(-2.2, 3.04, 5.8, 0xffe4b8, 2.8, 10.5, 0.24, 0);
    // Interior narrow hallway ominous warm-amber tube
    addFluorescentFixture(2.2, 3.04, 7.2, 0xff8058, 3.2, 12.0, 0.3, Math.PI / 2);
    // Bathroom cold clinical tube
    addFluorescentFixture(-1.8, 3.04, 9.6, 0xa8e8ff, 3.6, 10.5, 0.36, 0);
    // Bedroom dim moonlight/bedside fixture
    addFluorescentFixture(1.5, 3.04, 13.5, 0xa6b8f0, 2.8, 11.5, 0.18, 0);

    // Emergency crimson strobes
    const em1 = new THREE.PointLight(0xff141c, 0, 13, 1.5);
    em1.position.set(0, 2.9, 0.5);
    this.scene.add(em1);
    const em2 = new THREE.PointLight(0xff141c, 0, 13, 1.5);
    em2.position.set(2.2, 2.9, 10.0);
    this.scene.add(em2);
    this.emergencyLights.push(em1, em2);

    // Storm Lightning Flash outside West window
    this.lightningLight = new THREE.PointLight(0xcde6ff, 0, 24, 1.15);
    this.lightningLight.position.set(-5.6, 2.1, 0.0);
    this.scene.add(this.lightningLight);
  }

  _buildPropsAndInteractables() {
    const darkWood = new THREE.MeshStandardMaterial({ color: 0x241710, roughness: 0.72, metalness: 0.08 });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x3b4046, roughness: 0.38, metalness: 0.8 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0x9c7c38, roughness: 0.35, metalness: 0.82 });
    const fabricMat = new THREE.MeshStandardMaterial({ color: 0x241d22, roughness: 0.94 });
    const cushionMat = new THREE.MeshStandardMaterial({ color: 0x2d242a, roughness: 0.92 });

    // ---------- 1. LIVING ROOM STORM WINDOW (Rain Glass + Photorealistic Silhouette!) ----------
    const winFrame = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 2.0, 2.5),
      darkWood
    );
    winFrame.position.set(-4.42, 1.7, 0);
    this.scene.add(winFrame);

    // Cross muntin bars
    this._addBox(0.24, 0.06, 2.3, -4.4, 1.7, 0, darkWood, false);
    this._addBox(0.24, 1.85, 0.06, -4.4, 1.7, 0, darkWood, false);

    const glassPane = new THREE.Mesh(
      new THREE.PlaneGeometry(2.25, 1.75),
      new THREE.MeshBasicMaterial({ map: this.mats.rainWindow })
    );
    glassPane.rotation.y = Math.PI / 2;
    glassPane.position.set(-4.3, 1.7, 0);
    this.scene.add(glassPane);

    // Photorealistic keyed silhouette standing outside the storm window during lightning!
    const silTex = loadKeyedEntityTexture('./assets/entity_standing.jpg', true);
    this.windowSilhouette = new THREE.Mesh(
      new THREE.PlaneGeometry(1.05, 1.85),
      new THREE.MeshBasicMaterial({ map: silTex, transparent: true, opacity: 0.92, depthWrite: false })
    );
    this.windowSilhouette.rotation.y = Math.PI / 2;
    this.windowSilhouette.position.set(-4.26, 1.55, 0.1);
    this.windowSilhouette.visible = false;
    this.scene.add(this.windowSilhouette);

    // ---------- 2. DETAILED CURSED VINYL CONSOLE & TURNTABLE ----------
    this._addBox(1.25, 0.08, 0.62, 3.6, 0.78, 0.4, darkWood, true);
    // Four tapered console legs
    [[-0.54, -0.24], [0.54, -0.24], [-0.54, 0.24], [0.54, 0.24]].forEach(([lx, lz]) => {
      this._addBox(0.06, 0.76, 0.06, 3.6 + lx, 0.38, 0.4 + lz, darkWood, false);
    });
    const playerBase = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.11, 0.48), new THREE.MeshStandardMaterial({ color: 0x16100e, roughness: 0.55 }));
    playerBase.position.set(3.6, 0.87, 0.4);
    this.scene.add(playerBase);

    this.vinylDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.19, 0.19, 0.016, 28),
      new THREE.MeshStandardMaterial({ color: 0x08080a, roughness: 0.18, metalness: 0.6 })
    );
    const label = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 0.02, 16),
      new THREE.MeshBasicMaterial({ color: 0xbb141c })
    );
    this.vinylDisc.add(label);
    this.vinylDisc.position.set(3.6, 0.94, 0.4);
    this.scene.add(this.vinylDisc);

    // Metallic tonearm
    const tonearm = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.24, 6), brassMat);
    tonearm.rotation.z = Math.PI / 2;
    tonearm.rotation.y = 0.4;
    tonearm.position.set(3.74, 0.96, 0.28);
    this.scene.add(tonearm);

    this.vinylLight = new THREE.PointLight(0xff1e27, 0.9, 4.2);
    this.vinylLight.position.set(3.6, 1.18, 0.4);
    this.scene.add(this.vinylLight);

    // ---------- 3. MULTI-PART LIVING ROOM SOFA & COFFEE TABLE ----------
    // Base frame + backrest + armrests + 3 seat cushions
    this._addBox(0.95, 0.36, 2.35, -2.55, 0.22, 0.6, fabricMat, true);
    this._addBox(0.24, 0.72, 2.35, -2.92, 0.62, 0.6, fabricMat, false);
    this._addBox(0.95, 0.56, 0.2, -2.55, 0.45, -0.5, fabricMat, false);
    this._addBox(0.95, 0.56, 0.2, -2.55, 0.45, 1.7, fabricMat, false);
    [-0.65, 0, 0.65].forEach((oz) => {
      this._addBox(0.72, 0.14, 0.62, -2.44, 0.46, 0.6 + oz, cushionMat, false);
    });
    // Coffee table with legs
    this._addBox(0.76, 0.06, 1.38, -1.0, 0.42, 0.6, darkWood, true);
    [[-0.32, -0.6], [0.32, -0.6], [-0.32, 0.6], [0.32, 0.6]].forEach(([lx, lz]) => {
      this._addBox(0.05, 0.4, 0.05, -1.0 + lx, 0.2, 0.6 + lz, darkWood, false);
    });

    // ---------- 4. KITCHEN COUNTERS & INDUSTRIAL BREAKER PANEL ----------
    this._addBox(0.78, 0.9, 3.25, -4.0, 0.45, 5.8, darkWood, true);
    this._addBox(0.82, 0.06, 3.3, -4.0, 0.92, 5.8, new THREE.MeshStandardMaterial({ color: 0x323434, roughness: 0.45, metalness: 0.2 }), false);

    // Industrial Breaker Panel with conduit pipe & LED status bar
    const fuseBoxMesh = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.88, 0.18), metalMat);
    fuseBoxMesh.position.set(-2.0, 1.55, 7.8);
    this.scene.add(fuseBoxMesh);
    const conduit = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.3, 8), metalMat);
    conduit.position.set(-2.0, 2.6, 7.82);
    this.scene.add(conduit);

    this.fuseBoxLight = new THREE.PointLight(0xff2222, 1.3, 3.5);
    this.fuseBoxLight.position.set(-2.0, 1.65, 7.5);
    this.scene.add(this.fuseBoxLight);

    // ---------- 5. BATHROOM CRACKED MIRROR, VANITY & BLOOD TUB ----------
    const mirrorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.18, 1.08), darkWood);
    mirrorFrame.position.set(-4.34, 1.72, 9.5);
    this.scene.add(mirrorFrame);

    const mirrorGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, 1.04),
      new THREE.MeshStandardMaterial({ map: this.mats.mirrorTex, roughness: 0.12, metalness: 0.85 })
    );
    mirrorGlass.rotation.y = Math.PI / 2;
    mirrorGlass.position.set(-4.29, 1.72, 9.5);
    this.scene.add(mirrorGlass);

    this._addBox(0.65, 0.86, 1.12, -4.05, 0.43, 9.5, darkWood, true);
    const faucet = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.18, 8), metalMat);
    faucet.position.set(-4.22, 0.94, 9.5);
    this.scene.add(faucet);

    const ceramicMat = new THREE.MeshStandardMaterial({ color: 0x525755, roughness: 0.35, metalness: 0.12 });
    this._addBox(1.88, 0.62, 0.92, -1.6, 0.31, 10.65, ceramicMat, true);
    const bathWater = new THREE.Mesh(
      new THREE.PlaneGeometry(1.68, 0.72),
      new THREE.MeshStandardMaterial({ color: 0x3d0407, roughness: 0.08, metalness: 0.4 })
    );
    bathWater.rotation.x = -Math.PI / 2;
    bathWater.position.set(-1.6, 0.63, 10.65);
    this.scene.add(bathWater);

    // ---------- 6. ELENA'S BEDROOM (Headboard, Mattress, Pillows, Closet, Fire Escape) ----------
    this._addBox(1.75, 0.48, 2.25, 0.2, 0.24, 13.8, fabricMat, true);
    this._addBox(1.82, 1.08, 0.1, 0.2, 0.56, 14.95, darkWood, false); // headboard
    this._addBox(0.62, 0.14, 0.38, -0.18, 0.54, 14.62, new THREE.MeshStandardMaterial({ color: 0x544f4b, roughness: 0.95 }), false);
    this._addBox(0.62, 0.14, 0.38, 0.55, 0.54, 14.62, new THREE.MeshStandardMaterial({ color: 0x4d4845, roughness: 0.95 }), false);

    this._addBox(0.62, 0.64, 0.62, -0.95, 0.32, 14.5, darkWood, true);

    this._addBox(0.75, 2.38, 1.48, 4.08, 1.19, 13.5, darkWood, true);
    this.bedroomClosetDoor = new THREE.Group();
    this.bedroomClosetDoor.position.set(3.7, 0, 12.8);
    const cDoor = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.28, 1.36), darkWood);
    cDoor.position.set(0, 1.15, 0.68);
    const cKnob = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), brassMat);
    cKnob.position.set(-0.06, 1.1, 1.2);
    this.bedroomClosetDoor.add(cDoor, cKnob);
    this.scene.add(this.bedroomClosetDoor);

    // Fire Escape Window
    const fireEscapeMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.65, 1.95, 0.18),
      new THREE.MeshStandardMaterial({ map: this.mats.rainWindow, roughness: 0.25 })
    );
    fireEscapeMesh.position.set(1.8, 1.55, 15.86);
    this.scene.add(fireEscapeMesh);

    // ---------- 7. EXTERIOR CORRIDOR RUSTED BRASS ELEVATOR ----------
    const elevFrame = new THREE.Mesh(new THREE.BoxGeometry(2.15, 2.65, 0.22), new THREE.MeshStandardMaterial({ color: 0x2a1a14, roughness: 0.6, metalness: 0.5 }));
    elevFrame.position.set(3.8, 1.32, -7.08);
    this.scene.add(elevFrame);
    const elevDoors = new THREE.Mesh(
      new THREE.BoxGeometry(1.82, 2.45, 0.16),
      new THREE.MeshStandardMaterial({ color: 0x6b4f26, roughness: 0.38, metalness: 0.78 })
    );
    elevDoors.position.set(3.8, 1.22, -7.02);
    this.scene.add(elevDoors);

    // Crimson glowing floor indicator above elevator
    const floorSign = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.18, 0.08),
      new THREE.MeshBasicMaterial({ color: 0xff2228 })
    );
    floorSign.position.set(3.8, 2.75, -7.0);
    this.scene.add(floorSign);

    this.elevatorLight = new THREE.PointLight(0xff1e24, 1.2, 6.5);
    this.elevatorLight.position.set(3.8, 2.65, -6.4);
    this.scene.add(this.elevatorLight);

    // ---------- 8. COLLECTIBLE FUSES & TOTEM POLAROIDS ----------
    const createFuseMesh = (x, y, z) => {
      const g = new THREE.Group();
      const cyl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.048, 0.048, 0.22, 12),
        new THREE.MeshStandardMaterial({ color: 0xe6be54, emissive: 0x8a5800, emissiveIntensity: 0.9, metalness: 0.85, roughness: 0.25 })
      );
      cyl.rotation.z = Math.PI / 2;
      g.add(cyl);
      const glow = new THREE.PointLight(0xffcc55, 0.75, 2.4);
      g.add(glow);
      g.position.set(x, y, z);
      this.scene.add(g);
      return g;
    };

    const createPolaroidMesh = (x, y, z) => {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.012, 0.26),
        new THREE.MeshStandardMaterial({ color: 0xefe7d8, emissive: 0x425b80, emissiveIntensity: 0.75 })
      );
      m.position.set(x, y, z);
      m.rotation.y = Math.random() * 0.8;
      this.scene.add(m);
      return m;
    };

    const fuse1 = createFuseMesh(-3.85, 0.99, 5.5);
    const fuse2 = createFuseMesh(-3.95, 0.91, 9.1);
    const fuse3 = createFuseMesh(-0.95, 0.69, 14.5);

    const pol1 = createPolaroidMesh(-0.95, 0.46, 0.65);
    const pol2 = createPolaroidMesh(-1.55, 0.65, 10.22);
    const pol3 = createPolaroidMesh(0.25, 0.5, 13.0);

    this.interactables.push(
      { id: 'peephole', label: 'LOOK THROUGH PEEPHOLE (DOOR 14B)', pos: new THREE.Vector3(0, 1.55, -3.35), radius: 2.15, active: true, mesh: null },
      { id: 'vinyl', label: 'INSPECT CURSED VINYL RECORD', pos: new THREE.Vector3(3.6, 0.95, 0.4), radius: 2.15, active: true, mesh: this.vinylDisc },
      { id: 'mirror', label: 'LOOK IN CRACKED MIRROR', pos: new THREE.Vector3(-4.1, 1.65, 9.5), radius: 2.25, active: true, mesh: mirrorGlass },
      { id: 'fuse_box', label: 'INSPECT BREAKER PANEL', pos: new THREE.Vector3(-2.0, 1.55, 7.65), radius: 2.25, active: true, mesh: fuseBoxMesh },
      { id: 'closet_bedroom', label: 'OPEN ELENA\'S CLOSET', pos: new THREE.Vector3(3.55, 1.4, 13.5), radius: 2.25, active: true, mesh: this.bedroomClosetDoor },
      { id: 'fire_escape', label: 'FORCE FIRE ESCAPE WINDOW', pos: new THREE.Vector3(1.8, 1.5, 15.6), radius: 2.35, active: false, mesh: fireEscapeMesh },
      { id: 'elevator', label: 'ENTER ELEVATOR (FLOOR 14)', pos: new THREE.Vector3(3.8, 1.4, -6.8), radius: 2.35, active: false, mesh: elevDoors },
      { id: 'fuse_1', label: 'TAKE BREAKER FUSE #1', pos: fuse1.position.clone(), radius: 1.95, active: true, mesh: fuse1 },
      { id: 'fuse_2', label: 'TAKE BREAKER FUSE #2', pos: fuse2.position.clone(), radius: 1.95, active: true, mesh: fuse2 },
      { id: 'fuse_3', label: 'TAKE BREAKER FUSE #3', pos: fuse3.position.clone(), radius: 1.95, active: true, mesh: fuse3 },
      { id: 'polaroid_1', label: 'INSPECT TOTEM POLAROID #1', pos: pol1.position.clone(), radius: 1.95, active: true, mesh: pol1 },
      { id: 'polaroid_2', label: 'INSPECT TOTEM POLAROID #2', pos: pol2.position.clone(), radius: 1.95, active: true, mesh: pol2 },
      { id: 'polaroid_3', label: 'INSPECT TOTEM POLAROID #3', pos: pol3.position.clone(), radius: 1.95, active: true, mesh: pol3 }
    );
  }

  _buildDustParticles() {
    const count = 260;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 11;
      positions[i * 3 + 1] = 0.25 + Math.random() * 2.8;
      positions[i * 3 + 2] = -6.8 + Math.random() * 22.5;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xd8d2c8,
      size: 0.028,
      transparent: true,
      opacity: 0.34,
      depthWrite: false
    });
    this.dustPoints = new THREE.Points(geo, mat);
    this.scene.add(this.dustPoints);
  }

  getInteractable(id) {
    return this.interactables.find((i) => i.id === id);
  }

  setFrontDoorOpen(open) {
    this.frontDoorOpen = open;
    this.frontDoorCollider.enabled = !open;
  }

  setBedroomClosetOpen(open) {
    this.closetOpen = open;
  }

  setPowerRestored(restored) {
    this.powerRestored = restored;
    if (restored) {
      this.fuseBoxLight.color.setHex(0x28ff74);
      this.elevatorLight.color.setHex(0xff3838);
      this.elevatorLight.intensity = 3.2;
    }
  }

  setBlackout(active) {
    this.blackoutActive = active;
  }

  triggerLightningFlash(showWindowFigure = false) {
    this.lightningLight.intensity = 18;
    this.windowSilhouette.visible = showWindowFigure;
  }

  resolveCollision(pos, radius = 0.35) {
    for (const c of this.colliders) {
      if (!c.enabled) continue;
      const closestX = Math.max(c.minX, Math.min(pos.x, c.maxX));
      const closestZ = Math.max(c.minZ, Math.min(pos.z, c.maxZ));
      const dx = pos.x - closestX;
      const dz = pos.z - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq) || 0.0001;
        const overlap = radius - dist;
        pos.x += (dx / dist) * overlap;
        pos.z += (dz / dist) * overlap;
      }
    }
  }

  update(dt, elapsed, tension01 = 0, vinylSpinning = false) {
    // Slowly sway living room pendant lamp (pure P.T. / Evil Dead dread!)
    if (this.pendantLamp) {
      this.pendantLamp.rotation.z = Math.sin(elapsed * 1.1) * (0.045 + tension01 * 0.07);
      this.pendantLamp.rotation.x = Math.cos(elapsed * 0.85) * 0.03;
    }

    // Drift dust motes & scroll rain streaks down storm window
    if (this.dustPoints) {
      this.dustPoints.position.y = Math.sin(elapsed * 0.35) * 0.08;
    }
    if (this.mats.rainWindow) {
      this.mats.rainWindow.offset.y = (elapsed * 0.42) % 1;
    }

    if (vinylSpinning && this.vinylDisc) {
      this.vinylDisc.rotation.y -= dt * 3.5;
      this.vinylLight.intensity = 0.9 + Math.sin(elapsed * 8) * 0.3;
    } else if (this.vinylLight) {
      this.vinylLight.intensity = 0.1;
    }

    const targetDoorAngle = this.frontDoorOpen ? -Math.PI * 0.58 : 0;
    this.frontDoorPivot.rotation.y += (targetDoorAngle - this.frontDoorPivot.rotation.y) * Math.min(1, dt * 6);

    const targetClosetAngle = this.closetOpen ? Math.PI * 0.65 : 0;
    this.bedroomClosetDoor.rotation.y += (targetClosetAngle - this.bedroomClosetDoor.rotation.y) * Math.min(1, dt * 10);

    if (this.lightningLight.intensity > 0.05) {
      this.lightningLight.intensity *= Math.pow(0.015, dt);
      if (this.lightningLight.intensity < 0.8) {
        this.windowSilhouette.visible = false;
      }
    } else {
      this.lightningLight.intensity = 0;
      this.windowSilhouette.visible = false;
    }

    for (const f of this.flickerLights) {
      if (this.blackoutActive) {
        f.light.intensity = 0;
        f.bulb.visible = false;
        continue;
      }
      f.bulb.visible = true;
      const chaos = f.flickerRate + tension01 * 0.45;
      const wave = Math.sin(elapsed * 18 + f.phase) * Math.sin(elapsed * 43 + f.phase * 2);
      if (Math.random() < chaos * dt * 8 || wave > 0.86) {
        f.light.intensity = f.baseIntensity * (0.04 + Math.random() * 0.32);
      } else {
        f.light.intensity = f.baseIntensity * (0.88 + Math.sin(elapsed * 6 + f.phase) * 0.12);
      }
    }

    const emIntensity = this.powerRestored
      ? Math.max(0, Math.sin(elapsed * 5.5)) * 2.5
      : tension01 > 0.65
      ? Math.max(0, Math.sin(elapsed * 9)) * 1.5
      : 0;
    for (const em of this.emergencyLights) {
      em.intensity = emIntensity;
    }
  }
}
