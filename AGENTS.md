# RIFTWARD (`necrodice-td`) Workspace Rules

RIFTWARD is a League of Legends × Kingdom Rush inspired 2.5D fixed-path Tower Defense game built with vanilla HTML, CSS, ES6 Modules, and HTML5 Canvas (`1280×720` logical world).

## File Map

- `index.html` — Entry point, title screen, top HUD, canvas stage, Summoner Spell dock, tower popover, D20 Rune modal, Wandering Merchant modal, Hextech Grimoire modal, Codex modal, and End modal.
- `css/theme.css` — Hextech Gold (`#c89b3c`, `#f0e6d2`) + Deep Rift Slate (`#09121a`, `#101e2b`) + Turquoise Mana (`#0ac8b9`) theme with desktop + mobile bottom-sheet responsiveness.
- `src/sprites.js` — Hand-crafted 2.5D procedural Canvas illustrations for all 6 towers (+12 Sv.3 evolutions), aiming characters, armored guards, 9 animated enemies/bosses, and cached `96×96` UI tower icons.
- `src/data.js` — World constants, 3 valley maps (*Zümrüt Vadi*, *Buzul Geçidi*, *Kızıl Kanyon*) with rivers & bridges, Runic Pads, 6 towers × 2 Tier-3 evolutions, 9 enemies/bosses, 15 waves + Endless generator, 4 Summoner Spells, 12 Relics, 4 Status Combos, and D20 Rune table.
- `src/engine.js` — Deterministic simulation loop (aiming, barracks blocking & rally points, chain lightning, arcing artillery & craters, status combos, Wandering Merchant, D20 Rune roll/reroll, escalation).
- `src/renderer.js` — Offscreen painterly valley terrain, cobblestone lane, animated river & stone bridge, swaying bushes, Nexus crystal spire, Void portal, and depth-sorted 2.5D entities.
- `src/ui.js` — DOM bindings, map selector, Next-Wave Preview, build/upgrade/branch popovers, Grimoire, Merchant, D20, Codex, and End screen.
- `src/meta.js` — `localStorage` persistence for map stars, Endless records, and Hextech Grimoire upgrades.
- `src/main.js` — Bootstrap, pointer-to-world coordinate mapping, rally/pad hit-testing, and `requestAnimationFrame` loop.
- `src/audio.js` — Hybrid WAV + WebAudio synthesized SFX.
- `src/d20_canvas.js` — 3D icosahedron D20 Canvas renderer.

## Mandatory Project Rules

1. **Session Start Memory:** Read `.agents/memory/handoff.md`, `.agents/memory/decisions.md`, and `.agents/memory/td-research-bible.md` before designing or implementing new features.
2. **Art Direction:** Keep all towers, characters, and enemies as illustrated 2.5D canvas sprites in `src/sprites.js` (never revert to circular photo stickers). Preserve the Hextech Gold & Rift Slate UI aesthetic.
3. **Visual Verification:** Verify UI and gameplay changes on both desktop (`1440×900`) and mobile (`390×844`) viewports via browser preview with zero console errors, zero 404s, and zero clipping/overflow.
4. **Git Safety:** Never run `git push` unless the user explicitly requests it.
5. **Memory Maintenance:** Update `.agents/memory/handoff.md` and `.agents/memory/decisions.md` after every major milestone.
