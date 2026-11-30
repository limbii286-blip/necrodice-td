import { WORLD, RUNES, TOWERS, JOKER_CARDS, getTowerStats } from './data.js';
import { drawTowerSprite, drawGuardSprite, drawEnemySprite } from './sprites.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class GameRenderer {
  constructor(canvas, engine) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.engine = engine;
    this.hoverWorld = null;
    this.previewTowerId = null;
    this.time = 0;

    this.motes = Array.from({ length: 34 }, (_, i) => ({
      x: (i * 173) % WORLD.width,
      y: (i * 251) % WORLD.height,
      r: 1.4 + (i % 3) * 0.8,
      vx: 8 + (i % 5) * 3,
      vy: -5 + (i % 3) * 2,
      phase: i * 0.7,
    }));

    this.staticMap = this._buildStaticMap();
  }

  rebuildStaticMap() {
    this.staticMap = this._buildStaticMap();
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

  _buildStaticMap() {
    const off = document.createElement('canvas');
    off.width = WORLD.width;
    off.height = WORLD.height;
    const c = off.getContext('2d');
    const map = this.engine.map;
    const th = map.theme;
    const rand = mulberry32(map.id === 'emerald_rift' ? 104729 : map.id === 'frost_pass' ? 224737 : 350377);

    // 1. Rich Multi-Tone Painterly Valley Ground
    const bg = c.createRadialGradient(
      WORLD.width * 0.45,
      WORLD.height * 0.42,
      60,
      WORLD.width * 0.5,
      WORLD.height * 0.5,
      880
    );
    bg.addColorStop(0, th.ground0);
    bg.addColorStop(0.58, th.ground1);
    bg.addColorStop(1, th.ground2);
    c.fillStyle = bg;
    c.fillRect(0, 0, WORLD.width, WORLD.height);

    // Sunlit clearings & deep woodland shadow pockets
    for (let i = 0; i < 110; i++) {
      const rx = rand() * WORLD.width;
      const ry = rand() * WORLD.height;
      const rr = 32 + rand() * 88;
      const g = c.createRadialGradient(rx, ry, 4, rx, ry, rr);
      g.addColorStop(0, i % 3 === 0 ? th.patchA : th.patchB);
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      c.fillStyle = g;
      c.beginPath();
      c.arc(rx, ry, rr, 0, Math.PI * 2);
      c.fill();
    }

    // 2. Painterly Directional Grass Brush-Dabs & Wildflowers
    for (let i = 0; i < 420; i++) {
      const gx = 20 + rand() * (WORLD.width - 40);
      const gy = 20 + rand() * (WORLD.height - 40);
      const h = 4 + rand() * 5;
      c.strokeStyle = i % 3 === 0 ? 'rgba(255, 250, 200, 0.14)' : 'rgba(10, 22, 12, 0.22)';
      c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(gx, gy);
      c.lineTo(gx - 2.5, gy - h);
      c.moveTo(gx + 2, gy + 1);
      c.lineTo(gx + 4, gy - h * 0.85);
      c.stroke();

      if (i % 14 === 0 && map.id === 'emerald_rift') {
        const colors = ['#ffe885', '#f5fbff', '#9be8ff'];
        c.fillStyle = colors[i % colors.length];
        c.beginPath();
        c.arc(gx + 5, gy - 2, 2.1, 0, Math.PI * 2);
        c.fill();
      }
    }

    // 3. Sculpted 2.5D Cliff Ledges & Rocks
    for (const cl of map.cliffs || []) {
      c.save();
      c.fillStyle = 'rgba(4, 8, 10, 0.45)';
      c.beginPath();
      c.ellipse(cl.x + 4, cl.y + 8, cl.w * 0.56, cl.h * 0.48, 0, 0, Math.PI * 2);
      c.fill();

      // Rock face
      const rg = c.createLinearGradient(cl.x, cl.y - cl.h * 0.4, cl.x, cl.y + cl.h * 0.5);
      rg.addColorStop(0, '#5a636e');
      rg.addColorStop(1, '#2b323b');
      c.fillStyle = rg;
      c.strokeStyle = '#121820';
      c.lineWidth = 2;
      c.beginPath();
      c.roundRect(cl.x - cl.w * 0.5, cl.y - cl.h * 0.35, cl.w, cl.h * 0.78, 12);
      c.fill();
      c.stroke();

      // Grassy / snowy overhanging cap
      c.fillStyle = th.tree1;
      c.beginPath();
      c.roundRect(cl.x - cl.w * 0.48, cl.y - cl.h * 0.44, cl.w * 0.96, cl.h * 0.36, 10);
      c.fill();
      c.stroke();
      c.restore();
    }

    // 4. Organic Curved Riverbank & Pebbled Shoreline
    if (map.river && map.river.length >= 2) {
      c.save();
      c.lineCap = 'round';
      c.lineJoin = 'round';

      c.strokeStyle = 'rgba(6, 14, 12, 0.52)';
      c.lineWidth = 66;
      c.beginPath();
      this._traceSmoothCurve(c, map.river);
      c.stroke();

      c.strokeStyle = th.roadCurb;
      c.lineWidth = 58;
      c.stroke();

      c.strokeStyle = th.cobbleA;
      c.lineWidth = 50;
      c.stroke();
      c.restore();
    }

    // 5. Hand-Laid Beveled Flagstone Lane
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

    drawPathStroke(WORLD.roadWidth + 22, 'rgba(8, 14, 8, 0.38)');
    drawPathStroke(WORLD.roadWidth + 10, th.roadCurb);
    drawPathStroke(WORLD.roadWidth, th.roadBed);
    drawPathStroke(WORLD.roadWidth - 12, th.roadInner);

    // Individual hand-laid beveled flagstones along road
    for (let i = 0; i < map.waypoints.length - 1; i++) {
      const a = map.waypoints[i];
      const b = map.waypoints[i + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy);
      const ang = Math.atan2(dy, dx);
      const nx = -dy / (len || 1);
      const ny = dx / (len || 1);
      const steps = Math.max(1, Math.floor(len / 18));

      for (let s = 0; s < steps; s++) {
        const t = (s + 0.5) / steps;
        for (const laneOff of [-12, 0, 12]) {
          if (rand() < 0.25) continue;
          const jitter = (rand() - 0.5) * 5;
          const sx = a.x + dx * t + nx * (laneOff + jitter);
          const sy = a.y + dy * t + ny * (laneOff + jitter);
          const rw = 7 + rand() * 5;
          const rh = 4.5 + rand() * 3;
          c.save();
          c.translate(sx, sy);
          c.rotate(ang + (rand() - 0.5) * 0.25);
          c.fillStyle = rand() > 0.5 ? th.cobbleA : th.cobbleB;
          c.globalAlpha = 0.55;
          c.beginPath();
          c.roundRect(-rw / 2, -rh / 2, rw, rh, 2.5);
          c.fill();
          c.strokeStyle = 'rgba(255, 245, 220, 0.22)';
          c.lineWidth = 0.8;
          c.stroke();
          c.restore();
        }
      }
    }
    c.globalAlpha = 1;

    // 6. Ancient Mossy Runestone Ruins & Jungle Buff Crystals
    for (const ru of map.ruins || []) {
      c.save();
      c.fillStyle = 'rgba(4, 10, 12, 0.42)';
      c.beginPath();
      c.ellipse(ru.x + 4, ru.y + 8, 16, 8, 0, 0, Math.PI * 2);
      c.fill();

      c.fillStyle = '#4c5763';
      c.strokeStyle = '#141a21';
      c.lineWidth = 1.8;
      c.beginPath();
      c.moveTo(ru.x - 10, ru.y + 6);
      c.lineTo(ru.x - 7, ru.y - ru.h);
      c.lineTo(ru.x, ru.y - ru.h - 6);
      c.lineTo(ru.x + 8, ru.y - ru.h);
      c.lineTo(ru.x + 10, ru.y + 6);
      c.closePath();
      c.fill();
      c.stroke();

      // Glowing rune etching
      c.strokeStyle = '#0ac8b9';
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(ru.x - 3, ru.y - ru.h * 0.65);
      c.lineTo(ru.x + 3, ru.y - ru.h * 0.45);
      c.lineTo(ru.x - 2, ru.y - ru.h * 0.25);
      c.stroke();
      c.restore();
    }

    for (const cr of map.crystals || []) {
      c.save();
      c.fillStyle = 'rgba(4, 10, 12, 0.4)';
      c.beginPath();
      c.ellipse(cr.x, cr.y + 6, 18, 9, 0, 0, Math.PI * 2);
      c.fill();
      // Rock bed
      c.fillStyle = '#404852';
      c.strokeStyle = '#141a21';
      c.lineWidth = 1.6;
      c.beginPath();
      c.ellipse(cr.x, cr.y + 2, 14, 8, 0, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      // Crystal shards
      c.shadowColor = cr.color;
      c.shadowBlur = 10;
      c.fillStyle = cr.color;
      for (const ang of [-0.35, 0, 0.35]) {
        c.save();
        c.translate(cr.x + ang * 16, cr.y);
        c.rotate(ang);
        c.beginPath();
        c.moveTo(0, -18);
        c.lineTo(4.5, 0);
        c.lineTo(-4.5, 0);
        c.closePath();
        c.fill();
        c.restore();
      }
      c.restore();
    }

    // 7. Sculpted Woodland Trees (Broad-Leaf Oaks & Layered Pines)
    for (const tr of map.trees) {
      c.save();
      c.fillStyle = 'rgba(4, 10, 8, 0.46)';
      c.beginPath();
      c.ellipse(tr.x + 9, tr.y + 13, tr.r * 1.0, tr.r * 0.56, 0, 0, Math.PI * 2);
      c.fill();

      // Textured Trunk
      c.fillStyle = '#4e3321';
      c.strokeStyle = '#1b1109';
      c.lineWidth = 1.8;
      c.beginPath();
      c.roundRect(tr.x - 5.5, tr.y - 2, 11, 15, 3);
      c.fill();
      c.stroke();

      if (tr.kind === 'pine') {
        // Layered Evergreen Pine Tiers
        const tiers = [
          { yOff: -4, w: tr.r * 0.96, h: tr.r * 0.65, col: th.tree2 },
          { yOff: -14, w: tr.r * 0.78, h: tr.r * 0.60, col: th.tree1 },
          { yOff: -24, w: tr.r * 0.55, h: tr.r * 0.52, col: th.tree0 },
        ];
        for (const ti of tiers) {
          c.fillStyle = ti.col;
          c.strokeStyle = th.tree2;
          c.lineWidth = 1.6;
          c.beginPath();
          c.moveTo(tr.x, tr.y + ti.yOff - ti.h);
          c.lineTo(tr.x + ti.w, tr.y + ti.yOff + 4);
          c.quadraticCurveTo(tr.x, tr.y + ti.yOff + 10, tr.x - ti.w, tr.y + ti.yOff + 4);
          c.closePath();
          c.fill();
          c.stroke();
        }
      } else {
        // Broad-Leaf Valley Oak (7 overlapping scalloped leaf clusters)
        const puffs = [
          { ox: -tr.r * 0.42, oy: -4, rad: tr.r * 0.52, col: th.tree2 },
          { ox: tr.r * 0.42, oy: -4, rad: tr.r * 0.50, col: th.tree2 },
          { ox: 0, oy: -tr.r * 0.14, rad: tr.r * 0.64, col: th.tree1 },
          { ox: -tr.r * 0.28, oy: -tr.r * 0.26, rad: tr.r * 0.52, col: th.tree1 },
          { ox: tr.r * 0.28, oy: -tr.r * 0.24, rad: tr.r * 0.50, col: th.tree1 },
          { ox: -tr.r * 0.12, oy: -tr.r * 0.42, rad: tr.r * 0.46, col: th.tree0 },
          { ox: -tr.r * 0.22, oy: -tr.r * 0.48, rad: tr.r * 0.28, col: th.tree0 },
        ];
        for (const pf of puffs) {
          c.fillStyle = pf.col;
          c.strokeStyle = th.tree2;
          c.lineWidth = 1.5;
          c.beginPath();
          c.arc(tr.x + pf.ox, tr.y + pf.oy, pf.rad, 0, Math.PI * 2);
          c.fill();
          c.stroke();
        }
      }
      c.restore();
    }

    // 8. Soft Sunlit Atmosphere Shafts (Zümrüt Vadi) + Frame Vignette
    if (map.id === 'emerald_rift') {
      c.save();
      const beam = c.createLinearGradient(0, 0, 560, 460);
      beam.addColorStop(0, 'rgba(255, 240, 170, 0.11)');
      beam.addColorStop(1, 'rgba(255, 240, 170, 0)');
      c.fillStyle = beam;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(420, 0);
      c.lineTo(740, 480);
      c.lineTo(180, 480);
      c.closePath();
      c.fill();
      c.restore();
    }

    const vig = c.createRadialGradient(
      WORLD.width * 0.5,
      WORLD.height * 0.5,
      460,
      WORLD.width * 0.5,
      WORLD.height * 0.5,
      780
    );
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(4, 10, 14, 0.38)');
    c.fillStyle = vig;
    c.fillRect(0, 0, WORLD.width, WORLD.height);

    return off;
  }

  _drawRiverAndBridge(ctx) {
    const map = this.engine.map;
    const th = map.theme;
    if (!map.river || map.river.length < 2) return;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.strokeStyle = th.riverDeep;
    ctx.lineWidth = 42;
    ctx.beginPath();
    this._traceSmoothCurve(ctx, map.river);
    ctx.stroke();

    ctx.strokeStyle = th.riverShallow;
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 22;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(235, 252, 255, 0.58)';
    ctx.globalAlpha = 0.72;
    ctx.lineWidth = 2.4;
    ctx.setLineDash([14, 24]);
    ctx.lineDashOffset = -this.time * 40;
    ctx.stroke();
    ctx.restore();

    // River boulders & foam ripples
    for (const rk of map.riverRocks || []) {
      ctx.save();
      const rip = 1 + Math.sin(this.time * 3 + rk.y) * 0.14;
      ctx.strokeStyle = 'rgba(235, 252, 255, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(rk.x, rk.y + 1, (rk.r + 4) * rip, (rk.r * 0.7 + 2) * rip, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#53606e';
      ctx.strokeStyle = '#141a21';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(rk.x, rk.y, rk.r, rk.r * 0.72, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Bobbing Lily Pads & Lotus Flowers
    for (const lp of map.lilyPads || []) {
      const bob = Math.sin(this.time * 2 + lp.y) * 1.4;
      ctx.save();
      ctx.fillStyle = '#2d8a4e';
      ctx.strokeStyle = '#154727';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(lp.x, lp.y + bob, lp.r, 0.3, Math.PI * 2 - 0.3);
      ctx.lineTo(lp.x, lp.y + bob);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (lp.flower) {
        ctx.fillStyle = '#ff9ec7';
        ctx.beginPath();
        ctx.arc(lp.x + 1, lp.y + bob - 1, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Ornate Multi-Stone Arched Bridge
    if (map.bridge) {
      const br = map.bridge;
      ctx.save();
      ctx.translate(br.x, br.y);

      ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
      ctx.beginPath();
      ctx.roundRect(-br.w / 2 + 5, -br.h / 2 + 7, br.w, br.h, 8);
      ctx.fill();

      ctx.fillStyle = th.roadBed;
      ctx.strokeStyle = '#141a22';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-br.w / 2, -br.h / 2 + 4, br.w, br.h - 8, 6);
      ctx.fill();
      ctx.stroke();

      // Bridge deck stone seams
      ctx.strokeStyle = 'rgba(20, 26, 34, 0.25)';
      ctx.lineWidth = 1.2;
      for (let sx = -br.w / 2 + 12; sx < br.w / 2; sx += 12) {
        ctx.beginPath();
        ctx.moveTo(sx, -br.h / 2 + 11);
        ctx.lineTo(sx, br.h / 2 - 11);
        ctx.stroke();
      }

      // Stone parapets
      ctx.fillStyle = '#738294';
      ctx.strokeStyle = '#141a22';
      ctx.lineWidth = 1.8;
      ctx.fillRect(-br.w / 2 - 2, -br.h / 2, br.w + 4, 10);
      ctx.strokeRect(-br.w / 2 - 2, -br.h / 2, br.w + 4, 10);
      ctx.fillRect(-br.w / 2 - 2, br.h / 2 - 10, br.w + 4, 10);
      ctx.strokeRect(-br.w / 2 - 2, br.h / 2 - 10, br.w + 4, 10);

      // 4 Glowing Hextech Brass Bridge Lanterns
      for (const lx of [-br.w / 2 + 5, br.w / 2 - 5]) {
        for (const ly of [-br.h / 2 + 5, br.h / 2 - 5]) {
          ctx.fillStyle = '#ffdb78';
          ctx.strokeStyle = '#c89b3c';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(lx, ly, 3.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  _drawSwayingBushesAndLanterns(ctx) {
    const map = this.engine.map;
    const th = map.theme;

    for (const b of map.bushes || []) {
      const sway = Math.sin(this.time * 2.2 + b.x * 0.05) * 1.8;
      ctx.save();
      ctx.fillStyle = 'rgba(6, 14, 8, 0.38)';
      ctx.beginPath();
      ctx.ellipse(b.x + 3, b.y + 6, b.r, b.r * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
      for (let k = -1; k <= 1; k++) {
        cArc(ctx, b.x + k * (b.r * 0.44) + sway * 0.4, b.y + Math.abs(k) * 3, b.r * 0.62, k === 0 ? th.tree0 : th.tree1, th.tree2);
      }
      ctx.restore();
    }

    for (const ln of map.lanterns || []) {
      const flicker = 0.88 + Math.sin(this.time * 8 + ln.x) * 0.12;
      ctx.save();
      const lg = ctx.createRadialGradient(ln.x, ln.y - 10, 2, ln.x, ln.y - 10, 34 * flicker);
      lg.addColorStop(0, 'rgba(255, 215, 110, 0.42)');
      lg.addColorStop(1, 'rgba(255, 180, 60, 0)');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.arc(ln.x, ln.y - 10, 34 * flicker, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#33281e';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(ln.x, ln.y + 4);
      ctx.lineTo(ln.x, ln.y - 13);
      ctx.stroke();

      ctx.fillStyle = '#ffe28a';
      ctx.strokeStyle = '#c89b3c';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(ln.x, ln.y - 14, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  _drawPortalAndNexus(ctx) {
    const map = this.engine.map;
    const th = map.theme;

    // Swirling Void Portal (spawn)
    const p = map.portal;
    ctx.save();
    const pg = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, 48);
    pg.addColorStop(0, th.portalGlow);
    pg.addColorStop(0.6, 'rgba(40, 10, 60, 0.48)');
    pg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 48, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(p.x, p.y);
    ctx.rotate(this.time * 1.4);
    ctx.strokeStyle = '#c89b3c';
    ctx.lineWidth = 2.8;
    ctx.setLineDash([12, 8]);
    ctx.beginPath();
    ctx.arc(0, 0, 23, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Grand Glowing Blue Nexus Citadel (sanctuary)
    const s = map.sanctuary;
    ctx.save();
    const sg = ctx.createRadialGradient(s.x, s.y, 8, s.x, s.y, 68);
    sg.addColorStop(0, 'rgba(44, 230, 255, 0.52)');
    sg.addColorStop(0.6, 'rgba(10, 120, 160, 0.24)');
    sg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 68, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#3b4a59';
    ctx.strokeStyle = '#c89b3c';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(s.x, s.y + 8, 30, 21, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Rotating floor magic rune circle
    ctx.save();
    ctx.translate(s.x, s.y + 8);
    ctx.rotate(-this.time * 0.9);
    ctx.strokeStyle = th.nexusColor;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.ellipse(0, 0, 22, 15, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Levitating Nexus Crystal
    const bob = Math.sin(this.time * 3) * 4;
    ctx.shadowColor = th.nexusColor;
    ctx.shadowBlur = 16;
    ctx.fillStyle = th.nexusColor;
    ctx.strokeStyle = '#e6fbff';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y - 36 + bob);
    ctx.lineTo(s.x + 14, s.y - 12 + bob);
    ctx.lineTo(s.x, s.y + 11 + bob);
    ctx.lineTo(s.x - 14, s.y - 12 + bob);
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

    // 1. Static Valley Terrain, Cliffs, Ruins, Flagstone Lane & Trees
    ctx.drawImage(this.staticMap, 0, 0);

    // 2. Animated River, Lily Pads & Ornate Bridge
    this._drawRiverAndBridge(ctx);

    // 3. Swaying Bushes & Flickering Lanterns
    this._drawSwayingBushesAndLanterns(ctx);

    // 4. Portal & Nexus Crystal
    this._drawPortalAndNexus(ctx);

    // 5. Scorch Craters & Plasma Burn Zones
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

    // 6. Shrine Aura Rings & Selected / Preview Range Rings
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

    // 7. Tower Pads
    for (const pad of eng.pads) {
      const isSelected = eng.selectedPadId === pad.id;
      const isHovered =
        this.hoverWorld && Math.hypot(this.hoverWorld.x - pad.x, this.hoverWorld.y - pad.y) <= 28;
      this._drawPad(ctx, pad, isSelected, isHovered);
    }

    // 8. Depth-Sorted Towers, Guards & Enemies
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
        ctx.font = 'bold 18px Outfit, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('⚑', t.rallyPoint.x, t.rallyPoint.y - 10);
        ctx.restore();
      }
    }

    // 9. Beams, Chain Lightnings & Projectiles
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

    // 10. Rings, Particles, Ambient Motes & Floating Text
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
    ctx.font = '700 13px Outfit, sans-serif';
    ctx.textAlign = 'center';
    for (const ft of eng.floatingTexts) {
      ctx.globalAlpha = Math.min(1, ft.life * 1.5);
      ctx.fillStyle = '#070a0f';
      ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.restore();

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
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.beginPath();
    ctx.ellipse(pad.x, pad.y + 7, 29, 19, 0, 0, Math.PI * 2);
    ctx.fill();

    if (rune) {
      ctx.strokeStyle = rune.color;
      ctx.globalAlpha = pad.tower ? 0.45 : 0.82;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(pad.x, pad.y + 2, 30, 20, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    if (!pad.tower) {
      ctx.fillStyle = isHovered ? '#364d60' : '#263645';
      ctx.strokeStyle = isSelected ? '#f0e6d2' : isHovered ? '#c89b3c' : rune ? rune.color : '#687a8c';
      ctx.lineWidth = isSelected ? 2.6 : 1.8;
      ctx.beginPath();
      ctx.ellipse(pad.x, pad.y + 2, 24, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Inner carved stone bevel
      ctx.strokeStyle = 'rgba(240, 230, 210, 0.18)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(pad.x, pad.y + 2, 19, 12, 0, 0, Math.PI * 2);
      ctx.stroke();

      if (rune) {
        ctx.fillStyle = rune.color;
        ctx.font = 'bold 14px Outfit, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(rune.icon, pad.x, pad.y + 2);
      } else {
        ctx.fillStyle = '#c89b3c';
        ctx.font = 'bold 16px Outfit, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('+', pad.x, pad.y + 2);
      }
    }
    ctx.restore();
  }
}

function cArc(ctx, x, y, r, fill, stroke) {
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}
