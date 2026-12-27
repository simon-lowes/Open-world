// The screens around the game: loading, the title card, the pause menu, and messages. The markup is in index.html.
// What shows while playing is in src/hud.js.

import { writeTask } from './hud.js';

const SAVED_SENSITIVITY = 'open-world:mouse-sensitivity';

const $ = (selector) => document.querySelector(selector);

/** @returns { progress, ready, play, pause, places, sound, task, message, stats, fail } */
export function createUI({ onPlay, onGoTo, onSensitivity, onSound = () => {}, onRestart = () => {} }) {
  const show = (state) => (document.body.dataset.state = state);
  const slider = $('.paused input');
  let messageTimer;

  $('.ready').addEventListener('click', onPlay);
  $('.continue').addEventListener('click', onPlay);

  // Starting again: only after a question
  const ask = (asking) => document.body.classList.toggle('asking', asking);
  document.querySelectorAll('.again').forEach((button) => button.addEventListener('click', (e) => {
    e.stopPropagation(); // a click on the title card would start the game
    ask(true);
    $('.sure .no').focus();
  }));
  $('.sure .no').addEventListener('click', () => ask(false));
  $('.sure .yes').addEventListener('click', () => {
    onRestart();
    onPlay();
  });

  const sound = $('.sound');
  function showSound(on) {
    sound.setAttribute('aria-checked', on);
    sound.textContent = `Sound: ${on ? 'on' : 'off'}`;
  }
  sound.addEventListener('click', () => {
    const on = sound.getAttribute('aria-checked') !== 'true';
    showSound(on);
    onSound(on);
  });
  slider.addEventListener('input', () => {
    onSensitivity(slider.valueAsNumber);
    save(slider.value);
  });

  function message(text, seconds) {
    const line = $('.message');
    line.textContent = text;
    line.classList.add('shown');
    clearTimeout(messageTimer);
    messageTimer = setTimeout(() => line.classList.remove('shown'), seconds * 1000);
  }

  return {
    progress(fraction, text) {
      $('.bar').setAttribute('aria-valuenow', Math.round(100 * fraction));
      $('.bar div').style.transform = `scaleX(${fraction})`;
      $('.loading p').textContent = text;
    },
    /** `saved`: there is a game to go on with. */
    ready({ touch, saved: going = false }) {
      document.body.classList.toggle('touch', touch);
      $('.ready').classList.toggle('saved', going);
      $('.start').textContent = touch ? 'Tap to look around' : going ? 'Continue' : 'Click to walk';
      slider.value = saved() ?? 1;
      onSensitivity(slider.valueAsNumber);
      show('ready');
    },
    play() {
      ask(false);
      document.activeElement?.blur();
      show('playing');
    },
    pause() {
      show('paused');
      $('.continue').focus();
    },
    places(list) {
      $('.places').replaceChildren(
        ...list.map(({ id, label }) => {
          const button = Object.assign(document.createElement('button'), { type: 'button', textContent: label });
          button.addEventListener('click', () => {
            onGoTo(id);
            onPlay();
            message(label, 3);
          });
          const item = document.createElement('li');
          item.append(button);
          return item;
        }),
      );
    },
    sound: showSound,
    task: (task) => writeTask($('.quest'), task),
    message,
    stats(text) {
      $('.stats').textContent = text ?? '';
    },
    fail(text) {
      $('.failed p').textContent = text;
      show('failed');
    },
  };
}

// Storage can be switched off in the browser. Then the setting lasts until the page is closed.
function saved() {
  try {
    return localStorage.getItem(SAVED_SENSITIVITY);
  } catch {
    return null;
  }
}

function save(value) {
  try {
    localStorage.setItem(SAVED_SENSITIVITY, value);
  } catch {}
}
