# Architecture — reusable principles and project template

Adapt this document at project inception. Keep only applicable guidance and record actual decisions; do not create empty folders or systems just to match a template. This is not a mandatory directory tree. Consult relevant sections as needed, not the whole document for every assignment.

## 1. Design principles
- Organize primarily by feature/domain, with shared infrastructure and cross-cutting systems where justified. Respect language, engine, editor, asset import and packaging conventions. When migrating stacks, reassess engine-dependent architecture and rebuild unsuitable systems around destination-native capabilities; retain transferable components only where they meet requirements.
- Separate independently changing responsibilities: domain/gameplay rules, presentation, input, content, persistence, platform services and lifecycle. Use explicit interfaces and clear ownership of mutable state. Prefer direct dependencies with clear direction over global managers or event buses used indiscriminately.
- Keep entry points focused on composition and lifecycle. Avoid circular dependencies, duplicated sources of truth and hidden initialization side effects. Keep abstractions proportionate to demonstrated needs. Fix underlying causes rather than layering patches; remove superseded implementations and references, and avoid unnecessary legacy compatibility layers. Refactor within the affected scope when architecture obstructs the task.
- Prefer cohesive modules over arbitrary file-size limits. Small private types belong beside their implementation; types shared within a feature belong in that feature; cross-feature contracts belong with their owner or a narrowly scoped shared contracts area. Respect language-specific file/class requirements. Avoid giant global types files and one-file-per-trivial-type fragmentation.
- Use meaningful names and consistent conventions. Strongly prefer proven engine-native or existing library capabilities when they meet quality and functional requirements. Justify custom implementations by concrete quality, functionality or performance benefits. Evaluate dependencies for maintenance, licensing, security and platform support; avoid unnecessary dependencies and remove unused ones safely. Name meaningful tunable parameters rather than scattering magic numbers.

## 2. Content and data
Keep authored player-facing text (dialogue, documents, emails, tutorials, objectives, hints, menus, subtitles and descriptions) separate from rendering and interaction code. Internal diagnostic strings need not be externalized. Choose JSON, Markdown, localization tables, engine-native resources/data assets or another appropriate format; do not require JSON universally.

Group content by ownership and editing patterns. Use stable IDs, explicit schemas or typed definitions, reference validation, and sensible defaults. Support localization where relevant; avoid duplicating authored text between UI and world representations. Keep secrets subject to gameplay visibility rules; client-side data is not a security boundary.

Use data-driven definitions for repeated tunable entities such as enemies, items, abilities, encounters and balance settings where useful. Keep behavior in reusable systems; avoid turning configuration into an unnecessary scripting engine. Keep user settings, save data and authored defaults distinct; version persistent formats when needed.

## 3. Game systems (when applicable)
- Gameplay owns rules and authoritative state. Presentation reads state and produces visual/audio feedback. Graphics quality must not change intended gameplay outcomes or hide required cues; preserve equivalent cues in fallback modes.
- Translate device input into semantic actions. Handle interruptions, focus, remapping and supported device differences. Keep simulation timing appropriate to the mechanic and independent of rendering frame rate where needed.
- Establish quality-critical mechanics with focused prototypes at representative final quality unless the owner explicitly approves simplification. Limit prototype scope rather than automatically reducing fidelity. Use measurable technical criteria and owner playtesting. Keep parameters tunable without rewriting unrelated systems. Use reproducible test scenarios and reference comparisons where appropriate.
- Keep scene/level composition, assets, prefabs and reusable behaviors organized according to engine conventions. Reuse suitable high-quality assets and systems without compromising visual variety. Maintain asset provenance, import settings and appropriate budgets. Use coherent materials, animation, lighting and audio consistent with the approved art direction.
- Separate startup, capability detection, configuration selection and expensive resource allocation. Avoid allocating high-quality resources for low-quality modes. Define supported fallbacks, loading and error recovery; release resources on lifecycle transitions. Measure representative CPU/GPU frame time, memory and loading behavior on target hardware. Do not promise support for untested platforms.

## 4. General reliability
Validate external input at trust boundaries; keep credentials out of source and client builds. Apply appropriate access control, error handling and logging without exposing sensitive data. Use reproducible dependency/build configuration and pin versions where appropriate. Avoid unrelated upgrades; justify required upgrades by quality, functionality, security or compatibility. Provide scoped diagnostic and developer tooling for reproducible scenarios, state inspection and controlled randomness where useful; isolate development-only capabilities from production. Design for testability of important domain rules, interfaces, integration paths and regressions. Favor risk-based tests that detect plausible consequential failures over trivial or redundant coverage. Use in-engine/runtime checks for presentation and interaction; scale verification to risk. Maintain a recoverable release process. Design for performance and representative visual quality from the outset. Address known platform limits early and optimize measured bottlenecks rather than speculative ones; do not silently reduce approved fidelity. Surface failures clearly rather than masking them.

## 5. Illustrative organization (not prescribed)
A feature-first project might have a core/composition area; features containing their own logic, private types, views and tests; shared contracts/utilities; rendering or presentation infrastructure; content; platform/persistence infrastructure; assets and tools. A Unity project may instead group feature scripts, prefabs and assets under engine-native Assets folders; Unreal, Godot and web projects should follow their own conventions. Do not duplicate feature UI in a global UI folder merely to satisfy a tree.

## 6. Project-specific architecture (complete with planning chat)
Replace the prompts below with concise actual decisions. Keep unresolved choices labeled and do not invent commands or supported platforms.

| Area | Project decision |
|---|---|
| Engine, language, versions | TBD |
| Target platforms and minimum hardware | TBD |
| Core experience and technical risks | Summarize technical implications of approved design supplied by the planning chat |
| Runtime lifecycle and composition | TBD |
| Module/feature ownership and dependency direction | TBD |
| State, input and simulation timing | TBD / not applicable |
| Rendering pipeline, quality modes and fallbacks | TBD / not applicable; reference project-specific GRAPHICS.md when applicable |
| Content format, IDs, validation and localization | TBD |
| Assets, import and licensing | TBD / not applicable |
| Persistence, networking and security | TBD / not applicable |
| Performance budgets and representative scenarios | TBD |
| Testing strategy and target-device coverage | TBD |
| Build, packaging and release approach | TBD |

### Actual repository map

- `src/main.js` composes the WebGL2 scene and runs the 120 Hz simulation separately from presentation.
- `src/italia.js` owns the Ferrari profile. `src/driving.js` consumes it and the track's nearest point, road width and rail limit, then publishes motion and contact state.
- `src/track.js` owns the curve and facility placements. `src/trackside.js` builds the facility meshes. `src/countryside.js` and `src/woodland.js` handle seeded landscape and tree construction.
- `src/audio.js`, `src/skidmarks.js` and `src/driving-effects.js` present the simulation state. `src/rain.js` shares impact timing between droplets and the road reflection shader. `src/forest-floor.js` places trackside nature meshes. `src/woodland.js` and `src/tree-lod.js` assign permanent tree detail by distance from the circuit and animate wind. See GRAPHICS.md for pass ordering and ASSET_CREDITS.md for media origins.
- `tools/driving.test.mjs` checks isolated handling scenarios. `tools/review.mjs` runs production browser checks against dist.

### Decisions and exceptions
Record consequential technical choices and their rationale, rejected alternatives only when useful, and known constraints. Update when architecture changes. Keep detailed subsystem notes near their owning modules if needed; link rather than duplicate. Put actual frequently used run/build/test commands in AGENTS.md or reference their authoritative location there.

Keep this document technically accurate as the implementation evolves. Codex maintains technical details; material architectural decisions require owner approval. Keep practical setup, controls, release information and applicable licensing in README.md; keep creative design and backlog in the designated planning context, not separate repository documents.
