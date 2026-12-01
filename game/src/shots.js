// The screenshot scenes behind ?shot=start|play|night|end. Each one sets the real world to a
// fixed, deterministic state (same seed, same frame) and returns the screen to draw over it:
// the title over a morning vale, midday chopping with a full HUD, a night camp with the fire
// lit and wolves at the edge of the light, and a dawn camp with the game-over summary.
import { STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

function nearestTree(state) {
  let best = null;
  let bestD = Infinity;
  for (const t of state.trees) {
    if (t.gone) continue;
    const dx = t.x - state.player.x;
    const dy = t.y - state.player.y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = t; }
  }
  return best;
}

function buildCamp(world) {
  const s = world.state;
  const p = s.player;
  p.x = 640; p.y = 420;
  s.fires.push({ x: 640, y: 330, lit: true, crackle: 0.7 });
  s.walls.push({ x: 520, y: 300 });
  s.walls.push({ x: 560, y: 300 });
  s.walls.push({ x: 600, y: 300 });
  s.walls.push({ x: 680, y: 300 });
  s.walls.push({ x: 720, y: 300 });
  s.walls.push({ x: 520, y: 460 });
  s.walls.push({ x: 720, y: 460 });
  s.bench = { x: 730, y: 400 };
  s.inv.wood = 12; s.inv.stone = 8; s.inv.berry = 6; s.inv.meat = 2; s.inv.cooked = 1;
  s.inv.axe = true;
}

/**
 * Set `world` to the named scene (start, play, night or end; any other name is start) and
 * return the screen to draw over it and the best run to show.
 */
export function stageShot(name, world) {
  world.reset();
  const s = world.state;
  if (name !== 'play' && name !== 'night' && name !== 'end') {
    s.time = 0.12;
    s.inv.wood = 2; s.inv.berry = 3;
    for (let i = 0; i < 5 / STEP; i += 1) world.step(STEP, { x: 0, y: 0 }, {});
    s.time = 0.12;
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    // Walk to the nearest tree and chop it, for real, so the frame shows a mid-swing chop
    // against a living tree: stop chopping while the tree still stands, so the axe, the
    // slash mark and the "+1 WOOD" float are all in the frame, with a rabbit hopping nearby.
    s.time = 0.25;
    const tree = nearestTree(s);
    for (let i = 0; i < 14 / STEP; i += 1) {
      const dx = tree.x - s.player.x;
      const dy = tree.y + 10 - s.player.y;
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      const move = d > 62 ? { x: dx / d, y: dy / d } : { x: 0, y: 0 };
      const act = d <= 62 && i % 30 === 0 && tree.hp > 1 ? { gather: true } : {};
      world.step(STEP, move, act);
      if (d <= 62 && tree.hp <= 1) break;
    }
    s.player.swing = 0.28;
    s.player.dirX = 1; s.player.dirY = 0;
    // Step the player clear of the trunk, into open grass left of the tree, facing it:
    // the teal cloak reads against grass instead of hiding behind the canopy, the axe
    // swings toward the tree, and the player still stands inside gather range.
    s.player.x = tree.x - 58;
    s.player.y = tree.y + 34;
    // One "+1 WOOD" float only, above the canopy over open grass: the walk loop's own
    // gather floats pile up on the canopy in near-identical colours and read as a smear.
    s.floats.length = 0;
    s.floats.push({ x: tree.x - 10, y: tree.y - 74, text: '+1 WOOD', color: '#e8a83c', life: 1.2 });
    s.inv.berry = 4; s.inv.stone = 2;
    s.rabbits[0].x = tree.x + 130; s.rabbits[0].y = tree.y + 60;
    s.message = ''; s.messageTime = 0;
    // Shot only: the crafting panel opens over the scene (normal play is untouched).
    s.shotCraft = true;
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'night') {
    s.time = 0.74;
    buildCamp(world);
    s.player.torchTime = 40;
    s.inv.torch = true;
    s.health = 80; s.hunger = 62;
    world.step(STEP, { x: 0, y: 0 }, {});
    // Wolves at the edge of the firelight, stalking — close enough that the fire
    // catches their grey outline and amber eyes.
    s.wolves.push({ x: 640, y: 190, bite: 0, stalk: 1.2, hp: 2 });
    s.wolves.push({ x: 460, y: 345, bite: 0, stalk: 3.9, hp: 2 });
    s.wolves.push({ x: 802, y: 296, bite: 0, stalk: 5.4, hp: 2 });
    s.message = 'Night falls — wolves prowl the vale. Stay by the fire!';
    s.messageTime = 3;
    return { screen: SCREEN_PLAY, best: 0 };
  }
  // end: a built camp at dawn, with the game-over summary over it.
  s.time = 0.985;
  s.day = 3;
  buildCamp(world);
  s.inv.wood = 18; s.inv.stone = 11; s.inv.berry = 9; s.inv.meat = 3; s.inv.cooked = 2;
  s.health = 0;
  s.over = true;
  s.daysSurvived = 3;
  s.message = '';
  s.messageTime = 0;
  return { screen: SCREEN_OVER, best: 3 };
}
