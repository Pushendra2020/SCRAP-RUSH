# SCRAP RUSH — Implementation and testing plan
Deadline: 31 December 2026, 11:59 PM IST (official submission site). Prioritize full playable vertical slice before optional features. Status starts NOT STARTED; actual progress belongs in context.md.

## Phase 0 — Repository and foundation
- Inspect existing code and constraints; do not overwrite unrelated files. Add docs to root if missing.
- Scaffold Vite/TS/Three.js and browser-compatible physics; install tested minimal dependencies and lockfile, test scripts, config. Define game state, input, camera and settings. No dependence on assets at startup.
- Verify dev, typecheck, build, browser canvas and placeholder start/pause.
Gate: local browser opens and stable scene renders; docs/context updated.

## Phase 1 — Fun driving prototype (highest priority)
- Construct one dense district with simple geometry, connected roads, slopes, grass, ramps, props and solid buildings.
- Player controls, arcade handling, mass, drift, braking, collision and camera/occlusion. Health feedback, game HUD.
- One hostile vehicle follows; basic firing, collision impact, enemy damage, scrap pickup, end/restart. Use visible placeholders.
Gate: play at least two rounds; controls responsive, drift/slope/collision fun, no stuck keys; first complete loop. Record evidence and issues. Tune controls before expanding.

## Phase 2 — Combat + physical upgrades
- Heat/cooldown system, 3 weapon branches, modular visual attachment and stat/mass changes.
- Garage UI with 3 offers, scrap purchase and stat comparisons. Repair/cooling and workshop service types. Pause/resume and no purchase exploit.
- Scout, gunner, rammer AI, bounded director and rewards, score/results/restart.
Gate: earn scrap, purchase one light and one heavy build in test, verify handling/firepower differences; overheat and recover, repair, distinct enemies, escalating challenge and game-over/restart. Test insufficient funds and duplicate activation.

## Phase 3 — Endless dense city & environmental combat
- Chunk templates downtown, industrial, residential/park; seeded seam-connected roads and elevation, preload/unload, service placement.
- Add off-road routes, ramps, diverse buildings/street details; small destructibles, debris cap and meaningful shortcuts.
- Enemy spawns/navigation aware of road graph; minimap or service arrows; verify no unreachable services.
Gate: drive through at least 20 chunks and multiple districts; no major seam/gap/empty districts, bounded object counts, preserve controls and playable loop. Run seeded generation tests.

## Phase 4 - Visual and audio pass
- Owner revision 2026-12-29. First verify auto-opening at 33% footprint overlap, one visit per garage including skips, instant road repairs and no respawn on backtracking. Emphasize progressive vehicle damage and grounded materials.
- Select vetted free assets using ASSET_POLICY, record manifest entries first; optimize GLB/PBR maps, use original procedural variants where needed. No asset packs that impose unwanted terms.
- Grounded visual style, lighting, wear, camera, damage props and VFX; responsive HUD, result screen, garage preview. Engine/impact/weapon SFX; optional original music only if time.
- Add quality settings, volume/mute, controls/goal screen, reduced effects, desktop requirements and credits.
Gate: gameplay still works with replacement assets, fallback if missing, check performance in low/medium settings. All shipped assets have evidence and required credits. No third-party brands or copied content.

## Phase 5 — Release gates (mandatory)
- Test complete path twice on production preview: start, drive/drift, combat, loot, upgrade, repair/cool, death, results, restart. Run typecheck/tests/build and verify no blocking console errors.
- Stress ~10 min, several restarts, focus loss, pause/resize, invalid/denied localStorage. Inspect chunk counts, FPS, size, collision and spawn stability. Test at least Chrome/Edge (other browsers if feasible); state actual browsers/devices tested.
- Finish credits/license manifest and remove unused unverified files. Record git changes, current status, outstanding limitations and public testing steps in context.
- Owner-authorized public deployment via ChatGPT Sites if viable or static hosting. Ensure no sign-in, installation/payment or API key required. Open public link while signed out/private browsing. Explain goal, how to finish run and restart, controls/device requirements.
- Owner submits at https://www.astragamechallenge.com/submit using registration email. Include public game link, one-line pitch, optional short recorded demo. Keep link online. Do not submit automatically without owner request.

## Optional extensions (only after a tested MVP)
Elite hunter/boss, convoy/drop/roadblock events, construction/market districts, daily challenge, alternate chassis unlocks, extra weapons, larger destruction effects, gamepad/touch. Add one at a time and re-run release gates. Avoid multiplayer, full city destruction, procedural AI runtime calls, heavy open-world simulation, or large external asset downloads before release.

## Suggested acceptance checklist
- [ ] New browser visitor can immediately play.
- [ ] Driving feels responsive without polished assets.
- [ ] Different weights alter both fighting and driving.
- [ ] Real drift, slopes/ramps and off-road grip.
- [ ] Connected endless chunks and dense points of interest.
- [ ] Enemy variety and readable scaling threat.
- [ ] Scrap, garage, repairs, cooling and weapon heat.
- [ ] Destruction and score feedback; complete round and fast restart.
- [ ] Tested performance / no unbounded resource growth.
- [ ] All content owned or permission verified; credits present.
- [ ] Goal, controls, device requirements, public signed-out link verified.

## Owner sequencing revision, 2026-12-29
Owner has played and validated driving and enemies. Address repeated layouts, road relief, fixed camera angle and jump readability before Phase 2. Verify deterministic regeneration, edges, ramp and aim projection, then execute the Phase 2 gate including time-based difficulty. Remaining Phase 3 and release checks still apply.

## Phase 4 playtest revision, 2026-12-29
Verify wall immunity, fewer simultaneous enemies, quicker upgrades, aim assistance with cover, water crossings and audio lifecycle in automated tests. Owner handles browser testing and mix feedback. Release gates remain open.
