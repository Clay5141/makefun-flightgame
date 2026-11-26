// hud.js -- the instrument panel and heads-up readouts. A dark
// dashboard band anchors the bottom of the screen with three round
// gauges (attitude, airspeed, altitude), while digital readouts and
// a compass tape ride at the top where a pilot scans for them.

import { speedKnots, headingDeg, clamp } from './aircraft.js';

export function drawHud(ctx, a, rings, W, H, opts) {
  drawCompassTape(ctx, a, W);
  drawReadouts(ctx, a, rings, W);
  drawDashboard(ctx, a, W, H);
  if (opts.banner) drawBanner(ctx, opts.banner, W, H);
  if (a.stalled) drawWarning(ctx, 'STALL', '#ff5347', W, H * 0.3);
  else if (a.overspeed) drawWarning(ctx, 'OVERSPEED', '#ffb52e', W, H * 0.3);
  if (a.fuel <= 0 && !a.onGround) drawWarning(ctx, 'FUEL EMPTY - GLIDE', '#ff5347', W, H * 0.37);
  if (opts.attract) {
    ctx.fillStyle = 'rgba(6, 18, 30, 0.55)';
    ctx.fillRect(W / 2 - 250, H - 178, 500, 30);
    ctx.fillStyle = '#ffd76a';
    ctx.font = '600 16px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('DEMO PILOT FLYING - PRESS ANY KEY TO TAKE CONTROL', W / 2, H - 157);
  }
}

function drawReadouts(ctx, a, rings, W) {
  ctx.save();
  ctx.fillStyle = 'rgba(6, 18, 30, 0.62)';
  ctx.fillRect(14, 12, 252, 118);
  ctx.fillRect(W - 266, 12, 252, 118);
  ctx.strokeStyle = 'rgba(150, 200, 240, 0.4)';
  ctx.strokeRect(14, 12, 252, 118);
  ctx.strokeRect(W - 266, 12, 252, 118);
  ctx.textAlign = 'left';
  readout(ctx, 28, 44, 'ALT', `${Math.max(0, Math.round(a.y))} m`);
  readout(ctx, 28, 78, 'SPD', `${Math.round(speedKnots(a))} kt`);
  readout(ctx, 28, 112, 'HDG', `${String(Math.round(headingDeg(a))).padStart(3, '0')}`);
  readout(ctx, W - 252, 44, 'RINGS', `${rings.passed} / ${rings.gates.length}`);
  readout(ctx, W - 252, 78, 'SCORE', `${a.score}`);
  readout(ctx, W - 252, 112, 'TIME', `${Math.floor(a.timeSec / 60)}:${String(Math.floor(a.timeSec % 60)).padStart(2, '0')}`);
  ctx.restore();
}

function readout(ctx, x, y, label, value) {
  ctx.fillStyle = '#8fb8d8';
  ctx.font = '600 13px "Segoe UI", Arial, sans-serif';
  ctx.fillText(label, x, y);
  ctx.fillStyle = '#eaf6ff';
  ctx.font = '700 24px "Consolas", "Courier New", monospace';
  ctx.fillText(value, x + 64, y);
}

function drawCompassTape(ctx, a, W) {
  const hdg = headingDeg(a);
  ctx.save();
  ctx.fillStyle = 'rgba(6, 18, 30, 0.62)';
  ctx.fillRect(W / 2 - 170, 12, 340, 34);
  ctx.strokeStyle = 'rgba(150, 200, 240, 0.4)';
  ctx.strokeRect(W / 2 - 170, 12, 340, 34);
  ctx.beginPath();
  ctx.rect(W / 2 - 168, 14, 336, 30);
  ctx.clip();
  ctx.fillStyle = '#eaf6ff';
  ctx.font = '600 14px "Consolas", monospace';
  ctx.textAlign = 'center';
  for (let d = -60; d <= 60; d += 10) {
    const deg = ((Math.round(hdg / 10) * 10 + d) % 360 + 360) % 360;
    const x = W / 2 + (degDiff(deg, hdg)) * 3.4;
    const label = deg === 0 ? 'N' : deg === 90 ? 'E' : deg === 180 ? 'S' : deg === 270 ? 'W' : String(deg / 10).padStart(2, '0');
    ctx.fillText(label, x, 36);
  }
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.moveTo(W / 2 - 6, 14); ctx.lineTo(W / 2 + 6, 14); ctx.lineTo(W / 2, 22);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function degDiff(a, b) {
  let d = a - b;
  while (d > 180) d -= 360;
  while (d < -180) d += 360;
  return d;
}

function drawDashboard(ctx, a, W, H) {
  const dashY = H - 148;
  ctx.save();
  const grad = ctx.createLinearGradient(0, dashY, 0, H);
  grad.addColorStop(0, '#232a31');
  grad.addColorStop(0.12, '#171c21');
  grad.addColorStop(1, '#0b0e11');
  ctx.fillStyle = grad;
  ctx.fillRect(0, dashY, W, 148);
  ctx.fillStyle = '#39424b';
  ctx.fillRect(0, dashY, W, 4);

  drawAttitudeGauge(ctx, a, 130, dashY + 76, 56);
  drawDialGauge(ctx, 300, dashY + 76, 56, speedKnots(a), 170, 'AIRSPEED', 'kt', speedKnots(a) > 158 ? '#ff5347' : '#eaf6ff');
  drawDialGauge(ctx, 470, dashY + 76, 56, a.y, 400, 'ALTIMETER', 'm', '#eaf6ff');
  drawVerticalSpeed(ctx, a, 610, dashY + 24, 96);
  drawBarMeter(ctx, 760, dashY + 30, 200, 20, a.throttle, 'THROTTLE', '#ffb52e');
  drawBarMeter(ctx, 760, dashY + 78, 200, 20, a.fuel / 100, 'FUEL', a.fuel < 25 ? '#ff5347' : '#3ddc74');
  drawDamageLamp(ctx, a, 1010, dashY + 30);
  ctx.fillStyle = '#8fb8d8';
  ctx.font = '600 12px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`PITCH ${a.pitch >= 0 ? '+' : ''}${a.pitch.toFixed(0)}  BANK ${a.bank.toFixed(0)}`, 1010, dashY + 96);
  ctx.fillText(`V/S ${a.vy >= 0 ? '+' : ''}${a.vy.toFixed(1)} m/s`, 1010, dashY + 118);
  ctx.restore();
}

function gaugeShell(ctx, x, y, r) {
  ctx.fillStyle = '#10151a';
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#5a6a76';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
}

function drawAttitudeGauge(ctx, a, x, y, r) {
  gaugeShell(ctx, x, y, r);
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r - 3, 0, Math.PI * 2); ctx.clip();
  ctx.translate(x, y);
  ctx.rotate(-a.bank * Math.PI / 180);
  const pitchPx = clamp(a.pitch, -20, 26) * 1.6;
  ctx.fillStyle = '#3f7fb8';
  ctx.fillRect(-r, -r + pitchPx - 0, r * 2, r);
  ctx.fillStyle = '#7a5a38';
  ctx.fillRect(-r, pitchPx, r * 2, r * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 1.4;
  for (const p of [-20, -10, 10, 20]) {
    ctx.beginPath();
    ctx.moveTo(-11, pitchPx + p * 1.6);
    ctx.lineTo(11, pitchPx + p * 1.6);
    ctx.stroke();
  }
  ctx.restore();
  // Fixed aircraft symbol over the moving horizon.
  ctx.strokeStyle = '#ffd76a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x - 30, y); ctx.lineTo(x - 9, y); ctx.lineTo(x - 9, y + 6);
  ctx.moveTo(x + 30, y); ctx.lineTo(x + 9, y); ctx.lineTo(x + 9, y + 6);
  ctx.stroke();
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath(); ctx.arc(x, y, 2.6, 0, Math.PI * 2); ctx.fill();
  label(ctx, x, y + r + 13, 'ATTITUDE');
}

function drawDialGauge(ctx, x, y, r, value, max, name, unit, color) {
  gaugeShell(ctx, x, y, r);
  ctx.strokeStyle = '#aebfca';
  ctx.lineWidth = 1.6;
  for (let i = 0; i <= 10; i++) {
    const ang = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(ang) * (r - 9), y + Math.sin(ang) * (r - 9));
    ctx.lineTo(x + Math.cos(ang) * (r - 3), y + Math.sin(ang) * (r - 3));
    ctx.stroke();
  }
  const frac = clamp(value / max, 0, 1);
  const ang = Math.PI * 0.75 + frac * Math.PI * 1.5;
  ctx.strokeStyle = '#ffdf6b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(ang) * (r - 12), y + Math.sin(ang) * (r - 12));
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.font = '700 15px "Consolas", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`${Math.round(value)}`, x, y + r - 14);
  label(ctx, x, y + r + 13, `${name} ${unit}`);
}

function drawVerticalSpeed(ctx, a, x, y, w) {
  ctx.fillStyle = '#8fb8d8';
  ctx.font = '600 12px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('VERTICAL SPEED', x, y);
  const midY = y + 40;
  ctx.fillStyle = '#10151a';
  ctx.fillRect(x, y + 10, w, 62);
  ctx.strokeStyle = '#5a6a76';
  ctx.strokeRect(x, y + 10, w, 62);
  const px = clamp(a.vy / 12, -1, 1) * (w / 2 - 6);
  ctx.fillStyle = a.vy < -4 ? '#ff5347' : '#3ddc74';
  if (px >= 0) ctx.fillRect(x + w / 2, midY - 8, px, 16);
  else ctx.fillRect(x + w / 2 + px, midY - 8, -px, 16);
  ctx.fillStyle = '#aebfca';
  ctx.fillRect(x + w / 2 - 1, y + 12, 2, 58);
}

function drawBarMeter(ctx, x, y, w, h, frac, name, color) {
  ctx.fillStyle = '#8fb8d8';
  ctx.font = '600 12px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(name, x, y - 6);
  ctx.fillStyle = '#10151a';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#5a6a76';
  ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x + 2, y + 2, (w - 4) * clamp(frac, 0, 1), h - 4);
}

function drawDamageLamp(ctx, a, x, y) {
  const bad = a.damage > 1;
  ctx.fillStyle = bad ? '#ff5347' : '#23402c';
  ctx.beginPath(); ctx.arc(x + 8, y + 4, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8fb8d8';
  ctx.font = '600 12px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(bad ? `AIRFRAME ${Math.round(a.damage)}% DAMAGED` : 'AIRFRAME OK', x + 24, y + 9);
}

function label(ctx, x, y, text) {
  ctx.fillStyle = '#8fb8d8';
  ctx.font = '600 11px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(text, x, y);
}

function drawWarning(ctx, text, color, W, y) {
  ctx.save();
  ctx.font = '800 30px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = color;
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 8;
  ctx.fillText(text, W / 2, y);
  ctx.restore();
}

function drawBanner(ctx, banner, W, H) {
  ctx.save();
  ctx.fillStyle = 'rgba(6, 18, 30, 0.72)';
  const bw = 640, bh = banner.sub ? 118 : 88;
  ctx.fillRect(W / 2 - bw / 2, H * 0.3, bw, bh);
  ctx.strokeStyle = '#ffd76a';
  ctx.lineWidth = 2;
  ctx.strokeRect(W / 2 - bw / 2, H * 0.3, bw, bh);
  ctx.fillStyle = '#ffd76a';
  ctx.font = '800 30px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(banner.title, W / 2, H * 0.3 + 44);
  if (banner.sub) {
    ctx.fillStyle = '#eaf6ff';
    ctx.font = '500 17px "Segoe UI", Arial, sans-serif';
    ctx.fillText(banner.sub, W / 2, H * 0.3 + 78);
  }
  ctx.restore();
}
