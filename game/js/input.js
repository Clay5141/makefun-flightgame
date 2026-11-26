// input.js -- keyboard and pointer state for Valley Circuit.
// The rest of the game reads a plain snapshot object; nothing here
// knows about physics, so controls can be remapped in one place.

export function createInput() {
  const keys = new Set();
  const state = {
    pitchUp: false, pitchDown: false,
    bankLeft: false, bankRight: false,
    throttleUp: false, throttleDown: false,
    pointerSteer: null, // {x, y} in -1..1 while the mouse is held
    tookControl: false, // set on the first real input (ends attract mode)
    restartPressed: false,
    mutePressed: false,
  };

  function refresh() {
    state.pitchUp = keys.has('ArrowUp') || keys.has('KeyI');
    state.pitchDown = keys.has('ArrowDown') || keys.has('KeyK');
    state.bankLeft = keys.has('ArrowLeft') || keys.has('KeyJ');
    state.bankRight = keys.has('ArrowRight') || keys.has('KeyL');
    state.throttleUp = keys.has('KeyW') || keys.has('ShiftLeft');
    state.throttleDown = keys.has('KeyS') || keys.has('ControlLeft');
  }

  window.addEventListener('keydown', (ev) => {
    if (ev.code === 'KeyR') state.restartPressed = true;
    if (ev.code === 'KeyM') state.mutePressed = true;
    if (ev.code.startsWith('Arrow')) ev.preventDefault();
    keys.add(ev.code);
    state.tookControl = true;
    refresh();
  });
  window.addEventListener('keyup', (ev) => {
    keys.delete(ev.code);
    refresh();
  });
  window.addEventListener('blur', () => { keys.clear(); refresh(); });

  let dragging = false;
  window.addEventListener('pointerdown', (ev) => {
    dragging = true;
    state.tookControl = true;
    steer(ev);
  });
  window.addEventListener('pointermove', (ev) => { if (dragging) steer(ev); });
  window.addEventListener('pointerup', () => {
    dragging = false;
    state.pointerSteer = null;
  });

  function steer(ev) {
    const nx = (ev.clientX / window.innerWidth) * 2 - 1;
    const ny = (ev.clientY / window.innerHeight) * 2 - 1;
    state.pointerSteer = { x: nx, y: ny };
  }

  // One-shot flags are consumed by the main loop once per frame.
  state.consume = function consume() {
    const out = { restart: state.restartPressed, mute: state.mutePressed };
    state.restartPressed = false;
    state.mutePressed = false;
    return out;
  };
  return state;
}
