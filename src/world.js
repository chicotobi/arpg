import { PLAYER_START_X, VIEW_HEIGHT, VIEW_WIDTH, WORLD_HEIGHT, WORLD_WIDTH } from './constants.js';
import { drawPixelText } from './pixelfont.js';
import { drawFireball, drawHeartContainer, drawIceShard, drawLightningArc, drawLightningBolt, drawMonster, drawParticle, drawStone, drawTreeTop, drawTreeTrunk, drawWizard } from './renderers.js';
const PROJECTILE_DRAWERS = { fire: drawFireball, ice: drawIceShard, lightning: drawLightningBolt };

const BIOMES = {
  1: { name: 'MEADOW', base: '#56bd58', grass: '#3e9e49', border: '#4a9f4d', tree: ['#1f6538', '#2c8545', '#48a951'], stone: ['#777c78', '#9b9e91', '#c0bd9e'], trees: 14, stones: 16 },
  2: { name: 'TUNDRA', base: '#79a8d8', grass: '#6192c4', border: '#4f7ead', tree: ['#2b5e73', '#498299', '#d8fbff'], stone: ['#5c7b96', '#86acc7', '#d8fbff'], trees: 10, stones: 14, hazard: 'ice', ambient: '#d8fbff' },
  3: { name: 'AUTUMN', base: '#b88844', grass: '#996d30', border: '#875c28', tree: ['#8f3324', '#c45824', '#e89635'], stone: ['#6b6156', '#8c8070', '#b5a996'], trees: 16, stones: 14 },
  4: { name: 'BOG', base: '#496e52', grass: '#385740', border: '#344d3b', tree: ['#243d2d', '#34523b', '#4d6e4c'], trunk: ['#3d2e24', '#524032'], stone: ['#4d5c50', '#697a6b', '#8ea18c'], trees: 12, stones: 14, hazard: 'mud', ambient: '#c9f5a8' },
  5: { name: 'DUNES', base: '#d4b06a', grass: '#bd9651', border: '#a67f41', tree: ['#3f6b36', '#568c46', '#79b05d'], trunk: ['#6e5135', '#876542'], stone: ['#9e7648', '#bf925c', '#dbba86'], trees: 7, stones: 12 },
  6: { name: 'CRYPT', base: '#585269', grass: '#474157', border: '#3d374d', tree: ['#383447', '#4d4761', '#6b6582'], trunk: ['#2e2a3b', '#413c52'], stone: ['#484457', '#666178', '#8e89a3'], trees: 8, stones: 18 },
  7: { name: 'ASHLANDS', base: '#4a4240', grass: '#383130', border: '#302928', tree: ['#292221', '#3d3230', '#594744'], trunk: ['#241e1d', '#362d2b'], stone: ['#36302f', '#524947', '#ff832e'], trees: 8, stones: 18, hazard: 'lava', ambient: '#ff832e' },
  8: { name: 'SANCTUM', base: '#7a2c2c', grass: '#612121', border: '#541a1a', tree: ['#3d1818', '#572222', '#752e2e'], stone: ['#4a2020', '#6e3232', '#9e5050'], trees: 0, stones: 0, bossArena: true, ambient: '#ff832e' },
};
const HAZARD_COLORS = {
  ice: ['#9ed8f5', '#d8fbff'],
  mud: ['#3d2e1e', '#52402b'],
  lava: ['#c93b22', '#ff9b2e'],
};

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

// Entities move in fractional world units; draw them on whole screen pixels.
const toScreen = (entity, state) => ({
  ...entity,
  x: Math.round(entity.x - state.cameraX),
  y: Math.round(entity.y - state.cameraY),
});

export function groundPalette(stage) {
  return BIOMES[clamp(stage, 1, 8)] ?? BIOMES[1];
}

export function clampToArena(entity) {
  entity.x = clamp(entity.x, 10, WORLD_WIDTH - 10);
  entity.y = clamp(entity.y, 14, WORLD_HEIGHT - 12);
}

export function centerCamera(state) {
  // Whole-pixel camera: a fractional offset makes canvas anti-alias every world pixel.
  state.cameraX = Math.round(clamp(state.player.x - VIEW_WIDTH / 2, 0, WORLD_WIDTH - VIEW_WIDTH));
  state.cameraY = Math.round(clamp(state.player.y - VIEW_HEIGHT / 2, 0, WORLD_HEIGHT - VIEW_HEIGHT));
}

const clearOfStart = (x, y, pad = 42) => Math.hypot(x - PLAYER_START_X, y - WORLD_HEIGHT / 2) > pad;
const clearOfCenter = (x, y, pad = 26) => Math.hypot(x - WORLD_WIDTH / 2, y - WORLD_HEIGHT / 2) > pad;
const SCENERY_GAP = 18;

function placeScenery(count, marginX, marginY, minSize, span, radiusScale, placed) {
  const items = [];
  for (let i = 0; i < count * 12 && items.length < count; i++) {
    const size = minSize + Math.random() * span;
    const r = radiusScale * size;
    const x = marginX + Math.random() * (WORLD_WIDTH - marginX * 2);
    const y = marginY + Math.random() * (WORLD_HEIGHT - marginY * 2);
    if (!clearOfStart(x, y, 42 + r) || !clearOfCenter(x, y, 22 + r)) continue;
    if (placed.some(o => Math.hypot(x - o.x, y - o.y) < r + o.r + SCENERY_GAP)) continue;
    const item = { x, y, size, r };
    items.push(item);
    placed.push(item);
  }
  return items;
}

export function createWorld(stage = 1) {
  const biome = groundPalette(stage);
  const obstacles = [];
  const stones = biome.bossArena
    ? [[110, 76], [530, 76], [110, 284], [530, 284], [320, 56], [320, 304]].map(([x, y]) => ({ x, y, size: 1.2, r: 7.2 }))
    : placeScenery(biome.stones, 26, 26, 0.7, 0.55, 6, obstacles);
  if (biome.bossArena) obstacles.push(...stones);
  const trees = placeScenery(biome.trees, 28, 26, 0.8, 0.45, 7, obstacles);
  const hazards = [];
  if (biome.hazard) {
    for (let i = 0; i < 40 && hazards.length < 7; i++) {
      const x = 60 + Math.random() * (WORLD_WIDTH - 120);
      const y = 44 + Math.random() * (WORLD_HEIGHT - 88);
      const r = 16 + Math.random() * 14;
      if (!clearOfStart(x, y, r + 32) || !clearOfCenter(x, y, r + 18)) continue;
      if (hazards.some(h => Math.hypot(x - h.x, y - h.y) < r + h.r + 12)) continue;
      hazards.push({ x, y, r, type: biome.hazard });
    }
  }
  const ambient = biome.ambient ? Array.from({ length: 10 }, () => ({
    x: Math.random() * WORLD_WIDTH, y: Math.random() * WORLD_HEIGHT,
    vx: (Math.random() - 0.5) * 10, vy: biome.ambient === '#ff832e' ? -10 - Math.random() * 8 : 6 + Math.random() * 8,
    color: biome.ambient,
  })) : [];
  return {
    grass: Array.from({ length: 950 }, () => [Math.random() * WORLD_WIDTH, Math.random() * WORLD_HEIGHT]),
    trees,
    stones,
    obstacles,
    hazards,
    ambient,
  };
}

export function getHazardAt(world, x, y) {
  if (!world?.hazards?.length) return null;
  const hit = world.hazards.find(h => Math.hypot(x - h.x, y - h.y) < h.r);
  return hit ? hit.type : null;
}

export function overlapsObstacle(world, x, y, radius = 0) {
  return Boolean(world?.obstacles?.some(o => Math.hypot(x - o.x, y - o.y) < o.r + radius));
}

export function resolveObstacles(entity, world, radius) {
  if (!world?.obstacles?.length) return;
  for (let pass = 0; pass < 2; pass++) {
    for (const o of world.obstacles) {
      const dx = entity.x - o.x;
      const dy = entity.y - o.y;
      const minDist = radius + o.r;
      const distSq = dx * dx + dy * dy;
      if (distSq >= minDist * minDist) continue;
      const dist = Math.sqrt(distSq);
      if (dist > 0.0001) {
        const push = minDist - dist;
        entity.x += (dx / dist) * push;
        entity.y += (dy / dist) * push;
      } else {
        entity.x += minDist;
      }
    }
  }
}

function segmentHitsCircle(cx, cy, r, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  const t = lenSq > 0 ? clamp(((cx - x1) * dx + (cy - y1) * dy) / lenSq, 0, 1) : 0;
  return Math.hypot(cx - (x1 + dx * t), cy - (y1 + dy * t)) < r;
}

export function hitsObstacle(world, x, y, prevX = x, prevY = y) {
  return Boolean(world?.obstacles?.some(o => segmentHitsCircle(o.x, o.y, o.r, prevX, prevY, x, y)));
}

function drawHorizontalWall(ctx, worldY, cameraX, cameraY, ground) {
  const screenY = worldY - cameraY;
  ctx.fillStyle = ground.border;
  ctx.fillRect(-cameraX, screenY, WORLD_WIDTH, 10);

  // Two staggered courses of chunky stone blocks make the world edge read as a wall.
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.lineWidth = 1;
  for (let course = 0; course < 2; course++) {
    const offset = course * 6;
    for (let x = -offset; x < WORLD_WIDTH; x += 12) {
      ctx.strokeRect(x - cameraX + 0.5, screenY + course * 5 + 0.5, 12, 5);
    }
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.fillRect(-cameraX, screenY, WORLD_WIDTH, 1);
}

function drawVerticalWall(ctx, worldX, cameraX, cameraY, ground) {
  const screenX = worldX - cameraX;
  ctx.fillStyle = ground.border;
  ctx.fillRect(screenX, -cameraY, 10, WORLD_HEIGHT);

  ctx.strokeStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.lineWidth = 1;
  for (let course = 0; course < 2; course++) {
    const offset = course * 6;
    for (let y = -offset; y < WORLD_HEIGHT; y += 12) {
      ctx.strokeRect(screenX + course * 5 + 0.5, y - cameraY + 0.5, 5, 12);
    }
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.fillRect(screenX, -cameraY, 1, WORLD_HEIGHT);
}

function drawBoundaryWall(ctx, state, ground) {
  const { cameraX, cameraY } = state;
  drawHorizontalWall(ctx, 0, cameraX, cameraY, ground);
  drawHorizontalWall(ctx, WORLD_HEIGHT - 10, cameraX, cameraY, ground);
  drawVerticalWall(ctx, 0, cameraX, cameraY, ground);
  drawVerticalWall(ctx, WORLD_WIDTH - 10, cameraX, cameraY, ground);
}

export function drawWorld(ctx, state, world) {
  const ground = groundPalette(state.stage);
  ctx.fillStyle = ground.base;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.fillStyle = ground.grass;
  for (const [x, y] of world.grass) {
    const screenX = x - state.cameraX;
    const screenY = y - state.cameraY;
    if (screenX >= 0 && screenX < VIEW_WIDTH && screenY >= 0 && screenY < VIEW_HEIGHT) ctx.fillRect(Math.floor(screenX), Math.floor(screenY), 1, 1);
  }
  for (const h of world.hazards) {
    const sx = Math.round(h.x - state.cameraX);
    const sy = Math.round(h.y - state.cameraY);
    const r = Math.round(h.r);
    if (sx < -r || sx > VIEW_WIDTH + r || sy < -r || sy > VIEW_HEIGHT + r) continue;
    const [outer, inner] = HAZARD_COLORS[h.type];
    ctx.fillStyle = outer; ctx.fillRect(sx - r, sy - Math.round(r * 0.7), r * 2, Math.round(r * 1.4));
    ctx.fillStyle = inner; ctx.fillRect(sx - r + 3, sy - Math.round(r * 0.7) + 2, r * 2 - 6, Math.round(r * 1.4) - 4);
  }
  const visibleTrees = [];
  for (const tree of world.trees) {
    const screenX = tree.x - state.cameraX;
    const screenY = tree.y - state.cameraY;
    if (screenX >= -16 && screenX < VIEW_WIDTH + 16 && screenY >= -16 && screenY < VIEW_HEIGHT + 18) {
      const screenTree = toScreen(tree, state);
      visibleTrees.push(screenTree);
      drawTreeTrunk(ctx, screenTree, ground);
    }
  }
  for (const stone of world.stones) {
    const screenX = stone.x - state.cameraX;
    const screenY = stone.y - state.cameraY;
    if (screenX >= -10 && screenX < VIEW_WIDTH + 10 && screenY >= -10 && screenY < VIEW_HEIGHT + 10) {
      drawStone(ctx, toScreen(stone, state), ground);
    }
  }

  drawBoundaryWall(ctx, state, ground);
  if (state.heartContainer) {
    drawHeartContainer(ctx, toScreen(state.heartContainer, state));
  }
  for (const monster of state.monsters) {
    drawMonster(ctx, toScreen(monster, state));
  }
  const { player } = state;
  // Blink while invulnerable after taking a hit.
  if (player.hurtTimer <= 0 || Math.floor(player.hurtTimer * 12) % 2 === 0) {
    drawWizard(ctx, toScreen(player, state));
  }
  for (const ball of state.projectiles) {
    PROJECTILE_DRAWERS[ball.element](ctx, toScreen(ball, state));
  }
  for (const ball of state.enemyFireballs) {
    drawFireball(ctx, toScreen(ball, state));
  }
  for (const arc of state.lightningArcs) {
    drawLightningArc(ctx, {
      ...arc,
      fromX: Math.round(arc.fromX - state.cameraX),
      fromY: Math.round(arc.fromY - state.cameraY),
      toX: Math.round(arc.toX - state.cameraX),
      toY: Math.round(arc.toY - state.cameraY),
    });
  }
  for (const tree of visibleTrees) {
    drawTreeTop(ctx, tree, ground);
  }
  for (const particle of state.particles) {
    drawParticle(ctx, toScreen(particle, state));
  }
  for (const a of world.ambient) {
    const sx = Math.round(a.x - state.cameraX);
    const sy = Math.round(a.y - state.cameraY);
    if (sx >= 0 && sx < VIEW_WIDTH && sy >= 0 && sy < VIEW_HEIGHT) {
      ctx.fillStyle = a.color; ctx.fillRect(sx, sy, 2, 2);
    }
  }
  for (const dmg of state.damageNumbers) {
    drawPixelText(ctx, dmg.text, Math.round(dmg.x - state.cameraX), Math.round(dmg.y - state.cameraY), {
      color: dmg.color, align: 'center', shadow: '#000000',
    });
  }
}
