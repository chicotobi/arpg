export function drawWizard(ctx, wizard) {
  const { x, y } = wizard;
  const moving = (wizard.walkTime ?? 0) > 0;
  const step = moving ? Math.floor(wizard.walkTime * 8) % 2 : 0;
  const bob = moving ? -step : 0;
  const hatLift = (wizard.castTimer ?? 0) > 0 ? -1 : 0;
  const eye = wizard.facing ?? 0;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)'; ctx.fillRect(x - 6, y + 8, 12, 2);
  ctx.fillStyle = '#203b86'; ctx.fillRect(x - 6, y - 10 + bob + hatLift, 12, 8);
  ctx.fillStyle = '#3158bd'; ctx.fillRect(x - 8, y - 7 + bob + hatLift, 16, 5);
  ctx.fillStyle = '#f2c84b'; ctx.fillRect(x - 5, y - 5 + bob, 10, 8);
  ctx.fillStyle = '#fff4d6'; ctx.fillRect(x - 4, y - 3 + bob, 8, 5);
  ctx.fillStyle = '#203b86'; ctx.fillRect(x - 2 + eye, y - 2 + bob, 2, 2); ctx.fillRect(x + 2 + eye, y - 2 + bob, 2, 2);
  ctx.fillStyle = '#76513a'; ctx.fillRect(x - 5, y + 3 + bob, 10, 3);
  ctx.fillStyle = '#4d3025';
  ctx.fillRect(x - 5, y + 6 - (moving && step === 0 ? 1 : 0), 4, 3);
  ctx.fillRect(x + 1, y + 6 - (moving && step === 1 ? 1 : 0), 4, 3);
}

// Draws a rect of a sprite designed at size 1, scaled by a non-integer size, on whole pixels
// (ctx.scale would put the edges between pixels and blend them).
function scaledRect(ctx, x, y, size, rx, ry, w, h) {
  const left = Math.round(x + rx * size);
  const top = Math.round(y + ry * size);
  ctx.fillRect(left, top, Math.round(x + (rx + w) * size) - left, Math.round(y + (ry + h) * size) - top);
}

export function drawTreeTrunk(ctx, tree, biome) {
  const { x, y, size } = tree;
  const rect = (rx, ry, w, h) => scaledRect(ctx, x, y, size, rx, ry, w, h);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)'; rect(-8, 8, 16, 3);
  ctx.fillStyle = biome?.trunk?.[0] ?? '#5b3827'; rect(-3, 0, 6, 12);
  ctx.fillStyle = biome?.trunk?.[1] ?? '#75482d'; rect(-1, 2, 2, 8);
}

export function drawTreeTop(ctx, tree, biome) {
  const { x, y, size } = tree;
  const rect = (rx, ry, w, h) => scaledRect(ctx, x, y, size, rx, ry, w, h);
  const t = biome?.tree ?? ['#1f6538', '#2c8545', '#48a951'];
  ctx.fillStyle = t[0]; rect(-10, -5, 20, 12);
  ctx.fillStyle = t[1]; rect(-8, -10, 16, 12);
  ctx.fillStyle = t[2]; rect(-4, -13, 9, 8);
}

export function drawTree(ctx, tree, biome) {
  drawTreeTrunk(ctx, tree, biome);
  drawTreeTop(ctx, tree, biome);
}

export function drawStone(ctx, stone, biome) {
  const { x, y, size } = stone;
  const rect = (rx, ry, w, h) => scaledRect(ctx, x, y, size, rx, ry, w, h);
  const s = biome?.stone ?? ['#777c78', '#9b9e91', '#c0bd9e'];
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)'; rect(-6, 3, 12, 3);
  ctx.fillStyle = s[0]; rect(-6, -2, 12, 6);
  ctx.fillStyle = s[1]; rect(-4, -5, 8, 5);
  ctx.fillStyle = s[2]; rect(-2, -4, 4, 2);
}

export function drawMonster(ctx, monster) {
  const { x, y } = monster;
  const level = Number.isInteger(monster.level) && monster.level > 0 ? monster.level : 1;
  const hue = (135 + (level - 1) * 47 + (monster.isBoss ? (monster.colorPhase ?? 0) : 0)) % 360;
  const colors = [
    `hsl(${hue}, 55%, 27%)`,
    `hsl(${hue}, 55%, 40%)`,
    `hsl(${hue}, 65%, 63%)`,
  ];
  const flashing = !monster.silhouette && monster.flashTimer > 0;
  const monsterColors = monster.silhouette ? ['#3a3a3a', '#3a3a3a', '#3a3a3a'] : flashing ? ['#ffffff', '#ffffff', '#ffffff'] : colors;
  ctx.save();
  ctx.translate(x, y);
  const scale = monster.isBoss ? 2 : 1;
  ctx.scale(scale, scale);
  const moving = !monster.silhouette && monster.aggro && !monster.isBoss;
  const step = moving ? Math.floor((monster.walkTime ?? 0) * 6) % 2 : 0;
  const bob = monster.isBoss && !monster.silhouette ? Math.round(Math.sin((monster.movementTime ?? 0) * 16) * 1.5) : (moving ? -step : 0);
  const eye = monster.silhouette ? 0 : (monster.facing ?? 0);
  if (!monster.silhouette) { ctx.fillStyle = 'rgba(0, 0, 0, 0.25)'; ctx.fillRect(-9, 10, 18, 2); }
  ctx.fillStyle = monsterColors[0]; ctx.fillRect(-11, -2 + bob, 22, 10);
  ctx.fillStyle = monsterColors[1]; ctx.fillRect(-9, -8 + bob, 18, 12);
  ctx.fillStyle = monsterColors[2]; ctx.fillRect(-6, -6 + bob, 12, 6);
  ctx.fillStyle = monster.silhouette ? '#3a3a3a' : flashing ? '#ffffff' : `hsl(${hue}, 50%, 12%)`;
  ctx.fillRect(-4 + eye, -3 + bob, 2, 2); ctx.fillRect(3 + eye, -3 + bob, 2, 2);
  ctx.fillStyle = monsterColors[0];
  ctx.fillRect(-7, 8 - (moving && step === 0 ? 1 : 0) + (monster.isBoss ? bob : 0), 4, 3);
  ctx.fillRect(3, 8 - (moving && step === 1 ? 1 : 0) + (monster.isBoss ? bob : 0), 4, 3);
  if (!monster.silhouette && monster.slowTimer > 0) {
    ctx.fillStyle = '#65dcff';
    ctx.fillRect(-13, 1, 2, 2); ctx.fillRect(11, 1, 2, 2);
    ctx.fillRect(-10, 10, 2, 2); ctx.fillRect(8, 10, 2, 2);
  }
  if (!monster.silhouette && monster.maxHp > 1 && !monster.isBoss) {
    ctx.fillStyle = '#000000'; ctx.fillRect(-8, -13, 16, 2);
    ctx.fillStyle = '#ffe45c';
    ctx.fillRect(-8, -13, Math.round(16 * monster.hp / monster.maxHp), 2);
  }
  ctx.restore();
}

export function drawHeartContainer(ctx, container) {
  const { x, y } = container;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)'; ctx.fillRect(x - 12, y + 8, 24, 4);
  ctx.fillStyle = '#75482d'; ctx.fillRect(x - 10, y + 1, 20, 9);
  ctx.fillStyle = '#c28a3d'; ctx.fillRect(x - 9, y + 2, 18, 6);
  ctx.fillStyle = '#ffe45c'; ctx.fillRect(x - 2, y + 3, 4, 4);
  ctx.fillStyle = '#e95143';
  ctx.fillRect(x - 6, y - 9, 4, 4); ctx.fillRect(x + 2, y - 9, 4, 4);
  ctx.fillRect(x - 8, y - 7, 16, 4); ctx.fillRect(x - 8, y - 3, 16, 4);
  ctx.fillRect(x - 6, y + 1, 12, 3); ctx.fillRect(x - 4, y + 4, 8, 3); ctx.fillRect(x - 2, y + 7, 4, 2);
  ctx.fillStyle = '#ff9b8d'; ctx.fillRect(x - 4, y - 7, 3, 2);
}

export function drawFireball(ctx, fireball) {
  const { x, y } = fireball;
  ctx.fillStyle = '#ff832e'; ctx.fillRect(x - 4, y - 4, 8, 8);
  ctx.fillStyle = '#ffe45c'; ctx.fillRect(x - 2, y - 2, 4, 4);
}

export function drawIceShard(ctx, shard) {
  const { x, y } = shard;
  ctx.fillStyle = '#187dba';
  ctx.fillRect(x - 2, y - 6, 4, 3);
  ctx.fillRect(x - 4, y - 3, 8, 4);
  ctx.fillRect(x - 2, y + 1, 4, 3);
  ctx.fillStyle = '#b9f4ff';
  ctx.fillRect(x - 1, y - 4, 2, 6);
  ctx.fillRect(x - 3, y - 2, 6, 2);
}

export function drawLightningBolt(ctx, bolt) {
  const { x, y } = bolt;
  ctx.fillStyle = '#ffe45c';
  ctx.fillRect(x - 1, y - 5, 4, 2);
  ctx.fillRect(x - 3, y - 3, 4, 2);
  ctx.fillRect(x - 1, y - 1, 5, 2);
  ctx.fillRect(x - 2, y + 1, 4, 2);
  ctx.fillRect(x - 3, y + 3, 3, 2);
  ctx.fillStyle = '#fff4d6';
  ctx.fillRect(x - 1, y - 3, 2, 2);
  ctx.fillRect(x, y - 1, 2, 2);
  ctx.fillRect(x - 1, y + 1, 2, 2);
}

export function drawLightningArc(ctx, arc) {
  const steps = 6;
  const dx = (arc.toX - arc.fromX) / steps;
  const dy = (arc.toY - arc.fromY) / steps;
  ctx.fillStyle = '#ffe45c';
  for (let i = 0; i < steps; i++) {
    const offset = i === steps - 1 ? 0 : (i % 2 === 0 ? -3 : 3);
    const x = Math.round(arc.fromX + dx * i + offset);
    const y = Math.round(arc.fromY + dy * i + (i % 2 === 0 ? 0 : -offset));
    ctx.fillRect(x, y, 3, 3);
  }
  ctx.fillStyle = '#fff4d6';
  ctx.fillRect(Math.round(arc.fromX), Math.round(arc.fromY), 2, 2);
  ctx.fillRect(Math.round(arc.toX), Math.round(arc.toY), 2, 2);
}

export function drawParticle(ctx, particle) {
  ctx.fillStyle = particle.color;
  ctx.fillRect(particle.x, particle.y, particle.size, particle.size);
}
