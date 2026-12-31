# SCRAP RUSH — Asset and dependency register
Status: Pre-release prototype, original procedural assets and one runtime dependency.
Agent: update this register before importing each asset, and maintain actual licenses and credits.

| ID | Asset title / type | Author / provider | Exact item URL | License & version | Evidence URL/file + verified date | Shipped path | Modifications | Required credit / obligations | Status |
|---|---|---|---|---|---|---|---|---|---|
| SR01 | Chassis, turret, patrol, buildings, trees, props, road textures, effects | SCRAP RUSH project | src/art.ts, src/district.ts, src/scene.ts | Original project work | Procedural Three.js meshes and Canvas 2D drawing, 2026-12-29 | bundled JS | No outside inputs | No third-party art | Integrated |
| SR02 | Wordmark, icons, HUD and menus | SCRAP RUSH project | index.html, src/style.css, src/app.ts, src/hud.ts | Original project work | HTML, CSS and system font stack, 2026-12-29 | HTML/CSS/JS | No outside inputs | No fonts distributed | Integrated |
| SR03 | Neighborhood landmarks, road variants, ramp trim, garage pads, vehicle modules and warning effects | SCRAP RUSH project | src/district.ts, src/art.ts, src/scene.ts, src/hud.ts, src/style.css | Original project work | Seeded geometry, canvas paint, CSS and Three.js primitives, 2026-12-29 | bundled JS/CSS | No external inputs | No third-party content | Integrated |
| SR04 | Destructible scenery, landmarks, pickup trails, shock rings and debris | SCRAP RUSH project | src/district.ts, src/scenery.ts, src/scene.ts | Original project work | Three.js geometry, procedural canvas graphics and materials, 2026-12-29 | bundled JS | No external inputs | No third-party content | Integrated |
| SR05 | Repair kits, garage markings, paint wear, vehicle damage, smoke and street surfaces | SCRAP RUSH project | src/art.ts, src/district.ts, src/scene.ts, src/hud.ts, src/style.css | Original project work | Procedural geometry and textures, 2026-12-29 | bundled JS/CSS | No external inputs | No third-party content | Integrated |
| SR06 | Engine, drift, pickup, impact, garage and weapon effects | SCRAP RUSH project | src/audio.ts | Original project work | Non-musical real-time Web Audio synthesis, 2026-12-29 | bundled JS | No samples | No third-party content | Integrated |
| SR07 | Reinforced chassis, automatic gun, energy traces, bridge, water and garden | SCRAP RUSH project | src/art.ts, src/scene.ts, src/district.ts, src/water.ts | Original project work | Procedural geometry and paint, 2026-12-29 | bundled JS | No external inputs | No third-party content | Integrated |
| SR08 | Adaptive chase score | SCRAP RUSH project | src/score.ts | Original project work | Web Audio sequencing and synthesis from scratch by owner request, 2026-12-29 | bundled JS | No outside inputs | No third-party recordings | Integrated |
| SW01 | three@0.179.1 | Three.js authors | https://www.npmjs.com/package/three/v/0.179.1 | MIT | Inspected upstream package.json, LICENSE and build headers 2026-12-29. See vendor/three/LICENSE and public/licenses/three.txt | JS and licenses/three.txt | Local package reduced to two unmodified ES modules and minimal metadata | Retain MIT notice, included in both builds | Verified |
| SW02 | vite@7.3.8 | Vite contributors | https://www.npmjs.com/package/vite/v/7.3.8 | MIT | Inspected npm package and LICENSE.md 2026-12-29 | Build only | None | Retain notice if distributing tool | Verified |
| SW03 | typescript@5.9.3 | Microsoft | https://www.npmjs.com/package/typescript/v/5.9.3 | Apache-2.0 | Inspected npm package and LICENSE.txt 2026-12-29 | Build only | None | Retain license when distributing tool | Verified |

For original generated material, record creator/generation method and date, source inputs and relevant usage terms. For software dependencies, use title/package@version, repository/license URL, lockfile and notices. Do not mark verified without individually inspecting the source. Candidate sites listed in ASSET_POLICY.md are not selected assets.

## Credits for game
Original adaptive score, effects, vehicles, environment and UI created in code for SCRAP RUSH. Rendering uses Three.js by the Three.js authors (MIT). The credits link to the shipped license. No third-party art, music, recordings or fonts. Build tools and their transitive dependencies remain in node_modules, versions and registry integrity in package-lock.json. See docs/licenses/build.md for local checks.

