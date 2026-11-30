# Necrodice: Bastion (`necrodice-td`) Workspace Rules

Necrodice: Bastion is a gothic dark-fantasy fixed-path Tower Defense game set in the Necrodice universe, built with vanilla HTML, CSS, ES6 Modules, and HTML5 Canvas (`1280×720` logical world).

## File Map

- `index.html` — Entry point, title screen, top HUD, canvas stage, Joker dock, tower popover, D20 Fate modal, Codex modal, and End modal.
- `css/theme.css` — Gothic *Codex Obscura* styling (carved oak, forged iron, hammered antique brass, crimson sealing wax, desktop + mobile bottom-sheet responsiveness).
- `src/data.js` — World constants, map waypoints/pads, tower definitions & tiers, enemy/boss definitions, 15-wave schedule, Joker cards, and D20 Fate resolution table.
- `src/engine.js` — Deterministic simulation loop (wave spawning, path traversal, targeting, projectiles/beams/clouds, status effects, Joker spells, D20 Fate, trauma shake, hit-stop).
- `src/renderer.js` — Offscreen static map cache, cobblestone road, braziers/trees/pillars, hero-portrait towers, enemies/bosses, status badges, projectiles, and particles.
- `src/ui.js` — DOM bindings, HUD updates, tower build/upgrade/sell popovers, Joker cooldowns, 3D D20 Fate modal, Codex, and End screen.
- `src/main.js` — Bootstrap, pointer-to-world coordinate mapping, pad hit-testing, and `requestAnimationFrame` loop.
- `src/audio.js` — Hybrid WAV + WebAudio synthesized SFX (`SoundManager`).
- `src/d20_canvas.js` — 3D icosahedron D20 Canvas renderer.

## Mandatory Project Rules

1. **Session Start Memory:** Before designing or implementing new features, read:
   - `.agents/memory/handoff.md`
   - `.agents/memory/decisions.md`
   - `.agents/memory/td-research-bible.md`
2. **Art Direction:** Preserve Necrodice's gothic *Codex Obscura* aesthetic — carved oak (`wood_plank.jpg`), forged iron (`#0c0907`, `#17110d`), hammered antique brass (`#b98a44`, `#e8c374`), crimson sealing wax (`#6d1018`, `#a61b26`), and `Grenze Gotisch` / `Cinzel` / `EB Garamond` typography with `font-variant-numeric: lining-nums tabular-nums` on HUD counters.
3. **Visual Verification:** Verify UI and gameplay changes on both desktop (`1440×900`) and mobile (`390×844`) viewports via browser preview with zero console errors, zero 404s, and zero clipping/overflow.
4. **Git Safety:** Never run `git push` unless the user explicitly requests it.
5. **Memory Maintenance:** Update `.agents/memory/handoff.md` and `.agents/memory/decisions.md` after every major milestone.
