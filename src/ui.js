import { TOWERS, TOWER_ORDER, ENEMIES, JOKER_CARDS, WORLD } from './data.js';
import { sfx } from './audio.js';

export class GameUI {
  constructor(engine, renderer) {
    this.engine = engine;
    this.renderer = renderer;
    this.difficulty = 'normal';
    this.pendingFate = null;
    this.d20AnimId = null;
    this.toastTimer = null;

    this.els = {
      titleScreen: document.getElementById('title-screen'),
      app: document.getElementById('app'),
      stageWrap: document.getElementById('stage-wrap'),
      canvas: document.getElementById('game-canvas'),
      toast: document.getElementById('toast-banner'),
      hudLives: document.getElementById('hud-lives'),
      hudGold: document.getElementById('hud-gold'),
      hudMana: document.getElementById('hud-mana'),
      hudWave: document.getElementById('hud-wave'),
      fatePill: document.getElementById('fate-pill'),
      fateNum: document.getElementById('fate-num'),
      fateName: document.getElementById('fate-name'),
      btnSpeed: document.getElementById('btn-speed'),
      btnPause: document.getElementById('btn-pause'),
      btnMute: document.getElementById('btn-mute'),
      btnCodex: document.getElementById('btn-codex'),
      btnMenu: document.getElementById('btn-menu'),
      popover: document.getElementById('tower-popover'),
      popoverBody: document.getElementById('popover-body'),
      jokerBar: document.getElementById('joker-bar'),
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
      btnD20Accept: document.getElementById('btn-d20-accept'),
      codexModal: document.getElementById('codex-modal'),
      codexContent: document.getElementById('codex-content'),
      btnCodexClose: document.getElementById('btn-codex-close'),
      endModal: document.getElementById('end-modal'),
      endCrest: document.getElementById('end-crest'),
      endTitle: document.getElementById('end-title'),
      endSub: document.getElementById('end-subtitle'),
      endStats: document.getElementById('end-stats'),
      btnRetry: document.getElementById('btn-retry'),
      btnEndMenu: document.getElementById('btn-end-menu'),
    };

    this._bindEvents();
    this._renderJokerBar();
    this._renderCodex();
  }

  _bindEvents() {
    // Difficulty selection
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
      this.closePopover();
      this.engine.startGame(this.difficulty);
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
      this.els.btnMute.textContent = muted ? '🔇' : '🔊';
      this.els.btnMute.classList.toggle('active', muted);
    });

    this.els.btnMenu.addEventListener('click', () => {
      sfx.click();
      this.closePopover();
      this.els.endModal.hidden = true;
      this.els.app.hidden = true;
      this.els.titleScreen.hidden = false;
      this.engine.reset(this.difficulty);
    });

    this.els.btnWave.addEventListener('click', () => {
      sfx.unlock();
      this.closePopover();
      this.engine.callNextWave();
    });

    this.els.fatePill.addEventListener('click', () => {
      const f = this.engine.activeFate;
      if (f) this.showToast(`${f.title}: ${f.desc}`);
      else this.showToast('Kader Zarı her 3 dalgada bir (3, 6, 9, 12, 15) atılır.');
    });

    this.els.btnD20Accept.addEventListener('click', () => {
      sfx.click();
      this.els.d20Modal.hidden = true;
      if (this.d20AnimId) cancelAnimationFrame(this.d20AnimId);
      const fate = this.pendingFate;
      this.pendingFate = null;
      this.engine.acceptFateAndStart(fate);
    });

    this.els.btnRetry.addEventListener('click', () => {
      sfx.click();
      this.els.endModal.hidden = true;
      this.closePopover();
      this.engine.startGame(this.difficulty);
    });

    this.els.btnEndMenu.addEventListener('click', () => {
      sfx.click();
      this.els.endModal.hidden = true;
      this.els.app.hidden = true;
      this.els.titleScreen.hidden = false;
      this.engine.reset(this.difficulty);
    });

    // Keyboard shortcuts
    window.addEventListener('keydown', (e) => {
      if (this.els.app.hidden) return;
      if (e.key === 'Escape') {
        this.engine.armedCardId = null;
        this.closePopover();
        this.els.codexModal.hidden = true;
        this._refreshJokerBar();
      } else if (e.key === ' ' && this.els.d20Modal.hidden && this.els.codexModal.hidden) {
        e.preventDefault();
        this.engine.togglePause();
      } else if (e.key.toLowerCase() === 'f') {
        this.engine.toggleSpeed();
      } else if (['1', '2', '3', '4'].includes(e.key)) {
        const card = JOKER_CARDS[Number(e.key) - 1];
        if (card) {
          this.engine.armJokerCard(card.id);
          this._refreshJokerBar();
        }
      }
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
        <span class="joker-icon">${card.icon}</span>
        <span class="joker-meta">
          <strong>${card.name}</strong>
          <span class="joker-sub">◈ ${card.cost} Mana</span>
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
      const cd = Math.ceil(cds[id] || 0);
      const sub = btn.querySelector('.joker-sub');
      const isArmed = this.engine.armedCardId === id;
      btn.classList.toggle('armed', isArmed);
      btn.disabled = cd > 0 || mana < card.cost || this.engine.phase !== 'playing';
      sub.textContent = cd > 0 ? `Bekleme: ${cd}s` : `◈ ${card.cost} Mana`;
    });
  }

  updateHud(hud) {
    this.els.hudLives.textContent = hud.lives;
    this.els.hudGold.textContent = hud.gold;
    this.els.hudMana.textContent = `${hud.mana}/${hud.maxMana}`;
    this.els.hudWave.textContent = `${hud.wave} / ${hud.totalWaves}`;

    if (hud.activeFate) {
      this.els.fateNum.textContent = `D20: ${hud.activeFate.roll}`;
      this.els.fateName.textContent = hud.activeFate.title;
      this.els.fatePill.className = `fate-pill ${hud.activeFate.kind}`;
    } else {
      this.els.fateNum.textContent = 'D20';
      this.els.fateName.textContent = 'Kader Dengede';
      this.els.fatePill.className = 'fate-pill';
    }

    this._refreshJokerBar();
    // Also refresh open popover affordability if visible
    if (!this.els.popover.hidden && this.engine.selectedPadId !== null) {
      this._renderPopoverContent(this.engine.selectedPadId);
    }
  }

  updateWaveState(ws) {
    this.els.btnSpeed.textContent = `${ws.speed}×`;
    this.els.btnSpeed.classList.toggle('active', ws.speed === 2);
    this.els.btnPause.textContent = ws.phase === 'paused' ? '▶' : '⏸';
    this.els.btnPause.classList.toggle('active', ws.phase === 'paused');

    if (ws.wave >= ws.totalWaves && !ws.waveActive) {
      this.els.waveBtnLabel.textContent = 'Son Dalga';
      this.els.waveBtnSub.textContent = 'Tamamlandı';
      this.els.btnWave.disabled = true;
      this.els.btnWave.classList.remove('ready-pulse');
    } else if (ws.canCallNext) {
      const nextW = ws.wave + 1;
      const early = ws.waveActive;
      this.els.waveBtnLabel.textContent = early ? `Dalga ${nextW} Erken Çağır` : `Dalga ${nextW} Başlat`;
      this.els.waveBtnSub.textContent = early ? `+${15 + ws.wave * 2} Bonus Altın` : 'Saldırıya Hazır';
      this.els.btnWave.disabled = false;
      this.els.btnWave.classList.add('ready-pulse');
    } else {
      this.els.waveBtnLabel.textContent = `Dalga ${ws.wave} Sürüyor`;
      this.els.waveBtnSub.textContent = 'Savaş Devam Ediyor';
      this.els.btnWave.disabled = true;
      this.els.btnWave.classList.remove('ready-pulse');
    }
    this._refreshJokerBar();
  }

  openPadPopover(padId, clientX, clientY) {
    this.engine.selectedPadId = padId;
    this._renderPopoverContent(padId);
    this.els.popover.hidden = false;

    // Position smartly on desktop inside #stage-wrap
    if (window.innerWidth > 768) {
      const stageRect = this.els.stageWrap.getBoundingClientRect();
      const popW = 316;
      const popH = this.els.popover.offsetHeight || 290;
      let left = clientX - stageRect.left + 20;
      let top = clientY - stageRect.top - popH / 2;
      if (left + popW > stageRect.width - 10) left = clientX - stageRect.left - popW - 20;
      left = Math.max(10, Math.min(left, stageRect.width - popW - 10));
      top = Math.max(10, Math.min(top, stageRect.height - popH - 10));
      this.els.popover.style.left = `${left}px`;
      this.els.popover.style.top = `${top}px`;
    }
  }

  closePopover() {
    this.engine.selectedPadId = null;
    this.els.popover.hidden = true;
  }

  _renderPopoverContent(padId) {
    const pad = this.engine.pads.find((p) => p.id === padId);
    if (!pad) return;

    if (!pad.tower) {
      const optsHtml = TOWER_ORDER.map((tid) => {
        const t = TOWERS[tid];
        const canAfford = this.engine.gold >= t.cost;
        return `
          <button type="button" class="build-opt" data-build="${t.id}" ${canAfford ? '' : 'disabled'}>
            <img src="${t.portrait}" alt="${t.name}">
            <span class="build-opt-info">
              <strong>${t.name}</strong>
              <span>✦ ${t.cost} Altın</span>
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

    // Upgrade / Target / Sell UI
    const t = pad.tower;
    const stats = t.def.tiers[t.tier];
    const nextCost = t.tier < 2 ? t.def.upgrades[t.tier] : null;
    const sellVal = Math.round(t.totalSpent * 0.7);

    this.els.popoverBody.innerHTML = `
      <div class="pop-head">
        <h3>${t.def.name} (Sv. ${t.tier + 1})</h3>
        <button type="button" class="pop-close" id="pop-close-btn">✕</button>
      </div>
      <div class="upgrade-summary">
        <img src="${t.def.portrait}" alt="${t.def.name}">
        <div class="upgrade-stats">
          <div>Hasar: <strong>${stats.damage}</strong> · Menzil: <strong>${stats.range}</strong></div>
          <div>Hız: <strong>${stats.rate.toFixed(2)}/sn</strong></div>
          <div>${t.def.desc}</div>
        </div>
      </div>
      <div class="target-row">
        <span>Hedef:</span>
        <button type="button" class="tgt-btn ${t.targetMode === 'first' ? 'active' : ''}" data-tgt="first">İlk</button>
        <button type="button" class="tgt-btn ${t.targetMode === 'strong' ? 'active' : ''}" data-tgt="strong">Güçlü</button>
        <button type="button" class="tgt-btn ${t.targetMode === 'close' ? 'active' : ''}" data-tgt="close">Yakın</button>
      </div>
      <div class="pop-actions">
        ${
          nextCost !== null
            ? `<button type="button" class="wax-cta" id="btn-upg" ${this.engine.gold >= nextCost ? '' : 'disabled'}>Yükselt (✦ ${nextCost})</button>`
            : `<button type="button" class="wax-cta" disabled>Maksimum Seviye</button>`
        }
        <button type="button" class="iron-btn" id="btn-sell">Sat (+${sellVal})</button>
      </div>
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
        if (this.engine.upgradeTower(t.id)) {
          this._renderPopoverContent(padId);
        }
      });
    }
    this.els.popoverBody.querySelector('#btn-sell').addEventListener('click', () => {
      this.engine.sellTower(t.id);
      this.closePopover();
    });
  }

  showFateRoll(waveNum, roll, fate) {
    this.pendingFate = fate;
    this.els.d20Kicker.textContent = `DALGA ${waveNum} · KADER ZARI`;
    this.els.d20Title.textContent = 'Kaderin Mühürleniyor...';
    this.els.d20Badge.textContent = '?';
    this.els.d20FateTitle.textContent = 'Zar Atılıyor';
    this.els.d20FateDesc.textContent = '20 yüzlü kader zarı dönüyor...';
    this.els.btnD20Accept.disabled = true;
    this.els.d20Modal.hidden = false;

    const targetAngles = window.getD20FaceAngles ? window.getD20FaceAngles(roll) : { rx: 0, ry: 0, rz: 0 };
    const startRx = targetAngles.rx + Math.PI * 3.5;
    const startRy = targetAngles.ry + Math.PI * 4.2;
    const startTime = performance.now();
    const duration = 1250;

    sfx.dice();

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
        this.els.d20Title.textContent = fate.kind === 'blessing' ? 'Lütuf Mühürlendi!' : 'Lanet Uyandı!';
        this.els.d20Badge.textContent = String(roll);
        this.els.d20FateTitle.textContent = fate.title;
        this.els.d20FateDesc.textContent = fate.desc;
        this.els.btnD20Accept.disabled = false;
      }
    };
    this.d20AnimId = requestAnimationFrame(step);
  }

  showEndModal(won, stats) {
    this.closePopover();
    this.els.endCrest.src = won ? 'assets/ui/end_win_crest.png' : 'assets/ui/end_lose_crest.png';
    this.els.endTitle.textContent = won ? 'Zafer! Vadi Kurtuldu' : 'Sığınak Düştü';
    this.els.endSub.textContent = won
      ? 'Lanetli Kral ve ordusu Kızıl Vadi kapılarında ezildi.'
      : 'Karanlık ordular sığınağı aştı. Tekrar dene!';
    this.els.endStats.innerHTML = `
      <div class="end-stat"><span>Ulaşılan Dalga</span><strong>${stats.wave} / ${stats.totalWaves}</strong></div>
      <div class="end-stat"><span>Yok Edilen Düşman</span><strong>${stats.kills}</strong></div>
      <div class="end-stat"><span>Kurulan Kule</span><strong>${stats.towersBuilt}</strong></div>
      <div class="end-stat"><span>Kalan Can</span><strong>${stats.lives}</strong></div>
    `;
    this.els.endModal.hidden = false;
  }

  showToast(msg) {
    this.els.toast.textContent = msg;
    this.els.toast.hidden = false;
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.els.toast.hidden = true;
    }, 2600);
  }

  _renderCodex() {
    const towerItems = TOWER_ORDER.map((id) => {
      const t = TOWERS[id];
      return `
        <div class="codex-item">
          <img src="${t.portrait}" alt="${t.name}">
          <div>
            <h4>${t.name} (✦ ${t.cost})</h4>
            <p>${t.role} — ${t.desc}</p>
          </div>
        </div>
      `;
    }).join('');

    const bossItems = ['boss_werewolf', 'boss_vampire', 'boss_cursed_king']
      .map((id) => {
        const b = ENEMIES[id];
        return `
          <div class="codex-item">
            <img src="${b.portrait}" alt="${b.name}">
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
        <h3 class="codex-section-title">Kahraman Kuleleri</h3>
        <div class="codex-grid">${towerItems}</div>
      </div>
      <div>
        <h3 class="codex-section-title">Dalga Boss'ları</h3>
        <div class="codex-grid">${bossItems}</div>
      </div>
      <div>
        <h3 class="codex-section-title">Kısayollar &amp; D20 Kaderi</h3>
        <p style="margin:0;color:var(--vellum);font-size:0.9rem;">
          Her 3 dalgada bir (3, 6, 9, 12, 15) <strong>D20 Kader Zarı</strong> atılır.
          Masaüstü kısayolları: <strong>1-4</strong> Joker Büyüsü, <strong>Boşluk</strong> Duraklat, <strong>F</strong> Hız (1×/2×).
        </p>
      </div>
    `;
  }
}
