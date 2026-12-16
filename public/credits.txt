# Asset inventory

- [Seated racing driver by Innerscene](https://www.innerscene.com/tools/library/3d-parts/race-car-driver-in-suit-and-full-face-helmet-upright-saloon-572929c6) — CC0-1.0, original GLB in public/driver.glb. Scaled, positioned and animated by mesh group at runtime.

The working copy had an untracked public/assets directory at 390bf92. The asset directory is now included for reproducible builds. tools/assets.json records exact sources and SHA-256 checksums. The installer skips existing files. The following [Poly Haven CC0 assets](https://polyhaven.com/license) matched the provider's metadata byte for byte. Full-size assets use local filenames. The mobile directory contains downscaled JPEG copies of the terrain textures and sky.

| Asset and source | Creator | Use |
| --- | --- | --- |
| [Overcast Soil Pure Sky](https://polyhaven.com/a/overcast_soil_puresky) | Sergej Majboroda and Jarod Guest | 4K HDR background and environment |
| [Asphalt 02](https://polyhaven.com/a/asphalt_02) | Rob Tuytel | 2K diffuse, OpenGL normal and combined roughness/AO JPEGs |
| [Grass Path 2](https://polyhaven.com/a/grass_path_2) | Rob Tuytel | 2K diffuse, OpenGL normal and roughness JPEGs |
| [Gravel Floor](https://polyhaven.com/a/gravel_floor) | Matterfield and Jenelle van Heerden | 2K diffuse, OpenGL normal and roughness JPEGs |

- [Ferrari 458 Italia](https://sketchfab.com/models/57bf6cc56931426e87494f554df1dab6) credited to vicent091036 by the [Three.js car example](https://github.com/mrdoob/three.js/blob/r187/examples/webgl_materials_car.html). User-supplied local GLB. Original listing unavailable during verification. Project owner confirmed permission for this GitHub repository and the private ChatGPT Site. This does not grant further redistribution rights. Runtime changes include normalization, wheel pivots, materials and calipers. No automatic download.
- [Google Draco](https://github.com/google/draco), Apache 2.0. Decoder copied unchanged from the installed [Three.js r187 package](https://github.com/mrdoob/three.js/tree/r187/examples/jsm/libs/draco/gltf) for local GLB decoding.
- public/woodland.webp is original image generation output created for this project with OpenAI image generation, converted to WebP with alpha. Two tree cutouts used on instanced cards and as low scrub. No third-party stock image or reference photo included.
- Circuit geometry, signs, shader masks, contact texture and other procedural details generated in code. The supplied racing images and reference board informed review only. Existing optional Google Fonts remain externally hosted.

## Local driving audio

The mono Vorbis clips in public/sound are excerpts with level adjustments, loop crossfades and encoding changes. Playback layers and pitch depend on the simulation.

- start, idle, low, mid and high — [Ferrari 458 Italia with Fi Exhaust](https://commons.wikimedia.org/wiki/File:Ferrari_458_Italia_with_Fi_Exhaust_-_engine_and_exhaust_sound_%28YouTube_bGvBhSWv1dw%29.opus) by FiExhaust, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). The Commons listing identifies this license and notes that source license review is pending. Excerpts start at 14.43, 2.55, 25.5, 112.9 and 109.3 seconds respectively. Aftermarket exhaust.
- skid — [Tires Squealing](https://soundbible.com/1178-Tires-Squealing.html) by Mike Koenig, loop edit by qubodup from [Car Tire Skid Squealing](https://opengameart.org/content/car-tire-skid-squealing), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).
- rain — [AMB Rain Loop 2](https://opengameart.org/content/amb-rain-loop-2) by Kresiek the Furry, CC0. Also pitch shifted for wet-road wash.
- birds — [Park Ambiences](https://opengameart.org/content/park-ambiences) by Thimras, CC0.
- hit and ring — bong1 and clink2 from [Metal Impact Sounds](https://opengameart.org/content/metal-impact-sounds) by BMacZero, CC0.

## Track detail scans

The following 1K diffuse JPEGs in public/detail are unchanged [Poly Haven CC0 assets](https://polyhaven.com/license). Checked against the original file hashes.

- [Brown Mud 02](https://polyhaven.com/a/brown_mud_02) by Rob Tuytel, for the runoff, bare patches and vehicle grime mask.
- [Jolcham Oak Bark 01](https://polyhaven.com/a/jolcham_oak_bark_01) by Charlotte Baglioni, for fallen wood.
- [Painted Plaster Wall](https://polyhaven.com/a/painted_plaster_wall) by Amal Kumar, for trackside surface variation and relief.

### Forest floor and tree views

Poly Haven CC0 assets in `public/nature`

- [Tree Small 02](https://polyhaven.com/a/tree_small_02) by Rico Cilliers. Four orthographic renders of the textured model, packed into canopy.webp. The same CC0 source provides the simplified branch and trunk geometry in broadleaf.gltf and broadleaf.bin, bark textures, and four rendered leaf clusters in sprays.webp. Mesh simplification used the meshoptimizer module bundled with Three.js.
- [Fern 02](https://polyhaven.com/a/fern_02) by Rob Tuytel and Rico Cilliers. 1K glTF with a separate alpha map.
- [Rock Moss Set 01](https://polyhaven.com/a/rock_moss_set_01) by Kless Gyzen. 1K glTF.
