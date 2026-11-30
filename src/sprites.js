// ============================================================================
// RIFTWARD — 2.5D Illustrated Towers, Characters, Guards, Enemies & Bosses
// Hand-crafted layered vector & painterly canvas sprites (zero photo stickers)
// ============================================================================

const ICON_CACHE = new Map();

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawGroundShadow(ctx, x, y, rx, ry) {
  ctx.save();
  ctx.fillStyle = 'rgba(4, 10, 14, 0.42)';
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawStoneBase(ctx, x, y, w, h, topColor, sideColor, trimColor, tier) {
  ctx.save();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#121820';

  // Pedestal side
  ctx.fillStyle = sideColor;
  roundRectPath(ctx, x - w / 2, y - h / 2 + 4, w, h, 8);
  ctx.fill();
  ctx.stroke();

  // Pedestal top bevel
  ctx.fillStyle = topColor;
  roundRectPath(ctx, x - w / 2 + 2, y - h / 2, w - 4, h - 6, 7);
  ctx.fill();
  ctx.stroke();

  // Brass / Rune trim on Sv.2+
  if (tier >= 1) {
    ctx.strokeStyle = trimColor;
    ctx.lineWidth = 1.6;
    roundRectPath(ctx, x - w / 2 + 4, y - h / 2 + 2, w - 8, h - 10, 5);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawTowerSprite(ctx, t, time = 0) {
  const x = t.x;
  const y = t.y;
  const tier = t.tier || 0;
  const branch = t.branch || null;
  const aim = typeof t.aimAngle === 'number' ? t.aimAngle : -0.4;
  const recoil = t.recoil || 0;
  const bounce = -recoil * 3.5;

  ctx.save();
  drawGroundShadow(ctx, x, y + 15, 25, 11);

  if (t.hasteTimer > 0) {
    ctx.strokeStyle = 'rgba(240, 230, 210, 0.78)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(x, y + 2, 29 + Math.sin(time * 9) * 2, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Branch aura ring on Sv.3
  if (tier === 2 && branch) {
    const col = t.def?.branches?.[branch]?.color || '#f0e6d2';
    ctx.strokeStyle = col;
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(x, y + 2, 27, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  const type = t.typeId;

  if (type === 'archer') {
    // Wooden -> Reinforced Stone -> Moonlight / Storm Crossbow Spire
    const baseTop = tier === 0 ? '#7a5433' : branch === 'a' ? '#364d63' : '#4a5566';
    const baseSide = tier === 0 ? '#4e331c' : '#23303d';
    const trim = branch === 'a' ? '#7be0ff' : '#c89b3c';
    drawStoneBase(ctx, x, y + 4, 38, 22, baseTop, baseSide, trim, tier);

    // Timber / stone turret body
    ctx.fillStyle = tier === 0 ? '#8c623d' : '#3d4c5c';
    ctx.strokeStyle = '#121820';
    ctx.lineWidth = 2;
    roundRectPath(ctx, x - 13, y - 16, 26, 22, 5);
    ctx.fill();
    ctx.stroke();

    // Battlements
    ctx.fillStyle = branch === 'a' ? '#5e7e99' : '#586778';
    for (let i = -1; i <= 1; i++) {
      roundRectPath(ctx, x + i * 9 - 3.5, y - 20, 7, 6, 1.5);
      ctx.fill();
      ctx.stroke();
    }

    // Green / Cyan Banner
    ctx.fillStyle = branch === 'a' ? '#2cb5e8' : branch === 'b' ? '#e8a838' : '#2e9e5b';
    ctx.beginPath();
    ctx.moveTo(x - 8, y - 10);
    ctx.lineTo(x + 8, y - 10);
    ctx.lineTo(x + 8, y + 4);
    ctx.lineTo(x, y - 1);
    ctx.lineTo(x - 8, y + 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Animated Hooded Archer (Lira) on top
    const ay = y - 22 + bounce * 0.5;
    // Cloak/body
    ctx.fillStyle = branch === 'a' ? '#1c6f91' : '#1f7a48';
    ctx.beginPath();
    ctx.arc(x, ay + 2, 7.5, Math.PI, 0);
    ctx.lineTo(x + 7, ay + 8);
    ctx.lineTo(x - 7, ay + 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Hooded Head
    ctx.fillStyle = '#f2d3b1';
    ctx.beginPath();
    ctx.arc(x, ay - 2, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = branch === 'a' ? '#258cb8' : '#28995a';
    ctx.beginPath();
    ctx.arc(x, ay - 3, 5.8, Math.PI * 0.9, Math.PI * 2.1);
    ctx.fill();
    ctx.stroke();

    // Aiming Bow / Twin Crossbow
    ctx.save();
    ctx.translate(x, ay + 1);
    ctx.rotate(aim);
    ctx.strokeStyle = branch === 'a' ? '#9be8ff' : '#e8c374';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(4 - recoil * 2, 0, 9, -Math.PI * 0.42, Math.PI * 0.42);
    ctx.stroke();
    if (branch === 'b') {
      // Twin crossbow rail
      ctx.strokeStyle = '#c89b3c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-2, -3);
      ctx.lineTo(12 - recoil * 3, -3);
      ctx.moveTo(-2, 3);
      ctx.lineTo(12 - recoil * 3, 3);
      ctx.stroke();
    }
    ctx.restore();
  } else if (type === 'barracks') {
    // Demacia-inspired Blue & Gold Stone Garrison
    const roofCol = branch === 'a' ? '#c89b3c' : branch === 'b' ? '#0ac8b9' : '#2563a6';
    drawStoneBase(ctx, x, y + 5, 42, 22, '#627285', '#394554', '#c89b3c', tier);

    // Walls
    ctx.fillStyle = '#7b8a9c';
    ctx.strokeStyle = '#121820';
    ctx.lineWidth = 2;
    roundRectPath(ctx, x - 16, y - 14, 32, 22, 4);
    ctx.fill();
    ctx.stroke();

    // Arched Gate
    ctx.fillStyle = '#161c24';
    ctx.beginPath();
    ctx.arc(x, y + 2, 6.5, Math.PI, 0);
    ctx.lineTo(x + 6.5, y + 8);
    ctx.lineTo(x - 6.5, y + 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Pitched Blue/Gold Roof
    ctx.fillStyle = roofCol;
    ctx.beginPath();
    ctx.moveTo(x - 20, y - 12);
    ctx.lineTo(x, y - 29 - tier * 2);
    ctx.lineTo(x + 20, y - 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Waving Pennant
    const wave = Math.sin(time * 6 + x) * 2.5;
    ctx.strokeStyle = '#e8c374';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y - 29 - tier * 2);
    ctx.lineTo(x, y - 40 - tier * 2);
    ctx.stroke();
    ctx.fillStyle = branch === 'b' ? '#0ac8b9' : '#2d7ff9';
    ctx.beginPath();
    ctx.moveTo(x, y - 40 - tier * 2);
    ctx.lineTo(x + 12, y - 36 - tier * 2 + wave);
    ctx.lineTo(x, y - 32 - tier * 2);
    ctx.closePath();
    ctx.fill();

    // Golden Shield Emblem
    ctx.fillStyle = '#f0c75e';
    ctx.strokeStyle = '#121820';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x - 5, y - 19);
    ctx.lineTo(x + 5, y - 19);
    ctx.lineTo(x + 4, y - 12);
    ctx.lineTo(x, y - 9);
    ctx.lineTo(x - 4, y - 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (type === 'mage') {
    // Runeterra Arcane Rune Spire + Levitating Crystal + Mage
    const crystalCol = branch === 'a' ? '#38e8ff' : branch === 'b' ? '#d47bff' : '#3aa8ff';
    drawStoneBase(ctx, x, y + 5, 38, 20, '#363b4d', '#1f2330', crystalCol, tier);

    // Tapered Stone Spire
    ctx.fillStyle = '#474e66';
    ctx.strokeStyle = '#10141c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 13, y + 2);
    ctx.lineTo(x - 8, y - 20);
    ctx.lineTo(x + 8, y - 20);
    ctx.lineTo(x + 13, y + 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing rune slit on spire
    ctx.fillStyle = crystalCol;
    ctx.fillRect(x - 2, y - 15, 4, 11);

    // Levitating Arcane Crystal
    const floatY = Math.sin(time * 4 + x) * 2.5 + bounce * 0.6;
    ctx.save();
    ctx.shadowColor = crystalCol;
    ctx.shadowBlur = 12;
    ctx.fillStyle = crystalCol;
    ctx.strokeStyle = '#e6faff';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y - 38 + floatY);
    ctx.lineTo(x + 7, y - 28 + floatY);
    ctx.lineTo(x, y - 20 + floatY);
    ctx.lineTo(x - 7, y - 28 + floatY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Orbiting mana shards on Sv.2+
    if (tier >= 1) {
      for (let i = 0; i < tier + 1; i++) {
        const ang = time * 2.5 + (i * Math.PI * 2) / (tier + 1);
        const ox = x + Math.cos(ang) * 14;
        const oy = y - 26 + Math.sin(ang) * 5;
        ctx.fillStyle = '#c2f5ff';
        ctx.beginPath();
        ctx.arc(ox, oy, 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (type === 'artillery') {
    // Hextech Brass & Stone Cannon Bastion with Rotating Barrel
    const accent = branch === 'a' ? '#0ac8b9' : branch === 'b' ? '#ff9d3b' : '#c89b3c';
    drawStoneBase(ctx, x, y + 5, 42, 22, '#5a5046', '#332c26', accent, tier);

    // Turret Ring
    ctx.fillStyle = '#3c3630';
    ctx.strokeStyle = '#12151a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y - 4, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y - 4, 11, 0, Math.PI * 2);
    ctx.stroke();

    // Rotating Cannon Barrel
    ctx.save();
    ctx.translate(x, y - 4);
    ctx.rotate(aim);
    const kick = -recoil * 5;

    ctx.fillStyle = '#252b33';
    ctx.strokeStyle = '#0e1116';
    ctx.lineWidth = 2;
    if (branch === 'b') {
      // Triple Flak Barrels
      roundRectPath(ctx, -4 + kick, -8, 22, 5, 2);
      ctx.fill();
      ctx.stroke();
      roundRectPath(ctx, -4 + kick, 3, 22, 5, 2);
      ctx.fill();
      ctx.stroke();
    }
    roundRectPath(ctx, -6 + kick, -5.5, 25, 11, 3);
    ctx.fill();
    ctx.stroke();

    // Brass / Hextech Barrel Band
    ctx.fillStyle = accent;
    ctx.fillRect(10 + kick, -5.5, 4, 11);

    // Muzzle Flash
    if (recoil > 0.65) {
      ctx.fillStyle = branch === 'a' ? '#5ef7ea' : '#ffd269';
      ctx.beginPath();
      ctx.arc(21 + kick, 0, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else if (type === 'frost') {
    // Freljord Faceted Ice Monolith + Orbiting Shards
    const iceCol = branch === 'a' ? '#8ce3ff' : '#4fb8f0';
    drawStoneBase(ctx, x, y + 5, 38, 20, '#3a4f63', '#202e3b', iceCol, tier);

    // Ice Obelisk
    ctx.save();
    ctx.shadowColor = iceCol;
    ctx.shadowBlur = 10;
    ctx.fillStyle = iceCol;
    ctx.strokeStyle = '#e0f7ff';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(x, y - 34 + bounce * 0.5);
    ctx.lineTo(x + 12, y - 10);
    ctx.lineTo(x + 8, y + 3);
    ctx.lineTo(x - 8, y + 3);
    ctx.lineTo(x - 12, y - 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner facet highlight
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.beginPath();
    ctx.moveTo(x, y - 34 + bounce * 0.5);
    ctx.lineTo(x, y + 3);
    ctx.lineTo(x - 8, y + 3);
    ctx.lineTo(x - 12, y - 10);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else if (type === 'shrine') {
    // Golden Solar Sun Temple (Aurelia)
    const goldCol = branch === 'b' ? '#ff9d42' : '#ffe07d';
    drawStoneBase(ctx, x, y + 5, 40, 20, '#8f7d60', '#544633', goldCol, tier);

    // Marble Pillars
    ctx.fillStyle = '#dcd0b8';
    ctx.strokeStyle = '#1a1510';
    ctx.lineWidth = 1.8;
    roundRectPath(ctx, x - 13, y - 17, 6, 20, 2);
    ctx.fill();
    ctx.stroke();
    roundRectPath(ctx, x + 7, y - 17, 6, 20, 2);
    ctx.fill();
    ctx.stroke();

    // Temple Arch
    ctx.fillStyle = '#c89b3c';
    roundRectPath(ctx, x - 16, y - 22, 32, 7, 3);
    ctx.fill();
    ctx.stroke();

    // Rotating Solar Ring & Prism
    const floatY = Math.sin(time * 3.5 + x) * 2 + bounce * 0.5;
    ctx.save();
    ctx.translate(x, y - 31 + floatY);
    ctx.rotate(time * 1.4);
    ctx.strokeStyle = goldCol;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#fff5d1';
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(5, 0);
    ctx.lineTo(0, 6);
    ctx.lineTo(-5, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Tier pips below base
  for (let i = 0; i <= tier; i++) {
    const px = x - tier * 4.5 + i * 9;
    const py = y + 20;
    ctx.fillStyle = tier === 2 ? '#0ac8b9' : '#f0c75e';
    ctx.strokeStyle = '#0c1218';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(px, py, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

export function drawGuardSprite(ctx, g, time = 0) {
  const x = g.x;
  const y = g.y;
  const branch = g.tower?.branch;
  const armorCol = branch === 'a' ? '#f0c75e' : branch === 'b' ? '#0ac8b9' : '#3b82f6';
  const swing = g.engagedEnemyId ? Math.sin(time * 14 + g.id) * 0.65 : 0;

  ctx.save();
  drawGroundShadow(ctx, x, y + 8, 9, 4.5);

  // Body / Armor
  ctx.fillStyle = '#2b3d54';
  ctx.strokeStyle = '#0c1218';
  ctx.lineWidth = 1.6;
  roundRectPath(ctx, x - 5.5, y - 5, 11, 12, 3);
  ctx.fill();
  ctx.stroke();

  // Helmet
  ctx.fillStyle = '#c8d4e3';
  ctx.beginPath();
  ctx.arc(x, y - 7, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Plume
  ctx.fillStyle = armorCol;
  ctx.beginPath();
  ctx.arc(x, y - 12, 2.5, 0, Math.PI * 2);
  ctx.fill();

  // Shield (left)
  ctx.fillStyle = armorCol;
  ctx.beginPath();
  ctx.ellipse(x - 6, y + 1, 3.5, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Sword (right, swinging when engaged)
  ctx.save();
  ctx.translate(x + 6, y);
  ctx.rotate(-0.5 + swing);
  ctx.strokeStyle = '#e6f0ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(4, -9);
  ctx.stroke();
  ctx.restore();

  // Mini HP bar
  const ratio = Math.max(0, g.hp / g.maxHp);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
  ctx.fillRect(x - 10, y - 17, 20, 3);
  ctx.fillStyle = '#38d9a9';
  ctx.fillRect(x - 10, y - 17, 20 * ratio, 3);

  ctx.restore();
}

export function drawEnemySprite(ctx, e, time = 0) {
  const x = e.x;
  const y = e.y;
  const r = e.def.radius;
  const dir = e.facingX >= 0 ? 1 : -1;
  const bob = e.freezeTimer > 0 ? 0 : Math.abs(Math.sin(time * 9 + e.id)) * 2.5;
  const flash = e.hitFlash > 0;

  ctx.save();
  drawGroundShadow(ctx, x, y + r * 0.72, r * 0.88, r * 0.42);

  ctx.translate(x, y - bob);
  ctx.scale(dir, 1);

  const type = e.typeId;
  ctx.strokeStyle = '#0b0e14';
  ctx.lineWidth = 1.8;

  if (type === 'minion_melee') {
    // Crimson hooded melee minion with axe
    ctx.fillStyle = flash ? '#fff' : '#8c222d';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Hood peak
    ctx.fillStyle = flash ? '#fff' : '#b82c3a';
    ctx.beginPath();
    ctx.moveTo(-r, 0);
    ctx.lineTo(0, -r - 4);
    ctx.lineTo(r * 0.8, -2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Glowing eyes
    ctx.fillStyle = '#ffe066';
    ctx.fillRect(2, -3, 3, 2.5);
    // Tiny axe
    ctx.strokeStyle = '#cfd8e3';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(6, 2);
    ctx.lineTo(12, -6);
    ctx.stroke();
  } else if (type === 'minion_caster') {
    ctx.fillStyle = flash ? '#fff' : '#5f2b75';
    ctx.beginPath();
    ctx.moveTo(0, -r - 4);
    ctx.lineTo(r, r);
    ctx.lineTo(-r, r);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ff78d4';
    ctx.beginPath();
    ctx.arc(3, -3, 2.5, 0, Math.PI * 2);
    ctx.fill();
    // Glowing staff orb
    ctx.fillStyle = '#d46bff';
    ctx.beginPath();
    ctx.arc(r - 1, -4, 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'raptor') {
    // Fast amber jungle raptor
    ctx.fillStyle = flash ? '#fff' : '#d4742c';
    ctx.beginPath();
    ctx.ellipse(0, 0, r + 3, r * 0.78, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Crest feathers
    ctx.fillStyle = flash ? '#fff' : '#ffae42';
    ctx.beginPath();
    ctx.moveTo(-4, -r * 0.7);
    ctx.lineTo(-10, -r - 3);
    ctx.lineTo(0, -r * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff099';
    ctx.beginPath();
    ctx.arc(5, -2, 2, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'siege_cannon') {
    // Armored wheeled siege cart
    ctx.fillStyle = flash ? '#fff' : '#4a5363';
    roundRectPath(ctx, -r, -r * 0.65, r * 2, r * 1.25, 4);
    ctx.fill();
    ctx.stroke();
    // Barrel
    ctx.fillStyle = '#252a33';
    roundRectPath(ctx, 2, -r * 0.45, r, 7, 2);
    ctx.fill();
    ctx.stroke();
    // Wheels
    ctx.fillStyle = '#8b6a3b';
    ctx.beginPath();
    ctx.arc(-7, r * 0.6, 5, 0, Math.PI * 2);
    ctx.arc(7, r * 0.6, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (type === 'krug_golem') {
    // Mossy stone jungle golem with glowing cracks
    ctx.fillStyle = flash ? '#fff' : '#6f786b';
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const rad = r * (i % 2 === 0 ? 1.05 : 0.88);
      if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ff9933';
    ctx.fillRect(2, -4, 4, 3);
    ctx.fillRect(-5, 2, 6, 2.5);
  } else if (type === 'voidling') {
    // Violet skittering void creature
    const wing = Math.sin(time * 22 + e.id) * 4;
    ctx.fillStyle = 'rgba(180, 110, 255, 0.55)';
    ctx.beginPath();
    ctx.ellipse(-4, -r * 0.7 + wing * 0.3, 7, 3.5, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = flash ? '#fff' : '#6b2fa0';
    ctx.beginPath();
    ctx.ellipse(0, 0, r + 1, r * 0.78, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ff4de3';
    ctx.beginPath();
    ctx.arc(5, -2, 2.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'boss_alpha') {
    // Direwolf Alpha Boss
    ctx.fillStyle = flash ? '#fff' : '#731e24';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Ears & snout
    ctx.fillStyle = flash ? '#fff' : '#9c2a33';
    ctx.beginPath();
    ctx.moveTo(-10, -r + 4);
    ctx.lineTo(-4, -r - 9);
    ctx.lineTo(2, -r + 2);
    ctx.moveTo(4, -r + 3);
    ctx.lineTo(12, -r - 7);
    ctx.lineTo(14, -r + 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffdd55';
    ctx.beginPath();
    ctx.arc(8, -4, 3.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'boss_drake') {
    // Animated Flapping-Wing Dragon Boss
    const flap = Math.sin(time * 9 + e.id) * 10;
    ctx.fillStyle = flash ? '#fff' : '#9e2622';
    // Wings
    ctx.beginPath();
    ctx.moveTo(-4, -4);
    ctx.lineTo(-24, -18 + flap);
    ctx.lineTo(-14, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Body
    ctx.fillStyle = flash ? '#fff' : '#c9382b';
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Horns & Fiery Core
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(10, -4, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 160, 50, 0.75)';
    ctx.beginPath();
    ctx.arc(0, 3, 6, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // boss_baron — Towering Void Baron
    ctx.fillStyle = flash ? '#fff' : '#3a1d5c';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Triple Void Crown
    ctx.fillStyle = '#b45cff';
    ctx.beginPath();
    ctx.moveTo(-14, -r + 5);
    ctx.lineTo(-10, -r - 12);
    ctx.lineTo(-3, -r + 2);
    ctx.lineTo(0, -r - 16);
    ctx.lineTo(4, -r + 2);
    ctx.lineTo(11, -r - 12);
    ctx.lineTo(14, -r + 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0ac8b9';
    ctx.beginPath();
    ctx.arc(7, -3, 3.5, 0, Math.PI * 2);
    ctx.arc(-2, -3, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  // Status rims & badges (unflipped)
  ctx.save();
  if (e.freezeTimer > 0) {
    ctx.strokeStyle = '#8ce3ff';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(x, y - bob, r + 3, 0, Math.PI * 2);
    ctx.stroke();
  } else if (e.slowTimer > 0) {
    ctx.strokeStyle = 'rgba(110, 200, 245, 0.75)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(x, y - bob, r + 2, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (e.burnTimer > 0) {
    ctx.fillStyle = '#ff7b3b';
    ctx.beginPath();
    ctx.arc(x + r * 0.65, y - bob - r * 0.65, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  if (e.shredTimer > 0) {
    ctx.fillStyle = '#c58af9';
    ctx.beginPath();
    ctx.arc(x - r * 0.65, y - bob - r * 0.65, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  if (e.arcaneMarkTimer > 0) {
    ctx.fillStyle = '#38e8ff';
    ctx.beginPath();
    ctx.arc(x, y - bob + r * 0.68, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Health bar
  const bw = e.def.boss ? 48 : 28;
  const bh = e.def.boss ? 5.5 : 4;
  const bx = x - bw / 2;
  const by = y - bob - r - 11;
  const ratio = Math.max(0, e.hp / e.maxHp);
  ctx.fillStyle = 'rgba(6, 10, 14, 0.88)';
  ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
  ctx.fillStyle = e.def.boss ? '#ff4757' : ratio > 0.45 ? '#38d97c' : '#ff6b4a';
  ctx.fillRect(bx, by, bw * ratio, bh);
  ctx.restore();
}

export function getTowerIconUrl(typeId, def, tier = 0, branchKey = null) {
  const key = `${typeId}_${tier}_${branchKey || 'base'}`;
  if (ICON_CACHE.has(key)) return ICON_CACHE.get(key);

  const off = document.createElement('canvas');
  off.width = 96;
  off.height = 96;
  const c = off.getContext('2d');
  c.translate(0, 6);
  drawTowerSprite(
    c,
    {
      x: 48,
      y: 54,
      typeId,
      def,
      tier,
      branch: branchKey,
      aimAngle: -0.45,
      recoil: 0,
      hasteTimer: 0,
    },
    0.5
  );
  const url = off.toDataURL('image/png');
  ICON_CACHE.set(key, url);
  return url;
}
