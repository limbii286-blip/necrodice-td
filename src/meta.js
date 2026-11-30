const STORAGE_KEY = 'necrodice_bastion_meta_v1';

export const GRIMOIRE_UPGRADES = [
  {
    id: 'gold_start',
    name: 'Hazine Mührü',
    icon: '✦',
    maxRank: 3,
    costs: [1, 2, 3],
    desc: 'Başlangıç altınını artırır (+25 / +50 / +80).',
    values: [25, 50, 80],
  },
  {
    id: 'tower_dmg',
    name: 'Dövme Demir',
    icon: '⚔',
    maxRank: 3,
    costs: [1, 2, 3],
    desc: 'Tüm kulelerin hasarını artırır (+%5 / +%10 / +%15).',
    values: [0.05, 0.10, 0.15],
  },
  {
    id: 'mana_regen',
    name: 'Ruh Akışı',
    icon: '◈',
    maxRank: 3,
    costs: [1, 2, 3],
    desc: 'Mana yenilenmesini (+%15/%30/%45) ve başlangıç manasını (+10/+20/+30) artırır.',
    values: [0.15, 0.30, 0.45],
  },
  {
    id: 'gate_hp',
    name: 'Sığınak Duvarı',
    icon: '🛡',
    maxRank: 3,
    costs: [1, 2, 3],
    desc: 'Sığınak başlangıç canını artırır (+3 / +6 / +10).',
    values: [3, 6, 10],
  },
  {
    id: 'merchant_disc',
    name: 'Tüccar Anlaşması',
    icon: '⚖',
    maxRank: 3,
    costs: [1, 2, 3],
    desc: 'Kule satış iadesini (+%6/%12/%18) artırır, yenileme maliyetini düşürür.',
    values: [0.06, 0.12, 0.18],
  },
];

function defaultState() {
  return {
    stars: {},
    endless: {},
    ranks: {},
  };
}

class MetaStore {
  constructor() {
    this.data = this._load();
  }

  _load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      return {
        stars: parsed.stars || {},
        endless: parsed.endless || {},
        ranks: parsed.ranks || {},
      };
    } catch {
      return defaultState();
    }
  }

  _save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }

  getMapStars(mapId) {
    return this.data.stars[mapId] || 0;
  }

  getBestEndless(mapId) {
    return this.data.endless[mapId] || 0;
  }

  getRank(upgradeId) {
    return this.data.ranks[upgradeId] || 0;
  }

  getTotalEarnedStars() {
    let total = 0;
    for (const s of Object.values(this.data.stars)) {
      total += Number(s) || 0;
    }
    for (const w of Object.values(this.data.endless)) {
      if (w >= 20) total += 1;
      if (w >= 25) total += 1;
    }
    return total;
  }

  getSpentStars() {
    let spent = 0;
    for (const u of GRIMOIRE_UPGRADES) {
      const r = this.getRank(u.id);
      for (let i = 0; i < r; i++) {
        spent += u.costs[i] || 0;
      }
    }
    return spent;
  }

  getAvailableStars() {
    return Math.max(0, this.getTotalEarnedStars() - this.getSpentStars());
  }

  buyUpgrade(upgradeId) {
    const def = GRIMOIRE_UPGRADES.find((u) => u.id === upgradeId);
    if (!def) return false;
    const rank = this.getRank(upgradeId);
    if (rank >= def.maxRank) return false;
    const cost = def.costs[rank];
    if (this.getAvailableStars() < cost) return false;
    this.data.ranks[upgradeId] = rank + 1;
    this._save();
    return true;
  }

  resetGrimoire() {
    this.data.ranks = {};
    this._save();
  }

  recordVictory(mapId, lives, maxLives) {
    const earned =
      lives >= Math.round(maxLives * 0.85) ? 3 : lives >= Math.round(maxLives * 0.45) ? 2 : 1;
    const prev = this.getMapStars(mapId);
    if (earned > prev) {
      this.data.stars[mapId] = earned;
      this._save();
    }
    return earned;
  }

  recordEndlessWave(mapId, wave) {
    const prev = this.getBestEndless(mapId);
    if (wave > prev) {
      this.data.endless[mapId] = wave;
      this._save();
    }
  }

  getBonuses() {
    const rGold = this.getRank('gold_start');
    const rDmg = this.getRank('tower_dmg');
    const rMana = this.getRank('mana_regen');
    const rGate = this.getRank('gate_hp');
    const rMerch = this.getRank('merchant_disc');

    const goldVals = [0, 25, 50, 80];
    const dmgVals = [1.0, 1.05, 1.10, 1.15];
    const manaRegenVals = [1.0, 1.15, 1.30, 1.45];
    const manaStartVals = [0, 10, 20, 30];
    const livesVals = [0, 3, 6, 10];
    const sellVals = [0.70, 0.76, 0.82, 0.88];
    const rerollDiscVals = [1.0, 0.80, 0.65, 0.50];

    return {
      extraGold: goldVals[rGold] || 0,
      dmgMult: dmgVals[rDmg] || 1.0,
      manaRegenMult: manaRegenVals[rMana] || 1.0,
      extraMana: manaStartVals[rMana] || 0,
      extraLives: livesVals[rGate] || 0,
      sellRefundRate: sellVals[rMerch] || 0.70,
      rerollDiscount: rerollDiscVals[rMerch] || 1.0,
    };
  }
}

export const metaStore = new MetaStore();
