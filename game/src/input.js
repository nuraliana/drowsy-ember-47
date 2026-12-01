// Keyboard and pointer input. Held keys give a movement vector; one-shot presses (gather,
// build, craft, torch, eat, cook, cycle blueprint, start, pause) are queued as flags and taken
// once by the loop, so a press between two frames is never lost and never counted twice. A mouse
// click sets a walk-to destination in field coordinates.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(canvas, toField) {
  const held = { up: false, down: false, left: false, right: false };
  const target = { x: 0, y: 0, set: false };
  let actions = 0;
  let oneShots = { gather: false, build: false, craft: false, torch: false, eat: false, cook: false, cycle: false };

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) held.up = true;
    else if (DOWN.has(event.code)) held.down = true;
    else if (LEFT.has(event.code)) held.left = true;
    else if (RIGHT.has(event.code)) held.right = true;
    else if (CONFIRM.has(event.code)) { if (!event.repeat) actions |= ACTION_CONFIRM; }
    else if (PAUSE.has(event.code)) { if (!event.repeat) actions |= ACTION_PAUSE; }
    else if (event.code === 'KeyE') { if (!event.repeat) oneShots.gather = true; }
    else if (event.code === 'KeyB') { if (!event.repeat) oneShots.build = true; }
    else if (event.code === 'KeyC') { if (!event.repeat) oneShots.craft = true; }
    else if (event.code === 'KeyF') { if (!event.repeat) oneShots.torch = true; }
    else if (event.code === 'KeyQ') { if (!event.repeat) oneShots.eat = true; }
    else if (event.code === 'KeyR') { if (!event.repeat) oneShots.cook = true; }
    else if (event.code === 'Tab') { if (!event.repeat) oneShots.cycle = true; }
    else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) held.up = false;
    else if (DOWN.has(event.code)) held.down = false;
    else if (LEFT.has(event.code)) held.left = false;
    else if (RIGHT.has(event.code)) held.right = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    held.up = false; held.down = false; held.left = false; held.right = false;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const p = toField(event.clientX - rect.left, event.clientY - rect.top, rect.width, rect.height);
    target.x = p.x; target.y = p.y; target.set = true;
    actions |= ACTION_CONFIRM;
  });

  return {
    /** The held movement vector, each component -1, 0 or 1. */
    move() {
      return {
        x: (held.right ? 1 : 0) - (held.left ? 1 : 0),
        y: (held.down ? 1 : 0) - (held.up ? 1 : 0),
        target: target.set ? target : null,
      };
    },
    clearTarget() { target.set = false; },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The one-shot game actions since the last call. */
    takeGameActions() {
      const taken = oneShots;
      oneShots = { gather: false, build: false, craft: false, torch: false, eat: false, cook: false, cycle: false };
      return taken;
    },
    /** Test hook: pretend a key was pressed. */
    press(code) {
      if (code === 'KeyE') oneShots.gather = true;
      else if (code === 'KeyB') oneShots.build = true;
      else if (code === 'KeyC') oneShots.craft = true;
      else if (code === 'KeyF') oneShots.torch = true;
      else if (code === 'KeyQ') oneShots.eat = true;
      else if (code === 'KeyR') oneShots.cook = true;
    },
    hold(code, on) {
      if (code === 'KeyW' || code === 'ArrowUp') held.up = on;
      else if (code === 'KeyS' || code === 'ArrowDown') held.down = on;
      else if (code === 'KeyA' || code === 'ArrowLeft') held.left = on;
      else if (code === 'KeyD' || code === 'ArrowRight') held.right = on;
    },
  };
}
