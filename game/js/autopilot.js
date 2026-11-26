// autopilot.js -- the demo pilot. On page load it flies the whole
// sortie by itself: take off, thread every ring, come home and land.
// It steers by aiming at a target point and converting heading and
// altitude errors into stick inputs, exactly like a player would.
// Any real input hands control to the human (see main.js).

import { FAR_RUNWAY, clamp, rad, deg } from './aircraft.js';

// pickTarget chooses what the demo pilot is aiming at right now.
export function pickTarget(a, rings) {
  const gate = rings.gates[rings.nextIndex];
  if (gate) return { x: gate.x, y: gate.y, z: gate.z, kind: 'ring' };
  // All gates done: line up on the far runway, descending on a slope.
  const aimZ = FAR_RUNWAY.z0 + 260;
  const dist = Math.max(60, aimZ - a.z);
  const glideY = Math.max(4, dist * 0.075);
  return { x: 0, y: Math.min(glideY, 120), z: aimZ, kind: 'runway' };
}

export function autopilotControl(a, rings) {
  const t = pickTarget(a, rings);
  const control = { pitchInput: 0, bankInput: 0, throttleDelta: 0 };

  if (a.onGround) {
    // Roll straight, full power, rotate at speed.
    control.throttleDelta = a.throttle < 0.98 ? 1 : 0;
    control.bankInput = clamp(-a.x * 0.02, -0.4, 0.4);
    control.pitchInput = a.speed > 30 ? 0.85 : 0;
    return control;
  }

  // Heading: bank toward the bearing of the target.
  const bearing = Math.atan2(t.x - a.x, t.z - a.z);
  let err = deg(bearing - a.heading);
  while (err > 180) err -= 360;
  while (err < -180) err += 360;
  control.bankInput = clamp(err * 0.045 - a.bank * 0.012, -1, 1);

  // Altitude: pitch toward the target height, softened near it.
  const altErr = t.y - a.y;
  const wantPitch = clamp(altErr * 0.16, -9, 15);
  control.pitchInput = clamp((wantPitch - a.pitch) * 0.22, -1, 1);

  // Throttle: cruise briskly, slow for the runway.
  const wantSpeed = t.kind === 'runway' ? 40 : 57;
  const speedErr = wantSpeed - a.speed;
  control.throttleDelta = clamp(speedErr * 0.1, -1, 1);
  if (t.kind === 'runway' && a.z > FAR_RUNWAY.z0 - 30) {
    control.throttleDelta = -1; // cut power over the fence
  }
  return control;
}

// demoPreset places the aeroplane mid-story for screenshots and for
// the attract loop's later chapters. stage comes from ?demo=<n>.
export function demoPreset(a, rings, stage) {
  if (stage === 2) {
    a.x = -20; a.y = 88; a.z = 1750; a.speed = 57;
    a.throttle = 0.8; a.rpm = 0.8; a.onGround = false; a.pitch = 3;
    rings.gates[0].state = 'passed'; rings.gates[1].state = 'passed';
    rings.gates[2].state = 'active';
    rings.nextIndex = 2; rings.passed = 2; a.score = 200; a.timeSec = 38;
  } else if (stage === 3) {
    a.x = 30; a.y = 92; a.z = 2380; a.speed = 55;
    a.throttle = 0.78; a.rpm = 0.78; a.onGround = false; a.pitch = 2; a.bank = -8;
    for (let i = 0; i < 4; i++) rings.gates[i].state = 'passed';
    rings.gates[4].state = 'active';
    rings.nextIndex = 4; rings.passed = 4; a.score = 400; a.timeSec = 61;
  } else if (stage === 4) {
    a.x = 5; a.y = 30; a.z = 3980; a.speed = 43;
    a.throttle = 0.3; a.rpm = 0.3; a.onGround = false; a.pitch = -2;
    for (const g of rings.gates) g.state = 'passed';
    rings.nextIndex = rings.gates.length; rings.passed = rings.gates.length;
    a.score = 700; a.timeSec = 96; a.fuel = 46;
  }
}
