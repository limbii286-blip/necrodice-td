# Tower Defense Design Research Bible — Necrodice: Bastion

Synthesized from industry-leading and modern indie Tower Defense benchmarks to guide the evolution of **Necrodice: Bastion** (`necrodice-td`).

---

## 1. Benchmark Games Analyzed & Core Takeaways

| Game | Core Identity | Key Mechanics & Lessons |
| :--- | :--- | :--- |
| **Kingdom Rush** | Fixed-path slot-based fantasy TD | • **4-Pillar Roles** (Barracks/Blockers, Archers, Mages, Artillery) with **Y-Split Branching Evolutions** at Tier 3/4.<br>• **Movable Rally Points** for blocking units so players actively manage choke points.<br>• **Next-Wave Preview** + **Early-Call Gold Bonus**.<br>• **Star Rating (1–3)** & permanent campaign upgrade tree. |
| **Bloons TD 6** | Mathematical synergy & scaling sandbox | • **Multi-path specialization** & cross-tower buff synergies (Alchemist/Village aura breakpoints).<br>• **Enemy trait/immunity math** (Armored, Fast, Regen, Swarm) forcing diverse builds.<br>• **Damage & pop counters** on every tower so players can evaluate efficiency.<br>• **Greed vs. Survival** economic tension. |
| **Thronefall & Nordhold** | Minimalist strategy + roguelite economy | • **Unified, legible spatial puzzles** with zero UI clutter.<br>• **Oracle / Escalation risk-reward dilemmas** between waves.<br>• Snappy, high-replayability loops ("just one more run"). |
| **Emberward** | Roguelite deckbuilder + mazing TD | • **Draft 3, Pick 1** relic/upgrade choices between waves with paid rerolls to mitigate RNG.<br>• Choke-point geometry & localized kill-zones. |
| **GemCraft** | Deep multiplicative scaling & risk control | • **Voluntary Wave Enraging / Escalation** for bonus gold/score.<br>• Multiplicative status combos rather than flat additive buffs. |
| **Dungeon Warfare & Cursed Treasure** | Villainous dark-fantasy & spell-heavy TD | • **Terrain/Rune-specialized build pads** that reward smart placement.<br>• High-impact **Mana Spells** (Meteor, Frost, Death) with satisfying physics/VFX.<br>• Dark-fantasy identity where every kill feeds mana/power. |
| **Arknights, PvZ & Defense Grid** | Lane control, readability & pacing | • **Block Count** mechanic (stalling enemies in kill-zones).<br>• **Instant Tap-to-Inspect** range rings & enemy trait clarity.<br>• **Sawtooth Pacing** (Swarm → Tank/Boss → Mixed breather) & **No Blind Spawns**. |

---

## 2. The 8 Golden Design Pillars for Necrodice: Bastion

1. **No Blind Spawns (Wave Preview & Trait Telegraphing)**
   - Players should never guess what comes next. Show upcoming wave composition (at least Wave N+1, ideally N+1 and N+2) with enemy counts and trait badges (*Zırhlı*, *Hızlı*, *Sürü*, *Yenilenme*, *Boss*).
2. **Branching Tower Evolutions (Y-Split at Tier 3)**
   - Linear Tier 1 → 2 → 3 gets stale. Keep Tier 1 → Tier 2 linear, then offer **2 distinct Tier-3 Specializations** per tower (e.g., *Demir Cellat* → **Giyotin Ustası** [heavy execute] vs. **Kan Biçicisi** [attack speed + bleed]; *Buzul Devi* → **Mutlak Sıfır** [stuns/freezes] vs. **Çığ Lordu** [huge AoE shatter]). Give each branch distinct visual aura/badge on canvas.
3. **Multiplicative Status Synergies (Combo Reactions)**
   - Towers must interlock through status reactions, not just raw DPS:
     - **Buz Kırımı (Shatter):** *Demir Cellat* deals bonus damage (+35%) to *Slowed* or *Frozen* enemies.
     - **Asit Eritmesi (Acid Melt):** *Poisoned* + *Armor Shredded* enemies take +40% Poison DoT.
     - **Veba Patlaması (Plague Burst):** Enemies dying with *Poison* + *Soul Mark* explode for AoE poison damage.
     - **Kahin Kıvılcımı (Oracle Spark):** Critical hits inside *Kızıl Kahin* aura restore +2 Mana.
4. **Roguelike Inter-Wave Agency (Corrupted Merchant Relic Draft)**
   - Reuse `assets/portraits/corrupted_merchant.jpg`! After key waves (e.g. waves 3, 5, 7, 10, 12), open a **Draft 3, Pick 1** Relic modal with a paid Reroll button and an optional **Lanetli Anlaşma (Cursed Pact)** risk/reward trade-off.
5. **Active Battlefield Control (Blocking & Rallying)**
   - Add path-blocking **İskelet Muhafızlar** (Skeleton Guards) via a *Nekromanser* branch or a deployable Rally Point so players can stall fast enemies/bosses inside AoE kill-zones (inspired by *Kingdom Rush* Barracks).
   - Add **Build Range Ghost Preview** when hovering/selecting a tower in the build menu.
6. **Economy & Risk-Reward Tension**
   - Keep **Early-Call Gold Bonus**, add **Wave-Clear Interest / Reserve Bonus** or **Voluntary Wave Escalation** (*Lanetli Çağrı*: +20% enemy HP for +30% gold), and allow **D20 Fate Reroll** for gold/mana.
7. **Readability, Min-Max Feedback & Juice**
   - Track and display `totalDamage` & `kills` in each tower's inspect popover.
   - Support **1× / 2× / 3×** speed toggle.
   - Render crisp status icons above enemy HP bars, distinct enemy silhouettes, and **Runic Pads** on the map (e.g., *Kızıl Rün*: +15% Hasar, *Mavi Rün*: +15% Menzil, *Ruh Rünü*: +25% Mana).
8. **Progression & Replayability**
   - **1–3 Star Victory Rating** (based on remaining lives), **localStorage Grimoire** permanent meta-upgrades, **Endless Mode** after Wave 15, and additional Necrodice maps (*Buzul Kalesi*, *Altın Mahzen*).

---

## 3. Current `necrodice-td` MVP Gap Analysis

| Area | Already Implemented (MVP) | Gaps to Address |
| :--- | :--- | :--- |
| **Map & Pads** | 11 fixed pads on *Kızıl Vadi*, static offscreen cache | No Runic Pad bonuses; no additional maps yet |
| **Towers** | 6 unique hero towers, 3 linear tiers, 3 target modes (`first`/`strong`/`close`) | Linear Tier 3 (no Y-split); no damage/kill counters; no build range ghost preview; no blocking/rally units |
| **Synergies** | Slow, Freeze, Poison, Armor Shred, Soul Mark, Oracle Aura | Statuses work independently — no multiplicative **Combo Reactions** yet |
| **Waves & Enemies** | 15 waves, 6 regular + 3 bosses, early-call gold bonus | No Next-Wave Preview UI; no voluntary wave escalation |
| **Roguelike Layer** | D20 Fate Roll every 3 waves, 4 Joker spell cards | `corrupted_merchant.jpg` unused; no Relic Draft; no D20 reroll |
| **Speed & Meta** | 1× / 2× speed, Normal / Lanetli difficulty | No 3× speed; no Star rating; no Endless Mode; no `localStorage` Grimoire |

---

## 4. Prioritized 3-Phase Roadmap

- **Phase 1 — Tactical Depth & Readability (Highest Impact):**
  1. **Next-Wave Preview** strip (shows Wave N+1 enemies & traits).
  2. **Tier-3 Branching Evolutions (Y-Split)** — 2 distinct specializations per tower (12 total).
  3. **Multiplicative Status Combo Reactions** (*Buz Kırımı*, *Asit Eritmesi*, *Veba Patlaması*, *Kahin Kıvılcımı*).
  4. **Corrupted Merchant Relic Draft** (after Waves 3, 6, 9, 12 — Pick 1 of 3 + paid Reroll).
  5. **Tower Inspect Stats** (`Hasar` & `Leş`), **Build Range Preview**, and **1× / 2× / 3×** speed toggle.
- **Phase 2 — Active Control & Map Identity:**
  1. **Skeleton Guard Blockers & Rally Point** (stalling enemies in kill-zones).
  2. **Runic Pads** on *Kızıl Vadi* (special pad buffs rendered on canvas).
  3. **Voluntary Wave Escalation** (*Lanetli Çağrı*) & **D20 Fate Reroll**.
- **Phase 3 — Campaign, Meta-Progression & Endless:**
  1. **1–3 Star Rating** + `localStorage` **Nekro-Grimoire** meta-upgrades.
  2. **Endless Mode** (Wave 16+ scaling).
  3. **New Necrodice Maps** (*Buzul Kalesi*, *Altın Mahzen*).
