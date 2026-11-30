# Necrodice: Bastion — Durable Decisions

- **Core Genre:** Classic fixed-path slot-based Tower Defense (*Kingdom Rush* style) set in the Necrodice gothic dark-fantasy universe.
- **Tech Stack:** Pure vanilla HTML5, CSS3, ES6 Modules (`src/`), and HTML5 Canvas (`1280×720` logical world) — zero build step, GitHub Pages ready.
- **Visual Direction:** *Codex Obscura* tokens (`wood_plank.jpg`, forged iron, hammered antique brass, crimson sealing wax, `Grenze Gotisch` / `Cinzel` / `EB Garamond`, `tabular-nums` on HUD counters).
- **No Blind Spawns Rule:** Always telegraph upcoming wave enemy types and traits before the wave starts.
- **Y-Split Tier-3 Rule:** Keep Tier 1 → Tier 2 linear; offer 2 distinct specializations at Tier 3 per tower so every build has meaningful tactical branching.
- **Multiplicative Synergy Rule:** Status effects (*Slow/Freeze*, *Poison*, *Armor Shred*, *Soul Mark*, *Oracle Aura*) should trigger multiplicative combo reactions rather than isolated flat buffs.
- **Roguelike Agency Rule:** Offer "Draft 3, Pick 1" choices (with paid reroll) via *Corrupted Merchant* so runs stay replayable without unfair RNG.
- **Git Safety:** Never run `git push` automatically; commit locally and let the user push.
