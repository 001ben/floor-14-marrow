# FLOOR 14: MARROW — AAA Visual & Terror Overhaul Plan

## Diagnosis of v1 Limitations
- Primitive box/cylinder 3D entity felt toy-like up close, breaking horror immersion.
- Procedural 2D canvas textures lacked photorealistic surface detail and PBR normal/roughness depth.
- Bare walls lacked architectural molding, doorframes, realistic furniture, dust motes, and rain.
- No WebGL post-processing pipeline (missing bloom, chromatic aberration, lens distortion, cinema grain, bleach-bypass grading).
- Audio lacked spatial concrete-hallway convolution reverb and pre-scare silence contrast.

## v2 Visual & Terror Overhaul Goals
1. **Photorealistic AI-Generated Horror Assets (`public/assets/`)**:
   - `scare_face_grin.png`: Ultra-photorealistic *Evil Dead Rise*-style possessed woman face with pale gaunt skin, sunken bruised eyes, glowing pinprick pupils, wet tangled black hair, eerie unhinged smile against pure black void.
   - `scare_face_scream.png`: Terrifying close-up screaming jaw-unhinged lunge variant with harsh flashbulb lighting against pure black void.
   - `entity_standing.png`: Full-body photorealistic shadowed possessed figure standing in darkness for world/peephole/hallway stalking.
   - `totem_elevator.png`: Photorealistic eerie Polaroid of a blood-stained vintage elevator in dim crimson emergency light.
   - `tex_wallpaper.png`, `tex_wood_floor.png`, `tex_concrete.png`: Photorealistic decaying apartment textures, paired with runtime Sobel normal & roughness map generation so the flashlight rakes realistically across every surface.

2. **WebGL Cinema Post-Processing (`src/game/PostFX.js`)**:
   - Three.js `EffectComposer` + `RenderPass` + `UnrealBloomPass` + custom `HorrorShaderPass`:
     - Bleach-bypass dark horror color grading (*Evil Dead Rise* / *P.T.* palette)
     - Real-time barrel lens distortion (intensifies to optical fisheye in Peephole view)
     - Dynamic RGB chromatic aberration & VHS tear on jump scares and low sanity
     - Animated 35mm cinema grain & heartbeat vignette

3. **Detailed 3D Architecture & Atmosphere (`src/world/ApartmentWorld.js`)**:
   - Baseboards, crown moldings, recessed doorframes with brass hardware, caged fluorescent ceiling fixtures, detailed multi-part furniture, rain-streaked storm window with distant city glow, floating 3D flashlight dust motes, and a swaying handheld flashlight viewmodel.

4. **Photorealistic Jump Scares & Subliminal Flashes (`src/game/Entity.js`, `src/game/ScareDirector.js`)**:
   - High-contrast photorealistic alpha-composited jump-scare lunge engine rapidly strobing between grinning and screaming nightmare faces with camera shake, flashbulb overexposure, and 50ms subliminal *Exorcist*-style flashes during lightning and high tension.
   - Photorealistic 3D-lit world entity standing in the flickering peephole corridor, leaning around doorways, and hovering inches from the player during **DON'T MOVE!**.

5. **Spatial Concrete-Hallway Reverb Audio (`src/audio/HorrorAudio.js`)**:
   - Synthesized ConvolverNode dark concrete corridor reverb, dramatic pre-scare silence drop, heavier sub-bass impacts, metallic elevator cable groans, and eerie layered whispers.

## v2.1 Brightness & Visibility Polish
- Raise baseline ambient/hemisphere/fixture lighting, add dedicated Kitchen overhead fixture, reduce fog density (`0.13 -> 0.075`), widen/brighten flashlight cone, and remove double-vignette darkening.
- Add real-time Brightness/Gamma controls in `PostFX.js` exposed via Title Screen slider, Pause Menu slider, live `[` / `]` hotkeys, and `localStorage` persistence.

## v2.2 Scare Design & Organic Audio Overhaul
- **Remove "Gunshot" Audio Artifacts**: Eliminate 0ms white-noise cracks, rapid percussive knocks, and harsh FM buzzers. Rebuild around hollow wooden door thuds, doorknob rattling, swelling storm thunder, bowed waterphone screeches, close-mic raspy breathing, overhead dragging footsteps, pre-scare dead-silence vacuum drops, and vocal-tract shrieks/snarls.
- **4-Tier Pacing Director (No Timer Spam)**: Replace repetitive full-screen PNG slaps with distinct spatial scares (Peephole blink-advance right to the lens, silent Corner-Peeker slide-away, Bathroom Mirror vanish-when-you-turn, overhead footsteps + abrupt vinyl cutoff, motionless behind-you stare). Reserve full-screen lunges strictly for earned climaxes (failed QTEs, failed DON'T MOVE!, Bedroom Closet burst).
- **Strip Campy Monster Subtitles**: Keep jump scares raw and wordless for genuine dread.
