# RIFTWARD — Handoff

- **Latest Release:** **RIFTWARD 2.1 (Hand-Painted 2.5D Sprites)** — upgraded all 6 towers, paladin knight guards, and base wave 1–3 enemies (`minion_melee`, `minion_caster`, `raptor`) to Vision-extracted `256×256` transparent hand-painted RGBA PNGs (`assets/sprites/`), plus multi-cluster painterly trees and richly shaded 2.5D heavy units/bosses in `src/sprites.js`.
- **Verified:** Desktop (`1440×900`) and Mobile (`390×844`) tested with 0 console errors, 0 404s, and zero overflow; screenshots inspected.
- **Note for Future Polish:** Heavy enemies (`voidling`, `siege_cannon`, `krug_golem`) and 3 bosses (`boss_alpha`, `boss_drake`, `boss_baron`) currently use multi-layered painterly Canvas art because `image-generator` hit its 429 quota; can be upgraded to extracted PNGs once quota resets.
- **Remote:** `origin` at `https://github.com/limbii286-blip/necrodice-td.git` (unpushed).
