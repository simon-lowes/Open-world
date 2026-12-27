// Keys, mouse and touch: turns them into `input` and `look`, which the game reads in every frame.
//
// While playing, the page holds the mouse (pointer lock), so moving it looks around. Some browsers and frames refuse
// that. Then dragging looks around, and the canvas gets the class `drag` so that the page can say so. A short click
// without dragging still strikes. On a touch screen it is always dragging, and there is no walking.
//
// `input` holds two kinds of things. Some last while a key is down: walking, guarding. Others happen once for each press:
// strike, use, choice. They wait until the game has seen them and calls spent().

const KEYS = {
  ahead: ['KeyW', 'ArrowUp'],
  back: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  sprint: ['ShiftLeft', 'ShiftRight'],
  walk: ['KeyC'],
  jump: ['Space'],
  strike: ['KeyR'],
  guard: ['KeyQ'],
  use: ['KeyE'],
  choice: [1, 2, 3, 4, 5, 6].flatMap((n) => [`Digit${n}`, `Numpad${n}`]),
};
const GAME_KEYS = new Set(Object.values(KEYS).flat());

const HIGHEST_LOOK = Math.PI / 2 - 0.02; // just under straight up
const PER_PIXEL = 0.0022; // radians turned for each pixel the mouse moves
const PER_DRAGGED_PIXEL = 0.004;
const WILD_JUMP = 300; // pixels: a move longer than this, out of nowhere, is a fault of the browser
const JUMP_TAP = 120; // ms that even a short tap on Space lasts, so it is not lost between two frames
const CLICK = 260; // ms: a longer press is no click
const TREMBLE = 5; // pixels the mouse may move during a click
const LOCK_BREAK = 2500; // ms after Escape in which it is worth asking for the mouse again; browsers refuse for a while

/** @returns { input, look: { yaw, pitch }, spent(), play(), pause(), playing, touch, setSensitivity(n) } */
export function createControls(element, { onPlay, onPause, onKey }) {
  const input = { forward: 0, right: 0, sprint: false, walk: false, jump: false, guard: false, strike: false, use: false, choice: 0 };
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
    spent();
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
    input.guard = down('guard') || guarding !== null;
  }

  /** Something that happens once for each press. */
  function press(code) {
    if (KEYS.strike.includes(code)) input.strike = true;
    if (KEYS.use.includes(code)) input.use = true;
    if (KEYS.choice.includes(code)) input.choice = Number(code.at(-1));
  }

  function spent() {
    input.strike = input.use = false;
    input.choice = 0;
  }

  function release(code) {
    held.delete(code);
    readKeys();
  }

  function releaseAll() {
    held.clear();
    guarding = null;
    pressed = null;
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
      if (!e.repeat) press(e.code);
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

  // Mouse buttons: the left one strikes, the right one guards. While dragging, only a short click strikes.

  let guarding = null; // the button that is down for it
  let pressed = null; // the left button is down: { x, y, at }

  element.addEventListener('mousedown', (e) => {
    if (!playing || touch) return;
    if (e.button === 2 || (e.button === 0 && e.ctrlKey)) guarding = e.button; // on a Mac, Control makes it a right click
    else if (e.button !== 0) return;
    else if (mouseHeld) input.strike = true;
    else pressed = { x: e.clientX, y: e.clientY, at: e.timeStamp };
    readKeys();
  });

  addEventListener('mouseup', (e) => {
    if (e.button === guarding) {
      guarding = null;
    } else if (e.button === 0 && pressed) {
      const moved = Math.hypot(e.clientX - pressed.x, e.clientY - pressed.y);
      if (playing && moved <= TREMBLE && e.timeStamp - pressed.at <= CLICK) input.strike = true;
      pressed = null;
    }
    readKeys();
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
    spent,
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
