// aircraft.js -- flight model and aircraft state for Valley Circuit.
// An honest arcade model: throttle spools up, drag grows with speed,
// climbing bleeds speed, banking turns the nose, flying too slowly
// stalls, flying too fast stresses the airframe, and the fuel gauge
// always counts down. Landing quality is scored, not just survived.

export const RUNWAY_HALF_WIDTH = 21;
export const HOME_RUNWAY = { z0: -520, z1: 80 };
export const FAR_RUNWAY = { z0: 4300, z1: 4900 };
export const STALL_SPEED = 27;      // m/s, below this the wing gives up
export const OVERSPEED = 82;        // m/s, airframe stress begins
export const TAKEOFF_SPEED = 31;    // m/s, rotation speed on the runway

export function createAircraft() {
  return {
    x: 0, y: 2, z: -420,            // metres: lateral, altitude, along course
    heading: 0,                     // radians, 0 = straight down the valley
    pitch: 0,                       // degrees, nose up positive
    bank: 0,                        // degrees, right wing down positive
    speed: 0,                       // m/s forward
    vy: 0,                          // m/s vertical
    throttle: 0, rpm: 0,
    fuel: 100, damage: 0,
    onGround: true, gearDown: true,
    stalled: false, overspeed: false,
    crashed: false, landed: false, landingGrade: null,
    score: 0, timeSec: 0,
    smoke: 0,                       // 0..1, particle emitter strength
  };
}

export function groundHeightAt(x, z) {
  // Valley floor is flat; beyond the tree line the hills rise steeply.
  const ax = Math.abs(x);
  if (ax <= 250) return 0;
  const over = ax - 250;
  return over * 0.62 + Math.sin(z * 0.004 + ax * 0.01) * over * 0.05;
}

export function onRunway(x, z) {
  if (Math.abs(x) > RUNWAY_HALF_WIDTH) return false;
  const inHome = z >= HOME_RUNWAY.z0 && z <= HOME_RUNWAY.z1;
  const inFar = z >= FAR_RUNWAY.z0 && z <= FAR_RUNWAY.z1;
  return inHome || inFar;
}

// stepAircraft advances the model by dt seconds. control carries
// pitchInput/bankInput in -1..1 and throttleDelta in -1..1.
// events is an out-object the caller fills sounds and messages from.
export function stepAircraft(a, control, dt, events) {
  if (a.crashed || a.landed) return;
  a.timeSec += dt;

  // Throttle and engine spool.
  a.throttle = clamp(a.throttle + control.throttleDelta * dt * 0.55, 0, 1);
  const targetRpm = a.fuel > 0 ? a.throttle : 0;
  a.rpm += (targetRpm - a.rpm) * Math.min(1, dt * 1.6);
  if (a.fuel > 0) a.fuel = Math.max(0, a.fuel - (0.16 + a.rpm * 0.5) * dt);

  // Attitude: controls move pitch and bank, both self-level gently.
  const pitchRate = a.onGround ? 26 : 42;
  a.pitch += control.pitchInput * pitchRate * dt;
  a.pitch -= a.pitch * dt * (a.onGround ? 2.2 : 0.55);
  a.bank += control.bankInput * 95 * dt;
  a.bank -= a.bank * dt * 1.15;
  a.pitch = clamp(a.pitch, -20, 26);
  a.bank = clamp(a.bank, -62, 62);

  // Stall: too slow and the nose drops, the sink rate grows.
  a.stalled = !a.onGround && a.speed < STALL_SPEED;
  if (a.stalled) {
    a.pitch -= dt * 16;
    events.stall = true;
  }
  a.overspeed = a.speed > OVERSPEED;
  if (a.overspeed) {
    a.damage = Math.min(100, a.damage + dt * 7);
    events.stress = true;
  }

  // Heading follows bank; a wing held down turns the aeroplane.
  const turnRate = Math.tan(rad(a.bank)) * 9.8 / Math.max(18, a.speed);
  if (!a.onGround) a.heading += turnRate * dt * 0.85;
  else a.heading += control.bankInput * dt * 0.25 * (a.speed / 30);

  // Speed: thrust against drag, gravity along the flight path.
  const drag = 0.0028 * a.speed * a.speed + 1.1 + Math.abs(a.bank) * 0.012;
  const gravity = a.onGround ? 0 : 9.8 * Math.sin(rad(a.pitch)) * 0.9;
  let accel = a.rpm * 15.5 - drag - gravity;
  if (a.onGround) accel -= 1.4; // rolling resistance
  a.speed = Math.max(0, a.speed + accel * dt);

  // Vertical motion.
  if (a.onGround) {
    a.vy = 0;
    if (a.speed >= TAKEOFF_SPEED && a.pitch > 4) {
      a.onGround = false;
      a.vy = 2.2;
      events.tookOff = true;
    }
  } else {
    const lift = Math.sin(rad(a.pitch)) * a.speed * 0.92;
    const stallSink = a.stalled ? (STALL_SPEED - a.speed) * 0.55 : 0;
    a.vy += ((lift - stallSink) - a.vy) * Math.min(1, dt * 2.4);
  }

  // Integrate position along heading.
  a.x += Math.sin(a.heading) * a.speed * dt;
  a.z += Math.cos(a.heading) * a.speed * dt;
  a.y += a.vy * dt;

  resolveGroundContact(a, events);
  a.smoke = a.damage > 55 ? (a.damage - 55) / 45 : 0;
}

function resolveGroundContact(a, events) {
  const floor = groundHeightAt(a.x, a.z);
  const groundLevel = floor + 2;
  if (a.y > groundLevel) return;
  a.y = groundLevel;
  const onStrip = onRunway(a.x, a.z) && floor === 0;
  if (a.onGround) {
    if (!onStrip && a.speed > 12) { crash(a, events, 'Rough ground tore the gear off.'); }
    return;
  }
  // Touchdown: judge it by sink rate, speed and alignment.
  const sink = -a.vy;
  const aligned = Math.abs(a.x) <= RUNWAY_HALF_WIDTH && Math.abs(deg(a.heading)) < 14;
  if (onStrip && aligned && sink < 4.2 && a.speed < 58 && a.speed > 16) {
    a.onGround = true;
    a.vy = 0;
    a.pitch = Math.max(0, a.pitch);
    if (a.z > FAR_RUNWAY.z0 - 10) {
      a.landed = true;
      a.landingGrade = gradeLanding(a, sink);
      events.landed = a.landingGrade;
    } else {
      events.touchAndGo = true;
    }
  } else if (onStrip && sink >= 4.2) {
    crash(a, events, 'Arrived too fast vertically. The gear collapsed.');
  } else {
    crash(a, events, 'Terrain. The valley keeps what it catches.');
  }
}

function gradeLanding(a, sink) {
  let points = 100;
  points -= Math.abs(a.x) * 1.6;              // centreline discipline
  points -= Math.max(0, sink - 1.2) * 16;     // float it in, do not drop it
  points -= Math.max(0, a.speed - 40) * 1.4;  // energy on touchdown
  points -= a.damage * 0.35;
  points = Math.max(5, Math.round(points));
  const letter = points >= 88 ? 'S' : points >= 74 ? 'A' : points >= 58 ? 'B' : 'C';
  return { points, letter, sink };
}

function crash(a, events, why) {
  a.crashed = true;
  a.crashReason = why;
  a.damage = 100;
  events.crashed = why;
}

export function speedKnots(a) { return a.speed * 1.944; }
export function headingDeg(a) {
  const d = deg(a.heading) % 360;
  return d < 0 ? d + 360 : d;
}
export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function rad(d) { return (d * Math.PI) / 180; }
export function deg(r) { return (r * 180) / Math.PI; }
