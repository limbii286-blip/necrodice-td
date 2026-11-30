import { WORLD, RUNES, TOWERS, JOKER_CARDS, getTowerStats } from './data.js';
import { drawTowerSprite, drawGuardSprite, drawEnemySprite } from './sprites.js';

export class GameRenderer {
  constructor(canvas, engine) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.engine = engine;
    this.hoverWorld = null;
    this.previewTowerId = null;
    this.time = 0;

    this.motes = Array.from({ length: 28 }, (_, i) => ({
      x: (i * 173) % WORLD.width,
      y: (i * 251) % WORLD.height,
      r: 1.5 + (i % 3) * 0.8,
      vx: 8 + (i % 5) * 3,
      vy: -5 + (i % 3) * 2,
      phase: i * 0.7,
    }));

    this.staticMap = this._buildStaticMap();
  }

  rebuildStaticMap() {
    this.staticMap = this._buildStaticMap();
  }

  _buildStaticMap() {
    const off = document.createElement('canvas');
    off.width = WORLD.width;
    off.height = WORLD.height;
    const c = off.getContext('2d');
    const map = this.engine.map;
    const th = map.theme;

    // 1. Lush Painterly Valley Terrain
    const bg = c.createRadialGradient(
      WORLD.width * 0.48,
      WORLD.height * 0.42,
      80,
      WORLD.width * 0.5,
      WORLD.height * 0.5,
      860
    );
    bg.addColorStop(0, th.ground0);
    bg.addColorStop(0.6, th.ground1);
    bg.addColorStop(1, th.ground2);
    c.fillStyle = bg;
    c.fillRect(0, 0, WORLD.width, WORLD.height);

    // Mottled meadow & moss patches
    for (let i = 0; i < 85; i++) {
      const rx = ((i * 197) % 1240) + 20;
      const ry = ((i * 313) % 680) + 20;
      const rr = 34 + (i % 6) * 18;
      const g = c.createRadialGradient(rx, ry, 4, rx, ry, rr);
      g.addColorStop(0, i % 2 === 0 ? th.patchA : th.patchB);
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      c.fillStyle = g;
      c.beginPath();
      c.arc(rx, ry, rr, 0, Math.PI * 2);
      c.fill();
    }

    // Fine grass tufts & wildflowers
    for (let i = 0; i < 140; i++) {
      const gx = ((i * 227 + 40) % 1220) + 30;
      const gy = ((i * 149 + 30) % 660) + 30;
      c.strokeStyle = 'rgba(255, 255, 220, 0.14)';
      c.lineWidth = 1.3;
      c.beginPath();
      c.moveTo(gx, gy);
      c.lineTo(gx - 3, gy - 6);
      c.moveTo(gx, gy);
      c.lineTo(gx + 3, gy - 5);
      c.stroke();
      if (i % 9 === 0 && map.id === 'emerald_rift') {
        c.fillStyle = i % 18 === 0 ? '#ffe680' : '#f2f7ff';
        c.beginPath();
        c.arc(gx + 4, gy - 3, 2, 0, Math.PI * 2);
        c.fill();
      }
    }

    // 2. Riverbed carved into terrain (animated water drawn per frame)
    if (map.river && map.river.length >= 2) {
      c.save();
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.strokeStyle = 'rgba(8, 16, 14, 0.55)';
      c.lineWidth = 58;
      c.beginPath();
      map.river.forEach((pt, idx) => (idx === 0 ? c.moveTo(pt.x, pt.y) : c.lineTo(pt.x, pt.y)));
      c.stroke();

      c.strokeStyle = th.roadCurb;
      c.lineWidth = 52;
      c.stroke();
      c.restore();
    }

    // 3. Winding Cobblestone Lane
    const drawPathStroke = (width, color) => {
      c.save();
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.lineWidth = width;
      c.strokeStyle = color;
      c.beginPath();
      map.waypoints.forEach((pt, idx) => (idx === 0 ? c.moveTo(pt.x, pt.y) : c.lineTo(pt.x, pt.y)));
      c.stroke();
      c.restore();
    };

    drawPathStroke(WORLD.roadWidth + 18, 'rgba(10, 14, 10, 0.45)');
    drawPathStroke(WORLD.roadWidth + 8, th.roadCurb);
    drawPathStroke(WORLD.roadWidth, th.roadBed);
    drawPathStroke(WORLD.roadWidth - 14, th.roadInner);

    // Individual hand-laid cobblestones along path segments
    for (let i = 0; i < map.waypoints.length - 1; i++) {
      const a = map.waypoints[i];
      const b = map.waypoints[i + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy);
      const steps = Math.max(1, Math.floor(len / 22));
      const nx = -dy / (len || 1);
      const ny = dx / (len || 1);
      for (let s = 0; s < steps; s++) {
        const t = (s + 0.5) / steps;
        const side = ((i + s) % 3 - 1) * 11;
        const sx = a.x + dx * t + nx * side;
        const sy = a.y + dy * t + ny * side;
        c.fillStyle = (i + s) % 2 === 0 ? th.cobbleA : th.cobbleB;
        c.globalAlpha = 0.45;
        c.beginPath();
        c.ellipse(sx, sy, 8, 5, Math.atan2(dy, dx), 0, Math.PI * 2);
        c.fill();
      }
    }
    c.globalAlpha = 1;

    // 4. LoL-style Bushes
    for (const b of map.bushes || []) {
      c.fillStyle = 'rgba(6, 14, 8, 0.42)';
      c.beginPath();
      c.ellipse(b.x + 3, b.y + 6, b.r, b.r * 0.65, 0, 0, Math.PI * 2);
      c.fill();
      for (let k = -1; k <= 1; k++) {
        c.fillStyle = k === 0 ? th.tree0 : th.tree1;
        c.strokeStyle = th.tree2;
        c.lineWidth = 1.5;
        c.beginPath();
        c.arc(b.x + k * (b.r * 0.45), b.y + Math.abs(k) * 3, b.r * 0.62, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      }
    }

    // 5. Layered Multi-Cluster Painterly Trees
    for (const tr of map.trees) {
      c.fillStyle = 'rgba(4, 10, 8, 0.45)';
      c.beginPath();
      c.ellipse(tr.x + 8, tr.y + 13, tr.r * 0.98, tr.r * 0.56, 0, 0, Math.PI * 2);
      c.fill();

      // Trunk
      c.fillStyle = '#4a3222';
      c.strokeStyle = '#1f130b';
      c.lineWidth = 1.8;
      c.fillRect(tr.x - 5.5, tr.y - 2, 11, 15);
      c.strokeRect(tr.x - 5.5, tr.y - 2, 11, 15);

      // Multi-cluster scalloped canopy puffs
      const puffs = [
        { ox: -tr.r * 0.36, oy: -4, rad: tr.r * 0.56, col: th.tree2 },
        { ox: tr.r * 0.36, oy: -4, rad: tr.r * 0.54, col: th.tree2 },
        { ox: 0, oy: -tr.r * 0.35, rad: tr.r * 0.62, col: th.tree1 },
        { ox: -tr.r * 0.24, oy: -tr.r * 0.22, rad: tr.r * 0.55, col: th.tree1 },
        { ox: tr.r * 0.22, oy: -tr.r * 0.20, rad: tr.r * 0.52, col: th.tree1 },
        { ox: -tr.r * 0.14, oy: -tr.r * 0.36, rad: tr.r * 0.46, col: th.tree0 },
      ];
      for (const pf of puffs) {
        c.fillStyle = pf.col;
        c.strokeStyle = th.tree2;
        c.lineWidth = 1.6;
        c.beginPath();
        c.arc(tr.x + pf.ox, tr.y + pf.oy, pf.rad, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      }
    }

    return off;
  }

  _drawRiverAndBridge(ctx) {
    const map = this.engine.map;
    const th = map.theme;
    if (!map.river || map.river.length < 2) return;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Deep water
    ctx.strokeStyle = th.riverDeep;
    ctx.lineWidth = 42;
    ctx.beginPath();
    map.river.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
    ctx.stroke();

    // Shallow center stream
    ctx.strokeStyle = th.riverShallow;
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 22;
    ctx.stroke();

    // Animated flowing water shimmer streaks
    ctx.strokeStyle = 'rgba(235, 252, 255, 0.55)';
    ctx.globalAlpha = 0.7;
    ctx.lineWidth = 2.4;
    ctx.setLineDash([14, 24]);
    ctx.lineDashOffset = -this.time * 38;
    ctx.stroke();
    ctx.restore();

    // Arched Stone Bridge over lane crossing
    if (map.bridge) {
      const br = map.bridge;
      ctx.save();
      ctx.translate(br.x, br.y);

      // Bridge shadow on water
      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.beginPath();
      ctx.roundRect(-br.w / 2 + 4, -br.h / 2 + 6, br.w, br.h, 8);
      ctx.fill();

      // Bridge deck
      ctx.fillStyle = th.roadBed;
      ctx.strokeStyle = '#181c22';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-br.w / 2, -br.h / 2 + 4, br.w, br.h - 8, 6);
      ctx.fill();
      ctx.stroke();

      // Stone parapets (top & bottom)
      ctx.fillStyle = '#738294';
      ctx.fillRect(-br.w / 2 - 2, -br.h / 2, br.w + 4, 10);
      ctx.strokeRect(-br.w / 2 - 2, -br.h / 2, br.w + 4, 10);
      ctx.fillRect(-br.w / 2 - 2, br.h / 2 - 10, br.w + 4, 10);
      ctx.strokeRect(-br.w / 2 - 2, br.h / 2 - 10, br.w + 4, 10);

      // Brass bridge rivets
      ctx.fillStyle = '#c89b3c';
      for (const sx of [-br.w / 2 + 6, br.w / 2 - 6]) {
        ctx.beginPath();
        ctx.arc(sx, -br.h / 2 + 5, 2.5, 0, Math.PI * 2);
        ctx.arc(sx, br.h / 2 - 5, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  _drawPortalAndNexus(ctx) {
    const map = this.engine.map;
    const th = map.theme;

    // Animated Void Portal (spawn)
    const p = map.portal;
    ctx.save();
    const pg = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, 44);
    pg.addColorStop(0, th.portalGlow);
    pg.addColorStop(0.6, 'rgba(40, 10, 60, 0.45)');
    pg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 44, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#c89b3c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 24, -Math.PI * 0.55, Math.PI * 0.55);
    ctx.stroke();
    ctx.restore();

    // Animated Glowing Blue Nexus Spire (sanctuary)
    const s = map.sanctuary;
    ctx.save();
    const sg = ctx.createRadialGradient(s.x, s.y, 8, s.x, s.y, 64);
    sg.addColorStop(0, 'rgba(44, 230, 255, 0.48)');
    sg.addColorStop(0.6, 'rgba(10, 120, 160, 0.22)');
    sg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 64, 0, Math.PI * 2);
    ctx.fill();

    // Marble & Gold Dais
    ctx.fillStyle = '#3b4a59';
    ctx.strokeStyle = '#c89b3c';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(s.x, s.y + 8, 28, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Floating Nexus Crystal
    const bob = Math.sin(this.time * 3) * 4;
    ctx.shadowColor = th.nexusColor;
    ctx.shadowBlur = 16;
    ctx.fillStyle = th.nexusColor;
    ctx.strokeStyle = '#e6fbff';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y - 34 + bob);
    ctx.lineTo(s.x + 13, s.y - 12 + bob);
    ctx.lineTo(s.x, s.y + 10 + bob);
    ctx.lineTo(s.x - 13, s.y - 12 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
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

    // 1. Static Valley Terrain & Cobblestone Lane
    ctx.drawImage(this.staticMap, 0, 0);

    // 2. Animated River & Stone Bridge
    this._drawRiverAndBridge(ctx);

    // 3. Portal & Nexus Crystal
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
        ctx.strokeStyle = 'rgba(240, 230, 210, 0.68)';
        ctx.fillStyle = 'rgba(240, 230, 210, 0.09)';
        ctx.lineWidth = 1.6;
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
        ctx.strokeStyle = 'rgba(10, 200, 185, 0.8)';
        ctx.fillStyle = 'rgba(10, 200, 185, 0.12)';
        ctx.lineWidth = 1.8;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.arc(pad.x, pad.y, rng, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.globalAlpha = 0.65;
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

    // 6. Tower Pads
    for (const pad of eng.pads) {
      const isSelected = eng.selectedPadId === pad.id;
      const isHovered =
        this.hoverWorld && Math.hypot(this.hoverWorld.x - pad.x, this.hoverWorld.y - pad.y) <= 28;
      this._drawPad(ctx, pad, isSelected, isHovered);
    }

    // 7. Depth-Sorted Towers, Guards & Enemies (2.5D Painter's order)
    const drawables = [];
    for (const t of eng.towers) drawables.push({ kind: 'tower', y: t.y, obj: t });
    for (const g of eng.guards) if (g.hp > 0) drawables.push({ kind: 'guard', y: g.y, obj: g });
    for (const e of eng.enemies) drawables.push({ kind: 'enemy', y: e.y, obj: e });
    drawables.sort((a, b) => a.y - b.y);

    for (const d of drawables) {
      if (d.kind === 'tower') drawTowerSprite(ctx, d.obj, this.time);
      else if (d.kind === 'guard') drawGuardSprite(ctx, d.obj, this.time);
      else drawEnemySprite(ctx, d.obj, this.time);
    }

    // Rally Flag when selected
    for (const t of eng.towers) {
      if (t.rallyPoint && (eng.selectedPadId === t.padId || eng.rallyingTowerId === t.id)) {
        ctx.save();
        ctx.strokeStyle = 'rgba(10, 200, 185, 0.65)';
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(t.x, t.y);
        ctx.lineTo(t.rallyPoint.x, t.rallyPoint.y);
        ctx.stroke();
        ctx.fillStyle = '#0ac8b9';
        ctx.font = 'bold 18px Cinzel, serif';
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
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();
      ctx.strokeStyle = '#fff9e6';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
    }

    for (const l of eng.lightnings) {
      ctx.save();
      ctx.globalAlpha = l.life / l.maxLife;
      ctx.shadowColor = l.color;
      ctx.shadowBlur = 10;
      ctx.strokeStyle = l.color;
      ctx.lineWidth = l.width || 3;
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
      ctx.restore();
    }

    for (const p of eng.projectiles) {
      this._drawProjectile(ctx, p);
    }

    // 9. Rings, Particles, Ambient Motes & Floating Text
    for (const r of eng.rings) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, (r.life / r.maxLife) * 0.78);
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

    // Ambient valley motes
    ctx.save();
    ctx.fillStyle = th.ambientColor;
    for (const m of this.motes) {
      m.x = (m.x + m.vx * dt) % WORLD.width;
      m.y = (m.y + (m.vy + Math.sin(this.time * 1.5 + m.phase) * 6) * dt + WORLD.height) % WORLD.height;
      ctx.globalAlpha = 0.25 + 0.25 * Math.sin(this.time * 2 + m.phase);
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.save();
    ctx.font = '700 13px Cinzel, Georgia, serif';
    ctx.textAlign = 'center';
    for (const ft of eng.floatingTexts) {
      ctx.globalAlpha = Math.min(1, ft.life * 1.5);
      ctx.fillStyle = '#070a0f';
      ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.restore();

    // 10. Armed Spell Reticle or Rally Reticle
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
      ctx.font = 'bold 20px Cinzel, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('⚑', this.hoverWorld.x, this.hoverWorld.y - 6);
      ctx.restore();
    }

    ctx.restore();
  }

  _drawProjectile(ctx, p) {
    const col = p.tierStats?.color || p.tower.def.color;
    ctx.save();

    if (p.tower.typeId === 'archer') {
      // Feathered arrow
      const ang = p.angle || 0;
      ctx.translate(p.x, p.y);
      ctx.rotate(ang);
      ctx.strokeStyle = '#f0e6d2';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-8, 0);
      ctx.lineTo(7, 0);
      ctx.stroke();
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(9, 0);
      ctx.lineTo(3, -3.5);
      ctx.lineTo(3, 3.5);
      ctx.closePath();
      ctx.fill();
    } else if (p.arcHeight > 0) {
      // Arcing cannonball with ground shadow
      const u = Math.min(1, p.progress);
      const gx = p.startX + (p.lastX - p.startX) * u;
      const gy = p.startY + (p.lastY - p.startY) * u;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.beginPath();
      ctx.ellipse(gx, gy + 6, 6, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#252b33';
      ctx.strokeStyle = col;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = col;
      ctx.shadowColor = col;
      ctx.shadowBlur = 9;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.tower.typeId === 'frost' ? 6 : 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawPad(ctx, pad, isSelected, isHovered) {
    const rune = pad.rune ? RUNES[pad.rune] : null;
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
    ctx.beginPath();
    ctx.ellipse(pad.x, pad.y + 6, 28, 18, 0, 0, Math.PI * 2);
    ctx.fill();

    if (rune) {
      ctx.strokeStyle = rune.color;
      ctx.globalAlpha = pad.tower ? 0.45 : 0.78;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(pad.x, pad.y + 2, 29, 20, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    if (!pad.tower) {
      ctx.fillStyle = isHovered ? 'rgba(42, 68, 84, 0.92)' : 'rgba(24, 38, 48, 0.88)';
      ctx.strokeStyle = isSelected ? '#f0e6d2' : isHovered ? '#c89b3c' : rune ? rune.color : '#6b7d8f';
      ctx.lineWidth = isSelected ? 2.6 : 1.8;
      ctx.beginPath();
      ctx.ellipse(pad.x, pad.y + 2, 24, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (rune) {
        ctx.fillStyle = rune.color;
        ctx.font = 'bold 14px Cinzel, Georgia, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(rune.icon, pad.x, pad.y + 2);
      } else {
        ctx.fillStyle = '#c89b3c';
        ctx.font = 'bold 15px Cinzel, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('+', pad.x, pad.y + 2);
      }
    }
    ctx.restore();
  }
}
