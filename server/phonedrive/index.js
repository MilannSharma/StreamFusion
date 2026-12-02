// Phone drive: shows connected phones in Windows File Explorer (a "StreamFusion" drive with one folder per phone).
// A tiny read-only WebDAV server on 127.0.0.1 reads the phone through adb; Windows maps it as a drive with `net use`.
// Files are streamed from the phone only when opened. Nothing is saved on the PC by StreamFusion (Windows keeps a short-lived temp copy of an opened file).
import http from 'http';
import path from 'path';
import { execFile, spawn } from 'child_process';

// ---------- pure helpers (unit tested) ----------
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const httpDate = (ms) => { const d = new Date(ms); return `${DAYS[d.getUTCDay()]}, ${String(d.getUTCDate()).padStart(2, '0')} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()} ${d.toISOString().slice(11, 19)} GMT`; };
export const xmlEsc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// `adb devices -l` -> ready phones only, each with a folder name (the model, made readable; duplicates get the serial's tail).
export function parseDevices(out) {
  const rows = [];
  for (const line of String(out || '').split(/\r?\n/)) {
    const m = line.trim().match(/^(\S+)\s+device\b(.*)$/);
    if (!m || m[1].startsWith('emulator-')) continue;
    const model = (m[2].match(/\bmodel:(\S+)/) || [])[1];
    rows.push({ serial: m[1], base: (model || m[1]).replace(/_/g, ' ') });
  }
  const seen = new Map();
  for (const r of rows) seen.set(r.base, (seen.get(r.base) || 0) + 1);
  return rows.map(r => ({ serial: r.serial, name: (seen.get(r.base) > 1 ? `${r.base} (${r.serial.replace(/[^A-Za-z0-9]/g, '').slice(-4)})` : r.base).replace(/[\\/:*?"<>|]/g, '-') }));
}

// `ls -la` on Android (toybox): "drwxrwx--x 2 root sdcard_rw 4096 2024-01-01 12:00 name" (older: "Jan 01 12:00 name").
export function parseLs(out) {
  const items = [];
  const re1 = /^([-dlbcps])\S*\s+\d+\s+\S+\s+\S+\s+(\d+)\s+(\d{4})-(\d\d)-(\d\d)\s+(\d\d):(\d\d)\s+(.+)$/;
  const re2 = /^([-dlbcps])\S*\s+\S+\s+\S+\s+\S+\s+(\d+)\s+([A-Z][a-z]{2})\s+(\d{1,2})\s+(\d\d:\d\d|\d{4})\s+(.+)$/;
  for (const raw of String(out || '').split(/\r?\n/)) {
    const line = raw.trimEnd();
    let m = line.match(re1), t, name, type, size;
    if (m) { type = m[1]; size = +m[2]; t = Date.UTC(+m[3], +m[4] - 1, +m[5], +m[6], +m[7]); name = m[8]; }
    else if ((m = line.match(re2))) {
      type = m[1]; size = +m[2]; name = m[6];
      const mon = MONTHS.indexOf(m[3]); const yr = /^\d{4}$/.test(m[5]) ? +m[5] : new Date().getUTCFullYear();
      t = Date.UTC(yr, mon < 0 ? 0 : mon, +m[4]);
    } else continue;
    if (type === 'l') name = name.split(' -> ')[0];
    if (!name || name === '.' || name === '..') continue;
    items.push({ name, isDir: type === 'd' || type === 'l', size: type === 'd' || type === 'l' ? 0 : size, mtime: t });
  }
  return items;
}

// URL path -> { serial, remote } using the current device list. Rejects anything that could leave the phone's storage folder.
export function resolvePath(urlPath, devices) {
  let p;
  try { p = decodeURIComponent(urlPath.split('?')[0]); } catch (e) { return null; }
  const parts = p.split('/').filter(Boolean);
  if (parts.some(x => x === '..' || x === '.' || x.includes('\0'))) return null;
  if (!parts.length) return { root: true };
  const dev = devices.find(d => d.name === parts[0]);
  if (!dev) return null;
  return { serial: dev.serial, device: dev.name, remote: '/sdcard' + (parts.length > 1 ? '/' + parts.slice(1).join('/') : ''), rel: parts.slice(1) };
}

export function propEntry(href, { isDir, size = 0, mtime = Date.now() }) {
  const h = href.split('/').map(encodeURIComponent).join('/').replace(/%2F/g, '/');
  const props = `<D:getlastmodified>${httpDate(mtime)}</D:getlastmodified><D:creationdate>${new Date(mtime).toISOString()}</D:creationdate>` +
    (isDir ? '<D:resourcetype><D:collection/></D:resourcetype>' : `<D:resourcetype/><D:getcontentlength>${size}</D:getcontentlength>`);
  return `<D:response><D:href>${xmlEsc(h)}</D:href><D:propstat><D:prop>${props}</D:prop><D:status>HTTP/1.1 200 OK</D:status></D:propstat></D:response>`;
}
export const multistatus = (entries) => `<?xml version="1.0" encoding="utf-8"?><D:multistatus xmlns:D="DAV:">${entries.join('')}</D:multistatus>`;

// "bytes=10-" / "bytes=10-20" / "bytes=-5" -> {start,end} (end inclusive) or null.
export function parseRange(h, size) {
  const m = String(h || '').match(/^bytes=(\d*)-(\d*)$/);
  if (!m || (m[1] === '' && m[2] === '')) return null;
  let start, end;
  if (m[1] === '') { start = Math.max(0, size - +m[2]); end = size - 1; }
  else { start = +m[1]; end = m[2] === '' ? size - 1 : Math.min(+m[2], size - 1); }
  return start <= end && start < size ? { start, end } : null;
}

const shq = (s) => `'${String(s).replace(/'/g, `'\\''`)}'`;

// ---------- the server ----------
export function createPhoneDrive({ runAdb, adbExe, cwd, port = 3002, log = () => {} }) {
  let server = null;
  let boundPort = 0;
  let devCache = { at: 0, list: [] };

  async function devices() {
    if (Date.now() - devCache.at < 2000) return devCache.list;
    const r = await runAdb(['devices', '-l'], 6000);
    devCache = { at: Date.now(), list: r.success ? parseDevices(r.output) : devCache.list };
    return devCache.list;
  }
  const adbShell = (serial, cmd, t = 15000) => runAdb(['-s', serial, 'shell', cmd], t);

  async function stat(serial, remote) {
    const r = await adbShell(serial, `stat -c '%F|%s|%Y' ${shq(remote)} 2>/dev/null`);
    const m = r.success && r.output.trim().match(/^(.+)\|(\d+)\|(\d+)$/);
    if (!m) return null;
    return { isDir: /directory/i.test(m[1]), size: +m[2], mtime: +m[3] * 1000 };
  }
  async function list(serial, remote) {
    const r = await adbShell(serial, `ls -la ${shq(remote.replace(/\/?$/, '/'))} 2>/dev/null`);
    return r.success || r.output ? parseLs(r.output) : [];
  }

  async function handle(req, res) {
    const send = (code, body = '', headers = {}) => { res.writeHead(code, { 'Content-Length': Buffer.byteLength(body), DAV: '1', 'MS-Author-Via': 'DAV', ...headers }); res.end(req.method === 'HEAD' ? undefined : body); };
    try {
      const host = String(req.headers.host || '');
      if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host)) return send(403, 'Local connections only');
      if (req.method === 'OPTIONS') return send(200, '', { Allow: 'OPTIONS, PROPFIND, GET, HEAD' });
      if (!['PROPFIND', 'GET', 'HEAD'].includes(req.method)) return send(403, 'The phone drive is read-only');
      const devs = await devices();
      const target = resolvePath(req.url || '/', devs);
      if (!target) return send(404, 'Not found');
      const href = decodeURIComponent((req.url || '/').split('?')[0]);
      const hrefDir = href.endsWith('/') ? href : href + '/';

      if (target.root) {
        if (req.method !== 'PROPFIND') return send(200, 'StreamFusion phone drive', { 'Content-Type': 'text/plain' });
        const entries = [propEntry('/', { isDir: true })];
        if (req.headers.depth !== '0') for (const d of devs) entries.push(propEntry(`/${d.name}/`, { isDir: true }));
        return send(207, multistatus(entries), { 'Content-Type': 'application/xml; charset=utf-8' });
      }

      const st = target.rel.length ? await stat(target.serial, target.remote) : { isDir: true, size: 0, mtime: Date.now() };
      if (!st) return send(404, 'Not found');

      if (req.method === 'PROPFIND') {
        const entries = [propEntry(st.isDir ? hrefDir : href, st)];
        if (st.isDir && req.headers.depth !== '0') for (const it of await list(target.serial, target.remote)) entries.push(propEntry(hrefDir + it.name + (it.isDir ? '/' : ''), it));
        return send(207, multistatus(entries), { 'Content-Type': 'application/xml; charset=utf-8' });
      }
      if (st.isDir) return send(200, '', { 'Content-Type': 'text/html' });

      // GET / HEAD of a file: streamed straight from the phone
      const range = parseRange(req.headers.range, st.size);
      const base = { 'Content-Type': 'application/octet-stream', 'Accept-Ranges': 'bytes', 'Last-Modified': httpDate(st.mtime), DAV: '1' };
      const len = range ? range.end - range.start + 1 : st.size;
      res.writeHead(range ? 206 : 200, { ...base, 'Content-Length': len, ...(range ? { 'Content-Range': `bytes ${range.start}-${range.end}/${st.size}` } : {}) });
      if (req.method === 'HEAD' || len === 0) return res.end();
      const cmd = range ? `tail -c +${range.start + 1} ${shq(target.remote)} | head -c ${len}` : `cat ${shq(target.remote)}`;
      const p = spawn(adbExe, ['-s', target.serial, 'exec-out', 'sh', '-c', cmd], { cwd, windowsHide: true });
      p.stdout.pipe(res);
      p.stderr.on('data', () => {});
      p.on('error', () => res.destroy());
      res.on('close', () => { try { p.kill(); } catch (e) {} });
    } catch (e) {
      log('[PhoneDrive] ' + e.message);
      try { if (!res.headersSent) send(500, 'Error'); else res.destroy(); } catch (e2) {}
    }
  }

  function start() {
    return new Promise((resolve) => {
      if (server) return resolve(boundPort);
      let tries = 0;
      const tryListen = (pt) => {
        const s = http.createServer(handle);
        s.once('error', (e) => { if (e.code === 'EADDRINUSE' && tries++ < 8) tryListen(pt + 1); else { log('[PhoneDrive] cannot listen: ' + e.message); resolve(0); } });
        s.listen(pt, '127.0.0.1', () => { server = s; boundPort = pt; resolve(pt); });
      };
      tryListen(port);
    });
  }
  function stop() { try { server?.close(); } catch (e) {} server = null; boundPort = 0; }

  return { start, stop, get port() { return boundPort; }, handle, devices };
}

// ---------- Windows mounting (net use) ----------
const run = (file, args, timeout = 20000) => new Promise((resolve) => execFile(file, args, { timeout, windowsHide: true, encoding: 'utf8' }, (err, stdout, stderr) => resolve({ ok: !err, out: `${stdout || ''}${stderr || ''}`.trim() })));
const ps = (script, timeout) => run('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script], timeout);

export function pickDriveLetter(used) {
  for (const l of 'PQRSTUVWXYZ') if (!used.includes(l)) return l;
  return null;
}
export function findMounted(netUseOut, port) {
  // lines like: OK  P:  \\127.0.0.1@3002\DavWWWRoot  Web Client Network
  for (const l of String(netUseOut || '').split(/\r?\n/)) {
    const m = l.match(/([A-Z]):\s+\\\\(?:127\.0\.0\.1|localhost)@(\d+)\\DavWWWRoot/i);
    if (m && +m[2] === port) return m[1].toUpperCase();
  }
  return null;
}

export function createDriveMounter({ getPort, label = 'StreamFusion' }) {
  async function current() {
    if (process.platform !== 'win32' || !getPort()) return null;
    const r = await run('net', ['use']);
    return findMounted(r.out, getPort());
  }
  async function mount() {
    if (process.platform !== 'win32') return { ok: false, error: 'Windows only' };
    const port = getPort();
    if (!port) return { ok: false, error: 'The phone drive server is not running' };
    const have = await current();
    if (have) return { ok: true, drive: have };
    const usedR = await ps('(Get-PSDrive -PSProvider FileSystem).Name -join \',\'');
    const letter = pickDriveLetter(usedR.out.split(',').map(s => s.trim().toUpperCase()));
    if (!letter) return { ok: false, error: 'No free drive letter' };
    // Start the Windows WebDAV client when it is stopped (starting it can need admin; opening a WebDAV path normally starts it by itself).
    await run('net', ['start', 'webclient'], 8000);
    const r = await run('net', ['use', `${letter}:`, `http://127.0.0.1:${port}/`, '/persistent:no'], 30000);
    if (!r.ok) return { ok: false, error: r.out || 'net use failed' };
    // Friendly name + pin to Quick access (best effort: both are cosmetic)
    await ps(`$k='HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\MountPoints2\\##127.0.0.1@${port}#DavWWWRoot'; if(-not (Test-Path $k)){New-Item -Path $k -Force|Out-Null}; New-ItemProperty -Path $k -Name _LabelFromReg -Value '${label}' -Force|Out-Null; try{(New-Object -ComObject shell.application).Namespace('${letter}:\\').Self.InvokeVerb('pintohome')}catch{}`, 15000);
    return { ok: true, drive: letter };
  }
  async function unmount() {
    const have = await current();
    if (!have) return { ok: true };
    await ps(`try{(New-Object -ComObject shell.application).Namespace('${have}:\\').Self.InvokeVerb('unpinfromhome')}catch{}`, 10000);
    const r = await run('net', ['use', `${have}:`, '/delete', '/y']);
    return { ok: r.ok, error: r.ok ? undefined : r.out };
  }
  return { current, mount, unmount };
}
