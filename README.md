# APEX — Circuit One

[Play the private deployed Site](https://apex-field-circuit-adi.safealbatross4.chatgpt.site) (owner access required).

A desktop and mobile WebGL2 free-practice session on a closed rural circuit. This is a work in progress. See [visual results](GRAPHICS_ITERATIONS.md) for limitations.

## Local setup

Use Node 22.12+ and a recent WebGL2 browser.

```sh
npm ci
npm run assets
npm run dev
```

Open the Local URL printed by Vite. Existing local files are preserved. The asset command installs the Three.js Draco decoder and downloads checksum-verified CC0 terrain maps and sky. The owner authorized including the supplied Ferrari model in this repository and the private Site. See [credits](ASSET_CREDITS.md).

W or ↑ accelerates. S or ↓ brakes and reverses. A/D or ←/→ steer. Space pulls the handbrake. Esc pauses and provides volume, render scale, ambient occlusion, grip assist and restart. R resets. F8 toggles ambient occlusion. The fixed chase view uses 62 degrees in landscape and widens on narrow portrait screens.

White boards count down the remaining metres to the yellow direction chevrons at corner entry. Use them as reference points and choose when to brake based on your speed. Short approaches have fewer boards.

The Ferrari profile lives in src/italia.js. The seven-speed automatic uses per-gear speed limits. Brake before a bend and ease off as you turn in. A short Space tap loosens the rear. Countersteer to recover. Holding Space stops without engaging reverse.

Start Engine activates local Web Audio recordings including a Ferrari 458 with aftermarket exhaust. Audio is suspended while paused or when the tab is hidden. Retain the [recording credits](ASSET_CREDITS.md) with any distribution.

Touch devices start on Low. Landscape is recommended. Hold either steering button together with Gas, Brake or Handbrake. The upper-left controls pause or reset. Brake also reverses after a stop.

Choose Low, Medium, High, Ultra (desktop default) or Extreme from Settings on the start screen or Graphics in the pause menu. Apply & Reload restarts the session with the selected preset in the URL (for example `?quality=medium`). Low uses direct rendering without live reflections or post-processing. Medium restores reflections and shadows. Both use smaller textures and simplified vegetation. For static hosting run `npm run build` then `npm run preview`. Check redistribution rights for all local assets before publishing dist.

## Reproduce the review

Run `node --test tools/driving.test.mjs` for focused handling and rail checks.

For touch emulation run `npm run build` then `node tools/mobile.mjs`. For desktop checks install Chrome, run `npm run build`, then `npm run review -- 1920 ultra motion` or `npm run review -- 2560 ultra`. The test serves dist on loopback and writes PNGs and JSON under review. The optional motion sequence adds 60 JPEG frames. Review output is ignored by Git. The metrics include headless requestAnimationFrame intervals, CPU submission time, WebGL counters and GPU timer queries when supported. These short tests are sensitive to desktop load, refresh scheduling and shader warm-up.

See [architecture](ARCHITECTURE.md) and [graphics](GRAPHICS.md).
