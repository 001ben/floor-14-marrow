import * as THREE from 'three';

function makeCanvasTexture(width, height, drawFn, repeatX = 1, repeatY = 1) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  drawFn(ctx, width, height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates a real tangent-space Normal Map + Roughness Map from any loaded diffuse image
 * using a fast Sobel gradient filter on an offscreen canvas.
 */
function buildNormalAndRoughnessFromImage(img, strength = 2.6, repeatX = 1, repeatY = 1) {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0, size, size);
  const src = ctx.getImageData(0, 0, size, size).data;

  // Height luminance buffer
  const lum = new Float32Array(size * size);
  for (let i = 0; i < size * size; i++) {
    const o = i * 4;
    lum[i] = (src[o] * 0.299 + src[o + 1] * 0.587 + src[o + 2] * 0.114) / 255;
  }

  // Normal map canvas
  const nCanvas = document.createElement('canvas');
  nCanvas.width = size;
  nCanvas.height = size;
  const nCtx = nCanvas.getContext('2d');
  const nImg = nCtx.createImageData(size, size);
  const nd = nImg.data;

  // Roughness map canvas (darker cracks = wetter/glossier or rougher depending on surface)
  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d');
  const rImg = rCtx.createImageData(size, size);
  const rd = rImg.data;

  const sample = (x, y) => lum[((y + size) % size) * size + ((x + size) % size)];

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dX = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dY = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dZ = 1.0;
      const invLen = 1 / Math.sqrt(dX * dX + dY * dY + dZ * dZ);

      const idx = (y * size + x) * 4;
      nd[idx] = Math.round((-dX * invLen * 0.5 + 0.5) * 255);
      nd[idx + 1] = Math.round((-dY * invLen * 0.5 + 0.5) * 255);
      nd[idx + 2] = Math.round((dZ * invLen * 0.5 + 0.5) * 255);
      nd[idx + 3] = 255;

      // Roughness variation: damp dark spots slightly glossier, dry lighter patches rougher
      const roughVal = Math.round(135 + lum[y * size + x] * 110);
      rd[idx] = roughVal;
      rd[idx + 1] = roughVal;
      rd[idx + 2] = roughVal;
      rd[idx + 3] = 255;
    }
  }

  nCtx.putImageData(nImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const normalMap = new THREE.CanvasTexture(nCanvas);
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(repeatX, repeatY);

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(repeatX, repeatY);

  return { normalMap, roughnessMap };
}

/**
 * Loads a photorealistic PBR diffuse texture and asynchronously populates
 * matching Sobel normal & roughness maps onto the target material.
 */
function loadPBRTextureSet(url, repeatX, repeatY, normalStrength, onMapsReady) {
  const loader = new THREE.TextureLoader();
  const map = loader.load(url, (loadedTex) => {
    loadedTex.wrapS = THREE.RepeatWrapping;
    loadedTex.wrapT = THREE.RepeatWrapping;
    loadedTex.repeat.set(repeatX, repeatY);
    loadedTex.anisotropy = 8;
    loadedTex.colorSpace = THREE.SRGBColorSpace;
    loadedTex.needsUpdate = true;

    if (loadedTex.image && onMapsReady) {
      const { normalMap, roughnessMap } = buildNormalAndRoughnessFromImage(
        loadedTex.image,
        normalStrength,
        repeatX,
        repeatY
      );
      normalMap.anisotropy = 8;
      roughnessMap.anisotropy = 8;
      onMapsReady(normalMap, roughnessMap);
    }
  });
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeatX, repeatY);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

/**
 * Loads a dark-background photorealistic entity image and generates a smooth
 * luma-keyed RGBA CanvasTexture so the figure blends seamlessly into 3D darkness
 * with ZERO visible rectangular card borders!
 */
export function loadKeyedEntityTexture(url, edgeFeather = true) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 512, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const w = Math.min(768, img.naturalWidth || 512);
    const h = Math.min(1024, img.naturalHeight || 512);
    canvas.width = w;
    canvas.height = h;
    ctx.drawImage(img, 0, 0, w, h);

    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;

    for (let y = 0; y < h; y++) {
      const ny = (y / h) * 2 - 1;
      for (let x = 0; x < w; x++) {
        const nx = (x / w) * 2 - 1;
        const idx = (y * w + x) * 4;
        const r = d[idx];
        const g = d[idx + 1];
        const b = d[idx + 2];
        const maxC = Math.max(r, g, b);
        const luma = r * 0.299 + g * 0.587 + b * 0.114;

        // Smooth luma-key: pure black background becomes transparent, dark robes stay solid
        let alpha = Math.max(0, Math.min(1, (Math.max(maxC, luma) - 10) / 36));

        // Soft elliptical vignette feather on outer 14% borders to eliminate any faint top haze
        if (edgeFeather) {
          const edgeX = 1 - Math.max(0, (Math.abs(nx) - 0.72) / 0.28);
          const edgeTop = 1 - Math.max(0, (-ny - 0.72) / 0.28);
          const edgeBot = 1 - Math.max(0, (ny - 0.88) / 0.12);
          alpha *= Math.max(0, edgeX) * Math.max(0, edgeTop) * Math.max(0, edgeBot);
        }

        d[idx + 3] = Math.round(alpha * 255);
      }
    }

    ctx.putImageData(imgData, 0, 0);
    tex.needsUpdate = true;
  };
  img.src = url;
  return tex;
}

export function createHorrorMaterials() {
  // 1. Photorealistic Peeling Apartment Wallpaper (with generated Normal & Roughness maps!)
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0xc8c0b4,
    roughness: 0.9,
    metalness: 0.04,
    normalScale: new THREE.Vector2(1.35, 1.35)
  });
  wallMat.map = loadPBRTextureSet('./assets/tex_wallpaper.jpg', 2.4, 1.0, 2.8, (n, r) => {
    wallMat.normalMap = n;
    wallMat.roughnessMap = r;
    wallMat.needsUpdate = true;
  });

  // 2. Photorealistic Aged Dark Hardwood Floor
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0xbcb2a6,
    roughness: 0.78,
    metalness: 0.08,
    normalScale: new THREE.Vector2(1.4, 1.4)
  });
  floorMat.map = loadPBRTextureSet('./assets/tex_wood_floor.jpg', 4.5, 7.5, 3.0, (n, r) => {
    floorMat.normalMap = n;
    floorMat.roughnessMap = r;
    floorMat.needsUpdate = true;
  });

  // 3. Photorealistic Grim Concrete Corridor Wall
  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0xbec4be,
    roughness: 0.92,
    metalness: 0.06,
    normalScale: new THREE.Vector2(1.5, 1.5)
  });
  concreteMat.map = loadPBRTextureSet('./assets/tex_concrete.jpg', 3.0, 1.0, 3.2, (n, r) => {
    concreteMat.normalMap = n;
    concreteMat.roughnessMap = r;
    concreteMat.needsUpdate = true;
  });

  // 4. Exterior wet concrete floor (glossier damp reflections)
  const extFloorMat = new THREE.MeshStandardMaterial({
    color: 0x9aa29c,
    roughness: 0.55,
    metalness: 0.14,
    normalScale: new THREE.Vector2(1.1, 1.1)
  });
  extFloorMat.map = loadPBRTextureSet('./assets/tex_concrete.jpg', 4.0, 2.0, 2.4, (n, r) => {
    extFloorMat.normalMap = n;
    extFloorMat.roughnessMap = r;
    extFloorMat.needsUpdate = true;
  });

  // 5. Grimy Bathroom Tile with damp specular sheen
  const tileTex = makeCanvasTexture(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#181e1c';
      ctx.fillRect(0, 0, w, h);
      const step = 64;
      for (let y = 0; y < h; y += step) {
        for (let x = 0; x < w; x += step) {
          const tint = 46 + Math.floor(Math.random() * 18);
          ctx.fillStyle = `rgb(${tint}, ${tint + 10}, ${tint + 8})`;
          ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
          // Subtle inner glaze gradient
          ctx.fillStyle = 'rgba(255,255,255,0.03)';
          ctx.fillRect(x + 4, y + 4, step - 8, 8);
        }
      }
      for (let i = 0; i < 42; i++) {
        ctx.fillStyle = i % 5 === 0 ? 'rgba(95, 8, 10, 0.38)' : 'rgba(8, 12, 10, 0.45)';
        ctx.beginPath();
        ctx.arc(Math.random() * w, Math.random() * h, 8 + Math.random() * 28, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    3,
    2
  );
  const tileMat = new THREE.MeshStandardMaterial({
    map: tileTex,
    roughness: 0.42,
    metalness: 0.14
  });

  // 6. Blood-scrawled wall warnings
  const makeWallWarning = (textLines) =>
    makeCanvasTexture(
      512,
      256,
      (ctx, w, h) => {
        ctx.clearRect(0, 0, w, h);
        const grad = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w * 0.48);
        grad.addColorStop(0, 'rgba(90, 4, 8, 0.52)');
        grad.addColorStop(1, 'rgba(30, 0, 0, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);

        ctx.fillStyle = '#7e070c';
        ctx.font = 'bold 42px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        textLines.forEach((line, idx) => {
          const y = h / 2 + (idx - (textLines.length - 1) / 2) * 54;
          ctx.fillText(line, w / 2 + (Math.random() - 0.5) * 6, y);
          for (let d = 0; d < 16; d++) {
            const dx = w * 0.16 + Math.random() * w * 0.68;
            const len = 18 + Math.random() * 72;
            ctx.fillStyle = 'rgba(110, 6, 10, 0.72)';
            ctx.fillRect(dx, y + 12, 1.8 + Math.random() * 2.5, len);
          }
          ctx.fillStyle = '#7e070c';
        });
      },
      1,
      1
    );

  // 7. Cracked Bathroom Mirror
  const mirrorTex = makeCanvasTexture(
    512,
    512,
    (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#2a353b');
      grad.addColorStop(0.45, '#5b6c74');
      grad.addColorStop(1, '#182024');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      for (let i = 0; i < 24; i++) {
        ctx.fillStyle = 'rgba(170, 195, 200, 0.09)';
        ctx.beginPath();
        ctx.arc(Math.random() * w, Math.random() * h, 24 + Math.random() * 64, 0, Math.PI * 2);
        ctx.fill();
      }
      // Faint ghostly handprint on foggy glass!
      ctx.fillStyle = 'rgba(18, 22, 24, 0.45)';
      ctx.beginPath();
      ctx.ellipse(w * 0.34, h * 0.62, 24, 30, -0.2, 0, Math.PI * 2);
      ctx.fill();

      const cx = w * 0.72;
      const cy = h * 0.3;
      ctx.strokeStyle = 'rgba(10, 14, 18, 0.9)';
      ctx.lineWidth = 2.2;
      for (let a = 0; a < 12; a++) {
        const ang = (a / 12) * Math.PI * 2 + Math.random() * 0.25;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(ang) * 280, cy + Math.sin(ang) * 280);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(225, 240, 245, 0.5)';
      ctx.lineWidth = 1;
      for (let r = 24; r < 155; r += 32) {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
      }
    },
    1,
    1
  );

  // 8. Scratched-out family portrait
  const portraitTex = makeCanvasTexture(
    256,
    320,
    (ctx, w, h) => {
      ctx.fillStyle = '#141110';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#382f27';
      ctx.beginPath();
      ctx.ellipse(w / 2, h * 0.4, 50, 66, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(w / 2 - 64, h * 0.56, 128, 120);
      ctx.strokeStyle = '#070505';
      ctx.lineWidth = 5;
      for (let i = 0; i < 9; i++) {
        ctx.beginPath();
        ctx.moveTo(w / 2 - 44, h * 0.33 + i * 3);
        ctx.lineTo(w / 2 + 44, h * 0.36 + i * 2);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(120, 6, 10, 0.72)';
      ctx.fillRect(w / 2 - 22, h * 0.38, 4, 58);
      ctx.fillRect(w / 2 + 18, h * 0.38, 4, 72);
    },
    1,
    1
  );

  // 9. Detailed Front Door 14B (deep recessed wood panels, scratches, peephole brass ring)
  const doorTex = makeCanvasTexture(
    512,
    1024,
    (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, w, 0);
      grad.addColorStop(0, '#22140d');
      grad.addColorStop(0.5, '#352116');
      grad.addColorStop(1, '#1e110b');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Wood grain lines
      ctx.strokeStyle = 'rgba(0,0,0,0.22)';
      for (let i = 0; i < 90; i++) {
        const x = Math.random() * w;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + (Math.random() - 0.5) * 10, h);
        ctx.stroke();
      }

      // Beveled recessed panels
      const drawPanel = (px, py, pw, ph) => {
        ctx.strokeStyle = '#120a06';
        ctx.lineWidth = 10;
        ctx.strokeRect(px, py, pw, ph);
        ctx.strokeStyle = 'rgba(255,210,170,0.08)';
        ctx.lineWidth = 3;
        ctx.strokeRect(px + 8, py + 8, pw - 16, ph - 16);
      };
      drawPanel(54, 64, w - 108, 340);
      drawPanel(54, 464, w - 108, 470);

      // Deep desperate claw/fingernail gouges near middle-lower door!
      ctx.strokeStyle = 'rgba(195, 160, 128, 0.55)';
      ctx.lineWidth = 3;
      for (let i = 0; i < 16; i++) {
        const sx = 100 + Math.random() * 300;
        ctx.beginPath();
        ctx.moveTo(sx, 500 + Math.random() * 110);
        ctx.lineTo(sx + (Math.random() - 0.5) * 26, 780 + Math.random() * 120);
        ctx.stroke();
      }

      // Dried blood smudges around handle area
      const bg = ctx.createRadialGradient(w * 0.78, h * 0.53, 8, w * 0.78, h * 0.53, 85);
      bg.addColorStop(0, 'rgba(90, 6, 8, 0.7)');
      bg.addColorStop(1, 'rgba(90, 6, 8, 0)');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Brass peephole
      ctx.fillStyle = '#b48f42';
      ctx.beginPath();
      ctx.arc(w / 2, 325, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#07090c';
      ctx.beginPath();
      ctx.arc(w / 2, 325, 12, 0, Math.PI * 2);
      ctx.fill();
    },
    1,
    1
  );

  // 10. Wet dark blood puddle decal
  const bloodPuddle = makeCanvasTexture(
    256,
    256,
    (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      const grad = ctx.createRadialGradient(w / 2, h / 2, 12, w / 2, h / 2, w * 0.46);
      grad.addColorStop(0, 'rgba(72, 2, 5, 0.96)');
      grad.addColorStop(0.65, 'rgba(54, 1, 4, 0.82)');
      grad.addColorStop(1, 'rgba(30, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, w * 0.45, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 18; i++) {
        const a = Math.random() * Math.PI * 2;
        const r = 46 + Math.random() * 68;
        ctx.fillStyle = 'rgba(78, 3, 6, 0.82)';
        ctx.beginPath();
        ctx.arc(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r, 4 + Math.random() * 14, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    1,
    1
  );

  // 11. Animated Rain-Streaked Storm Window Glass
  const rainWindow = makeCanvasTexture(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#070c14';
      ctx.fillRect(0, 0, w, h);
      // Distant foggy midnight city lights glow
      for (let i = 0; i < 22; i++) {
        const lx = Math.random() * w;
        const ly = h * 0.45 + Math.random() * h * 0.45;
        ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 190, 120, 0.14)' : 'rgba(130, 175, 230, 0.12)';
        ctx.beginPath();
        ctx.arc(lx, ly, 4 + Math.random() * 14, 0, Math.PI * 2);
        ctx.fill();
      }
      // Falling rain streaks
      ctx.strokeStyle = 'rgba(180, 210, 240, 0.32)';
      ctx.lineWidth = 1.4;
      for (let r = 0; r < 65; r++) {
        const rx = Math.random() * w;
        const ry = Math.random() * h;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 4, ry + 18 + Math.random() * 26);
        ctx.stroke();
      }
    },
    1,
    1
  );

  return {
    wallMat,
    floorMat,
    concreteMat,
    extFloorMat,
    tileMat,
    mirrorTex,
    portraitTex,
    doorTex,
    bloodPuddle,
    rainWindow,
    warningNotElena: makeWallWarning(['SHE IS NOT', 'YOUR SISTER']),
    warningDontMove: makeWallWarning(["DON'T MOVE", 'WHEN IT BREATHES']),
    warningDontOpen: makeWallWarning(["DON'T OPEN", 'DOOR 14B'])
  };
}
