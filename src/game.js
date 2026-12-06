import { getLevelConfig } from './config.js';

const canvas = document.querySelector('#game');
const ctx = canvas.getContext('2d');
const W = canvas.width;
const H = canvas.height;
const WORLD_WIDTH = W * 3;
const WORLD_HEIGHT = H * 3;
const AGGRO_RANGE = 82;
const HEALTH_MAX = 5;
const PLAYER_SPEED = 72;
const FIREBALL_SPEED = 145;
const LEVEL_START_GRACE = 1;
const heldDirections = new Set();
const keysByPointer = new Map();
const grass = Array.from({ length: 950 }, () => [Math.random() * WORLD_WIDTH, Math.random() * WORLD_HEIGHT]);
const trees = Array.from({ length: 34 }, () => ({
  x: 28 + Math.random() * (WORLD_WIDTH - 56),
  y: 18 + Math.random() * (WORLD_HEIGHT - 36),
  size: 0.8 + Math.random() * 0.45,
}));
const stones = Array.from({ length: 52 }, () => ({
  x: 10 + Math.random() * (WORLD_WIDTH - 20),
  y: 14 + Math.random() * (WORLD_HEIGHT - 28),
  size: 0.7 + Math.random() * 0.6,
}));
const GROUND_PALETTES = {
  1: { base: '#56bd58', grass: '#3e9e49', border: '#4a9f4d' },
  2: { base: '#4a86c5', grass: '#366da6', border: '#3f78b3' },
  3: { base: '#bd5656', grass: '#9e3e3e', border: '#9f4a4a' },
};
let player;
let monsters;
let fireballs;
let stage;
let stageStartTimer;
let defeated;
let levelComplete;
let lastTime = 0;
let score;
let cameraX;
let cameraY;
// Progression is kept outside the run state so restarting after death doesn't reset it.
let savedLevel = 1;
let savedXp = 0;

function xpNeededForLevel(level) {
  return 5 + (level - 1) * 3;
}

function attackDamage(level) {
  return 1 + Math.floor((level - 1) / 2);
}

function reset() {
  stage = 1;
  player = {
    x: 48,
    y: WORLD_HEIGHT / 2,
    health: HEALTH_MAX,
    hurtTimer: 0,
    level: savedLevel,
    xp: savedXp,
  };
  monsters = [];
  fireballs = [];
  defeated = false;
  levelComplete = false;
  score = 0;
  cameraX = 0;
  cameraY = Math.max(0, Math.min(WORLD_HEIGHT - H, player.y - H / 2));
  startStage();
  heldDirections.clear();
  keysByPointer.clear();
  const again = document.querySelector('#again');
  again.textContent = 'PLAY AGAIN';
  again.style.display = 'none';
  document.querySelectorAll('.control.held').forEach(button => button.classList.remove('held'));
}

function drawWizard(x, y) {
  ctx.fillStyle = '#203b86'; ctx.fillRect(x - 6, y - 10, 12, 8);
  ctx.fillStyle = '#3158bd'; ctx.fillRect(x - 8, y - 7, 16, 5);
  ctx.fillStyle = '#f2c84b'; ctx.fillRect(x - 5, y - 5, 10, 8);
  ctx.fillStyle = '#fff4d6'; ctx.fillRect(x - 4, y - 3, 8, 5);
  ctx.fillStyle = '#203b86'; ctx.fillRect(x - 2, y - 2, 2, 2); ctx.fillRect(x + 2, y - 2, 2, 2);
  ctx.fillStyle = '#76513a'; ctx.fillRect(x - 5, y + 3, 10, 3);
  ctx.fillStyle = '#4d3025'; ctx.fillRect(x - 5, y + 6, 4, 3); ctx.fillRect(x + 1, y + 6, 4, 3);
}

function drawTree(tree) {
  const { x, y, size } = tree;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ctx.fillStyle = '#39743a'; ctx.fillRect(-8, 8, 16, 3);
  ctx.fillStyle = '#5b3827'; ctx.fillRect(-3, 0, 6, 12);
  ctx.fillStyle = '#75482d'; ctx.fillRect(-1, 2, 2, 8);
  ctx.fillStyle = '#1f6538'; ctx.fillRect(-10, -5, 20, 12);
  ctx.fillStyle = '#2c8545'; ctx.fillRect(-8, -10, 16, 12);
  ctx.fillStyle = '#48a951'; ctx.fillRect(-4, -13, 9, 8);
  ctx.restore();
}

function drawStone(stone) {
  const { x, y, size } = stone;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ctx.fillStyle = '#397b43'; ctx.fillRect(-6, 3, 12, 3);
  ctx.fillStyle = '#777c78'; ctx.fillRect(-6, -2, 12, 6);
  ctx.fillStyle = '#9b9e91'; ctx.fillRect(-4, -5, 8, 5);
  ctx.fillStyle = '#c0bd9e'; ctx.fillRect(-2, -4, 4, 2);
  ctx.restore();
}

function drawMonster(monster) {
  const { x, y } = monster;
  const colors = monster.elite
    ? ['#782c62', '#c34b91', '#f28dc2']
    : ['#206b3a', '#319b50', '#86dc63'];
  ctx.fillStyle = colors[0]; ctx.fillRect(x - 11, y - 2, 22, 10);
  ctx.fillStyle = colors[1]; ctx.fillRect(x - 9, y - 8, 18, 12);
  ctx.fillStyle = colors[2]; ctx.fillRect(x - 6, y - 6, 12, 6);
  ctx.fillStyle = '#183b2c'; ctx.fillRect(x - 4, y - 3, 2, 2); ctx.fillRect(x + 3, y - 3, 2, 2);
  ctx.fillStyle = colors[0]; ctx.fillRect(x - 7, y + 8, 4, 3); ctx.fillRect(x + 3, y + 8, 4, 3);
  if (monster.maxHp > 1) {
    ctx.fillStyle = '#183b2c'; ctx.fillRect(x - 8, y - 13, 16, 2);
    ctx.fillStyle = '#ffe45c'; ctx.fillRect(x - 8, y - 13, 16 * monster.hp / monster.maxHp, 2);
  }
}

function spawnLevelEnemies(level) {
  const levelConfig = getLevelConfig(level);
  const columns = Math.ceil(Math.sqrt(levelConfig.enemyCount * WORLD_WIDTH / WORLD_HEIGHT));
  const rows = Math.ceil(levelConfig.enemyCount / columns);
  for (let i = 0; i < levelConfig.enemyCount; i++) {
    const maxHp = Math.random() < levelConfig.eliteChance ? 2 : 1;
    const column = i % columns;
    const row = Math.floor(i / columns);
    const cellWidth = WORLD_WIDTH / columns;
    const cellHeight = WORLD_HEIGHT / rows;
    // Spread the fixed enemy population across the whole arena, away from the start.
    const x = Math.max(100, (column + 0.5) * cellWidth + (Math.random() - 0.5) * cellWidth * 0.35);
    const y = (row + 0.5) * cellHeight + (Math.random() - 0.5) * cellHeight * 0.35;
    monsters.push({
      x: Math.min(WORLD_WIDTH - 20, x),
      y: Math.max(20, Math.min(WORLD_HEIGHT - 20, y)),
      hp: maxHp,
      maxHp,
      elite: maxHp > 1,
      hitTimer: 0,
      aggro: false,
    });
  }
}

function startStage() {
  monsters = [];
  fireballs = [];
  player.x = 48;
  player.y = WORLD_HEIGHT / 2;
  player.health = HEALTH_MAX;
  player.hurtTimer = 0;
  cameraX = 0;
  cameraY = Math.max(0, Math.min(WORLD_HEIGHT - H, player.y - H / 2));
  stageStartTimer = LEVEL_START_GRACE;
  spawnLevelEnemies(stage);
}

function advanceLevel() {
  if (!levelComplete || defeated) return;
  stage++;
  levelComplete = false;
  document.querySelector('#again').style.display = 'none';
  startStage();
}

function castFireball(targetX, targetY) {
  if (defeated || levelComplete) return;
  const dx = targetX - player.x;
  const dy = targetY - player.y;
  const distance = Math.hypot(dx, dy) || 1;
  fireballs.push({
    x: player.x, y: player.y,
    vx: dx / distance * FIREBALL_SPEED,
    vy: dy / distance * FIREBALL_SPEED,
    damage: attackDamage(player.level),
    life: 1.4,
  });
}

function endGame() {
  defeated = true;
  const again = document.querySelector('#again');
  again.textContent = 'PLAY AGAIN';
  again.style.display = 'block';
}

function gainXp(amount) {
  player.xp += amount;
  let xpNeeded = xpNeededForLevel(player.level);
  while (player.xp >= xpNeeded) {
    player.xp -= xpNeeded;
    player.level++;
    player.health = HEALTH_MAX;
    xpNeeded = xpNeededForLevel(player.level);
  }
  savedLevel = player.level;
  savedXp = player.xp;
}

function update(dt) {
  if (defeated || levelComplete) return;

  const dx = (heldDirections.has('right') ? 1 : 0) - (heldDirections.has('left') ? 1 : 0);
  const dy = (heldDirections.has('down') ? 1 : 0) - (heldDirections.has('up') ? 1 : 0);
  const length = Math.hypot(dx, dy) || 1;
  player.x = Math.max(10, Math.min(WORLD_WIDTH - 10, player.x + dx / length * PLAYER_SPEED * dt));
  player.y = Math.max(14, Math.min(WORLD_HEIGHT - 12, player.y + dy / length * PLAYER_SPEED * dt));
  cameraX = Math.max(0, Math.min(WORLD_WIDTH - W, player.x - W / 2));
  cameraY = Math.max(0, Math.min(WORLD_HEIGHT - H, player.y - H / 2));
  player.hurtTimer = Math.max(0, player.hurtTimer - dt);
  stageStartTimer = Math.max(0, stageStartTimer - dt);

  const levelConfig = getLevelConfig(stage);
  for (const monster of monsters) {
    const mx = player.x - monster.x;
    const my = player.y - monster.y;
    const distance = Math.hypot(mx, my) || 1;
    if (!monster.aggro && distance <= AGGRO_RANGE) monster.aggro = true;
    if (stageStartTimer <= 0 && monster.aggro) {
      const speed = levelConfig.monsterSpeed * (monster.elite ? 0.82 : 1);
      monster.x = Math.max(10, Math.min(WORLD_WIDTH - 10, monster.x + mx / distance * speed * dt));
      monster.y = Math.max(14, Math.min(WORLD_HEIGHT - 12, monster.y + my / distance * speed * dt));
    }
    monster.hitTimer = Math.max(0, monster.hitTimer - dt);
    if (stageStartTimer <= 0 && monster.aggro && distance < 15 && player.hurtTimer <= 0) {
      player.health--;
      player.hurtTimer = 0.85;
      if (player.health <= 0) endGame();
    }
  }

  for (const ball of fireballs) {
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.life -= dt;
    for (const monster of monsters) {
      if (monster.hitTimer <= 0 && Math.hypot(ball.x - monster.x, ball.y - monster.y) < 12) {
        monster.hp -= ball.damage;
        monster.hitTimer = 0.12;
        ball.life = 0;
        if (monster.hp <= 0) {
          score++;
          gainXp(monster.elite ? 3 : 1);
        }
        break;
      }
    }
  }
  monsters = monsters.filter(monster => monster.hp > 0);
  fireballs = fireballs.filter(ball => ball.life > 0 && ball.x > -8 && ball.x < WORLD_WIDTH + 8 && ball.y > -8 && ball.y < WORLD_HEIGHT + 8);

  if (!defeated && monsters.length === 0) {
    levelComplete = true;
    const again = document.querySelector('#again');
    again.textContent = 'NEXT LEVEL';
    again.style.display = 'block';
  }
}

function draw() {
  const ground = GROUND_PALETTES[Math.min(stage, 3)] ?? GROUND_PALETTES[3];
  ctx.fillStyle = ground.base; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = ground.grass;
  for (const [x, y] of grass) {
    const screenX = x - cameraX;
    const screenY = y - cameraY;
    if (screenX >= 0 && screenX < W && screenY >= 0 && screenY < H) ctx.fillRect(screenX, screenY, 1, 1);
  }
  for (const tree of trees) {
    const screenX = tree.x - cameraX;
    const screenY = tree.y - cameraY;
    if (screenX >= -16 && screenX < W + 16 && screenY >= -16 && screenY < H + 16) drawTree({ ...tree, x: screenX, y: screenY });
  }
  for (const stone of stones) {
    const screenX = stone.x - cameraX;
    const screenY = stone.y - cameraY;
    if (screenX >= -10 && screenX < W + 10 && screenY >= -10 && screenY < H + 10) drawStone({ ...stone, x: screenX, y: screenY });
  }
  ctx.fillStyle = ground.border;
  ctx.strokeStyle = ground.border;
  ctx.lineWidth = 2;
  ctx.strokeRect(-cameraX, -cameraY, WORLD_WIDTH, WORLD_HEIGHT);
  for (const monster of monsters) drawMonster({ ...monster, x: monster.x - cameraX, y: monster.y - cameraY });
  if (player.hurtTimer <= 0 || Math.floor(player.hurtTimer * 12) % 2 === 0) {
    drawWizard(player.x - cameraX, player.y - cameraY);
  }
  for (const ball of fireballs) {
    const screenX = ball.x - cameraX;
    const screenY = ball.y - cameraY;
    ctx.fillStyle = '#ff832e'; ctx.fillRect(screenX - 4, screenY - 4, 8, 8);
    ctx.fillStyle = '#ffe45c'; ctx.fillRect(screenX - 2, screenY - 2, 4, 4);
  }

  ctx.fillStyle = '#fff4d6'; ctx.font = 'bold 9px monospace'; ctx.textBaseline = 'top';
  ctx.textAlign = 'left'; ctx.fillText('STAGE ' + stage, 10, 9);
  ctx.textAlign = 'right'; ctx.fillText('ENEMIES ' + monsters.length, W - 10, 9);
  ctx.textAlign = 'left'; ctx.fillText('HP', 10, 22);
  for (let i = 0; i < HEALTH_MAX; i++) {
    ctx.fillStyle = i < player.health ? '#e95143' : '#593f3a';
    ctx.fillRect(27 + i * 10, 23, 7, 6);
  }

  const xpNeeded = xpNeededForLevel(player.level);
  ctx.fillStyle = '#593f3a'; ctx.fillRect(10, 33, W - 20, 5);
  ctx.fillStyle = '#ffe45c'; ctx.fillRect(10, 33, (W - 20) * player.xp / xpNeeded, 5);
  ctx.fillStyle = '#fff4d6'; ctx.font = 'bold 7px monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`XP ${player.xp}/${xpNeeded}  LV ${player.level}  ATK ${attackDamage(player.level)}`, W - 10, 42);

  if (stageStartTimer > 0 && !defeated && !levelComplete) {
    ctx.fillStyle = 'rgba(20,35,30,.5)'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ffe45c'; ctx.font = 'bold 16px monospace'; ctx.textAlign = 'center';
    ctx.fillText('READY', W / 2, H / 2 - 7);
    ctx.textAlign = 'left';
  }

  if (defeated || levelComplete) {
    ctx.fillStyle = 'rgba(20,35,30,.72)'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ffe45c'; ctx.font = 'bold 18px monospace'; ctx.textAlign = 'center';
    ctx.fillText(defeated ? 'GAME OVER' : 'STAGE CLEAR', W / 2, H / 2 - 30);
    ctx.fillStyle = '#fff4d6'; ctx.font = 'bold 9px monospace';
    ctx.fillText(`STAGE ${stage}  •  SLIMES ${score}`, W / 2, H / 2 - 8);
    ctx.textAlign = 'left';
  }
}

function frame(now) {
  const dt = lastTime ? Math.min((now - lastTime) / 1000, 0.05) : 0;
  lastTime = now;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}

canvas.addEventListener('pointerdown', event => {
  event.preventDefault();
  if (defeated || levelComplete) return;
  const bounds = canvas.getBoundingClientRect();
  castFireball(
    (event.clientX - bounds.left) * W / bounds.width + cameraX,
    (event.clientY - bounds.top) * H / bounds.height + cameraY,
  );
});

const keyDirections = {
  ArrowUp: 'up', w: 'up', W: 'up',
  ArrowLeft: 'left', a: 'left', A: 'left',
  ArrowRight: 'right', d: 'right', D: 'right',
  ArrowDown: 'down', s: 'down', S: 'down',
};
window.addEventListener('keydown', event => {
  const direction = keyDirections[event.key];
  if (direction) { event.preventDefault(); heldDirections.add(direction); }
  if (event.key === ' ' && defeated) reset();
  if (event.key === ' ' && levelComplete) advanceLevel();
});
window.addEventListener('keyup', event => {
  const direction = keyDirections[event.key];
  if (direction) heldDirections.delete(direction);
});

document.querySelectorAll('[data-direction]').forEach(button => {
  button.addEventListener('pointerdown', event => {
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    const direction = button.dataset.direction;
    heldDirections.add(direction);
    keysByPointer.set(event.pointerId, { direction, button });
    button.classList.add('held');
  });
});

function releaseControl(event) {
  const control = keysByPointer.get(event.pointerId);
  if (!control) return;
  heldDirections.delete(control.direction);
  control.button.classList.remove('held');
  keysByPointer.delete(event.pointerId);
}
window.addEventListener('pointerup', releaseControl);
window.addEventListener('pointercancel', releaseControl);
document.querySelector('#again').addEventListener('click', () => {
  if (levelComplete) advanceLevel();
  else reset();
});
window.addEventListener('contextmenu', event => event.preventDefault());
window.addEventListener('dblclick', event => event.preventDefault());

reset();
requestAnimationFrame(frame);
