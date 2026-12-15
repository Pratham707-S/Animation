# Animation

A curated series of interactive 3D web animation experiences built with **Three.js**, **Blender**, **TypeScript**, **GLSL Shaders**, and the **Web Audio API**.

Each folder in this repository is a self-contained project documenting both the creative 3D asset pipeline and the real-time web engineering behind it.

---

## Series Index

| Project | Title | Highlights | Stack | Guide |
| :--- | :--- | :--- | :--- | :--- |
| **[`animation-1`](./animation-1/)** | **PRATHAM — Deep-Sea Submersible** | 18 custom Blender GLBs, 3-stage spline camera tour, live 3D cockpit, 360° underwater orbit, RMS Titanic, human diver excavation, streaming wildlife & procedural Web Audio | Three.js · TypeScript · Vite · Blender · GLSL · Web Audio | [Step-by-Step Build Guide →](./animation-1/README.md) |

---

## Featured: `animation-1` — PRATHAM Submersible

<p align="center">
  <img src="./animation-1/assets/submersible_turntable.gif" alt="PRATHAM 3D Submersible Turntable" width="600" />
</p>

### How `animation-1` Was Built (Step-by-Step Overview)

1. **Multi-Angle Reference Design**: Locked exterior hull silhouette, 220° cast acrylic viewport, shrouded rim-drive thrusters, and seated pilot cockpit across 5 orthographic studio views ([`animation-1/assets/`](./animation-1/assets/)).
2. **Blender 3D & Dual-LOD GLB Pipeline**: Modeled 18 web-ready PBR `.glb` assets (`LOD0` + `LOD1`), including the hero submersible (`submersible.glb` + `blender/submersible.blend`), sunken **RMS Titanic**, cargo freighter, 3 saturation divers, relic excavation site, dolphins, sharks, fish shoals, giant octopuses, anglerfish, jellyfish, sea mines, and benthic reef flora.
3. **Interactive Camera & Vehicle Engineering**: Engineered a 3-stage `CatmullRomCurve3` scroll tour, live exterior ↔ 3D cockpit toggling (`E`) with functional instruments and a clickable headlamp switch, propeller cavitation bubble trails, live 360° underwater inspection orbit + zoom, and smooth `EXIT DIVE` (`ESC`) return.
4. **Infinite Streaming Deep-Sea Ecosystem**: Built an endless recentering FBM seabed with GLSL caustics, toroidal marine snow, deterministic `32m × 32m` streaming reefs & sea mines, custom `onBeforeCompile` vertex shaders for organic marine motion, molten hydrothermal vents, and oriented 3D wreck collision.
5. **Procedural Web Audio Engine**: Synthesized all underwater ambience, headlamp clicks, velocity-reactive thruster hum, stereo-panned camera sweeps, and muffled cabin transitions directly via the Web Audio API with zero audio files.

> Read the complete engineering walkthrough, asset catalog, and architecture breakdown in **[`animation-1/README.md`](./animation-1/README.md)**.

---

## Quick Start (`animation-1`)

```bash
git clone https://github.com/Pratham707-S/Animation.git
cd Animation/animation-1
npm install
npm run dev
```

Then open `http://localhost:5173` in your browser.
