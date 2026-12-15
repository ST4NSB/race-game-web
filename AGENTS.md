# Project implementation guide

- Build: `npm run build`; dev server: `npm run dev`.
- Entry: `src/main.js`; circuit geometry and surface generation: `src/track.js`; vehicle geometry: `src/car.js`; UI: `index.html` + `src/style.css`.
- Preserve the focused driving vertical slice and existing keyboard controls while iterating on rendering and vehicle feel.
- Use desktop WebGL2 as primary target. Verify with a real browser when possible and do not claim photorealism without representative hardware visual review.
