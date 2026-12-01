// Drawing only: the vale's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled dark. Warm autumn
// colours by day; at night a darkness layer is punched through with radial light around the
// campfire, the torch and the wanderer, so the fire's radius is the game. Canvas shapes and
// text only — no images, no fonts fetched from anywhere.
import { FIELD, FONT, PALETTE } from './config.js';
import { KIND_BUSH, KIND_STONE, KIND_TREE } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 640, top: 150, line: 32, bottom: 76 };
const LEAF_COLORS = [PALETTE.leafOrange, PALETTE.leafRed, PALETTE.leafGold];
const TREE_CANOPY = [
  [PALETTE.leafOrange, PALETTE.leafRed, PALETTE.leafGold],
  [PALETTE.leafRed, PALETTE.leafGold, PALETTE.leafOrange],
  [PALETTE.leafGold, PALETTE.leafOrange, PALETTE.leafRed],
];

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const dark = document.createElement('canvas');
  dark.width = FIELD.width;
  dark.height = FIELD.height;
  const darkCtx = dark.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function toField(clientX, clientY, rectW, rectH) {
    const scale = Math.min(rectW / FIELD.width, rectH / FIELD.height);
    const ox = (rectW - FIELD.width * scale) / 2;
    const oy = (rectH - FIELD.height * scale) / 2;
    return { x: (clientX - ox) / scale, y: (clientY - oy) / scale };
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight) {
    const key = `${size}:${weight || ''}`;
    if (!fonts.has(key)) fonts.set(key, `${weight || ''} ${size}px ${FONT}`.trim());
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.fillText(value, x, y);
  }

  function circle(x, y, r, color) {
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, r, 0, Math.PI * 2);
    context.fill();
  }

  function heart(x, y, size, filled) {
    context.fillStyle = filled ? PALETTE.heart : PALETTE.heartEmpty;
    context.beginPath();
    context.moveTo(x, y + size * 0.35);
    context.bezierCurveTo(x - size * 0.55, y - size * 0.25, x - size * 0.3, y - size * 0.6, x, y - size * 0.15);
    context.bezierCurveTo(x + size * 0.3, y - size * 0.6, x + size * 0.55, y - size * 0.25, x, y + size * 0.35);
    context.fill();
  }

  function drawGround(state) {
    // Sky-tinted grass by time of day: gold at noon, ember orange at dusk, deep blue at night.
    const t = state.time;
    let base = PALETTE.grass;
    if (t >= 0.55 && t < 0.65) base = '#8a7a33';
    else if (t >= 0.65 && t < 0.97) base = '#3d4a2e';
    else if (t >= 0.97) base = '#8a7a33';
    context.fillStyle = base;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Mown patches and fallen leaves scattered across the vale.
    for (let i = 0; i < 46; i += 1) {
      const px = ((i * 173) % 1240) + 20;
      const py = 120 + ((i * 97) % 560);
      context.fillStyle = i % 2 === 0 ? PALETTE.grassDark : PALETTE.grassLight;
      context.globalAlpha = 0.5;
      context.beginPath();
      context.ellipse(px, py, 46 + (i % 5) * 9, 18 + (i % 3) * 5, 0, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    for (const l of state.leaves) {
      context.fillStyle = LEAF_COLORS[Math.floor(l.c * 3)];
      context.globalAlpha = 0.85;
      context.fillRect(l.x, l.y, l.s, l.s * 0.7);
    }
    context.globalAlpha = 1;
    // A worn dirt path across the vale.
    context.fillStyle = 'rgba(160, 130, 80, 0.35)';
    context.beginPath();
    context.ellipse(FIELD.width / 2, FIELD.height / 2 + 60, 330, 34, 0, 0, Math.PI * 2);
    context.fill();
  }

  function drawTree(t, now) {
    if (t.gone) {
      context.fillStyle = PALETTE.trunkDark;
      context.beginPath();
      context.ellipse(t.x, t.y + 12, 14, 6, 0, 0, Math.PI * 2);
      context.fill();
      return;
    }
    const sway = Math.sin(now * 0.9 + t.sway) * 3;
    const cols = TREE_CANOPY[Math.floor(t.hue * 3)];
    context.fillStyle = PALETTE.trunk;
    context.fillRect(t.x - 6, t.y - 6, 12, 34);
    circle(t.x - 16 + sway, t.y - 22, 22, cols[0]);
    circle(t.x + 16 + sway, t.y - 22, 22, cols[1]);
    circle(t.x + sway, t.y - 40, 26, cols[2]);
    circle(t.x - 8 + sway, t.y - 34, 14, cols[1]);
    if (t.hp < 3) {
      context.strokeStyle = '#fff3d6';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(t.x - 12, t.y - 30);
      context.lineTo(t.x + 4, t.y - 14);
      context.stroke();
    }
  }

  function drawStone(s) {
    if (s.gone) return;
    context.fillStyle = PALETTE.stoneDark;
    context.beginPath();
    context.ellipse(s.x, s.y + 8, 24, 10, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.stone;
    context.beginPath();
    context.ellipse(s.x, s.y, 22, 16, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#a9a9b0';
    context.beginPath();
    context.ellipse(s.x - 6, s.y - 5, 9, 6, 0, 0, Math.PI * 2);
    context.fill();
  }

  function drawBush(b) {
    context.fillStyle = '#3c6128';
    circle(b.x - 12, b.y + 4, 16, '#3c6128');
    circle(b.x + 12, b.y + 4, 16, '#3c6128');
    circle(b.x, b.y - 6, 18, PALETTE.bush);
    for (let i = 0; i < b.berries; i += 1) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      circle(b.x + Math.cos(a) * 12, b.y - 4 + Math.sin(a) * 9, 3.5, PALETTE.berry);
    }
  }

  function drawRabbit(r) {
    const hop = Math.abs(Math.sin(r.hop)) * 4;
    context.fillStyle = PALETTE.rabbit;
    context.beginPath();
    context.ellipse(r.x, r.y - hop, 14, 9, 0, 0, Math.PI * 2);
    context.fill();
    circle(r.x + 10, r.y - 8 - hop, 7, PALETTE.rabbit);
    context.fillRect(r.x + 6, r.y - 22 - hop, 3, 10);
    context.fillRect(r.x + 11, r.y - 22 - hop, 3, 10);
    context.fillStyle = '#2b2e38';
    circle(r.x + 13, r.y - 9 - hop, 1.6, '#2b2e38');
  }

  function drawWolf(w, now) {
    const bob = Math.sin(now * 5 + w.stalk) * 2;
    // Body with a faint light-grey outline and a lighter back, so the silhouette reads
    // against dark ground at night instead of melting into it.
    context.fillStyle = PALETTE.wolf;
    context.beginPath();
    context.ellipse(w.x, w.y + bob, 22, 11, 0, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = 'rgba(198, 205, 216, 0.75)';
    context.lineWidth = 2;
    context.stroke();
    context.fillStyle = '#6a6e7d';
    context.beginPath();
    context.ellipse(w.x - 2, w.y - 6 + bob, 16, 5, 0, 0, Math.PI * 2);
    context.fill();
    circle(w.x + 20, w.y - 6 + bob, 10, PALETTE.wolf);
    context.strokeStyle = 'rgba(198, 205, 216, 0.75)';
    context.lineWidth = 2;
    context.beginPath();
    context.arc(w.x + 20, w.y - 6 + bob, 10, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = PALETTE.wolfDark;
    context.beginPath();
    context.moveTo(w.x + 14, w.y - 14 + bob);
    context.lineTo(w.x + 18, w.y - 24 + bob);
    context.lineTo(w.x + 22, w.y - 13 + bob);
    context.fill();
    // Glowing amber eyes: a soft halo, then a bright core each — the wolf's tell in the dark.
    for (const eye of [[23, -10], [28, -8]]) {
      circle(w.x + eye[0], w.y + eye[1] + bob, 5, 'rgba(255, 179, 71, 0.35)');
      circle(w.x + eye[0], w.y + eye[1] + bob, 2.4, '#ffb347');
    }
    context.strokeStyle = PALETTE.wolfDark;
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(w.x - 20, w.y + 2 + bob);
    context.lineTo(w.x - 30, w.y - 6 + bob);
    context.stroke();
    text('!', w.x, w.y - 34, 20, '#ff5a4d', 'center', 'bold');
  }

  function drawFire(f, now) {
    context.fillStyle = PALETTE.stoneDark;
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      circle(f.x + Math.cos(a) * 20, f.y + Math.sin(a) * 10, 6, PALETTE.stone);
    }
    context.strokeStyle = PALETTE.trunkDark;
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(f.x - 14, f.y + 6);
    context.lineTo(f.x + 14, f.y - 2);
    context.moveTo(f.x + 14, f.y + 6);
    context.lineTo(f.x - 14, f.y - 2);
    context.stroke();
    const fl = 1 + Math.sin(now * 9 + f.crackle) * 0.18 + Math.sin(now * 23 + f.crackle) * 0.08;
    context.fillStyle = PALETTE.fireEdge;
    context.beginPath();
    context.moveTo(f.x - 13, f.y + 4);
    context.quadraticCurveTo(f.x - 10, f.y - 26 * fl, f.x, f.y - 34 * fl);
    context.quadraticCurveTo(f.x + 10, f.y - 26 * fl, f.x + 13, f.y + 4);
    context.fill();
    context.fillStyle = PALETTE.fireMid;
    context.beginPath();
    context.moveTo(f.x - 8, f.y + 4);
    context.quadraticCurveTo(f.x - 6, f.y - 16 * fl, f.x, f.y - 22 * fl);
    context.quadraticCurveTo(f.x + 6, f.y - 16 * fl, f.x + 8, f.y + 4);
    context.fill();
    context.fillStyle = PALETTE.fireCore;
    circle(f.x, f.y - 4, 5 + Math.sin(now * 12) * 1.5, PALETTE.fireCore);
  }

  function drawWall(w) {
    context.fillStyle = PALETTE.woodDark;
    context.fillRect(w.x - 22, w.y - 14, 44, 28);
    context.fillStyle = PALETTE.wood;
    context.fillRect(w.x - 20, w.y - 12, 40, 8);
    context.fillRect(w.x - 20, w.y - 2, 40, 8);
    context.fillStyle = '#5d3a1e';
    circle(w.x - 18, w.y - 8, 2, '#5d3a1e');
    circle(w.x + 18, w.y + 2, 2, '#5d3a1e');
  }

  function drawBench(b) {
    context.fillStyle = PALETTE.woodDark;
    context.fillRect(b.x - 26, b.y - 6, 52, 10);
    context.fillStyle = PALETTE.wood;
    context.fillRect(b.x - 28, b.y - 14, 56, 10);
    context.fillStyle = '#c9c9cf';
    context.fillRect(b.x + 12, b.y - 22, 12, 8);
    context.fillStyle = PALETTE.fireMid;
    context.fillRect(b.x - 20, b.y - 20, 8, 6);
  }

  function drawPlayer(p, state, now) {
    const blink = p.hurtFlash > 0 && Math.floor(p.hurtFlash * 12) % 2 === 0;
    if (blink) context.globalAlpha = 0.45;
    // Shadow.
    context.fillStyle = 'rgba(0,0,0,0.3)';
    context.beginPath();
    context.ellipse(p.x, p.y + 14, 16, 6, 0, 0, Math.PI * 2);
    context.fill();
    const bob = p.moving ? Math.sin(now * 11) * 2 : 0;
    // Cloak and hood.
    context.fillStyle = PALETTE.playerCloak;
    context.beginPath();
    context.moveTo(p.x - 13, p.y + 14);
    context.quadraticCurveTo(p.x - 15, p.y - 8, p.x, p.y - 12);
    context.quadraticCurveTo(p.x + 15, p.y - 8, p.x + 13, p.y + 14);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.playerHood;
    circle(p.x, p.y - 12 + bob, 10, PALETTE.playerHood);
    context.fillStyle = PALETTE.playerSkin;
    circle(p.x + p.dirX * 3, p.y - 11 + bob + p.dirY * 2, 6, PALETTE.playerSkin);
    // Axe in hand while swinging; torch flame when lit.
    if (p.swing > 0) {
      const a = -Math.PI * 0.2 - (0.3 - p.swing) * 9;
      const hx = p.x + Math.cos(a) * 22;
      const hy = p.y - 4 + Math.sin(a) * 22;
      context.strokeStyle = '#8a6a42';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(p.x + 10, p.y);
      context.lineTo(hx, hy);
      context.stroke();
      context.fillStyle = '#c9c9cf';
      context.beginPath();
      context.arc(hx, hy, 7, 0, Math.PI * 2);
      context.fill();
    } else if (state.inv.axe) {
      context.strokeStyle = '#8a6a42';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(p.x + 12, p.y + 8);
      context.lineTo(p.x + 18, p.y - 10);
      context.stroke();
    }
    if (p.torchTime > 0) {
      context.strokeStyle = '#6b4a2b';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(p.x - 12, p.y + 6);
      context.lineTo(p.x - 18, p.y - 12);
      context.stroke();
      circle(p.x - 18, p.y - 16 + Math.sin(now * 14) * 1.5, 5, PALETTE.fireCore);
      circle(p.x - 18, p.y - 16, 8, 'rgba(255, 123, 46, 0.5)');
    }
    context.globalAlpha = 1;
  }

  function drawFloats(state) {
    for (const f of state.floats) {
      context.globalAlpha = Math.min(1, f.life);
      text(f.text, f.x, f.y, 17, f.color, 'center', 'bold');
    }
    context.globalAlpha = 1;
  }

  function drawNight(state, now) {
    const t = state.time;
    const night = t >= 0.62 && t < 0.97;
    const dusk = (t >= 0.55 && t < 0.62) || t >= 0.97;
    if (!night && !dusk) return;
    darkCtx.clearRect(0, 0, FIELD.width, FIELD.height);
    darkCtx.globalCompositeOperation = 'source-over';
    darkCtx.fillStyle = night ? PALETTE.night : 'rgba(120, 60, 20, 0.28)';
    darkCtx.fillRect(0, 0, FIELD.width, FIELD.height);
    if (night) {
      darkCtx.globalCompositeOperation = 'destination-out';
      const p = state.player;
      const lights = [];
      lights.push({ x: p.x, y: p.y, r: p.torchTime > 0 ? 165 : 85 });
      for (const f of state.fires) lights.push({ x: f.x, y: f.y, r: 185 + Math.sin(now * 7 + f.crackle) * 10 });
      for (const l of lights) {
        const g = darkCtx.createRadialGradient(l.x, l.y, 10, l.x, l.y, l.r);
        g.addColorStop(0, 'rgba(0,0,0,1)');
        g.addColorStop(0.7, 'rgba(0,0,0,0.85)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        darkCtx.fillStyle = g;
        darkCtx.beginPath();
        darkCtx.arc(l.x, l.y, l.r, 0, Math.PI * 2);
        darkCtx.fill();
      }
    }
    context.drawImage(dark, 0, 0);
    if (night) {
      // Fireflies beyond the light.
      for (let i = 0; i < 14; i += 1) {
        const fx = ((i * 211 + now * 12) % 1240) + 20;
        const fy = 130 + ((i * 137) % 520) + Math.sin(now + i) * 8;
        context.globalAlpha = 0.35 + 0.35 * Math.sin(now * 2 + i * 2);
        circle(fx, fy, 2, '#d8f79a');
      }
      context.globalAlpha = 1;
    }
  }

  const SLOT_DEFS = [
    { key: 'wood', label: 'WOOD', color: '#a9713d' },
    { key: 'stone', label: 'STONE', color: '#8d8d94' },
    { key: 'berry', label: 'BERRY', color: '#d9392e' },
    { key: 'meat', label: 'MEAT', color: '#e08a7a' },
    { key: 'cooked', label: 'ROAST', color: '#ffb347' },
    { key: 'axe', label: 'AXE', color: '#c9c9cf' },
    { key: 'torch', label: 'TORCH', color: '#ff7b2e' },
  ];

  function drawHud(state, screen) {
    const p = state.player;
    const inv = state.inv;
    // Top bar.
    context.fillStyle = PALETTE.hudBg;
    context.fillRect(0, 0, FIELD.width, 58);
    context.fillStyle = PALETTE.hudBorder;
    context.fillRect(0, 58, FIELD.width, 2);
    // Hearts: 5 hearts, each 20 health.
    text('HEALTH', 20, 24, 15, PALETTE.muted, 'left', 'bold');
    for (let i = 0; i < 5; i += 1) {
      heart(96 + i * 30, 30, 22, state.health > i * 20);
    }
    // Hunger bar.
    text('HUNGER', 250, 24, 15, PALETTE.muted, 'left', 'bold');
    context.fillStyle = '#3a2a22';
    context.fillRect(330, 14, 170, 18);
    context.fillStyle = state.hunger > 30 ? PALETTE.hunger : '#e8493d';
    context.fillRect(330, 14, Math.max(0, 170 * (state.hunger / 100)), 18);
    context.strokeStyle = PALETTE.hudBorder;
    context.lineWidth = 1;
    context.strokeRect(330, 14, 170, 18);
    // Day counter + sun/moon clock.
    const cx = FIELD.width / 2;
    text(`DAY ${state.day}`, cx - 90, 24, 17, PALETTE.text, 'right', 'bold');
    const night = state.time >= 0.62 && state.time < 0.97;
    circle(cx - 40, 29, 17, '#1c2340');
    context.strokeStyle = PALETTE.hudBorder;
    context.lineWidth = 2;
    context.beginPath();
    context.arc(cx - 40, 29, 17, 0, Math.PI * 2);
    context.stroke();
    const ang = state.time * Math.PI * 2 - Math.PI / 2;
    const sx = cx - 40 + Math.cos(ang) * 11;
    const sy = 29 + Math.sin(ang) * 11;
    if (night) { circle(sx, sy, 6, '#e8e4d0'); circle(sx - 2, sy - 1, 5, '#1c2340'); }
    else circle(sx, sy, 6, '#ffd23e');
    text(night ? 'NIGHT — WOLVES PROWL' : state.time >= 0.55 && state.time < 0.65 ? 'DUSK — LIGHT THE FIRE' : state.time >= 0.97 ? 'DAWN' : 'DAYLIGHT', cx - 14, 36, 16, night ? '#ff8a7a' : PALETTE.text, 'left', 'bold');
    // Wolf warning on the right when they are out.
    if (state.wolves.length > 0) {
      text(`WOLVES NEAR: ${state.wolves.length}`, FIELD.width - 20, 36, 17, '#ff5a4d', 'right', 'bold');
    } else {
      text('EMBERFALL VALE', FIELD.width - 20, 36, 17, PALETTE.muted, 'right', 'bold');
    }
    // Hotbar along the bottom.
    const slotW = 86;
    const total = SLOT_DEFS.length * slotW + (SLOT_DEFS.length - 1) * 8;
    let x = (FIELD.width - total) / 2;
    const y = FIELD.height - 62;
    for (const slot of SLOT_DEFS) {
      context.fillStyle = PALETTE.hudBg;
      context.fillRect(x, y, slotW, 50);
      context.strokeStyle = PALETTE.hudBorder;
      context.lineWidth = 1.5;
      context.strokeRect(x, y, slotW, 50);
      const count = slot.key === 'axe' ? (inv.axe ? '✓' : '—') : slot.key === 'torch' ? (p.torchTime > 0 ? `${Math.ceil(p.torchTime)}s` : '—') : String(inv[slot.key]);
      circle(x + 20, y + 25, 9, slot.color);
      text(slot.label, x + 34, y + 22, 13, PALETTE.text, 'left', 'bold');
      text(count, x + 34, y + 42, 16, count === '—' || count === '0' ? PALETTE.muted : PALETTE.text, 'left', 'bold');
      x += slotW + 8;
    }
    // Blueprint + controls hint.
    const names = ['CAMPFIRE (5 wood + 3 stone)', 'WALL (3 wood)', 'WORKBENCH (4 wood + 2 stone)'];
    text(`B: build ${names[state.blueprint]}   •   E gather/hunt   •   F torch   •   C craft axe   •   Q eat   •   R cook at fire`, FIELD.width / 2, FIELD.height - 74, 14, PALETTE.muted, 'center');
    // Toast message.
    if (state.messageTime > 0 && state.message) {
      context.globalAlpha = Math.min(1, state.messageTime);
      text(state.message, FIELD.width / 2, 84, 18, '#ffd23e', 'center', 'bold');
      context.globalAlpha = 1;
    }
    if (screen === SCREEN_PLAY && state.wolves.length > 0 && state.health < 40) {
      text('LOW HEALTH — GET TO THE FIRE!', FIELD.width / 2, 116, 20, '#ff5a4d', 'center', 'bold');
    }
  }

  // Crafting panel (screenshot scenes only): the recipes with their costs, the one
  // item the current inventory can afford highlighted, drawn as a side panel so the
  // playfield — the chop, the tree, the player — stays visible behind and beside it.
  function drawCraftPanel(state) {
    const inv = state.inv;
    const x = 884;
    const y = 116;
    const w = 356;
    const h = 330;
    context.fillStyle = 'rgba(16, 12, 8, 0.82)';
    context.fillRect(x, y, w, h);
    context.strokeStyle = PALETTE.hudBorder;
    context.lineWidth = 2.5;
    context.strokeRect(x, y, w, h);
    text('CRAFTING', x + w / 2, y + 34, 22, PALETTE.text, 'center', 'bold');
    text('recipes — costs in wood / stone', x + w / 2, y + 58, 14, PALETTE.muted, 'center');
    const rows = [
      { name: 'AXE', cost: '3 wood + 2 stone', can: inv.wood >= 3 && inv.stone >= 2, key: 'C' },
      { name: 'TORCH', cost: '1 wood', can: inv.wood >= 1, key: 'F' },
      { name: 'CAMPFIRE', cost: '5 wood + 3 stone', can: inv.wood >= 5 && inv.stone >= 3, key: 'B' },
      { name: 'WALL', cost: '3 wood', can: inv.wood >= 3, key: 'B' },
      { name: 'WORKBENCH', cost: '4 wood + 2 stone', can: inv.wood >= 4 && inv.stone >= 2, key: 'B' },
    ];
    let ry = y + 92;
    let ready = null;
    for (const row of rows) {
      if (row.can) {
        ready = row;
        context.fillStyle = 'rgba(232, 168, 60, 0.22)';
        context.fillRect(x + 10, ry - 20, w - 20, 30);
        context.strokeStyle = '#e8a83c';
        context.lineWidth = 2;
        context.strokeRect(x + 10, ry - 20, w - 20, 30);
      }
      text(row.can ? `✓ ${row.name}` : row.name, x + 22, ry, 17, row.can ? '#ffd23e' : PALETTE.text, 'left', 'bold');
      text(row.cost, x + w - 22, ry, 15, row.can ? '#ffd23e' : PALETTE.muted, 'right');
      ry += 36;
    }
    if (ready) text(`✓ ${ready.name} ready — press ${ready.key} to craft it`, x + w / 2, y + h - 18, 15, '#ffd23e', 'center', 'bold');
  }

  function drawPanel(title, lines, prompt, accent) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(16, 12, 8, 0.88)';
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = accent || PALETTE.hudBorder;
    context.lineWidth = 3;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 82, 52, accent || PALETTE.text, 'center', 'bold');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 23, PALETTE.fireCore, 'center', 'bold');
  }

  /** Paint one frame: the vale, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, now) {
    const t = now / 1000;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = '#14100a';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawGround(state);
    const sorted = [];
    for (const tr of state.trees) sorted.push({ y: tr.y + 10, f: () => drawTree(tr, t) });
    for (const s of state.stones) sorted.push({ y: s.y, f: () => drawStone(s) });
    for (const b of state.bushes) sorted.push({ y: b.y, f: () => drawBush(b) });
    for (const f of state.fires) sorted.push({ y: f.y, f: () => drawFire(f, t) });
    for (const w of state.walls) sorted.push({ y: w.y, f: () => drawWall(w) });
    if (state.bench) sorted.push({ y: state.bench.y, f: () => drawBench(state.bench) });
    for (const r of state.rabbits) sorted.push({ y: r.y, f: () => drawRabbit(r) });
    for (const w of state.wolves) sorted.push({ y: w.y, f: () => drawWolf(w, t) });
    sorted.push({ y: state.player.y, f: () => drawPlayer(state.player, state, t) });
    sorted.sort((a, b) => a.y - b.y);
    for (const item of sorted) item.f();
    drawFloats(state);
    drawNight(state, t);
    if (screen === SCREEN_TITLE) {
      drawHud(state, screen);
      drawPanel('EMBERFALL VALE', [
        'An autumn forest. Chop wood, pick berries, hunt rabbits.',
        'Build a campfire before nightfall — wolves prowl the dark.',
        'WASD / arrows to walk, click to walk there. E gather, B build,',
        'F torch, C craft an axe at the workbench, Q eat, R cook.',
        '',
        best > 0 ? `Best run: survived ${best} day${best === 1 ? '' : 's'} in the vale.` : 'Your first dawn in the vale awaits.',
      ], 'Press Space or click to begin');
      return;
    }
    drawHud(state, screen);
    if (state.shotCraft) drawCraftPanel(state);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The vale waits for you. The fire keeps burning.'], 'Press P to return');
    } else if (screen === SCREEN_OVER) {
      const lines = [
        `You survived ${state.daysSurvived} day${state.daysSurvived === 1 ? '' : 's'} in Emberfall Vale.`,
        `Fires lit, wolves outlasted — the vale remembers.`,
        '',
        best > 0 ? `Best run: ${best} day${best === 1 ? '' : 's'}.` : '',
      ];
      drawPanel('THE VALE CLAIMS YOU', lines, 'Press Space or click to try again', '#ff5a4d');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toField };
}
