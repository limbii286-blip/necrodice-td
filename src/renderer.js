import { WORLD, TOWERS, ENEMIES, JOKER_CARDS } from './data.js';

export class GameRenderer {
  constructor(canvas, engine) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.engine = engine;
    this.portraits = {};
    this.hoverWorld = null;
    this.time = 0;

    this._preloadPortraits();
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

    // 1. Deep gothic forest-valley ground
    const bg = c.createRadialGradient(WORLD.width * 0.5, WORLD.height * 0.45, 90, WORLD.width * 0.5, WORLD.height * 0.5, 820);
    bg.addColorStop(0, '#231c18');
    bg.addColorStop(0.55, '#17120f');
    bg.addColorStop(1, '#0c0908');
    c.fillStyle = bg;
    c.fillRect(0, 0, WORLD.width, WORLD.height);

    // Subtle mossy & stony ground patches
    for (let i = 0; i < 65; i++) {
      const rx = ((i * 197) % 1240) + 20;
      const ry = ((i * 313) % 680) + 20;
      const rr = 26 + (i % 5) * 16;
      const g = c.createRadialGradient(rx, ry, 2, rx, ry, rr);
      g.addColorStop(0, i % 2 === 0 ? 'rgba(42, 54, 38, 0.20)' : 'rgba(54, 34, 24, 0.18)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      c.fillStyle = g;
      c.beginPath();
      c.arc(rx, ry, rr, 0, Math.PI * 2);
      c.fill();
    }

    // 2. Winding cobblestone road (shadow -> curb -> stone bed -> mortar lines)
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
    drawPathStroke(WORLD.roadWidth + 8, '#3f3227');
    drawPathStroke(WORLD.roadWidth, '#2b231e');
    drawPathStroke(WORLD.roadWidth - 12, '#342a24');

    // Subtle dashed center rune seam
    c.save();
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.lineWidth = 2;
    c.setLineDash([10, 18]);
    c.strokeStyle = 'rgba(185, 138, 68, 0.16)';
    c.beginPath();
    map.waypoints.forEach((pt, idx) => {
      if (idx === 0) c.moveTo(pt.x, pt.y);
      else c.lineTo(pt.x, pt.y);
    });
    c.stroke();
    c.restore();

    // 3. Entrance Portal (left)
    const p = map.portal;
    const pg = c.createRadialGradient(p.x, p.y, 4, p.x, p.y, 46);
    pg.addColorStop(0, 'rgba(196, 36, 52, 0.85)');
    pg.addColorStop(0.55, 'rgba(109, 16, 24, 0.45)');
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

    // 4. Gothic Sanctuary Gate (right)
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

    // 5. Gothic deadwood trees & stone pillars
    for (const tr of map.trees) {
      c.fillStyle = 'rgba(0, 0, 0, 0.48)';
      c.beginPath();
      c.ellipse(tr.x + 5, tr.y + 8, tr.r * 0.85, tr.r * 0.5, 0, 0, Math.PI * 2);
      c.fill();

      const tg = c.createRadialGradient(tr.x - 6, tr.y - 6, 4, tr.x, tr.y, tr.r);
      tg.addColorStop(0, '#2a3626');
      tg.addColorStop(0.7, '#182016');
      tg.addColorStop(1, '#0d120c');
      c.fillStyle = tg;
      c.beginPath();
      c.arc(tr.x, tr.y, tr.r, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = 'rgba(94, 68, 33, 0.35)';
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

    ctx.save();
    ctx.clearRect(0, 0, WORLD.width, WORLD.height);
    ctx.translate(eng.shakeOffset.x, eng.shakeOffset.y);

    // 1. Static terrain + road
    ctx.drawImage(this.staticMap, 0, 0);

    // 2. Flickering braziers
    for (const b of eng.map.braziers) {
      const flicker = 0.85 + Math.sin(this.time * 9 + b.x) * 0.15;
      const g = ctx.createRadialGradient(b.x, b.y, 2, b.x, b.y, 38 * flicker);
      g.addColorStop(0, 'rgba(255, 168, 72, 0.55)');
      g.addColorStop(0.5, 'rgba(214, 72, 34, 0.22)');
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

      ctx.fillStyle = '#ffbd59';
      ctx.beginPath();
      ctx.arc(b.x, b.y, 3.3 * flicker, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Oracle aura rings & selected tower range
    for (const t of eng.towers) {
      if (t.typeId === 'oracle') {
        const stats = t.def.tiers[t.tier];
        ctx.save();
        ctx.strokeStyle = 'rgba(242, 184, 87, 0.22)';
        ctx.fillStyle = 'rgba(242, 184, 87, 0.045)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(t.x, t.y, stats.auraRange, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    if (eng.selectedPadId !== null) {
      const pad = eng.pads.find((p) => p.id === eng.selectedPadId);
      if (pad && pad.tower) {
        const rng = pad.tower.def.tiers[pad.tower.tier].range;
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
      }
    }

    // 4. Tower pads
    for (const pad of eng.pads) {
      const isSelected = eng.selectedPadId === pad.id;
      const isHovered =
        this.hoverWorld && Math.hypot(this.hoverWorld.x - pad.x, this.hoverWorld.y - pad.y) <= 28;
      this._drawPad(ctx, pad, isSelected, isHovered);
    }

    // 5. Built towers
    for (const t of eng.towers) {
      this._drawTower(ctx, t);
    }

    // 6. Enemies
    const sortedEnemies = [...eng.enemies].sort((a, b) => a.y - b.y);
    for (const e of sortedEnemies) {
      this._drawEnemy(ctx, e);
    }

    // 7. Beams & Projectiles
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
      ctx.save();
      ctx.fillStyle = p.tower.def.color;
      ctx.shadowColor = p.tower.def.color;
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

    // 8. Rings, Particles & Floating Text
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

    // 9. Armed Joker Spell Reticle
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
    }

    ctx.restore();
  }

  _drawPad(ctx, pad, isSelected, isHovered) {
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.ellipse(pad.x, pad.y + 4, 27, 21, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = pad.tower ? '#1b1410' : isHovered ? '#2f231a' : '#221a14';
    ctx.strokeStyle = isSelected ? '#fae2a8' : isHovered ? '#e8c374' : '#7b5b2e';
    ctx.lineWidth = isSelected ? 2.6 : 1.6;
    ctx.beginPath();
    ctx.arc(pad.x, pad.y, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (!pad.tower) {
      ctx.strokeStyle = 'rgba(232, 195, 116, 0.45)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(pad.x - 7, pad.y);
      ctx.lineTo(pad.x + 7, pad.y);
      ctx.moveTo(pad.x, pad.y - 7);
      ctx.lineTo(pad.x, pad.y + 7);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawTower(ctx, t) {
    ctx.save();
    const yOff = -t.recoil * 3;

    // Haste aura
    if (t.hasteTimer > 0) {
      ctx.strokeStyle = 'rgba(250, 226, 168, 0.75)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(t.x, t.y + yOff, 27 + Math.sin(this.time * 10) * 2, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Portrait medallion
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

    // Brass bezel
    ctx.strokeStyle = t.tier === 2 ? '#fae2a8' : t.tier === 1 ? '#e8c374' : '#b98a44';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(t.x, t.y + yOff, r, 0, Math.PI * 2);
    ctx.stroke();

    // Tier pips (I, II, III)
    for (let i = 0; i <= t.tier; i++) {
      const px = t.x - t.tier * 4 + i * 8;
      const py = t.y + 24;
      ctx.fillStyle = '#fae2a8';
      ctx.strokeStyle = '#0c0907';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(px, py, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }

  _drawEnemy(ctx, e) {
    ctx.save();
    const r = e.def.radius;

    // Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.ellipse(e.x, e.y + r * 0.72, r * 0.85, r * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();

    // Body or Boss Portrait Medallion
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
      ctx.strokeStyle = '#0c0907';
      ctx.lineWidth = 1.8;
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
