// The few words on the screen: loading, the title, the pause menu, and messages. The markup is in index.html.

const SAVED_SENSITIVITY = 'open-world:mouse-sensitivity';

const $ = (selector) => document.querySelector(selector);

/** @returns { progress, ready, play, pause, places, message, stats, fail } */
export function createUI({ onPlay, onGoTo, onSensitivity }) {
  const show = (state) => (document.body.dataset.state = state);
  const slider = $('.paused input');
  let messageTimer;

  $('.ready').addEventListener('click', onPlay);
  $('.continue').addEventListener('click', onPlay);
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
    ready({ touch }) {
      document.body.classList.toggle('touch', touch);
      if (touch) $('.ready button').textContent = 'Tap to look around';
      slider.value = saved() ?? 1;
      onSensitivity(slider.valueAsNumber);
      show('ready');
    },
    play() {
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
