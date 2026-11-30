import { WORLD, RUNES, TOWERS, ENEMIES, JOKER_CARDS, getTowerStats } from './data.js';

export class GameRenderer {
  constructor(canvas, engine) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.engine = engine;
    this.portraits = {};
    this.hoverWorld = null;
    this.previewTowerId = null;
    this.time = 0;

    this._preloadPortraits();
    this.staticMap = this._buildStaticMap();
  }

  rebuildStaticMap() {
    this.staticMap = this._buildStaticMap();
  }

  _preloadPortraits() {
    const urls = new Set();
    for (const t of Object.values(TOWERS)) urls.add(t.portrait);
    for (const e of Object.values(ENEMIES)) {
      if (e.portrait) urls.add(e.portrait);
    }
    for (const url of urls) {
      const img = new Image();
      img.src = url;
      this.portraits[url] = img;
    }
  }

  _buildStaticMap() {
    const off = document.createElement('canvas');
    off.width = WORLD.width;
    off.height = WORLD.height;
    const c = off.getContext('2d');
    const map = this.engine.map;
    const th = map.theme;

    // 1. Biome ground
    const bg = c.createRadialGradient(
      WORLD.width * 0.5,
      WORLD.height * 0.45,
      90,
      WORLD.width * 0.5,
      WORLD.height * 0.5,
      820
    );
    bg.addColorStop(0, th.ground0);
    bg.addColorStop(0.55, th.ground1);
    bg.addColorStop(1, th.ground2);
    c.fillStyle = bg;
    c.fillRect(0, 0, WORLD.width, WORLD.height);

    for (let i = 0; i < 65; i++) {
      const rx = ((i * 197) % 1240) + 20;
      const ry = ((i * 313) % 680) + 20;
      const rr = 26 + (i % 5) * 16;
      const g = c.createRadialGradient(rx, ry, 2, rx, ry, rr);
      g.addColorStop(0, i % 2 === 0 ? th.patchA : th.patchB);
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      c.fillStyle = g;
      c.beginPath();
      c.arc(rx, ry, rr, 0, Math.PI * 2);
      c.fill();
    }

    // 2. Winding cobblestone road
    const drawPathStroke = (width, color) => {
      c.save();
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.lineWidth = width;
      c.strokeStyle = color;
      c.beginPath();
      map.waypoints.forEach((pt, idx) => {
        if (idx === 0) c.moveTo(pt.x, pt.y);
        else c.lineTo(pt.x, pt.y);
      });
      c.stroke();
      c.restore();
    };

    drawPathStroke(WORLD.roadWidth + 18, 'rgba(5, 3, 4, 0.72)');
    drawPathStroke(WORLD.roadWidth + 8, th.roadCurb);
    drawPathStroke(WORLD.roadWidth, th.roadBed);
    drawPathStroke(WORLD.roadWidth - 12, th.roadInner);

    c.save();
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.lineWidth = 2;
    c.setLineDash([10, 18]);
    c.strokeStyle = th.seam;
    c.beginPath();
    map.waypoints.forEach((pt, idx) => {
      if (idx === 0) c.moveTo(pt.x, pt.y);
      else c.lineTo(pt.x, pt.y);
    });
    c.stroke();
    c.restore();

    // 3. Entrance Portal
    const p = map.portal;
    const pg = c.createRadialGradient(p.x, p.y, 4, p.x, p.y, 46);
    pg.addColorStop(0, th.portalGlow);
    pg.addColorStop(0.55, 'rgba(20, 10, 14, 0.35)');
    pg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    c.fillStyle = pg;
    c.beginPath();
    c.arc(p.x, p.y, 46, 0, Math.PI * 2);
    c.fill();

    c.strokeStyle = '#8b6a3b';
    c.lineWidth = 3;
    c.beginPath();
    c.arc(p.x, p.y, 26, -Math.PI * 0.55, Math.PI * 0.55);
    c.stroke();

    // 4. Gothic Sanctuary Gate
    const s = map.sanctuary;
    const sg = c.createRadialGradient(s.x, s.y, 6, s.x, s.y, 58);
    sg.addColorStop(0, 'rgba(244, 211, 130, 0.42)');
    sg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    c.fillStyle = sg;
    c.beginPath();
    c.arc(s.x, s.y, 58, 0, Math.PI * 2);
    c.fill();

    c.fillStyle = '#241b16';
    c.strokeStyle = '#c99a4a';
    c.lineWidth = 2.5;
    c.fillRect(s.x - 18, s.y - 34, 36, 68);
    c.strokeRect(s.x - 18, s.y - 34, 36, 68);
    c.fillStyle = '#e8c374';
    c.font = 'bold 18px Cinzel, Georgia, serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('⚜', s.x, s.y);

    // 5. Biome foliage & stone pillars
    for (const tr of map.trees) {
      c.fillStyle = 'rgba(0, 0, 0, 0.48)';
      c.beginPath();
      c.ellipse(tr.x + 5, tr.y + 8, tr.r * 0.85, tr.r * 0.5, 0, 0, Math.PI * 2);
      c.fill();

      const tg = c.createRadialGradient(tr.x - 6, tr.y - 6, 4, tr.x, tr.y, tr.r);
      tg.addColorStop(0, th.tree0);
      tg.addColorStop(0.7, th.tree1);
      tg.addColorStop(1, th.tree2);
      c.fillStyle = tg;
      c.beginPath();
      c.arc(tr.x, tr.y, tr.r, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = 'rgba(185, 138, 68, 0.28)';
      c.lineWidth = 1.2;
      c.stroke();
    }

    for (const pl of map.pillars) {
      c.fillStyle = '#261f1b';
      c.strokeStyle = '#5e4421';
      c.lineWidth = 1.5;
      c.beginPath();
      c.roundRect(pl.x - 12, pl.y - 14, 24, 28, 4);
      c.fill();
      c.stroke();
    }

    return off;
  }

  render(dt) {
    this.time += dt;
    const ctx = this.ctx;
    const eng = this.engine;
    const th = eng.map.theme;

    ctx.save();
    ctx.clearRect(0, 0, WORLD.width, WORLD.height);
    ctx.translate(eng.shakeOffset.x, eng.shakeOffset.y);

    // 1. Static terrain + road
    ctx.drawImage(this.staticMap, 0, 0);

    // 2. Flickering braziers
    for (const b of eng.map.braziers) {
      const flicker = 0.85 + Math.sin(this.time * 9 + b.x) * 0.15;
      const g = ctx.createRadialGradient(b.x, b.y, 2, b.x, b.y, 38 * flicker);
      g.addColorStop(0, th.brazierGlow);
      g.addColorStop(0.5, 'rgba(214, 72, 34, 0.16)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 38 * flicker, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#1d1612';
      ctx.strokeStyle = '#8b6a3b';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = th.brazierCore;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 3.3 * flicker, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Lingering Poison Clouds
    for (const cl of eng.clouds) {
      const alpha = Math.min(0.42, (cl.life / cl.maxLife) * 0.45);
      ctx.save();
      ctx.fillStyle = `rgba(77, 227, 112, ${alpha})`;
      ctx.strokeStyle = `rgba(110, 245, 140, ${alpha * 1.4})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(cl.x, cl.y, cl.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 4. Oracle aura rings & selected tower range / build ghost preview
    for (const t of eng.towers) {
      if (t.typeId === 'oracle') {
        const stats = getTowerStats(t);
        ctx.save();
        ctx.strokeStyle = 'rgba(242, 184, 87, 0.22)';
        ctx.fillStyle = 'rgba(242, 184, 87, 0.045)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(t.x, t.y, stats.auraRange || 165, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    if (eng.selectedPadId !== null) {
      const pad = eng.pads.find((p) => p.id === eng.selectedPadId);
      if (pad && pad.tower) {
        const rng = eng.getEffectiveTowerRange(pad.tower);
        ctx.save();
        ctx.strokeStyle = 'rgba(232, 195, 116, 0.65)';
        ctx.fillStyle = 'rgba(232, 195, 116, 0.09)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.arc(pad.x, pad.y, rng, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (pad && !pad.tower && this.previewTowerId && TOWERS[this.previewTowerId]) {
        const def = TOWERS[this.previewTowerId];
        const rune = pad.rune ? RUNES[pad.rune] : null;
        const rng = Math.round(def.tiers[0].range * (rune?.rangeMult || 1));
        ctx.save();
        ctx.strokeStyle = 'rgba(110, 200, 245, 0.72)';
        ctx.fillStyle = 'rgba(110, 200, 245, 0.10)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.arc(pad.x, pad.y, rng, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    // Rally range ring when rallying
    if (eng.rallyingTowerId !== null) {
      const rt = eng.towers.find((tw) => tw.id === eng.rallyingTowerId);
      if (rt) {
        const rng = eng.getEffectiveTowerRange(rt);
        ctx.save();
        ctx.strokeStyle = 'rgba(109, 245, 200, 0.75)';
        ctx.fillStyle = 'rgba(109, 245, 200, 0.08)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.arc(rt.x, rt.y, rng, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    // 5. Tower pads (with Runic Pad accents)
    for (const pad of eng.pads) {
      const isSelected = eng.selectedPadId === pad.id;
      const isHovered =
        this.hoverWorld && Math.hypot(this.hoverWorld.x - pad.x, this.hoverWorld.y - pad.y) <= 28;
      this._drawPad(ctx, pad, isSelected, isHovered);
    }

    // 6. Built towers & Rally Flags
    for (const t of eng.towers) {
      this._drawTower(ctx, t);
      if (t.rallyPoint && (eng.selectedPadId === t.padId || eng.rallyingTowerId === t.id)) {
        ctx.save();
        ctx.strokeStyle = 'rgba(109, 245, 200, 0.55)';
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(t.x, t.y);
        ctx.lineTo(t.rallyPoint.x, t.rallyPoint.y);
        ctx.stroke();
        ctx.fillStyle = '#6df5c8';
        ctx.font = 'bold 16px Cinzel, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('⚑', t.rallyPoint.x, t.rallyPoint.y - 10);
        ctx.restore();
      }
    }

    // 7. Skeleton Guards
    for (const g of eng.guards) {
      if (g.hp <= 0) continue;
      this._drawGuard(ctx, g);
    }

    // 8. Enemies
    const sortedEnemies = [...eng.enemies].sort((a, b) => a.y - b.y);
    for (const e of sortedEnemies) {
      this._drawEnemy(ctx, e);
    }

    // 9. Beams & Projectiles
    for (const b of eng.beams) {
      ctx.save();
      ctx.globalAlpha = b.life / b.maxLife;
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();
      ctx.strokeStyle = '#fff5d6';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
    }

    for (const p of eng.projectiles) {
      const col = p.tierStats?.color || p.tower.def.color;
      ctx.save();
      ctx.fillStyle = col;
      ctx.shadowColor = col;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.tower.typeId === 'frost' ? 6 : 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff6dc';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 10. Rings, Particles & Floating Text
    for (const r of eng.rings) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, (r.life / r.maxLife) * 0.75);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (const pt of eng.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life * 2);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    ctx.font = '700 13px Cinzel, Georgia, serif';
    ctx.textAlign = 'center';
    for (const ft of eng.floatingTexts) {
      ctx.globalAlpha = Math.min(1, ft.life * 1.5);
      ctx.fillStyle = '#070508';
      ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.restore();

    // 11. Armed Joker Spell Reticle or Rally Reticle
    if (eng.armedCardId && this.hoverWorld) {
      const card = JOKER_CARDS.find((c) => c.id === eng.armedCardId);
      if (card) {
        ctx.save();
        ctx.strokeStyle = '#fae2a8';
        ctx.fillStyle = 'rgba(216, 57, 69, 0.16)';
        ctx.lineWidth = 2;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.arc(this.hoverWorld.x, this.hoverWorld.y, card.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    } else if (eng.rallyingTowerId && this.hoverWorld) {
      ctx.save();
      ctx.fillStyle = '#6df5c8';
      ctx.font = 'bold 20px Cinzel, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('⚑', this.hoverWorld.x, this.hoverWorld.y - 6);
      ctx.restore();
    }

    ctx.restore();
  }

  _drawPad(ctx, pad, isSelected, isHovered) {
    const rune = pad.rune ? RUNES[pad.rune] : null;
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.ellipse(pad.x, pad.y + 4, 27, 21, 0, 0, Math.PI * 2);
    ctx.fill();

    if (rune) {
      ctx.strokeStyle = rune.color;
      ctx.globalAlpha = pad.tower ? 0.5 : 0.72;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(pad.x, pad.y, 28, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    ctx.fillStyle = pad.tower ? '#1b1410' : isHovered ? '#2f231a' : '#221a14';
    ctx.strokeStyle = isSelected ? '#fae2a8' : isHovered ? '#e8c374' : rune ? rune.color : '#7b5b2e';
    ctx.lineWidth = isSelected ? 2.6 : 1.6;
    ctx.beginPath();
    ctx.arc(pad.x, pad.y, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (!pad.tower) {
      if (rune) {
        ctx.fillStyle = rune.color;
        ctx.font = 'bold 14px Cinzel, Georgia, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(rune.icon, pad.x, pad.y);
      } else {
        ctx.strokeStyle = 'rgba(232, 195, 116, 0.45)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(pad.x - 7, pad.y);
        ctx.lineTo(pad.x + 7, pad.y);
        ctx.moveTo(pad.x, pad.y - 7);
        ctx.lineTo(pad.x, pad.y + 7);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  _drawTower(ctx, t) {
    ctx.save();
    const yOff = -t.recoil * 3;
    const stats = getTowerStats(t);
    const branchColor = t.tier === 2 && stats.color ? stats.color : null;

    if (t.hasteTimer > 0) {
      ctx.strokeStyle = 'rgba(250, 226, 168, 0.75)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(t.x, t.y + yOff, 27 + Math.sin(this.time * 10) * 2, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (branchColor) {
      ctx.strokeStyle = branchColor;
      ctx.globalAlpha = 0.6;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(t.x, t.y + yOff, 25, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    const r = 21;
    const img = this.portraits[t.def.portrait];
    ctx.save();
    ctx.beginPath();
    ctx.arc(t.x, t.y + yOff, r, 0, Math.PI * 2);
    ctx.clip();
    if (img && img.complete && img.naturalWidth > 0) {
      ctx.drawImage(img, t.x - r, t.y + yOff - r, r * 2, r * 2);
    } else {
      ctx.fillStyle = t.def.color;
      ctx.fillRect(t.x - r, t.y + yOff - r, r * 2, r * 2);
    }
    ctx.restore();

    ctx.strokeStyle = branchColor || (t.tier === 1 ? '#e8c374' : '#b98a44');
    ctx.lineWidth = t.tier === 2 ? 3 : 2.5;
    ctx.beginPath();
    ctx.arc(t.x, t.y + yOff, r, 0, Math.PI * 2);
    ctx.stroke();

    // Tier-3 branch emblem badge
    if (t.tier === 2 && stats.badge) {
      ctx.fillStyle = '#0c0907';
      ctx.strokeStyle = branchColor || '#fae2a8';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(t.x + 15, t.y - 15 + yOff, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fae2a8';
      ctx.font = '10px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(stats.badge, t.x + 15, t.y - 14.5 + yOff);
    }

    // Tier pips
    for (let i = 0; i <= t.tier; i++) {
      const px = t.x - t.tier * 4 + i * 8;
      const py = t.y + 24;
      ctx.fillStyle = branchColor || '#fae2a8';
      ctx.strokeStyle = '#0c0907';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(px, py, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }

  _drawGuard(ctx, g) {
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.ellipse(g.x, g.y + 8, 9, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#1b2622';
    ctx.strokeStyle = '#6df5c8';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(g.x, g.y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#e8dcc4';
    ctx.font = '10px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🛡', g.x, g.y + 0.5);

    const ratio = Math.max(0, g.hp / g.maxHp);
    ctx.fillStyle = 'rgba(0,0,0,0.8)';
    ctx.fillRect(g.x - 10, g.y - 14, 20, 3);
    ctx.fillStyle = '#6df5c8';
    ctx.fillRect(g.x - 10, g.y - 14, 20 * ratio, 3);
    ctx.restore();
  }

  _drawEnemy(ctx, e) {
    ctx.save();
    const r = e.def.radius;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.ellipse(e.x, e.y + r * 0.72, r * 0.85, r * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();

    if (e.def.boss && e.def.portrait) {
      const img = this.portraits[e.def.portrait];
      ctx.save();
      ctx.beginPath();
      ctx.arc(e.x, e.y, r, 0, Math.PI * 2);
      ctx.clip();
      if (img && img.complete && img.naturalWidth > 0) {
        ctx.drawImage(img, e.x - r, e.y - r, r * 2, r * 2);
      } else {
        ctx.fillStyle = e.def.color;
        ctx.fillRect(e.x - r, e.y - r, r * 2, r * 2);
      }
      ctx.restore();
      ctx.strokeStyle = e.hitFlash > 0 ? '#ffffff' : '#d83945';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(e.x, e.y, r, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.fillStyle = e.hitFlash > 0 ? '#ffffff' : e.def.color;
      ctx.strokeStyle = e.def.armor >= 0.30 ? '#a8b5cc' : '#0c0907';
      ctx.lineWidth = e.def.armor >= 0.30 ? 2.4 : 1.8;
      ctx.beginPath();
      ctx.arc(e.x, e.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Status rims
    if (e.freezeTimer > 0) {
      ctx.strokeStyle = '#8ce3ff';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(e.x, e.y, r + 3, 0, Math.PI * 2);
      ctx.stroke();
    } else if (e.slowTimer > 0) {
      ctx.strokeStyle = 'rgba(110, 200, 245, 0.75)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(e.x, e.y, r + 2, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (e.poisonTimer > 0) {
      ctx.fillStyle = '#5ec962';
      ctx.beginPath();
      ctx.arc(e.x + r * 0.65, e.y - r * 0.65, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    if (e.shredTimer > 0) {
      ctx.fillStyle = '#c58af9';
      ctx.beginPath();
      ctx.arc(e.x - r * 0.65, e.y - r * 0.65, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    if (e.soulMarkTimer > 0) {
      ctx.fillStyle = '#4de3b0';
      ctx.beginPath();
      ctx.arc(e.x, e.y + r * 0.68, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    if (e.bleedTimer > 0) {
      ctx.fillStyle = '#ff4757';
      ctx.beginPath();
      ctx.arc(e.x + r * 0.75, e.y, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Health bar
    const bw = e.def.boss ? 46 : 26;
    const bh = e.def.boss ? 5 : 3.5;
    const bx = e.x - bw / 2;
    const by = e.y - r - 9;
    const ratio = Math.max(0, e.hp / e.maxHp);
    ctx.fillStyle = 'rgba(7, 5, 8, 0.85)';
    ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
    ctx.fillStyle = e.def.boss ? '#e63946' : ratio > 0.45 ? '#59c96c' : '#e05246';
    ctx.fillRect(bx, by, bw * ratio, bh);

    ctx.restore();
  }
}
