import * as THREE from 'three';

const SIZE = 640;
const GOLD = '#e2bb63';
const GOLD_LIGHT = '#fff1c4';
const GOLD_DARK = '#9c7226';

function makeCanvas(size = SIZE) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return c;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawFrame(ctx, size) {
  ctx.save();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = size * 0.014;
  roundRect(ctx, size * 0.03, size * 0.03, size * 0.94, size * 0.94, size * 0.05);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 241, 196, 0.55)';
  ctx.lineWidth = size * 0.004;
  roundRect(ctx, size * 0.048, size * 0.048, size * 0.904, size * 0.904, size * 0.042);
  ctx.stroke();
  const grad = ctx.createLinearGradient(0, size * 0.55, 0, size);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.38)');
  ctx.fillStyle = grad;
  roundRect(ctx, size * 0.03, size * 0.03, size * 0.94, size * 0.94, size * 0.05);
  ctx.fill();
  ctx.restore();
}

function drawSnowflake(ctx, cx, cy, r) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = GOLD_LIGHT;
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.lineWidth = r * 0.06;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -r);
    ctx.stroke();
    for (const [t, len] of [[0.45, 0.3], [0.7, 0.22]]) {
      ctx.lineWidth = r * 0.045;
      ctx.beginPath();
      ctx.moveTo(0, -r * t);
      ctx.lineTo(-r * len * 0.7, -r * (t + len * 0.55));
      ctx.moveTo(0, -r * t);
      ctx.lineTo(r * len * 0.7, -r * (t + len * 0.55));
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawGift(ctx, cx, cy, r) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#a3263a';
  roundRect(ctx, -r * 0.7, -r * 0.45, r * 1.4, r * 1.1, r * 0.08);
  ctx.fill();
  ctx.fillStyle = GOLD;
  ctx.fillRect(-r * 0.11, -r * 0.45, r * 0.22, r * 1.1);
  ctx.fillRect(-r * 0.7, -r * 0.1, r * 1.4, r * 0.2);
  ctx.fillStyle = '#c9344c';
  roundRect(ctx, -r * 0.78, -r * 0.62, r * 1.56, r * 0.28, r * 0.1);
  ctx.fill();
  ctx.fillStyle = GOLD_LIGHT;
  ctx.beginPath();
  ctx.ellipse(-r * 0.22, -r * 0.72, r * 0.2, r * 0.13, -0.5, 0, Math.PI * 2);
  ctx.ellipse(r * 0.22, -r * 0.72, r * 0.2, r * 0.13, 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBauble(ctx, cx, cy, r) {
  ctx.save();
  const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.1, cx, cy, r);
  g.addColorStop(0, '#ff8a8a');
  g.addColorStop(0.45, '#b3182f');
  g.addColorStop(1, '#4d0713');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = r * 0.06;
  ctx.stroke();
  ctx.fillStyle = GOLD;
  ctx.fillRect(cx - r * 0.16, cy - r - r * 0.16, r * 0.32, r * 0.22);
  ctx.beginPath();
  ctx.arc(cx, cy - r - r * 0.18, r * 0.09, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath();
  ctx.ellipse(cx - r * 0.35, cy - r * 0.4, r * 0.14, r * 0.26, -0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawStar(ctx, cx, cy, r) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 === 0 ? r : r * 0.42;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const x = Math.cos(a) * rr;
    const y = Math.sin(a) * rr;
    i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.closePath();
  const g = ctx.createLinearGradient(0, -r, 0, r);
  g.addColorStop(0, GOLD_LIGHT);
  g.addColorStop(0.55, GOLD);
  g.addColorStop(1, GOLD_DARK);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,241,196,0.7)';
  ctx.lineWidth = r * 0.03;
  ctx.stroke();
  ctx.restore();
}

function drawCandy(ctx, cx, cy, r) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = '#7d1422';
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  ctx.strokeStyle = GOLD_LIGHT;
  ctx.lineWidth = r * 0.16;
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.moveTo(cx - r + i * r * 0.45, cy + r);
    ctx.lineTo(cx + r + i * r * 0.45, cy - r);
    ctx.stroke();
  }
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = r * 0.07;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawMiniTree(ctx, cx, cy, r) {
  ctx.save();
  ctx.fillStyle = '#8a5a2b';
  ctx.fillRect(cx - r * 0.09, cy + r * 0.55, r * 0.18, r * 0.35);
  const layers = [
    [0, 0.9, 0.62],
    [0.32, 0.78, 0.52],
    [0.6, 0.62, 0.4],
  ];
  for (const [dy, w, h] of layers) {
    const y = cy + r * 0.6 - r * dy - r * h;
    ctx.beginPath();
    ctx.moveTo(cx, y - r * 0.42);
    ctx.lineTo(cx - r * w, y + r * 0.3);
    ctx.lineTo(cx + r * w, y + r * 0.3);
    ctx.closePath();
    const g = ctx.createLinearGradient(cx - r * w, y, cx + r * w, y);
    g.addColorStop(0, '#0f4a2c');
    g.addColorStop(0.5, '#1c7a46');
    g.addColorStop(1, '#0b3822');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(231,194,106,0.55)';
    ctx.lineWidth = r * 0.025;
    ctx.stroke();
  }
  drawStar(ctx, cx, cy - r * 0.68, r * 0.16);
  ctx.restore();
}

const PATTERNS = [
  { bg: ['#5c1020', '#1d050b'], icon: drawSnowflake },
  { bg: ['#0d3b24', '#04130b'], icon: drawGift },
  { bg: ['#3a1113', '#120406'], icon: drawBauble },
  { bg: ['#10233f', '#050b16'], icon: drawStar },
  { bg: ['#4a0e14', '#150507'], icon: drawCandy },
  { bg: ['#12351f', '#04110a'], icon: drawMiniTree },
];

export const DEFAULT_PATTERN_COUNT = PATTERNS.length;

export const DEFAULT_PHOTOS = [
  'photos/nailong-1.webp',
  'photos/nailong-2.webp',
  'photos/nailong-3.webp',
  'photos/nailong-4.webp',
].map((p) => `${import.meta.env.BASE_URL}${p}`);

function makeTexture(canvas) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export function makePatternTexture(index) {
  const p = PATTERNS[index % PATTERNS.length];
  const c = makeCanvas();
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(SIZE * 0.5, SIZE * 0.38, SIZE * 0.05, SIZE * 0.5, SIZE * 0.55, SIZE * 0.85);
  g.addColorStop(0, p.bg[0]);
  g.addColorStop(1, p.bg[1]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, SIZE, SIZE);

  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 70; i++) {
    ctx.beginPath();
    ctx.arc(Math.random() * SIZE, Math.random() * SIZE, Math.random() * 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  p.icon(ctx, SIZE * 0.5, SIZE * 0.5, SIZE * 0.27);
  drawFrame(ctx, SIZE);
  return makeTexture(c);
}

function drawPhoto(ctx, bitmap) {
  const bw = bitmap.naturalWidth || bitmap.width;
  const bh = bitmap.naturalHeight || bitmap.height;
  ctx.fillStyle = '#05070b';
  ctx.fillRect(0, 0, SIZE, SIZE);
  if (bw && bh) {
    const scale = Math.max(SIZE / bw, SIZE / bh);
    const w = bw * scale;
    const h = bh * scale;
    ctx.drawImage(bitmap, (SIZE - w) / 2, (SIZE - h) / 2, w, h);
  }
  drawFrame(ctx, SIZE);
}

export function makePhotoTextureFromBitmap(bitmap) {
  const c = makeCanvas();
  drawPhoto(c.getContext('2d'), bitmap);
  return makeTexture(c);
}

export function loadPhotoBitmap(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`photo load failed: ${url}`));
    img.src = url;
  });
}

export async function makePhotoTexture(file) {
  const bitmap = await createImageBitmap(file).catch(() => null);
  const c = makeCanvas();
  const ctx = c.getContext('2d');
  drawPhoto(ctx, bitmap || {});
  bitmap && bitmap.close && bitmap.close();
  return makeTexture(c);
}
