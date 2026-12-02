// ============================================================================
// RIFTWARD — 2.5D Hand-Painted PNGs + Articulated Multi-Layer Illustrations
// Combines Vision-extracted RGBA PNGs for towers/knights/minions/siege cart
// with sculpted ink-outlined 2.5D art for heavy creatures, bosses & Champion.
// ============================================================================

const SPRITE_PATHS = {
  tower_archer: 'assets/sprites/towers/tower_archer.png',
  tower_barracks: 'assets/sprites/towers/tower_barracks.png',
  tower_mage: 'assets/sprites/towers/tower_mage.png',
  tower_artillery: 'assets/sprites/towers/tower_artillery.png',
  tower_frost: 'assets/sprites/towers/tower_frost.png',
  tower_shrine: 'assets/sprites/towers/tower_shrine.png',
  guard_knight: 'assets/sprites/units/guard_knight.png',
  enemy_minion_melee: 'assets/sprites/enemies/enemy_minion_melee.png',
  enemy_minion_caster: 'assets/sprites/enemies/enemy_minion_caster.png',
  enemy_raptor: 'assets/sprites/enemies/enemy_raptor.png',
  enemy_siege_cannon: 'assets/sprites/enemies/enemy_siege_cannon.png',
};

const IMAGES = {};
for (const [key, src] of Object.entries(SPRITE_PATHS)) {
  const img = new Image();
  img.src = src;
  IMAGES[key] = img;
}

const PORTRAIT_CACHE = new Map();

function isImgReady(img) {
  return img && img.complete && img.naturalWidth > 0;
}

function drawGroundShadow(ctx, x, y, rx, ry, alpha = 0.44) {
  ctx.save();
  ctx.fillStyle = `rgba(4, 10, 14, ${alpha})`;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function inkStyle(ctx, lw = 2) {
  ctx.strokeStyle = '#10131b';
  ctx.lineWidth = lw;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
}

export function drawTowerSprite(ctx, t, time = 0) {
  const x = t.x;
  const y = t.y;
  const tier = t.tier || 0;
  const branch = t.branch || null;
  const aim = typeof t.aimAngle === 'number' ? t.aimAngle : -0.4;
  const recoil = t.recoil || 0;
  const stats = branch && t.def?.branches?.[branch] ? t.def.branches[branch] : null;
  const branchColor = stats?.color || '#0ac8b9';

  ctx.save();
  drawGroundShadow(ctx, x, y + 18, 30, 13, 0.46);

  // Haste aura
  if (t.hasteTimer > 0) {
    ctx.strokeStyle = 'rgba(10, 200, 185, 0.88)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(x, y + 11, 34 + Math.sin(time * 9) * 2.5, 19 + Math.sin(time * 9) * 1.4, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Tier / Branch pedestal ring
  if (tier >= 1) {
    ctx.save();
    ctx.strokeStyle = tier === 2 ? branchColor : '#e6c678';
    ctx.shadowColor = tier === 2 ? branchColor : '#c89b3c';
    ctx.shadowBlur = tier === 2 ? 14 : 7;
    ctx.lineWidth = tier === 2 ? 2.6 : 1.8;
    ctx.beginPath();
    ctx.ellipse(x, y + 13, 31, 17, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Hand-painted 256x256 tower PNG with squash-and-stretch recoil
  const img = IMAGES[`tower_${t.typeId}`];
  const size = 82 * (1 + tier * 0.08);
  const sx = 1 + recoil * 0.09;
  const sy = 1 - recoil * 0.09;

  ctx.save();
  ctx.translate(x, y + 18);
  ctx.scale(sx, sy);
  if (isImgReady(img)) {
    ctx.drawImage(img, -size / 2, -size + 2, size, size);
  } else {
    ctx.fillStyle = t.def?.color || '#c89b3c';
    ctx.beginPath();
    ctx.arc(0, -22, 19, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Subtle breathing arcane crystal glow for mage/frost/shrine
  if (t.typeId === 'mage' || t.typeId === 'frost' || t.typeId === 'shrine') {
    const pulse = 0.25 + 0.15 * Math.sin(time * 4 + x);
    const gCol = tier === 2 ? branchColor : t.def?.color || '#0ac8b9';
    ctx.save();
    ctx.globalAlpha = pulse;
    const gg = ctx.createRadialGradient(x, y - 34, 2, x, y - 34, 24);
    gg.addColorStop(0, gCol);
    gg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gg;
    ctx.beginPath();
    ctx.arc(x, y - 34, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Directional firing / cast flash
  if (recoil > 0.5 && t.typeId !== 'barracks') {
    const fx = x + Math.cos(aim) * 26;
    const fy = y - 18 + Math.sin(aim) * 18;
    const flashCol = branchColor || t.def?.color || '#ffd269';
    ctx.save();
    ctx.globalAlpha = (recoil - 0.5) * 1.9;
    ctx.shadowColor = flashCol;
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#fff9e6';
    ctx.beginPath();
    ctx.arc(fx, fy, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Sv.3 Branch emblem badge
  if (tier === 2 && stats?.badge) {
    ctx.fillStyle = '#09141e';
    ctx.strokeStyle = branchColor;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(x + 24, y - 36, 10.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f0e6d2';
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(stats.badge, x + 24, y - 35.5);
  }

  // Tier pips beneath tower
  for (let i = 0; i <= tier; i++) {
    const px = x - tier * 5.5 + i * 11;
    const py = y + 23;
    ctx.fillStyle = tier === 2 ? branchColor : '#f0c75e';
    ctx.strokeStyle = '#09121a';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(px, py, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

export function drawGuardSprite(ctx, g, time = 0) {
  const x = g.x;
  const y = g.y;
  const branch = g.tower?.branch;
  const ringCol = branch === 'a' ? '#f0c75e' : branch === 'b' ? '#0ac8b9' : '#3b82f6';
  const swing = g.engagedEnemyId ? Math.sin(time * 13 + g.id) * 0.14 : 0;
  const bob = g.engagedEnemyId ? Math.abs(Math.sin(time * 13 + g.id)) * 2 : 0;

  ctx.save();
  drawGroundShadow(ctx, x, y + 8, 13, 6);

  ctx.strokeStyle = ringCol;
  ctx.globalAlpha = 0.72;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(x, y + 7, 14, 6.5, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;

  const img = IMAGES.guard_knight;
  const size = 40;
  ctx.save();
  ctx.translate(x, y + 8 - bob);
  ctx.rotate(swing);
  if (isImgReady(img)) {
    ctx.drawImage(img, -size / 2, -size + 2, size, size);
  } else {
    ctx.fillStyle = ringCol;
    ctx.beginPath();
    ctx.arc(0, -10, 9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  const ratio = Math.max(0, g.hp / g.maxHp);
  ctx.fillStyle = 'rgba(6, 12, 18, 0.88)';
  ctx.fillRect(x - 12, y - 34, 24, 3.8);
  ctx.fillStyle = '#38d97c';
  ctx.fillRect(x - 12, y - 34, 24 * ratio, 3.8);
  ctx.restore();
}

// ----------------------------------------------------------------------------
// Articulated 2.5D Playable Champion Hero — Aurelia, Vadi Muhafizi
// ----------------------------------------------------------------------------
function drawHeroIllustration(ctx, time, swingPhase, walkPhase, skillFlash) {
  const capeWave = Math.sin(time * 6 + walkPhase) * 3.5;
  const legStride = Math.sin(walkPhase) * 4;
  inkStyle(ctx, 2.0);

  // Flowing Emerald & Gold Champion Cape
  const capeGrad = ctx.createLinearGradient(-16, -24, -14, 4);
  capeGrad.addColorStop(0, '#1e8a5e');
  capeGrad.addColorStop(1, '#0c4732');
  ctx.fillStyle = capeGrad;
  ctx.beginPath();
  ctx.moveTo(-4, -22);
  ctx.quadraticCurveTo(-21, -14 + capeWave * 0.4, -19, 2 + capeWave);
  ctx.lineTo(-4, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Gold cape trim
  ctx.strokeStyle = '#e6c678';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-18, 1 + capeWave);
  ctx.lineTo(-4, -1);
  ctx.stroke();
  inkStyle(ctx, 2.0);

  // Armored Greaves / Legs
  for (const [lx, off] of [[-5, legStride], [4, -legStride]]) {
    ctx.fillStyle = '#26425c';
    ctx.beginPath();
    ctx.roundRect(lx - 3, -7 + off * 0.35, 6.5, 11, 2.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#d9ad54';
    ctx.fillRect(lx - 2.5, -5 + off * 0.35, 5.5, 3);
  }

  // Hextech Cobalt & Brass Cuirass Torso
  const armorGrad = ctx.createLinearGradient(0, -26, 0, -5);
  armorGrad.addColorStop(0, '#366894');
  armorGrad.addColorStop(0.55, '#1e3e5c');
  armorGrad.addColorStop(1, '#122436');
  ctx.fillStyle = armorGrad;
  ctx.beginPath();
  ctx.roundRect(-10, -25, 20, 20, 5);
  ctx.fill();
  ctx.stroke();

  // Chest Arcane Core & Gold Harness
  ctx.fillStyle = '#c89b3c';
  ctx.beginPath();
  ctx.moveTo(-8, -22);
  ctx.lineTo(0, -14);
  ctx.lineTo(8, -22);
  ctx.lineTo(6, -25);
  ctx.lineTo(-6, -25);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#24f0df';
  ctx.beginPath();
  ctx.arc(0, -19, 2.8, 0, Math.PI * 2);
  ctx.fill();

  // Winged Shoulder Pauldrons
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#d9ad54';
    ctx.beginPath();
    ctx.ellipse(side * 10.5, -21, 5.5, 4.2, side * -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Winged Paladin Helm & Head
  const helmGrad = ctx.createLinearGradient(0, -40, 0, -25);
  helmGrad.addColorStop(0, '#f0d796');
  helmGrad.addColorStop(1, '#8c6b29');
  ctx.fillStyle = helmGrad;
  ctx.beginPath();
  ctx.arc(0, -31, 8.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Helmet Crest Plume
  ctx.fillStyle = '#0ac8b9';
  ctx.beginPath();
  ctx.moveTo(-2, -39);
  ctx.quadraticCurveTo(-12, -45, -14, -33);
  ctx.quadraticCurveTo(-7, -34, -1, -37);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Visor & glowing cyan eyes
  ctx.fillStyle = '#0b1622';
  ctx.beginPath();
  ctx.roundRect(-1, -33, 8, 4.5, 2);
  ctx.fill();
  ctx.fillStyle = '#5ef7ff';
  ctx.beginPath();
  ctx.arc(4.2, -30.8, 1.5, 0, Math.PI * 2);
  ctx.fill();

  // Glowing Turquoise Rune Greatsword (animated swing)
  ctx.save();
  ctx.translate(9, -17);
  ctx.rotate(-0.45 + swingPhase * 1.45);
  ctx.save();
  ctx.shadowColor = skillFlash ? '#ffd86b' : '#0ac8b9';
  ctx.shadowBlur = skillFlash ? 16 : 8;
  const bladeGrad = ctx.createLinearGradient(0, 0, 22, -22);
  bladeGrad.addColorStop(0, '#b5fff8');
  bladeGrad.addColorStop(0.5, skillFlash ? '#ffe07d' : '#18d9c8');
  bladeGrad.addColorStop(1, '#ffffff');
  ctx.fillStyle = bladeGrad;
  ctx.beginPath();
  ctx.moveTo(0, -2);
  ctx.lineTo(22, -20);
  ctx.lineTo(25, -24);
  ctx.lineTo(19, -22);
  ctx.lineTo(-2, 1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#e6c678';
  ctx.beginPath();
  ctx.roundRect(-4, -4, 8, 3.5, 1.5);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Ornate Sunburst Kite Shield (front arm)
  ctx.save();
  ctx.translate(-9, -15);
  const shGrad = ctx.createLinearGradient(-5, -8, 5, 8);
  shGrad.addColorStop(0, '#2a5a85');
  shGrad.addColorStop(1, '#12283d');
  ctx.fillStyle = shGrad;
  ctx.beginPath();
  ctx.moveTo(-6, -8);
  ctx.lineTo(6, -8);
  ctx.lineTo(6, 1);
  ctx.lineTo(0, 9);
  ctx.lineTo(-6, 1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#f0d796';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = '#f0c75e';
  ctx.beginPath();
  ctx.arc(0, -2, 2.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawHeroSprite(ctx, hero, time = 0, commandMode = false) {
  const x = hero.x;
  const y = hero.y;

  ctx.save();
  if (!hero.alive) {
    ctx.globalAlpha = 0.72;
    ctx.strokeStyle = '#0ac8b9';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.ellipse(x, y + 6, 18, 10, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#09141e';
    ctx.beginPath();
    ctx.arc(x, y - 8, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f0d796';
    ctx.font = '700 11px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${Math.ceil(hero.respawnTimer)}s`, x, y - 7.5);
    ctx.restore();
    return;
  }

  drawGroundShadow(ctx, x, y + 9, 17, 7.5, 0.5);

  const pulse = 1 + Math.sin(time * 5) * 0.08;
  ctx.save();
  ctx.strokeStyle = commandMode ? '#24f0df' : '#f0c75e';
  ctx.shadowColor = commandMode ? '#0ac8b9' : '#c89b3c';
  ctx.shadowBlur = commandMode ? 14 : 7;
  ctx.lineWidth = commandMode ? 2.6 : 1.8;
  ctx.beginPath();
  ctx.ellipse(x, y + 8, 20 * pulse, 10 * pulse, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  if (hero.moving && hero.targetPos) {
    ctx.save();
    ctx.strokeStyle = 'rgba(10, 200, 185, 0.45)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(x, y + 4);
    ctx.lineTo(hero.targetPos.x, hero.targetPos.y + 4);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = '#0ac8b9';
    ctx.beginPath();
    ctx.ellipse(hero.targetPos.x, hero.targetPos.y + 4, 10 + Math.sin(time * 8) * 2, 5 + Math.sin(time * 8), 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  const bob = hero.moving ? Math.abs(Math.sin(time * 12)) * 3.5 : Math.sin(time * 3) * 1.2;
  const walkPhase = hero.moving ? time * 12 : 0;
  const swingPhase = hero.attackAnim > 0 ? Math.sin((1 - hero.attackAnim) * Math.PI) * 1.1 : 0;

  ctx.save();
  ctx.translate(x, y + 6 - bob);
  ctx.scale(hero.facingX >= 0 ? 1.15 : -1.15, 1.15);
  drawHeroIllustration(ctx, time, swingPhase, walkPhase, hero.skillAnim > 0);
  ctx.restore();

  const bw = 40;
  const bh = 5;
  const bx = x - bw / 2 + 4;
  const by = y - bob - 48;
  const ratio = Math.max(0, hero.hp / hero.maxHp);

  ctx.fillStyle = 'rgba(7, 15, 22, 0.92)';
  ctx.strokeStyle = '#c89b3c';
  ctx.lineWidth = 1;
  ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
  ctx.strokeRect(bx - 1, by - 1, bw + 2, bh + 2);
  ctx.fillStyle = '#0ac8b9';
  ctx.fillRect(bx, by, bw * ratio, bh);

  ctx.fillStyle = '#0e1e2c';
  ctx.strokeStyle = '#f0d796';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(bx - 6, by + 2.5, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#f0d796';
  ctx.font = '800 9px Outfit, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(hero.level), bx - 6, by + 2.8);

  ctx.restore();
}

// ----------------------------------------------------------------------------
// Articulated Multi-Layer 2.5D Illustrations for Heavy Enemies & Bosses
// ----------------------------------------------------------------------------
function drawIllustratedCreature(ctx, type, r, time, id, flash) {
  inkStyle(ctx, type.startsWith('boss_') ? 2.4 : 2.0);
  const stride = Math.sin(time * 9 + id);

  if (type === 'voidling') {
    const wing = Math.sin(time * 26 + id) * 6;
    ctx.strokeStyle = '#230b3d';
    ctx.lineWidth = 2.2;
    for (const lx of [-7, -1, 5]) {
      ctx.beginPath();
      ctx.moveTo(lx, 2);
      ctx.lineTo(lx - 3, 9 + stride * 2.5);
      ctx.stroke();
    }
    inkStyle(ctx, 1.9);

    ctx.fillStyle = 'rgba(204, 120, 255, 0.56)';
    ctx.beginPath();
    ctx.ellipse(-5, -r * 0.72 + wing * 0.25, 11, 5, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const cg = ctx.createRadialGradient(-3, -5, 2, 0, 0, r + 4);
    cg.addColorStop(0, flash ? '#ffffff' : '#b86bff');
    cg.addColorStop(0.6, flash ? '#ffffff' : '#6e28b8');
    cg.addColorStop(1, flash ? '#ffffff' : '#2d0c54');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(0, 0, r + 3, r * 0.78, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#e0a6ff';
    ctx.lineWidth = 1.3;
    for (const px of [-5, 1]) {
      ctx.beginPath();
      ctx.arc(px, 0, r * 0.55, -0.85, 0.85);
      ctx.stroke();
    }

    inkStyle(ctx, 1.7);
    ctx.fillStyle = '#331257';
    ctx.beginPath();
    ctx.moveTo(r - 1, -3);
    ctx.lineTo(r + 8, -6);
    ctx.lineTo(r + 4, 0);
    ctx.lineTo(r + 8, 5);
    ctx.lineTo(r - 1, 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ff4de3';
    ctx.beginPath();
    ctx.arc(7, -3, 2.4, 0, Math.PI * 2);
    ctx.arc(9, 1.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'krug_golem') {
    const armSwing = stride * 3;
    ctx.fillStyle = flash ? '#fff' : '#535e50';
    ctx.beginPath();
    ctx.roundRect(-6, -4 - armSwing, 11, 14, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = flash ? '#fff' : '#434d40';
    ctx.beginPath();
    ctx.roundRect(-10, r * 0.35 + stride * 2, 9, 10, 3);
    ctx.roundRect(2, r * 0.35 - stride * 2, 9, 10, 3);
    ctx.fill();
    ctx.stroke();

    const g = ctx.createLinearGradient(-r, -r, r, r);
    g.addColorStop(0, flash ? '#fff' : '#96a390');
    g.addColorStop(0.55, flash ? '#fff' : '#657060');
    g.addColorStop(1, flash ? '#fff' : '#3a4237');
    ctx.fillStyle = g;
    ctx.beginPath();
    const pts = [
      [-r * 0.9, -r * 0.55], [-r * 0.3, -r * 0.98], [r * 0.55, -r * 0.9],
      [r * 0.95, -r * 0.2], [r * 0.8, r * 0.6], [-r * 0.7, r * 0.65],
    ];
    pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#388e44';
    ctx.beginPath();
    ctx.ellipse(-2, -r * 0.68, r * 0.72, r * 0.34, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#5ec468';
    ctx.beginPath();
    ctx.ellipse(-4, -r * 0.75, r * 0.4, r * 0.16, -0.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#ff9d3b';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-8, -2);
    ctx.lineTo(-2, 3);
    ctx.lineTo(-5, 9);
    ctx.stroke();
    ctx.fillStyle = '#ffb84d';
    ctx.beginPath();
    ctx.arc(6, -5, 2.8, 0, Math.PI * 2);
    ctx.arc(12, -4, 2.4, 0, Math.PI * 2);
    ctx.fill();

    inkStyle(ctx, 2.0);
    ctx.fillStyle = flash ? '#fff' : '#7b8776';
    ctx.beginPath();
    ctx.roundRect(4, 0 + armSwing, 13, 14, 5);
    ctx.fill();
    ctx.stroke();
  } else if (type === 'boss_alpha') {
    ctx.fillStyle = flash ? '#fff' : '#801922';
    ctx.beginPath();
    ctx.moveTo(-r * 0.7, 2);
    ctx.quadraticCurveTo(-r * 1.4, -10 + stride * 4, -r * 1.25, -18 + stride * 4);
    ctx.quadraticCurveTo(-r * 0.9, -8, -r * 0.55, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = flash ? '#fff' : '#63151d';
    ctx.beginPath();
    ctx.roundRect(-14, r * 0.45 + stride * 3, 10, 14, 4);
    ctx.roundRect(6, r * 0.45 - stride * 3, 10, 14, 4);
    ctx.fill();
    ctx.stroke();

    const bodyG = ctx.createRadialGradient(-4, -4, 4, 0, 0, r);
    bodyG.addColorStop(0, flash ? '#fff' : '#cf3844');
    bodyG.addColorStop(1, flash ? '#fff' : '#571219');
    ctx.fillStyle = bodyG;
    ctx.beginPath();
    ctx.ellipse(-2, 0, r * 0.98, r * 0.78, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = flash ? '#fff' : '#e04856';
    ctx.beginPath();
    ctx.moveTo(-10, -r * 0.72);
    ctx.lineTo(-2, -r * 1.05);
    ctx.lineTo(5, -r * 0.78);
    ctx.lineTo(14, -r * 0.95);
    ctx.lineTo(16, -r * 0.45);
    ctx.lineTo(-8, -r * 0.45);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#4e5866';
    ctx.beginPath();
    ctx.ellipse(-2, -4, 12, 9, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#cfd8e3';
    ctx.beginPath();
    ctx.moveTo(-7, -11);
    ctx.lineTo(-4, -22);
    ctx.lineTo(1, -11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = flash ? '#fff' : '#a82834';
    ctx.beginPath();
    ctx.ellipse(14, -6, 13, 10, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fff6e0';
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(20, 5);
    ctx.lineTo(22, 0);
    ctx.moveTo(23, -1);
    ctx.lineTo(25, 4);
    ctx.lineTo(27, -1);
    ctx.fill();

    ctx.fillStyle = '#ffe055';
    ctx.beginPath();
    ctx.arc(17, -9, 3.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'boss_drake') {
    const flap = Math.sin(time * 8 + id) * 14;
    ctx.fillStyle = flash ? '#fff' : '#7a1916';
    ctx.beginPath();
    ctx.moveTo(2, -8);
    ctx.lineTo(-22, -34 + flap * 0.8);
    ctx.lineTo(-32, -16 + flap * 0.5);
    ctx.lineTo(-10, -2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = flash ? '#fff' : '#a82720';
    ctx.beginPath();
    ctx.moveTo(-14, 4);
    ctx.quadraticCurveTo(-32, 12 - flap * 0.2, -40, -2 - flap * 0.3);
    ctx.quadraticCurveTo(-28, 4, -14, -2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffaa33';
    ctx.beginPath();
    ctx.arc(-40, -2 - flap * 0.3, 5, 0, Math.PI * 2);
    ctx.fill();

    const dg = ctx.createRadialGradient(0, -2, 4, 0, 0, r);
    dg.addColorStop(0, flash ? '#fff' : '#eb523b');
    dg.addColorStop(1, flash ? '#fff' : '#781813');
    ctx.fillStyle = dg;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.95, r * 0.68, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f0a848';
    ctx.beginPath();
    ctx.ellipse(3, 6, r * 0.62, r * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = flash ? '#fff' : '#b82e24';
    ctx.beginPath();
    ctx.moveTo(-2, -4);
    ctx.lineTo(-28, -26 + flap);
    ctx.lineTo(-34, -4 + flap * 0.6);
    ctx.lineTo(-14, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#f0c75e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-2, -4);
    ctx.lineTo(-28, -26 + flap);
    ctx.stroke();

    inkStyle(ctx, 2.2);
    ctx.fillStyle = flash ? '#fff' : '#d6412f';
    ctx.beginPath();
    ctx.ellipse(19, -11, 13, 9.5, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f0d796';
    ctx.beginPath();
    ctx.moveTo(13, -18);
    ctx.lineTo(3, -31);
    ctx.lineTo(18, -19);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffe55c';
    ctx.beginPath();
    ctx.arc(22, -13, 3.2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const sway = Math.sin(time * 4 + id) * 3;
    ctx.fillStyle = 'rgba(130, 50, 220, 0.45)';
    ctx.beginPath();
    ctx.ellipse(0, r * 0.65, r * 1.15, r * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();

    for (const side of [-1, 1]) {
      ctx.fillStyle = flash ? '#fff' : '#4a1b7d';
      ctx.beginPath();
      ctx.moveTo(side * 16, 4);
      ctx.lineTo(side * 34, -8 + sway * side);
      ctx.lineTo(side * 28, -22 + sway * side);
      ctx.lineTo(side * 20, -4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    const bg = ctx.createRadialGradient(0, -6, 5, 0, 0, r * 1.05);
    bg.addColorStop(0, flash ? '#fff' : '#8542d4');
    bg.addColorStop(0.65, flash ? '#fff' : '#4a1d82');
    bg.addColorStop(1, flash ? '#fff' : '#210a3d');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.ellipse(0, -2, r * 0.94, r * 1.02, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#c77dff';
    ctx.beginPath();
    ctx.moveTo(-18, -r + 6);
    ctx.lineTo(-14, -r - 14);
    ctx.lineTo(-6, -r + 2);
    ctx.lineTo(0, -r - 20);
    ctx.lineTo(6, -r + 2);
    ctx.lineTo(14, -r - 14);
    ctx.lineTo(18, -r + 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#0ac8b9';
    for (const [ex, ey, er] of [[-7, -10, 3.2], [7, -10, 3.2], [-12, -4, 2.3], [12, -4, 2.3]]) {
      ctx.beginPath();
      ctx.arc(ex, ey, er, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ff4de3';
    ctx.beginPath();
    ctx.arc(-4, -3, 2.4, 0, Math.PI * 2);
    ctx.arc(4, -3, 2.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#180529';
    ctx.beginPath();
    ctx.ellipse(2, 10, 12, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#5ef7ff';
    for (const fx of [-6, 0, 6]) {
      ctx.beginPath();
      ctx.moveTo(fx - 2, 5);
      ctx.lineTo(fx, 11);
      ctx.lineTo(fx + 2, 5);
      ctx.fill();
    }
  }
}

export function drawEnemySprite(ctx, e, time = 0) {
  const x = e.x;
  const y = e.y;
  const r = e.def.radius;
  const dir = e.facingX >= 0 ? 1 : -1;
  const bob = e.freezeTimer > 0 ? 0 : Math.abs(Math.sin(time * 9 + e.id)) * 3.2;
  const tilt = e.freezeTimer > 0 ? 0 : Math.sin(time * 9 + e.id) * 0.06;

  ctx.save();
  drawGroundShadow(ctx, x, y + r * 0.72, r * 1.0, r * 0.46, 0.45);

  if (e.def.boss) {
    const auraCol = e.typeId === 'boss_baron' ? 'rgba(176, 82, 255, 0.65)' : 'rgba(235, 72, 86, 0.65)';
    const pulse = 1 + Math.sin(time * 5) * 0.07;
    ctx.save();
    ctx.strokeStyle = auraCol;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(x, y + r * 0.68, r * 1.15 * pulse, r * 0.52 * pulse, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  const img = IMAGES[`enemy_${e.typeId}`];
  const sizeMap = {
    minion_melee: 48,
    minion_caster: 50,
    raptor: 52,
    siege_cannon: 62,
  };
  const spriteSize = sizeMap[e.typeId] || 50;

  ctx.save();
  if (isImgReady(img)) {
    ctx.translate(x, y + r * 0.68 - bob);
    ctx.scale(dir, 1);
    ctx.rotate(tilt);
    if (e.hitFlash > 0) ctx.filter = 'brightness(1.85)';
    ctx.drawImage(img, -spriteSize / 2, -spriteSize + 2, spriteSize, spriteSize);
    ctx.filter = 'none';
  } else {
    ctx.translate(x, y - bob);
    ctx.scale(dir, 1);
    drawIllustratedCreature(ctx, e.typeId, r, time, e.id, e.hitFlash > 0);
  }
  ctx.restore();

  if (e.freezeTimer > 0) {
    ctx.save();
    ctx.strokeStyle = '#9be8ff';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(x, y - bob, r + 4, r * 0.85 + 4, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(140, 227, 255, 0.25)';
    ctx.fill();
    ctx.restore();
  } else if (e.slowTimer > 0) {
    ctx.strokeStyle = 'rgba(110, 200, 245, 0.78)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(x, y - bob, r + 3, r * 0.85 + 3, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (e.burnTimer > 0) {
    ctx.fillStyle = '#ff7b3b';
    ctx.beginPath();
    ctx.arc(x + r * 0.7, y - bob - r * 0.7, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  if (e.shredTimer > 0) {
    ctx.fillStyle = '#c58af9';
    ctx.beginPath();
    ctx.arc(x - r * 0.7, y - bob - r * 0.7, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  if (e.arcaneMarkTimer > 0) {
    ctx.fillStyle = '#38e8ff';
    ctx.beginPath();
    ctx.arc(x, y - bob + r * 0.68, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  const bw = e.def.boss ? 58 : 34;
  const bh = e.def.boss ? 6 : 4.2;
  const topOffset = isImgReady(img) ? spriteSize * 0.74 : r + 14;
  const bx = x - bw / 2;
  const by = y - bob - topOffset;
  const ratio = Math.max(0, e.hp / e.maxHp);
  ctx.fillStyle = 'rgba(6, 10, 14, 0.9)';
  ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
  ctx.fillStyle = e.def.boss ? '#ff4757' : ratio > 0.45 ? '#38d97c' : '#ff6b4a';
  ctx.fillRect(bx, by, bw * ratio, bh);

  ctx.restore();
}

export function getTowerIconUrl(typeId) {
  const key = `tower_${typeId}`;
  return SPRITE_PATHS[key] || '';
}

export function getEnemyIconUrl(typeId) {
  const key = `enemy_${typeId}`;
  if (SPRITE_PATHS[key]) return SPRITE_PATHS[key];
  if (PORTRAIT_CACHE.has(key)) return PORTRAIT_CACHE.get(key);

  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const cx = c.getContext('2d');
  cx.translate(64, 68);
  const scaleMap = {
    voidling: 2.2,
    krug_golem: 1.75,
    boss_alpha: 1.35,
    boss_drake: 1.15,
    boss_baron: 1.15,
  };
  const radMap = {
    voidling: 14,
    krug_golem: 19,
    boss_alpha: 25,
    boss_drake: 27,
    boss_baron: 30,
  };
  const sc = scaleMap[typeId] || 1.5;
  cx.scale(sc, sc);
  drawIllustratedCreature(cx, typeId, radMap[typeId] || 18, 0.6, 1, false);
  const url = c.toDataURL('image/png');
  PORTRAIT_CACHE.set(key, url);
  return url;
}

export function getHeroIconUrl() {
  if (PORTRAIT_CACHE.has('hero_warden')) return PORTRAIT_CACHE.get('hero_warden');
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const cx = c.getContext('2d');
  cx.translate(60, 98);
  cx.scale(2.15, 2.15);
  drawHeroIllustration(cx, 0.4, 0.15, 0, false);
  const url = c.toDataURL('image/png');
  PORTRAIT_CACHE.set('hero_warden', url);
  return url;
}
