# PRATHAM — Interactive 3D Deep-Sea Submersible (`Animation-1`)

[![Three.js](https://img.shields.io/badge/Three.js-0.172-000000?style=flat-square&logo=threedotjs)](https://threejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-6.0-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Blender](https://img.shields.io/badge/Blender-GLB%20Pipeline-F5792A?style=flat-square&logo=blender&logoColor=white)](https://www.blender.org/)
[![Web Audio API](https://img.shields.io/badge/Web%20Audio-Procedural-0EA5E9?style=flat-square)](#step-7--procedural-web-audio-soundscape)

A cinematic, real-time 3D interactive web experience built around a piloted deep-sea exploration submersible (**PRATHAM MK-I · 4000M**). Every 3D asset — from the carbon-titanium hero craft and functional cockpit to the sunken **RMS Titanic**, human saturation diver excavation team, pelagic wildlife, benthic reefs, and abyssal hazards — was modeled in Blender, exported as dual-LOD `.glb` files, and orchestrated in Three.js with custom GLSL shaders and a 100% procedural Web Audio API sound engine.

<p align="center">
  <img src="./assets/submersible_turntable.gif" alt="PRATHAM Submersible 3D Blender Turntable Preview" width="640" />
</p>

---

## Concept & Multi-Angle Reference Pipeline

Before building geometry, five consistent orthographic studio views (exterior profiles + seated pilot cockpit) were established to lock hull proportions, viewport glass sweep, shrouded thruster pods, and cockpit sightlines:

| Left Profile | Front Viewport | Right Profile | Rear Stern | Pilot Cockpit |
| :---: | :---: | :---: | :---: | :---: |
| <img src="./assets/submersible-left.png" width="160" alt="Left Side Profile" /> | <img src="./assets/submersible-front.png" width="160" alt="Front Viewport View" /> | <img src="./assets/submersible-right.png" width="160" alt="Right Side Profile" /> | <img src="./assets/submersible-rear.png" width="160" alt="Rear Stern View" /> | <img src="./assets/submersible-cockpit.png" width="160" alt="Cockpit Interior View" /> |

---

## Key Features

- **Engraved Depth Gauge Preloader & Reveal**: Animated brass-and-steel SVG depth gauge (`0–4000 M`) tracking real GLB load progress and upfront WebGL shader pre-compilation. Opens on black with a circular spotlight pool and `"Click to illuminate"` trigger that switches on headlamps and expands an underwater blue glow.
- **3-Stage Spline Camera Tour**: Deliberate scroll gestures trigger three continuous `CatmullRomCurve3` camera sweeps (around the bow viewport, up over the roof canopy, and underneath the belly around the stern), always launching seamlessly from the visitor's live orbited viewpoint.
- **Playable Deep-Sea Exploration**: Smooth underwater acceleration, inertia, hydro-banking turns, propeller cavitation bubble trails, and oriented 3D sliding collision around wrecks and hazards.
- **Functional 3D Cockpit Interior (`E`)**: Smooth transition to seated pilot eye level with a live velocity needle (`Cockpit_Speed_Needle`), steering-reactive compass card (`Cockpit_Compass_Card`), subtle PMREM curved glass reflections, and a clickable 3D headlamp toggle switch (`Cockpit_Headlamp_Switch`).
- **Live 360° Underwater Vehicle Orbit & `EXIT DIVE` (`ESC`)**: Stop anywhere in the live ocean and click-drag to inspect the submersible from all 360° (with mouse-wheel zoom and seabed anti-clipping), or hit `EXIT DIVE` / `ESC` for a smooth abyssal return to the illuminated Hero screen.
- **Living Infinite Ocean & Set Pieces**:
  - **RMS Titanic Shipwreck**: 64m riveted black hull, oxide-red boot-top, white promenade decks, bridge wings, raked buff/black funnels, foremast + crow's nest, and hanging rusticles partially buried in sculpted North Atlantic silt.
  - **Human Divers Relic Excavation**: 3 animated saturation divers with flutter-kick fin shaders, sweeping underwater `SpotLight`s + volumetric torch cones, and rising scuba regulator bubbles inspecting a half-buried antique brass steamer chest, fallen bridge telegraph, and tripod floodlight.
  - **Endless Streaming Wildlife & Abyssal Hazards**: 6-dolphin pod (vertical tail-fluke propulsion), 2 pelagic sharks, 5 multi-species fish shoals (silver-blue, muted gold, copper-red), writhing giant deep-sea octopuses, bioluminescent fanged anglerfish with dynamic lure lighting, pulsing abyssal jellyfish, swaying spiked naval contact mines, and glowing molten hydrothermal black-smoker vents.
- **Procedural Web Audio Engine**: Synthesized zero-asset soundscape with headlamp click, deep underwater reveal swell, ambient sub-bass & chord pad, speed-reactive thruster hum, stereo-panned camera sweep whooshes, and muffled cockpit audio crossfade.

---

## Step-by-Step Build Guide (How This Project Was Engineered)

### Step 1 — Concept Sheets & Spatial Design
1. Established five matched orthographic references (`assets/submersible-*.png`) so exterior geometry and the interior cockpit frame align seamlessly across the 220° forward acrylic dome.
2. Mapped the exploration corridor along `+Z` so the Hero & 3-move camera tour stay unobstructed around `(0, 0, 0)`, while forward piloting naturally reveals the sunken steel freighter (`-8, 44`), the active human diver excavation site (`9.5, 56`), the looming prow of **RMS Titanic** (`28, 92`), and outer volcanic hydrothermal vents & minefields.

### Step 2 — Blender 3D Asset & Dual-LOD GLB Pipeline
1. Built complete 360° watertight submersible geometry (`blender/submersible.blend`) with cleanly separated named parts:
   - Exterior: `Hull`, `Viewport_Glass`, `Canopy_Glass`, `Headlamps`, and 4 independently animated `Propeller_*` meshes.
   - Interior: `Cockpit_Interior`, `Cockpit_Speed_Needle`, `Cockpit_Compass_Card`, `Cockpit_Headlamp_Switch`, and `Cockpit_Headlamp_Indicator`.
2. Verified silhouette and shader alignment using Blender Cycles turnaround renders (`assets/submersible_turntable.gif` and `assets/submersible_turntable_sheet.png`).
3. Built and exported **17 additional environment & creature GLBs** with explicit `LOD0` (close-up high detail) and `LOD1` (distance-optimized silhouette) nodes using glTF Y-up (`+Z` forward, `+Y` up) conventions so Three.js `lookAt()` and custom vertex shaders align out of the box.

### Step 3 — Vite + TypeScript + WebGL Foundation
1. Configured Vite 6 + strict TypeScript (`tsconfig.json`, `vite.config.ts`) and Three.js `WebGLRenderer` with `ACESFilmicToneMapping`, `SRGBColorSpace`, and `devicePixelRatio` capped at `1.5` for consistent 60fps on HiDPI displays.
2. Generated a procedural underwater `PMREMGenerator` environment map (`createAbyssalEnvMap` in `src/main.ts`) that supplies cool overhead filtered light and subtle warm/cyan cockpit instrument bounce reflections onto the curved `Viewport_Glass`.
3. Built `src/ui/DepthGauge.ts` to drive the engraved SVG dial needle and progress arc across parallel GLB loads, running `renderer.compile(scene, camera)` while still behind the gauge so shaders compile upfront with zero mid-dive stuttering.

### Step 4 — Submersible Rig, Volumetric Headlamps & Cavitation Bubbles
1. Implemented `src/scene/SubmersibleRig.ts` to bind the loaded `submersible.glb`, attach dual bow `SpotLight`s plus soft additive fresnel-faded volumetric light cones, and configure interactive raycasting on the cockpit's 3D headlamp toggle switch.
2. Added `PropellerBubbleSystem`, a pooled `THREE.Points` particle emitter spawning expanding translucent cavitation bubbles behind all four shrouded thrusters proportionally to forward thrust and propeller RPM.
3. Wired live telemetry into the 3D cockpit: `Cockpit_Speed_Needle` tracks live knots, `Cockpit_Compass_Card` rotates with heading yaw, and clicking `Cockpit_Headlamp_Switch` toggles exterior beams and the emissive indicator LED.

### Step 5 — Spline Camera Choreography, Cockpit Blend & 360° Orbit
1. Engineered `src/scene/CameraRig.ts` around an explicit camera state machine (`PRE_ILLUMINATE → HERO → MOVE_1 → HOLD_1 → MOVE_2 → HOLD_2 → MOVE_3 → EXPLORE`).
2. Each move constructs a `CatmullRomCurve3` starting from `currentPos` / `currentLook` with quintic ease-in-out timing so dragging or parallax never causes a jump when starting the next shot.
3. During `EXPLORE`, pressing `E` smoothly interpolates position, target, and FOV (`46° ↔ 61°`) between exterior view and seated cockpit eye level. Dragging in exterior view engages unrestricted 360° live inspection orbit (`exploreOrbitBlend`) with mouse-wheel zoom (`5.2m – 15.2m`), seabed floor-clip prevention, and shortest-arc automatic return when thrusting forward again.

### Step 6 — Infinite Streaming Ocean, Custom GLSL & Set Pieces
Implemented `src/scene/OceanEnvironment.ts` so the ocean stays richly populated no matter how far the pilot travels:
- **Endless Recentering Seabed**: A `240m × 240m` FBM displaced terrain mesh with animated world-space underwater caustic GLSL that snaps seamlessly to `6m` multiples around the submersible, sculpting silt mounds around both shipwrecks.
- **Toroidal Marine Snow**: `1,650` additive particles wrapped infinitely around `uSubPos` on the GPU via `mod()`.
- **Deterministic Streaming Reef Cells (`32m × 32m`)**: Seeded hash-RNG (`makeCellRng`) populates boulder outcrops, kelp (`seaweed.glb`), rock-face `sea_fan.glb`, crevice `tube_sponge.glb`, `anemone.glb`, and tethered `sea_mine.glb` across a `5 × 5` cell window while keeping wreck footprints and the diver excavation clearing unobstructed.
- **GPU Vertex-Shader Animation (`onBeforeCompile`)**:
  - Fish schools & 2 sharks: lateral sinusoidal swimming (`transformed.x`) with exact `cos/sin` `objectNormal.xz` rotation (NaN-safe).
  - Dolphin pod (6): anatomically authentic **vertical** dorsal-ventral fluke propulsion (`transformed.y`) with `objectNormal.yz` rotation.
  - Giant Octopuses (3): radial out-of-phase 8-tentacle writhing + subtle mantle breathing.
  - Deep-Sea Anglerfish (3): slow tail-sculling + hypnotic glowing esca lure bobbing + 2 pooled dynamic cyan `PointLight`s assigned to the nearest two predators.
  - Abyssal Jellyfish (16): rhythmic bell contraction & trailing tentacle wave.
  - Seaweed, Sea Fans & Naval Mines: unified ocean-current sway & chain-anchored pendulum drift.
  - Deep-Sea Divers (3): opposing-phase leg flutter-kick shader, sweeping `SpotLight`s + additive volumetric beams, and rising helmet exhaust bubbles.
- **Oriented Collision System**: Fast radial rejection followed by local-space AABB sliding resolution for the cargo freighter and **RMS Titanic** (hull, superstructure, funnels), plus gentle spherical push-back around active sea mines.

### Step 7 — Procedural Web Audio Soundscape
Built `src/audio/BathysAudio.ts` purely with Web Audio API nodes (zero external audio files):
- Unlocking audio on the opening click triggers a tactile headlamp switch transient and a deep sweeping underwater reveal chord.
- Continuous layers: seamless filtered pink-noise underwater current, sub-bass pressure bed, restrained ambient harmonic pad, and speed-modulated rim-drive thruster hum.
- Interactive mixing: stereo-panned directional sweeps (`StereoPannerNode`) synchronized with camera moves, subtle interface blips, and automatic low-pass exterior muffling + quiet cabin resonance when toggling into the cockpit (`E`).

### Step 8 — Performance Engineering
- **Zero-GC Animation Loops**: Pre-allocated scratch `Vector3`, `Matrix4`, `Quaternion`, `Euler`, and `Color` objects across `CameraRig`, `SubmersibleRig`, and `OceanEnvironment`.
- **Dual-LOD Instancing**: `InstancedMesh` pools split visible wildlife, reefs, jellyfish, and sea mines dynamically into `LOD0` (close) and `LOD1` (far) buckets every `3m` of camera movement.
- **Disciplined Light Budget**: Pooled angler lure lights and lightweight additive volumetric cones keep WebGL fragment shader evaluation fast while maintaining dramatic underwater lighting.
- **Dirty-Checked HUD Updates**: Velocity, depth, and view DOM readouts only mutate when their formatted string changes.

---

## 3D Asset Catalog (`public/models/`)

| Asset | Purpose | Optimization & Animation |
| :--- | :--- | :--- |
| `submersible.glb` | Hero craft + functional 3D cockpit | Separated glass, hull, 4 propellers, live gauges, clickable switch |
| `titanic.glb` | 64m sunken RMS Titanic wreck | Dual LOD (`7.2k → 640` tris), 8 PBR materials, oriented collision |
| `shipwreck.glb` | Sunken steel cargo freighter | Dual LOD, exposed ribs & breach cavity, oriented collision |
| `diver.glb` | 3 human deep-sea expedition divers | Dual LOD, GPU fin flutter-kick, sweeping SpotLights & bubbles |
| `artifact_site.glb` | Relic excavation site | Steamer chest with gold relics, brass telegraph, tripod floodlight |
| `dolphin.glb` | 6-dolphin streaming pod | Instanced dual LOD, GPU vertical fluke swimming |
| `shark.glb` | 2 streaming pelagic sharks | Dual LOD, GPU lateral tail swim |
| `fish_silver/gold/copper.glb` | 5 streaming multi-species shoals | Instanced dual LOD, staggered turning & avoidance |
| `octopus.glb` | 3 giant deep-sea octopuses | Dual LOD, GPU 8-tentacle writhing + mantle breathing |
| `anglerfish.glb` | 3 stalking abyssal anglerfish | Dual LOD, glowing esca lure + 2 pooled dynamic `PointLight`s |
| `jellyfish.glb` | 16 pulsing abyssal jellyfish | Multi-material instanced LOD, GPU bell pulse |
| `sea_mine.glb` | Tethered spiked naval contact mines | Multi-material instanced LOD, chain pendulum sway + collision |
| `seaweed / sea_fan / tube_sponge / anemone.glb` | Streaming benthic seabed reefs | Instanced dual LOD, ocean-current sway shader |

---

## Interactive Controls

| Input | Action |
| :--- | :--- |
| **Click Submersible / Button** | Switch on headlamps, start audio, and reveal the ocean |
| **Scroll Wheel / Down Arrow** | Advance through the 3 cinematic camera tour moves |
| **`W` / `S`** (or `↑` / `↓`) | Accelerate forward / reverse (activates propeller cavitation bubbles) |
| **`A` / `D`** (or `←` / `→`) | Steer port / starboard with smooth hydro-banking |
| **Click & Drag** | Orbit camera (`HERO`/`HOLD`) or **full 360° live underwater orbit** in `EXPLORE` |
| **Scroll Wheel (in `EXPLORE`)** | Smoothly zoom camera in/out (`5.2m – 15.2m`) around the craft |
| **`E`** | Toggle seamlessly between Exterior Chase and 3D Cockpit View |
| **Click 3D Cockpit Switch** | Toggle exterior headlamps ON / OFF while inside the cockpit |
| **`R`** or **Double-Click** | Recenter 360° orbit camera smoothly behind the stern |
| **`ESC`** or **`EXIT DIVE`** | Smoothly exit exploration and return to the Hero screen |

---

## Project Structure

```text
animation-1/
├── assets/                   # Orthographic design sheets & Blender turntable GIF
├── blender/
│   └── submersible.blend     # Source Blender file for the hero submersible
├── public/
│   └── models/               # 18 dual-LOD web-ready PBR .glb models
├── src/
│   ├── audio/
│   │   └── BathysAudio.ts    # Procedural Web Audio API soundscape & cockpit mixer
│   ├── scene/
│   │   ├── CameraRig.ts      # Spline tour, cockpit blend, 360° orbit & floor clamp
│   │   ├── OceanEnvironment.ts # Streaming seabed, Titanic, wildlife, divers & hazards
│   │   └── SubmersibleRig.ts # Craft rig, headlamps, instruments & propeller bubbles
│   ├── styles/
│   │   └── main.css          # Abyssal glassmorphism HUD, Copperplate typography & transitions
│   ├── ui/
│   │   └── DepthGauge.ts     # Animated engraved SVG depth gauge preloader
│   └── main.ts               # App lifecycle, vehicle physics, discovery cards & exit flow
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## Running Locally

```bash
cd animation-1
npm install
npm run dev
```

Open `http://localhost:5173` in a WebGL2-capable browser.

To run a production typecheck and bundle build:

```bash
npm run build
npm run preview
```
