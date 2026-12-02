import {
  MAPS,
  MAP_ORDER,
  RUNES,
  TOWERS,
  TOWER_ORDER,
  ENEMIES,
  JOKER_CARDS,
  COMBOS,
  HERO_DEF,
  getTowerStats,
  getTowerDisplayName,
} from './data.js';
import { getTowerIconUrl, getEnemyIconUrl, getHeroIconUrl } from './sprites.js';
import { ICONS } from './icons.js';
import { sfx } from './audio.js';
import { metaStore, GRIMOIRE_UPGRADES } from './meta.js';

const SPELL_ICONS = {
  comet: ICONS.comet,
  glacial: ICONS.glacial,
  overdrive: ICONS.overdrive,
  smite: ICONS.smite,
};

export class GameUI {
  constructor(engine, renderer) {
    this.engine = engine;
    this.renderer = renderer;
    this.difficulty = 'normal';
    this.selectedMapId = 'emerald_rift';
    this.pendingFate = null;
    this.d20AnimId = null;
    this.toastTimer = null;

    this.els = {
      titleScreen: document.getElementById('title-screen'),
      mapGrid: document.getElementById('map-grid'),
      titleStars: document.getElementById('title-stars'),
      app: document.getElementById('app'),
      stageWrap: document.getElementById('stage-wrap'),
      canvas: document.getElementById('game-canvas'),
      wavePreview: document.getElementById('wave-preview'),
      bossBar: document.getElementById('boss-bar'),
      bossPortrait: document.getElementById('boss-portrait'),
      bossName: document.getElementById('boss-name'),
      bossHpText: document.getElementById('boss-hp-text'),
      bossHpFill: document.getElementById('boss-hp-fill'),
      bossDesc: document.getElementById('boss-desc'),
      rallyBanner: document.getElementById('rally-banner'),
      heroBanner: document.getElementById('hero-banner'),
      toast: document.getElementById('toast-banner'),
      hudLives: document.getElementById('hud-lives'),
      hudGold: document.getElementById('hud-gold'),
      hudMana: document.getElementById('hud-mana'),
      manaBarFill: document.getElementById('mana-bar-fill'),
      hudWave: document.getElementById('hud-wave'),
      fatePill: document.getElementById('fate-pill'),
      fateNum: document.getElementById('fate-num'),
      fateName: document.getElementById('fate-name'),
      relicPill: document.getElementById('relic-pill'),
      relicCount: document.getElementById('relic-count'),
      btnSpeed: document.getElementById('btn-speed'),
      btnPause: document.getElementById('btn-pause'),
      btnMute: document.getElementById('btn-mute'),
      btnCodex: document.getElementById('btn-codex'),
      btnMenu: document.getElementById('btn-menu'),
      radialMenu: document.getElementById('radial-menu'),
      radialNodes: document.getElementById('radial-nodes'),
      radialTooltip: document.getElementById('radial-tooltip'),
      popover: document.getElementById('tower-popover'),
      popoverBody: document.getElementById('popover-body'),
      heroPortrait: document.getElementById('hero-portrait'),
      heroLvl: document.getElementById('hero-lvl'),
      heroHpNum: document.getElementById('hero-hp-num'),
      heroHpFill: document.getElementById('hero-hp-fill'),
      heroXpFill: document.getElementById('hero-xp-fill'),
      btnHeroMove: document.getElementById('btn-hero-move'),
      btnHeroSkill: document.getElementById('btn-hero-skill'),
      heroSkillSweep: document.getElementById('hero-skill-sweep'),
      heroSkillCd: document.getElementById('hero-skill-cd'),
      jokerBar: document.getElementById('joker-bar'),
      btnEscalate: document.getElementById('btn-escalate'),
      btnWave: document.getElementById('btn-wave'),
      waveBtnLabel: document.getElementById('wave-btn-label'),
      waveBtnSub: document.getElementById('wave-btn-sub'),
      d20Modal: document.getElementById('d20-modal'),
      d20Canvas: document.getElementById('d20-canvas'),
      d20Kicker: document.getElementById('d20-wave-kicker'),
      d20Title: document.getElementById('d20-title'),
      d20Badge: document.getElementById('d20-badge'),
      d20FateTitle: document.getElementById('d20-fate-title'),
      d20FateDesc: document.getElementById('d20-fate-desc'),
      btnD20Reroll: document.getElementById('btn-d20-reroll'),
      btnD20Accept: document.getElementById('btn-d20-accept'),
      merchantModal: document.getElementById('merchant-modal'),
      relicGrid: document.getElementById('relic-grid'),
      btnMerchantReroll: document.getElementById('btn-merchant-reroll'),
      btnMerchantSkip: document.getElementById('btn-merchant-skip'),
      grimoireModal: document.getElementById('grimoire-modal'),
      grimoireAvail: document.getElementById('grimoire-avail'),
      grimoireList: document.getElementById('grimoire-list'),
      btnGrimoireReset: document.getElementById('btn-grimoire-reset'),
      btnGrimoireClose: document.getElementById('btn-grimoire-close'),
      codexModal: document.getElementById('codex-modal'),
      codexContent: document.getElementById('codex-content'),
      btnCodexClose: document.getElementById('btn-codex-close'),
      endModal: document.getElementById('end-modal'),
      endCrest: document.getElementById('end-crest'),
      endStars: document.getElementById('end-stars'),
      endTitle: document.getElementById('end-title'),
      endSub: document.getElementById('end-subtitle'),
      endStats: document.getElementById('end-stats'),
      btnEndless: document.getElementById('btn-endless'),
      btnRetry: document.getElementById('btn-retry'),
      btnEndMenu: document.getElementById('btn-end-menu'),
    };

    this._injectIcons();
    this._bindEvents();
    this._renderMapGrid();
    this._renderJokerBar();
    this._renderCodex();
    this._renderGrimoire();
  }

  _injectIcons() {
    const set = (id, html) => {
      const el = document.getElementById(id);
      if (el) el.innerHTML = html;
    };
    set('title-crest', ICONS.shield);
    set('ico-title-star', ICONS.star);
    set('ico-lives', ICONS.heart);
    set('ico-gold', ICONS.coin);
    set('ico-mana', ICONS.mana);
    set('ico-wave', ICONS.wave);
    set('ico-relic', ICONS.relic);
    set('ico-hero-move', ICONS.rally);
    set('ico-hero-skill', ICONS.cleave);
    set('ico-escalate', ICONS.flame);
    set('ico-merchant', ICONS.scales);
    set('ico-grim-star', ICONS.star);

    this.els.btnPause.innerHTML = ICONS.pause;
    this.els.btnMute.innerHTML = ICONS.soundOn;
    this.els.btnCodex.innerHTML = ICONS.codex;
    this.els.btnMenu.innerHTML = ICONS.home;
    this.els.btnCodexClose.innerHTML = ICONS.close;
    this.els.heroPortrait.src = getHeroIconUrl();
  }

  _bindEvents() {
    document.querySelectorAll('.diff-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        sfx.unlock();
        sfx.click();
        this.difficulty = btn.dataset.diff;
        document.querySelectorAll('.diff-btn').forEach((b) => {
          const active = b === btn;
          b.classList.toggle('active', active);
          b.setAttribute('aria-checked', String(active));
        });
      });
    });

    document.getElementById('btn-start').addEventListener('click', () => {
      sfx.unlock();
      sfx.click();
      this.els.titleScreen.hidden = true;
      this.els.app.hidden = false;
      this.els.app.dataset.biome = this.selectedMapId;
      this.closePopover();
      this.engine.startGame(this.difficulty, this.selectedMapId);
    });

    document.getElementById('btn-title-grimoire').addEventListener('click', () => {
      sfx.unlock();
      sfx.click();
      this._renderGrimoire();
      this.els.grimoireModal.hidden = false;
    });

    this.els.btnGrimoireClose.addEventListener('click', () => {
      sfx.click();
      this.els.grimoireModal.hidden = true;
      this._renderMapGrid();
    });

    this.els.btnGrimoireReset.addEventListener('click', () => {
      sfx.click();
      metaStore.resetGrimoire();
      this._renderGrimoire();
      this._renderMapGrid();
    });

    document.getElementById('btn-title-codex').addEventListener('click', () => {
      sfx.unlock();
      sfx.click();
      this.els.codexModal.hidden = false;
    });

    this.els.btnCodex.addEventListener('click', () => {
      sfx.click();
      this.els.codexModal.hidden = false;
    });

    this.els.btnCodexClose.addEventListener('click', () => {
      sfx.click();
      this.els.codexModal.hidden = true;
    });

    this.els.btnSpeed.addEventListener('click', () => {
      sfx.click();
      this.engine.toggleSpeed();
    });

    this.els.btnPause.addEventListener('click', () => {
      sfx.click();
      this.engine.togglePause();
    });

    this.els.btnMute.addEventListener('click', () => {
      const muted = sfx.toggleMute();
      this.els.btnMute.innerHTML = muted ? ICONS.soundOff : ICONS.soundOn;
      this.els.btnMute.classList.toggle('active', muted);
    });

    this.els.btnMenu.addEventListener('click', () => {
      sfx.click();
      this.closePopover();
      this.els.d20Modal.hidden = true;
      this.els.merchantModal.hidden = true;
      this.els.endModal.hidden = true;
      this.els.app.hidden = true;
      this.els.titleScreen.hidden = false;
      this._renderMapGrid();
      this.engine.reset(this.difficulty, this.selectedMapId);
    });

    this.els.btnHeroMove.addEventListener('click', () => {
      sfx.unlock();
      this.closePopover();
      this.engine.selectHero();
    });

    this.els.btnHeroSkill.addEventListener('click', () => {
      sfx.unlock();
      this.closePopover();
      this.engine.castHeroSkill();
    });

    this.els.btnEscalate.addEventListener('click', () => {
      sfx.unlock();
      this.engine.toggleEscalation();
    });

    this.els.btnWave.addEventListener('click', () => {
      sfx.unlock();
      this.closePopover();
      this.engine.callNextWave();
    });

    this.els.fatePill.addEventListener('click', () => {
      const f = this.engine.activeFate;
      if (f) this.showToast(`${f.title}: ${f.desc}`);
      else this.showToast('Rün Zarı her 3 dalgada bir (3, 6, 9, 12, 15...) atılır.');
    });

    this.els.relicPill.addEventListener('click', () => {
      if (this.engine.relics.length === 0) {
        this.showToast('Henüz Yadigar kuşanılmadı. Gezgin Tüccar 3, 6, 9, 12. dalgalarda gelir.');
      } else {
        const names = this.engine.relics.map((r) => `${r.icon} ${r.name}`).join(' · ');
        this.showToast(`Yadigarlar: ${names}`);
      }
    });

    this.els.btnD20Reroll.addEventListener('click', () => {
      sfx.click();
      this.engine.rerollFate();
    });

    this.els.btnD20Accept.addEventListener('click', () => {
      sfx.click();
      this.els.d20Modal.hidden = true;
      if (this.d20AnimId) cancelAnimationFrame(this.d20AnimId);
      const fate = this.pendingFate;
      this.pendingFate = null;
      this.engine.acceptFateAndStart(fate);
    });

    this.els.btnMerchantReroll.addEventListener('click', () => {
      sfx.click();
      this.engine.rerollMerchant();
    });

    this.els.btnMerchantSkip.addEventListener('click', () => {
      this.els.merchantModal.hidden = true;
      this.engine.skipMerchant();
    });

    this.els.btnEndless.addEventListener('click', () => {
      sfx.click();
      this.els.endModal.hidden = true;
      this.engine.continueEndless();
    });

    this.els.btnRetry.addEventListener('click', () => {
      sfx.click();
      this.els.endModal.hidden = true;
      this.closePopover();
      this.engine.startGame(this.difficulty, this.selectedMapId);
    });

    this.els.btnEndMenu.addEventListener('click', () => {
      sfx.click();
      this.els.endModal.hidden = true;
      this.els.app.hidden = true;
      this.els.titleScreen.hidden = false;
      this._renderMapGrid();
      this.engine.reset(this.difficulty, this.selectedMapId);
    });

    window.addEventListener('keydown', (e) => {
      if (this.els.app.hidden) return;
      const k = e.key.toLowerCase();
      if (e.key === 'Escape') {
        this.engine.armedCardId = null;
        this.engine.rallyingTowerId = null;
        this.engine.cancelHeroCommand();
        this.els.rallyBanner.hidden = true;
        this.els.heroBanner.hidden = true;
        this.closePopover();
        this.els.codexModal.hidden = true;
        this._refreshJokerBar();
      } else if (
        e.key === ' ' &&
        this.els.d20Modal.hidden &&
        this.els.merchantModal.hidden &&
        this.els.codexModal.hidden
      ) {
        e.preventDefault();
        this.engine.togglePause();
      } else if (k === 'f') {
        this.engine.toggleSpeed();
      } else if (k === 'q') {
        this.closePopover();
        this.engine.selectHero();
      } else if (k === 'e') {
        this.closePopover();
        this.engine.castHeroSkill();
      } else if (['1', '2', '3', '4'].includes(e.key)) {
        const card = JOKER_CARDS[Number(e.key) - 1];
        if (card) {
          this.engine.armJokerCard(card.id);
          this._refreshJokerBar();
        }
      }
    });
  }

  _renderMapGrid() {
    this.els.titleStars.textContent = String(metaStore.getAvailableStars());
    this.els.mapGrid.innerHTML = MAP_ORDER.map((id) => {
      const m = MAPS[id];
      const stars = metaStore.getMapStars(id);
      const starStr = `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`;
      const bestEnd = metaStore.getBestEndless(id);
      const active = this.selectedMapId === id;
      return `
        <button type="button" class="map-card ${active ? 'active' : ''}" data-map="${id}" aria-checked="${active}">
          <img class="map-thumb" src="${m.bgImage}" alt="${m.name}">
          <div class="map-card-body">
            <div class="map-card-top">
              <strong>${m.name}</strong>
              <span class="map-stars">${starStr}${bestEnd > 15 ? ` · D${bestEnd}` : ''}</span>
            </div>
            <span>${m.subtitle}</span>
          </div>
        </button>
      `;
    }).join('');

    this.els.mapGrid.querySelectorAll('.map-card').forEach((btn) => {
      btn.addEventListener('click', () => {
        sfx.unlock();
        sfx.click();
        this.selectedMapId = btn.dataset.map;
        this._renderMapGrid();
      });
    });
  }

  _renderGrimoire() {
    this.els.grimoireAvail.textContent = String(metaStore.getAvailableStars());
    const avail = metaStore.getAvailableStars();
    this.els.grimoireList.innerHTML = GRIMOIRE_UPGRADES.map((u) => {
      const rank = metaStore.getRank(u.id);
      const isMax = rank >= u.maxRank;
      const cost = isMax ? null : u.costs[rank];
      const pips = `${'●'.repeat(rank)}${'○'.repeat(u.maxRank - rank)}`;
      return `
        <div class="grimoire-item">
          <div class="grimoire-info">
            <h4>${u.icon} ${u.name}</h4>
            <p>${u.desc}</p>
          </div>
          <div class="grimoire-buy">
            <span class="rank-pips">${pips}</span>
            ${
              isMax
                ? `<button type="button" class="iron-btn" disabled>Tam</button>`
                : `<button type="button" class="hex-cta" data-grim="${u.id}" ${avail >= cost ? '' : 'disabled'}>★ ${cost}</button>`
            }
          </div>
        </div>
      `;
    }).join('');

    this.els.grimoireList.querySelectorAll('[data-grim]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sfx.click();
        if (metaStore.buyUpgrade(btn.dataset.grim)) {
          sfx.upgrade();
          this._renderGrimoire();
          this._renderMapGrid();
        }
      });
    });
  }

  _renderJokerBar() {
    this.els.jokerBar.innerHTML = '';
    for (const card of JOKER_CARDS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'joker-card';
      btn.dataset.cardId = card.id;
      btn.title = card.desc;
      btn.innerHTML = `
        <span class="joker-key">${card.key}</span>
        <span class="joker-icon">${SPELL_ICONS[card.id] || card.icon}<span class="cmd-cd-sweep"></span></span>
        <span class="joker-meta">
          <strong>${card.name}</strong>
          <span class="joker-sub">${card.cost} Mana</span>
        </span>
      `;
      btn.addEventListener('click', () => {
        sfx.unlock();
        this.closePopover();
        this.engine.armJokerCard(card.id);
        this._refreshJokerBar();
      });
      this.els.jokerBar.appendChild(btn);
    }
  }

  _refreshJokerBar() {
    const mana = Math.floor(this.engine.mana);
    const cds = this.engine.cardCooldowns;
    this.els.jokerBar.querySelectorAll('.joker-card').forEach((btn) => {
      const id = btn.dataset.cardId;
      const card = JOKER_CARDS.find((c) => c.id === id);
      const cost = this.engine.getCardCost(card);
      const rawCd = cds[id] || 0;
      const cd = Math.ceil(rawCd);
      const sub = btn.querySelector('.joker-sub');
      const sweep = btn.querySelector('.cmd-cd-sweep');
      const isArmed = this.engine.armedCardId === id;
      btn.classList.toggle('armed', isArmed);
      btn.disabled = cd > 0 || mana < cost || this.engine.phase !== 'playing';
      sub.textContent = cd > 0 ? `${cd}s` : `${cost} Mana`;
      if (sweep) {
        const pct = rawCd > 0 ? Math.min(100, (rawCd / card.cooldown) * 100) : 0;
        sweep.style.background = pct > 0 ? `conic-gradient(rgba(6,16,24,0.78) ${pct}%, transparent 0)` : 'none';
      }
    });
  }

  updateHud(hud) {
    this.els.hudLives.textContent = hud.lives;
    this.els.hudGold.textContent = hud.gold;
    this.els.hudMana.textContent = `${hud.mana}/${hud.maxMana}`;
    this.els.manaBarFill.style.width = `${Math.min(100, (hud.mana / hud.maxMana) * 100)}%`;
    this.els.hudWave.textContent = hud.isEndless ? `${hud.wave} (∞)` : `${hud.wave} / ${hud.totalWaves}`;
    this.els.relicCount.textContent = String(hud.relics?.length || 0);

    if (hud.activeFate) {
      this.els.fateNum.textContent = `D20: ${hud.activeFate.roll}`;
      this.els.fateName.textContent = hud.activeFate.title;
      this.els.fatePill.className = `fate-pill ${hud.activeFate.kind}`;
    } else {
      this.els.fateNum.textContent = 'D20';
      this.els.fateName.textContent = 'Vadi Dengede';
      this.els.fatePill.className = 'fate-pill';
    }

    // Hero HUD
    if (hud.hero) {
      const h = hud.hero;
      this.els.heroLvl.textContent = `Sv.${h.level}`;
      this.els.heroHpNum.textContent = h.alive ? `${h.hp}/${h.maxHp}` : `${Math.ceil(h.respawnTimer)}s`;
      this.els.heroHpFill.style.width = `${h.alive ? Math.max(0, (h.hp / h.maxHp) * 100) : 0}%`;
      this.els.heroXpFill.style.width = h.maxLevel ? '100%' : `${Math.min(100, (h.xp / h.xpNeeded) * 100)}%`;
      this.els.btnHeroMove.disabled = !h.alive || this.engine.phase !== 'playing';
      this.els.btnHeroMove.classList.toggle('active', !!h.commandMode);
      this.els.heroBanner.hidden = !h.commandMode;

      const cdPct = h.skillCd > 0 ? Math.min(100, (h.skillCd / h.skillMaxCd) * 100) : 0;
      this.els.heroSkillSweep.style.background = cdPct > 0 ? `conic-gradient(rgba(6,16,24,0.78) ${cdPct}%, transparent 0)` : 'none';
      this.els.btnHeroSkill.disabled = !h.alive || h.skillCd > 0 || this.engine.phase !== 'playing';
      if (h.skillCd > 0) {
        this.els.heroSkillCd.hidden = false;
        this.els.heroSkillCd.textContent = `${Math.ceil(h.skillCd)}s`;
      } else {
        this.els.heroSkillCd.hidden = true;
      }
    }

    // Epic Boss Health Bar
    if (hud.activeBoss) {
      const b = hud.activeBoss;
      this.els.bossBar.hidden = false;
      this.els.bossPortrait.src = getEnemyIconUrl(b.typeId);
      this.els.bossName.textContent = b.name;
      this.els.bossHpText.textContent = `${b.hp} / ${b.maxHp}`;
      this.els.bossHpFill.style.width = `${Math.max(0, (b.hp / b.maxHp) * 100)}%`;
      this.els.bossDesc.textContent = b.desc;
    } else {
      this.els.bossBar.hidden = true;
    }

    this._refreshJokerBar();
    if (!this.els.popover.hidden && this.engine.selectedPadId !== null) {
      this._renderPopoverContent(this.engine.selectedPadId);
    }
    if (!this.els.radialMenu.hidden && this.engine.selectedPadId !== null) {
      this._renderRadialMenu(this.engine.selectedPadId);
    }
  }

  updateWaveState(ws) {
    this.els.btnSpeed.textContent = `${ws.speed}×`;
    this.els.btnSpeed.classList.toggle('active', ws.speed > 1);
    this.els.btnPause.innerHTML = ws.phase === 'paused' ? ICONS.play : ICONS.pause;
    this.els.btnPause.classList.toggle('active', ws.phase === 'paused');

    this.els.btnEscalate.classList.toggle('active', !!ws.escalateNextWave);
    this.els.btnEscalate.setAttribute('aria-pressed', String(!!ws.escalateNextWave));
    this.els.btnEscalate.disabled = !ws.canCallNext;

    if (!ws.isEndless && ws.wave >= ws.totalWaves && !ws.waveActive) {
      this.els.waveBtnLabel.textContent = 'Son Dalga';
      this.els.waveBtnSub.textContent = 'Tamamlandı';
      this.els.btnWave.disabled = true;
      this.els.btnWave.classList.remove('ready-pulse');
    } else if (ws.canCallNext) {
      const nextW = ws.wave + 1;
      const early = ws.waveActive;
      this.els.waveBtnLabel.textContent = early ? `Dalga ${nextW} Erken Çağır` : `Dalga ${nextW} Başlat`;
      this.els.waveBtnSub.textContent = early
        ? `+${15 + ws.wave * 2} Bonus Altın`
        : ws.escalateNextWave
        ? 'Lanetli (+%35 Altın)'
        : 'Savunmaya Hazır';
      this.els.btnWave.disabled = false;
      this.els.btnWave.classList.add('ready-pulse');
    } else {
      this.els.waveBtnLabel.textContent = `Dalga ${ws.wave} Sürüyor`;
      this.els.waveBtnSub.textContent = 'Savaş Devam Ediyor';
      this.els.btnWave.disabled = true;
      this.els.btnWave.classList.remove('ready-pulse');
    }

    this._renderWavePreview(ws.nextPreview);
    this._refreshJokerBar();
  }

  _renderWavePreview(preview) {
    if (!preview) {
      this.els.wavePreview.hidden = true;
      return;
    }
    this.els.wavePreview.hidden = false;
    const items = preview.groups
      .map((g) => `<span class="wp-item"><img class="wp-ico" src="${getEnemyIconUrl(g.typeId)}" alt="">${g.count}× ${g.name}</span>`)
      .join(' · ');
    const tags = [
      preview.isBoss ? `<span class="wp-tag">BOSS</span>` : '',
      preview.isFate ? `<span class="wp-tag fate">D20</span>` : '',
    ]
      .filter(Boolean)
      .join(' ');
    this.els.wavePreview.innerHTML = `<span class="wp-title">Dalga ${preview.waveNum}:</span> ${items} ${tags}`;
  }

  openPadPopover(padId, clientX, clientY) {
    this.engine.selectedPadId = padId;
    this.renderer.previewTowerId = null;

    if (window.innerWidth > 768) {
      this.els.popover.hidden = true;
      this._positionRadialMenu(padId);
      this._renderRadialMenu(padId);
      this.els.radialMenu.hidden = false;
      return;
    }

    this.els.radialMenu.hidden = true;
    this._renderPopoverContent(padId);
    this.els.popover.hidden = false;
  }

  _positionRadialMenu(padId) {
    const pad = this.engine.pads.find((p) => p.id === padId);
    if (!pad) return;
    const stageRect = this.els.stageWrap.getBoundingClientRect();
    const canvasRect = this.els.canvas.getBoundingClientRect();
    const sx = (pad.x / 1280) * canvasRect.width + (canvasRect.left - stageRect.left);
    const sy = (pad.y / 720) * canvasRect.height + (canvasRect.top - stageRect.top);
    const cx = Math.max(135, Math.min(stageRect.width - 135, sx));
    const cy = Math.max(120, Math.min(stageRect.height - 205, sy));
    this.els.radialMenu.style.left = `${cx}px`;
    this.els.radialMenu.style.top = `${cy}px`;
  }

  _renderRadialMenu(padId) {
    const pad = this.engine.pads.find((p) => p.id === padId);
    if (!pad) return;
    const rune = pad.rune ? RUNES[pad.rune] : null;
    const nodes = [];
    const R = 82;

    if (!pad.tower) {
      TOWER_ORDER.forEach((tid, idx) => {
        const t = TOWERS[tid];
        const cost = this.engine.getBuildCost(tid);
        const can = this.engine.gold >= cost;
        const ang = (-90 + idx * 60) * (Math.PI / 180);
        nodes.push({
          x: Math.cos(ang) * R,
          y: Math.sin(ang) * R,
          html: `<img src="${getTowerIconUrl(tid)}" alt="${t.name}"><span class="node-badge">${cost}</span>`,
          disabled: !can,
          cls: '',
          previewId: tid,
          tipTitle: t.name,
          tipMeta: `${t.role} · ${cost} Altın${rune ? ` · ${rune.short}` : ''}`,
          tipDesc: t.desc,
          onClick: () => {
            if (this.engine.buildTower(padId, tid)) this.closePopover();
          },
        });
      });

      this._showRadialTooltip(
        rune ? `${rune.name}` : 'Kule Yuvası',
        rune ? rune.short : '6 Kule Türünden Birini Seç',
        'Önizlemek için kulenin üzerine gel.'
      );
    } else {
      const t = pad.tower;
      const stats = getTowerStats(t);
      const nextCost = this.engine.getUpgradeCost(t);
      const sellRate = this.engine.metaBonuses?.sellRefundRate || 0.70;
      const sellVal = Math.round(t.totalSpent * sellRate);
      const tgtLabels = { first: 'İlk', strong: 'Güçlü', close: 'Yakın' };
      const tgtCycle = { first: 'strong', strong: 'close', close: 'first' };

      if (t.tier === 0) {
        nodes.push({
          x: 0,
          y: -R,
          html: `<span class="node-ico">${ICONS.upgrade}</span><span class="node-badge">${nextCost}</span>`,
          disabled: this.engine.gold < nextCost,
          cls: '',
          tipTitle: 'Seviye 2 Yükseltme',
          tipMeta: `${nextCost} Altın`,
          tipDesc: 'Hasar, menzil ve saldırı hızını artırır.',
          onClick: () => {
            if (this.engine.upgradeTower(t.id)) this._renderRadialMenu(padId);
          },
        });
      } else if (t.tier === 1) {
        const bA = t.def.branches.a;
        const bB = t.def.branches.b;
        const can = this.engine.gold >= nextCost;
        nodes.push({
          x: -54,
          y: -64,
          html: `<span class="node-ico">${bA.badge}</span><span class="node-badge">${nextCost}</span>`,
          disabled: !can,
          cls: 'branch-node',
          tipTitle: bA.name,
          tipMeta: `Sv.3 · Hasar ${bA.damage} · Menzil ${bA.range}`,
          tipDesc: bA.desc,
          onClick: () => {
            if (this.engine.upgradeTower(t.id, 'a')) this._renderRadialMenu(padId);
          },
        });
        nodes.push({
          x: 54,
          y: -64,
          html: `<span class="node-ico">${bB.badge}</span><span class="node-badge">${nextCost}</span>`,
          disabled: !can,
          cls: 'branch-node',
          tipTitle: bB.name,
          tipMeta: `Sv.3 · Hasar ${bB.damage} · Menzil ${bB.range}`,
          tipDesc: bB.desc,
          onClick: () => {
            if (this.engine.upgradeTower(t.id, 'b')) this._renderRadialMenu(padId);
          },
        });
      }

      if (t.typeId === 'barracks') {
        nodes.push({
          x: -R,
          y: 0,
          html: `<span class="node-ico">${ICONS.rally}</span><span class="node-badge">Toplan</span>`,
          disabled: false,
          cls: '',
          tipTitle: 'Toplanma Noktası',
          tipMeta: 'Muhafızları Yönlendir',
          tipDesc: 'Yolda yeni bir savunma noktası seç.',
          onClick: () => {
            if (this.engine.startRallyMode(t.id)) {
              this.els.rallyBanner.hidden = false;
              this.closePopover();
            }
          },
        });
      } else {
        nodes.push({
          x: -R,
          y: 0,
          html: `<span class="node-ico">${ICONS.target}</span><span class="node-badge">${tgtLabels[t.targetMode]}</span>`,
          disabled: false,
          cls: '',
          tipTitle: `Hedef: ${tgtLabels[t.targetMode]}`,
          tipMeta: 'Değiştirmek için tıkla',
          tipDesc: 'İlk / En Güçlü / En Yakın arasında geçer.',
          onClick: () => {
            this.engine.setTowerTargetMode(t.id, tgtCycle[t.targetMode]);
            this._renderRadialMenu(padId);
          },
        });
      }

      nodes.push({
        x: 0,
        y: R,
        html: `<span class="node-ico">${ICONS.sell}</span><span class="node-badge">+${sellVal}</span>`,
        disabled: false,
        cls: 'sell-node',
        tipTitle: 'Kuleyi Sat',
        tipMeta: `+${sellVal} Altın İade`,
        tipDesc: 'Yuvayı boşaltır.',
        onClick: () => {
          this.engine.sellTower(t.id);
          this.closePopover();
        },
      });

      this._showRadialTooltip(
        getTowerDisplayName(t),
        `Hasar ${stats.damage} · Menzil ${this.engine.getEffectiveTowerRange(t)} · ${stats.rate.toFixed(1)}/sn`,
        `Toplam Hasar: ${Math.round(t.totalDamage)} · Leş: ${t.kills}`
      );
    }

    this.els.radialNodes.innerHTML = '';
    for (const nd of nodes) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `radial-node ${nd.cls}`;
      btn.style.left = `${nd.x}px`;
      btn.style.top = `${nd.y}px`;
      btn.disabled = nd.disabled;
      btn.innerHTML = nd.html;
      btn.addEventListener('mouseenter', () => {
        if (nd.previewId) this.renderer.previewTowerId = nd.previewId;
        this._showRadialTooltip(nd.tipTitle, nd.tipMeta, nd.tipDesc);
      });
      btn.addEventListener('mouseleave', () => {
        if (nd.previewId) this.renderer.previewTowerId = null;
      });
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        nd.onClick();
      });
      this.els.radialNodes.appendChild(btn);
    }
  }

  _showRadialTooltip(title, meta, desc) {
    this.els.radialTooltip.hidden = false;
    this.els.radialTooltip.innerHTML = `<strong>${title}</strong><span>${meta}</span><small>${desc}</small>`;
  }

  closePopover() {
    this.engine.selectedPadId = null;
    this.renderer.previewTowerId = null;
    this.els.popover.hidden = true;
    this.els.radialMenu.hidden = true;
    this.els.radialTooltip.hidden = true;
  }

  _renderPopoverContent(padId) {
    const pad = this.engine.pads.find((p) => p.id === padId);
    if (!pad) return;
    const rune = pad.rune ? RUNES[pad.rune] : null;
    const runeHtml = rune
      ? `<div class="rune-banner" style="border-color:${rune.color}">${rune.icon} <strong>${rune.name}:</strong> ${rune.short}</div>`
      : '';

    if (!pad.tower) {
      const optsHtml = TOWER_ORDER.map((tid) => {
        const t = TOWERS[tid];
        const cost = this.engine.getBuildCost(tid);
        const canAfford = this.engine.gold >= cost;
        return `
          <button type="button" class="build-opt" data-build="${t.id}" ${canAfford ? '' : 'disabled'}>
            <img src="${getTowerIconUrl(tid)}" alt="${t.name}">
            <span class="build-opt-info">
              <strong>${t.name}</strong>
              <span>${cost} Altın</span>
              <small>${t.role}</small>
            </span>
          </button>
        `;
      }).join('');

      this.els.popoverBody.innerHTML = `
        <div class="pop-head">
          <h3>Kule İnşa Et</h3>
          <button type="button" class="pop-close" id="pop-close-btn">✕</button>
        </div>
        ${runeHtml}
        <div class="build-grid">${optsHtml}</div>
      `;

      this.els.popoverBody.querySelector('#pop-close-btn').addEventListener('click', () => this.closePopover());
      this.els.popoverBody.querySelectorAll('[data-build]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (this.engine.buildTower(padId, btn.dataset.build)) {
            this.closePopover();
          }
        });
      });
      return;
    }

    const t = pad.tower;
    const stats = getTowerStats(t);
    const effRange = this.engine.getEffectiveTowerRange(t);
    const nextCost = this.engine.getUpgradeCost(t);
    const sellRate = this.engine.metaBonuses?.sellRefundRate || 0.70;
    const sellVal = Math.round(t.totalSpent * sellRate);
    const rallyHtml =
      t.typeId === 'barracks'
        ? `<button type="button" class="iron-btn" id="btn-rally">Toplanma</button>`
        : '';

    let upgradeSection = '';
    if (t.tier === 0) {
      upgradeSection = `
        <div class="pop-actions">
          <button type="button" class="hex-cta" id="btn-upg" ${this.engine.gold >= nextCost ? '' : 'disabled'}>Yükselt Sv.2 (${nextCost})</button>
          ${rallyHtml}
          <button type="button" class="iron-btn" id="btn-sell">Sat (+${sellVal})</button>
        </div>
      `;
    } else if (t.tier === 1) {
      const bA = t.def.branches.a;
      const bB = t.def.branches.b;
      const can = this.engine.gold >= nextCost;
      upgradeSection = `
        <div class="branch-title">Sv. 3 Uzmanlaşma Seç (${nextCost})</div>
        <div class="branch-grid">
          <button type="button" class="branch-btn" data-branch="a" ${can ? '' : 'disabled'}>
            <strong>${bA.badge} ${bA.name}</strong>
            <span>Hasar ${bA.damage} · Menzil ${bA.range}</span>
            <small>${bA.desc}</small>
          </button>
          <button type="button" class="branch-btn" data-branch="b" ${can ? '' : 'disabled'}>
            <strong>${bB.badge} ${bB.name}</strong>
            <span>Hasar ${bB.damage} · Menzil ${bB.range}</span>
            <small>${bB.desc}</small>
          </button>
        </div>
        <div class="pop-actions">
          ${rallyHtml || '<span></span>'}
          <button type="button" class="iron-btn" id="btn-sell">Sat (+${sellVal})</button>
        </div>
      `;
    } else {
      upgradeSection = `
        <div class="pop-actions">
          ${rallyHtml || `<button type="button" class="hex-cta" disabled>Maksimum Evrim</button>`}
          <button type="button" class="iron-btn" id="btn-sell">Sat (+${sellVal})</button>
        </div>
      `;
    }

    const targetRow =
      t.typeId !== 'barracks'
        ? `
      <div class="target-row">
        <span>Hedef:</span>
        <button type="button" class="tgt-btn ${t.targetMode === 'first' ? 'active' : ''}" data-tgt="first">İlk</button>
        <button type="button" class="tgt-btn ${t.targetMode === 'strong' ? 'active' : ''}" data-tgt="strong">Güçlü</button>
        <button type="button" class="tgt-btn ${t.targetMode === 'close' ? 'active' : ''}" data-tgt="close">Yakın</button>
      </div>`
        : '';

    this.els.popoverBody.innerHTML = `
      <div class="pop-head">
        <h3>${getTowerDisplayName(t)}</h3>
        <button type="button" class="pop-close" id="pop-close-btn">✕</button>
      </div>
      ${runeHtml}
      <div class="upgrade-summary">
        <img src="${getTowerIconUrl(t.typeId)}" alt="${t.def.name}">
        <div class="upgrade-stats">
          <div>Hasar: <strong>${stats.damage}</strong> · Menzil: <strong>${effRange}</strong></div>
          <div>Hız: <strong>${stats.rate.toFixed(2)}/sn</strong></div>
          <div>${stats.desc || t.def.desc}</div>
          <div class="tower-perf">
            <span>Hasar: <strong>${Math.round(t.totalDamage)}</strong></span>
            <span>Leş: <strong>${t.kills}</strong></span>
          </div>
        </div>
      </div>
      ${targetRow}
      ${upgradeSection}
    `;

    this.els.popoverBody.querySelector('#pop-close-btn').addEventListener('click', () => this.closePopover());
    this.els.popoverBody.querySelectorAll('[data-tgt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.engine.setTowerTargetMode(t.id, btn.dataset.tgt);
        this._renderPopoverContent(padId);
      });
    });

    const upgBtn = this.els.popoverBody.querySelector('#btn-upg');
    if (upgBtn) {
      upgBtn.addEventListener('click', () => {
        if (this.engine.upgradeTower(t.id)) this._renderPopoverContent(padId);
      });
    }

    this.els.popoverBody.querySelectorAll('[data-branch]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (this.engine.upgradeTower(t.id, btn.dataset.branch)) this._renderPopoverContent(padId);
      });
    });

    const rallyBtn = this.els.popoverBody.querySelector('#btn-rally');
    if (rallyBtn) {
      rallyBtn.addEventListener('click', () => {
        if (this.engine.startRallyMode(t.id)) {
          this.els.rallyBanner.hidden = false;
          this.closePopover();
        }
      });
    }

    this.els.popoverBody.querySelector('#btn-sell').addEventListener('click', () => {
      this.engine.sellTower(t.id);
      this.closePopover();
    });
  }

  showFateRoll(waveNum, roll, fate, isReroll = false) {
    this.pendingFate = fate;
    this.els.d20Kicker.textContent = `DALGA ${waveNum} · RÜN ZARI`;
    this.els.d20Title.textContent = isReroll ? 'Zar Yeniden Atılıyor...' : 'Vadi Kaderi Belirleniyor...';
    this.els.d20Badge.textContent = '?';
    this.els.d20FateTitle.textContent = 'Zar Atılıyor';
    this.els.d20FateDesc.textContent = '20 yüzlü rün zarı dönüyor...';
    this.els.btnD20Accept.disabled = true;
    this.els.btnD20Reroll.disabled = true;
    const rCost = this.engine.getFateRerollCost();
    this.els.btnD20Reroll.textContent = `Yeniden At (${rCost})`;
    this.els.d20Modal.hidden = false;

    const targetAngles = window.getD20FaceAngles ? window.getD20FaceAngles(roll) : { rx: 0, ry: 0, rz: 0 };
    const startRx = targetAngles.rx + Math.PI * 3.5;
    const startRy = targetAngles.ry + Math.PI * 4.2;
    const startTime = performance.now();
    const duration = 1150;

    sfx.dice();
    if (this.d20AnimId) cancelAnimationFrame(this.d20AnimId);

    const step = (now) => {
      const p = Math.min(1, (now - startTime) / duration);
      const ease = 1 - Math.pow(1 - p, 3);
      const rx = startRx + (targetAngles.rx - startRx) * ease;
      const ry = startRy + (targetAngles.ry - startRy) * ease;
      const rz = (1 - ease) * 1.4;

      if (window.draw3DD20) {
        window.draw3DD20(
          this.els.d20Canvas,
          rx,
          ry,
          rz,
          p < 0.75 ? '?' : roll,
          p < 1,
          roll === 20 && p === 1,
          roll === 1 && p === 1,
          1.0,
          p === 1 ? 1.08 : 1.0
        );
      }

      if (p < 1) {
        this.d20AnimId = requestAnimationFrame(step);
      } else {
        this.els.d20Title.textContent = fate.kind === 'blessing' ? 'Vadi Lütfu!' : 'Akın Uyarısı!';
        this.els.d20Badge.textContent = String(roll);
        this.els.d20FateTitle.textContent = fate.title;
        this.els.d20FateDesc.textContent = fate.desc;
        this.els.btnD20Accept.disabled = false;
        this.els.btnD20Reroll.disabled = this.engine.fateRerollUsed || this.engine.gold < rCost;
      }
    };
    this.d20AnimId = requestAnimationFrame(step);
  }

  showMerchant(choices, rerollCost) {
    this.els.relicGrid.innerHTML = choices
      .map(
        (r) => `
        <button type="button" class="relic-opt ${r.cursed ? 'cursed' : ''}" data-relic="${r.id}">
          <span class="relic-ico">${r.icon}</span>
          <strong>${r.name}</strong>
          <p>${r.desc}</p>
        </button>
      `
      )
      .join('');

    this.els.btnMerchantReroll.textContent = `Yenile (${rerollCost})`;
    this.els.btnMerchantReroll.disabled = this.engine.gold < rerollCost;
    this.els.merchantModal.hidden = false;

    this.els.relicGrid.querySelectorAll('[data-relic]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.els.merchantModal.hidden = true;
        this.engine.selectRelic(btn.dataset.relic);
      });
    });
  }

  showEndModal(won, stats) {
    this.closePopover();
    this.els.endCrest.innerHTML = won ? ICONS.trophy : ICONS.shield;
    if (won && stats.starsEarned > 0) {
      this.els.endStars.hidden = false;
      this.els.endStars.textContent = `${'★'.repeat(stats.starsEarned)}${'☆'.repeat(3 - stats.starsEarned)}`;
    } else {
      this.els.endStars.hidden = true;
    }
    this.els.endTitle.textContent = won ? `Zafer! ${stats.mapName} Kurtuldu` : 'Nexus Düştü';
    this.els.endSub.textContent = won
      ? 'Hiçlik ordusu Nexus kapılarında ezildi. İstersen Sonsuz Modda devam et!'
      : 'Düşmanlar Nexus’u aştı. Hextech Grimoire ile güçlenip tekrar dene!';
    this.els.endStats.innerHTML = `
      <div class="end-stat"><span>Ulaşılan Dalga</span><strong>${stats.wave}${stats.isEndless ? ' (∞)' : ` / ${stats.totalWaves}`}</strong></div>
      <div class="end-stat"><span>Yok Edilen Düşman</span><strong>${stats.kills}</strong></div>
      <div class="end-stat"><span>Kurulan Kule</span><strong>${stats.towersBuilt}</strong></div>
      <div class="end-stat"><span>Kalan Can</span><strong>${stats.lives}</strong></div>
    `;
    this.els.btnEndless.hidden = !(won && !stats.isEndless);
    this.els.endModal.hidden = false;
  }

  showToast(msg) {
    this.els.toast.textContent = msg;
    this.els.toast.hidden = false;
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.els.toast.hidden = true;
    }, 2800);
  }

  _renderCodex() {
    const towerItems = TOWER_ORDER.map((id) => {
      const t = TOWERS[id];
      const bA = t.branches.a;
      const bB = t.branches.b;
      return `
        <div class="codex-item">
          <img src="${getTowerIconUrl(id)}" alt="${t.name}">
          <div>
            <h4>${t.name} (${t.cost} Altın)</h4>
            <p>${t.role} — ${t.desc}<br><strong>Sv.3:</strong> ${bA.badge} ${bA.name} / ${bB.badge} ${bB.name}</p>
          </div>
        </div>
      `;
    }).join('');

    const comboItems = COMBOS.map(
      (c) => `
      <div class="codex-item">
        <div>
          <h4>${c.icon} ${c.name}</h4>
          <p>${c.desc}</p>
        </div>
      </div>
    `
    ).join('');

    const bossItems = ['boss_alpha', 'boss_drake', 'boss_baron']
      .map((id) => {
        const b = ENEMIES[id];
        return `
          <div class="codex-item">
            <img src="${getEnemyIconUrl(id)}" alt="${b.name}">
            <div>
              <h4>${b.name}</h4>
              <p>${b.desc}</p>
            </div>
          </div>
        `;
      })
      .join('');

    this.els.codexContent.innerHTML = `
      <div>
        <h3 class="codex-section-title">Şampiyon Kahraman</h3>
        <div class="codex-grid">
          <div class="codex-item">
            <img src="${getHeroIconUrl()}" alt="${HERO_DEF.name}">
            <div>
              <h4>${HERO_DEF.name} — ${HERO_DEF.title}</h4>
              <p>2 düşmanı bloklar, savaşarak seviye atlar. <strong>Q</strong> veya sağ tıkla taşı, <strong>E</strong> ile ${HERO_DEF.skill.name} kullan.</p>
            </div>
          </div>
        </div>
      </div>
      <div>
        <h3 class="codex-section-title">Vadi Kuleleri &amp; Sv.3 Evrimleri</h3>
        <div class="codex-grid">${towerItems}</div>
      </div>
      <div>
        <h3 class="codex-section-title">Durum Komboları</h3>
        <div class="codex-grid">${comboItems}</div>
      </div>
      <div>
        <h3 class="codex-section-title">Vadi Boss'ları</h3>
        <div class="codex-grid">${bossItems}</div>
      </div>
    `;
  }
}
