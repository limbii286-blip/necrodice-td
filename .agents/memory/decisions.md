# RIFTWARD — Durable Decisions

- **Identity & Theme:** Original League of Legends (Summoner's Rift) × Kingdom Rush inspired 2.5D Tower Defense (**RIFTWARD — Vadi Savunması**), replacing the earlier Necrodice theme.
- **2.5D Illustrated Sprites Rule:** Never use circular `.jpg` portrait stickers on the canvas or in build menus. All towers, aiming characters, guards, and enemies are rendered as multi-layered, ink-outlined 2.5D sprites in `src/sprites.js` (with `getTowerIconUrl()` for crisp UI icons).
- **Tech Stack:** Pure vanilla HTML5, CSS3, ES6 Modules (`src/`), and HTML5 Canvas (`1280×720` logical world) — zero build step, GitHub Pages ready.
- **No Blind Spawns Rule:** Always telegraph upcoming wave enemy types and traits before the wave starts (`#wave-preview`).
- **Y-Split Tier-3 Rule:** Keep Tier 1 → Tier 2 linear; offer 2 distinct specializations at Tier 3 per tower (`branches: { a, b }`).
- **Barracks Blocking Rule:** *Muhafız Kışlası* deploys animated blocking soldiers onto the lane immediately at Sv.1 with clickable `⚑ Toplanma` rally points.
- **Mobile Flex Rule:** Keep `min-width: 0; max-width: 100%;` on `#app`, `#stage-wrap`, `#dock`, and `.joker-bar` so horizontal scrolling never expands the mobile viewport beyond `390px`.
- **Git Safety:** Never run `git push` automatically; commit locally and let the user push.
