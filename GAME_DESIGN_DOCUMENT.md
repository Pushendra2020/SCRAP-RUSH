# SCRAP RUSH — Game Design Document
Version 0.1 | 29 December 2026 | Owner: Pushendra Vedak

## 1. Product vision
An endless open-city vehicular combat roguelite with responsive arcade driving, physics-based interaction, scrap collection and meaningful physical vehicle upgrades. A player drives, drifts, destroys hostile automated vehicles, collects their scrap, visits garages to build a personalized vehicle, and survives escalating pursuit. A run ends when the vehicle loses all health; restart immediately with a new seeded city.

**Signature:** Your build determines how you drive AND how you fight.
**Pitch:** Drift through an endless destructible city, harvest scrap from relentless enemies, and transform your vehicle into a custom fighting machine — but every upgrade changes its handling.

Not a puzzle, circular arena, fixed-level campaign, car-chain game, or recreation of another title. Prioritize "one more run" through short restarts, responsive action, build variety, enemy encounters and personal improvement, not manipulative retention.

## 2. Player experience
- Opening: clean menu, Play, How to Play / controls, settings, personal best, credits. No account.
- Start in a safe road segment with a basic unbranded vehicle, an armored body and roof laser, full health, zero scrap and visible nearby routes. First hostile vehicle appears after a short grace period (5 seconds).
- Explore, engage or evade enemies, collect scrap, choose garage upgrades, navigate terrain, repeat under rising threat.
- Win a survival milestone (e.g. survive 3 minutes; optional escalating milestones) but continue indefinitely if desired. Explicit game-over screen on zero health with survival time, score, eliminations, build, distance and personal best; one-click restart. No reload required.
- Early target: an unfamiliar player understands movement, firing and scrap within 20 seconds; reaches first upgrade after one scout and a garage visit. Target engaging 3–8 minute early runs; endless is still supported. Values are playtest hypotheses.

## 3. Controls and camera
Desktop: W accelerate, S brake/reverse, A/D steering, Space handbrake/drift, mouse aim, left mouse fire, Shift turbo, automatic garage entry, Esc pause, R restart only at results (or confirmation during a run). Arrow keys alternate driving. Optional mouse assistance corrects near misses within 10 degrees and 5 m lateral distance. A teal outline marks the current target. Respect focus loss, prevent stuck input, no unintended page scrolling during play.
Vehicle heading and independent turret aim are separate; mouse raycast to driving surface, not arbitrary roof geometry. Camera: angled orthographic top-down / isometric-like, actual 3D world, smooth follow with look-ahead; adjust zoom slightly by speed and accessible settings. Avoid camera nausea. Fade occluding buildings near player; never hide nearby enemies or collision hazards unexpectedly.

## 4. Driving / physics
Arcade dynamics with believable weight; not a simulation of a real vehicle. Acceleration, braking, reverse, speed-dependent steering, grip/slip, controlled drift, mass, mild suspension, hill traction, jumps and landings, bounded recoil, impact feedback. Handbrake reduces lateral grip; steer and throttle to recover. Terrain: paved road high grip, grass/dirt lower grip, gravel moderately slippery; ramps and slopes transition smoothly. Vehicle weight affects acceleration, steering response, braking distance and inertia; engine/tires/suspension can compensate, but heavy builds retain tradeoffs.
Collision categories: vehicle, solid building, destructible prop, terrain, trigger, projectile. All building and shoreline impacts slow or deflect the car without HP loss. Enemy attacks, vehicle rams and shock cells still damage it; use impact thresholds/cooldowns. Large impacts produce non-graphic sparks, paint/scuff/deformation proxy, debris and camera feedback. Light vehicle can squeeze through optional alleys or jump shortcuts; heavy can break selected barriers, not every structure.

### Initial balance (tunable; do not hard-code scattered numbers)
Base: 100 HP, 100 mass index, speed 22 world-units/s, acceleration 10, turn response 1.0, heat capacity 100. World unit approximately metre. Use normalized arcade values.
- Engine tier: +10–15% acceleration and +5–8% speed; small mass.
- Armor tier: +20–30 max HP plus mild resistance, +15–20 mass.
- Heavy mass penalty: effective acceleration and turn response scale by referenceMass / mass (clamped); speed decreases more gently, tire grip and brakes independently tuneable. Never make a build immobile.
- Tire tier: increases lateral traction and off-road handling; suspension improves landing stability; cooling reduces heat generation or increases cooldown; turbo lasts ~2 s with ~8 s recharge. No fuel consumable for MVP (avoid interrupting action). Reserve fuel experiments for later.
- Repair station restores ~35% of max HP at a scrap cost; no free infinite healing. Use time/cost/stock limits.
- Vehicle model clearly shows weapon, armor and other selected changes; update collider/mass consistently where applicable.

## 5. Combat and weapon evolution
Fictional sci-fi weapon modules only. Start with Arc Laser; garages offer upgrade branches. Projectiles/hitscan abstraction is acceptable; enemy hit feedback, recoil, muzzle flash, visible health feedback and distinct attack cadence.
| Module | Hit damage | Rate/s | Weight | Heat / shot | Identity |
|---|---:|---:|---:|---:|---|
| Arc Laser | 12 | 4 | +10 | 5 | starter, responsive |
| Twin Repeater | 6 | 12 | +20 | 3 | sustained fire |
| Twin Turret | 8 | 10 | +35 | 5 | aggressive rapid build |
| Heavy Cannon | 48 | 1.5 | +45 | 21 | burst, recoil |
| Siege Cannon | 60 | 0.8 | +65 | 34 | heavy specialist |
| Pulse Gun | 20 | 3 | +25 | 10 | utility branch |
| Arc Disruptor | 20 | 2.5 | +35 | 14 | briefly slows hostile vehicles |
The three available branches are Twin Repeater, Heavy Cannon and Pulse Gun. Twin Turret, Siege Cannon and Arc Disruptor are optional later tiers.
- Heat: 0–100; firing adds heat; cooling resumes after short firing pause. At 100, forced cooldown until <=45. No conventional ammo collection required. Cooling upgrade helps. No permanent lockup. HUD communicates heat and lockout.
- Aim visibly, avoid hit through walls, prevent friendly/projectile collision with owner, cap projectile counts. Destroyed enemies eject collectable scrap, then despawn or leave capped transient debris.
- Weapon changes update physical mass, heat, turret geometry and combat stats; high damage not the universal best.
- Enemy combat is machine vs machine; no civilian targets, graphic violence or licensed real-world military equipment.

## 6. Economy and upgrade locations
Scrap is currency, not a tail attached to player. Defeated enemies, selected destructible props and caches drop scrap. A passive 22 m magnet locks onto scrap from wrecks and crates, including across cover. Once locked, the scrap flies to the car even if the player boosts away. Credit it once on arrival. Distant drops wait up to 24 seconds. Typical starter enemy 5–10 scrap; Twin Repeater 8, Pulse Gun 16, Heavy Cannon 20. Enemy wave rewards scale modestly with risk.
Garages and stations appear in the world and on compact directional indicators/minimap. A grounded car opens the menu automatically at any speed once at least 33% of its footprint is inside the marked bay. Show three meaningful eligible upgrade choices with cost, stat deltas, weight change and preview; skip/exit is allowed. No purchase without sufficient scrap; atomic transaction updates balance + stats + geometry exactly once. Pause gameplay while selecting (including enemy timers and cooldowns), then resume safely with short exit grace; each purchase or skip removes the pad and its indicator until the next run. No automatic free healing/escape exploit.
- Weapon garage: weapon branch and tier.
- Auto workshop: engine, armor, tires, suspension, turbo.
- Repair station: paid partial repair. Separate green roadside kits restore up to 25 HP instantly on contact at less than full health. Each kit can be claimed once per run. Repairs reverse visible body damage.
- Cooling station: heat reset and cooling upgrade, not health.
- Warehouse/cache: risk-reward loot.
- Scrap exchange, signal tower: optional later.
A universal garage with workshop/weapon/repair/cooling service types can share UI and logic for MVP, while retaining distinct map markers and appearance.

## 7. World
Endless chunk-streamed fictional modern city, dense and spatially varied, readable roads and points of interest. Road network must remain connected across chunk boundaries; no impossible cliffs, invisible walls, disconnected service stations or empty barren stretches.
MVP districts: downtown, industrial, residential/park (playgrounds included). Add construction/market later. Buildings with realistic proportions, alleys, small yards, parking lots, fences, bollards, trees, crates, garages, ramps, raised road bridges over rivers, driveable gardens with ponds and lakes. Height variation: rolling sloped streets, elevated junction/terrain, short ramps; off-road parks/construction routes. Clearly signpost routes and service markers, visually distinguish solid vs breakable objects. Use curated modular district templates blended with seeded variation, not uniform random scattering.
Destroyable props: crates, fences, barriers, signs, selected gates/weak shed sections; give feedback, temporary debris and optional shortcuts. Large buildings primarily solid in MVP. No full structural simulation; optional staged facade damage later. Destruction is functional as well as aesthetic.

## 8. Pursuit system and replayability
Threat increases with elapsed active play time and milestones, not paused time. Director spawns beyond current visible area on navigable road anchors with minimum distance and spacing; avoid spawning in buildings or on player. Difficulty increases enemy mix, frequency and bounded speed/health/damage. Cap active hostiles and debris for performance; spawn no more when capped. Escalate pressure using AI variety, not unbounded numbers.
MVP:
- Scout: quick light pursuer, avoids obstacles using road waypoints.
- Gunner: keeps comfortable range, pauses/positions to fire, telegraphs attacks.
- Rammer: heavy, commits visibly to charge, recover period after miss.
Later: interceptor with predicted route, shield escort, elite hunter and Juggernaut boss. Use bounded stats and readable telegraphs; avoid perfect unavoidable aim.
Patrol caps at 0, 25, 55, 95, 150 and 220 seconds are 1, 2, 2, 3, 3 and 4 respectively.
Dynamic events after MVP: moving scrap convoy, timed supply cache, temporary roadblock with alternate route, elite encounter. Events should never prevent play or require puzzle-solving.
Scoring: enemy defeat + survival + scrap earned + skill multipliers (drift, airborne, near-miss, chained elimination). Measure bona fide events once; cooldown repeated near misses. Score local personal best, share run seed; optional daily seeded challenge and separately labeled modes. Starting unlocks optional; no compulsory grind or permanently stacking combat advantage.

## 9. Art direction and feedback
Grounded stylized realism: believable vehicles, dense lived-in city, worn asphalt/concrete, painted metal, glass, realistic material response, readable silhouettes, restrained saturation and contrast. Not flat primitive/cartoon look, not ultra-realistic AAA rendering. Reference Deliver At All Costs only as inspiration for street density, top-down readability, terrain variation and lively physical driving, not its exact visuals/vehicles/map.
PBR materials, warm/cool lighting contrast, moderate ambient light, compact contact shadows, optional subtle bloom only for emissive combat. Sparks, tire skid marks/smoke, brief muzzle flash, impact flashes, debris, restrained explosions, progressive damage appearance and audio that communicates speed/heat/impact. No overwhelming screen shake or flashing; offer reduced motion/effects, mute and volume.
UI HUD: HP, heat, scrap, elapsed time, score, threat level, selected weapon, nearby service markers, optional minimap. Use compact labels; avoid tutorial overlays after onboarding. Main menu/results readable and consistent.

## 10. MVP acceptance
A new player opens link signed out, reads goal/controls/device requirement, starts game, drives/drifts on slopes and off-road, collides with a destructible prop, fights different enemies, collects scrap, enters garage, purchases an upgrade with perceptible stat/visual change, uses repair/cooling service, experiences increasing threat, reaches death/results and restarts. Runs stream connected dense city and distinct seeds. No deadlock, invalid purchase, invisible spawn, unbounded entity leak or required payment/account. Verify in a real browser, including lower-quality settings.

## Owner revision, 2026-12-29
The owner validated driving and pursuit. Preserve the starter controls and scout response. Generate district character, relief, street hierarchy, parcels and props in separate deterministic layers. Break the repetitive block pattern with changes to drivable routes and skyline. Hold a lower, fixed oblique angle, show the road grade and keep a visible ground reference during jumps. Increase pressure with active survival time. Pause and service visits freeze threat.

## Phase 3 environmental combat, 2026-12-29

Striped gates across secondary routes stop slow cars, absorb shots and break under force. Smash supply crates for scrap. Shoot red shock cells near patrols to damage and slow them, or trigger a chain reaction. Close blasts can damage the player. Buildings shield vehicles from the pulse. Keep main streets and garage approaches open.

## Owner playtest revision, 2026-12-29
Buildings and banks deflect the car without costing HP. Patrol attacks, rams and shock cells remain dangerous. Assist near misses on exposed targets while preserving direct hits and deliberate shots at props. Show a target cue and let players disable assistance. The first scout pays for the automatic roof gun. Distinguish hot tracers from beams and mark wrecks with a separate impact sound, debris and a score award. The adaptive score builds with threat and has its own volume control.
