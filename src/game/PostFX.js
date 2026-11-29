import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

/**
 * Custom GLSL Cinema Horror Post-Processing Shader:
 * - Optical barrel lens distortion (intensifies to full fisheye in Peephole view!)
 * - Real RGB chromatic aberration (spikes dynamically on jump scares & low sanity)
 * - Horizontal VHS tracking tear during intense scares
 * - Bleach-bypass dark horror color grading (Evil Dead Rise / P.T. cold teal-black shadows & harsh highlights)
 * - Animated 35mm film grain & pulsing crimson vignette
 */
const HorrorPostShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uBarrel: { value: 0.06 },
    uAberration: { value: 0.0018 },
    uGlitch: { value: 0.0 },
    uGrain: { value: 0.065 },
    uVignette: { value: 0.36 },
    uBloodPulse: { value: 0.0 },
    uExposureBoost: { value: 1.25 },
    uBrightness: { value: 1.35 }
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uBarrel;
    uniform float uAberration;
    uniform float uGlitch;
    uniform float uGrain;
    uniform float uVignette;
    uniform float uBloodPulse;
    uniform float uExposureBoost;
    uniform float uBrightness;
    varying vec2 vUv;

    float rand(vec2 co) {
      return fract(sin(dot(co.xy, vec2(12.9898, 78.233))) * 43758.5453);
    }

    vec2 barrelDistort(vec2 uv, float k) {
      vec2 centered = uv - 0.5;
      float r2 = dot(centered, centered);
      return centered * (1.0 + k * r2) + 0.5;
    }

    void main() {
      vec2 uv = barrelDistort(vUv, uBarrel);

      // Horizontal VHS / signal tear during scares
      if (uGlitch > 0.01) {
        float band = floor(uv.y * 28.0);
        float tear = (rand(vec2(band, floor(uTime * 35.0))) - 0.5) * 0.09 * uGlitch;
        if (abs(tear) > 0.025 * uGlitch) {
          uv.x += tear;
        }
      }

      // Edge bounds check for barrel curvature
      if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
        gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
        return;
      }

      // Radial chromatic aberration (stronger near lens edges + scare spikes)
      vec2 fromCenter = uv - 0.5;
      float dist = length(fromCenter);
      float ca = uAberration * (0.4 + dist * 2.2) + uGlitch * 0.018;
      vec2 caOffset = fromCenter * ca;

      float r = texture2D(tDiffuse, uv + caOffset).r;
      float g = texture2D(tDiffuse, uv).g;
      float b = texture2D(tDiffuse, uv - caOffset).b;
      vec3 color = vec3(r, g, b) * uExposureBoost * uBrightness;

      // Bleach-bypass cinematic horror grading (Evil Dead Rise / Until Dawn palette)
      float luma = dot(color, vec3(0.299, 0.587, 0.114));
      vec3 desat = vec3(luma);
      color = mix(color, desat, 0.22);

      // Cold shadow tint (deep blue-slate blacks) + gentle shadow lift controlled by brightness
      vec3 shadowTint = vec3(0.025, 0.038, 0.058);
      color = mix(color + shadowTint * (1.0 - smoothstep(0.0, 0.36, luma)), color, 0.65);

      // Filmic contrast S-curve
      color = clamp((color * (2.51 * color + 0.03)) / (color * (2.43 * color + 0.59) + 0.14), 0.0, 1.0);
      // Gamma shadow lift scales smoothly with user brightness so dark rooms stay readable!
      float gammaExp = clamp(1.0 / (0.82 + uBrightness * 0.24), 0.68, 1.05);
      color = pow(color, vec3(gammaExp));

      // Animated 35mm cinema grain (stronger in shadows like real low-light film)
      float grain = (rand(uv * vec2(800.0, 450.0) + fract(uTime * 19.3)) - 0.5) * uGrain * (1.25 - luma * 0.5);
      color += grain;

      // Softer vignette + heartbeat blood pulse
      float vig = smoothstep(1.02, 0.32, dist * (1.05 + uVignette * 0.45));
      color *= mix(0.42, 1.0, vig);

      if (uBloodPulse > 0.01) {
        float edgeMask = smoothstep(0.32, 0.85, dist);
        color = mix(color, vec3(0.45, 0.01, 0.02), edgeMask * uBloodPulse * 0.72);
      }

      gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
    }
  `
};

export class PostFX {
  constructor(renderer, scene, camera) {
    this.composer = new EffectComposer(renderer);
    this.composer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.composer.setSize(window.innerWidth, window.innerHeight);

    this.renderPass = new RenderPass(scene, camera);
    this.composer.addPass(this.renderPass);

    // Subtle eerie bloom for flickering fluorescent tubes, red vinyl glow, glowing eyes
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.42, // strength
      0.55, // radius
      0.62  // threshold
    );
    this.composer.addPass(this.bloomPass);

    this.horrorPass = new ShaderPass(HorrorPostShader);
    this.composer.addPass(this.horrorPass);

    this.glitchAmount = 0;
    this.brightness = 1.35;
  }

  setBrightness(val) {
    this.brightness = Math.max(0.7, Math.min(2.4, val));
    this.horrorPass.uniforms.uBrightness.value = this.brightness;
  }

  resize(width, height) {
    this.composer.setSize(width, height);
    this.bloomPass.setSize(width, height);
  }

  triggerScareGlitch(intensity = 1.0) {
    this.glitchAmount = Math.max(this.glitchAmount, intensity);
  }

  update(dt, elapsed, { inPeephole = false, tension = 0, sanity = 100, scareActive = false } = {}) {
    const u = this.horrorPass.uniforms;
    u.uTime.value = elapsed;

    // Optical barrel distortion intensifies dramatically to fisheye glass in Peephole view!
    const targetBarrel = inPeephole ? 0.62 : 0.07 + tension * 0.05;
    u.uBarrel.value += (targetBarrel - u.uBarrel.value) * Math.min(1, dt * 8);

    // Chromatic aberration increases with low sanity & high tension
    const lowSanity = Math.max(0, (65 - sanity) / 65);
    u.uAberration.value = 0.002 + tension * 0.0045 + lowSanity * 0.006 + (scareActive ? 0.015 : 0);

    // Decay scare glitch
    if (scareActive) {
      this.glitchAmount = 1.0;
    } else {
      this.glitchAmount = Math.max(0, this.glitchAmount - dt * 2.4);
    }
    u.uGlitch.value = this.glitchAmount;

    // Heartbeat crimson edge pulse
    const pulse = (0.5 + 0.5 * Math.sin(elapsed * (3.5 + tension * 6))) * (lowSanity * 0.75 + (scareActive ? 0.9 : 0));
    u.uBloodPulse.value = Math.min(1, pulse);
    u.uGrain.value = 0.05 + tension * 0.035 + (scareActive ? 0.09 : 0);
    u.uExposureBoost.value = scareActive ? 1.32 : 1.18;
    u.uBrightness.value = this.brightness;
  }

  render() {
    this.composer.render();
  }
}
