# SCRAP RUSH — Technical Architecture
Version 0.1 | 2026-12-29 | Proposed baseline; inspect repo before choosing exact dependencies.

## 1. Stack and deployment
Vite + TypeScript, Three.js actual 3D geometry with orthographic camera, Rapier (browser WASM) if compatible with host, otherwise a documented lightweight arcade collision implementation; no backend. Native DOM/CSS HUD/menu, Web Audio playback, localStorage for settings/high score/seed (guard errors). Pin tested deps and retain lockfile/licenses. Build static bundle to dist/; public ChatGPT Sites if compatible or static host such as Vercel. No server, auth, secrets, paid APIs or CDN runtime requirement. WASM and assets must be included in deploy output and work from correct base URL.
Use original/freely licensed assets as specified in ASSET_POLICY. Download only verified permitted assets through authorized routes; runtime self-host asset files, do not hotlink.

## 2. Proposed repository layout
```
AGENTS.md
context.md
GAME_DESIGN_DOCUMENT.md
TECHNICAL_ARCHITECTURE.md
DEVELOPMENT_PLAN.md
ASSET_POLICY.md
ASSET_MANIFEST.md
IMPLEMENTATION_PROMPT.md
src/
  main.ts
  game/ Game.ts, GameState.ts, clock.ts, config.ts, rng.ts
  world/ ChunkManager.ts, roadGraph.ts, districtTemplates.ts, Terrain.ts
  physics/ PhysicsWorld.ts, VehicleController.ts, collisions.ts
  entities/ Player.ts, Enemy.ts, Projectile.ts, Scrap.ts
  systems/ CombatSystem.ts, EnemyDirector.ts, AISystem.ts
           UpgradeSystem.ts, ServiceSystem.ts, ScoreSystem.ts, DestructionSystem.ts
  render/ Scene.ts, CameraRig.ts, AssetLoader.ts, EffectsPool.ts
  ui/ Hud.ts, Menu.ts, Garage.ts, Results.ts, settings.ts
  audio/ AudioManager.ts
  persistence/ storage.ts
public/assets/
tests/
docs/decisions/
```
Illustrative paths, not a mandate to split into tiny files. Keep modules cohesive. Separate state/simulation from renderer/UI; event-driven notifications for pickups, hit, destruction, purchase, game-over. Central config for tuning, strict TS types, avoid global mutable state.

## 3. Main loop / state
Use requestAnimationFrame; fixed simulation timestep 1/60 s, clamp large elapsed delta and max substeps; render interpolated visual transforms. Update input -> director/chunk management -> AI and vehicle controls -> physics step -> contacts/projectiles -> pickups/services -> score/death -> render/HUD. UI refresh at reasonable rate, not per entity per frame. Seed RNG for layout; use separate RNG streams for encounters so rendering/asset load cannot alter map.
App states: loading -> menu -> playing <-> paused / garage -> results -> new playing. Pause freezes simulation, active time, spawns and cooldown; clear held controls on blur/pause. Results stops spawns. Restart tears down run-specific entities, listeners, physics bodies, timers, chunk references, pools as needed and resets RNG; retain settings and best scores. Explicit dispose on app shutdown. Do not simulate when hidden unless designed.

## 4. Coordinates and physics
Y-up world, XZ ground, approximately 1 unit = 1m. Use native rigid bodies for player/enemy and simplified colliders; static terrain mesh or heightfield, static collision shapes for buildings, dynamic boxes for selected props. Arcade vehicle controller may use raycasts/contact probes or simplified chassis forces rather than full wheel simulation. Tune longitudinal throttle/brake, lateral velocity reduction, handbrake slip, yaw response and suspension. Avoid frame-dependent force. Separate render meshes and collision proxies. Keep important colliders active in collision margin ahead of player. Make projectile hit detection swept/raycast where fast movement would tunnel. Collision groups exclude own projectiles and irrelevant pairs. Cap impulse/damage, debounce sustained contacts.
VehicleStat object: base chassis health, mass, acceleration, maxSpeed, steering, grip, brake, suspension, booster; weapon fireRate, damage, projectileSpeed, recoil, heatPerShot, range; cooling, armor. Derive effective stats from base + installed parts in one function; clamp and test. Update both bodies/visual attachments on purchase; preserve proportional health or explicit maxHP delta, never silently full-heal. Armor mitigation capped. HUD uses same derived stats as simulation.

## 5. Endless streaming
Suggested chunk size 96–128 world units; start with 3x3 active grid around player plus prefetch ring if benchmark allows. Stable chunk key (cx,cz), seed hash(worldSeed,cx,cz), seeded PRNG. Road edge connections generated from shared canonical boundary key, so both adjacent chunks use identical exit positions and boundary height. Prefer globally continuous primary road grid with seeded internal segments and curated district templates. Define road graph nodes/edges; validate adjacency and reachability before placing services or spawn anchors. Reserve road/sidewalk/park/garage volumes; prevent overlap. Elevation function globally continuous or matched boundary samples; use smooth seams/curvature, build roads on terrain. Reproducible layout for reloading chunks; retain sparse changes (destroyed props) only for bounded recent chunks, document distant reset policy.
Generate near-to-far in time-budgeted stages (layout, collision, render, props). Never block a frame for many assets. Predict movement to prefetch; if needed temporarily constrain speed only at safe boundary via preload buffer, not invisible walls. Unload distant chunks after hysteresis; release physics/render references without disposing shared geometry/material cache prematurely. Rebase origin if precision becomes problem in long runs; keep logical coordinates and physical offsets distinct.
Use instanced meshes for common props, building facades, trees, road surfaces; authored template landmarks. Place garages along connected drivable roads; deterministic distance guarantee or recovery path and indicators. Keep chunk generation bounded and avoid unbounded lists of visited chunks.

## 6. Entities and systems
IDs stable per run; explicit lifecycle spawn/active/despawn. Object pools for projectile meshes, scrap, particles, debris, enemies where appropriate; reuse/reset state fully. Separate entity models from colliders and dispose on despawn.
EnemyDirector budget based on active time, threat, active cap and district road anchors; no visible spawn or unreachable anchor. Enemy state machine: pursue, steer/avoid, attack, recover, stuck/unload. Road graph waypoints (local A* if needed) plus steering and obstacle avoidance; path recalculation staggered 3–5 Hz, not every frame. Spawn outside visible viewport with distance cap, clear anchor; despawn far enemies with no reward unless actually defeated. Cap projectile/particle/debris counts; bounded distance/lifetime.
Combat: fire cooldown, heat gate, raycast to ground for aim, projectile sweep/hits, damage event and destroy event idempotent, pickup spawn once. Friendly NPC machines only; no civilian simulation needed.
Services: automatic oriented chassis overlap against the painted pad at 33% coverage, eligibility and costs via config, offer generation via dedicated seeded RNG, atomic purchase and stock, UI diff/confirmation. Don't spend scrap for invalid upgrade. Health changes capped and heat respects overheat reset.
Score: event-based, bounded combo timer, near-miss pair cooldown, no duplicate points after restart. localStorage versioned schema, malformed data fallback.

## 7. Rendering / art pipeline
- Target grounded realistic materials at low-medium geometry complexity. GLB/glTF with reasonable LODs; correct scales, axes and pivots. Hide third-party logos. Separated attachment points on chassis for upgrades.
- Prefer 512/1024 textures, limited 2K hero materials if profiling supports; compressed texture/mesh pipelines if compatible. Avoid extreme 8K source sizes in public bundle. Mesh instancing, merged static geometry per chunk where helpful.
- Lighting: directional sun + ambient/HDR environment, small shadow budget around player, contact shadows as needed. Exposure/tone mapping balanced, avoid ugly pure-black areas. Fading occlusion materials must not affect collision. Quality options low/medium/high, dynamic pixel ratio cap (e.g. 1.25–1.75), shadow/effect toggles; don't depend on expensive postprocessing.
- VFX: pool sprites/particles, skid decals with lifetime/cap, short flash, sparks, debris, smoke. Use progressive material/damage indicators rather than costly deformable simulation. Keep visibility and reduced motion accessibility.
- Audio: after explicit player gesture, engine tone/sound varies by speed, fire/pickup/crash and UI cues; cap polyphony, volume and mute; no blocking audio fetch. Use original audio or allowed SFX and authorized user-provided music, per policy. Fallback silent if unavailable.
- Loading: first-play bundle prioritize core assets, graceful fallback geometry and progress state, preload necessary WASM. No network calls in gameplay.

## 8. Performance and verification targets
Provisional: aim ~60 fps on modern desktop, >=30 fps on modest hardware with low settings; owner has GTX 1050 Ti / 8 GB RAM, prioritize this class. Measure actual FPS/frame timing, don't promise device performance untested. Target initial playable download <25 MB if practical (prefer <12 MB core), cap active patrols at four, debris ~40, projectiles ~80 and particles dynamically. Use profiling; change budgets only when justified. Stress play 10+ min or automated simulation, cross 20+ chunks, restart 5 times; verify bounded counts and comparable frame timing.
Automated tests: RNG/chunk seam determinism, road reachability, vehicle stat calculations, heat release, purchase validity, spawn constraints, scoring/deduplication, state/restart and storage parsing. Browser smoke tests: first run, movement, drift, combat, upgrade, service, death, restart, pause and focus, resize, network errors. Use real browser when available; record exactly what tested and what not. Typical commands npm ci, npm run dev, npm run typecheck, npm run test, npm run build; implement scripts as needed. Verify static preview and signed-out public URL after authorized deploy. Document limitations.

## Implementation revision, 2026-12-29
Before Phase 2, bring forward the requested world variety and depth work. Use canonical street-edge decisions, a continuous seeded two-axis height field shared by the physics probes and terrain mesh, and sparse marked ramps. Maintain a guaranteed first jump. Align the camera, occlusion and aim ray to one fixed oblique orientation. Cap the encounter director and scale only on simulation ticks. Keep the 3 by 3 active window and release tile-specific geometry and textures on eviction.

## Phase 3 interaction rules, 2026-12-29

Track the magnet lock and progress on each drop in simulation time. A lock survives range and line-of-sight changes. Bound loose scrap and debris, and remember broken or damaged props for the 64 most recently changed lots of a run. Beyond the history window, unloaded lots may regenerate. Use deterministic prop IDs and remove collision and visual geometry together. Never award repeated destruction credit for an already broken prop.

## Service revision, 2026-12-29
Pause on the first qualifying fixed tick, even during turbo. Retire the site on purchase or exit, clear all world and HUD markers, then guide the player to another location. Record only consumed service bits per 4 by 4 group of lots for this run, independent of streamed scenery history. No retained chunks. Full health preserves roadside kits. Appearance follows current HP as a fraction of equipped maximum for both factions. Generate original non-musical Web Audio effects locally after user input.

## Owner playtest revision, 2026-12-29
Separate water collision and routing from sight lines. Keep one deterministic height field for raised decks and vehicles. Use gesture-activated Web Audio music scheduled by threat level and bounded procedural impact voices. Player aiming and HUD share target resolution.
