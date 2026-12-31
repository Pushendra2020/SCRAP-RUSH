# SCRAP RUSH — Free asset sourcing, licensing and art pipeline
Version 0.1 | 2026-12-29

## Rules
Free access is not the same as permission to use or redistribute. Use only zero-cost assets with clear rights for public browser-game distribution (including bundled files accessible by the client), adaptation as needed, and contest review/demo. Prefer original assets, CC0 and unambiguous permissive licenses; CC BY is acceptable with required credits and modification notices. Exclude NC, ND, editorial-only, ambiguous, ripped/reuploaded game assets, personal-use-only, and assets with incompatible redistribution terms. Do not treat a platform's label as proof for each individual item. Check actual author, license/version, source and license evidence before use; if uncertain skip it. Respect trademarks and third-party rights even when an asset license is permissive.
No premium assets, trial assets, subscription/paywall downloads, unauthorized scraping, or copying assets from Deliver At All Costs or another game. No branded vehicle logos/real characters. Avoid music or audio that imitates recognizable protected recordings/compositions. Do not fetch protected music externally; use original music (Sound plugin when available) or user-provided music with authorization. Music is optional. Use authorized non-musical effects; regenerate if unavailable. Verify library/software licenses and include required notices.

## Candidate repositories (verify asset page before selecting)
| Source | Suitable content | License guidance / source |
|---|---|---|
| [Poly Haven](https://polyhaven.com/) | PBR textures, HDRIs, environmental props | [CC0 asset license](https://polyhaven.com/license) |
| [ambientCG](https://ambientcg.com/) | asphalt, road, concrete, bricks, metal, terrain PBR | [CC0 license](https://docs.ambientcg.com/license/) |
| [Quaternius](https://quaternius.com/) | modular 3D models and simple props; use only if art fits | [QAL terms](https://quaternius.com/license) as of Aug 2026; some older packs explicitly CC0. QAL permits games, restricts asset-pack redistribution; check actual pack, browser distribution and repository sharing before using. Prefer clearly CC0 packs. |
| [Kenney](https://kenney.nl/assets) | small UI, icons, props and sound effect packs | Verify individual pack's license/credit file; prefer CC0. |
| [Freesound](https://freesound.org/) | non-musical impact, skid, engine, mechanical effects | [License FAQ](https://freesound.org/help/faq/); select verified CC0 or CC BY only. No NC; check uploader and underlying recording rights. |

These are candidate sources, not approved asset IDs; not a blanket license to download everything. As checked 2026-12-29, Poly Haven and ambientCG publish CC0 asset policies, Quaternius has both older CC0 packs and a current custom license, and Freesound uses per-item licenses. No asset has yet been downloaded or selected.

## Asset intake workflow
1. Specify required asset and fallback. Search sites with relevant licensed terms (unbranded city props, roads, metal, trees, vehicle chassis; no references to protected game characters/map).
2. Verify official item page and license terms; keep author/title/page URL/exact license/version/permission evidence and date. Inspect embedded logos or other copyrighted content. If rights are unclear, reject.
3. Add a manifest row in ASSET_MANIFEST.md before importing to code. Save actual license text or an evidence note under docs/licenses/ where allowed; no secret or signed URLs. For own generated asset record generation method and date; retain any required provider usage information.
4. Obtain the permitted file via available authorized route. Keep raw source separate from optimized shipped assets; avoid uploading raw packs to a public repo if restricted. Convert GLB/glTF, mesh simplification, PBR textures, pivots, scale, color and collision proxies. Preserve notices and record modifications.
5. Test shape, visual coherence, load time, rendering and fallback. Only ship necessary optimized assets and credits; include license files for dependencies as required. Audit the final build.

## Visual direction and initial asset list
Grounded stylized realism: believable silhouettes and proportions, realistic surface response and wear, rich but controlled colors, clear readability from elevated camera. Not extreme photorealism, not flat toy-like cartoon. Native 3D models in world with 2.5D visual treatment.
- Hero vehicle: original unbranded chassis with swappable physical weapons, armor, tires and bumpers; original or verified modular model + procedural components.
- Modular buildings: facade kits (windows, doors, roofs), garage doors, industrial shed, house/shop variations; vary heights/colors/details.
- Road/terrain: asphalt, lane markings, concrete, dirt, gravel, grass, curbs; slopes/ramps, park surfaces.
- Props: crates, fences, bollards, trees, signage with fictional graphics, benches, playground equipment, containers.
- VFX: original pooled particles for sparks, smoke, skid marks, muzzle flash, damage highlights, debris. Free licensed sprites only after manifest validation.
- Audio: original or authorized non-musical SFX for engine, skid, crash, fictional weapon, pickup, menu; optional original background score. Mute and volume controls.
- UI: custom compact HUD, readable controls and credits, original mark, licensed fonts/icons if any.
Use small placeholder meshes until mechanics are stable. Do not postpone a playable build because an art asset cannot be acquired. Original procedural asset is preferred when a downloaded model would clash or be too expensive to render.
