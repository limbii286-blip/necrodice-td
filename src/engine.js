import {
  WORLD,
  MAP_CRIMSON_VALE,
  TOWERS,
  ENEMIES,
  WAVES,
  JOKER_CARDS,
  D20_FATE_WAVES,
  resolveFateFromRoll,
} from './data.js';
import { sfx } from './audio.js';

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

export class GameEngine {
  constructor(callbacks = {}) {
    this.cb = callbacks;
    this.map = MAP_CRIMSON_VALE;
    this.pathData = buildPathSamples(this.map.waypoints);
    this.nextId = 1;
    this.reset('normal');
  }

  reset(difficulty = 'normal') {
    this.difficulty = difficulty;
    this.phase = 'title'; // title | playing | paused | d20_roll | victory | defeat
    this.gold = 260;
    this.lives = 20;
    this.mana = 40;
    this.maxMana = 100;
    this.wave = 0;
    this.totalWaves = WAVES.length;
    this.speed = 1;

    this.pads = this.map.pads.map((p) => ({ ...p, tower: null }));
    this.towers = [];
    this.enemies = [];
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

    this.selectedPadId = null;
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
    };

    this._emitHud();
    this._emitWaveState();
  }

  startGame(difficulty) {
    this.reset(difficulty);
    this.phase = 'playing';
    this._emitHud();
    this._emitWaveState();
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
    this.speed = this.speed === 1 ? 2 : 1;
    this._emitWaveState();
    return this.speed;
  }

  addTrauma(amount) {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  triggerHitStop(sec) {
    this.hitStopTimer = Math.max(this.hitStopTimer, sec);
  }

  canCallNextWave() {
    if (this.phase !== 'playing') return false;
    if (this.wave >= this.totalWaves) return false;
    if (!this.waveActive) return true;
    // Allow early call once all enemies in current wave finished spawning
    return this.spawnQueue.length === 0 && this.wave < this.totalWaves;
  }

  callNextWave() {
    if (!this.canCallNextWave()) return false;

    // Early-call gold bonus if enemies from previous wave are still on map
    if (this.waveActive && this.enemies.length > 0) {
      const bonus = 15 + this.wave * 2;
      this.gold += bonus;
      this.stats.goldEarned += bonus;
      this._addFloatingText(this.map.portal.x + 70, this.map.portal.y - 18, `+${bonus} Erken Çağrı`, '#fae2a8');
    }

    const nextWaveNum = this.wave + 1;
    if (D20_FATE_WAVES.has(nextWaveNum)) {
      this.pendingFateWave = nextWaveNum;
      this.phase = 'd20_roll';
      const roll = 1 + Math.floor(Math.random() * 20);
      const fate = resolveFateFromRoll(roll);
      this.cb.onFateRoll?.(nextWaveNum, roll, fate);
      return true;
    }

    this.activeFate = null;
    this._beginWave(nextWaveNum);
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
    const groups = WAVES[waveNum - 1];
    this.spawnQueue = [];
    let hasBoss = false;
    for (const g of groups) {
      if (ENEMIES[g.type]?.boss) hasBoss = true;
      for (let i = 0; i < g.count; i++) {
        this.spawnQueue.push({ type: g.type, delay: i === 0 ? 0.35 : g.interval });
      }
    }
    this.spawnTimer = 0.25;
    if (hasBoss) {
      sfx.bossHorn();
      this._toast(`⚠ Dalga ${waveNum}: BOSS YAKLAŞIYOR!`);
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
    const hp = Math.round(def.hp * diffHp * fateHp);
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
      shredTimer: 0,
      shredAmount: 0,
      soulMarkTimer: 0,
      hitFlash: 0,
      frenzyTimer: 0,
      abilityCooldown: def.boss ? 5.5 : 0,
    });
  }

  buildTower(padId, towerTypeId) {
    const pad = this.pads.find((p) => p.id === padId);
    const def = TOWERS[towerTypeId];
    if (!pad || pad.tower || !def) return false;
    if (this.gold < def.cost) {
      this._toast('Yetersiz Altın!');
      return false;
    }

    this.gold -= def.cost;
    const tower = {
      id: this.nextId++,
      padId,
      typeId: towerTypeId,
      def,
      tier: 0,
      x: pad.x,
      y: pad.y,
      cooldown: 0.15,
      targetMode: 'first', // first | strong | close
      recoil: 0,
      hasteTimer: 0,
      totalSpent: def.cost,
    };
    pad.tower = tower;
    this.towers.push(tower);
    this.stats.towersBuilt += 1;

    this.rings.push({ x: pad.x, y: pad.y, r: 8, maxR: 48, life: 0.35, maxLife: 0.35, color: '#e8c374' });
    sfx.build();
    this._emitHud();
    return tower;
  }

  upgradeTower(towerId) {
    const t = this.towers.find((tw) => tw.id === towerId);
    if (!t || t.tier >= 2) return false;
    const cost = t.def.upgrades[t.tier];
    if (this.gold < cost) {
      this._toast('Yükseltme için yetersiz altın!');
      return false;
    }
    this.gold -= cost;
    t.totalSpent += cost;
    t.tier += 1;
    this.rings.push({ x: t.x, y: t.y, r: 10, maxR: 58, life: 0.4, maxLife: 0.4, color: '#fae2a8' });
    this._addFloatingText(t.x, t.y - 28, `Seviye ${t.tier + 1}!`, '#fae2a8');
    sfx.upgrade();
    this._emitHud();
    return true;
  }

  sellTower(towerId) {
    const idx = this.towers.findIndex((tw) => tw.id === towerId);
    if (idx === -1) return false;
    const t = this.towers[idx];
    const refund = Math.round(t.totalSpent * 0.7);
    this.gold += refund;
    const pad = this.pads.find((p) => p.id === t.padId);
    if (pad) pad.tower = null;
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
    if (this.mana < card.cost) {
      this._toast('Yetersiz Ruh Manası!');
      return false;
    }
    this.armedCardId = cardId;
    this.selectedPadId = null;
    sfx.card();
    return true;
  }

  castJokerAt(x, y) {
    if (!this.armedCardId || this.phase !== 'playing') return false;
    const card = JOKER_CARDS.find((c) => c.id === this.armedCardId);
    if (!card) return false;
    if (this.mana < card.cost || (this.cardCooldowns[card.id] || 0) > 0) {
      this.armedCardId = null;
      return false;
    }

    this.mana -= card.cost;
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
      for (const e of this.enemies) {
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
      for (const e of this.enemies) {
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
      const roll = 1 + Math.floor(Math.random() * 20);
      sfx.dice();
      this.addTrauma(roll === 20 ? 0.85 : 0.45);
      this.rings.push({ x, y, r: 10, maxR: card.radius, life: 0.5, maxLife: 0.5, color: '#e63946' });
      this._spawnParticles(x, y, '#e63946', 18, 130);
      for (const e of this.enemies) {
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

  getTowerBuffs(tower) {
    let rateMult = this.activeFate?.towerRateMult || 1.0;
    let dmgMult = this.activeFate?.towerDmgMult || 1.0;
    let critChance = this.activeFate?.critBonus || 0;

    if (tower.hasteTimer > 0) rateMult += 0.65;

    // Check nearby Oracle aura
    let bestAuraRate = 0;
    let bestAuraCrit = 0;
    for (const other of this.towers) {
      if (other.typeId !== 'oracle' || other.id === tower.id) continue;
      const stats = other.def.tiers[other.tier];
      if (Math.hypot(other.x - tower.x, other.y - tower.y) <= stats.auraRange) {
        bestAuraRate = Math.max(bestAuraRate, stats.auraRate);
        bestAuraCrit = Math.max(bestAuraCrit, stats.auraCrit);
      }
    }
    rateMult += bestAuraRate;
    critChance += bestAuraCrit;

    return { rateMult, dmgMult, critChance };
  }

  update(rawDt) {
    const realDt = Math.min(rawDt, 0.05);

    // Camera trauma always decays in real time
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

    // Cooldowns & passive mana regen
    let cdChanged = false;
    for (const c of JOKER_CARDS) {
      if (this.cardCooldowns[c.id] > 0) {
        this.cardCooldowns[c.id] = Math.max(0, this.cardCooldowns[c.id] - dt);
        cdChanged = true;
      }
    }
    if (this.waveActive && this.mana < this.maxMana) {
      this.mana = Math.min(this.maxMana, this.mana + dt * 1.6);
    }

    // Spawn queue
    if (this.spawnQueue.length > 0) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        const next = this.spawnQueue.shift();
        this._spawnEnemy(next.type);
        this.spawnTimer = this.spawnQueue.length > 0 ? this.spawnQueue[0].delay : 0;
      }
    }

    // Update enemies
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - realDt * 5);
      if (e.slowTimer > 0) e.slowTimer = Math.max(0, e.slowTimer - dt);
      if (e.freezeTimer > 0) e.freezeTimer = Math.max(0, e.freezeTimer - dt);
      if (e.shredTimer > 0) e.shredTimer = Math.max(0, e.shredTimer - dt);
      if (e.soulMarkTimer > 0) e.soulMarkTimer = Math.max(0, e.soulMarkTimer - dt);
      if (e.frenzyTimer > 0) e.frenzyTimer = Math.max(0, e.frenzyTimer - dt);

      // Poison DoT
      if (e.poisonTimer > 0) {
        e.poisonTimer = Math.max(0, e.poisonTimer - dt);
        e.hp -= e.poisonDps * dt;
      }

      // Boss abilities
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
        this._handleEnemyDeath(e);
        this.enemies.splice(i, 1);
        continue;
      }

      // Movement along path
      if (e.freezeTimer <= 0) {
        const fateSpd = this.activeFate?.enemySpeedMult || 1.0;
        const slowFactor = e.slowTimer > 0 ? 1 - e.slowAmount : 1;
        const frenzyFactor = e.frenzyTimer > 0 ? 1.55 : 1;
        e.dist += e.baseSpeed * fateSpd * slowFactor * frenzyFactor * dt;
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

      const tierStats = t.def.tiers[t.tier];
      const buffs = this.getTowerBuffs(t);
      const targets = this._findTargets(t, tierStats.range, tierStats.multiShot || 1);
      if (targets.length === 0) continue;

      t.cooldown = 1 / (tierStats.rate * buffs.rateMult);
      t.recoil = 1;

      if (t.typeId === 'oracle') {
        const tgt = targets[0];
        const dmg = this._computeTowerDamage(tierStats.damage, buffs, tgt, t);
        this._damageEnemy(tgt, dmg.amount, false, 'oracle', dmg.crit);
        this.beams.push({ x1: t.x, y1: t.y - 6, x2: tgt.x, y2: tgt.y, life: 0.16, maxLife: 0.16, color: '#f2b857' });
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

    // Check wave completion
    if (this.waveActive && this.spawnQueue.length === 0 && this.enemies.length === 0) {
      this.waveActive = false;
      if (this.activeFate?.waveClearBonus) {
        const b = this.activeFate.waveClearBonus;
        this.gold += b;
        this.stats.goldEarned += b;
        this._toast(`Ölüm Laneti Aşıldı! +${b} Bonus Altın`);
      }
      if (this.wave >= this.totalWaves) {
        this._finishGame(true);
        return;
      }
      this._emitHud();
      this._emitWaveState();
    } else if (cdChanged) {
      this._emitHud();
    }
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

  _computeTowerDamage(baseDmg, buffs, target, tower) {
    let dmg = baseDmg * buffs.dmgMult;
    let isExecute = false;
    if (tower.typeId === 'executioner' && target && target.hp / target.maxHp <= 0.30) {
      dmg *= 1.65;
      isExecute = true;
    }
    const crit = Math.random() < buffs.critChance;
    if (crit) dmg *= 1.75;
    return { amount: dmg, crit, isExecute };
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
        color: tower.def.color,
      });
      this._spawnParticles(lastX, lastY, tower.def.color, 7, 70);
      sfx.hit(typeId === 'frost' ? 'frost' : 'poison');

      for (const e of this.enemies) {
        if (Math.hypot(e.x - lastX, e.y - lastY) <= tierStats.splash + e.def.radius) {
          const dmg = this._computeTowerDamage(tierStats.damage, buffs, e, tower);
          this._damageEnemy(e, dmg.amount, false, typeId, dmg.crit);
          if (typeId === 'plague') {
            e.poisonTimer = 3.5;
            e.poisonDps = Math.max(e.poisonDps, tierStats.poisonDps);
          } else if (typeId === 'frost') {
            e.slowTimer = 2.6;
            e.slowAmount = Math.max(e.slowAmount, tierStats.slow);
          } else if (typeId === 'alchemist') {
            e.shredTimer = 4.5;
            e.shredAmount = Math.max(e.shredAmount, tierStats.shred);
          }
        }
      }
      return;
    }

    if (p.target && p.target.hp > 0) {
      const dmg = this._computeTowerDamage(tierStats.damage, buffs, p.target, tower);
      if (typeId === 'necromancer') {
        p.target.soulMarkTimer = 4.0;
      }
      this._damageEnemy(p.target, dmg.amount, false, dmg.isExecute ? 'execute' : typeId, dmg.crit);
      this._spawnParticles(lastX, lastY, tower.def.color, 5, 65);
      sfx.hit('normal');
    }
  }

  _damageEnemy(e, rawAmount, trueDamage = false, kind = 'normal', isCrit = false) {
    if (e.hp <= 0) return;
    let amount = rawAmount;
    if (!trueDamage) {
      const bonusArmor = this.activeFate?.enemyArmorBonus || 0;
      const effectiveArmor = Math.max(0, Math.min(0.75, e.armor + bonusArmor - (e.shredTimer > 0 ? e.shredAmount : 0)));
      amount *= 1 - effectiveArmor;
    }
    if (e.soulMarkTimer > 0) amount *= 1.2;

    const finalDmg = Math.max(1, Math.round(amount));
    e.hp -= finalDmg;
    e.hitFlash = 1;

    if (isCrit) {
      this._addFloatingText(e.x, e.y - 18, `${finalDmg}!`, '#fae2a8');
    } else if (kind === 'execute') {
      this._addFloatingText(e.x, e.y - 20, `İNFAZ ${finalDmg}`, '#ff6b6b');
    }

    if (e.hp <= 0) {
      const idx = this.enemies.indexOf(e);
      if (idx !== -1) {
        this._handleEnemyDeath(e);
        this.enemies.splice(idx, 1);
      }
    }
  }

  _handleEnemyDeath(e) {
    const goldMult = this.activeFate?.goldMult || 1.0;
    const markBonus = e.soulMarkTimer > 0 ? 2 : 0;
    const goldGain = Math.round(e.def.gold * goldMult) + markBonus;
    this.gold += goldGain;
    this.mana = Math.min(this.maxMana, this.mana + e.def.mana);
    this.stats.kills += 1;
    this.stats.goldEarned += goldGain;

    this._spawnParticles(e.x, e.y, e.def.color, e.def.boss ? 24 : 8, e.def.boss ? 130 : 75);
    this._addFloatingText(e.x, e.y - 12, `+${goldGain}`, '#e8c374');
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
    if (this.floatingTexts.length > 26) this.floatingTexts.shift();
    this.floatingTexts.push({ x, y, text, color, life: 0.75 });
  }

  _finishGame(won) {
    this.phase = won ? 'victory' : 'defeat';
    if (won) sfx.victory();
    else sfx.defeat();
    this._emitHud();
    this._emitWaveState();
    this.cb.onGameOver?.(won, {
      wave: this.wave,
      totalWaves: this.totalWaves,
      kills: this.stats.kills,
      towersBuilt: this.stats.towersBuilt,
      lives: this.lives,
      goldEarned: this.stats.goldEarned,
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
      activeFate: this.activeFate,
      cooldowns: this.cardCooldowns,
    });
  }

  _emitWaveState() {
    this.cb.onWaveState?.({
      phase: this.phase,
      wave: this.wave,
      totalWaves: this.totalWaves,
      waveActive: this.waveActive,
      canCallNext: this.canCallNextWave(),
      speed: this.speed,
    });
  }
}
