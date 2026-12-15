# Graphics engineering notes

## Pipeline decisions

Retain desktop WebGL2 and the existing overcast plate. The moving vehicle needs views of objects behind the driver. Screen-space tracing alone would lose those objects. A world-space [cube capture](https://threejs.org/docs/pages/CubeCamera.html) supplies the vehicle's filtered light. Three handles [roughness filtering](https://threejs.org/docs/pages/PMREMGenerator.html). Updates depend on translation. Rotation changes the sampled direction without recapturing. Windows use tinted alpha and specular reflection, without refraction. Solid red paint uses a dielectric base and a clearcoat lobe with derivative-limited variation. The wheel treatment uses local positions for rotor marks, simulated drilling and rubber ridges.

The road plane allows a second camera reflected about y = 0.06 m. The car remains visible. Gravel, ground, asphalt and the contact decal are omitted. The shader projects the HDR texture into world-space road fragments. Distorted mip selection, Fresnel weighting, rubber and patch masks vary the balance between wet reflection and aggregate. This is a shallow film approximation, without simulated water flow or ray tracing. The mirror omits terrain, has no arbitrary-plane clipping and may show errors near slopes or the viewport boundary.

[Afterlight](https://developers.openai.com/blog/building-afterlight-with-astra) motivated the separation of static occlusion and live reflections, geographically placed wear, and controlled screenshots. [no-further-action](https://github.com/ST4NSB/no-further-action/tree/9a61a8b) informed capture thresholds, quality scaling, probe isolation and browser checks. Its bounded indoor irradiance volume and per-room culling would require an outdoor spatial partition and a new bake. Here the sky, direct light, local IBL, vertex canopy shade, contact decal and GTAO approximate illumination. There is no multi-bounce GI. The existing GLSL hooks, GTAO and WebGL timer path work on the target GPU. A WebGPU migration or hardware tracing path would require reworking these passes without a demonstrated benefit here.

Additional reading included [Filament's PBR model](https://google.github.io/filament/Filament.html), [specular IBL](https://learnopengl.com/PBR/IBL/Specular-IBL), [GPUOpen SSSR](https://gpuopen.com/fidelityfx-sssr/) and the [GT7 sky presentation](https://s3.amazonaws.com/gran-turismo.com/pdi_publications/GDC2023_GT7_SKY_RENDERING.pdf). Visual comparisons relied primarily on the supplied Ferrari, Spa, Zandvoort, Navarra, Interlagos and Oulton Park board. No commercial game assets or board photos were installed.

## Presets

| Preset | Cube face | Travel between updates | Mirror linear scale | Shadow | AO samples | DPR ceiling |
|---|---:|---:|---:|---:|---:|---:|
| High |128|2 m|33%|2048|8|1|
| Ultra |256|1.15 m|55%|3072|12|1.5|
| Extreme |512|0.55 m|85%|4096|24|2|

The controls are query parameters to keep the HUD intact. Half-float targets preserve HDR before the output transform. Densely repeated detail is mipmapped. Alpha-tested trees are two crossed cards per instance with scale and tint variation. Blades are restricted to nearby chunks. They and the secondary shadow redraw are excluded from reflection work. The probe excludes the Ferrari itself. A cached shadow can be one frame old in secondary views.

## Verification

Run the commands in README. The pose set includes chase, front, rear, side, paint, tire, exhaust, road, verge, rail, post, wide, horizon, speed and cornering. The simulated shots step the production fixed update. The performance segment uses live input and requestAnimationFrame. The timing check waits and crosses the timing line, so its reported best is a test value. It is not a full lap. Inspect graphics and check real-time feel separately on a visible display.
