import { copyFile, mkdir } from 'node:fs/promises';

// Only publish the Playground and its on-device tracking runtime. The server,
// studies, sample report and creator's data have no place in the Pages build.
const root = new URL('../', import.meta.url);
const output = new URL('dist/', root);
const vision = 'node_modules/@mediapipe/tasks-vision';
await mkdir(new URL('vision/wasm/', output), {recursive:true});

async function publish(source, destination) {
  await copyFile(new URL(source, root), new URL(destination, output));
}

for (const name of ['index.html', 'playground.js', 'playground.css']) {
  await publish('pages/'+name, name);
}
for (const name of ['style.css', 'mark.svg', 'ui.js', 'analysis.js', 'tracker.js',
                    'calibration.js', 'session.js', 'face_landmarker.task']) {
  await publish('public/'+name, name);
}
for (const name of ['vision_bundle.mjs', 'wasm/vision_wasm_internal.js',
                    'wasm/vision_wasm_internal.wasm', 'wasm/vision_wasm_module_internal.js',
                    'wasm/vision_wasm_module_internal.wasm']) {
  await publish(vision+'/'+name, 'vision/'+name);
}
await publish('LICENSE', 'LICENSE.txt');
await publish(vision+'/LICENSE', 'vision/LICENSE.txt');
await publish(vision+'/NOTICE', 'vision/NOTICE.txt');
console.log('Static Playground built in dist/');
