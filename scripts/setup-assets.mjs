import { copyFile, mkdir, access, writeFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const wasmSrc = path.join(root, 'node_modules', '@mediapipe', 'tasks-vision', 'wasm');
const wasmDst = path.join(root, 'public', 'mediapipe-wasm');
const modelDir = path.join(root, 'public', 'models');
const modelDst = path.join(modelDir, 'hand_landmarker.task');
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

const exists = (p) => access(p).then(() => true).catch(() => false);

await mkdir(wasmDst, { recursive: true });
await mkdir(modelDir, { recursive: true });

try {
  const files = (await readdir(wasmSrc)).filter((f) => f.endsWith('.js') || f.endsWith('.wasm'));
  for (const f of files) {
    await copyFile(path.join(wasmSrc, f), path.join(wasmDst, f));
  }
  console.log(`[setup] MediaPipe wasm 已复制 (${files.length} 个文件) 到 public/mediapipe-wasm`);
} catch (e) {
  console.warn('[setup] 复制 wasm 失败:', e.message);
}

if (await exists(modelDst)) {
  console.log('[setup] 模型已存在，跳过下载');
} else {
  try {
    console.log('[setup] 下载 hand_landmarker 模型（约 7.8MB）...');
    const res = await fetch(MODEL_URL);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    await writeFile(modelDst, Buffer.from(await res.arrayBuffer()));
    console.log('[setup] 模型已保存到 public/models/hand_landmarker.task');
  } catch (e) {
    console.warn('[setup] 模型下载失败，可稍后重试 npm run postinstall:', e.message);
  }
}
