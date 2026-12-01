// The vale's rules and state, with no drawing and no browser in it: the wanderer, the trees,
// stones, berry bushes, rabbits and wolves, the campfire, walls and workbench, the day/night
// clock, health and hunger, and the little inventory. step() advances one fixed step and returns
// what happened as bit flags, so the caller can react (and play sounds) without the world knowing
// about screens or audio. Nothing here allocates after createWorld returns.
import { COST, DAY_LEN, FIELD, PLAYER } from './config.js';

export const EVENT_CHOP = 1;
export const EVENT_PICKUP = 2;
export const EVENT_HURT = 4;
export const EVENT_OVER = 8;
export const EVENT_BUILD = 16;
export const EVENT_HOWL = 32;
export const EVENT_EAT = 64;
export const EVENT_CRAFT = 128;

export const KIND_TREE = 0;
export const KIND_STONE = 1;
export const KIND_BUSH = 2;

const TAU = Math.PI * 2;

function dist(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return Math.sqrt(dx * dx + dy * dy);
}

export function createWorld(random) {
  const player = {
    x: FIELD.width / 2, y: FIELD.height / 2 + 60,
    dirX: 0, dirY: 1, swing: 0, moving: false, hurtFlash: 0, torchTime: 0,
  };
  const trees = [];
  const stones = [];
  const bushes = [];
  const rabbits = [];
  const wolves = [];
  const fires = [];
  const walls = [];
  const floats = [];
  const leaves = [];
  const state = {
    player, trees, stones, bushes, rabbits, wolves, fires, walls, floats, leaves,
    bench: null,
    inv: { wood: 0, stone: 0, berry: 0, meat: 0, cooked: 0, axe: false, torch: false },
    health: 100, hunger: 100,
    day: 1, time: 0.12, // 0..1 through the day: 0-0.55 day, 0.55-0.65 dusk, 0.65-0.95 night, 0.95-1 dawn
    elapsed: 0, over: false, daysSurvived: 0,
    blueprint: 0, // 0 campfire, 1 wall, 2 workbench
    nightSpawned: false, howled: false,
    message: '', messageTime: 0,
    rabbitTimer: 0,
  };

  function scatter(count, margin, minGap, place) {
    let made = 0;
    let guard = 0;
    const pts = [];
    while (made < count && guard < 400) {
      guard += 1;
      const x = margin + random() * (FIELD.width - margin * 2);
      const y = 90 + random() * (FIELD.height - 170);
      if (dist(x, y, FIELD.width / 2, FIELD.height / 2 + 60) < 120) continue;
      let ok = true;
      for (const p of pts) if (dist(x, y, p.x, p.y) < minGap) { ok = false; break; }
      if (!ok) continue;
      pts.push({ x, y });
      place(x, y);
      made += 1;
    }
  }

  function reset() {
    trees.length = 0; stones.length = 0; bushes.length = 0; rabbits.length = 0;
    wolves.length = 0; fires.length = 0; walls.length = 0; floats.length = 0; leaves.length = 0;
    state.bench = null;
    state.inv = { wood: 0, stone: 0, berry: 0, meat: 0, cooked: 0, axe: false, torch: false };
    state.health = 100; state.hunger = 100;
    state.day = 1; state.time = 0.12; state.elapsed = 0; state.over = false; state.daysSurvived = 0;
    state.blueprint = 0; state.nightSpawned = false; state.howled = false;
    state.message = ''; state.messageTime = 0; state.rabbitTimer = 0;
    state.shotCraft = false; // Screenshot scenes only: auto-open the crafting panel.
    player.x = FIELD.width / 2; player.y = FIELD.height / 2 + 60;
    player.dirX = 0; player.dirY = 1; player.swing = 0; player.torchTime = 0; player.hurtFlash = 0;
    scatter(14, 60, 95, (x, y) => trees.push({ x, y, hp: 3, gone: false, sway: random() * TAU, hue: random() }));
    scatter(6, 60, 110, (x, y) => stones.push({ x, y, hp: 2, gone: false }));
    scatter(5, 60, 120, (x, y) => bushes.push({ x, y, berries: 4, regrow: 0 }));
    scatter(4, 80, 130, (x, y) => rabbits.push({ x, y, vx: 0, vy: 0, wander: 0, hop: random() * TAU }));
    for (let i = 0; i < 90; i += 1) {
      leaves.push({ x: random() * FIELD.width, y: random() * FIELD.height, s: 2 + random() * 3, c: random(), drift: 6 + random() * 10 });
    }
  }

  function isNight() {
    return state.time >= 0.62 && state.time < 0.97;
  }
  function isDusk() {
    return state.time >= 0.55 && state.time < 0.62;
  }

  /** Radius of safety around the player at night: firelight first, then the torch, then a little moonlight. */
  function lightRadius() {
    let r = isNight() ? 70 : 0;
    if (player.torchTime > 0) r = Math.max(r, 150);
    for (const f of fires) {
      const d = dist(player.x, player.y, f.x, f.y);
      if (d < 190) r = Math.max(r, 190 - d * 0.35);
    }
    return r;
  }

  function say(text) {
    state.message = text;
    state.messageTime = 3;
  }

  function addFloat(x, y, text, color) {
    floats.push({ x, y, text, color, life: 1.2 });
    if (floats.length > 12) floats.shift();
  }

  function nearestResource() {
    let best = null;
    let bestD = PLAYER.gatherRange;
    for (const t of trees) {
      if (t.gone) continue;
      const d = dist(player.x, player.y, t.x, t.y + 10);
      if (d < bestD) { bestD = d; best = { kind: KIND_TREE, ref: t }; }
    }
    for (const s of stones) {
      if (s.gone) continue;
      const d = dist(player.x, player.y, s.x, s.y);
      if (d < bestD) { bestD = d; best = { kind: KIND_STONE, ref: s }; }
    }
    for (const b of bushes) {
      if (b.berries <= 0) continue;
      const d = dist(player.x, player.y, b.x, b.y);
      if (d < bestD) { bestD = d; best = { kind: KIND_BUSH, ref: b }; }
    }
    return best;
  }

  function nearestRabbit() {
    for (const r of rabbits) {
      if (dist(player.x, player.y, r.x, r.y) < 52) return r;
    }
    return null;
  }

  function gather() {
    if (state.over) return 0;
    const rabbit = nearestRabbit();
    if (rabbit) {
      rabbits.splice(rabbits.indexOf(rabbit), 1);
      state.inv.meat += 1;
      state.rabbitTimer = 18;
      addFloat(rabbit.x, rabbit.y - 20, '+1 MEAT', '#ffd9a0');
      player.swing = 0.25;
      return EVENT_PICKUP;
    }
    const target = nearestResource();
    if (!target) { say('Nothing to gather here — walk up to a tree, stone or bush.'); return 0; }
    player.swing = 0.3;
    if (target.kind === KIND_TREE) {
      const dmg = state.inv.axe ? 2 : 1;
      target.ref.hp -= dmg;
      state.inv.wood += 1;
      addFloat(target.ref.x, target.ref.y - 46, '+1 WOOD', '#e8a83c');
      if (target.ref.hp <= 0) {
        target.ref.gone = true;
        state.inv.wood += 2;
        addFloat(target.ref.x, target.ref.y - 66, 'TREE DOWN  +2 WOOD', '#ffd23e');
      }
      return EVENT_CHOP;
    }
    if (target.kind === KIND_STONE) {
      target.ref.hp -= 1;
      state.inv.stone += 1;
      addFloat(target.ref.x, target.ref.y - 26, '+1 STONE', '#c9c9cf');
      if (target.ref.hp <= 0) target.ref.gone = true;
      return EVENT_CHOP;
    }
    const take = Math.min(2, target.ref.berries);
    target.ref.berries -= take;
    target.ref.regrow = 30;
    state.inv.berry += take;
    addFloat(target.ref.x, target.ref.y - 26, `+${take} BERRIES`, '#ff6b5e');
    return EVENT_PICKUP;
  }

  function canAfford(cost) {
    return state.inv.wood >= cost.wood && state.inv.stone >= cost.stone;
  }
  function pay(cost) {
    state.inv.wood -= cost.wood;
    state.inv.stone -= cost.stone;
  }

  function build() {
    if (state.over) return 0;
    const bx = Math.round((player.x + player.dirX * 64) / 40) * 40;
    const by = Math.round((player.y + player.dirY * 64) / 40) * 40;
    if (bx < 40 || bx > FIELD.width - 40 || by < 110 || by > FIELD.height - 40) { say('No room to build there.'); return 0; }
    if (state.blueprint === 0) {
      if (fires.length >= 3) { say('Three campfires are enough for one vale.'); return 0; }
      if (!canAfford(COST.fire)) { say(`Campfire needs ${COST.fire.wood} wood + ${COST.fire.stone} stone.`); return 0; }
      pay(COST.fire);
      fires.push({ x: bx, y: by, lit: true, crackle: random() * TAU });
      addFloat(bx, by - 30, 'CAMPFIRE BUILT', '#ffd23e');
      return EVENT_BUILD;
    }
    if (state.blueprint === 1) {
      for (const w of walls) if (w.x === bx && w.y === by) { say('A wall already stands there.'); return 0; }
      if (!canAfford(COST.wall)) { say(`A wall needs ${COST.wall.wood} wood.`); return 0; }
      pay(COST.wall);
      walls.push({ x: bx, y: by });
      addFloat(bx, by - 24, 'WALL RAISED', '#e8a83c');
      return EVENT_BUILD;
    }
    if (state.bench) { say('The workbench already stands.'); return 0; }
    if (!canAfford(COST.bench)) { say(`Workbench needs ${COST.bench.wood} wood + ${COST.bench.stone} stone.`); return 0; }
    pay(COST.bench);
    state.bench = { x: bx, y: by };
    addFloat(bx, by - 30, 'WORKBENCH BUILT', '#ffd23e');
    return EVENT_BUILD;
  }

  function craft() {
    if (state.over) return 0;
    if (!state.bench) { say('Build a workbench first (B cycles the blueprint).'); return 0; }
    if (dist(player.x, player.y, state.bench.x, state.bench.y) > 110) { say('Stand by the workbench to craft.'); return 0; }
    if (state.inv.axe) { say('You already carry an axe.'); return 0; }
    if (!canAfford(COST.axe)) { say(`An axe needs ${COST.axe.wood} wood + ${COST.axe.stone} stone.`); return 0; }
    pay(COST.axe);
    state.inv.axe = true;
    addFloat(player.x, player.y - 30, 'AXE CRAFTED', '#ffd23e');
    return EVENT_CRAFT;
  }

  function toggleTorch() {
    if (state.over) return 0;
    if (player.torchTime > 0) { player.torchTime = 0; state.inv.torch = false; say('Torch snuffed out.'); return 0; }
    if (state.inv.wood < COST.torch.wood) { say('A torch needs 1 wood.'); return 0; }
    state.inv.wood -= COST.torch.wood;
    player.torchTime = 40;
    state.inv.torch = true;
    addFloat(player.x, player.y - 30, 'TORCH LIT', '#ffb347');
    return EVENT_BUILD;
  }

  function eat() {
    if (state.over) return 0;
    if (state.inv.cooked > 0) {
      state.inv.cooked -= 1;
      state.hunger = Math.min(100, state.hunger + 45);
      state.health = Math.min(100, state.health + 10);
      addFloat(player.x, player.y - 30, 'ATE ROAST  +45', '#8fce4d');
      return EVENT_EAT;
    }
    if (state.inv.berry > 0) {
      state.inv.berry -= 1;
      state.hunger = Math.min(100, state.hunger + 20);
      addFloat(player.x, player.y - 30, 'ATE BERRIES  +20', '#ff6b5e');
      return EVENT_EAT;
    }
    say('Nothing to eat — gather berries or hunt a rabbit.');
    return 0;
  }

  function cook() {
    if (state.over) return 0;
    let nearFire = false;
    for (const f of fires) if (dist(player.x, player.y, f.x, f.y) < 110) nearFire = true;
    if (!nearFire) { say('Stand by a campfire to cook.'); return 0; }
    if (state.inv.meat <= 0) { say('No raw meat to cook — hunt a rabbit.'); return 0; }
    state.inv.meat -= 1;
    state.inv.cooked += 1;
    addFloat(player.x, player.y - 30, 'COOKED ROAST', '#ffb347');
    return EVENT_EAT;
  }

  function spawnWolves() {
    const n = 2 + Math.min(2, state.day - 1);
    for (let i = 0; i < n; i += 1) {
      const edge = Math.floor(random() * 4);
      let x = 60; let y = 140;
      if (edge === 0) { x = 40 + random() * 200; y = 120; }
      else if (edge === 1) { x = FIELD.width - 40 - random() * 200; y = 120; }
      else if (edge === 2) { x = 40; y = 200 + random() * 400; }
      else { x = FIELD.width - 40; y = 200 + random() * 400; }
      wolves.push({ x, y, bite: 0, stalk: random() * TAU, hp: 2 });
    }
  }

  function blocked(x, y) {
    for (const w of walls) {
      if (Math.abs(x - w.x) < 34 && Math.abs(y - w.y) < 26) return true;
    }
    return false;
  }

  function step(dt, move, actions) {
    let events = 0;
    if (state.over) return events;
    state.elapsed += dt;

    // The clock: a day passes, dawn breaks, the counter climbs.
    const prevTime = state.time;
    state.time += dt / DAY_LEN;
    if (state.time >= 1) {
      state.time -= 1;
      state.day += 1;
      state.nightSpawned = false;
      state.howled = false;
    }
    if (!state.nightSpawned && prevTime < 0.65 && state.time >= 0.65) {
      state.nightSpawned = true;
      spawnWolves();
      events |= EVENT_HOWL;
      say('Night falls — wolves prowl the vale. Stay by the fire!');
    }
    if (isNight() && !state.howled && state.time > 0.68) {
      state.howled = true;
      events |= EVENT_HOWL;
    }
    if (prevTime < 0.97 && state.time >= 0.97) say(`Dawn of day ${state.day + 1} — you survived the night.`);

    // Hunger gnaws; an empty belly eats health instead.
    state.hunger = Math.max(0, state.hunger - dt * 0.55);
    if (state.hunger <= 0) state.health -= dt * 2;
    else if (state.hunger > 60 && state.health < 100) state.health = Math.min(100, state.health + dt * 0.8);

    if (player.swing > 0) player.swing = Math.max(0, player.swing - dt);
    if (player.hurtFlash > 0) player.hurtFlash = Math.max(0, player.hurtFlash - dt);
    if (player.torchTime > 0) {
      player.torchTime -= dt;
      if (player.torchTime <= 0) { state.inv.torch = false; say('Your torch burns out.'); }
    }
    if (state.messageTime > 0) state.messageTime = Math.max(0, state.messageTime - dt);

    // Movement: keyboard vector, or a clicked destination.
    let mx = move.x;
    let my = move.y;
    if (mx === 0 && my === 0 && move.target) {
      const dx = move.target.x - player.x;
      const dy = move.target.y - player.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d > 8) { mx = dx / d; my = dy / d; }
      else move.target = null;
    }
    const len = Math.sqrt(mx * mx + my * my);
    player.moving = len > 0;
    if (len > 0) {
      mx /= len; my /= len;
      player.dirX = mx; player.dirY = my;
      const nx = player.x + mx * PLAYER.speed * dt;
      const ny = player.y + my * PLAYER.speed * dt;
      if (!blocked(nx, player.y)) player.x = Math.min(FIELD.width - 24, Math.max(24, nx));
      if (!blocked(player.x, ny)) player.y = Math.min(FIELD.height - 24, Math.max(104, ny));
    }

    // One-shot actions, in the order the player pressed them.
    if (actions.gather) events |= gather();
    if (actions.build) events |= build();
    if (actions.craft) events |= craft();
    if (actions.torch) events |= toggleTorch();
    if (actions.eat) events |= eat();
    if (actions.cook) events |= cook();
    if (actions.cycle) state.blueprint = (state.blueprint + 1) % 3;

    // Berry bushes regrow; rabbits hop back in after a catch.
    for (const b of bushes) {
      if (b.berries < 4 && b.regrow > 0) {
        b.regrow -= dt;
        if (b.regrow <= 0) b.berries = 4;
      }
    }
    state.rabbitTimer -= dt;
    if (state.rabbitTimer <= 0 && rabbits.length < 4) {
      state.rabbitTimer = 20;
      rabbits.push({ x: 60 + random() * (FIELD.width - 120), y: 140 + random() * 300, vx: 0, vy: 0, wander: 0, hop: random() * TAU });
    }

    // Rabbits wander and bolt from the wanderer.
    for (const r of rabbits) {
      r.hop += dt * 6;
      r.wander -= dt;
      const d = dist(player.x, player.y, r.x, r.y);
      if (d < 95) {
        const dx = (r.x - player.x) / (d || 1);
        const dy = (r.y - player.y) / (d || 1);
        r.x += dx * 150 * dt; r.y += dy * 150 * dt;
      } else if (r.wander <= 0) {
        r.wander = 1 + random() * 2;
        const a = random() * TAU;
        r.vx = Math.cos(a) * 42; r.vy = Math.sin(a) * 42;
      } else {
        r.x += r.vx * dt; r.y += r.vy * dt;
      }
      r.x = Math.min(FIELD.width - 30, Math.max(30, r.x));
      r.y = Math.min(FIELD.height - 30, Math.max(110, r.y));
    }

    // Wolves: at night they close in, but firelight and walls hold them off; by day they flee.
    const light = lightRadius();
    for (const w of wolves) {
      if (w.bite > 0) w.bite -= dt;
      const d = dist(player.x, player.y, w.x, w.y);
      if (!isNight()) {
        w.x += (w.x - player.x) / (d || 1) * 120 * dt;
        w.y += (w.y - player.y) / (d || 1) * 120 * dt;
        continue;
      }
      w.stalk += dt * 0.7;
      if (d > light + 46) {
        const dx = (player.x - w.x) / d;
        const dy = (player.y - w.y) / d;
        const nx = w.x + dx * 96 * dt;
        const ny = w.y + dy * 96 * dt;
        if (!blocked(nx, w.y)) w.x = nx;
        if (!blocked(w.x, ny)) w.y = ny;
      } else if (d > 34) {
        // Stalk the edge of the light, circling.
        const tx = player.x + Math.cos(w.stalk) * (light + 30);
        const ty = player.y + Math.sin(w.stalk) * (light + 30);
        const dd = dist(w.x, w.y, tx, ty) || 1;
        w.x += (tx - w.x) / dd * 70 * dt;
        w.y += (ty - w.y) / dd * 70 * dt;
      } else if (w.bite <= 0) {
        w.bite = 1.3;
        state.health -= 10;
        player.hurtFlash = 0.5;
        player.x += (player.x - w.x) / (d || 1) * 26;
        player.y += (player.y - w.y) / (d || 1) * 26;
        addFloat(player.x, player.y - 30, '-10  WOLF BITE!', '#ff5a4d');
        events |= EVENT_HURT;
      }
    }
    // Wolves that fled far off at dawn are gone.
    for (let i = wolves.length - 1; i >= 0; i -= 1) {
      const w = wolves[i];
      if (!isNight() && (w.x < 20 || w.x > FIELD.width - 20 || w.y < 100 || w.y > FIELD.height - 20)) wolves.splice(i, 1);
    }

    // Drifting leaves and floating pickup text.
    for (const l of leaves) {
      l.x += Math.sin(state.elapsed * 0.7 + l.c * 9) * 8 * dt;
      l.y += l.drift * dt;
      if (l.y > FIELD.height) { l.y = 100; l.x = random() * FIELD.width; }
    }
    for (let i = floats.length - 1; i >= 0; i -= 1) {
      floats[i].life -= dt;
      floats[i].y -= 22 * dt;
      if (floats[i].life <= 0) floats.splice(i, 1);
    }

    if (state.health <= 0) {
      state.health = 0;
      state.over = true;
      state.daysSurvived = state.day;
      events |= EVENT_OVER;
    }
    return events;
  }

  reset();
  return {
    state, reset, step, isNight, isDusk, lightRadius,
    gather, build, craft, toggleTorch, eat, cook,
  };
}
