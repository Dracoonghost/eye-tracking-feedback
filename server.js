import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mkdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const publicDir = new URL('./public/', import.meta.url);
const mediaDir = new URL('./node_modules/@mediapipe/tasks-vision/', import.meta.url);
const types = { mjs:'text/javascript', html:'text/html; charset=utf-8', js:'text/javascript; charset=utf-8', css:'text/css', jpg:'image/jpeg', svg:'image/svg+xml', wasm:'application/wasm', task:'application/octet-stream' };
const key = () => randomBytes(24).toString('base64url');
const unit = x => Number.isFinite(x) && x >= 0 && x <= 1;
const fail = (status, message) => { throw Object.assign(new Error(message), {status}); };

async function body(req, max = 80000) {
  if (req.headers['content-type'] !== 'application/json') fail(415, 'Send JSON.');
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > max) fail(413, 'The upload is too large.');
    chunks.push(chunk);
  }
  try {
    const value = JSON.parse(Buffer.concat(chunks));
    if (value && typeof value === 'object' && !Array.isArray(value)) return value;
  } catch {}
  fail(400,'Invalid request.');
}

function validateSession(data, duration) {
  const {answer, points, error} = data;
  if (typeof answer !== 'string' || answer.length > 1200 || !Array.isArray(points) || points.length > duration * 65) fail(400, 'Invalid response.');
  if (points.length && !unit(error)) fail(400,'Missing validation result.');
  if (!points.length && !answer.trim()) fail(400, 'Please add a response.');
  let last = -1;
  for (const point of points) {
    if (!Array.isArray(point) || point.length !== 3 || !unit(point[0]) || !unit(point[1]) ||
        !Number.isInteger(point[2]) || point[2] < 0 || point[2] > duration * 1000 || point[2] <= last) fail(400,'Invalid gaze sample.');
    last = point[2];
  }
  return { answer:answer.trim(), points, error:points.length ? error : null };
}

function validateAreas(areas) {
  if (!Array.isArray(areas) || areas.length > 8) fail(400, 'Choose up to eight areas.');
  return areas.map(area => {
    const {x,y,w,h,name} = area || {};
    if (![x,y,w,h].every(unit) || w < .025 || h < .025 || x+w > 1.00001 || y+h > 1.00001 ||
        typeof name !== 'string' || !name.trim() || name.length > 35) fail(400,'Invalid area.');
    return {x,y,w,h,name:name.trim()};
  });
}

export function app(filename=':memory:') {
  const db = new DatabaseSync(filename);
  db.exec(`
    PRAGMA foreign_keys=ON;
    CREATE TABLE IF NOT EXISTS studies (
      id TEXT PRIMARY KEY, owner TEXT, name TEXT, image TEXT, duration INTEGER, created INTEGER, areas TEXT
    );
    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY, study TEXT REFERENCES studies(id) ON DELETE CASCADE, data TEXT
    );
  `);
  const server = createServer(async (req,res) => {
    const send = (status, value) => {
      res.writeHead(status, {'Content-Type':'application/json'});
      res.end(JSON.stringify(value));
    };
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('Permissions-Policy','camera=(self), microphone=()');
    res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; object-src 'none'");
    res.setHeader('Cache-Control','no-store');
    try {
      const path = new URL(req.url, 'http://localhost').pathname;
      const method = req.method;
      if (req.headers.origin && new URL(req.headers.origin).host !== req.headers.host) fail(403,'Unexpected origin.');
      if (!path.startsWith('/api/')) {
        if (method !== 'GET' && method !== 'HEAD') fail(405,'Method not allowed.');
        const vendor = /^\/vision\/(vision_bundle\.mjs|wasm\/vision_wasm_(module_)?internal\.(js|wasm))$/.exec(path);
        const file = vendor ? vendor[1] : path === '/' ? 'index.html' : path.slice(1);
        const ext = file.split('.').at(-1);
        if ((!vendor && !/^[\w.-]+$/.test(file)) || !Object.hasOwn(types,ext)) fail(404,'Not found.');
        const buffer = await readFile(new URL(file,vendor ? mediaDir : publicDir));
        if (vendor || ext === 'task') res.setHeader('Cache-Control','private, max-age=86400');
        res.writeHead(200,{'Content-Type':types[ext]});
        return res.end(buffer);
      }
      if (path === '/api/studies' && method === 'POST') {
        const {name, duration, image} = await body(req, 5_000_000);
        if (typeof name !== 'string' || !name.trim() || name.length > 80 || ![5,10,15].includes(duration)) fail(400,'Enter a name and choose a duration.');
        if (typeof image !== 'string' || !image.startsWith('data:image/jpeg;base64,/9j/') || /[^a-zA-Z0-9+/=]/.test(image.slice(23))) fail(400, 'Use a JPEG image.');
        const id = key(), owner = key(), created = Date.now();
        db.prepare("INSERT INTO studies VALUES(?,?,?,?,?,?,'[]')").run(id,owner,name.trim(),image,duration,created);
        return send(201,{id,owner,name:name.trim(),created,duration});
      }
      const route = path.match(/^\/api\/studies\/([a-zA-Z0-9_-]{32})(?:\/(sessions|report|areas))?$/);
      if (!route) fail(404, 'Study not found.');
      const [,id,action] = route;
      const study = db.prepare('SELECT * FROM studies WHERE id=?').get(id);
      if (!study) fail(404,'Study not found. The creator may have deleted it.');
      if (!action && method === 'GET') return send(200,{duration:study.duration,image:study.image});
      if (action === 'sessions' && method === 'POST') {
        const session = validateSession(await body(req),study.duration);
        const sessionId = key();
        db.prepare('INSERT INTO sessions VALUES (?,?,?)').run(sessionId,id,JSON.stringify({...session,id:sessionId,created:Date.now()}));
        return send(201,{saved:true});
      }
      if (req.headers.authorization !== 'Bearer '+study.owner) fail(403,'Open results in the browser you used to create the study.');
      if (action === 'report' && method === 'GET') {
        const {owner,...report} = study;
        report.areas = JSON.parse(report.areas);
        report.sessions = db.prepare('SELECT data FROM sessions WHERE study=? ORDER BY rowid').all(id).map(x=>JSON.parse(x.data));
        return send(200,report);
      }
      if (action === 'areas' && method === 'PUT') {
        const areas = validateAreas((await body(req)).areas);
        db.prepare('UPDATE studies SET areas=? WHERE id=?').run(JSON.stringify(areas),id);
        return send(200,areas);
      }
      if (!action && method === 'DELETE') {
        db.prepare('DELETE FROM studies WHERE id=?').run(id);
        return send(200,{deleted:true});
      }
      fail(405,'Method not allowed.');
    } catch (e) {
      if (e.code === 'ENOENT') return send(404,{message:'File not found.'});
      if (!e.status) console.error(e);
      send(e.status || 500,{message:e.status ? e.message : 'The server could not complete this request.'});
    }
  });
  server.on('close',()=>db.close());
  return server;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const dir = new URL('./.data/',import.meta.url);
  mkdirSync(dir,{recursive:true,mode:0o700});
  const port = Number(process.env.PORT || 4173);
  app(fileURLToPath(new URL('studies.sqlite',dir))).listen(port, '127.0.0.1', () => {
    console.log('OpenGaze running at http://127.0.0.1:'+port);
  });
}
