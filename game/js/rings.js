// rings.js -- the glowing gate rings that give a sortie its shape.
// Seven gates thread the valley; each must be flown through in order.
// Passing scores points, and the next gate lights up brighter.

export const RING_RADIUS = 15;

export function createRings() {
  const gates = [];
  const layout = [
    { z: 650, x: 0, y: 52 },
    { z: 1120, x: -55, y: 74 },
    { z: 1590, x: 48, y: 96 },
    { z: 2060, x: 95, y: 70 },
    { z: 2530, x: -30, y: 110 },
    { z: 3000, x: -95, y: 82 },
    { z: 3470, x: 25, y: 60 },
  ];
  for (const g of layout) {
    gates.push({ ...g, state: 'waiting', pulse: Math.random() * 6 });
  }
  if (gates.length) gates[0].state = 'active';
  return { gates, nextIndex: 0, passed: 0 };
}

// checkRings tests the aircraft against the active gate. A gate is
// scored when the nose crosses its plane inside the hoop.
export function checkRings(rings, a, prevZ, events) {
  const gate = rings.gates[rings.nextIndex];
  if (!gate) return;
  if (prevZ < gate.z && a.z >= gate.z) {
    const dx = a.x - gate.x;
    const dy = a.y - gate.y;
    if (Math.hypot(dx, dy) <= RING_RADIUS + 2) {
      gate.state = 'passed';
      rings.passed += 1;
      rings.nextIndex += 1;
      a.score += 100;
      const next = rings.gates[rings.nextIndex];
      if (next) next.state = 'active';
      events.ringPassed = rings.passed;
    } else {
      gate.state = 'missed';
      rings.nextIndex += 1;
      const next = rings.gates[rings.nextIndex];
      if (next) next.state = 'active';
      events.ringMissed = true;
    }
  }
}

export function allRingsDone(rings) {
  return rings.nextIndex >= rings.gates.length;
}

// drawRing renders one gate as a glowing torus seen from behind:
// an ellipse whose squash follows the viewing angle, with a hot core.
export function drawRing(ctx, proj, gate, time) {
  const p = proj(gate.x, gate.y, gate.z);
  if (!p) return;
  const rPx = RING_RADIUS * p.s;
  if (rPx < 3 || rPx > 900) return;
  const active = gate.state === 'active';
  const passed = gate.state === 'passed';
  const glow = active ? 0.75 + Math.sin(time * 5 + gate.pulse) * 0.25 : 0.4;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(1, 0.92);
  ctx.beginPath();
  ctx.arc(0, 0, rPx, 0, Math.PI * 2);
  ctx.strokeStyle = passed
    ? 'rgba(90, 230, 140, 0.55)'
    : `rgba(255, 190, 60, ${glow})`;
  ctx.lineWidth = Math.max(2, rPx * 0.09);
  ctx.shadowColor = passed ? '#3ddc74' : '#ffb52e';
  ctx.shadowBlur = active ? 24 : 8;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, rPx * 0.82, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = Math.max(1, rPx * 0.02);
  ctx.shadowBlur = 0;
  ctx.stroke();
  ctx.restore();
}
