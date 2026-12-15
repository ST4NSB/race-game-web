# Graphics baseline and verification

Engine: Three.js r187 WebGL2 backend with physically based MeshStandard/Physical materials, directional shadow, ACES filmic tone mapping and EffectComposer. Target: desktop browser with a discrete GPU. Shadow map 2048² follows the player; render pixel ratio capped at 1.8; 14k grass blades use a single instanced draw call.

Materials: body metal/clearcoat, separate tire rubber/metal brake pieces, dark partially translucent glazing, noise-generated sRGB asphalt, gravel and green field. Sunlight and sky fill provide primary lighting, with conservative bloom applied in display space. Grass and road color variation are procedural and are not scanned physically calibrated PBR maps.

Visual acceptance requires inspecting the running game at 1080p or higher on target hardware, checking car proportions and highlights, clear road/kerb readability, smooth camera and steering at speed, legible HUD, shadows and acceptable frame rate. Build success alone does not establish this.

Upgrade priority for Afterlight-level realism: licensed high-resolution modeled vehicle with UVs and high quality multilayer PBR textures, HDR sky/IBL and reflection probes, improved light transport and screen-space reflections, scanned asphalt and grass materials with normals and roughness, track geometry with proper crossfall, and GPU/performance profiling.
