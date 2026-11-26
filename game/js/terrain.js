// terrain.js -- the valley itself: projection, sky, and the strip
// renderer that draws hills, a winding river, patchwork fields, tree
// lines and both runways. Everything is procedural; the same world
// functions feed the collision model in aircraft.js.

import { groundHeightAt, HOME_RUNWAY, FAR_RUNWAY } from './aircraft.js';

export const VIEW_FAR = 1500;
const SEG = 25; // metres per ground strip

// createView builds the projector for one frame. zoom stretches the
// focal length (used for the close-up approach camera in demo mode).
export function createView(cam, W, H, zoom = 1) {
  const focal = H * 0.92 * zoom;
  const horizonY = H * 0.42;
  function project(wx, wy, wz) {
    const dz = wz - cam.z;
    if (dz < 2) return null;
    const s = focal / dz;
    return {
      x: W / 2 + (wx - cam.x) * s,
      y: horizonY + (cam.y + 9 - wy) * s,
      s,
    };
  }
  return { project, horizonY, W, H, focal };
}

export function riverCenterAt(z) {
  return 55 * Math.sin(z * 0.0015) + 20 * Math.sin(z * 0.0006 + 1.7);
}

function hash(n) {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

function visualHeightAt(x, z) {
  let h = groundHeightAt(x, z);
  const ax = Math.abs(x);
  if (ax > 480) {
    h += (ax - 480) * 0.4 * (0.7 + 0.3 * Math.sin(z * 0.008 + x * 0.02));
  }
  return h;
}

// drawSky paints the gradient, sun, far mountain silhouettes and a
// few drifting cloud banks. Parallax uses the camera so the ridges
// slide gently as the aeroplane moves down the valley.
export function drawSky(ctx, view, cam, time) {
  const { W, H, horizonY } = view;
  const grad = ctx.createLinearGradient(0, 0, 0, horizonY * 1.15);
  grad.addColorStop(0, '#2d6db3');
  grad.addColorStop(0.55, '#7db4dd');
  grad.addColorStop(1, '#dceef7');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, horizonY + 2);

  // Sun, high left.
  const sunX = W * 0.22, sunY = H * 0.13;
  const sunGrad = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 90);
  sunGrad.addColorStop(0, 'rgba(255, 246, 200, 0.95)');
  sunGrad.addColorStop(0.25, 'rgba(255, 236, 160, 0.55)');
  sunGrad.addColorStop(1, 'rgba(255, 236, 160, 0)');
  ctx.fillStyle = sunGrad;
  ctx.fillRect(sunX - 90, sunY - 90, 180, 180);

  ridge(ctx, view, cam, 0.05, 46, '#8aa7c4', 0.0);
  ridge(ctx, view, cam, 0.12, 30, '#6d8cae', 2.4);

  // Clouds: soft white banks at fixed world spots, wrapping ahead.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  for (let i = 0; i < 9; i++) {
    const cz = ((i * 613 - cam.z * 0.92) % 2600 + 2600) % 2600 + 260;
    const cx = (hash(i * 7) - 0.5) * 1500 - cam.x * 0.85;
    const cy = 190 + hash(i * 13) * 130;
    const p = view.project(cam.x + cx, cy, cam.z + cz);
    if (!p) continue;
    const r = 60 * p.s * 3.2;
    if (r < 6 || r > 320) continue;
    blob(ctx, p.x, p.y, r);
  }
}

function ridge(ctx, view, cam, par, amp, color, seed) {
  const { W, horizonY } = view;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, horizonY + 2);
  for (let sx = 0; sx <= W; sx += 16) {
    const wx = (sx - W / 2) * 2.2 + cam.x * par;
    const h = Math.sin(wx * 0.004 + seed) * amp
      + Math.sin(wx * 0.013 + seed * 2.1) * amp * 0.4;
    ctx.lineTo(sx, horizonY - 12 - h);
  }
  ctx.lineTo(W, horizonY + 2);
  ctx.closePath();
  ctx.fill();
}

function blob(ctx, x, y, r) {
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.32, 0, 0, Math.PI * 2);
  ctx.ellipse(x - r * 0.5, y + r * 0.06, r * 0.6, r * 0.24, 0, 0, Math.PI * 2);
  ctx.ellipse(x + r * 0.55, y + r * 0.05, r * 0.65, r * 0.26, 0, 0, Math.PI * 2);
  ctx.fill();
}

// drawGround renders the valley floor far-to-near in strips, so nearer
// strips paint over farther ones. Each strip is split into lateral
// bands: hillside, meadow, field patch, river, field patch, meadow,
// hillside. Runway strips overpaint the centre band in asphalt.
export function drawGround(ctx, view, cam) {
  // Distance haze backdrop: the far strips converge above the flat
  // horizon line, so paint the wedge between horizon and the farthest
  // strip first and let the strips overpaint it.
  const haze = ctx.createLinearGradient(0, view.horizonY, 0, view.H);
  haze.addColorStop(0, '#b7d0dc');
  haze.addColorStop(0.25, '#8fae6d');
  haze.addColorStop(1, '#79a24b');
  ctx.fillStyle = haze;
  ctx.fillRect(0, view.horizonY, view.W, view.H - view.horizonY);
  const firstSeg = Math.floor((cam.z + 6) / SEG);
  const lastSeg = Math.floor((cam.z + VIEW_FAR) / SEG);
  for (let n = lastSeg; n >= firstSeg; n--) {
    const z0 = n * SEG, z1 = z0 + SEG;
    drawStrip(ctx, view, cam, n, z0, z1);
    drawTrees(ctx, view, cam, n, z0);
  }
}

function bandColor(band, n) {
  // band: 0 outer hill, 1 meadow, 2 field, 3 river, 4 field, 5 meadow, 6 hill
  const even = ((n % 2) + 2) % 2 === 0;
  switch (band) {
    case 0: case 6: return even ? '#5d7d3c' : '#567539';
    case 1: case 5: return even ? '#79a24b' : '#74a047';
    case 2: return even ? '#a8b95c' : '#c2a355';
    case 4: return even ? '#8fae4e' : '#b3944a';
    default: return '#4a90c2';
  }
}

function drawStrip(ctx, view, cam, n, z0, z1) {
  const river0 = riverCenterAt(z0), river1 = riverCenterAt(z1);
  const edges0 = [-950, -540, -260, -150, river0 - 24, river0 + 24, 150, 260, 540, 950];
  const edges1 = [-950, -540, -260, -150, river1 - 24, river1 + 24, 150, 260, 540, 950];
  const spanBand = [0, 0, 1, 2, 3, 4, 5, 6, 6]; // 9 spans, 7 colour bands
  for (let b = 0; b < edges0.length - 1; b++) {
    const band = spanBand[b];
    quad(ctx, view,
      edges0[b], visualHeightAt(edges0[b], z0), z0,
      edges0[b + 1], visualHeightAt(edges0[b + 1], z0), z0,
      edges1[b + 1], visualHeightAt(edges1[b + 1], z1), z1,
      edges1[b], visualHeightAt(edges1[b], z1), z1,
      bandColor(band, n + (b >= 5 ? 1 : 0)));
  }
  // River sparkle down the middle of the water band.
  quad(ctx, view,
    river0 - 5, 0.15, z0, river0 + 5, 0.15, z0,
    river1 + 5, 0.15, z1, river1 - 5, 0.15, z1,
    'rgba(190, 225, 245, 0.5)');
  if (inRunway(z0)) drawRunwayStrip(ctx, view, n, z0, z1);
}

function inRunway(z) {
  return (z >= HOME_RUNWAY.z0 && z < HOME_RUNWAY.z1)
    || (z >= FAR_RUNWAY.z0 && z < FAR_RUNWAY.z1);
}

function drawRunwayStrip(ctx, view, n, z0, z1) {
  quad(ctx, view, -21, 0.06, z0, 21, 0.06, z0, 21, 0.06, z1, -21, 0.06, z1, '#4c4f52');
  quad(ctx, view, -20, 0.09, z0, -18.4, 0.09, z0, -18.4, 0.09, z1, -20, 0.09, z1, '#e8e8e2');
  quad(ctx, view, 18.4, 0.09, z0, 20, 0.09, z0, 20, 0.09, z1, 18.4, 0.09, z1, '#e8e8e2');
  if (((n % 3) + 3) % 3 === 0) {
    quad(ctx, view, -0.9, 0.09, z0, 0.9, 0.09, z0, 0.9, 0.09, z1, -0.9, 0.09, z1, '#f4f4ee');
  }
  // Threshold bars near each runway start.
  const nearHome = Math.abs(z0 - HOME_RUNWAY.z0) < SEG || Math.abs(z0 - FAR_RUNWAY.z0) < SEG;
  if (nearHome) {
    for (const bx of [-14, -7, 0, 7, 14]) {
      quad(ctx, view, bx - 2.4, 0.1, z0, bx + 2.4, 0.1, z0,
        bx + 2.4, 0.1, z1, bx - 2.4, 0.1, z1, '#f4f4ee');
    }
  }
}

function quad(ctx, view, x0, y0, z0, x1, y1, zA, x2, y2, zB, x3, y3, zC, color) {
  const p0 = view.project(x0, y0, z0);
  const p1 = view.project(x1, y1, zA);
  const p2 = view.project(x2, y2, zB);
  const p3 = view.project(x3, y3, zC);
  if (!p0 || !p1 || !p2 || !p3) return;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(p0.x, p0.y);
  ctx.lineTo(p1.x, p1.y);
  ctx.lineTo(p2.x, p2.y);
  ctx.lineTo(p3.x, p3.y);
  ctx.closePath();
  ctx.fill();
}

// Trees stand in loose lines along the meadows and the hill feet.
// Positions come from a hash of the segment number, so the forest is
// identical on every flight and needs no stored map.
function drawTrees(ctx, view, cam, n, z) {
  for (let k = 0; k < 2; k++) {
    const h1 = hash(n * 3.7 + k * 19.3);
    if (h1 < 0.35) continue; // gaps in the tree line
    const side = k === 0 ? -1 : 1;
    const tx = side * (120 + h1 * 330);
    const tz = z + h1 * 18;
    if (inRunway(tz) && Math.abs(tx) < 60) continue;
    const ty = visualHeightAt(tx, tz);
    const p = view.project(tx, ty, tz);
    if (!p) continue;
    const trunkH = 4.2 * p.s, canopyR = 4.6 * p.s;
    if (canopyR < 1.5 || canopyR > 260) continue;
    ctx.strokeStyle = '#5a4632';
    ctx.lineWidth = Math.max(1, 0.7 * p.s);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x, p.y - trunkH);
    ctx.stroke();
    ctx.fillStyle = h1 > 0.7 ? '#3f6d2e' : '#4a7a35';
    ctx.beginPath();
    ctx.arc(p.x, p.y - trunkH - canopyR * 0.7, canopyR, 0, Math.PI * 2);
    ctx.arc(p.x - canopyR * 0.55, p.y - trunkH - canopyR * 0.3, canopyR * 0.7, 0, Math.PI * 2);
    ctx.arc(p.x + canopyR * 0.55, p.y - trunkH - canopyR * 0.3, canopyR * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
}
