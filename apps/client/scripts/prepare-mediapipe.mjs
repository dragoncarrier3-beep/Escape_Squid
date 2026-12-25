// Copies the MediaPipe WASM runtime matching the installed @mediapipe/tasks-vision version into
// public/mediapipe, and fetches the pose model once, so webcam play does not depend on third-party CDNs.
import { createRequire } from 'module';
import { copyFileSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
// The package's exports map hides package.json, so walk up from the resolved entry point.
let pkgDir = path.dirname(require.resolve('@mediapipe/tasks-vision'));
while (!existsSync(path.join(pkgDir, 'wasm')) && path.dirname(pkgDir) !== pkgDir) pkgDir = path.dirname(pkgDir);
const outDir = path.resolve(here, '../public/mediapipe');
const wasmOut = path.join(outDir, 'wasm');
mkdirSync(wasmOut, { recursive: true });

for (const f of readdirSync(path.join(pkgDir, 'wasm'))) {
  copyFileSync(path.join(pkgDir, 'wasm', f), path.join(wasmOut, f));
}

const modelPath = path.join(outDir, 'pose_landmarker_lite.task');
const MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
if (!existsSync(modelPath)) {
  try {
    const res = await fetch(MODEL_URL);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    writeFileSync(modelPath, Buffer.from(await res.arrayBuffer()));
    console.log('[mediapipe] downloaded pose model');
  } catch (err) {
    // Non-fatal: the client falls back to the hosted model URL at runtime.
    console.warn(`[mediapipe] could not download pose model (${err.message}); runtime will use the hosted copy`);
  }
}
console.log('[mediapipe] runtime prepared in public/mediapipe');
