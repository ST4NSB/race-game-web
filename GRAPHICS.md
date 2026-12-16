# Graphics engineering notes

## Pipeline decisions

Retain desktop WebGL2 and the existing overcast plate. The moving vehicle needs views of objects behind the driver. Screen-space tracing alone would lose those objects. A world-space [cube capture](https://threejs.org/docs/pages/CubeCamera.html) supplies the vehicle's filtered light. Three handles [roughness filtering](https://threejs.org/docs/pages/PMREMGenerator.html). Updates depend on translation. Rotation changes the sampled direction without recapturing. Windows use tinted alpha and specular reflection, without refraction. Solid red paint uses a dielectric base and a clearcoat lobe with derivative-limited variation. The wheel treatment uses local positions for rotor marks, simulated drilling and rubber ridges.

The road plane allows a second camera reflected about y = 0.06 m. The car remains visible. Gravel, ground, asphalt and the contact decal are omitted. The shader projects the HDR texture into world-space road fragments. Distorted mip selection, Fresnel weighting, rubber and patch masks vary the balance between wet reflection and aggregate. This is a shallow film approximation, without simulated water flow or ray tracing. The mirror omits terrain, has no arbitrary-plane clipping and may show errors near slopes or the viewport boundary.

[Afterlight](https://developers.openai.com/blog/building-afterlight-with-astra) motivated the separation of static occlusion and live reflections, geographically placed wear, and controlled screenshots. [no-further-action](https://github.com/ST4NSB/no-further-action/tree/9a61a8b) informed capture thresholds, quality scaling, probe isolation and browser checks. Its bounded indoor irradiance volume and per-room culling would require an outdoor spatial partition and a new bake. Here the sky, direct light, local IBL, terrain canopy occlusion, contact decal and GTAO approximate illumination. There is no multi-bounce GI. The existing GLSL hooks, GTAO and WebGL timer path work on the target GPU. A WebGPU migration or hardware tracing path would require reworking these passes without a demonstrated benefit here.

Additional reading included [Filament's PBR model](https://google.github.io/filament/Filament.html), [specular IBL](https://learnopengl.com/PBR/IBL/Specular-IBL), [GPUOpen SSSR](https://gpuopen.com/fidelityfx-sssr/) and the [GT7 sky presentation](https://s3.amazonaws.com/gran-turismo.com/pdi_publications/GDC2023_GT7_SKY_RENDERING.pdf). Visual comparisons relied primarily on the supplied Ferrari, Spa, Zandvoort, Navarra, Interlagos and Oulton Park board. No commercial game assets or board photos were installed.

## Presets

| Preset | Cube face | Travel between updates | Mirror linear scale | Shadow | AO samples | DPR ceiling |
|---|---:|---:|---:|---:|---:|---:|
| Low |Off|—|Off|Off|Off|1|
| Medium |64|6 m|25%|1024|4 (optional)|1|
| High |128|2 m|33%|2048|8|1|
| Ultra |256|1.15 m|55%|3072|12|1.5|
| Extreme |512|0.55 m|85%|4096|24|2|

The start and pause menus control the quality query parameter. Half-float targets preserve HDR before the output transform. Trees at least 9 m tall use two instanced 3D meshes (15,569 and 3,664 triangles per tree). Bark and branch geometry share the original canopy distribution with textured, angled leaf clusters. Fine twigs support smaller leaf clusters, with vertex shading based on surrounding leaf density. Stable root coordinates vary the crown taper and lean. These deformations and wind also apply in the shadow pass. Each root keeps a fixed representation based on its distance from the track centerline. The detailed mesh covers the first 42 m and the lighter mesh extends to 76 m. Spatial batches use frustum culling. Far trees and small scrub use fixed crossed cutouts with mipmaps and alpha-to-coverage under exponential fog. A terrain AO map on UV1 bakes tree and shrub contact at startup. Instanced fern and rock meshes and fallen wood follow the terrain triangles. Rear tire strips follow simulated slip and fade over 32 seconds within a fixed segment budget. Speed increases peripheral blur and stretches rain along the travel axis. Blades are restricted to nearby chunks. They and the secondary shadow redraw are excluded from reflection work. The probe excludes the Ferrari itself. A cached shadow can be one frame old in secondary views.

The wheel pivots are attached to the vehicle root after exact tire bounds are measured. Pitch and roll only affect sprung geometry. Impact roll follows discrete hits. A fixed-size spark pool emits at the rounded body contact point during strikes and sustained scraping. The ignition flare and condensation use the audio clock. A separate rising throttle event triggers the launch burst on simulation time. World-space rain, splash droplets and expanding wet-road ripple normals share a cell seed and simulation clock. Each cell has a distinct interval. The streak falls toward the next hashed impact point with wind drift while the last impact drives spray and ripples. Splashes use the flat track height. Rear mist and peripheral radial blur increase with speed. The speed pass runs in HDR before OutputPass and is disabled at low speed and for inspection poses.

The Ferrari uses centroid normal interpolation on thin multisampled edges. Its lower panel mask uses scanned mud as a scalar. The grass and gravel sample the same image as sRGB albedo.

## Verification

Run the commands in README. The pose set includes chase, front, rear, side, paint, tire, exhaust, road, verge, rail, post, wide, horizon, speed, ignition, reacceleration, wet road, braking boards, turn-in, woodland, close canopy, timing bridge, drifting, sustained rail contact and cornering. The simulated shots step the production fixed update. The performance segment uses live input and requestAnimationFrame. The timing check waits and crosses the timing line, so its reported best is a test value. It is not a full lap. Inspect graphics and check real-time feel separately on a visible display.

## Lightweight presets

Phones and tablets skip renderer initialization. Low renders directly to the WebGL canvas without shadow maps, the environment probe, road mirror or composer. Medium uses a 64-pixel cube face, quarter-scale road mirror, 1024-pixel shadows and optional AO. Both cap pixel ratio at one, use compact terrain and sky textures, fixed forest cards and omit the extra floor meshes and grass blades. Preset changes reload the page to select resources before allocation. Devices lacking floating point render targets use Low.
