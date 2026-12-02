// API for the phone drive: status + turn on/off. The setting is `phoneDrive` in settings.json (off by default).
import express from 'express';
import fs from 'fs';
import path from 'path';
import { createPhoneDrive, createDriveMounter } from './index.js';

export function createPhoneDriveRouter({ runAdb, adbExe, scrcpyBin, dataDir, port = 3002 }) {
  const drive = createPhoneDrive({ runAdb, adbExe, cwd: scrcpyBin, port, log: (m) => console.warn(m) });
  const mounter = createDriveMounter({ getPort: () => drive.port });
  const settingsFile = path.join(dataDir, 'settings.json');
  const readEnabled = () => { try { return JSON.parse(fs.readFileSync(settingsFile, 'utf8')).phoneDrive === true; } catch (e) { return false; } };
  const router = express.Router();

  router.get('/status', async (req, res) => {
    res.json({ success: true, supported: process.platform === 'win32', enabled: readEnabled(), running: !!drive.port, drive: await mounter.current().catch(() => null) });
  });
  router.post('/enable', async (req, res) => {
    const on = req.body?.enabled === true;
    try {
      const cur = (() => { try { return JSON.parse(fs.readFileSync(settingsFile, 'utf8')); } catch (e) { return {}; } })();
      fs.writeFileSync(settingsFile, JSON.stringify({ ...cur, phoneDrive: on }, null, 2), 'utf8');
    } catch (e) {}
    if (!on) return res.json({ success: true, enabled: false, ...(await mounter.unmount()) });
    await drive.start();
    const r = await mounter.mount();
    res.json({ success: r.ok, enabled: true, drive: r.drive, error: r.error });
  });

  // Start with the app: the server is cheap, the drive is mapped only when the user turned it on.
  router.init = async () => { await drive.start(); if (readEnabled()) await mounter.mount().catch(() => {}); };
  router.shutdown = () => { drive.stop(); };
  return router;
}
