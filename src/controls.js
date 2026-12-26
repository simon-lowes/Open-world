// Keys, mouse and touch: turns them into `input` and `look`, which the game reads in every frame.
//
// While playing, the page holds the mouse (pointer lock), so moving it looks around. Some browsers and frames refuse
// that. Then dragging looks around, and the canvas gets the class `drag` so that the page can say so. On a touch
// screen it is always dragging, and there is no walking.

const KEYS = {
  ahead: ['KeyW', 'ArrowUp'],
  back: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  sprint: ['ShiftLeft', 'ShiftRight'],
  walk: ['KeyC'],
  jump: ['Space'],
};
const GAME_KEYS = new Set(Object.values(KEYS).flat());

const HIGHEST_LOOK = Math.PI / 2 - 0.02; // just under straight up
const PER_PIXEL = 0.0022; // radians turned for each pixel the mouse moves
const PER_DRAGGED_PIXEL = 0.004;
const WILD_JUMP = 300; // pixels: a move longer than this, out of nowhere, is a fault of the browser
const JUMP_TAP = 120; // ms that even a short tap on Space lasts, so it is not lost between two frames
const LOCK_BREAK = 2500; // ms after Escape in which it is worth asking for the mouse again; browsers refuse for a while

/** @returns { input, look: { yaw, pitch }, play(), pause(), playing, touch, setSensitivity(n) } */
export function createControls(element, { onPlay, onPause, onKey }) {
  const input = { forward: 0, right: 0, sprint: false, walk: false, jump: false };
  const look = { yaw: 0, pitch: 0 };
  const touch = matchMedia('(hover: none) and (pointer: coarse)').matches;
  let playing = false;
  let sensitivity = 1;

  function play() {
    if (playing) return;
    playing = true;
    onPlay();
    if (!touch) holdMouse();
  }

  function pause() {
    if (!playing) return;
    playing = false;
    dragging = null;
    element.classList.remove('drag');
    releaseAll();
    if (mouseHeld) document.exitPointerLock();
    onPause();
  }

  function turn(right, down, perPixel) {
    look.yaw -= right * perPixel * sensitivity;
    look.pitch = Math.max(-HIGHEST_LOOK, Math.min(HIGHEST_LOOK, look.pitch - down * perPixel * sensitivity));
  }

  // Keys, by their place on the keyboard

  const held = new Set();
  let jumpedAt = 0;

  function readKeys() {
    const down = (action) => KEYS[action].some((code) => held.has(code));
    input.forward = down('ahead') - down('back');
    input.right = down('right') - down('left');
    input.sprint = down('sprint');
    input.walk = down('walk');
    input.jump = down('jump');
  }

  function release(code) {
    held.delete(code);
    readKeys();
  }

  function releaseAll() {
    held.clear();
    readKeys();
  }

  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return; // shortcuts belong to the browser
    if (e.code === 'Escape') {
      pause();
    } else if (!GAME_KEYS.has(e.code)) {
      if (!e.repeat) onKey(e.code);
    } else if (playing) {
      e.preventDefault(); // no scrolling
      if (e.code === 'Space' && !e.repeat) jumpedAt = e.timeStamp;
      held.add(e.code);
      readKeys();
    }
  });

  addEventListener('keyup', (e) => {
    const rest = jumpedAt + JUMP_TAP - e.timeStamp;
    if (e.key === 'Meta') releaseAll(); // macOS does not report keys let go while Command is down
    else if (e.code === 'Space' && rest > 0) setTimeout(release, rest, e.code);
    else release(e.code);
  });

  addEventListener('blur', pause); // the keys now go elsewhere, and the menu shows it

  // The mouse, held by the page

  let mouseHeld = false;
  let lostAt = -Infinity; // when the page last let go of the mouse
  let lastMove = 0; // pixels
  let wildMoves = 0; // in a row

  function holdMouse() {
    if (!playing || mouseHeld) return;
    if (element.requestPointerLock) element.requestPointerLock()?.catch(() => {}); // the event below tells the same
    else element.classList.add('drag');
  }

  document.addEventListener('pointerlockerror', () => {
    if (!playing) return;
    if (performance.now() - lostAt < LOCK_BREAK) setTimeout(holdMouse, 250);
    else element.classList.add('drag');
  });

  document.addEventListener('pointerlockchange', () => {
    mouseHeld = document.pointerLockElement === element;
    if (mouseHeld) {
      lastMove = 0;
      element.classList.remove('drag');
      if (!playing) document.exitPointerLock(); // it came too late
    } else {
      lostAt = performance.now();
      pause();
    }
  });

  document.addEventListener('mousemove', (e) => {
    if (!mouseHeld) return;
    const move = Math.hypot(e.movementX, e.movementY);
    if (move > WILD_JUMP && move > 4 * lastMove && wildMoves < 2) {
      wildMoves++; // a wild jump can be followed by one back
      return;
    }
    wildMoves = 0;
    lastMove = move;
    turn(e.movementX, e.movementY, PER_PIXEL);
  });

  // Dragging: the view follows the finger or the mouse, as if you pulled it along

  let dragging = null; // the pointer that drags: { id, x, y }

  element.addEventListener('pointerdown', (e) => {
    if (!playing || mouseHeld || dragging) return;
    element.setPointerCapture(e.pointerId);
    dragging = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });

  element.addEventListener('pointermove', (e) => {
    if (e.pointerId !== dragging?.id) return;
    turn(dragging.x - e.clientX, dragging.y - e.clientY, PER_DRAGGED_PIXEL);
    dragging.x = e.clientX;
    dragging.y = e.clientY;
  });

  element.addEventListener('lostpointercapture', (e) => {
    if (e.pointerId === dragging?.id) dragging = null;
  });

  element.addEventListener('click', () => {
    if (touch) pause(); // a tap brings up the menu, because there is no Escape key
  });

  element.addEventListener('contextmenu', (e) => {
    if (playing) e.preventDefault();
  });

  return {
    input,
    look,
    touch,
    play,
    pause,
    get playing() {
      return playing;
    },
    setSensitivity(n) {
      sensitivity = n;
    },
  };
}
