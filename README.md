# SCRAP RUSH

Drive through Foundry, Heights and Greenbelt, destroy automated patrols and spend their scrap at teal garages. A run ends at zero HP. Each restart generates a new city from layered terrain, road, neighborhood and building rules.

## Play locally

Use a desktop browser with WebGL 2, a keyboard and a mouse. Open `dist/SCRAP-RUSH.html` after building, or start the development server and use the local address Vite prints. The self-contained file includes the Three.js notice. No server is needed for that file.

| Action | Control |
| --- | --- |
| Accelerate, brake or reverse | W / S or up / down |
| Steer | A / D or left / right |
| Drift | Hold Space while steering at speed |
| Turbo | Shift while accelerating |
| Aim and fire | Move mouse and hold left click |
| Enter a teal garage | Drive onto the marked pad at any speed |
| Pause, resume or leave the garage | Esc |
| Restart after a wreck | R or Restart |

Hold W from the start to hit the first yellow jump lane. Keep driving straight to cross the first raised bridge about 72 metres from spawn. Follow the planted paths around the pond west of the jump and the lake to the east. The banks and buildings deflect your car without costing HP. Enemy attacks, rams and shock cells still cause damage. Look for sweeping bends and diagonal shortcuts. Grass and dirt reduce grip. The camera holds a fixed 39° pitch and 24° side angle. A shrinking shadow stays on the road during jumps.

## Combat and upgrades

Three Arc Laser hits defeat the first scout. Its 8 scrap buys the automatic Twin Repeater. A teal outline marks the patrol in your sights. Turn off Aim assist in Settings for fully manual targeting. Gold scrap automatically locks on within 22 m, even across cover. Once it starts flying, you can boost away. Unclaimed drops wait up to 24 seconds. At 100 heat the weapon locks until it cools to 45. Drive onto a teal pad. As soon as 33% of your car is inside, the run freezes and the garage opens. Buy one item or skip. Either choice retires that location for this run. Follow the next teal arrow to upgrade again. On screens at least 1150 pixels wide, hover or focus an offer to see the 3D preview.

Drive over a green kit to instantly recover up to 25 HP. Full health leaves the kit in place. Each kit lasts for one repair. Try the first one about 60 metres straight ahead of spawn. You can still pay for a larger repair at a garage.

Damage appears at 75%, 50% and 25% health. Repairs reverse the wear. Use Settings or pause to adjust aim assistance, motion, graphics and separate music and effects levels. The original 128 BPM score adds layers as threat rises and dips during crashes. Low caps the pixel ratio at 0.88 and turns off dynamic shadows, debris and smoke. Sustained slow frames lower the 3D resolution while keeping the HUD sharp. Medium uses hard shadows and caps pixel ratio at 1.25. High uses filtered shadows at full resolution and caps pixel ratio at 1.5. If Web Audio is unavailable the game remains playable in silence.

| Weapon | Scrap | Damage per hit | Shots/s | Heat per shot | Total mass on stock chassis |
| --- | ---: | ---: | ---: | ---: | ---: |
| Arc Laser | Starter | 12 | 4 | 5 | 100 |
| Twin Repeater | 8 | 6 | 12 | 3 | 110 |
| Pulse Gun | 16 | 20 | 3 | 10 | 115 |
| Heavy Cannon | 20 | 48 | 1.5 | 21 | 135 |

More mass reduces acceleration, steering, braking and top speed. Pulse temporarily slows the target. Workshop options include motor, armor, tires and cooling fins. Repairs restore up to 35% HP for 10 scrap. A coolant flush costs 4 scrap.

## Street tactics

- Shoot a red shock cell or ram it to release a pulse. Each blast deals 42 damage to patrols within 10 m, slows survivors for 1.6 seconds and can set off other cells. Buildings shield you. Aim at a cell to see the chain count or a warning if a blast can reach you. Keep more than 7 m from every cell in a chain to avoid taking 12 damage per pulse.
- Break gold crates for 3 scrap. A striped gate absorbs three Arc Laser shots from either side. Hit it head-on at 36 km/h with a stock car or around 27 km/h with the heavy cannon fitted. Wooden park fences break more easily.
- Teal garage arrows point to the next turn. The distance is straight-line distance to the bay. Recent damage persists when backtracking. After 64 other blocks have changed, unloaded scenery can regenerate.

Threat rises at 25, 55, 95, 150 and 220 seconds of active play. The patrol cap progresses through 1, 2, 2, 3, 3 and 4. Gunners enter the rotation at level 2 and rammers at level 3. Drive off the red line before the attack commits. Surviving longer increases the score, as do kills, scrap earned, drifting and landings. Spending scrap preserves score.

## Development

Use Node.js 22.18+ and npm. In PowerShell, use the following commands in the project directory.

```powershell
npm.cmd ci
npm.cmd run dev
```

Run checks and create both the static site and the standalone file.

```powershell
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
npm.cmd run preview
```

Three.js is pinned locally under `vendor/three`. The build verifies the module hashes, asset records and shipped MIT license. Vite and TypeScript are development dependencies. No runtime assets or libraries are fetched.

Tests use Node's built-in runner. The app integration test exercises real Three.js transforms with a mock display and clock. Check actual rendering, frame rate, focus changes, mouse aim and two full rounds in a browser before closing the playtest gates. See `context.md` for current verification and known limitations.
