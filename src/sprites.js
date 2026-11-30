// ============================================================================
// RIFTWARD — 2.5D Hand-Painted Sprites & Painterly Boss/Enemy Renderer
// Uses Vision-extracted 256x256 RGBA PNGs for all 6 towers, knights & base
// enemies, plus richly shaded multi-layered 2.5D art for heavy units/bosses.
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
};

const IMAGES = {};
for (const [key, src] of Object.entries(SPRITE_PATHS)) {
  const img = new Image();
  img.src = src;
  IMAGES[key] = img;
}

const ICON_CACHE = new Map();

function isImgReady(img) {
  return img && img.complete && img.naturalWidth > 0;
}

function drawGroundShadow(ctx, x, y, rx, ry) {
  ctx.save();
  ctx.fillStyle = 'rgba(4, 10, 14, 0.44)';
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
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
  drawGroundShadow(ctx, x, y + 17, 28, 12);

  // Haste aura
  if (t.hasteTimer > 0) {
    ctx.strokeStyle = 'rgba(240, 230, 210, 0.85)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(x, y + 10, 32 + Math.sin(time * 9) * 2, 18 + Math.sin(time * 9) * 1.2, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Tier / Branch pedestal ring
  if (tier >= 1) {
    ctx.save();
    ctx.strokeStyle = tier === 2 ? branchColor : '#e6c678';
    ctx.shadowColor = tier === 2 ? branchColor : '#c89b3c';
    ctx.shadowBlur = tier === 2 ? 12 : 6;
    ctx.lineWidth = tier === 2 ? 2.6 : 1.8;
    ctx.beginPath();
    ctx.ellipse(x, y + 12, 29, 16, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Render hand-painted 256x256 tower PNG with squash-and-stretch recoil
  const img = IMAGES[`tower_${t.typeId}`];
  const size = 76 * (1 + tier * 0.08);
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
    ctx.arc(0, -20, 18, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Directional firing / cast flash
  if (recoil > 0.55 && t.typeId !== 'barracks') {
    const fx = x + Math.cos(aim) * 24;
    const fy = y - 16 + Math.sin(aim) * 18;
    const flashCol = branchColor || t.def?.color || '#ffd269';
    ctx.save();
    ctx.globalAlpha = (recoil - 0.55) * 2.0;
    ctx.shadowColor = flashCol;
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#fff9e6';
    ctx.beginPath();
    ctx.arc(fx, fy, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Sv.3 Branch emblem badge
  if (tier === 2 && stats?.badge) {
    ctx.fillStyle = '#09121a';
    ctx.strokeStyle = branchColor;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(x + 22, y - 34, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f0e6d2';
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(stats.badge, x + 22, y - 33.5);
  }

  // Tier pips beneath tower
  for (let i = 0; i <= tier; i++) {
    const px = x - tier * 5 + i * 10;
    const py = y + 22;
    ctx.fillStyle = tier === 2 ? branchColor : '#f0c75e';
    ctx.strokeStyle = '#09121a';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(px, py, 3.4, 0, Math.PI * 2);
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
  drawGroundShadow(ctx, x, y + 8, 12, 5.5);

  ctx.strokeStyle = ringCol;
  ctx.globalAlpha = 0.7;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(x, y + 7, 13, 6, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;

  const img = IMAGES.guard_knight;
  const size = 38;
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

  // Mini HP bar
  const ratio = Math.max(0, g.hp / g.maxHp);
  ctx.fillStyle = 'rgba(6, 12, 18, 0.85)';
  ctx.fillRect(x - 11, y - 32, 22, 3.5);
  ctx.fillStyle = '#38d9a9';
  ctx.fillRect(x - 11, y - 32, 22 * ratio, 3.5);
  ctx.restore();
}

function drawPainterlyFallbackEnemy(ctx, e, time) {
  const r = e.def.radius;
  const type = e.typeId;
  const flash = e.hitFlash > 0;

  ctx.strokeStyle = '#0c1017';
  ctx.lineWidth = 2;

  if (type === 'voidling') {
    const wing = Math.sin(time * 24 + e.id) * 5;
    // Translucent Void wings
    ctx.fillStyle = 'rgba(190, 110, 255, 0.55)';
    ctx.beginPath();
    ctx.ellipse(-4, -r * 0.65 + wing * 0.25, 9, 4.5, -0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const g = ctx.createRadialGradient(-3, -4, 2, 0, 0, r + 2);
    g.addColorStop(0, flash ? '#fff' : '#9c4dff');
    g.addColorStop(1, flash ? '#fff' : '#3a1366');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, r + 2, r * 0.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Carapace ridges & magenta eyes
    ctx.strokeStyle = '#c97bff';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(-2, 0, r * 0.55, -0.9, 0.9);
    ctx.stroke();
    ctx.fillStyle = '#ff4de3';
    ctx.beginPath();
    ctx.arc(6, -2, 2.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'siege_cannon') {
    // Oak & Steel Armored Siege Cart
    const g = ctx.createLinearGradient(0, -r, 0, r);
    g.addColorStop(0, flash ? '#fff' : '#738296');
    g.addColorStop(1, flash ? '#fff' : '#333b47');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(-r, -r * 0.68, r * 2, r * 1.25, 5);
    ctx.fill();
    ctx.stroke();

    // Brass trim & cannon barrel
    ctx.fillStyle = '#c89b3c';
    ctx.fillRect(-r + 2, -r * 0.65, r * 2 - 4, 4);
    ctx.fillStyle = '#222830';
    ctx.beginPath();
    ctx.roundRect(2, -r * 0.45, r + 4, 8, 3);
    ctx.fill();
    ctx.stroke();

    // Spoked wooden wheels
    for (const wx of [-8, 8]) {
      ctx.fillStyle = '#754e2b';
      ctx.beginPath();
      ctx.arc(wx, r * 0.58, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#c89b3c';
      ctx.beginPath();
      ctx.arc(wx, r * 0.58, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (type === 'krug_golem') {
    const g = ctx.createLinearGradient(-r, -r, r, r);
    g.addColorStop(0, flash ? '#fff' : '#8a9484');
    g.addColorStop(1, flash ? '#fff' : '#454d42');
    ctx.fillStyle = g;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const rad = r * (i % 2 === 0 ? 1.08 : 0.9);
      if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Moss cap & glowing molten rune cracks
    ctx.fillStyle = '#3d8f47';
    ctx.beginPath();
    ctx.ellipse(-2, -r * 0.55, r * 0.65, r * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff9d3b';
    ctx.fillRect(3, -4, 5, 3.5);
    ctx.fillRect(-6, 3, 7, 3);
  } else if (type === 'boss_alpha') {
    const g = ctx.createRadialGradient(-4, -4, 3, 0, 0, r);
    g.addColorStop(0, flash ? '#fff' : '#b8323c');
    g.addColorStop(1, flash ? '#fff' : '#4a1117');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Spiked shoulder armor & ears
    ctx.fillStyle = '#5c6675';
    ctx.beginPath();
    ctx.moveTo(-14, -r + 4);
    ctx.lineTo(-5, -r - 12);
    ctx.lineTo(4, -r + 2);
    ctx.moveTo(4, -r + 3);
    ctx.lineTo(14, -r - 10);
    ctx.lineTo(16, -r + 5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffdd55';
    ctx.beginPath();
    ctx.arc(9, -4, 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'boss_drake') {
    const flap = Math.sin(time * 9 + e.id) * 12;
    // Leathery wings
    ctx.fillStyle = flash ? '#fff' : '#8c1f1c';
    ctx.beginPath();
    ctx.moveTo(-4, -4);
    ctx.lineTo(-28, -22 + flap);
    ctx.lineTo(-16, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, r);
    g.addColorStop(0, flash ? '#fff' : '#eb523b');
    g.addColorStop(1, flash ? '#fff' : '#7a1914');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Golden horns & fiery chest
    ctx.fillStyle = '#f0c75e';
    ctx.beginPath();
    ctx.moveTo(6, -r * 0.55);
    ctx.lineTo(-2, -r - 8);
    ctx.lineTo(12, -r * 0.45);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffe066';
    ctx.beginPath();
    ctx.arc(11, -4, 3.4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // boss_baron
    const g = ctx.createRadialGradient(0, -4, 4, 0, 0, r);
    g.addColorStop(0, flash ? '#fff' : '#6c34ad');
    g.addColorStop(1, flash ? '#fff' : '#240e3d');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#c77dff';
    ctx.beginPath();
    ctx.moveTo(-15, -r + 5);
    ctx.lineTo(-11, -r - 14);
    ctx.lineTo(-4, -r + 2);
    ctx.lineTo(0, -r - 18);
    ctx.lineTo(4, -r + 2);
    ctx.lineTo(11, -r - 14);
    ctx.lineTo(15, -r + 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#0ac8b9';
    ctx.beginPath();
    ctx.arc(8, -3, 3.8, 0, Math.PI * 2);
    ctx.arc(-2, -3, 3.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawEnemySprite(ctx, e, time = 0) {
  const x = e.x;
  const y = e.y;
  const r = e.def.radius;
  const dir = e.facingX >= 0 ? 1 : -1;
  const bob = e.freezeTimer > 0 ? 0 : Math.abs(Math.sin(time * 9 + e.id)) * 3;
  const tilt = e.freezeTimer > 0 ? 0 : Math.sin(time * 9 + e.id) * 0.06;

  ctx.save();
  drawGroundShadow(ctx, x, y + r * 0.72, r * 0.95, r * 0.45);

  const img = IMAGES[`enemy_${e.typeId}`];
  const sizeMap = {
    minion_melee: 44,
    minion_caster: 46,
    raptor: 48,
  };
  const spriteSize = sizeMap[e.typeId] || 48;

  ctx.save();
  if (isImgReady(img)) {
    ctx.translate(x, y + r * 0.65 - bob);
    ctx.scale(dir, 1);
    ctx.rotate(tilt);
    ctx.drawImage(img, -spriteSize / 2, -spriteSize + 2, spriteSize, spriteSize);
    if (e.hitFlash > 0) {
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, -spriteSize * 0.45, r * 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.translate(x, y - bob);
    ctx.scale(dir, 1);
    drawPainterlyFallbackEnemy(ctx, e, time);
  }
  ctx.restore();

  // Status rims & badges
  if (e.freezeTimer > 0) {
    ctx.strokeStyle = '#8ce3ff';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(x, y - bob, r + 4, 0, Math.PI * 2);
    ctx.stroke();
  } else if (e.slowTimer > 0) {
    ctx.strokeStyle = 'rgba(110, 200, 245, 0.75)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(x, y - bob, r + 3, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (e.burnTimer > 0) {
    ctx.fillStyle = '#ff7b3b';
    ctx.beginPath();
    ctx.arc(x + r * 0.7, y - bob - r * 0.7, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  if (e.shredTimer > 0) {
    ctx.fillStyle = '#c58af9';
    ctx.beginPath();
    ctx.arc(x - r * 0.7, y - bob - r * 0.7, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  if (e.arcaneMarkTimer > 0) {
    ctx.fillStyle = '#38e8ff';
    ctx.beginPath();
    ctx.arc(x, y - bob + r * 0.68, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Health bar above sprite
  const bw = e.def.boss ? 50 : 30;
  const bh = e.def.boss ? 5.5 : 4;
  const topOffset = isImgReady(img) ? spriteSize * 0.72 : r + 11;
  const bx = x - bw / 2;
  const by = y - bob - topOffset;
  const ratio = Math.max(0, e.hp / e.maxHp);
  ctx.fillStyle = 'rgba(6, 10, 14, 0.88)';
  ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
  ctx.fillStyle = e.def.boss ? '#ff4757' : ratio > 0.45 ? '#38d97c' : '#ff6b4a';
  ctx.fillRect(bx, by, bw * ratio, bh);

  ctx.restore();
}

export function getTowerIconUrl(typeId) {
  const key = `tower_${typeId}`;
  if (SPRITE_PATHS[key]) return SPRITE_PATHS[key];
  if (ICON_CACHE.has(key)) return ICON_CACHE.get(key);
  return '';
}
