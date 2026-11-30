// Keyboard and mouse state: movement keys, one-shot action presses,
// pointer aim in world coordinates, and clicks for attacks and placement.

const KEYMAP = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  ShiftLeft: 'sprint', ShiftRight: 'sprint',
  KeyE: 'gather',
};

export function createInput(canvas, viewW, viewH) {
  const input = {
    keys: new Set(),
    pressed: new Set(),
    mouse: { x: viewW / 2, y: viewH / 2, worldX: 0, worldY: 0, down: false, clicked: false },
    anyKey: false,
  };

  window.addEventListener('keydown', (e) => {
    input.anyKey = true;
    const mapped = KEYMAP[e.code];
    if (mapped) {
      input.keys.add(mapped);
      e.preventDefault();
    }
    if (!e.repeat) input.pressed.add(e.code);
    if (e.code === 'Space') e.preventDefault();
  });
  window.addEventListener('keyup', (e) => {
    const mapped = KEYMAP[e.code];
    if (mapped) input.keys.delete(mapped);
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
    input.mouse.down = false;
  });

  const toCanvas = (e) => {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * viewW,
      y: ((e.clientY - r.top) / r.height) * viewH,
    };
  };
  canvas.addEventListener('mousemove', (e) => {
    const p = toCanvas(e);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
  });
  canvas.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    const p = toCanvas(e);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
    input.mouse.down = true;
    input.mouse.clicked = true;
  });
  window.addEventListener('mouseup', () => { input.mouse.down = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  return input;
}

// Called once per frame after the game has read one-shot presses.
export function clearOneShots(input) {
  input.pressed.clear();
  input.mouse.clicked = false;
}

export function wasPressed(input, code) {
  return input.pressed.has(code);
}
