# APEX — Circuit One

A small 3D browser racing prototype built with Three.js and Vite. It focuses on a single GT-inspired sports car, a closed racing circuit, responsive rear chase cameras and a cinematic, physically based presentation with shadows, procedural surface detail, tone mapping and restrained bloom.

## Requirements

- Node.js 20.19+ or 22.12+
- Recent desktop browser with WebGL 2 and a dedicated GPU recommended

## Run locally

```bash
git clone https://github.com/ST4NSB/race-game-web.git
cd race-game-web
npm install
npm run dev
```

Open the `Local:` URL printed by Vite (normally http://localhost:5173).

Build for static hosting:

```bash
npm run build
npm run preview
```

## Controls

| Key | Action |
| --- | --- |
| W / ↑ | Accelerate |
| S / ↓ | Brake / reverse |
| A D / ← → | Steer |
| C | Toggle chase cameras |
| R | Reset to start |

## Rendering and technical design

- Three.js `WebGLRenderer` + high-resolution device pixel ratio cap, ACES tone mapping, soft directional shadow, hemispherical fill lighting, PBR and clearcoat car surfaces and selective bloom.
- Densely tessellated custom body panel and transparent cabin, modeled aero details, spinning wheels, brakes, light clusters and road-edge barrier furniture.
- Closed Catmull–Rom track with procedurally textured asphalt and terrain, runoff, dashed lane guides, striped kerbs, a start line and instanced grass blades.
- Fixed 120 Hz gameplay integration, speed-sensitive bicycle steering, throttle drag, runoff friction, chase-camera smoothing, gear/speed readout and lap timing.

This is a **prototype**, not a photorealistic production asset pipeline: the car is generated in code rather than imported from a professionally scanned high-poly mesh, the grass and asphalt use procedurally generated textures rather than scanned multi-channel PBR textures, and there is no ray-traced GI, HDR environment capture, suspension simulation or collision with barriers. High-end photorealism comparable to Afterlight requires a deliberate visual review with production-grade assets, HDR lighting and reflection solutions on the target hardware.

## Licensing

Source code is project-specific and supplied for the repository owner. Three.js (MIT), Vite (MIT), Google Fonts (subject to their respective open font licenses). No proprietary car logos or external models are used.
