import { WORLD, MAPS, RUNES, TOWERS, JOKER_CARDS, getTowerStats } from './data.js';
import { drawTowerSprite, drawGuardSprite, drawEnemySprite, drawHeroSprite } from './sprites.js';

export class GameRenderer {
  constructor(canvas, engine) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.engine = engine;
    this.hoverWorld = null;
    this.previewTowerId = null;
    this.time = 0;

    this.bgImages = {};
    for (const [id, m] of Object.entries(MAPS)) {
      if (m.bgImage) {
        const img = new Image();
        img.src = m.bgImage;
        this.bgImages[id] = img;
      }
    }

    this.motes = Array.from({ length: 40 }, (_, i) => ({
      x: (i * 173) % WORLD.width,
      y: (i * 251) % WORLD.height,
      r: 1.4 + (i % 3) * 0.85,
      vx: 7 + (i % 5) * 3.5,
      vy: -6 + (i % 3) * 2.5,
      phase: i * 0.7,
    }));

    this.staticMap = this._buildStaticFallback();
  }

  rebuildStaticMap() {
    this.staticMap = this._buildStaticFallback();
  }

  _traceSmoothCurve(c, pts) {
    if (!pts || pts.length < 2) return;
    c.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i].x + pts[i + 1].x) * 0.5;
      const my = (pts[i].y + pts[i + 1].y) * 0.5;
      c.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
    }
    c.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
  }

  _buildStaticFallback() {
    const off = document.createElement('canvas');
    off.width = WORLD.width;
    off.height = WORLD.height;
    const c = off.getContext('2d');
    const map = this.engine.map;
    const th = map.theme;

    const bg = c.createRadialGradient(WORLD.width * 0.45, WORLD.height * 0.42, 60, WORLD.width * 0.5, WORLD.height * 0.5, 880);
    bg.addColorStop(0, th.ground0);
    bg.addColorStop(0.6, th.ground1);
    bg.addColorStop(1, th.ground2);
    c.fillStyle = bg;
    c.fillRect(0, 0, WORLD.width, WORLD.height);

    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.lineWidth = WORLD.roadWidth;
    c.strokeStyle = th.roadBed;
    c.beginPath();
    map.waypoints.forEach((pt, idx) => (idx === 0 ? c.moveTo(pt.x, pt.y) : c.lineTo(pt.x, pt.y)));
    c.stroke();
    return off;
  }

  _drawRiverShimmer(ctx) {
    const map = this.engine.map;
    if (!map.river || map.river.length < 2) return;
    const isLava = map.id === 'crimson_canyon';

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    this._traceSmoothCurve(ctx, map.river);

    if (isLava) {
      ctx.strokeStyle = `rgba(255, 165, 58, ${0.14 + Math.sin(this.time * 3) * 0.06})`;
      ctx.lineWidth = 26;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 224, 120, 0.35)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([12, 28]);
      ctx.lineDashOffset = -this.time * 22;
      ctx.stroke();
    } else {
      ctx.strokeStyle = 'rgba(180, 245, 255, 0.14)';
      ctx.lineWidth = 22;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(235, 252, 255, 0.45)';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([14, 28]);
      ctx.lineDashOffset = -this.time * 38;
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawPortalAndNexus(ctx) {
    const map = this.engine.map;
    const th = map.theme;

    // 1. Sculpted 2.5D Void Portal Archway
    const p = map.portal;
    ctx.save();
    const pg = ctx.createRadialGradient(p.x + 8, p.y, 4, p.x + 8, p.y, 54);
    pg.addColorStop(0, th.portalGlow);
    pg.addColorStop(0.55, 'rgba(35, 12, 58, 0.45)');
    pg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.arc(p.x + 8, p.y, 54, 0, Math.PI * 2);
    ctx.fill();

    // Stone archway frame
    ctx.fillStyle = '#38414f';
    ctx.strokeStyle = '#10141c';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(p.x + 6, p.y - 4, 28, -Math.PI * 0.65, Math.PI * 0.65);
    ctx.lineTo(p.x + 6, p.y + 18);
    ctx.arc(p.x + 6, p.y - 4, 19, Math.PI * 0.65, -Math.PI * 0.65, true);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Swirling inner vortex
    ctx.save();
    ctx.translate(p.x + 8, p.y - 2);
    ctx.rotate(this.time * 1.8);
    ctx.strokeStyle = '#d98aff';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([10, 7]);
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.rotate(-this.time * 3.1);
    ctx.strokeStyle = '#0ac8b9';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.restore();

    // 2. Grand 2.5D Hextech Nexus Citadel
    const s = map.sanctuary;
    ctx.save();
    const sg = ctx.createRadialGradient(s.x, s.y, 8, s.x, s.y, 76);
    sg.addColorStop(0, 'rgba(44, 230, 255, 0.48)');
    sg.addColorStop(0.55, 'rgba(10, 120, 160, 0.22)');
    sg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 76, 0, Math.PI * 2);
    ctx.fill();

    // Ground shadow + carved octagonal stone dais
    ctx.fillStyle = 'rgba(4, 10, 16, 0.5)';
    ctx.beginPath();
    ctx.ellipse(s.x + 2, s.y + 14, 38, 25, 0, 0, Math.PI * 2);
    ctx.fill();

    const daisG = ctx.createLinearGradient(s.x, s.y - 12, s.x, s.y + 28);
    daisG.addColorStop(0, '#4f6275');
    daisG.addColorStop(1, '#232f3d');
    ctx.fillStyle = daisG;
    ctx.strokeStyle = '#c89b3c';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(s.x, s.y + 8, 34, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Rotating arcane floor circle
    ctx.save();
    ctx.translate(s.x, s.y + 8);
    ctx.rotate(-this.time * 0.9);
    ctx.strokeStyle = th.nexusColor;
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.ellipse(0, 0, 24, 15, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // 4 Golden Hextech Pylons
    for (const [px, py] of [[-24, 2], [24, 2], [-18, 16], [18, 16]]) {
      ctx.fillStyle = '#c89b3c';
      ctx.strokeStyle = '#10161e';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(s.x + px - 3.5, s.y + py - 14, 7, 16, 2);
      ctx.fill();
      ctx.stroke();
    }

    // Faceted Levitating Luminous Nexus Crystal
    const bob = Math.sin(this.time * 3) * 4.5;
    ctx.save();
    ctx.shadowColor = th.nexusColor;
    ctx.shadowBlur = 20;
    const cg = ctx.createLinearGradient(s.x - 14, s.y - 42 + bob, s.x + 14, s.y + 12 + bob);
    cg.addColorStop(0, '#ffffff');
    cg.addColorStop(0.35, th.nexusColor);
    cg.addColorStop(1, '#0b688a');
    ctx.fillStyle = cg;
    ctx.strokeStyle = '#e6fbff';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y - 42 + bob);
    ctx.lineTo(s.x + 15, s.y - 14 + bob);
    ctx.lineTo(s.x, s.y + 12 + bob);
    ctx.lineTo(s.x - 15, s.y - 14 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Crystal facet highlight
    ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
    ctx.beginPath();
    ctx.moveTo(s.x, s.y - 40 + bob);
    ctx.lineTo(s.x - 12, s.y - 14 + bob);
    ctx.lineTo(s.x, s.y - 12 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.restore();
  }

  _drawPortalWaveCrest(ctx) {
    const eng = this.engine;
    if (!eng.canCallNextWave()) return;
    const pos = eng.getPortalWaveCrestPos();
    const isHov = this.hoverWorld && Math.hypot(this.hoverWorld.x - pos.x, this.hoverWorld.y - pos.y) <= 26;
    const pulse = 1 + Math.sin(this.time * 5) * 0.08;

    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.scale(isHov ? 1.12 : pulse, isHov ? 1.12 : pulse);

    ctx.shadowColor = '#e04856';
    ctx.shadowBlur = isHov ? 18 : 11;
    const g = ctx.createLinearGradient(0, -18, 0, 18);
    g.addColorStop(0, '#c83444');
    g.addColorStop(1, '#6e101c');
    ctx.fillStyle = g;
    ctx.strokeStyle = '#f0d796';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.fillStyle = '#f0e6d2';
    ctx.font = '800 11px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`D${eng.wave + 1}`, 0, 0.5);
    ctx.restore();
  }

  render(dt) {
    this.time += dt;
    const ctx = this.ctx;
    const eng = this.engine;
    const th = eng.map.theme;

    ctx.save();
    ctx.clearRect(0, 0, WORLD.width, WORLD.height);
    ctx.translate(eng.shakeOffset.x, eng.shakeOffset.y);

    // 1. Hand-Painted 1280x720 World Artwork (with procedural fallback while loading)
    const bgImg = this.bgImages[eng.mapId];
    if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
      ctx.drawImage(bgImg, 0, 0, WORLD.width, WORLD.height);
    } else {
      ctx.drawImage(this.staticMap, 0, 0);
    }

    // 2. Soft Drifting Cloud Shadow Band (subtle living depth)
    ctx.save();
    const cloudX = ((this.time * 18) % (WORLD.width + 500)) - 350;
    const cg = ctx.createLinearGradient(cloudX, 0, cloudX + 340, 280);
    cg.addColorStop(0, 'rgba(8, 18, 24, 0)');
    cg.addColorStop(0.5, 'rgba(8, 18, 24, 0.09)');
    cg.addColorStop(1, 'rgba(8, 18, 24, 0)');
    ctx.fillStyle = cg;
    ctx.fillRect(0, 0, WORLD.width, WORLD.height);
    ctx.restore();

    // 3. Translucent River Shimmer + Sculpted Portal & Nexus
    this._drawRiverShimmer(ctx);
    this._drawPortalAndNexus(ctx);

    // 4. Scorch Craters & Plasma Burn Zones
    for (const cr of eng.craters) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.55, (cr.life / cr.maxLife) * 0.6);
      ctx.fillStyle = '#18120e';
      ctx.beginPath();
      ctx.ellipse(cr.x, cr.y, cr.r, cr.r * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (const cl of eng.clouds) {
      const alpha = Math.min(0.42, (cl.life / cl.maxLife) * 0.45);
      ctx.save();
      ctx.fillStyle = `rgba(255, 118, 48, ${alpha})`;
      ctx.strokeStyle = `rgba(255, 195, 92, ${alpha * 1.4})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cl.x, cl.y, cl.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 5. Shrine Aura Rings & Selected / Preview Range Rings
    for (const t of eng.towers) {
      if (t.typeId === 'shrine') {
        const stats = getTowerStats(t);
        ctx.save();
        ctx.strokeStyle = 'rgba(240, 199, 94, 0.25)';
        ctx.fillStyle = 'rgba(240, 199, 94, 0.05)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(t.x, t.y, stats.auraRange || 170, 0, Math.PI * 2);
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
        ctx.strokeStyle = 'rgba(240, 230, 210, 0.72)';
        ctx.fillStyle = 'rgba(240, 230, 210, 0.09)';
        ctx.lineWidth = 1.7;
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
        ctx.strokeStyle = 'rgba(10, 200, 185, 0.85)';
        ctx.fillStyle = 'rgba(10, 200, 185, 0.13)';
        ctx.lineWidth = 1.9;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.arc(pad.x, pad.y, rng, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.globalAlpha = 0.7;
        drawTowerSprite(ctx, { x: pad.x, y: pad.y, typeId: this.previewTowerId, def, tier: 0 }, this.time);
        ctx.restore();
      }
    }

    if (eng.rallyingTowerId !== null) {
      const rt = eng.towers.find((tw) => tw.id === eng.rallyingTowerId);
      if (rt) {
        const rng = eng.getEffectiveTowerRange(rt);
        ctx.save();
        ctx.strokeStyle = 'rgba(10, 200, 185, 0.8)';
        ctx.fillStyle = 'rgba(10, 200, 185, 0.09)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.arc(rt.x, rt.y, rng, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    // 6. Sculpted Carved Stone Build Pedestals
    for (const pad of eng.pads) {
      const isSelected = eng.selectedPadId === pad.id;
      const isHovered =
        this.hoverWorld && Math.hypot(this.hoverWorld.x - pad.x, this.hoverWorld.y - pad.y) <= 28;
      this._drawPad(ctx, pad, isSelected, isHovered);
    }

    // 7. Depth-Sorted Towers, Guards, Champion Hero & Enemies
    const drawables = [];
    for (const t of eng.towers) drawables.push({ kind: 'tower', y: t.y, obj: t });
    for (const g of eng.guards) if (g.hp > 0) drawables.push({ kind: 'guard', y: g.y, obj: g });
    if (eng.hero) drawables.push({ kind: 'hero', y: eng.hero.y, obj: eng.hero });
    for (const e of eng.enemies) drawables.push({ kind: 'enemy', y: e.y, obj: e });
    drawables.sort((a, b) => a.y - b.y);

    for (const d of drawables) {
      if (d.kind === 'tower') drawTowerSprite(ctx, d.obj, this.time);
      else if (d.kind === 'guard') drawGuardSprite(ctx, d.obj, this.time);
      else if (d.kind === 'hero') drawHeroSprite(ctx, d.obj, this.time, eng.heroCommandMode);
      else drawEnemySprite(ctx, d.obj, this.time);
    }

    for (const t of eng.towers) {
      if (t.rallyPoint && (eng.selectedPadId === t.padId || eng.rallyingTowerId === t.id)) {
        ctx.save();
        ctx.strokeStyle = 'rgba(10, 200, 185, 0.7)';
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(t.x, t.y);
        ctx.lineTo(t.rallyPoint.x, t.rallyPoint.y);
        ctx.stroke();
        ctx.fillStyle = '#0ac8b9';
        ctx.font = 'bold 18px Outfit, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('⚑', t.rallyPoint.x, t.rallyPoint.y - 10);
        ctx.restore();
      }
    }

    // 8. Beams, Chain Lightnings & Projectiles
    for (const b of eng.beams) {
      ctx.save();
      ctx.globalAlpha = b.life / b.maxLife;
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();
      ctx.strokeStyle = '#fff9e6';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();
    }

    for (const l of eng.lightnings) {
      ctx.save();
      ctx.globalAlpha = l.life / l.maxLife;
      ctx.shadowColor = l.color;
      ctx.shadowBlur = 12;
      ctx.strokeStyle = l.color;
      ctx.lineWidth = l.width || 3.2;
      ctx.beginPath();
      l.points.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else {
          const prev = l.points[idx - 1];
          const mx = (prev.x + pt.x) * 0.5 + (Math.random() - 0.5) * 14;
          const my = (prev.y + pt.y) * 0.5 + (Math.random() - 0.5) * 14;
          ctx.lineTo(mx, my);
          ctx.lineTo(pt.x, pt.y);
        }
      });
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.restore();
    }

    for (const p of eng.projectiles) {
      this._drawProjectile(ctx, p);
    }

    // 9. Rings, Particles, Arcing Gold Coins, Ambient Motes & Floating Text
    for (const r of eng.rings) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, (r.life / r.maxLife) * 0.8);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 2.6;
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

    for (const cn of eng.coins) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, cn.life * 2.5);
      ctx.fillStyle = '#f0c75e';
      ctx.strokeStyle = '#6b4d12';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(cn.x, cn.y, 4 * Math.abs(Math.cos(this.time * 14 + cn.x)), 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.fillStyle = th.ambientColor;
    const isSnow = eng.mapId === 'frost_pass';
    const isEmber = eng.mapId === 'crimson_canyon';
    for (const m of this.motes) {
      const vx = isSnow ? -12 + Math.sin(this.time + m.phase) * 8 : isEmber ? 6 : m.vx;
      const vy = isSnow ? 24 : isEmber ? -22 : m.vy + Math.sin(this.time * 1.5 + m.phase) * 6;
      m.x = (m.x + vx * dt + WORLD.width) % WORLD.width;
      m.y = (m.y + vy * dt + WORLD.height) % WORLD.height;
      ctx.globalAlpha = 0.28 + 0.25 * Math.sin(this.time * 2 + m.phase);
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.save();
    ctx.font = '800 13px Outfit, sans-serif';
    ctx.textAlign = 'center';
    for (const ft of eng.floatingTexts) {
      ctx.globalAlpha = Math.min(1, ft.life * 1.5);
      ctx.fillStyle = '#070a0f';
      ctx.fillText(ft.text, ft.x + 1.2, ft.y + 1.2);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.restore();

    this._drawPortalWaveCrest(ctx);

    if (eng.armedCardId && this.hoverWorld) {
      const card = JOKER_CARDS.find((c) => c.id === eng.armedCardId);
      if (card) {
        ctx.save();
        ctx.strokeStyle = '#f0e6d2';
        ctx.fillStyle = 'rgba(10, 200, 185, 0.16)';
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
      ctx.fillStyle = '#0ac8b9';
      ctx.font = 'bold 20px Outfit, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('⚑', this.hoverWorld.x, this.hoverWorld.y - 6);
      ctx.restore();
    } else if (eng.heroCommandMode && this.hoverWorld) {
      ctx.save();
      ctx.strokeStyle = '#0ac8b9';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(this.hoverWorld.x, this.hoverWorld.y + 4, 15, 8, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  _drawProjectile(ctx, p) {
    const col = p.tierStats?.color || p.tower.def.color;
    ctx.save();

    if (p.tower.typeId === 'archer') {
      const ang = p.angle || 0;
      ctx.translate(p.x, p.y);
      ctx.rotate(ang);
      ctx.strokeStyle = 'rgba(240, 230, 210, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-16, 0);
      ctx.lineTo(-8, 0);
      ctx.stroke();
      ctx.strokeStyle = '#f0e6d2';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-8, 0);
      ctx.lineTo(7, 0);
      ctx.stroke();
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.lineTo(3, -3.5);
      ctx.lineTo(3, 3.5);
      ctx.closePath();
      ctx.fill();
    } else if (p.arcHeight > 0) {
      const u = Math.min(1, p.progress);
      const gx = p.startX + (p.lastX - p.startX) * u;
      const gy = p.startY + (p.lastY - p.startY) * u;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
      ctx.beginPath();
      ctx.ellipse(gx, gy + 6, 7, 3.8, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#252b33';
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = col;
      ctx.shadowColor = col;
      ctx.shadowBlur = 11;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.tower.typeId === 'frost' ? 6.5 : 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawPad(ctx, pad, isSelected, isHovered) {
    const rune = pad.rune ? RUNES[pad.rune] : null;
    ctx.save();

    // Soft ambient pedestal drop shadow
    ctx.fillStyle = 'rgba(4, 10, 14, 0.45)';
    ctx.beginPath();
    ctx.ellipse(pad.x, pad.y + 8, 30, 19, 0, 0, Math.PI * 2);
    ctx.fill();

    if (rune) {
      const pulse = 0.72 + Math.sin(this.time * 3 + pad.id) * 0.2;
      ctx.strokeStyle = rune.color;
      ctx.globalAlpha = pad.tower ? 0.42 : pulse;
      ctx.lineWidth = 2.3;
      ctx.beginPath();
      ctx.ellipse(pad.x, pad.y + 2, 31, 20, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    if (!pad.tower) {
      // Sculpted 2.5D beveled stone plinth base
      const sg = ctx.createLinearGradient(pad.x, pad.y - 16, pad.x, pad.y + 18);
      sg.addColorStop(0, isHovered ? '#63768a' : '#4a5968');
      sg.addColorStop(1, isHovered ? '#364452' : '#26313c');
      ctx.fillStyle = sg;
      ctx.strokeStyle = isSelected ? '#f0d796' : isHovered ? '#c89b3c' : rune ? rune.color : '#172028';
      ctx.lineWidth = isSelected ? 2.8 : isHovered ? 2.2 : 1.8;
      ctx.beginPath();
      ctx.ellipse(pad.x, pad.y + 2, 26, 17, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Inner recessed masonry bevel
      ctx.strokeStyle = 'rgba(240, 230, 210, 0.28)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(pad.x, pad.y + 1.5, 20, 12.5, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Subtle stone seam lines
      ctx.strokeStyle = 'rgba(12, 18, 24, 0.4)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pad.x - 18, pad.y + 2);
      ctx.lineTo(pad.x - 11, pad.y + 2);
      ctx.moveTo(pad.x + 11, pad.y + 2);
      ctx.lineTo(pad.x + 18, pad.y + 2);
      ctx.stroke();

      if (rune) {
        ctx.fillStyle = rune.color;
        ctx.font = '700 14px Outfit, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(rune.icon, pad.x, pad.y + 1.5);
      } else {
        ctx.fillStyle = isHovered ? '#f0d796' : '#c89b3c';
        ctx.font = '800 15px Outfit, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('+', pad.x, pad.y + 1.5);
      }
    }
    ctx.restore();
  }
}
