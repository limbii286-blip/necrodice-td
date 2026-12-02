import {
  WORLD,
  MAPS,
  RUNES,
  TOWERS,
  ENEMIES,
  JOKER_CARDS,
  RELICS,
  HERO_DEF,
  getTowerStats,
  getWaveGroups,
  isFateWave,
  isMerchantWave,
  resolveFateFromRoll,
} from './data.js';
import { sfx } from './audio.js';
import { metaStore } from './meta.js';

function buildPathSamples(waypoints) {
  const pts = [];
  let totalLen = 0;
  for (let i = 0; i < waypoints.length - 1; i++) {
    const a = waypoints[i];
    const b = waypoints[i + 1];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const segLen = Math.hypot(dx, dy);
    pts.push({ ax: a.x, ay: a.y, bx: b.x, by: b.y, dx, dy, segLen, startDist: totalLen });
    totalLen += segLen;
  }
  return { segments: pts, totalLen };
}

function samplePath(pathData, dist) {
  const clamped = Math.max(0, Math.min(dist, pathData.totalLen));
  for (const s of pathData.segments) {
    if (clamped <= s.startDist + s.segLen) {
      const t = s.segLen > 0 ? (clamped - s.startDist) / s.segLen : 0;
      return { x: s.ax + s.dx * t, y: s.ay + s.dy * t, dx: s.dx };
    }
  }
  const last = pathData.segments[pathData.segments.length - 1];
  return { x: last.bx, y: last.by, dx: last.dx };
}

function nearestPointOnPath(waypoints, px, py) {
  let best = { x: px, y: py, d2: Infinity };
  for (let i = 0; i < waypoints.length - 1; i++) {
    const a = waypoints[i];
    const b = waypoints[i + 1];
    const vx = b.x - a.x;
    const vy = b.y - a.y;
    const len2 = vx * vx + vy * vy;
    const t = len2 > 0 ? Math.max(0, Math.min(1, ((px - a.x) * vx + (py - a.y) * vy) / len2)) : 0;
    const cx = a.x + vx * t;
    const cy = a.y + vy * t;
    const d2 = (px - cx) ** 2 + (py - cy) ** 2;
    if (d2 < best.d2) best = { x: cx, y: cy, d2 };
  }
  return { x: best.x, y: best.y };
}

export class GameEngine {
  constructor(callbacks = {}) {
    this.cb = callbacks;
    this.nextId = 1;
    this.mapId = 'emerald_rift';
    this.map = MAPS.emerald_rift;
    this.pathData = buildPathSamples(this.map.waypoints);
    this.reset('normal', 'emerald_rift');
  }

  reset(difficulty = 'normal', mapId = this.mapId) {
    this.difficulty = difficulty;
    this.mapId = MAPS[mapId] ? mapId : 'emerald_rift';
    this.map = MAPS[this.mapId];
    this.pathData = buildPathSamples(this.map.waypoints);

    const meta = metaStore.getBonuses();
    this.metaBonuses = meta;

    this.phase = 'title';
    this.gold = 260 + meta.extraGold;
    this.lives = 20 + meta.extraLives;
    this.maxLives = this.lives;
    this.mana = 40 + meta.extraMana;
    this.maxMana = 100 + meta.extraMana;
    this.wave = 0;
    this.totalWaves = 15;
    this.isEndless = false;
    this.speed = 1;

    this.pads = this.map.pads.map((p) => ({ ...p, tower: null }));
    this.towers = [];
    this.enemies = [];
    this.guards = [];
    this.projectiles = [];
    this.beams = [];
    this.lightnings = [];
    this.clouds = [];
    this.craters = [];
    this.particles = [];
    this.rings = [];
    this.coins = [];
    this.floatingTexts = [];
    this.hudSyncAccum = 0;

    const heroSpawn = samplePath(this.pathData, this.pathData.totalLen * 0.45);
    this.hero = {
      id: HERO_DEF.id,
      name: HERO_DEF.name,
      x: heroSpawn.x,
      y: heroSpawn.y,
      homePos: { x: heroSpawn.x, y: heroSpawn.y },
      targetPos: null,
      moving: false,
      facingX: 1,
      level: 1,
      xp: 0,
      hp: HERO_DEF.hp,
      maxHp: HERO_DEF.hp,
      damage: HERO_DEF.damage,
      armor: HERO_DEF.armor,
      alive: true,
      respawnTimer: 0,
      attackCooldown: 0,
      attackAnim: 0,
      skillCd: 0,
      skillAnim: 0,
      combatTimer: 0,
      engagedIds: [],
    };
    this.heroCommandMode = false;

    this.spawnQueue = [];
    this.spawnTimer = 0;
    this.waveActive = false;
    this.activeFate = null;
    this.pendingFateWave = null;
    this.fateRerollUsed = false;

    this.escalateNextWave = false;
    this.waveEscalated = false;

    this.relics = [];
    this.relicIds = new Set();
    this.merchantChoices = [];
    this.merchantRerolls = 0;

    this.selectedPadId = null;
    this.rallyingTowerId = null;
    this.heroCommandMode = false;
    this.armedCardId = null;
    this.cardCooldowns = {};
    for (const c of JOKER_CARDS) this.cardCooldowns[c.id] = 0;

    this.trauma = 0;
    this.shakeTime = 0;
    this.shakeOffset = { x: 0, y: 0 };
    this.hitStopTimer = 0;

    this.stats = {
      kills: 0,
      towersBuilt: 0,
      spellsCast: 0,
      goldEarned: 0,
      starsEarned: 0,
    };

    this.cb.onMapChange?.(this.map);
    this._emitHud();
    this._emitWaveState();
  }

  startGame(difficulty, mapId = this.mapId) {
    this.reset(difficulty, mapId);
    this.phase = 'playing';
    this._emitHud();
    this._emitWaveState();
  }

  hasRelic(id) {
    return this.relicIds.has(id);
  }

  getCardCost(card) {
    return this.hasRelic('mana_crystal') ? Math.round(card.cost * 0.8) : card.cost;
  }

  getBuildCost(typeId) {
    const def = TOWERS[typeId];
    if (!def) return 999;
    return this.hasRelic('obsidian_anvil') ? Math.round(def.cost * 0.88) : def.cost;
  }

  getUpgradeCost(tower) {
    if (!tower || tower.tier >= 2) return null;
    const base = tower.def.upgrades[tower.tier];
    return this.hasRelic('obsidian_anvil') ? Math.round(base * 0.88) : base;
  }

  getPortalWaveCrestPos() {
    const p = this.map.portal;
    return { x: Math.min(WORLD.width - 70, p.x + 68), y: Math.max(46, p.y - 42) };
  }

  selectHero() {
    if (this.phase !== 'playing' || !this.hero?.alive) return false;
    this.heroCommandMode = !this.heroCommandMode;
    this.armedCardId = null;
    this.rallyingTowerId = null;
    this.selectedPadId = null;
    sfx.click();
    this._emitHud();
    return this.heroCommandMode;
  }

  cancelHeroCommand() {
    if (!this.heroCommandMode) return;
    this.heroCommandMode = false;
    this._emitHud();
  }

  moveHeroTo(x, y) {
    if (this.phase !== 'playing' || !this.hero?.alive) return false;
    const clampedX = Math.max(42, Math.min(WORLD.width - 42, x));
    const clampedY = Math.max(42, Math.min(WORLD.height - 42, y));

    for (const eid of this.hero.engagedIds) {
      const e = this.enemies.find((en) => en.id === eid);
      if (e && e.blockedByGuardId === 'hero') e.blockedByGuardId = null;
    }
    this.hero.engagedIds = [];
    this.hero.targetPos = { x: clampedX, y: clampedY };
    this.hero.homePos = { x: clampedX, y: clampedY };
    this.hero.moving = true;
    this.heroCommandMode = false;
    this.rings.push({ x: clampedX, y: clampedY, r: 4, maxR: 24, life: 0.35, maxLife: 0.35, color: '#0ac8b9' });
    sfx.heroMove();
    this._emitHud();
    return true;
  }

  castHeroSkill() {
    if (this.phase !== 'playing' || !this.hero?.alive) return false;
    if (this.hero.skillCd > 0) {
      this._toast(`Güneş Darbesi hazır değil (${Math.ceil(this.hero.skillCd)}s)`);
      return false;
    }
    const h = this.hero;
    const sk = HERO_DEF.skill;
    // Dash slightly toward nearest enemy within 150px
    let nearest = null;
    let bestD = 150;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      const d = Math.hypot(e.x - h.x, e.y - h.y);
      if (d < bestD) {
        bestD = d;
        nearest = e;
      }
    }
    if (nearest) {
      h.facingX = nearest.x >= h.x ? 1 : -1;
      h.x = h.x + (nearest.x - h.x) * 0.45;
      h.y = h.y + (nearest.y - h.y) * 0.45;
      h.homePos = { x: h.x, y: h.y };
    }

    h.skillCd = sk.cooldown;
    h.skillAnim = 0.5;
    h.attackAnim = 1.0;
    this.addTrauma(0.42);
    sfx.heroSkill();
    this.rings.push({ x: h.x, y: h.y, r: 10, maxR: sk.radius, life: 0.45, maxLife: 0.45, color: '#f0d796' });
    this._spawnParticles(h.x, h.y, '#ffe28a', 20, 145);

    const dmg = sk.damage + (h.level - 1) * sk.dmgPerLevel;
    let hits = 0;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (Math.hypot(e.x - h.x, e.y - h.y) <= sk.radius + e.def.radius) {
        e.freezeTimer = Math.max(e.freezeTimer, sk.stunDur);
        this._damageEnemy(e, dmg, true, 'execute', false, null, false, 0);
        hits += 1;
      }
    }
    if (hits > 0) this._grantHeroXp(hits * 12);
    this._addFloatingText(h.x, h.y - 36, 'GÜNEŞ DARBESİ!', '#f0d796');
    this._emitHud();
    return true;
  }

  _grantHeroXp(xp) {
    const h = this.hero;
    if (!h || h.level >= HERO_DEF.maxLevel) return;
    h.xp += xp;
    while (h.level < HERO_DEF.maxLevel) {
      const needed = HERO_DEF.xpCurve[h.level];
      if (h.xp < needed) break;
      h.level += 1;
      h.maxHp = HERO_DEF.hp + (h.level - 1) * HERO_DEF.hpPerLevel;
      h.hp = h.maxHp;
      h.damage = HERO_DEF.damage + (h.level - 1) * HERO_DEF.dmgPerLevel;
      this.rings.push({ x: h.x, y: h.y, r: 8, maxR: 54, life: 0.55, maxLife: 0.55, color: '#f0d796' });
      this._spawnParticles(h.x, h.y - 12, '#f0d796', 16, 100);
      this._addFloatingText(h.x, h.y - 42, `SEVİYE ${h.level}!`, '#f0d796');
      sfx.levelUp();
    }
  }

  _updateHero(dt, realDt) {
    const h = this.hero;
    if (!h) return;
    if (h.skillCd > 0) h.skillCd = Math.max(0, h.skillCd - dt);
    if (h.attackAnim > 0) h.attackAnim = Math.max(0, h.attackAnim - realDt * 4.2);
    if (h.skillAnim > 0) h.skillAnim = Math.max(0, h.skillAnim - realDt * 2.5);

    if (!h.alive) {
      h.respawnTimer -= dt;
      if (h.respawnTimer <= 0) {
        h.alive = true;
        h.hp = h.maxHp;
        h.x = h.homePos.x;
        h.y = h.homePos.y;
        this.rings.push({ x: h.x, y: h.y, r: 8, maxR: 38, life: 0.45, maxLife: 0.45, color: '#0ac8b9' });
        this._addFloatingText(h.x, h.y - 32, 'Aurelia Hazır!', '#0ac8b9');
      }
      return;
    }

    if (h.attackCooldown > 0) h.attackCooldown -= dt;
    if (h.combatTimer > 0) h.combatTimer = Math.max(0, h.combatTimer - dt);

    // Move toward player-set targetPos
    if (h.moving && h.targetPos) {
      const dx = h.targetPos.x - h.x;
      const dy = h.targetPos.y - h.y;
      const dist = Math.hypot(dx, dy);
      if (Math.abs(dx) > 1) h.facingX = dx >= 0 ? 1 : -1;
      if (dist <= 4) {
        h.x = h.targetPos.x;
        h.y = h.targetPos.y;
        h.moving = false;
        h.targetPos = null;
      } else {
        const step = Math.min(dist, HERO_DEF.moveSpeed * dt);
        h.x += (dx / dist) * step;
        h.y += (dy / dist) * step;
      }
      return;
    }

    // Prune invalid engaged enemies
    h.engagedIds = h.engagedIds.filter((id) => {
      const e = this.enemies.find((en) => en.id === id && en.hp > 0);
      if (!e || Math.hypot(e.x - h.x, e.y - h.y) > 74) {
        if (e && e.blockedByGuardId === 'hero') e.blockedByGuardId = null;
        return false;
      }
      return true;
    });

    // Block up to 2 nearby enemies
    if (h.engagedIds.length < HERO_DEF.blockCount) {
      for (const e of this.enemies) {
        if (e.hp <= 0 || e.blockedByGuardId) continue;
        if (Math.hypot(e.x - h.x, e.y - h.y) <= 56) {
          h.engagedIds.push(e.id);
          e.blockedByGuardId = 'hero';
          if (h.engagedIds.length >= HERO_DEF.blockCount) break;
        }
      }
    }

    // Attack engaged (or nearby) enemy
    const target = h.engagedIds.length > 0
      ? this.enemies.find((en) => en.id === h.engagedIds[0] && en.hp > 0)
      : this.enemies.find((en) => en.hp > 0 && Math.hypot(en.x - h.x, en.y - h.y) <= 58);

    if (target) {
      h.combatTimer = 3.0;
      h.facingX = target.x >= h.x ? 1 : -1;
      if (h.attackCooldown <= 0) {
        h.attackCooldown = 1 / HERO_DEF.attackRate;
        h.attackAnim = 1.0;
        const crit = Math.random() < 0.18;
        const dmg = crit ? h.damage * 1.75 : h.damage;
        this._damageEnemy(target, dmg, false, 'normal', crit, null, false, 0.15);
        this._grantHeroXp(6);
        this._spawnParticles(target.x, target.y, '#5ef7ff', 4, 55);
      }
      if (h.engagedIds.length > 0) {
        const enemyDps = (target.def.boss ? 44 : target.typeId === 'siege_cannon' ? 22 : 13) * (1 - h.armor);
        h.hp -= enemyDps * dt;
        if (h.hp <= 0) {
          h.hp = 0;
          h.alive = false;
          h.respawnTimer = HERO_DEF.respawnTime;
          for (const eid of h.engagedIds) {
            const e = this.enemies.find((en) => en.id === eid);
            if (e && e.blockedByGuardId === 'hero') e.blockedByGuardId = null;
          }
          h.engagedIds = [];
          this._spawnParticles(h.x, h.y, '#0ac8b9', 12, 75);
          this._toast('Aurelia düştü! Yeniden doğuyor...');
        }
      }
    } else if (h.combatTimer <= 0 && h.hp < h.maxHp) {
      h.hp = Math.min(h.maxHp, h.hp + HERO_DEF.regenRate * dt);
    }
  }

  togglePause() {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this._toast('Oyun Duraklatıldı');
    } else if (this.phase === 'paused') {
      this.phase = 'playing';
      this._toast('Oyun Devam Ediyor');
    }
    this._emitWaveState();
  }

  toggleSpeed() {
    this.speed = this.speed === 1 ? 2 : this.speed === 2 ? 3 : 1;
    this._emitWaveState();
    return this.speed;
  }

  toggleEscalation() {
    if (this.phase !== 'playing') return this.escalateNextWave;
    this.escalateNextWave = !this.escalateNextWave;
    sfx.click();
    this._emitWaveState();
    return this.escalateNextWave;
  }

  addTrauma(amount) {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  triggerHitStop(sec) {
    this.hitStopTimer = Math.max(this.hitStopTimer, sec);
  }

  canCallNextWave() {
    if (this.phase !== 'playing') return false;
    if (!this.isEndless && this.wave >= this.totalWaves) return false;
    if (!this.waveActive) return true;
    return this.spawnQueue.length === 0;
  }

  getNextWavePreview() {
    if (!this.isEndless && this.wave >= this.totalWaves) return null;
    const nextNum = this.wave + 1;
    const groups = getWaveGroups(nextNum);
    const merged = new Map();
    let isBoss = false;
    for (const g of groups) {
      const def = ENEMIES[g.type];
      if (!def) continue;
      if (def.boss) isBoss = true;
      const prev = merged.get(g.type);
      if (prev) prev.count += g.count;
      else {
        merged.set(g.type, {
          typeId: g.type,
          name: def.name,
          icon: def.icon,
          traits: def.traits || [],
          count: g.count,
          boss: !!def.boss,
        });
      }
    }
    return {
      waveNum: nextNum,
      isBoss,
      isFate: isFateWave(nextNum),
      groups: [...merged.values()],
    };
  }

  _rollD20Number() {
    let roll = 1 + Math.floor(Math.random() * 20);
    if (this.hasRelic('fate_cheater')) {
      roll = Math.min(20, Math.max(10, roll + 3));
    }
    return roll;
  }

  getFateRerollCost() {
    return Math.round(40 * (this.metaBonuses?.rerollDiscount || 1.0));
  }

  callNextWave() {
    if (!this.canCallNextWave()) return false;

    if (this.waveActive && this.enemies.length > 0) {
      const bonus = 15 + this.wave * 2;
      this.gold += bonus;
      this.stats.goldEarned += bonus;
      this._addFloatingText(this.map.portal.x + 70, this.map.portal.y - 18, `+${bonus} Erken Çağrı`, '#f0e6d2');
    }

    const nextWaveNum = this.wave + 1;
    if (isFateWave(nextWaveNum)) {
      this.pendingFateWave = nextWaveNum;
      this.fateRerollUsed = false;
      this.phase = 'd20_roll';
      const roll = this._rollD20Number();
      const fate = resolveFateFromRoll(roll);
      this.cb.onFateRoll?.(nextWaveNum, roll, fate, false);
      return true;
    }

    this.activeFate = null;
    this._beginWave(nextWaveNum);
    return true;
  }

  rerollFate() {
    if (this.phase !== 'd20_roll' || this.fateRerollUsed) return false;
    const cost = this.getFateRerollCost();
    if (this.gold < cost) {
      this._toast('Yeniden atmak için yetersiz altın!');
      return false;
    }
    this.gold -= cost;
    this.fateRerollUsed = true;
    const roll = this._rollD20Number();
    const fate = resolveFateFromRoll(roll);
    this._emitHud();
    this.cb.onFateRoll?.(this.pendingFateWave, roll, fate, true);
    return true;
  }

  acceptFateAndStart(fate) {
    if (this.phase !== 'd20_roll' || !this.pendingFateWave) return;
    this.activeFate = fate;
    const waveNum = this.pendingFateWave;
    this.pendingFateWave = null;
    this.phase = 'playing';
    this._beginWave(waveNum);
  }

  _beginWave(waveNum) {
    this.wave = waveNum;
    this.waveActive = true;
    this.waveEscalated = this.escalateNextWave;
    this.escalateNextWave = false;

    const groups = getWaveGroups(waveNum);
    this.spawnQueue = [];
    let hasBoss = false;
    for (const g of groups) {
      if (ENEMIES[g.type]?.boss) hasBoss = true;
      for (let i = 0; i < g.count; i++) {
        this.spawnQueue.push({ type: g.type, delay: i === 0 ? 0.35 : g.interval });
      }
    }
    this.spawnTimer = 0.25;

    if (this.isEndless) {
      metaStore.recordEndlessWave(this.mapId, waveNum);
    }

    if (hasBoss) {
      sfx.bossHorn();
      this._toast(`⚠ Dalga ${waveNum}: BOSS YAKLAŞIYOR!`);
    } else if (this.waveEscalated) {
      sfx.bossHorn();
      this._toast(`🔥 Lanetli Dalga ${waveNum} (+%35 Altın)!`);
    } else {
      sfx.card();
      this._toast(`Dalga ${waveNum} Başladı`);
    }
    this._emitHud();
    this._emitWaveState();
  }

  _spawnEnemy(typeId, startDist = 0) {
    const def = ENEMIES[typeId];
    if (!def) return;
    const diffHp = this.difficulty === 'cursed' ? 1.25 : 1.0;
    const diffSpd = this.difficulty === 'cursed' ? 1.08 : 1.0;
    const fateHp = this.activeFate?.enemyHpMult || 1.0;
    const endlessMult = this.wave > 15 ? Math.pow(1.13, this.wave - 15) : 1.0;
    const escMult = this.waveEscalated ? 1.20 : 1.0;
    const hp = Math.round(def.hp * diffHp * fateHp * endlessMult * escMult);
    const pos = samplePath(this.pathData, startDist);

    this.enemies.push({
      id: this.nextId++,
      typeId,
      def,
      x: pos.x,
      y: pos.y,
      facingX: pos.dx >= 0 ? 1 : -1,
      dist: startDist,
      hp,
      maxHp: hp,
      baseSpeed: def.speed * diffSpd,
      armor: def.armor,
      slowTimer: 0,
      slowAmount: 0,
      freezeTimer: 0,
      burnTimer: 0,
      burnDps: 0,
      burnSourceTower: null,
      shredTimer: 0,
      shredAmount: 0,
      shatterVuln: 0,
      arcaneMarkTimer: 0,
      arcaneBonus: 0,
      hitFlash: 0,
      frenzyTimer: 0,
      abilityCooldown: def.boss ? 5.5 : 0,
      blockedByGuardId: null,
    });
  }

  buildTower(padId, towerTypeId) {
    const pad = this.pads.find((p) => p.id === padId);
    const def = TOWERS[towerTypeId];
    if (!pad || pad.tower || !def) return false;
    const cost = this.getBuildCost(towerTypeId);
    if (this.gold < cost) {
      this._toast('Yetersiz Altın!');
      return false;
    }

    this.gold -= cost;
    const tower = {
      id: this.nextId++,
      padId,
      pad,
      rune: pad.rune ? RUNES[pad.rune] : null,
      typeId: towerTypeId,
      def,
      tier: 0,
      branch: null,
      x: pad.x,
      y: pad.y,
      aimAngle: -0.4,
      cooldown: 0.15,
      targetMode: 'first',
      recoil: 0,
      hasteTimer: 0,
      totalSpent: cost,
      totalDamage: 0,
      kills: 0,
      rallyPoint: null,
      beamTargetId: null,
      beamRamp: 0,
    };
    pad.tower = tower;
    this.towers.push(tower);
    this.stats.towersBuilt += 1;

    if (towerTypeId === 'barracks') {
      tower.rallyPoint = nearestPointOnPath(this.map.waypoints, tower.x, tower.y);
      this._syncGuardsForTower(tower, getTowerStats(tower));
    }

    this.rings.push({ x: pad.x, y: pad.y, r: 8, maxR: 48, life: 0.35, maxLife: 0.35, color: '#f0c75e' });
    sfx.build();
    this._emitHud();
    return tower;
  }

  upgradeTower(towerId, branchKey = null) {
    const t = this.towers.find((tw) => tw.id === towerId);
    if (!t || t.tier >= 2) return false;
    if (t.tier === 1 && !branchKey) return false;
    const cost = this.getUpgradeCost(t);
    if (cost === null || this.gold < cost) {
      this._toast('Yükseltme için yetersiz altın!');
      return false;
    }

    this.gold -= cost;
    t.totalSpent += cost;
    t.tier += 1;
    if (t.tier === 2 && branchKey) {
      t.branch = branchKey;
    }

    const stats = getTowerStats(t);
    if (t.typeId === 'barracks') {
      if (!t.rallyPoint) t.rallyPoint = nearestPointOnPath(this.map.waypoints, t.x, t.y);
      this._syncGuardsForTower(t, stats);
    }

    this.rings.push({ x: t.x, y: t.y, r: 10, maxR: 62, life: 0.42, maxLife: 0.42, color: stats.color || '#f0e6d2' });
    this._addFloatingText(t.x, t.y - 28, t.tier === 2 ? `${stats.name}!` : `Seviye ${t.tier + 1}!`, '#f0e6d2');
    sfx.upgrade();
    this._emitHud();
    return true;
  }

  _syncGuardsForTower(tower, stats) {
    const existing = this.guards.filter((g) => g.towerId === tower.id);
    const targetCount = stats.guardCount || 2;
    const bannerMult = this.hasRelic('vanguard_banner') ? 1.40 : 1.0;
    const hp = Math.round((stats.guardHp || 170) * bannerMult);
    const dmg = Math.round((stats.guardDmg || 18) * bannerMult);
    const offsets = [
      { ox: -13, oy: -5 },
      { ox: 13, oy: 5 },
      { ox: 0, oy: -12 },
    ];

    for (let i = 0; i < targetCount; i++) {
      const off = offsets[i % offsets.length];
      if (existing[i]) {
        const g = existing[i];
        g.maxHp = hp;
        g.hp = hp;
        g.dmg = dmg;
        g.thorns = stats.guardThorns || 0;
        g.critChance = stats.guardCrit || 0;
        g.attackRate = stats.rate || 1.0;
        g.respawnDur = stats.guardRespawn || 6.0;
        g.respawnTimer = 0;
      } else {
        const rp = tower.rallyPoint || { x: tower.x, y: tower.y };
        this.guards.push({
          id: this.nextId++,
          towerId: tower.id,
          tower,
          offsetX: off.ox,
          offsetY: off.oy,
          x: rp.x + off.ox,
          y: rp.y + off.oy,
          hp,
          maxHp: hp,
          dmg,
          thorns: stats.guardThorns || 0,
          critChance: stats.guardCrit || 0,
          attackRate: stats.rate || 1.0,
          attackCooldown: 0,
          respawnTimer: 0,
          respawnDur: stats.guardRespawn || 6.0,
          engagedEnemyId: null,
        });
      }
    }
  }

  startRallyMode(towerId) {
    const t = this.towers.find((tw) => tw.id === towerId);
    if (!t || t.typeId !== 'barracks') return false;
    this.rallyingTowerId = towerId;
    this.armedCardId = null;
    sfx.click();
    return true;
  }

  setRallyPoint(towerId, worldX, worldY) {
    const t = this.towers.find((tw) => tw.id === towerId);
    if (!t) return false;
    const range = this.getEffectiveTowerRange(t);
    let rx = worldX;
    let ry = worldY;
    const dist = Math.hypot(rx - t.x, ry - t.y);
    if (dist > range) {
      const ratio = range / dist;
      rx = t.x + (rx - t.x) * ratio;
      ry = t.y + (ry - t.y) * ratio;
    }
    const snapped = nearestPointOnPath(this.map.waypoints, rx, ry);
    if (Math.hypot(snapped.x - t.x, snapped.y - t.y) <= range + 25) {
      t.rallyPoint = snapped;
    } else {
      t.rallyPoint = { x: rx, y: ry };
    }

    for (const g of this.guards) {
      if (g.towerId === t.id && g.engagedEnemyId) {
        const en = this.enemies.find((e) => e.id === g.engagedEnemyId);
        if (en && en.blockedByGuardId === g.id) en.blockedByGuardId = null;
        g.engagedEnemyId = null;
      }
    }

    this.rallyingTowerId = null;
    this.rings.push({ x: t.rallyPoint.x, y: t.rallyPoint.y, r: 6, maxR: 34, life: 0.35, maxLife: 0.35, color: '#0ac8b9' });
    this._addFloatingText(t.rallyPoint.x, t.rallyPoint.y - 18, 'Toplanma Noktası', '#0ac8b9');
    sfx.click();
    return true;
  }

  sellTower(towerId) {
    const idx = this.towers.findIndex((tw) => tw.id === towerId);
    if (idx === -1) return false;
    const t = this.towers[idx];
    const refundRate = this.metaBonuses?.sellRefundRate || 0.70;
    const refund = Math.round(t.totalSpent * refundRate);
    this.gold += refund;
    const pad = this.pads.find((p) => p.id === t.padId);
    if (pad) pad.tower = null;

    for (let i = this.guards.length - 1; i >= 0; i--) {
      if (this.guards[i].towerId === t.id) {
        const gid = this.guards[i].id;
        for (const e of this.enemies) {
          if (e.blockedByGuardId === gid) e.blockedByGuardId = null;
        }
        this.guards.splice(i, 1);
      }
    }

    if (this.rallyingTowerId === t.id) this.rallyingTowerId = null;
    this.towers.splice(idx, 1);
    this._addFloatingText(t.x, t.y - 24, `+${refund} ✦`, '#f0c75e');
    sfx.sell();
    this._emitHud();
    return true;
  }

  setTowerTargetMode(towerId, mode) {
    const t = this.towers.find((tw) => tw.id === towerId);
    if (!t) return;
    t.targetMode = mode;
    sfx.click();
  }

  armJokerCard(cardId) {
    if (this.phase !== 'playing') return false;
    const card = JOKER_CARDS.find((c) => c.id === cardId);
    if (!card) return false;
    if (this.armedCardId === cardId) {
      this.armedCardId = null;
      return false;
    }
    if ((this.cardCooldowns[cardId] || 0) > 0) {
      this._toast('Büyü bekleme süresinde!');
      return false;
    }
    const cost = this.getCardCost(card);
    if (this.mana < cost) {
      this._toast('Yetersiz Mana!');
      return false;
    }
    this.armedCardId = cardId;
    this.selectedPadId = null;
    this.rallyingTowerId = null;
    sfx.card();
    return true;
  }

  castJokerAt(x, y) {
    if (!this.armedCardId || this.phase !== 'playing') return false;
    const card = JOKER_CARDS.find((c) => c.id === this.armedCardId);
    if (!card) return false;
    const cost = this.getCardCost(card);
    if (this.mana < cost || (this.cardCooldowns[card.id] || 0) > 0) {
      this.armedCardId = null;
      return false;
    }

    this.mana -= cost;
    this.cardCooldowns[card.id] = card.cooldown;
    this.armedCardId = null;
    this.stats.spellsCast += 1;
    sfx.joker();

    if (card.id === 'comet') {
      this.addTrauma(0.75);
      this.triggerHitStop(0.06);
      sfx.explosion();
      this._addCrater(x, y, 28);
      this.rings.push({ x, y, r: 12, maxR: card.radius, life: 0.55, maxLife: 0.55, color: '#ff7b3b' });
      this._spawnParticles(x, y, '#ff9642', 24, 150);
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        if (Math.hypot(e.x - x, e.y - y) <= card.radius + e.def.radius) {
          this._damageEnemy(e, 170, true, 'fire');
        }
      }
      this._addFloatingText(x, y - 20, 'GÖKTAŞI!', '#ff9642');
    } else if (card.id === 'glacial') {
      this.addTrauma(0.3);
      sfx.hit('frost');
      this.rings.push({ x, y, r: 12, maxR: card.radius, life: 0.55, maxLife: 0.55, color: '#7be0ff' });
      this._spawnParticles(x, y, '#9be8ff', 18, 110);
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        if (Math.hypot(e.x - x, e.y - y) <= card.radius + e.def.radius) {
          e.freezeTimer = Math.max(e.freezeTimer, 3.5);
          this._damageEnemy(e, 45, true, 'frost');
        }
      }
      this._addFloatingText(x, y - 20, 'AYAZ DALGASI!', '#8ce3ff');
    } else if (card.id === 'overdrive') {
      this.rings.push({ x, y, r: 12, maxR: card.radius, life: 0.6, maxLife: 0.6, color: '#0ac8b9' });
      this._spawnParticles(x, y, '#0ac8b9', 16, 95);
      let buffed = 0;
      for (const t of this.towers) {
        if (Math.hypot(t.x - x, t.y - y) <= card.radius) {
          t.hasteTimer = Math.max(t.hasteTimer, 7.0);
          buffed += 1;
        }
      }
      this._addFloatingText(x, y - 20, buffed > 0 ? `+${buffed} Kule Hızlandı!` : 'Kule Yok', '#0ac8b9');
    } else if (card.id === 'smite') {
      sfx.dice();
      this.addTrauma(0.65);
      this.lightnings.push({
        points: [
          { x: x - 12, y: 0 },
          { x: x + 10, y: y * 0.35 },
          { x: x - 8, y: y * 0.7 },
          { x, y },
        ],
        life: 0.28,
        maxLife: 0.28,
        color: '#f0c75e',
        width: 4.5,
      });
      this.rings.push({ x, y, r: 10, maxR: card.radius, life: 0.45, maxLife: 0.45, color: '#f0c75e' });
      this._spawnParticles(x, y, '#f0c75e', 18, 130);
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        if (Math.hypot(e.x - x, e.y - y) <= card.radius + e.def.radius) {
          let dmg = 320;
          if (e.def.boss) dmg = Math.max(320, Math.round(e.maxHp * 0.25));
          else if (e.hp / e.maxHp <= 0.35) dmg = 640;
          this._damageEnemy(e, dmg, true, 'execute');
        }
      }
      this._addFloatingText(x, y - 24, 'YILDIRIM İNFAZI!', '#f0c75e');
    }

    this._emitHud();
    return true;
  }

  _addCrater(x, y, r) {
    if (this.craters.length > 18) this.craters.shift();
    this.craters.push({ x, y, r, life: 6.0, maxLife: 6.0 });
  }

  getEffectiveTowerRange(tower) {
    const stats = getTowerStats(tower);
    return Math.round(stats.range * (tower.rune?.rangeMult || 1));
  }

  getTowerBuffs(tower) {
    let rateMult = this.activeFate?.towerRateMult || 1.0;
    let dmgMult = (this.activeFate?.towerDmgMult || 1.0) * (this.metaBonuses?.dmgMult || 1.0);
    let critChance = this.activeFate?.critBonus || 0;

    if (tower.rune?.dmgMult) dmgMult *= tower.rune.dmgMult;
    if (tower.rune?.rateMult) rateMult += tower.rune.rateMult - 1;

    if (this.hasRelic('hextech_core')) {
      dmgMult *= 1.12;
      critChance += 0.08;
    }
    if (this.hasRelic('zeal_blade')) {
      rateMult += 0.15;
    }
    if (tower.hasteTimer > 0) rateMult += 0.65;

    let bestAuraRate = 0;
    let bestAuraCrit = 0;
    let bestAuraDmg = 0;
    let inAura = false;
    for (const other of this.towers) {
      if (other.typeId !== 'shrine' || other.id === tower.id) continue;
      const stats = getTowerStats(other);
      if (Math.hypot(other.x - tower.x, other.y - tower.y) <= (stats.auraRange || 170)) {
        inAura = true;
        bestAuraRate = Math.max(bestAuraRate, stats.auraRate || 0);
        bestAuraCrit = Math.max(bestAuraCrit, stats.auraCrit || 0);
        bestAuraDmg = Math.max(bestAuraDmg, stats.auraDmg || 0);
      }
    }
    rateMult += bestAuraRate;
    critChance += bestAuraCrit;
    dmgMult *= 1 + bestAuraDmg;

    return { rateMult, dmgMult, critChance, inAura };
  }

  update(rawDt) {
    const realDt = Math.min(rawDt, 0.05);

    if (this.trauma > 0) {
      this.trauma = Math.max(0, this.trauma - 1.5 * realDt);
      const shake = this.trauma * this.trauma;
      this.shakeTime += realDt * 34;
      this.shakeOffset.x = 12 * shake * Math.sin(this.shakeTime * 1.7);
      this.shakeOffset.y = 9 * shake * Math.sin(this.shakeTime * 2.3);
    } else {
      this.shakeOffset.x = 0;
      this.shakeOffset.y = 0;
    }

    if (this.phase !== 'playing') return;

    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - realDt);
      return;
    }

    const dt = realDt * this.speed;

    let cdChanged = false;
    for (const c of JOKER_CARDS) {
      if (this.cardCooldowns[c.id] > 0) {
        this.cardCooldowns[c.id] = Math.max(0, this.cardCooldowns[c.id] - dt);
        cdChanged = true;
      }
    }
    if (this.waveActive && this.mana < this.maxMana) {
      const manaMult = (this.metaBonuses?.manaRegenMult || 1.0) * (this.hasRelic('mana_crystal') ? 1.40 : 1.0);
      this.mana = Math.min(this.maxMana, this.mana + dt * 1.6 * manaMult);
    }

    if (this.spawnQueue.length > 0) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        const next = this.spawnQueue.shift();
        this._spawnEnemy(next.type);
        this.spawnTimer = this.spawnQueue.length > 0 ? this.spawnQueue[0].delay : 0;
      }
    }

    // Plasma burn zones (Hextech Havanı)
    for (let i = this.clouds.length - 1; i >= 0; i--) {
      const cl = this.clouds[i];
      cl.life -= dt;
      if (cl.life <= 0) {
        this.clouds.splice(i, 1);
        continue;
      }
      for (const e of this.enemies) {
        if (Math.hypot(e.x - cl.x, e.y - cl.y) <= cl.r + e.def.radius) {
          e.burnTimer = Math.max(e.burnTimer, 1.0);
          e.burnDps = Math.max(e.burnDps, cl.dps);
          e.burnSourceTower = cl.tower;
        }
      }
    }

    this._updateGuards(dt);
    this._updateHero(dt, realDt);

    // Update enemies
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - realDt * 5);
      if (e.slowTimer > 0) e.slowTimer = Math.max(0, e.slowTimer - dt);
      if (e.freezeTimer > 0) e.freezeTimer = Math.max(0, e.freezeTimer - dt);
      if (e.shredTimer > 0) e.shredTimer = Math.max(0, e.shredTimer - dt);
      if (e.arcaneMarkTimer > 0) e.arcaneMarkTimer = Math.max(0, e.arcaneMarkTimer - dt);
      if (e.frenzyTimer > 0) e.frenzyTimer = Math.max(0, e.frenzyTimer - dt);

      if (e.burnTimer > 0) {
        e.burnTimer = Math.max(0, e.burnTimer - dt);
        const bMult = this.hasRelic('runic_catalyst') ? 1.35 : 1.0;
        const bDmg = e.burnDps * bMult * dt;
        e.hp -= bDmg;
        if (e.burnSourceTower) e.burnSourceTower.totalDamage += bDmg;
      }

      if (e.def.boss) {
        if (e.typeId === 'boss_drake' && e.burnTimer <= 0 && e.hp < e.maxHp) {
          e.hp = Math.min(e.maxHp, e.hp + 22 * dt);
        }
        e.abilityCooldown -= dt;
        if (e.abilityCooldown <= 0) {
          if (e.typeId === 'boss_alpha') {
            e.frenzyTimer = 2.6;
            e.abilityCooldown = 7.5;
            this._addFloatingText(e.x, e.y - 28, 'ULUMA!', '#ff8559');
          } else if (e.typeId === 'boss_baron') {
            e.abilityCooldown = 7.0;
            for (let s = 0; s < 3; s++) {
              this._spawnEnemy('voidling', Math.max(0, e.dist - 24 - s * 20));
            }
            this._addFloatingText(e.x, e.y - 30, 'HİÇLİK ÇAĞRISI!', '#c97bff');
          } else {
            e.abilityCooldown = 99;
          }
        }
      }

      if (e.hp <= 0) {
        this._handleEnemyDeath(e, e.burnSourceTower);
        this.enemies.splice(i, 1);
        continue;
      }

      let isBlocked = false;
      if (e.blockedByGuardId) {
        const g = this.guards.find((gd) => gd.id === e.blockedByGuardId && gd.hp > 0);
        if (g) isBlocked = true;
        else e.blockedByGuardId = null;
      }

      if (e.freezeTimer <= 0 && !isBlocked) {
        const fateSpd = this.activeFate?.enemySpeedMult || 1.0;
        const relicSpd = this.hasRelic('cursed_pact_greed') ? 1.12 : 1.0;
        const slowFactor = e.slowTimer > 0 ? 1 - e.slowAmount : 1;
        const frenzyFactor = e.frenzyTimer > 0 ? 1.55 : 1;
        e.dist += e.baseSpeed * fateSpd * relicSpd * slowFactor * frenzyFactor * dt;
      }

      if (e.dist >= this.pathData.totalLen) {
        this.lives = Math.max(0, this.lives - e.def.lives);
        this.enemies.splice(i, 1);
        this.addTrauma(0.45);
        sfx.gateHit();
        this._emitHud();
        if (this.lives <= 0) {
          this._finishGame(false);
          return;
        }
        continue;
      }

      const pos = samplePath(this.pathData, e.dist);
      e.x = pos.x;
      e.y = pos.y;
      if (Math.abs(pos.dx) > 1) e.facingX = pos.dx > 0 ? 1 : -1;
    }

    // Update towers
    for (const t of this.towers) {
      if (t.recoil > 0) t.recoil = Math.max(0, t.recoil - realDt * 4.5);
      if (t.hasteTimer > 0) t.hasteTimer = Math.max(0, t.hasteTimer - dt);
      if (t.typeId === 'barracks') continue;

      t.cooldown -= dt;
      if (t.cooldown > 0) continue;

      const tierStats = getTowerStats(t);
      const effRange = this.getEffectiveTowerRange(t);
      const buffs = this.getTowerBuffs(t);
      const targets = this._findTargets(t, effRange, tierStats.multiShot || 1);
      if (targets.length === 0) {
        t.beamTargetId = null;
        t.beamRamp = 0;
        continue;
      }

      t.aimAngle = Math.atan2(targets[0].y - t.y, targets[0].x - t.x);
      t.cooldown = 1 / (tierStats.rate * buffs.rateMult);
      t.recoil = 1;
      sfx.shoot(t.typeId);

      if (t.typeId === 'shrine') {
        const tgt = targets[0];
        let baseDmg = tierStats.damage;
        if (tierStats.beamRamp) {
          if (t.beamTargetId === tgt.id) t.beamRamp = Math.min(6, t.beamRamp + 1);
          else {
            t.beamTargetId = tgt.id;
            t.beamRamp = 0;
          }
          baseDmg *= 1 + t.beamRamp * 0.20;
        }
        const dmg = this._computeTowerDamage(baseDmg, buffs, tgt, t, tierStats);
        this._damageEnemy(tgt, dmg.amount, false, 'shrine', dmg.crit, t, buffs.inAura);
        this.beams.push({
          x1: t.x,
          y1: t.y - 26,
          x2: tgt.x,
          y2: tgt.y,
          life: 0.16,
          maxLife: 0.16,
          color: tierStats.color || '#f0c75e',
        });
        sfx.hit('oracle');
      } else if (t.typeId === 'mage' && tierStats.chainCount) {
        this._fireChainLightning(t, targets[0], tierStats, buffs);
      } else {
        for (const tgt of targets) {
          const dist = Math.hypot(tgt.x - t.x, tgt.y - (t.y - 14));
          const spd = tierStats.projSpeed || 400;
          this.projectiles.push({
            x: t.x,
            y: t.y - 14,
            startX: t.x,
            startY: t.y - 14,
            target: tgt,
            lastX: tgt.x,
            lastY: tgt.y,
            progress: 0,
            totalTime: Math.max(0.08, dist / spd),
            arcHeight: tierStats.arc ? 52 : 0,
            tower: t,
            tierStats,
            buffs,
            speed: spd,
          });
        }
      }
    }

    // Update projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      if (p.target && p.target.hp > 0) {
        p.lastX = p.target.x;
        p.lastY = p.target.y;
      }

      if (p.arcHeight > 0) {
        p.progress += dt / p.totalTime;
        if (p.progress >= 1) {
          p.x = p.lastX;
          p.y = p.lastY;
          this._resolveProjectileHit(p);
          this.projectiles.splice(i, 1);
        } else {
          const u = p.progress;
          p.x = p.startX + (p.lastX - p.startX) * u;
          p.y = p.startY + (p.lastY - p.startY) * u - Math.sin(u * Math.PI) * p.arcHeight;
        }
      } else {
        const dx = p.lastX - p.x;
        const dy = p.lastY - p.y;
        const dist = Math.hypot(dx, dy);
        const step = p.speed * dt;
        p.angle = Math.atan2(dy, dx);
        if (dist <= step + 8) {
          this._resolveProjectileHit(p);
          this.projectiles.splice(i, 1);
        } else {
          p.x += (dx / dist) * step;
          p.y += (dy / dist) * step;
        }
      }
    }

    // Visual effects decay
    for (let i = this.beams.length - 1; i >= 0; i--) {
      this.beams[i].life -= realDt;
      if (this.beams[i].life <= 0) this.beams.splice(i, 1);
    }
    for (let i = this.lightnings.length - 1; i >= 0; i--) {
      this.lightnings[i].life -= realDt;
      if (this.lightnings[i].life <= 0) this.lightnings.splice(i, 1);
    }
    for (let i = this.craters.length - 1; i >= 0; i--) {
      this.craters[i].life -= dt;
      if (this.craters[i].life <= 0) this.craters.splice(i, 1);
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= realDt;
      r.r = r.maxR * (1 - r.life / r.maxLife);
      if (r.life <= 0) this.rings.splice(i, 1);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= realDt;
      pt.x += pt.vx * realDt;
      pt.y += pt.vy * realDt;
      pt.vx *= 0.94;
      pt.vy *= 0.94;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= realDt;
      ft.y -= 26 * realDt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }
    for (let i = this.coins.length - 1; i >= 0; i--) {
      const cn = this.coins[i];
      cn.life -= realDt;
      cn.vy += 260 * realDt;
      cn.x += cn.vx * realDt;
      cn.y += cn.vy * realDt;
      if (cn.life <= 0) this.coins.splice(i, 1);
    }

    this.hudSyncAccum += realDt;
    const hasBoss = this.enemies.some((e) => e.def.boss);
    const heroNeedsSync = !this.hero.alive || this.hero.hp < this.hero.maxHp || this.hero.skillCd > 0;
    const periodicSync = this.hudSyncAccum >= 0.1 && (hasBoss || heroNeedsSync || this.waveActive);
    if (periodicSync) this.hudSyncAccum = 0;

    if (this.waveActive && this.spawnQueue.length === 0 && this.enemies.length === 0) {
      this._onWaveCompleted();
    } else if (cdChanged || periodicSync) {
      this._emitHud();
    }
  }

  _fireChainLightning(tower, firstTarget, tierStats, buffs) {
    const hitIds = new Set();
    const pts = [{ x: tower.x, y: tower.y - 26 }];
    let cur = firstTarget;
    let mult = 1.0;

    for (let hop = 0; hop < (tierStats.chainCount || 4); hop++) {
      if (!cur || cur.hp <= 0) break;
      hitIds.add(cur.id);
      pts.push({ x: cur.x, y: cur.y });
      const dmg = this._computeTowerDamage(tierStats.damage * mult, buffs, cur, tower, tierStats);
      cur.arcaneMarkTimer = Math.max(cur.arcaneMarkTimer, 4.0);
      this._damageEnemy(cur, dmg.amount, false, 'mage', dmg.crit, tower, buffs.inAura, tierStats.armorPierce || 0.85);
      this._spawnParticles(cur.x, cur.y, '#38e8ff', 4, 65);

      let next = null;
      let bestD = 140;
      for (const e of this.enemies) {
        if (e.hp <= 0 || hitIds.has(e.id)) continue;
        const d = Math.hypot(e.x - cur.x, e.y - cur.y);
        if (d <= bestD) {
          bestD = d;
          next = e;
        }
      }
      cur = next;
      mult *= 0.85;
    }

    this.lightnings.push({
      points: pts,
      life: 0.22,
      maxLife: 0.22,
      color: '#38e8ff',
      width: 3,
    });
    sfx.hit('oracle');
  }

  _updateGuards(dt) {
    for (const g of this.guards) {
      if (g.hp <= 0) {
        g.respawnTimer -= dt;
        if (g.respawnTimer <= 0) {
          g.hp = g.maxHp;
          const rp = g.tower.rallyPoint || { x: g.tower.x, y: g.tower.y };
          g.x = rp.x + g.offsetX;
          g.y = rp.y + g.offsetY;
          this.rings.push({ x: g.x, y: g.y, r: 4, maxR: 22, life: 0.3, maxLife: 0.3, color: '#38d9a9' });
        }
        continue;
      }

      if (g.attackCooldown > 0) g.attackCooldown -= dt;

      const rp = g.tower.rallyPoint || { x: g.tower.x, y: g.tower.y };
      const homeX = rp.x + g.offsetX;
      const homeY = rp.y + g.offsetY;

      let target = g.engagedEnemyId ? this.enemies.find((e) => e.id === g.engagedEnemyId && e.hp > 0) : null;
      if (target && Math.hypot(target.x - homeX, target.y - homeY) > 78) {
        if (target.blockedByGuardId === g.id) target.blockedByGuardId = null;
        target = null;
      }

      if (!target) {
        g.engagedEnemyId = null;
        for (const e of this.enemies) {
          if (e.hp <= 0 || e.blockedByGuardId) continue;
          if (Math.hypot(e.x - homeX, e.y - homeY) <= 44) {
            target = e;
            g.engagedEnemyId = e.id;
            e.blockedByGuardId = g.id;
            break;
          }
        }
      }

      const destX = target ? target.x + g.offsetX * 0.55 : homeX;
      const destY = target ? target.y + g.offsetY * 0.45 : homeY;
      const dx = destX - g.x;
      const dy = destY - g.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 3) {
        const move = Math.min(dist, 105 * dt);
        g.x += (dx / dist) * move;
        g.y += (dy / dist) * move;
      }

      if (target) {
        if (g.attackCooldown <= 0) {
          g.attackCooldown = 1 / (g.attackRate || 1.0);
          const crit = g.critChance && Math.random() < g.critChance;
          const dmg = crit ? g.dmg * 1.75 : g.dmg;
          this._damageEnemy(target, dmg, false, 'normal', crit, g.tower, false);
          this._spawnParticles(target.x, target.y, '#e6f0ff', 3, 40);
        }
        const enemyDps = target.def.boss ? 42 : target.typeId === 'siege_cannon' ? 22 : 13;
        g.hp -= enemyDps * dt;
        if (g.thorns && Math.random() < dt * 2.5) {
          this._damageEnemy(target, g.thorns, true, 'normal', false, g.tower, false);
        }
        if (g.hp <= 0) {
          g.hp = 0;
          g.respawnTimer = g.respawnDur;
          if (target.blockedByGuardId === g.id) target.blockedByGuardId = null;
          g.engagedEnemyId = null;
          this._spawnParticles(g.x, g.y, '#a8b8cc', 7, 55);
        }
      }
    }
  }

  _onWaveCompleted() {
    this.waveActive = false;
    this.waveEscalated = false;

    if (this.activeFate?.waveClearBonus) {
      const b = this.activeFate.waveClearBonus;
      this.gold += b;
      this.stats.goldEarned += b;
      this._toast(`Hiçlik Taşkını Aşıldı! +${b} Bonus Altın`);
    }

    if (this.hasRelic('golden_scale')) {
      const interest = Math.min(60, Math.floor(this.gold * 0.10));
      if (interest > 0) {
        this.gold += interest;
        this.stats.goldEarned += interest;
        this._addFloatingText(this.map.sanctuary.x - 40, this.map.sanctuary.y - 25, `+${interest} Faiz`, '#f0c75e');
      }
    }

    if (!this.isEndless && this.wave >= this.totalWaves) {
      this.stats.starsEarned = metaStore.recordVictory(this.mapId, this.lives, this.maxLives);
      this._finishGame(true);
      return;
    }

    if (isMerchantWave(this.wave)) {
      const opened = this._openMerchant();
      if (opened) return;
    }

    this._emitHud();
    this._emitWaveState();
  }

  _openMerchant() {
    const pool = RELICS.filter((r) => !this.relicIds.has(r.id));
    if (pool.length === 0) return false;
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    this.merchantChoices = shuffled.slice(0, Math.min(3, shuffled.length));
    this.merchantRerolls = 0;
    this.phase = 'merchant';
    this._emitHud();
    this._emitWaveState();
    this.cb.onMerchantOpen?.(this.merchantChoices, this.getMerchantRerollCost());
    return true;
  }

  getMerchantRerollCost() {
    const base = 35 + this.merchantRerolls * 15;
    return Math.round(base * (this.metaBonuses?.rerollDiscount || 1.0));
  }

  rerollMerchant() {
    if (this.phase !== 'merchant') return false;
    const cost = this.getMerchantRerollCost();
    if (this.gold < cost) {
      this._toast('Yenilemek için yetersiz altın!');
      return false;
    }
    const pool = RELICS.filter((r) => !this.relicIds.has(r.id));
    if (pool.length <= 1) return false;
    this.gold -= cost;
    this.merchantRerolls += 1;
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    this.merchantChoices = shuffled.slice(0, Math.min(3, shuffled.length));
    sfx.card();
    this._emitHud();
    this.cb.onMerchantOpen?.(this.merchantChoices, this.getMerchantRerollCost());
    return true;
  }

  selectRelic(relicId) {
    if (this.phase !== 'merchant') return false;
    const relic = RELICS.find((r) => r.id === relicId);
    if (!relic || this.relicIds.has(relicId)) return false;

    this.relicIds.add(relicId);
    this.relics.push(relic);

    if (relicId === 'nexus_shield') {
      this.lives += 5;
      this.maxLives = Math.max(this.maxLives, this.lives);
      this.gold += 100;
      this.stats.goldEarned += 100;
    } else if (relicId === 'cursed_pact_greed') {
      this.gold += 150;
      this.stats.goldEarned += 150;
    } else if (relicId === 'vanguard_banner') {
      for (const g of this.guards) {
        g.maxHp = Math.round(g.maxHp * 1.4);
        g.hp = Math.round(g.hp * 1.4);
        g.dmg = Math.round(g.dmg * 1.4);
      }
    }

    this.merchantChoices = [];
    this.phase = 'playing';
    sfx.upgrade();
    this._toast(`${relic.icon} ${relic.name} Kuşanıldı!`);
    this._emitHud();
    this._emitWaveState();
    return true;
  }

  skipMerchant() {
    if (this.phase !== 'merchant') return false;
    this.gold += 40;
    this.stats.goldEarned += 40;
    this.merchantChoices = [];
    this.phase = 'playing';
    sfx.click();
    this._toast('Tüccar geçildi (+40 Altın)');
    this._emitHud();
    this._emitWaveState();
    return true;
  }

  continueEndless() {
    this.isEndless = true;
    this.phase = 'playing';
    this._toast('Sonsuz Mod Başladı! Dalga 16+');
    this._emitHud();
    this._emitWaveState();
  }

  _findTargets(tower, range, count) {
    const inRange = [];
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      if (Math.hypot(e.x - tower.x, e.y - tower.y) <= range + e.def.radius) {
        inRange.push(e);
      }
    }
    if (inRange.length === 0) return [];

    if (tower.targetMode === 'strong') {
      inRange.sort((a, b) => b.hp - a.hp);
    } else if (tower.targetMode === 'close') {
      inRange.sort(
        (a, b) =>
          Math.hypot(a.x - tower.x, a.y - tower.y) - Math.hypot(b.x - tower.x, b.y - tower.y)
      );
    } else {
      inRange.sort((a, b) => b.dist - a.dist);
    }
    return inRange.slice(0, count);
  }

  _computeTowerDamage(baseDmg, buffs, target, tower, tierStats) {
    let dmg = baseDmg * buffs.dmgMult;
    let isShatter = false;

    // Buz Kırımı Combo: Slow/Freeze + Archer/Artillery (or Frost shatterVuln)
    if (target && (target.slowTimer > 0 || target.freezeTimer > 0)) {
      if (tower.typeId === 'archer' || tower.typeId === 'artillery' || target.shatterVuln > 0) {
        const bonus =
          (tower.typeId === 'archer' || tower.typeId === 'artillery' ? 0.35 : 0) +
          (target.shatterVuln || 0) +
          (this.hasRelic('frost_heart') ? 0.20 : 0);
        if (bonus > 0) {
          dmg *= 1 + bonus;
          isShatter = true;
        }
      }
    }

    // Zırh Parçalama Combo: Shredded + Mage
    if (target && target.shredTimer > 0 && tower.typeId === 'mage') {
      dmg *= 1.35;
    }

    const extraCrit = tierStats.critExtra || 0;
    const crit = Math.random() < buffs.critChance + extraCrit;
    if (crit) dmg *= tierStats.critMult || 1.75;
    return { amount: dmg, crit, isShatter };
  }

  _resolveProjectileHit(p) {
    const { tower, tierStats, buffs, lastX, lastY } = p;
    const typeId = tower.typeId;

    if (tierStats.splash) {
      if (tierStats.arc) {
        this._addCrater(lastX, lastY, Math.min(26, tierStats.splash * 0.28));
      }
      this.rings.push({
        x: lastX,
        y: lastY,
        r: 8,
        maxR: tierStats.splash,
        life: 0.28,
        maxLife: 0.28,
        color: tierStats.color || tower.def.color,
      });
      this._spawnParticles(lastX, lastY, tierStats.color || tower.def.color, 8, 75);
      sfx.hit(typeId === 'frost' ? 'frost' : typeId === 'artillery' ? 'explosion' : 'normal');

      if (tierStats.cloudDur) {
        this.clouds.push({
          x: lastX,
          y: lastY,
          r: tierStats.splash * 0.85,
          life: tierStats.cloudDur,
          maxLife: tierStats.cloudDur,
          dps: tierStats.burnDps || 35,
          tower,
        });
      }

      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        if (Math.hypot(e.x - lastX, e.y - lastY) <= tierStats.splash + e.def.radius) {
          const dmg = this._computeTowerDamage(tierStats.damage, buffs, e, tower, tierStats);
          if (typeId === 'frost') {
            const slowVal = Math.min(0.75, tierStats.slow + (this.hasRelic('frost_heart') ? 0.10 : 0));
            e.slowTimer = Math.max(e.slowTimer, 2.6);
            e.slowAmount = Math.max(e.slowAmount, slowVal);
            if (tierStats.freezeChance && Math.random() < tierStats.freezeChance) {
              e.freezeTimer = Math.max(e.freezeTimer, tierStats.freezeDur || 1.4);
            }
            if (tierStats.shatterBonus) e.shatterVuln = Math.max(e.shatterVuln, tierStats.shatterBonus);
          } else if (typeId === 'artillery') {
            e.shredTimer = Math.max(e.shredTimer, 4.5);
            e.shredAmount = Math.max(e.shredAmount, tierStats.shred || 0.30);
            if (tierStats.burnDps) {
              e.burnTimer = Math.max(e.burnTimer, 3.0);
              e.burnDps = Math.max(e.burnDps, tierStats.burnDps);
              e.burnSourceTower = tower;
            }
          } else if (typeId === 'mage') {
            e.arcaneMarkTimer = Math.max(e.arcaneMarkTimer, 4.0);
            if (tierStats.arcaneBonus) e.arcaneBonus = Math.max(e.arcaneBonus, tierStats.arcaneBonus);
          }

          if (this.hasRelic('shredder_flask')) {
            e.shredTimer = Math.max(e.shredTimer, 3.0);
            e.shredAmount = Math.max(e.shredAmount, 0.15);
          }

          this._damageEnemy(
            e,
            dmg.amount,
            false,
            dmg.isShatter ? 'shatter' : typeId,
            dmg.crit,
            tower,
            buffs.inAura,
            tierStats.armorPierce || 0
          );
        }
      }
      return;
    }

    if (p.target && p.target.hp > 0) {
      const dmg = this._computeTowerDamage(tierStats.damage, buffs, p.target, tower, tierStats);
      if (typeId === 'mage') {
        p.target.arcaneMarkTimer = Math.max(p.target.arcaneMarkTimer, 4.0);
      }
      this._damageEnemy(
        p.target,
        dmg.amount,
        false,
        dmg.isShatter ? 'shatter' : typeId,
        dmg.crit,
        tower,
        buffs.inAura,
        tierStats.armorPierce || 0
      );
      this._spawnParticles(lastX, lastY, tierStats.color || tower.def.color, 5, 65);
      sfx.hit('normal');
    }
  }

  _damageEnemy(e, rawAmount, trueDamage = false, kind = 'normal', isCrit = false, sourceTower = null, inAura = false, armorPierce = 0) {
    if (!e || e.hp <= 0) return;
    let amount = rawAmount;
    if (!trueDamage) {
      const bonusArmor = this.activeFate?.enemyArmorBonus || 0;
      const baseArmor = Math.max(0, Math.min(0.75, e.armor + bonusArmor - (e.shredTimer > 0 ? e.shredAmount : 0)));
      const effectiveArmor = baseArmor * (1 - armorPierce);
      amount *= 1 - effectiveArmor;
    }
    if (e.arcaneMarkTimer > 0) amount *= 1.18 + (e.arcaneBonus || 0);

    const finalDmg = Math.max(1, Math.round(amount));
    e.hp -= finalDmg;
    e.hitFlash = 1;
    if (sourceTower) sourceTower.totalDamage += finalDmg;

    // Şafak Parıltısı Combo
    if (isCrit && inAura) {
      this.mana = Math.min(this.maxMana, this.mana + 2);
    }

    if (kind === 'shatter') {
      this._addFloatingText(e.x, e.y - 22, `BUZ KIRIMI ${finalDmg}`, '#8ce3ff');
      this._spawnParticles(e.x, e.y, '#8ce3ff', 5, 60);
      sfx.combo();
    } else if (kind === 'execute') {
      this._addFloatingText(e.x, e.y - 20, `İNFAZ ${finalDmg}`, '#f0c75e');
    } else if (isCrit) {
      this._addFloatingText(e.x, e.y - 18, `${finalDmg}!`, '#f0e6d2');
    }

    if (e.hp <= 0) {
      const idx = this.enemies.indexOf(e);
      if (idx !== -1) {
        this._handleEnemyDeath(e, sourceTower);
        this.enemies.splice(idx, 1);
      }
    }
  }

  _handleEnemyDeath(e, sourceTower = null) {
    if (sourceTower) {
      sourceTower.kills += 1;
      if (sourceTower.rune?.killMana) {
        this.mana = Math.min(this.maxMana, this.mana + sourceTower.rune.killMana);
      }
    }

    let goldMult = this.activeFate?.goldMult || 1.0;
    if (this.hasRelic('cursed_pact_greed')) goldMult *= 1.25;
    if (this.waveEscalated) goldMult *= 1.35;

    const goldGain = Math.round(e.def.gold * goldMult);
    this.gold += goldGain;
    this.mana = Math.min(this.maxMana, this.mana + e.def.mana);
    this.stats.kills += 1;
    this.stats.goldEarned += goldGain;

    this._spawnParticles(e.x, e.y, e.def.color, e.def.boss ? 24 : 8, e.def.boss ? 130 : 75);
    this._addFloatingText(e.x, e.y - 12, `+${goldGain}`, '#f0c75e');
    const coinCount = e.def.boss ? 5 : 2;
    for (let c = 0; c < coinCount; c++) {
      this.coins.push({
        x: e.x + (Math.random() - 0.5) * 10,
        y: e.y - 8,
        vx: (Math.random() - 0.5) * 58,
        vy: -75 - Math.random() * 45,
        life: 0.55,
        maxLife: 0.55,
      });
    }
    if (this.hero?.alive && Math.hypot(e.x - this.hero.x, e.y - this.hero.y) <= 210) {
      this._grantHeroXp(e.def.boss ? 90 : 12);
    }

    // Rün Patlaması Combo: Arcane Mark + (Burn or Shred)
    if (e.arcaneMarkTimer > 0 && (e.burnTimer > 0 || e.shredTimer > 0)) {
      const burstR = 85 + (this.hasRelic('runic_catalyst') ? 35 : 0);
      const burstDmg = 48 + Math.round(e.maxHp * 0.14);
      this.rings.push({ x: e.x, y: e.y, r: 8, maxR: burstR, life: 0.4, maxLife: 0.4, color: '#c97bff' });
      this._addFloatingText(e.x, e.y - 28, 'RÜN PATLAMASI!', '#c97bff');
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const other = this.enemies[i];
        if (other.id === e.id || other.hp <= 0) continue;
        if (Math.hypot(other.x - e.x, other.y - e.y) <= burstR) {
          this._damageEnemy(other, burstDmg, true, 'mage', false, sourceTower, false);
        }
      }
    }

    if (e.def.boss) {
      this.addTrauma(0.65);
      this.triggerHitStop(0.08);
      sfx.explosion();
      this._toast(`★ ${e.def.name} Yenildi!`);
    }
    this._emitHud();
  }

  _spawnParticles(x, y, color, count, speed) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.35 + Math.random() * 0.75);
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        r: 2 + Math.random() * 2.5,
        life: 0.3 + Math.random() * 0.25,
        color,
      });
    }
  }

  _addFloatingText(x, y, text, color) {
    if (this.floatingTexts.length > 28) this.floatingTexts.shift();
    this.floatingTexts.push({ x, y, text, color, life: 0.75 });
  }

  _finishGame(won) {
    this.phase = won ? 'victory' : 'defeat';
    if (won) sfx.victory();
    else sfx.defeat();
    this._emitHud();
    this._emitWaveState();
    this.cb.onGameOver?.(won, {
      mapName: this.map.name,
      wave: this.wave,
      totalWaves: this.totalWaves,
      isEndless: this.isEndless,
      kills: this.stats.kills,
      towersBuilt: this.stats.towersBuilt,
      lives: this.lives,
      goldEarned: this.stats.goldEarned,
      starsEarned: this.stats.starsEarned,
    });
  }

  _toast(msg) {
    this.cb.onToast?.(msg);
  }

  _emitHud() {
    const h = this.hero;
    const nextXp = h && h.level < HERO_DEF.maxLevel ? HERO_DEF.xpCurve[h.level] : null;
    const prevXp = h ? HERO_DEF.xpCurve[h.level - 1] || 0 : 0;
    const boss = this.enemies.find((e) => e.def.boss) || null;
    this.cb.onHudChange?.({
      lives: this.lives,
      gold: this.gold,
      mana: Math.floor(this.mana),
      maxMana: this.maxMana,
      wave: this.wave,
      totalWaves: this.totalWaves,
      isEndless: this.isEndless,
      activeFate: this.activeFate,
      relics: this.relics,
      cooldowns: this.cardCooldowns,
      hero: h
        ? {
            name: h.name,
            level: h.level,
            hp: Math.ceil(h.hp),
            maxHp: h.maxHp,
            xp: h.xp - prevXp,
            xpNeeded: nextXp ? nextXp - prevXp : 1,
            maxLevel: h.level >= HERO_DEF.maxLevel,
            alive: h.alive,
            respawnTimer: h.respawnTimer,
            skillCd: h.skillCd,
            skillMaxCd: HERO_DEF.skill.cooldown,
            commandMode: this.heroCommandMode,
          }
        : null,
      activeBoss: boss
        ? {
            typeId: boss.typeId,
            name: boss.def.name,
            desc: boss.def.desc || '',
            hp: Math.max(0, Math.ceil(boss.hp)),
            maxHp: boss.maxHp,
          }
        : null,
    });
  }

  _emitWaveState() {
    this.cb.onWaveState?.({
      phase: this.phase,
      wave: this.wave,
      totalWaves: this.totalWaves,
      isEndless: this.isEndless,
      waveActive: this.waveActive,
      canCallNext: this.canCallNextWave(),
      speed: this.speed,
      escalateNextWave: this.escalateNextWave,
      nextPreview: this.getNextWavePreview(),
    });
  }
}
