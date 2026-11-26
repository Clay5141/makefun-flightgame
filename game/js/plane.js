// plane.js -- draws the aeroplane itself, seen from a chase camera:
// a high-wing tourer with a spinning prop, control surfaces that move
// with the stick, a beacon light, and a smoke trail when the engine
// is hurt. Drawn in screen space, banked and pitched with the model.

export function drawPlane(ctx, a, W, H, time) {
  // Screen anchor: centre, low. Pitch lifts the nose on screen and
  // the whole airframe settles or rises a little with climb rate.
  const cx = W / 2 + Math.sin(time * 0.0) * 0; // anchor x (kept explicit)
  const cy = H * 0.66 - a.pitch * 2.1 - a.vy * 1.4;
  const scale = H / 800 * 1.06;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(a.bank * Math.PI / 180 * 0.55);
  ctx.scale(scale, scale);

  drawShadowHint(ctx, a);
  drawTail(ctx);
  drawWing(ctx, a);
  drawFuselage(ctx, a);
  drawProp(ctx, a, time);
  drawBeacon(ctx, time);
  ctx.restore();

  if (a.smoke > 0.05 || a.crashed) drawSmoke(ctx, a, cx, cy, time);
}

function drawShadowHint(ctx, a) {
  if (a.y > 60) return;
  ctx.fillStyle = `rgba(20, 30, 20, ${0.25 * (1 - a.y / 60)})`;
  ctx.beginPath();
  ctx.ellipse(0, 118 + a.y * 0.4, 120, 14, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawTail(ctx) {
  // Horizontal stabiliser and fin, behind the fuselage.
  ctx.fillStyle = '#c8433c';
  ctx.beginPath();
  ctx.moveTo(-58, 6); ctx.lineTo(58, 6); ctx.lineTo(44, 20); ctx.lineTo(-44, 20);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#a9322c';
  ctx.beginPath();
  ctx.moveTo(-4, -6); ctx.lineTo(4, -6); ctx.lineTo(7, -34); ctx.lineTo(-7, -34);
  ctx.closePath(); ctx.fill();
}

function drawWing(ctx, a) {
  // Main wing: a long tapered plank with ailerons that follow bank.
  const ail = Math.max(-6, Math.min(6, a.bank * 0.12));
  ctx.fillStyle = '#e8e4da';
  ctx.beginPath();
  ctx.moveTo(-118, -12); ctx.lineTo(118, -12);
  ctx.lineTo(104, 4); ctx.lineTo(-104, 4);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c8433c';
  ctx.fillRect(-118, -12, 16, 16);
  ctx.fillRect(102, -12, 16, 16);
  ctx.fillStyle = '#b9b2a2';
  ctx.fillRect(-100, 4 - ail, 34, 5);
  ctx.fillRect(66, 4 + ail, 34, 5);
  // Wing struts down to the fuselage.
  ctx.strokeStyle = '#8f8a7d';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-46, -6); ctx.lineTo(-20, 18);
  ctx.moveTo(46, -6); ctx.lineTo(20, 18);
  ctx.stroke();
}

function drawFuselage(ctx, a) {
  // Rounded body with a glazed cabin; the pilot's world in one shape.
  const body = ctx.createLinearGradient(0, -26, 0, 30);
  body.addColorStop(0, '#f2eee3');
  body.addColorStop(0.6, '#d9d2c0');
  body.addColorStop(1, '#a89f8a');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-17, 26);
  ctx.quadraticCurveTo(-21, -8, -11, -22);
  ctx.quadraticCurveTo(0, -30, 11, -22);
  ctx.quadraticCurveTo(21, -8, 17, 26);
  ctx.quadraticCurveTo(0, 34, -17, 26);
  ctx.fill();
  // Cabin glass.
  const glass = ctx.createLinearGradient(0, -24, 0, -4);
  glass.addColorStop(0, '#9fd4e8');
  glass.addColorStop(1, '#3f6d84');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(-10, -4);
  ctx.quadraticCurveTo(-11, -20, 0, -23);
  ctx.quadraticCurveTo(11, -20, 10, -4);
  ctx.quadraticCurveTo(0, 0, -10, -4);
  ctx.fill();
  // Tail cone stripe and exhaust.
  ctx.fillStyle = '#c8433c';
  ctx.fillRect(-13, 14, 26, 6);
  ctx.fillStyle = '#4c4a44';
  ctx.fillRect(-3, 27, 6, 7);
  // Landing gear legs and wheels (always down on this tourer).
  ctx.strokeStyle = '#55534c';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(-12, 26); ctx.lineTo(-19, 44);
  ctx.moveTo(12, 26); ctx.lineTo(19, 44);
  ctx.stroke();
  ctx.fillStyle = '#26241f';
  ctx.beginPath();
  ctx.arc(-20, 47, 6.4, 0, Math.PI * 2);
  ctx.arc(20, 47, 6.4, 0, Math.PI * 2);
  ctx.fill();
}

function drawProp(ctx, a, time) {
  // The prop is ahead of the nose from this view: a blurred disc with
  // two blade streaks, faster and fainter as RPM rises.
  const cy = 30;
  ctx.save();
  ctx.translate(0, cy + 8);
  ctx.fillStyle = `rgba(40, 40, 40, ${0.10 + a.rpm * 0.10})`;
  ctx.beginPath();
  ctx.ellipse(0, 0, 30, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  if (a.rpm > 0.03) {
    const ang = time * (14 + a.rpm * 60);
    ctx.strokeStyle = 'rgba(30, 30, 30, 0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(Math.cos(ang) * -29, Math.sin(ang) * -4.5);
    ctx.lineTo(Math.cos(ang) * 29, Math.sin(ang) * 4.5);
    ctx.stroke();
  }
  ctx.fillStyle = '#33322e';
  ctx.beginPath();
  ctx.arc(0, 0, 4.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBeacon(ctx, time) {
  if (Math.floor(time * 1.6) % 2 !== 0) return;
  ctx.fillStyle = 'rgba(255, 70, 50, 0.9)';
  ctx.beginPath();
  ctx.arc(0, -33, 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawSmoke(ctx, a, cx, cy, time) {
  const strength = a.crashed ? 1 : a.smoke;
  for (let i = 0; i < 14; i++) {
    const age = (time * 0.7 + i / 14) % 1;
    const sx = cx + Math.sin(i * 7.3 + time) * 9 + age * 26;
    const sy = cy + 18 + age * 90;
    const r = 5 + age * 30;
    ctx.fillStyle = a.crashed && i % 4 === 0
      ? `rgba(255, 120, 40, ${0.5 * (1 - age)})`
      : `rgba(52, 52, 52, ${0.4 * strength * (1 - age)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }
}
