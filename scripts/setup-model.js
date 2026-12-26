import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';

const file = new URL('../public/face_landmarker.task', import.meta.url);
const url = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
const checksum = '64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff';

let bytes;
try {
  bytes = await readFile(file);
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}
const existing = Boolean(bytes);
if (!existing) {
  console.log('Downloading Google Face Landmarker from', url);
  const response = await fetch(url, {redirect:'error',signal:AbortSignal.timeout(60000)});
  if (!response.ok) throw new Error('Model request failed with status '+response.status);
  bytes = Buffer.from(await response.arrayBuffer());
}
if (createHash('sha256').update(bytes).digest('hex') !== checksum) {
  throw new Error('Unexpected model checksum. No files were changed.');
}
if (!existing) await writeFile(file,bytes,{flag:'wx'});
console.log('Google Face Landmarker model verified.');
