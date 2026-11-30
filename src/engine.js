import {
  MAPS,
  RUNES,
  TOWERS,
  ENEMIES,
  JOKER_CARDS,
  RELICS,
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
      return { x: s.ax + s.dx * t, y: s.ay + s.dy * t };
    }
  }
  const last = pathData.segments[pathData.segments.length - 1];
  return { x: last.bx, y: last.by };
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
    this.mapId = 'crimson_vale';
    this.map = MAPS.crimson_vale;
    this.pathData = buildPathSamples(this.map.waypoints);
    this.reset('normal', 'crimson_vale');
  }

  reset(difficulty = 'normal', mapId = this.mapId) {
    this.difficulty = difficulty;
    this.mapId = MAPS[mapId] ? mapId : 'crimson_vale';
    this.map = MAPS[this.mapId];
    this.pathData = buildPathSamples(this.map.waypoints);

    const meta = metaStore.getBonuses();
    this.metaBonuses = meta;

    this.phase = 'title'; // title | playing | paused | d20_roll | merchant | victory | defeat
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
    this.clouds = [];
    this.particles = [];
    this.rings = [];
    this.floatingTexts = [];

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
    this.armedCardId = null;
    this.cardCooldowns = {};
    for (const c of JOKER_CARDS) this.cardCooldowns[c.id] = 0;

    // Game feel (trauma camera shake & hit-stop)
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
    return this.hasRelic('soul_lantern') ? Math.round(card.cost * 0.8) : card.cost;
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
      this._addFloatingText(this.map.portal.x + 70, this.map.portal.y - 18, `+${bonus} Erken Çağrı`, '#fae2a8');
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
      dist: startDist,
      hp,
      maxHp: hp,
      baseSpeed: def.speed * diffSpd,
      armor: def.armor,
      slowTimer: 0,
      slowAmount: 0,
      freezeTimer: 0,
      poisonTimer: 0,
      poisonDps: 0,
      poisonContagion: false,
      poisonSourceTower: null,
      bleedTimer: 0,
      bleedDps: 0,
      bleedSourceTower: null,
      shredTimer: 0,
      shredAmount: 0,
      vulnBonus: 0,
      shatterVuln: 0,
      soulMarkTimer: 0,
      soulGoldBonus: 0,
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

    this.rings.push({ x: pad.x, y: pad.y, r: 8, maxR: 48, life: 0.35, maxLife: 0.35, color: '#e8c374' });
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
    if (t.typeId === 'necromancer' && t.branch === 'a') {
      t.rallyPoint = nearestPointOnPath(this.map.waypoints, t.x, t.y);
      this._spawnGuardsForTower(t, stats);
    }

    this.rings.push({ x: t.x, y: t.y, r: 10, maxR: 62, life: 0.42, maxLife: 0.42, color: stats.color || '#fae2a8' });
    this._addFloatingText(t.x, t.y - 28, t.tier === 2 ? `${stats.name}!` : `Seviye ${t.tier + 1}!`, '#fae2a8');
    sfx.upgrade();
    this._emitHud();
    return true;
  }

  _spawnGuardsForTower(tower, stats) {
    const count = stats.guardCount || 2;
    const bannerMult = this.hasRelic('necrotic_banner') ? 1.40 : 1.0;
    const hp = Math.round((stats.guardHp || 220) * bannerMult);
    const dmg = Math.round((stats.guardDmg || 26) * bannerMult);
    for (let i = 0; i < count; i++) {
      const offsetX = i === 0 ? -14 : 14;
      const offsetY = i === 0 ? -6 : 6;
      this.guards.push({
        id: this.nextId++,
        towerId: tower.id,
        tower,
        offsetX,
        offsetY,
        x: tower.x,
        y: tower.y,
        hp,
        maxHp: hp,
        dmg,
        attackCooldown: 0,
        respawnTimer: 0,
        respawnDur: stats.guardRespawn || 6.0,
        engagedEnemyId: null,
      });
    }
  }

  startRallyMode(towerId) {
    const t = this.towers.find((tw) => tw.id === towerId);
    if (!t || t.typeId !== 'necromancer' || t.branch !== 'a') return false;
    this.rallyingTowerId = towerId;
    this.armedCardId = null;
    sfx.click();
    return true;
  }

  setRallyPoint(towerId, worldX, worldY) {
    const t = this.towers.find((tw) => tw.id === towerId);
    if (!t) return false;
    const stats = getTowerStats(t);
    const range = stats.range * (t.rune?.rangeMult || 1);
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

    // Release engaged enemies so guards reposition
    for (const g of this.guards) {
      if (g.towerId === t.id && g.engagedEnemyId) {
        const en = this.enemies.find((e) => e.id === g.engagedEnemyId);
        if (en && en.blockedByGuardId === g.id) en.blockedByGuardId = null;
        g.engagedEnemyId = null;
      }
    }

    this.rallyingTowerId = null;
    this.rings.push({ x: t.rallyPoint.x, y: t.rallyPoint.y, r: 6, maxR: 34, life: 0.35, maxLife: 0.35, color: '#6df5c8' });
    this._addFloatingText(t.rallyPoint.x, t.rallyPoint.y - 18, 'Toplanma Noktası', '#6df5c8');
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

    // Remove owned guards and free blocked enemies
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
    this._addFloatingText(t.x, t.y - 24, `+${refund} ✦`, '#e8c374');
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
      this._toast('Kart bekleme süresinde!');
      return false;
    }
    const cost = this.getCardCost(card);
    if (this.mana < cost) {
      this._toast('Yetersiz Ruh Manası!');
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

    if (card.id === 'meteor') {
      this.addTrauma(0.75);
      this.triggerHitStop(0.06);
      sfx.explosion();
      this.rings.push({ x, y, r: 12, maxR: card.radius, life: 0.55, maxLife: 0.55, color: '#ff5247' });
      this._spawnParticles(x, y, '#ff6b4a', 24, 150);
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        if (Math.hypot(e.x - x, e.y - y) <= card.radius + e.def.radius) {
          this._damageEnemy(e, 160, true, 'fire');
        }
      }
      this._addFloatingText(x, y - 20, 'KAN METEORU!', '#ff766b');
    } else if (card.id === 'frost_seal') {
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
      this._addFloatingText(x, y - 20, 'BUZUL MÜHRÜ!', '#8ce3ff');
    } else if (card.id === 'oracle_haste') {
      this.rings.push({ x, y, r: 12, maxR: card.radius, life: 0.6, maxLife: 0.6, color: '#fae2a8' });
      this._spawnParticles(x, y, '#fae2a8', 16, 95);
      let buffed = 0;
      for (const t of this.towers) {
        if (Math.hypot(t.x - x, t.y - y) <= card.radius) {
          t.hasteTimer = Math.max(t.hasteTimer, 7.0);
          buffed += 1;
        }
      }
      this._addFloatingText(x, y - 20, buffed > 0 ? `+${buffed} Kule Hızlandı!` : 'Kule Yok', '#fae2a8');
    } else if (card.id === 'death_dice') {
      const roll = this._rollD20Number();
      sfx.dice();
      this.addTrauma(roll === 20 ? 0.85 : 0.45);
      this.rings.push({ x, y, r: 10, maxR: card.radius, life: 0.5, maxLife: 0.5, color: '#e63946' });
      this._spawnParticles(x, y, '#e63946', 18, 130);
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        if (Math.hypot(e.x - x, e.y - y) <= card.radius + e.def.radius) {
          if (roll === 20) {
            const dmg = e.def.boss ? Math.round(e.maxHp * 0.25) : e.hp + 999;
            this._damageEnemy(e, dmg, true, 'execute');
          } else {
            this._damageEnemy(e, roll * 22, true, 'dice');
          }
        }
      }
      this._addFloatingText(x, y - 24, roll === 20 ? 'ZAR: 20 İNFAZ!' : `ZAR: ${roll}`, '#fae2a8');
    }

    this._emitHud();
    return true;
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

    if (this.hasRelic('blood_chalice')) {
      dmgMult *= 1.12;
      critChance += 0.08;
    }
    if (this.hasRelic('executioner_oath')) {
      rateMult += 0.15;
    }
    if (tower.hasteTimer > 0) rateMult += 0.65;

    let bestAuraRate = 0;
    let bestAuraCrit = 0;
    let bestAuraDmg = 0;
    let inOracleAura = false;
    for (const other of this.towers) {
      if (other.typeId !== 'oracle' || other.id === tower.id) continue;
      const stats = getTowerStats(other);
      if (Math.hypot(other.x - tower.x, other.y - tower.y) <= (stats.auraRange || 165)) {
        inOracleAura = true;
        bestAuraRate = Math.max(bestAuraRate, stats.auraRate || 0);
        bestAuraCrit = Math.max(bestAuraCrit, stats.auraCrit || 0);
        bestAuraDmg = Math.max(bestAuraDmg, stats.auraDmg || 0);
      }
    }
    rateMult += bestAuraRate;
    critChance += bestAuraCrit;
    dmgMult *= 1 + bestAuraDmg;

    return { rateMult, dmgMult, critChance, inOracleAura };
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
      const manaMult = (this.metaBonuses?.manaRegenMult || 1.0) * (this.hasRelic('soul_lantern') ? 1.40 : 1.0);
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

    // Lingering poison clouds (Salgın Lordu)
    for (let i = this.clouds.length - 1; i >= 0; i--) {
      const cl = this.clouds[i];
      cl.life -= dt;
      if (cl.life <= 0) {
        this.clouds.splice(i, 1);
        continue;
      }
      for (const e of this.enemies) {
        if (Math.hypot(e.x - cl.x, e.y - cl.y) <= cl.r + e.def.radius) {
          e.poisonTimer = Math.max(e.poisonTimer, 1.0);
          e.poisonDps = Math.max(e.poisonDps, cl.dps);
          e.poisonSourceTower = cl.tower;
        }
      }
    }

    // Skeleton Guards update
    this._updateGuards(dt);

    // Update enemies
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - realDt * 5);
      if (e.slowTimer > 0) e.slowTimer = Math.max(0, e.slowTimer - dt);
      if (e.freezeTimer > 0) e.freezeTimer = Math.max(0, e.freezeTimer - dt);
      if (e.shredTimer > 0) e.shredTimer = Math.max(0, e.shredTimer - dt);
      if (e.soulMarkTimer > 0) e.soulMarkTimer = Math.max(0, e.soulMarkTimer - dt);
      if (e.frenzyTimer > 0) e.frenzyTimer = Math.max(0, e.frenzyTimer - dt);

      // Poison DoT + Asit Eritmesi combo
      if (e.poisonTimer > 0) {
        e.poisonTimer = Math.max(0, e.poisonTimer - dt);
        let pMult = this.hasRelic('plague_censer') ? 1.35 : 1.0;
        if (e.shredTimer > 0) pMult *= 1.45; // Asit Eritmesi
        const pDmg = e.poisonDps * pMult * dt;
        e.hp -= pDmg;
        if (e.poisonSourceTower) e.poisonSourceTower.totalDamage += pDmg;
      }

      // Bleed DoT (Kan Biçicisi)
      if (e.bleedTimer > 0) {
        e.bleedTimer = Math.max(0, e.bleedTimer - dt);
        const bDmg = e.bleedDps * dt;
        e.hp -= bDmg;
        if (e.bleedSourceTower) e.bleedSourceTower.totalDamage += bDmg;
      }

      if (e.def.boss) {
        if (e.typeId === 'boss_vampire' && e.poisonTimer <= 0 && e.hp < e.maxHp) {
          e.hp = Math.min(e.maxHp, e.hp + 22 * dt);
        }
        e.abilityCooldown -= dt;
        if (e.abilityCooldown <= 0) {
          if (e.typeId === 'boss_werewolf') {
            e.frenzyTimer = 2.6;
            e.abilityCooldown = 7.5;
            this._addFloatingText(e.x, e.y - 28, 'ULUMA!', '#ff8559');
          } else if (e.typeId === 'boss_cursed_king') {
            e.abilityCooldown = 7.0;
            for (let s = 0; s < 3; s++) {
              this._spawnEnemy('skeleton', Math.max(0, e.dist - 24 - s * 20));
            }
            this._addFloatingText(e.x, e.y - 30, 'İSKELET ÇAĞRISI!', '#e8c374');
          } else {
            e.abilityCooldown = 99;
          }
        }
      }

      if (e.hp <= 0) {
        this._handleEnemyDeath(e, e.poisonSourceTower || e.bleedSourceTower);
        this.enemies.splice(i, 1);
        continue;
      }

      // Check if blocking guard is still valid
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
    }

    // Update towers
    for (const t of this.towers) {
      if (t.recoil > 0) t.recoil = Math.max(0, t.recoil - realDt * 4.5);
      if (t.hasteTimer > 0) t.hasteTimer = Math.max(0, t.hasteTimer - dt);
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

      t.cooldown = 1 / (tierStats.rate * buffs.rateMult);
      t.recoil = 1;

      if (t.typeId === 'oracle') {
        const tgt = targets[0];
        let baseDmg = tierStats.damage;
        if (tierStats.beamRamp) {
          if (t.beamTargetId === tgt.id) t.beamRamp = Math.min(6, t.beamRamp + 1);
          else {
            t.beamTargetId = tgt.id;
            t.beamRamp = 0;
          }
          baseDmg *= 1 + t.beamRamp * 0.18;
        }
        const dmg = this._computeTowerDamage(baseDmg, buffs, tgt, t, tierStats);
        this._damageEnemy(tgt, dmg.amount, false, 'oracle', dmg.crit, t, buffs.inOracleAura);
        this.beams.push({
          x1: t.x,
          y1: t.y - 6,
          x2: tgt.x,
          y2: tgt.y,
          life: 0.16,
          maxLife: 0.16,
          color: tierStats.color || '#f2b857',
        });
        sfx.hit('oracle');
      } else {
        for (const tgt of targets) {
          this.projectiles.push({
            x: t.x,
            y: t.y - 8,
            target: tgt,
            lastX: tgt.x,
            lastY: tgt.y,
            tower: t,
            tierStats,
            buffs,
            speed: tierStats.projSpeed || 380,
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
      const dx = p.lastX - p.x;
      const dy = p.lastY - p.y;
      const dist = Math.hypot(dx, dy);
      const step = p.speed * dt;
      if (dist <= step + 8) {
        this._resolveProjectileHit(p);
        this.projectiles.splice(i, 1);
      } else {
        p.x += (dx / dist) * step;
        p.y += (dy / dist) * step;
      }
    }

    // Visual effects decay
    for (let i = this.beams.length - 1; i >= 0; i--) {
      this.beams[i].life -= realDt;
      if (this.beams[i].life <= 0) this.beams.splice(i, 1);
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

    // Wave completion
    if (this.waveActive && this.spawnQueue.length === 0 && this.enemies.length === 0) {
      this._onWaveCompleted();
    } else if (cdChanged) {
      this._emitHud();
    }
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
          this.rings.push({ x: g.x, y: g.y, r: 4, maxR: 22, life: 0.3, maxLife: 0.3, color: '#6df5c8' });
        }
        continue;
      }

      if (g.attackCooldown > 0) g.attackCooldown -= dt;

      const rp = g.tower.rallyPoint || { x: g.tower.x, y: g.tower.y };
      const homeX = rp.x + g.offsetX;
      const homeY = rp.y + g.offsetY;

      let target = g.engagedEnemyId ? this.enemies.find((e) => e.id === g.engagedEnemyId && e.hp > 0) : null;
      if (target && Math.hypot(target.x - homeX, target.y - homeY) > 75) {
        if (target.blockedByGuardId === g.id) target.blockedByGuardId = null;
        target = null;
      }

      if (!target) {
        g.engagedEnemyId = null;
        for (const e of this.enemies) {
          if (e.hp <= 0 || e.blockedByGuardId) continue;
          if (Math.hypot(e.x - homeX, e.y - homeY) <= 40) {
            target = e;
            g.engagedEnemyId = e.id;
            e.blockedByGuardId = g.id;
            break;
          }
        }
      }

      const destX = target ? target.x + g.offsetX * 0.6 : homeX;
      const destY = target ? target.y + g.offsetY * 0.4 : homeY;
      const dx = destX - g.x;
      const dy = destY - g.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 3) {
        const move = Math.min(dist, 95 * dt);
        g.x += (dx / dist) * move;
        g.y += (dy / dist) * move;
      }

      if (target) {
        if (g.attackCooldown <= 0) {
          g.attackCooldown = 0.85;
          this._damageEnemy(target, g.dmg, false, 'normal', false, g.tower, false);
          this._spawnParticles(target.x, target.y, '#6df5c8', 3, 40);
        }
        const enemyDps = target.def.boss ? 42 : target.typeId === 'dark_knight' ? 22 : 14;
        g.hp -= enemyDps * dt;
        if (g.hp <= 0) {
          g.hp = 0;
          g.respawnTimer = g.respawnDur;
          if (target.blockedByGuardId === g.id) target.blockedByGuardId = null;
          g.engagedEnemyId = null;
          this._spawnParticles(g.x, g.y, '#d9ceb8', 7, 55);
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
      this._toast(`Ölüm Laneti Aşıldı! +${b} Bonus Altın`);
    }

    if (this.hasRelic('golden_scale')) {
      const interest = Math.min(60, Math.floor(this.gold * 0.10));
      if (interest > 0) {
        this.gold += interest;
        this.stats.goldEarned += interest;
        this._addFloatingText(this.map.sanctuary.x - 40, this.map.sanctuary.y - 25, `+${interest} Faiz`, '#fae2a8');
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

    if (relicId === 'sanctuary_ward') {
      this.lives += 5;
      this.maxLives = Math.max(this.maxLives, this.lives);
      this.gold += 100;
      this.stats.goldEarned += 100;
    } else if (relicId === 'cursed_pact_greed') {
      this.gold += 150;
      this.stats.goldEarned += 150;
    } else if (relicId === 'necrotic_banner') {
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
    let isExecute = false;
    let isShatter = false;

    if (tower.typeId === 'executioner' && target) {
      const thresh = tierStats.executeThreshold || 0.30;
      const mult = tierStats.executeMult || 1.65;
      if (target.hp / target.maxHp <= thresh) {
        dmg *= mult;
        isExecute = true;
      }
    }

    // Buz Kırımı Combo: Slow/Freeze + Executioner (or Frost shatterVuln)
    if (target && (target.slowTimer > 0 || target.freezeTimer > 0)) {
      if (tower.typeId === 'executioner' || target.shatterVuln > 0) {
        const bonus = (tower.typeId === 'executioner' ? 0.35 : 0) + (target.shatterVuln || 0) + (this.hasRelic('frost_heart') ? 0.20 : 0);
        if (bonus > 0) {
          dmg *= 1 + bonus;
          isShatter = true;
        }
      }
    }

    const extraCrit = tierStats.critExtra || 0;
    const crit = Math.random() < buffs.critChance + extraCrit;
    if (crit) dmg *= 1.75;
    return { amount: dmg, crit, isExecute, isShatter };
  }

  _resolveProjectileHit(p) {
    const { tower, tierStats, buffs, lastX, lastY } = p;
    const typeId = tower.typeId;

    if (tierStats.splash) {
      this.rings.push({
        x: lastX,
        y: lastY,
        r: 8,
        maxR: tierStats.splash,
        life: 0.28,
        maxLife: 0.28,
        color: tierStats.color || tower.def.color,
      });
      this._spawnParticles(lastX, lastY, tierStats.color || tower.def.color, 7, 70);
      sfx.hit(typeId === 'frost' ? 'frost' : 'poison');

      if (tierStats.cloudDur) {
        this.clouds.push({
          x: lastX,
          y: lastY,
          r: tierStats.splash * 0.85,
          life: tierStats.cloudDur,
          maxLife: tierStats.cloudDur,
          dps: tierStats.poisonDps,
          tower,
        });
      }

      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        if (Math.hypot(e.x - lastX, e.y - lastY) <= tierStats.splash + e.def.radius) {
          const dmg = this._computeTowerDamage(tierStats.damage, buffs, e, tower, tierStats);
          if (typeId === 'plague') {
            e.poisonTimer = Math.max(e.poisonTimer, 3.5);
            e.poisonDps = Math.max(e.poisonDps, tierStats.poisonDps);
            e.poisonSourceTower = tower;
            if (tierStats.contagion) e.poisonContagion = true;
          } else if (typeId === 'frost') {
            const slowVal = Math.min(0.75, tierStats.slow + (this.hasRelic('frost_heart') ? 0.10 : 0));
            e.slowTimer = Math.max(e.slowTimer, 2.6);
            e.slowAmount = Math.max(e.slowAmount, slowVal);
            if (tierStats.freezeChance && Math.random() < tierStats.freezeChance) {
              e.freezeTimer = Math.max(e.freezeTimer, tierStats.freezeDur || 1.35);
            }
            if (tierStats.shatterBonus) {
              e.shatterVuln = Math.max(e.shatterVuln, tierStats.shatterBonus);
            }
          } else if (typeId === 'alchemist') {
            e.shredTimer = Math.max(e.shredTimer, 4.5);
            e.shredAmount = Math.max(e.shredAmount, tierStats.shred);
            if (tierStats.vulnBonus) e.vulnBonus = Math.max(e.vulnBonus, tierStats.vulnBonus);
          }

          if (this.hasRelic('alchemical_fire')) {
            e.shredTimer = Math.max(e.shredTimer, 3.0);
            e.shredAmount = Math.max(e.shredAmount, 0.15);
          }
          if (tierStats.bleedDps) {
            e.bleedTimer = Math.max(e.bleedTimer, 3.0);
            e.bleedDps = Math.max(e.bleedDps, tierStats.bleedDps);
            e.bleedSourceTower = tower;
          }

          this._damageEnemy(e, dmg.amount, false, dmg.isShatter ? 'shatter' : typeId, dmg.crit, tower, buffs.inOracleAura);
        }
      }
      return;
    }

    if (p.target && p.target.hp > 0) {
      const dmg = this._computeTowerDamage(tierStats.damage, buffs, p.target, tower, tierStats);
      if (typeId === 'necromancer') {
        p.target.soulMarkTimer = 4.0;
        if (tierStats.soulGold) p.target.soulGoldBonus = Math.max(p.target.soulGoldBonus, tierStats.soulGold);
        if (tierStats.soulMarkBonus) p.target.vulnBonus = Math.max(p.target.vulnBonus, tierStats.soulMarkBonus);
      }
      const kind = dmg.isExecute ? 'execute' : dmg.isShatter ? 'shatter' : typeId;
      this._damageEnemy(p.target, dmg.amount, false, kind, dmg.crit, tower, buffs.inOracleAura);
      this._spawnParticles(lastX, lastY, tierStats.color || tower.def.color, 5, 65);
      sfx.hit('normal');
    }
  }

  _damageEnemy(e, rawAmount, trueDamage = false, kind = 'normal', isCrit = false, sourceTower = null, inOracleAura = false) {
    if (!e || e.hp <= 0) return;
    let amount = rawAmount;
    if (!trueDamage) {
      const bonusArmor = this.activeFate?.enemyArmorBonus || 0;
      const effectiveArmor = Math.max(0, Math.min(0.75, e.armor + bonusArmor - (e.shredTimer > 0 ? e.shredAmount : 0)));
      amount *= 1 - effectiveArmor;
    }
    if (e.soulMarkTimer > 0) amount *= 1.2 + (e.vulnBonus || 0);
    else if (e.vulnBonus > 0) amount *= 1 + e.vulnBonus;

    const finalDmg = Math.max(1, Math.round(amount));
    e.hp -= finalDmg;
    e.hitFlash = 1;
    if (sourceTower) sourceTower.totalDamage += finalDmg;

    // Kahin Kıvılcımı Combo
    if (isCrit && inOracleAura) {
      this.mana = Math.min(this.maxMana, this.mana + 2);
    }

    if (kind === 'shatter') {
      this._addFloatingText(e.x, e.y - 22, `BUZ KIRIMI ${finalDmg}`, '#8ce3ff');
      this._spawnParticles(e.x, e.y, '#8ce3ff', 5, 60);
    } else if (kind === 'execute') {
      this._addFloatingText(e.x, e.y - 20, `İNFAZ ${finalDmg}`, '#ff6b6b');
    } else if (isCrit) {
      this._addFloatingText(e.x, e.y - 18, `${finalDmg}!`, '#fae2a8');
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

    const markBonus = e.soulMarkTimer > 0 ? 2 + (e.soulGoldBonus || 0) : 0;
    const goldGain = Math.round(e.def.gold * goldMult) + markBonus;
    this.gold += goldGain;
    this.mana = Math.min(this.maxMana, this.mana + e.def.mana);
    this.stats.kills += 1;
    this.stats.goldEarned += goldGain;

    this._spawnParticles(e.x, e.y, e.def.color, e.def.boss ? 24 : 8, e.def.boss ? 130 : 75);
    this._addFloatingText(e.x, e.y - 12, `+${goldGain}`, '#e8c374');

    // Zehir İmbikçisi Contagion
    if (e.poisonTimer > 0 && e.poisonContagion) {
      let spread = 0;
      for (const other of this.enemies) {
        if (other.id === e.id || other.hp <= 0) continue;
        if (Math.hypot(other.x - e.x, other.y - e.y) <= 95) {
          other.poisonTimer = Math.max(other.poisonTimer, 3.0);
          other.poisonDps = Math.max(other.poisonDps, e.poisonDps);
          other.poisonSourceTower = e.poisonSourceTower;
          spread += 1;
          if (spread >= 3) break;
        }
      }
    }

    // Veba Patlaması Combo: Poison + Soul Mark
    if (e.poisonTimer > 0 && e.soulMarkTimer > 0) {
      const burstR = 85 + (this.hasRelic('plague_censer') ? 35 : 0);
      const burstDmg = 45 + Math.round(e.maxHp * 0.14);
      this.rings.push({ x: e.x, y: e.y, r: 8, maxR: burstR, life: 0.4, maxLife: 0.4, color: '#4de3b0' });
      this._addFloatingText(e.x, e.y - 28, 'VEBA PATLAMASI!', '#4de3b0');
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const other = this.enemies[i];
        if (other.id === e.id || other.hp <= 0) continue;
        if (Math.hypot(other.x - e.x, other.y - e.y) <= burstR) {
          other.poisonTimer = Math.max(other.poisonTimer, 2.5);
          other.poisonDps = Math.max(other.poisonDps, e.poisonDps || 18);
          this._damageEnemy(other, burstDmg, true, 'poison', false, e.poisonSourceTower, false);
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
