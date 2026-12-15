# APEX rendering review · 15 December 2026

**Status — improved, below the requested realism threshold.** The current local review includes a Ferrari 458 Spider-style open car. The source credit says Italia. The supplied board shows a closed coupe with different rear glass and roof reflections. The player model was retained.

## Diagnosis

Baseline main 390bf920960b53c95a7b37777be63c3e83b7860e ran with untracked public/assets. README and ARCHITECTURE described an older prototype. The actual renderer already used HDR, a half-float composer, ACES, GTAO, an OutputPass and display-space SMAA. No evidence of double tone mapping. The CSS vignette darkens the lower frame and top of the sky. It remains unchanged. Browser warnings identified removed PCFSoftShadowMap, deprecated RGBELoader and Clock. A favicon 404 was also removed. Asset readiness previously lagged the loading screen.

Two passes replaced body and glass. A third pass inferred steel from metalness and could process the loaded car. The sky-only reflection illuminated downward-facing surfaces with cloudy sky. The capture showed pink, flat panels and grey exhausts. The world-aligned asphalt repeated long cracks. Hundreds of tiny kerb meshes, a straight gravel edge, bright grass spikes and a flat horizon dominated the circuit. Collision clamped the centre at 8.25 m while the rail centre was at 10.35 m.

Run `node tools/audit-car.mjs` to enumerate each node, child, material, vertex stream and triangle count. The decoded asset has 51 meshes, 358,788 triangles, position, normal and UV0 on every primitive, no tangents, no images or textures, no material extensions and Draco geometry. The 80,566-triangle body, door seams, vents, badges, triple exhaust, diffuser, lights and interior warrant retaining. Tire meshes have only 1,200 triangles each. Grills and wipers share Tires, several wheel pieces share metal_gray, and brakes uses Taillight_Glass. Mesh-specific assignment prevents cross-contamination. The model still lacks detailed tread, painted lettering, glass thickness and a texture atlas. No replacement license was established.

## Image record and subjective scores

Local files in review/iterations and review/ultra-1920 are deliberately excluded from Git along with all third-party input binaries. The same chase view was captured throughout. Earlier scores outside that frame are lower-confidence. Column order follows the requested rubric. Compare against board photos 01–04 for body, paint, reflections and contact, 05–08 for wetness and kerbs, 09–12 for runoff, foliage, infrastructure and depth. The supplied game screenshots informed framing and reflection contrast. See GRAPHICS.md for engineering sources.

| Capture | Geometry | Finish | Reflection | Light | Contact | Road | Plants | Soil | Facility | Coherence | Sum |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| base.png |7|4|2|4|4|4|1|2|2|3|33|
| one.png |7|6|4|5|5|4|1|2|2|4|40|
| two.png |7|6|6|6|5|4|5|4|6|6|55|
| fix.png |7|6|6|6|6|8|5|4|6|6|60|
| four.png |8|7|7|6|7|8|5|6|6|7|67|
| chase.png |8|7|7|6|7|8|6|6|6|7|68|

1. **c48494f · vehicle lighting.** Compare basenear.png and onenear.png. The lower body reads red and the exhaust has recessed metal rings. The clearcoat still shows wide pink sky highlights and almost no reflected landscape compared with photo 02. Exact bounds and corrected decal orientation improve contact. Retained the sky, track and source meshes. Chrome stationary sample about 200 FPS, same as baseline. Both camera modes rendered. No moving regression suite yet. The empty horizon limited the probe.
2. **9290af0 · landscape.** Compare one.png to two.png and twonear.png. Added original woodland atlas, bank relief, canopy shade, catch netting, posts, huts and distance signs. The greenery now appears across the shoulders. Compared with Oulton Park the hill is sparse and tree shapes repeat. Compared with Spa the wet surface lacks reflected detail. Masked quads were excluded from the AO override to prevent solid rectangular shadows. About 200 FPS stationary. No new shader error. Motion and impacts unverified at this stage.
3. **8a929c3 · track and wet film.** Compare two.png, rejected three.png and fix.png. The mirrored camera saw the underside of gravel, producing black patches. Removing ground layers corrected this. Reflections now break across the aggregate as in photo 06. Some patches still look deep. Replaced oversized kerb strips with sloped jointed segments and removed the road centre dashes. Kept course anchors. Projected the oriented footprint toward rails. About 200 FPS stationary and 199 FPS on a short moving test. A turn rendered and the car stayed inside the boundary. The 15 poses exposed thin grass, a hard soil transition, flat rotors and a misplaced inspection camera.
4. **a5f7cec · detail and cost.** Compare fixtire.png with fourtire.png, fixgrass.png with fourgrass.png. Added stationary red calipers, rotor drilling and sidewall rings, close-up paint variation and finer verge falloff. Wheel hubs remain plain compared with photo 03. Corrected the inspection view. Suppressed duplicate AO shadow updates and culled distant grass chunks. Stationary submissions fell from 389 calls and 3.70M triangles to 328 and 3.18M at the start. A short 1440p run reached about 200 FPS. Controls and camera switching worked. The enlarged kerb mesh no longer matched the previous small-geometry filter. Its paint still looked uniform in fourrail.png.
5. **27de48f · integration.** Compare fourrail.png and fourgrass.png with rail.png and grass.png. Selected worn paint by explicit material role, layered a rotated grass sample, added sheltered scrub and reduced blade height. Better transitions and more varied banks, still visibly repeated from wide.png. Post.png shows the fence and building now framed correctly. Validated the CC0 maps and sky by hash. A clean restore identified a combined roughness/AO file. Corrected the manifest and reran successfully for every available file. Tests below cover this renderer.

## Measured results

Production build, installed headless Chrome via Playwright, Windows ANGLE D3D11 on AMD Radeon RX 7700 XT, DPR 1, Ultra. Each moving test sampled 319 intervals following the pose suite. Read review/ultra-1920/metrics.json and review/ultra-2560/metrics.json. Times in ms. CPU includes renderer submission and possible driver waits. GPU queries are rolling means and include skipped probe frames. PMREM processing may be charged to the next pass using the map.

| Dimensions | FPS | median | p95 | CPU | probe | mirror | scene | AO | output | SMAA |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
|1920 × 1080|179.7|5.0|10.0|4.04|0.36|0.88|1.10|1.08|0.04|0.21|
|2560 × 1440|188.2|5.0|9.9|3.95|0.25|0.87|1.54|1.68|0.08|0.38|

1080p repeats varied from 147.6 to 199.9 FPS. Headless scheduling near 200 FPS and desktop load obscure throughput comparisons. The higher resolution increased scene and AO GPU times. Final sampled frames showed 324 draws, 3,279,704 triangles across passes, 114 geometries and 50 textures. Cube refresh frames can cost more. Shadow and vegetation costs are included in passes, not independently timed. VRAM bytes and long-session memory stability were not measured.

## Gates

- **A · Passed for the tested local asset set.** No production browser console, HTTP, shader or sampled GL errors. Color maps are sRGB, normal and roughness data linear. Background intensity 0.75, blur 0, exposure 0.86 and environment intensity 0.72 retained.
- **B · Not passed.** 68/100, with several categories below 8. Surface microstructure cannot replace missing geometry and glass thickness.
- **C · Not passed.** Better silhouette and depth. Two repeated tree cutouts, regular gravel, short grass clumps, sparse buildings and simplified steel joints are clear in side, wide, grass and rail.
- **D · Partial.** Sixty successive simulated 1/60 s frames at speed with a steering pulse passed GL, distance and FOV checks. Sampled views showed moving water highlights without large discontinuities. One second cannot exclude canopy shimmer, stepped cubemap changes, contact flicker or distant aliasing throughout a lap.
- **E · Short-run target passed.** Both Ultra tests exceeded 60 FPS. No sustained displayed-session, High or Extreme certification.
- **F · Passed sampled scenarios.** Acceleration, both steering directions, brake/reverse, camera toggle, reset and timing-line crossing exercised. HUD showed a timed best of approximately 16.55 s in a synthetic crossing test. The standard view stayed at 9.37763 m and 55 degrees. The alternate measured 5.36027 m and 62 degrees. Observed peak lateral displacement about 9.10 m. No escape in the tested impacts. No exhaustive every-angle collision proof or complete lap.

## Further work

The current execution budget did not support building and validating a varied library of close-range 3D vegetation, a replacement licensed car or a new outdoor irradiance bake. Next prioritize actual branched near trees with species LOD and measured alpha coverage, then wheel and glazing geometry and richer rail, drainage and ground transitions. Record a displayed full lap with timed probe events and compare per-frame crops of the roofline, rails and tree edges. The research covered selected engineering sources and the supplied photos. It did not exhaust every requested game, paper or circuit video.
