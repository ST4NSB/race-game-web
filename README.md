# APEX — Circuit One

A desktop WebGL2 free-practice session on a closed rural circuit. This is a work in progress. See [visual results](GRAPHICS_ITERATIONS.md) for limitations.

## Local setup

Use Node 22.12+ and a recent desktop browser.

```sh
npm ci
npm run assets
npm run dev
```

Open the Local URL printed by Vite. Existing local files are preserved. The asset command installs the Three.js Draco decoder and downloads checksum-verified CC0 terrain maps and sky. Supply the original licensed Ferrari model locally at `public/assets/ferrari.glb`. This file was already present on the development machine. It is excluded from distribution pending license confirmation. Without it the game uses the procedural prototype and the Ferrari review will fail. See [credits](ASSET_CREDITS.md).

W or ↑ accelerates. S or ↓ brakes and reverses. A/D or ←/→ steer. Space pulls the handbrake. Esc pauses and provides volume, render scale, ambient occlusion, grip assist and restart. R resets. F8 toggles ambient occlusion. The only chase view is fixed at 62 degrees.

Arcade vehicle tuning lives in src/driving.js. The seven-speed automatic uses per-gear speed limits. Engine and tire sounds are synthesized in Web Audio after Start Engine.

Use `?quality=high`, `?quality=ultra` (default) or `?quality=extreme`. For static hosting run `npm run build` then `npm run preview`. Check redistribution rights for all local assets before publishing dist.

## Reproduce the review

Install Chrome, run `npm run build`, then `npm run review -- 1920 ultra motion` or `npm run review -- 2560 ultra`. The test serves dist on loopback and writes PNGs and JSON under review. The optional motion sequence adds 60 JPEG frames. Review output is ignored by Git. The metrics include headless requestAnimationFrame intervals, CPU submission time, WebGL counters and GPU timer queries when supported. These short tests are sensitive to desktop load, refresh scheduling and shader warm-up.

See [architecture](ARCHITECTURE.md) and [graphics](GRAPHICS.md).
