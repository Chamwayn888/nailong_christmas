import './style.css';
import { ChristmasScene } from './scene.js';
import { GestureTracker, HAND_CONNECTIONS } from './gesture.js';
import {
  makePatternTexture,
  makePhotoTexture,
  makePhotoTextureFromBitmap,
  loadPhotoBitmap,
  DEFAULT_PATTERN_COUNT,
  DEFAULT_PHOTOS,
} from './photos.js';
import { JingleBells } from './music.js';

const $ = (id) => document.getElementById(id);

const scene = new ChristmasScene($('app'));
if (import.meta.env.DEV) window.__scene = scene;
window.addEventListener('pageshow', () => scene.resize());
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) scene.resize();
});
for (let i = 0; i < scene.cardCount; i++) {
  scene.setCardTexture(i, makePatternTexture(i % DEFAULT_PATTERN_COUNT));
}

const photoBitmaps = [];

function applyPhotoPool() {
  if (!photoBitmaps.length) return;
  for (let i = 0; i < scene.cardCount; i++) {
    scene.setCardTexture(i, makePhotoTextureFromBitmap(photoBitmaps[i % photoBitmaps.length]));
  }
}

async function loadDefaultPhotos() {
  for (const url of DEFAULT_PHOTOS) {
    try {
      photoBitmaps.push(await loadPhotoBitmap(url));
    } catch (e) {
      console.warn(e);
    }
  }
  applyPhotoPool();
}
loadDefaultPhotos();

const video = $('camera');
const preview = $('preview');
const previewCtx = preview.getContext('2d');
const welcome = $('welcome');
const hud = $('hud');
const statusText = $('statusText');
const zoomText = $('zoomText');
const heartChip = $('heartChip');
const metrics = $('metrics');
const fileInput = $('fileInput');
const mobileNotice = $('mobileNotice');
const isMobile =
  /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
  (navigator.maxTouchPoints > 1 && window.innerWidth < 900);
if (isMobile) mobileNotice.classList.remove('hidden');
const singleInput = document.createElement('input');
singleInput.type = 'file';
singleInput.accept = 'image/*';
singleInput.hidden = true;
document.body.appendChild(singleInput);

let tracker = null;
let cameraOn = false;
let hudVisible = true;
let zoomHold = 0;
let toastTimer = 0;

const music = new JingleBells();
if (import.meta.env.DEV) window.__music = music;
const btnMusic = $('btnMusic');

function syncMusicButton() {
  btnMusic.textContent = music.playing ? '音乐：开' : '音乐：关';
}

function toggleMusic() {
  if (music.playing) music.stop();
  else music.start();
  syncMusicButton();
}

function startMusicOnce() {
  if (music.playing) return;
  music.start();
  syncMusicButton();
}

btnMusic.addEventListener('click', toggleMusic);

function toast(msg, ms = 2600) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), ms);
}

async function startCamera() {
  const btn = $('btnStart');
  btn.disabled = true;
  btn.textContent = '加载中…';
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
      audio: false,
    });
    video.srcObject = stream;
    await video.play();

    tracker = new GestureTracker(video, {
      onHeartEnter: () => {
        scene.setHeartMode(true);
        toast('♥ 爱心模式');
      },
      onRotate: (dx, dy) => scene.rotateBy(dx, dy),
    });
    statusText.textContent = '正在加载手势模型…';
    await tracker.init();
    cameraOn = true;
    welcome.classList.add('hidden');
    toast('手势识别已就绪，把手放进画面吧');
  } catch (err) {
    console.error(err);
    toast('摄像头或模型不可用，已进入鼠标模式');
    welcome.classList.add('hidden');
    statusText.textContent = '鼠标模式：拖拽旋转 · 滚轮缩放';
  } finally {
    btn.disabled = false;
    btn.textContent = '开启摄像头';
  }
}

$('btnStart').addEventListener('click', () => {
  startMusicOnce();
  if (isMobile) toast('手势识别需要电脑摄像头，建议在电脑浏览器中打开', 4200);
  startCamera();
});
$('btnMouse').addEventListener('click', () => {
  startMusicOnce();
  welcome.classList.add('hidden');
  statusText.textContent = '鼠标模式：拖拽旋转 · 滚轮缩放';
});

$('btnReset').addEventListener('click', () => {
  scene.resetView();
  toast('视角已复位');
});

$('btnUpload').addEventListener('click', () => fileInput.click());

fileInput.addEventListener('change', async () => {
  const files = [...fileInput.files].filter((f) => f.type.startsWith('image/'));
  if (!files.length) return;
  try {
    for (let i = 0; i < scene.cardCount; i++) {
      const texture = await makePhotoTexture(files[i % files.length]);
      scene.setCardTexture(i, texture);
    }
    toast(`已替换 ${files.length} 张照片（关闭网页后自动恢复默认）`);
  } catch (e) {
    console.error(e);
    toast('图片读取失败，请换一张试试');
  }
  fileInput.value = '';
});

singleInput.addEventListener('change', async () => {
  const file = singleInput.files && singleInput.files[0];
  const index = Number(singleInput.dataset.cardIndex);
  if (!file || Number.isNaN(index)) return;
  try {
    scene.setCardTexture(index, await makePhotoTexture(file));
    toast('已替换这张照片（仅本次会话有效）');
  } catch (e) {
    console.error(e);
    toast('图片读取失败');
  }
  singleInput.value = '';
});

const addModal = $('addModal');
const dropZone = $('dropZone');
const addInput = $('addInput');
const addThumbs = $('addThumbs');
const btnAddApply = $('btnAddApply');
let pendingFiles = [];
let pendingUrls = [];

function renderPending() {
  for (const url of pendingUrls) URL.revokeObjectURL(url);
  pendingUrls = pendingFiles.map((file) => URL.createObjectURL(file));
  addThumbs.innerHTML = '';
  pendingFiles.forEach((file, index) => {
    const item = document.createElement('div');
    item.className = 'thumb';
    item.title = '点击移除';
    const img = document.createElement('img');
    img.src = pendingUrls[index];
    img.alt = file.name;
    item.appendChild(img);
    item.addEventListener('click', () => {
      pendingFiles.splice(index, 1);
      renderPending();
    });
    addThumbs.appendChild(item);
  });
}

function clearPending() {
  pendingFiles = [];
  for (const url of pendingUrls) URL.revokeObjectURL(url);
  pendingUrls = [];
  addThumbs.innerHTML = '';
}

function addFiles(fileList) {
  const images = [...fileList].filter((file) => file.type.startsWith('image/'));
  if (!images.length) return;
  pendingFiles.push(...images);
  renderPending();
}

function openAddModal() {
  addModal.classList.remove('hidden');
}

function closeAddModal() {
  addModal.classList.add('hidden');
  clearPending();
}

async function applyPending() {
  if (!pendingFiles.length) {
    toast('请先选择要添加的图片');
    return;
  }
  btnAddApply.disabled = true;
  let added = 0;
  for (const file of pendingFiles) {
    const bitmap = await createImageBitmap(file).catch(() => null);
    if (bitmap) {
      photoBitmaps.push(bitmap);
      added += 1;
    }
  }
  btnAddApply.disabled = false;
  if (!added) {
    toast('图片读取失败，请换一张试试');
    return;
  }
  applyPhotoPool();
  toast(`已添加 ${added} 张照片（本次会话有效）`);
  closeAddModal();
}

$('btnAdd').addEventListener('click', openAddModal);
$('btnAddCancel').addEventListener('click', closeAddModal);
btnAddApply.addEventListener('click', applyPending);
addModal.addEventListener('click', (e) => {
  if (e.target === addModal) closeAddModal();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !addModal.classList.contains('hidden')) closeAddModal();
});
addInput.addEventListener('change', () => {
  addFiles(addInput.files);
  addInput.value = '';
});
dropZone.addEventListener('dragover', (e) => {
  e.preventDefault();
  dropZone.classList.add('dragover');
});
dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
dropZone.addEventListener('drop', (e) => {
  e.preventDefault();
  dropZone.classList.remove('dragover');
  addFiles(e.dataTransfer.files);
});

let pointerDown = null;
scene.domElement.addEventListener('pointerdown', (e) => {
  pointerDown = { x: e.clientX, y: e.clientY, moved: 0, t: performance.now() };
  scene.domElement.setPointerCapture(e.pointerId);
});

scene.domElement.addEventListener('pointermove', (e) => {
  if (!pointerDown) return;
  pointerDown.moved += Math.abs(e.movementX || 0) + Math.abs(e.movementY || 0);
  scene.rotateBy((e.movementX || 0) * 0.0009, (e.movementY || 0) * 0.0009);
});

scene.domElement.addEventListener('pointerup', (e) => {
  const wasClick =
    pointerDown && pointerDown.moved < 8 && performance.now() - pointerDown.t < 450;
  pointerDown = null;
  if (!wasClick) return;
  const index = scene.pickCard(e.clientX, e.clientY);
  if (index == null) return;
  singleInput.dataset.cardIndex = String(index);
  singleInput.click();
});

scene.domElement.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    const now = performance.now();
    if (now - (scene._lastWheel || 0) < 140) return;
    scene._lastWheel = now;
    scene.stepZoom(e.deltaY < 0 ? 1 : -1);
  },
  { passive: false }
);

window.addEventListener('keydown', (e) => {  switch (e.key.toLowerCase()) {
    case 'r':
      scene.resetView();
      break;
    case 'l':
      scene.setHeartMode(!scene.heartMode);
      toast(scene.heartMode ? '♥ 爱心模式' : '已恢复圣诞树');
      break;
    case 'h':
      hudVisible = !hudVisible;
      hud.classList.toggle('hidden', !hudVisible);
      break;
    case 'u':
      fileInput.click();
      break;
    case 'm':
      toggleMusic();
      break;
    case 'arrowleft':
      scene.rotateBy(-0.02, 0);
      break;
    case 'arrowright':
      scene.rotateBy(0.02, 0);
      break;
    case 'arrowup':
      scene.rotateBy(0, -0.02);
      break;
    case 'arrowdown':
      scene.rotateBy(0, 0.02);
      break;
    case '+':
    case '=':
      scene.stepZoom(1);
      break;
    case '-':
    case '_':
      scene.stepZoom(-1);
      break;
    default:
      return;
  }
  e.preventDefault();
});

const GESTURE_LABELS = {
  none: '等待手势…',
  open: '张开手掌 → 持续放大',
  fist: '握拳 → 持续缩小',
  pinch: '捏合 → 旋转',
  heart: '比心 → 爱心',
};

function drawPreview() {
  const w = preview.width;
  const h = preview.height;
  previewCtx.clearRect(0, 0, w, h);
  if (!cameraOn || !video.videoWidth) {
    previewCtx.fillStyle = 'rgba(243,236,220,0.3)';
    previewCtx.font = '10px serif';
    previewCtx.textAlign = 'center';
    previewCtx.fillText('摄像头未开启', w / 2, h / 2);
    return;
  }

  const scale = Math.max(w / video.videoWidth, h / video.videoHeight);
  const dw = video.videoWidth * scale;
  const dh = video.videoHeight * scale;

  previewCtx.save();
  previewCtx.translate(w, 0);
  previewCtx.scale(-1, 1);
  previewCtx.globalAlpha = 0.75;
  previewCtx.drawImage(video, (w - dw) / 2, (h - dh) / 2, dw, dh);
  previewCtx.restore();

  const lm = tracker && tracker.state.landmarks;
  if (!lm) return;

  previewCtx.save();
  previewCtx.translate(w, 0);
  previewCtx.scale(-1, 1);
  previewCtx.strokeStyle = 'rgba(255,214,130,0.75)';
  previewCtx.lineWidth = 1.2;
  previewCtx.beginPath();
  for (const [a, b] of HAND_CONNECTIONS) {
    previewCtx.moveTo(lm[a].x * w, lm[a].y * h);
    previewCtx.lineTo(lm[b].x * w, lm[b].y * h);
  }
  previewCtx.stroke();

  const pinchLike = tracker.state.gesture === 'pinch' || tracker.state.gesture === 'heart';
  for (let i = 0; i < lm.length; i++) {
    previewCtx.beginPath();
    previewCtx.arc(lm[i].x * w, lm[i].y * h, i === 4 || i === 8 ? 2.2 : 1.4, 0, Math.PI * 2);
    previewCtx.fillStyle = i === 4 || i === 8 ? (pinchLike ? '#ff8fa3' : '#ffe2a6') : '#ffd580';
    previewCtx.fill();
  }
  if (pinchLike) {
    previewCtx.strokeStyle = 'rgba(255,120,150,0.9)';
    previewCtx.lineWidth = 2;
    previewCtx.beginPath();
    previewCtx.moveTo(lm[4].x * w, lm[4].y * h);
    previewCtx.lineTo(lm[8].x * w, lm[8].y * h);
    previewCtx.stroke();
  }
  previewCtx.restore();
}

let lastFrame = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;

  if (tracker) tracker.processFrame(now);

  if (cameraOn && tracker) {
    const gesture = tracker.state.gesture;
    if (gesture === 'open') {
      zoomHold = 0;
      if (scene.heartMode) scene.setHeartMode(false);
      scene.zoomBy(Math.exp(dt * 0.9));
    } else if (gesture === 'fist') {
      zoomHold += dt;
      if (zoomHold > 0.25) scene.zoomBy(Math.exp(-dt * 0.9));
    } else {
      zoomHold = 0;
    }
  }

  scene.update(dt);
  scene.render();
  drawPreview();

  if (tracker) {
    statusText.textContent = tracker.state.hand
      ? GESTURE_LABELS[tracker.state.gesture]
      : '请将手放进画面';
    metrics.textContent = tracker.state.hand
      ? `捏合 ${tracker.state.d48.toFixed(2)} · 中指伸展 ${tracker.state.middle.toFixed(2)} · 食指弯曲 ${tracker.state.pip.toFixed(2)} · 张开指 ${tracker.state.openCount}`
      : '捏合指数 – · 伸展度 –';
  }
  zoomText.textContent = `缩放 ${scene.zoomPercent}%`;
  heartChip.classList.toggle('hidden', !scene.heartMode);

  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
