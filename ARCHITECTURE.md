# Architecture

This is an isolated Vite / Three.js browser racing demo. Rendering, input, and the fixed-step simulation live in `src/main.js` (the entry and runtime composition point). Car construction lives in `src/car.js` and racing surface/environment construction lives in `src/track.js`. UI structure is in `index.html` and presentation in `src/style.css`.

The track exposes `pointAt`, `tangentAt` and `nearest` queries consumed by vehicle placement, gameplay boundaries, and lap logic; visual surface tessellation uses the same sampled curve to prevent drift between gameplay and graphics. The simulation runs at a fixed 120 Hz step independent of render frame rate. The view and post-processing run at refresh rate.

Graphics use Three.js WebGLRenderer, PBR/clearcoat materials, ACES tone mapping, directional shadows, hemispheric fill, procedural color detail, instanced grass, and UnrealBloomPass. No asset downloader or runtime external texture/model service is required. The font stylesheet fetch is optional: CSS has a system font fallback.

Major quality limitations: no mesh-scanned production car, normal/roughness texture atlas, HDR IBL, dynamic GI, precision tire/suspension/traction model or trackside collisions; these are not implied by the prototype's visual styling.
