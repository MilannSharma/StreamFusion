import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { parseDevices, parseLs, resolvePath, parseRange, propEntry, multistatus, findMounted, pickDriveLetter, createPhoneDrive } from './index.js';

test('parseDevices: ready phones only, readable and unique names', () => {
  const out = 'List of devices attached\nABC123 device usb:1 product:x model:I2219 device:y\nDEF456 unauthorized usb:2\nemulator-5554 device\nGHI789 device model:I2219\n';
  const d = parseDevices(out);
  assert.equal(d.length, 2);
  assert.ok(d[0].name.startsWith('I2219 (') && d[0].name !== d[1].name);
  assert.equal(parseDevices('X device model:Pixel_7\n')[0].name, 'Pixel 7');
});

test('parseLs: new and old toybox formats, symlinks, skips . and ..', () => {
  const out = 'drwxrwx--x  2 root sdcard_rw 4096 2024-03-05 12:30 DCIM\n-rw-rw---- 1 root sdcard_rw 1234 2024-03-05 12:31 my photo.jpg\nlrwxrwxrwx 1 root root 8 2024-01-01 00:00 sdcard -> /storage\ndrwx------ 2 root root 4096 2024-01-01 00:00 .\n-rw-r--r-- 1 root root 5 Mar  5 12:30 old.txt';
  const items = parseLs(out);
  assert.deepEqual(items.map(i => i.name), ['DCIM', 'my photo.jpg', 'sdcard', 'old.txt']);
  assert.equal(items[1].size, 1234);
  assert.ok(items[0].isDir && items[2].isDir && !items[1].isDir);
});

test('resolvePath: maps to /sdcard and refuses traversal', () => {
  const devs = [{ serial: 'S1', name: 'I2219' }];
  assert.deepEqual(resolvePath('/', devs), { root: true });
  assert.equal(resolvePath('/I2219/DCIM/a%20b.jpg', devs).remote, '/sdcard/DCIM/a b.jpg');
  assert.equal(resolvePath('/I2219/', devs).remote, '/sdcard');
  assert.equal(resolvePath('/I2219/../x', devs), null);
  assert.equal(resolvePath('/I2219/%2e%2e/x', devs), null);
  assert.equal(resolvePath('/nope/', devs), null);
});

test('parseRange', () => {
  assert.deepEqual(parseRange('bytes=10-', 100), { start: 10, end: 99 });
  assert.deepEqual(parseRange('bytes=0-9', 100), { start: 0, end: 9 });
  assert.deepEqual(parseRange('bytes=-5', 100), { start: 95, end: 99 });
  assert.equal(parseRange('bytes=200-', 100), null);
  assert.equal(parseRange('', 100), null);
});

test('propfind xml escapes names and marks folders', () => {
  const x = multistatus([propEntry('/P/a&b <1>/', { isDir: true }), propEntry('/P/f.txt', { isDir: false, size: 7 })]);
  assert.ok(x.includes('a%26b%20%3C1%3E') && x.includes('<D:collection/>') && x.includes('<D:getcontentlength>7<'));
});

test('findMounted / pickDriveLetter', () => {
  const out = 'OK           P:        \\\\127.0.0.1@3002\\DavWWWRoot     Web Client Network\nOK           Z:        \\\\server\\share   Microsoft Windows Network';
  assert.equal(findMounted(out, 3002), 'P');
  assert.equal(findMounted(out, 3003), null);
  assert.equal(pickDriveLetter(['P', 'Q']), 'R');
});

test('server: lists phones and folders, is read-only, refuses other hosts', async () => {
  const runAdb = async (args) => {
    if (args[0] === 'devices') return { success: true, output: 'List of devices attached\nS1 device model:Phone_A' };
    const cmd = args[args.length - 1];
    if (cmd.startsWith('ls -la')) return { success: true, output: 'drwxrwx--x 2 root root 4096 2024-03-05 12:30 DCIM' };
    if (cmd.startsWith('stat')) return { success: true, output: 'directory|4096|1700000000' };
    return { success: false, output: '' };
  };
  const d = createPhoneDrive({ runAdb, adbExe: 'adb', cwd: '.', port: 39211 });
  const port = await d.start();
  assert.ok(port >= 39211);
  const call = (method, p, headers = {}) => new Promise((resolve, reject) => {
    const r = http.request({ host: '127.0.0.1', port, path: p, method, headers }, (res) => { let b = ''; res.on('data', c => b += c); res.on('end', () => resolve({ code: res.statusCode, body: b })); });
    r.on('error', reject); r.end();
  });
  try {
    const root = await call('PROPFIND', '/', { Depth: '1' });
    assert.equal(root.code, 207); assert.ok(root.body.includes('Phone%20A'));
    const sub = await call('PROPFIND', '/Phone%20A/', { Depth: '1' });
    assert.equal(sub.code, 207); assert.ok(sub.body.includes('DCIM'));
    assert.equal((await call('PUT', '/Phone%20A/x.txt')).code, 403);
    assert.equal((await call('DELETE', '/Phone%20A/')).code, 403);
    assert.equal((await call('PROPFIND', '/Nope/')).code, 404);
    assert.equal((await call('OPTIONS', '/')).code, 200);
    assert.equal((await call('PROPFIND', '/', { Host: 'evil.com' })).code, 403);
  } finally { d.stop(); }
});
