// Keyboard and mouse input. Driving keys are held state; menu clicks and
// the on-screen ITEM / DRIFT buttons arrive as pointer events that main.js
// hit-tests. Holding the mouse on the left or right half of the screen
// also steers, so the game is playable with the mouse alone.

export const keys = new Set();
export const pointer = { x: 0, y: 0, down: false, clicked: false, clickX: 0, clickY: 0 };

const DRIVE_KEYS = new Set([
  "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight",
  "KeyW", "KeyA", "KeyS", "KeyD", "Space", "ShiftLeft", "ShiftRight",
]);

export function attachInput(canvas, toView) {
  window.addEventListener("keydown", (e) => {
    if (DRIVE_KEYS.has(e.code)) e.preventDefault();
    keys.add(e.code);
  });
  window.addEventListener("keyup", (e) => keys.delete(e.code));
  window.addEventListener("blur", () => { keys.clear(); pointer.down = false; });

  canvas.addEventListener("pointermove", (e) => {
    const p = toView(e);
    pointer.x = p.x; pointer.y = p.y;
  });
  canvas.addEventListener("pointerdown", (e) => {
    const p = toView(e);
    pointer.x = p.x; pointer.y = p.y;
    pointer.down = true;
    pointer.clicked = true;
    pointer.clickX = p.x; pointer.clickY = p.y;
  });
  window.addEventListener("pointerup", () => { pointer.down = false; });
}

export function consumeClick() {
  if (!pointer.clicked) return null;
  pointer.clicked = false;
  return { x: pointer.clickX, y: pointer.clickY };
}

export const keyDown = (...codes) => codes.some((c) => keys.has(c));
export const pressedOnce = (() => {
  const seen = new Set();
  return (code) => {
    const down = keys.has(code);
    const was = seen.has(code);
    if (down) seen.add(code); else seen.delete(code);
    return down && !was;
  };
})();
