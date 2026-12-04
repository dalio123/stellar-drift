// Keyboard and pointer input. Held keys give a steering direction; one-shot presses
// (start or restart, pause) are queued as bit flags and taken once by the loop.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_STARMAP = 4;
export const ACTION_DOCK = 8;
export const ACTION_CODEX = 16;
export const ACTION_BACK = 32;
export const ACTION_UP = 64;
export const ACTION_DOWN = 128;

const ROTATE_LEFT = new Set(['ArrowLeft', 'KeyA']);
const ROTATE_RIGHT = new Set(['ArrowRight', 'KeyD']);
const THRUST = new Set(['ArrowUp', 'KeyW']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const STARMAP = new Set(['KeyM']);
const DOCK = new Set(['Space']); // Same as confirm, but context-dependent
const BACK = new Set(['Escape', 'KeyB']);
const CODEX = new Set(['KeyC']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);

export function createInput(target) {
  let rotateLeft = false;
  let rotateRight = false;
  let thrust = false;
  let actions = 0;

  window.addEventListener('keydown', (event) => {
    let handled = false;
    if (ROTATE_LEFT.has(event.code)) {
      rotateLeft = true;
      handled = true;
    }
    if (ROTATE_RIGHT.has(event.code)) {
      rotateRight = true;
      handled = true;
    }
    if (THRUST.has(event.code)) {
      thrust = true;
      handled = true;
    }
    if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
      if (event.code === 'Space' && !event.repeat) actions |= ACTION_DOCK;
      handled = true;
    }
    if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
      if (event.code === 'Escape' && !event.repeat) actions |= ACTION_BACK;
      handled = true;
    }
    if (STARMAP.has(event.code)) {
      if (!event.repeat) actions |= ACTION_STARMAP;
      handled = true;
    }
    if (BACK.has(event.code)) {
      if (!event.repeat) actions |= ACTION_BACK;
      handled = true;
    }
    if (CODEX.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CODEX;
      handled = true;
    }
    if (UP.has(event.code)) {
      if (!event.repeat) actions |= ACTION_UP;
      handled = true;
    }
    if (DOWN.has(event.code)) {
      if (!event.repeat) actions |= ACTION_DOWN;
      handled = true;
    }
    if (handled) event.preventDefault();
  });

  window.addEventListener('keyup', (event) => {
    if (ROTATE_LEFT.has(event.code)) rotateLeft = false;
    else if (ROTATE_RIGHT.has(event.code)) rotateRight = false;
    else if (THRUST.has(event.code)) thrust = false;
  });

  window.addEventListener('blur', () => {
    rotateLeft = false;
    rotateRight = false;
    thrust = false;
  });

  // Mouse support for starmap
  let mouseX = 0;
  let mouseY = 0;
  let mouseDown = false;
  let mouseRightDown = false;
  let mouseClicked = false;
  let wheelDelta = 0;

  target.addEventListener('mousemove', (e) => {
    mouseX = e.clientX;
    mouseY = e.clientY;
  });

  target.addEventListener('mousedown', (e) => {
    if (e.button === 0) mouseDown = true;
    if (e.button === 2) mouseRightDown = true;
    mouseClicked = true;
  });

  target.addEventListener('mouseup', (e) => {
    if (e.button === 0) mouseDown = false;
    if (e.button === 2) mouseRightDown = false;
  });

  target.addEventListener('wheel', (e) => {
    wheelDelta = e.deltaY > 0 ? -1 : 1;
    e.preventDefault();
  }, { passive: false });

  target.addEventListener('contextmenu', (e) => e.preventDefault());

  return {
    /** -1 for left, 1 for right, 0 for neither or both. */
    direction() {
      return (rotateRight ? 1 : 0) - (rotateLeft ? 1 : 0);
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Current held state for rotation/thrust */
    getHeld() {
      return { rotateLeft, rotateRight, thrust };
    },
    /** Mouse state for starmap */
    getMouse() {
      const clicked = mouseClicked;
      mouseClicked = false;
      return { mouseX, mouseY, mouseDown, mouseRightDown, mouseClicked: clicked, wheelDelta };
    },
  };
}