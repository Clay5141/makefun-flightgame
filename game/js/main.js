// main.js -- Valley Circuit entry point: owns the canvas, the game
// loop, the chase camera and the sortie state machine. Rendering is
// sky, ground strips, rings, aeroplane, then instruments on top.

import { createInput } from './input.js';
import { createAudio } from './audio.js';
import {
  createAircraft, stepAircraft,
} from './aircraft.js';
import { createView, drawSky, drawGround } from './terrain.js';
import { createRings, checkRings, drawRing } from './rings.js';
import { drawPlane } from './plane.js';
import { drawHud } from './hud.js';
import { autopilotControl, demoPreset } from './autopilot.js';

const canvas = document.getElementById('screen');
const ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height;
const statusEl = document.getElementById('status');

const input = createInput();
const audio = createAudio();
const params = new URLSearchParams(location.search);
const demoStage = Number(params.get('demo') || 0);

let aircraft = createAircraft();
let rings = createRings();
let playerControlled = false;
let banner = null;
let lastTime = performance.now();
let stallBeepAt = 0;

if (demoStage > 0) demoPreset(aircraft, rings, demoStage);

function setBanner(title, sub, seconds) {
  banner = { title, sub, until: performance.now() + seconds * 1000 };
}

function resetSortie() {
  aircraft = createAircraft();
  rings = createRings();
  banner = null;
}

function playerControl() {
  const c = { pitchInput: 0, bankInput: 0, throttleDelta: 0 };
  if (input.pitchUp) c.pitchInput += 1;
  if (input.pitchDown) c.pitchInput -= 1;
  if (input.bankLeft) c.bankInput -= 1;
  if (input.bankRight) c.bankInput += 1;
  if (input.throttleUp) c.throttleDelta += 1;
  if (input.throttleDown) c.throttleDelta -= 1;
  if (input.pointerSteer) {
    c.bankInput += input.pointerSteer.x * 1.4;
    c.pitchInput += -input.pointerSteer.y * 1.1;
  }
  return c;
}

function handleEvents(events) {
  if (events.tookOff) setBanner('AIRBORNE', 'Thread the glowing rings, then land far ahead.', 3);
  if (events.ringPassed) {
    audio.ringChime();
    setBanner(`RING ${events.ringPassed} CLEAR`, events.ringPassed >= rings.gates.length
      ? 'All rings done. Turn for home and land.'
      : `${rings.gates.length - events.ringPassed} to go.`, 2.2);
  }
  if (events.ringMissed) setBanner('RING MISSED', 'No points for that one. Keep flying.', 2);
  if (events.touchAndGo) setBanner('TOUCH AND GO', 'Back in the air - the far runway is the real stop.', 2.4);
  if (events.landed) {
    const g = events.landed;
    aircraft.score += g.points * 2;
    audio.fanfare();
    setBanner(`TOUCHDOWN - GRADE ${g.letter} (${g.points})`,
      `Sink ${g.sink.toFixed(1)} m/s. Score ${aircraft.score}. Press R to fly again.`, 60);
  }
  if (events.crashed) {
    audio.thud();
    setBanner('CRASHED', `${events.crashed} Press R to try again.`, 60);
  }
  if (events.stall && performance.now() - stallBeepAt > 420) {
    stallBeepAt = performance.now();
    audio.stallWarn();
  }
}

function frame(now) {
  const dt = Math.min(0.033, (now - lastTime) / 1000 || 0.016);
  lastTime = now;
  const time = now / 1000;

  const oneShot = input.consume();
  if (oneShot.restart) { resetSortie(); playerControlled = true; }
  if (oneShot.mute) audio.toggleMute();
  if (input.tookControl && !playerControlled) {
    playerControlled = true;
    audio.unlock();
    setBanner('YOU HAVE CONTROL', 'Arrows steer, W/S work the throttle. Good luck.', 2.6);
  }

  const control = playerControlled ? playerControl() : autopilotControl(aircraft, rings);
  const prevZ = aircraft.z;
  const events = {};
  stepAircraft(aircraft, control, dt / 2, events);
  stepAircraft(aircraft, control, dt / 2, events);
  checkRings(rings, aircraft, prevZ, events);
  handleEvents(events);
  audio.update(aircraft.rpm, aircraft.speed * 1.944);

  // Chase camera: trails behind and below the nose line, easing
  // toward the aeroplane instead of locking to it.
  const cam = {
    x: aircraft.x * 0.74,
    y: aircraft.y,
    z: aircraft.z - 26,
  };
  const zoom = demoStage === 3 ? 1.3 : 1;
  const view = createView(cam, W, H, zoom);

  drawSky(ctx, view, cam, time);
  drawGround(ctx, view, cam);
  const sorted = [...rings.gates].sort((p, q) => q.z - p.z);
  for (const gate of sorted) {
    if (gate.z > cam.z + 4) drawRing(ctx, view.project, gate, time);
  }
  drawPlane(ctx, aircraft, W, H, time);

  const showBanner = banner && now < banner.until ? banner : null;
  drawHud(ctx, aircraft, rings, W, H, {
    banner: showBanner,
    attract: !playerControlled,
  });
  if (statusEl) {
    statusEl.textContent = aircraft.crashed
      ? 'Crashed. Press R to restart.'
      : aircraft.landed
        ? 'Landed. Press R to fly again.'
        : `Altitude ${Math.round(aircraft.y)} metres, rings ${rings.passed} of ${rings.gates.length}.`;
  }
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
