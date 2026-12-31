# SCRAP RUSH — Agent operating instructions
Project owner: Pushendra Vedak | Specification baseline: 2026-12-29

## Mission
Build a new, browser-playable 2.5D endless city vehicular combat roguelite for the Astra 6.3 Game Builders Challenge. The defining mechanic is that physical vehicle modifications alter both combat and driving. A fun, complete playable run comes before visual polish.

## Required reading and continuity
1. At the start of every coding session, read this file and `context.md` first. Check git status, current branch, package scripts and the actual implementation. Do not assume earlier chat is available.
2. Use `GAME_DESIGN_DOCUMENT.md` for gameplay, `TECHNICAL_ARCHITECTURE.md` for technical contracts, `DEVELOPMENT_PLAN.md` for phase gates, and `ASSET_POLICY.md` for every third-party dependency/asset. Review only relevant sections after the initial onboarding.
3. If context is missing, create `context.md` before coding. Treat it as a compact, persistent project handoff, not a transcript. If context disagrees with the repository, inspect the code and record the discrepancy; never claim unverified work.
4. Before ending EVERY meaningful work session, and after each phase gate or important decision, update `context.md`: current phase/status, dated decisions and reasons, changed paths, exact commands and observed test results, known bugs, outstanding risks, next concrete task and any blockers. Distinguish planned, implemented, verified, and deferred. Preserve important decisions from previous sessions.
5. Keep the active summary short (ideally 150–250 lines maximum); archive older detailed decisions into `docs/decisions/YYYY-MM-DD-topic.md` when necessary and link them. Do not put secrets or raw credentials there. If a task is interrupted, checkpoint context at meaningful milestones so the next session can resume without rereading old chats.
6. Latest explicit owner direction takes priority over prior design assumptions. For genuine requirement changes, update the affected specification and record the decision in context before implementing. Ask only for material ambiguous decisions; do not block routine implementation.

## Non-negotiable product constraints
- Original project: no copied maps, characters, proprietary assets, branding, layouts, or exact recreations of other games. The owner reference, Deliver At All Costs, is guidance only for dense layered city design, responsive arcade driving and grounded visual quality.
- No scrap chain. Scrap is currency for physical modular upgrades.
- No bounded circular combat arena; stream an endless contiguous city with connected roads, elevations, off-road routes, garages and destructible objects.
- Grounded stylized realism, not photorealism, not cartoon/toy-like low-poly. Render actual 3D geometry with an angled top-down 2.5D camera.
- No paid assets, paid APIs, required login, download, ads, gambling or backend. No real-world weapon references, public figures or branded third-party vehicles. Fictional automated combat vehicles; no civilian targets or graphic violence.
- Assets must be owned or verifiably licensed for use and redistribution inside a browser game. Prefer CC0; record EVERY selected asset and its evidence in the asset manifest before integration. Do not infer permission from a free download. See ASSET_POLICY.
- No protected third-party music fetched from the internet. Original music or authorized user-provided audio only; music is optional and cannot delay gameplay.
- Target desktop keyboard + mouse first; disclose requirements. A signed-out visitor must be able to play, finish a run and restart on a public browser link. Mobile touch input is optional unless explicitly requested.
- Build with GPT-6.3 Astra for contest compliance; owner handles submission unless expressly authorized.

## Agent workflow
- Inspect repository; use its existing conventions. If empty, initialize Vite + TypeScript + Three.js and a compatible browser physics library such as Rapier. No unrelated framework or server.
- Before major changes, provide a concise plan, list likely files and phase acceptance criteria; avoid unnecessary re-scaffolding, rewrites, or excessive dependencies.
- Implement in ordered vertical slices. Keep the latest playable build intact; complete MVP before extensions. Use placeholder geometry first; make asset fallback paths functional.
- Keep gameplay tuning data-driven; isolate simulation from rendering, UI and assets. Use deterministic seeded district layout and fixed-step simulation; never generate all city chunks at once.
- Add automated checks where practical and run real browser playtests for controls, collisions, interaction, game-over, restart and load performance. Do not mark a phase done based only on compilation.
- Install dependencies only where needed, verify their licenses, pin with a lockfile. Build and test before handoff. Do not silently deploy, push to a remote or submit an entry without user authorization.
- Prefer concise status reports: completed, verified, remaining, next. Cite actual results and state limitations.
