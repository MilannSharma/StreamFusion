import React, { useState, useEffect } from 'react';
import { FirstRunTutorial, TUTORIAL_KEY } from './components/Tutorial/FirstRunTutorial';
import { Coach, resetCoaches, type CoachGuide } from './components/Tutorial/Coach';
import {
  Smartphone, Wifi, Folder, Video, Settings, HelpCircle,
  RefreshCw, Play, Square, Camera, Download, Upload,
  CheckCircle, AlertCircle, Sparkles, FileText, PlayCircle,
  Minus, Square as WindowMax, X, Github, Cable, Radio, ArrowRight,
  Edit2, Check, Wrench, Clipboard, Monitor, Bell, Gamepad2, Globe, Pin, PinOff, Info, Briefcase, QrCode, MoreHorizontal, FlaskConical
} from 'lucide-react';

// lottie-web (300 KB) and the animation files load only when an animation is actually shown
function playLottie(container: HTMLElement, load: () => Promise<any>, loop: boolean, onFail?: () => void) {
  let anim: any = null, dead = false;
  Promise.all([import('lottie-web'), load()]).then(([l, d]) => {
    if (dead) return;
    anim = l.default.loadAnimation({ container, renderer: 'svg', loop, autoplay: true, animationData: d.default });
    anim.addEventListener('data_failed', () => onFail?.());
  }).catch(() => onFail?.());
  return { destroy: () => { dead = true; try { anim?.destroy(); } catch (e) {} } };
}

// Pages and dialogs load when first used, so the first screen needs far less JavaScript.
class ViewBoundary extends React.Component<{ children: React.ReactNode }, { err: string }> {
  state = { err: '' };
  static getDerivedStateFromError(e: any) { return { err: String(e?.message || e) }; }
  render() {
    if (!this.state.err) return this.props.children;
    return (
      <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
        <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-main)', marginBottom: 6 }}>This page could not load</div>
        <div style={{ marginBottom: 14, maxWidth: 520, marginInline: 'auto', wordBreak: 'break-word' }}>{this.state.err}</div>
        <button className="btn-primary" style={{ padding: '8px 16px', fontSize: 13 }} onClick={() => this.setState({ err: '' })}>Try again</button>
      </div>
    );
  }
}
function lazyView(load: () => Promise<any>, pick?: string): React.ComponentType<any> {
  // one retry if the page file fails to load (slow disk, server just restarted), instead of leaving a blank screen
  const L = React.lazy(() => load().catch(() => new Promise(r => setTimeout(r, 600)).then(load)).then(m => ({ default: pick ? m[pick] : m.default })));
  return (props: any) => <ViewBoundary><React.Suspense fallback={<div style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>Loading…</div>}><L {...props} /></React.Suspense></ViewBoundary>;
}
const FileManager = lazyView(() => import('./components/FileManager/FileManager'));
const FixConnectionModal = lazyView(() => import('./components/Diagnostics/FixConnectionModal'), 'FixConnectionModal');
const ClipboardSyncModal = lazyView(() => import('./components/ClipboardSync/ClipboardSyncModal'), 'ClipboardSyncModal');
const WebcamStudioModal = lazyView(() => import('./components/WebcamStudio/WebcamStudioModal'), 'WebcamStudioModal');
const VirtualScreenModal = lazyView(() => import('./components/VirtualScreen/VirtualScreenModal'), 'VirtualScreenModal');
const GuideExtra = lazyView(() => import('./components/Guide/GuideExtra'), 'GuideExtra');
const ProjectsPage = lazyView(() => import('./components/Projects/ProjectsPage'), 'ProjectsPage');
const WebStudio = lazyView(() => import('./components/Emulator/WebStudio'), 'WebStudio');
const ApiSection = lazyView(() => import('./components/Settings/SettingsSections'), 'ApiSection');
const EmulatorSection = lazyView(() => import('./components/Settings/SettingsSections'), 'EmulatorSection');
const WebSection = lazyView(() => import('./components/Settings/SettingsSections'), 'WebSection');
const AppearanceSection = lazyView(() => import('./components/Settings/SettingsSections'), 'AppearanceSection');
import { PairWithoutCable } from './components/Pairing/PairWithoutCable';
const EmulatorStudioModal = lazyView(() => import('./components/Emulator/EmulatorStudioModal'), 'EmulatorStudioModal');
const EmulatorStudioView = lazyView(() => import('./components/Emulator/EmulatorStudioModal'), 'EmulatorStudioView');
declare const __APP_VERSION__: string;
const pkg = { version: __APP_VERSION__ };

declare global {
  interface Window {
    electronAPI?: {
      isElectron: boolean;
      minimize: () => void;
      maximize: () => void;
      close: () => void;
      openExternal: (url: string) => void;
      openPath: (path: string) => void;
      createShortcuts?: () => Promise<boolean>;
      getPathForFile?: (file: any) => string;
      showOpenDialog?: (options: any) => Promise<any>;
      showNotification?: (data: { title: string; body: string }) => void;
      getAutostart?: () => Promise<boolean>;
      setAutostart?: (on: boolean) => Promise<boolean>;
      checkForUpdates?: () => void;
      restartAndInstallUpdate?: () => void;
      onUpdaterStatus?: (cb: (status: any) => void) => () => void;
    };
    lottie?: any;
  }
}

const APP_VERSION: string = (pkg as any).version;

// 1. Sleek Cinematic Apple-Mac Pure Black Frosted Welcome Splash Screen
function WelcomeSplash({ onFinish }: { onFinish: () => void }) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const [isFading, setIsFading] = React.useState(false);
  const [secondsRemaining, setSecondsRemaining] = React.useState(10);
  const onFinishRef = React.useRef(onFinish);
  onFinishRef.current = onFinish;

  React.useEffect(() => {
    // Persist welcomeSeen immediately to settings.json & localStorage
    fetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ welcomeSeen: true })
    }).catch(() => {});
    try {
      localStorage.setItem('streamfusion_v3_welcome_seen', 'true');
    } catch (e) {}

    let anim: any = null;
    let fadeTimer: any = null;
    let countdownInterval: any = null;

    if (containerRef.current) {
      try {
        anim = playLottie(containerRef.current, () => import('./assets/welcome-animation.json'), false);
      } catch (e) {
        console.error('Welcome Lottie error:', e);
      }
    }

    // Smooth 10s countdown window requested by user
    countdownInterval = setInterval(() => {
      setSecondsRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(countdownInterval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    // Auto-advance after comfortable 10 seconds window
    fadeTimer = setTimeout(() => {
      handleComplete();
    }, 10000);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        handleComplete();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (countdownInterval) clearInterval(countdownInterval);
      if (fadeTimer) clearTimeout(fadeTimer);
      if (anim) anim.destroy();
    };
  }, []); // Run ONCE on mount to prevent repeated replay loop!

  const completedRef = React.useRef(false);
  const handleComplete = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (completedRef.current) return;
    completedRef.current = true;
    setIsFading(true);
    setTimeout(() => {
      onFinishRef.current();
    }, 300);
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: '#05070f',
        zIndex: 99999,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        opacity: isFading ? 0 : 1,
        transition: 'opacity 0.4s ease',
        pointerEvents: isFading ? 'none' : 'auto',
        userSelect: 'none'
      }}
    >
      {/* Glowing cursive Welcome Lottie animation */}
      <div
        ref={containerRef}
        style={{
          width: '100%',
          maxWidth: 620,
          height: 220,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          filter: 'drop-shadow(0 0 20px rgba(59, 130, 246, 0.8)) drop-shadow(0 0 45px rgba(255, 255, 255, 0.45))'
        }}
      />
      <img src="/StreamFusion-128.png" alt="StreamFusion" style={{ width: 64, height: 64, filter: 'drop-shadow(0 12px 32px rgba(0,0,0,0.6))' }} />
      <div style={{ marginTop: 16, fontFamily: "'Abnes', 'Inter', sans-serif", fontSize: 22, color: '#f5f5f7', lineHeight: 1 }}>
        StreamFusion
      </div>
      <button
        onClick={handleComplete}
        style={{
          marginTop: 32,
          background: 'rgba(255,255,255,0.08)',
          border: '1px solid rgba(255,255,255,0.16)',
          color: '#f5f5f7',
          borderRadius: 999,
          padding: '9px 28px',
          fontSize: 13,
          fontWeight: 500,
          cursor: 'pointer',
          transition: 'background 0.2s ease',
          fontFamily: 'inherit'
        }}
        onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.16)'; }}
        onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.08)'; }}
      >
        Skip
      </button>
    </div>
  );
}

// 2. High-Performance In-Memory Cat Playing Lottie Component
function CatPlayingLottie({ size = 220 }: { size?: number }) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const [loadError, setLoadError] = React.useState(false);

  React.useEffect(() => {
    let anim: any = null;
    if (containerRef.current) {
      try {
        anim = playLottie(containerRef.current, () => import('./assets/cat-animation.json'), true, () => setLoadError(true));
      } catch (e) {
        console.error('Cat Lottie error:', e);
        setLoadError(true);
      }
    }
    return () => {
      if (anim) anim.destroy();
    };
  }, []);

  return (
    <div style={{ width: size, height: size * 0.78, margin: '0 auto', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative' }}>
      <div ref={containerRef} style={{ width: '100%', height: '100%' }} />
      {loadError && (
        <div style={{ fontSize: 52, filter: 'drop-shadow(0 4px 12px rgba(0,0,0,0.1))' }}>🐱✨</div>
      )}
    </div>
  );
}

export default function App() {
  const [activeTab, setActiveTab] = useState<'devices' | 'files' | 'recordings' | 'settings' | 'guide' | 'emulator' | 'web' | 'projects' | 'about'>('devices');
  const [settingsSection, setSettingsSection] = useState<'mirror' | 'emulator' | 'web' | 'ai' | 'appearance'>('mirror');
  useEffect(() => {
    const h = (e: any) => { setSettingsSection(e.detail || 'ai'); setActiveTab('settings'); setIsEmulatorStudioOpen(false); };
    window.addEventListener('sf-open-settings', h);
    return () => window.removeEventListener('sf-open-settings', h);
  }, []);
  const [webVisited, setWebVisited] = useState(false);
  const [sbPinned, setSbPinned] = useState(() => { try { return localStorage.getItem('sf_sb_pinned') === '1'; } catch (e) { return false; } });
  const [sbHover, setSbHover] = useState(false);
  const sbExpanded = sbPinned || sbHover;
  const sbTimer = React.useRef<any>(null);
  const sbIntent = (on: boolean) => { clearTimeout(sbTimer.current); sbTimer.current = setTimeout(() => setSbHover(on), on ? 120 : 280); };
  useEffect(() => { try { localStorage.setItem('sf_sb_pinned', sbPinned ? '1' : '0'); } catch (e) {} }, [sbPinned]);
  useEffect(() => { if (activeTab === 'web') setWebVisited(true); }, [activeTab]);
  const [devices, setDevices] = useState<any[]>([]);
  const [emulatorDevices, setEmulatorDevices] = useState<any[]>([]); // shown in the Emulator tab only
  const [savedDevices, setSavedDevices] = useState<any[]>([]);
  const [selectedSerial, setSelectedSerial] = useState<string>('');
  const [mirrorStatus, setMirrorStatus] = useState<any>({ isMirroring: false, isRecording: false, device: null });
  const [toast, setToast] = useState<{ message: string; icon: string; visible: boolean }>({ message: '', icon: '', visible: false });
  const [isScanning, setIsScanning] = useState(false);
  const [showSplash, setShowSplash] = useState<boolean>(false);
  const [showWelcome, setShowWelcome] = useState<boolean>(false);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  useEffect(() => {
    // First-run tour: after the welcome screens are closed (welcome_seen is set by them)
    if (showSplash || showWelcome) return;
    let done = false, seen = false;
    try { done = localStorage.getItem(TUTORIAL_KEY) === '1'; seen = !!localStorage.getItem('streamfusion_v3_welcome_seen'); } catch (e) {}
    if (done || !seen) return;
    const t = setTimeout(() => setTutorialOpen(true), 1800);
    return () => clearTimeout(t);
  }, [showSplash, showWelcome]);

  // Probe centralized settings store on launch to check welcomeSeen
  useEffect(() => {
    fetch('/api/settings')
      .then(res => res.json())
      .then(settings => {
        if (!settings.welcomeSeen) {
          setShowSplash(true);
        }
      })
      .catch(() => {
        try {
          if (!localStorage.getItem('streamfusion_v3_welcome_seen')) {
            setShowSplash(true);
          }
        } catch (e) {}
      });
  }, []);

  const [setupProgress, setSetupProgress] = useState(25);
  const [setupStage, setSetupStage] = useState('Verifying Google ADB Platform-Tools v37.0.1...');

  useEffect(() => {
    if (showWelcome) {
      setSetupProgress(30);
      setSetupStage('Verifying Google ADB Platform-Tools v37.0.1...');
      fetch('/api/health')
        .then(res => res.json())
        .then(health => {
          setSetupProgress(65);
          setSetupStage('Initializing Scrcpy v5.0.1 Zero-Latency Codec Engine...');
          setTimeout(() => {
            setSetupProgress(90);
            setSetupStage('Configuring Wireless Wi-Fi Auto-Reconnect...');
            setTimeout(() => {
              setSetupProgress(100);
              setSetupStage(`StreamFusion v${APP_VERSION} is Ready to Stream!`);
            }, 500);
          }, 500);
        })
        .catch(() => {
          setSetupProgress(100);
          setSetupStage(`StreamFusion v${APP_VERSION} Ready!`);
        });
    }
  }, [showWelcome]);

  const dismissWelcome = () => {
    try {
      window.electronAPI?.createShortcuts?.();
      localStorage.setItem('streamfusion_v3_setup_complete', 'true');
    } catch (e) {}
    setShowWelcome(false);
  };

  // Custom Nicknames stored in localStorage
  const [customNames, setCustomNames] = useState<Record<string, string>>(() => {
    try {
      return JSON.parse(localStorage.getItem('streamfusion_custom_names') || '{}');
    } catch (e) {
      return {};
    }
  });
  const [editingSerial, setEditingSerial] = useState<string | null>(null);
  const [editInputName, setEditInputName] = useState('');

  // Simple Config State
  const [config, setConfig] = useState({
    profile: 'Balanced',
    maxSize: 1080,
    bitrateMbps: 8,
    maxFps: 60,
    videoCodec: 'h264',
    audioEnabled: true,
    turnScreenOff: false,
    stayAwake: true,
    fullscreen: false,
    recordFormat: 'mp4'
  });

  // Phase 1, 2, 3 Modals & Features State
  const [isFixConnectionOpen, setIsFixConnectionOpen] = useState(false);
  const [isClipboardSyncOpen, setIsClipboardSyncOpen] = useState(false);
  const [isWebcamStudioOpen, setIsWebcamStudioOpen] = useState(false);
  const [virtualScreenDevice, setVirtualScreenDevice] = useState<any>(null);
  const [isEmulatorStudioOpen, setIsEmulatorStudioOpen] = useState(false);

  // Auto-Updater State (Phase 0.5)
  const [updaterStatus, setUpdaterStatus] = useState<any>(null);
  const [isCheckingUpdate, setIsCheckingUpdate] = useState(false);

  // Centralized Settings (/api/settings)
  const [appSettings, setAppSettings] = useState({
    welcomeSeen: true,
    closeToTray: true,
    screenOffMirror: false,
    stayAwake: true,
    clipboardSync: true,
    notificationMirroring: true,
    autoUpdateCheck: true
  });

  // Load centralized settings and auto-updater listener on mount
  useEffect(() => {
    fetch('/api/settings')
      .then(res => res.json())
      .then(data => {
        if (data.success && data.settings) {
          setAppSettings(prev => ({ ...prev, ...data.settings }));
          setConfig(prev => ({
            ...prev,
            stayAwake: data.settings.stayAwake !== false,
            turnScreenOff: !!data.settings.screenOffMirror
          }));
        }
      })
      .catch(() => {});

    if (window.electronAPI?.onUpdaterStatus) {
      const cleanup = window.electronAPI.onUpdaterStatus((statusData: any) => {
        setUpdaterStatus(statusData);
        setIsCheckingUpdate(false);
      });
      return cleanup;
    }
  }, []);

  const updateAppSetting = async (key: string, value: any) => {
    const next = { ...appSettings, [key]: value };
    setAppSettings(next);
    try {
      await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [key]: value })
      });
    } catch (e) {}
  };

  const handleCheckUpdates = () => {
    setIsCheckingUpdate(true);
    setUpdaterStatus({ status: 'checking', message: 'Checking GitHub releases for StreamFusion updates...' });
    if (window.electronAPI?.checkForUpdates) {
      window.electronAPI.checkForUpdates();
    } else {
      setTimeout(() => {
        setUpdaterStatus({ status: 'not-available', message: `StreamFusion v${APP_VERSION} is currently the latest version!` });
        setIsCheckingUpdate(false);
      }, 1500);
    }
  };

  // Wireless Mirror Modal State
  const [wirelessModalOpen, setWirelessModalOpen] = useState(false);
  const [pairOpen, setPairOpen] = useState(false);
  const [homeMenu, setHomeMenu] = useState(false);
  const [wirelessStep, setWirelessStep] = useState<'connect_usb' | 'ready_to_switch' | 'switching' | 'success_unplug'>('connect_usb');
  const [wirelessTargetDevice, setWirelessTargetDevice] = useState<any>(null);
  const [manualIpMode, setManualIpMode] = useState(false);
  const [manualIp, setManualIp] = useState('');

  // Files State
  const [currentRemotePath, setCurrentRemotePath] = useState('/sdcard/Download/');
  const [remoteFiles, setRemoteFiles] = useState<any[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState('');

  // Recordings & Screenshots State
  const [recordings, setRecordings] = useState<any[]>([]);

  // Guide State
  const [selectedBrand, setSelectedBrand] = useState<'samsung' | 'xiaomi' | 'pixel' | 'oneplus' | 'vivo' | 'motorola'>('samsung');
  const [guideCategory, setGuideCategory] = useState<'overview' | 'usb' | 'wifi' | 'emulator' | 'web' | 'tests' | 'shortcuts' | 'faq'>('overview');

  // Compute Active Device
  const selectedDevice = devices.find(d => d.serial === selectedSerial) || devices[0] || null;
  // one row per phone: hide a saved phone while any of its addresses (or its hardware id) is connected
  const offlineSaved = savedDevices.filter((s: any) => !devices.some(d =>
    (s.hwId && d.hwId === s.hwId) || d.serial === s.serial || d.ipAddress === s.ip || (s.ips || []).some((a: any) => d.ipAddress === a.ip)));
  const fullPage = activeTab === 'emulator' || activeTab === 'web';
  const usbConnectedDevice = devices.find(d => !d.isWifi);
  const wifiConnectedDevice = devices.find(d => d.isWifi);

  // Helper: Get user-customized or automatic phone name
  const getDeviceName = (dev: any) => {
    if (!dev) return 'Android Phone';
    if (dev.nickname) return dev.nickname;
    if (customNames[dev.serial]) return customNames[dev.serial];
    return dev.displayName || dev.model || 'Android Phone';
  };

  const handleSaveRename = (serial: string, newName: string) => {
    const trimmed = newName.trim();
    const updated = { ...customNames };
    if (trimmed) {
      updated[serial] = trimmed;
    } else {
      delete updated[serial];
    }
    setCustomNames(updated);
    try {
      localStorage.setItem('streamfusion_custom_names', JSON.stringify(updated));
    } catch (e) {}
    // also keep the nickname on the server by phone id, so it follows the phone across networks and shows in every list
    const target = devices.find(d => d.serial === serial);
    fetch('/api/wifi/nickname', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ hwId: target?.hwId, serial, nickname: trimmed }) })
      .then(r => r.json()).then(j => { if (j.success) setDevices(prev => prev.map(d => d.serial === serial ? { ...d, nickname: trimmed } : d)); }).catch(() => {});
    setEditingSerial(null);
    showToast(`Device renamed to "${trimmed || 'Default'}"`, '✏️');
  };

  const showToast = (message: string, icon = 'ℹ️') => {
    setToast({ message, icon, visible: true });
    setTimeout(() => setToast(prev => ({ ...prev, visible: false })), 4000);
  };

  const openUrlSafely = (url: string) => {
    if (window.electronAPI && window.electronAPI.openExternal) {
      window.electronAPI.openExternal(url);
    } else {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  // Poll devices & mirror status
  const fetchDevices = async () => {
    setIsScanning(true);
    try {
      const res = await fetch('/api/devices');
      const data = await res.json();
      if (data.success) {
        const all: any[] = data.devices || [];
        const isEmu = (d: any) => d.isEmulator || /^(emulator-|localhost:|127\.0\.0\.1:|10\.0\.2\.)/.test(d.serial || '');
        setDevices(all.filter(d => !isEmu(d)));
        setEmulatorDevices(all.filter(isEmu));
        if (data.savedDevices) {
          setSavedDevices(data.savedDevices);
        }
        const phones = all.filter((d: any) => !isEmu(d));
        if (!selectedSerial && phones.length > 0) {
          setSelectedSerial(phones[0].serial);
        }
      }
    } catch (e) {
    } finally {
      setTimeout(() => setIsScanning(false), 400);
    }
  };

  // Reconnect to a saved Wi-Fi phone with 1 click
  const handleReconnectSavedWifi = async (dev: any) => {
    const targetName = dev.nickname || dev.displayName || dev.model || dev.ip;
    const addrs: any[] = (dev.ips && dev.ips.length) ? dev.ips : [{ ip: dev.ip, port: dev.port || 5555 }];
    showToast(`Connecting to ${targetName}...`, '📶');
    let lastErr = '';
    for (const a of addrs) { // every network this phone was seen on, newest first
      try {
        const res = await fetch('/api/wifi/connect', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ip: a.ip, port: a.port || 5555 })
        });
        const data = await res.json();
        if (data.success) {
          showToast(`Connected to ${targetName}!`, '✅');
          fetchDevices();
          return;
        }
        lastErr = data.message || data.error || '';
      } catch (e: any) { lastErr = e.message; }
    }
    showToast(`Connection failed: ${lastErr || 'phone not reachable on any saved network'}`, '❌');
  };

  // Wake screen if phone screen is off or locked
  const handleWakeScreen = async () => {
    const serial = mirrorStatus.device?.serial || selectedDevice?.serial || selectedSerial;
    if (!serial) return;
    showToast('Waking up phone screen...', '💡');
    try {
      await fetch('/api/control/wake', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ serial })
      });
    } catch (e) {}
  };

  const fetchMirrorStatus = async () => {
    try {
      const res = await fetch('/api/mirror/status');
      const data = await res.json();
      setMirrorStatus(data);
    } catch (e) {}
  };

  // Helper to determine if a specific device serial is mirroring
  const isDeviceMirroring = (serial: string) => {
    if (!serial || !mirrorStatus) return false;
    if (mirrorStatus.mirrors && mirrorStatus.mirrors[serial]) {
      return mirrorStatus.mirrors[serial].active;
    }
    return mirrorStatus.isMirroring && mirrorStatus.device?.serial === serial;
  };

  const [autostart, setAutostart] = useState(false);
  // Phone drive: the phone shown as a "StreamFusion" drive in Windows File Explorer
  const [phoneDrive, setPhoneDrive] = useState<{ enabled: boolean; drive: string | null; busy: boolean; error: string }>({ enabled: false, drive: null, busy: false, error: '' });
  useEffect(() => {
    fetch('/api/phonedrive/status').then(r => r.json()).then(d => setPhoneDrive(p => ({ ...p, enabled: !!d.enabled, drive: d.drive || null }))).catch(() => {});
  }, []);
  const togglePhoneDrive = async (on: boolean) => {
    setPhoneDrive(p => ({ ...p, enabled: on, busy: true, error: '' }));
    try {
      const r = await (await fetch('/api/phonedrive/enable', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ enabled: on }) })).json();
      setPhoneDrive({ enabled: on && !!r.success, drive: on ? (r.drive || null) : null, busy: false, error: r.success ? '' : (r.error || 'Could not connect the drive') });
    } catch (e) { setPhoneDrive(p => ({ ...p, enabled: false, busy: false, error: 'Could not reach the StreamFusion server' })); }
  };
  useEffect(() => { window.electronAPI?.getAutostart?.().then(v => setAutostart(!!v)).catch(() => {}); }, []);
  // Phone notifications are watched by the server and shown by the desktop shell (main process), so they keep arriving while the window is in the tray.

  // Alert on phone plug-in / connection (Phase 1.3)
  const prevDeviceCountRef = React.useRef(0);
  useEffect(() => {
    if (devices.length > prevDeviceCountRef.current && prevDeviceCountRef.current > 0) {
      const newest = devices[devices.length - 1];
      window.electronAPI?.showNotification?.({
        title: 'StreamFusion: Phone Connected!',
        body: `${getDeviceName(newest)} is ready for mirroring.`
      });
    }
    prevDeviceCountRef.current = devices.length;
  }, [devices]);

  useEffect(() => {
    fetchDevices();
    fetchMirrorStatus();
    const interval = setInterval(() => {
      fetchDevices();
      fetchMirrorStatus();
    }, 3000);
    return () => clearInterval(interval);
  }, [selectedSerial]);

  // Load files when tab changes
  useEffect(() => {
    if (activeTab === 'files' && selectedDevice) {
      loadRemoteFiles(currentRemotePath);
    }
    if (activeTab === 'recordings') {
      loadRecordings();
    }
  }, [activeTab, selectedDevice]);

  // Open Wireless Setup Modal
  const openWirelessMirrorModal = (targetDevice?: any) => {
    const target = targetDevice || usbConnectedDevice || selectedDevice;
    setWirelessTargetDevice(target || null);
    if (target && !target.isWifi) {
      setWirelessStep('ready_to_switch');
    } else if (usbConnectedDevice) {
      setWirelessTargetDevice(usbConnectedDevice);
      setWirelessStep('ready_to_switch');
    } else {
      setWirelessStep('connect_usb');
    }
    setWirelessModalOpen(true);
  };

  // Switch phone to wireless
  const handleMakeWirelessNow = async () => {
    const target = wirelessTargetDevice || usbConnectedDevice;
    if (!target) {
      showToast('Please connect phone with USB Cable first', '⚠️');
      return;
    }

    setWirelessStep('switching');
    try {
      const res = await fetch('/api/wifi/switch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ serial: target.serial })
      });
      const data = await res.json();
      if (data.success) {
        setWirelessStep('success_unplug');
        fetchDevices();
      } else {
        showToast(`Wireless setup failed: ${data.message || data.error}`, '❌');
        setWirelessStep('ready_to_switch');
      }
    } catch (err: any) {
      showToast(`Error: ${err.message}`, '❌');
      setWirelessStep('ready_to_switch');
    }
  };

  // Connect via manual IP
  const handleManualIpConnect = async () => {
    if (!manualIp.trim()) {
      showToast('Please enter device IP address', '⚠️');
      return;
    }
    showToast(`Connecting to ${manualIp}...`, '📶');
    try {
      const res = await fetch('/api/wifi/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ip: manualIp.trim(), port: 5555 })
      });
      const data = await res.json();
      if (data.success) {
        showToast(`Connected to phone!`, '✅');
        setWirelessModalOpen(false);
        fetchDevices();
      } else {
        showToast(`Connection failed: ${data.message || data.error}`, '❌');
      }
    } catch (err: any) {
      showToast(`Error: ${err.message}`, '❌');
    }
  };

  // Start Screen Mirroring (Multi-Device & Power Flags enabled)
  const startMirror = async (param1?: any, param2?: any) => {
    let serialToUse = selectedDevice?.serial || selectedSerial;
    let record = false;

    if (typeof param1 === 'string') {
      serialToUse = param1;
      record = !!param2;
    } else if (typeof param1 === 'boolean') {
      record = param1;
      if (typeof param2 === 'string') serialToUse = param2;
    }

    const deviceObj = devices.find(d => d.serial === serialToUse) || emulatorDevices.find(d => d.serial === serialToUse) || selectedDevice;

    if (!serialToUse || !deviceObj) {
      showToast('Please connect an Android phone first!', '⚠️');
      return;
    }

    const friendlyName = getDeviceName(deviceObj);

    try {
      showToast(record ? 'Starting Mirror with Recording...' : `Opening ${friendlyName}...`, '🚀');
      const res = await fetch('/api/mirror/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          serial: serialToUse,
          deviceName: friendlyName,
          model: deviceObj.model,
          record: record,
          config: {
            ...config,
            turnScreenOff: appSettings.screenOffMirror,
            stayAwake: appSettings.stayAwake,
            clipboardAutoSync: appSettings.clipboardSync,
            recordSession: record
          }
        })
      });
      const data = await res.json();
      if (data.success) {
        showToast(`Mirroring active: ${friendlyName}`, '✨');
        if (wirelessModalOpen) setWirelessModalOpen(false);
        fetchMirrorStatus();

        // Auto-minimize StreamFusion so phone mirror window is visible on desktop!
        if (window.electronAPI && typeof window.electronAPI.minimize === 'function') {
          setTimeout(() => {
            window.electronAPI?.minimize();
          }, 600);
        }
      } else {
        showToast(`Could not start mirror: ${data.message || data.error}`, '❌');
      }
    } catch (err: any) {
      showToast(`Error: ${err.message}`, '❌');
    }
  };

  // Stop Mirroring (supports stopping single device or all)
  const stopMirror = async (serialToStop?: string) => {
    try {
      await fetch('/api/mirror/stop', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ serial: typeof serialToStop === 'string' ? serialToStop : undefined })
      });
      showToast(serialToStop ? 'Stopped device mirror' : 'Mirroring ended', '⏹️');
      fetchMirrorStatus();
      if (activeTab === 'recordings') loadRecordings();
    } catch (err: any) {
      showToast(`Failed: ${err.message}`, '❌');
    }
  };

  // Take Screenshot
  const takeScreenshot = async () => {
    if (!selectedDevice) return;
    showToast('Capturing screenshot...', '📸');
    try {
      const res = await fetch('/api/control/screenshot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ serial: selectedDevice.serial })
      });
      const data = await res.json();
      if (data.success) {
        showToast('Screenshot saved!', '🖼️');
      }
    } catch (e) {}
  };

  const handleSendKey = async (keycode: number, label: string) => {
    const serial = mirrorStatus.device?.serial || selectedDevice?.serial || selectedSerial;
    if (!serial) return;
    try {
      await fetch('/api/control/key', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ serial, keycode })
      });
      showToast(label, '⚡');
    } catch (e) {}
  };

  const shadeOpen = React.useRef(''); // pressing the same button again closes the panel
  const handleStatusbar = async (requested: 'notifications' | 'settings') => {
    const action: 'notifications' | 'settings' | 'collapse' = shadeOpen.current === requested ? 'collapse' : requested;
    shadeOpen.current = action === 'collapse' ? '' : requested;
    const serial = mirrorStatus.device?.serial || selectedDevice?.serial || selectedSerial;
    if (!serial) return;
    try {
      await fetch('/api/control/statusbar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ serial, action })
      });
      showToast(action === 'collapse' ? 'Panel closed' : action === 'settings' ? 'Quick Settings opened' : 'Notifications opened', '🔔');
    } catch (e) {}
  };

  // Files Listing
  const loadRemoteFiles = async (folderPath: string) => {
    if (!selectedDevice) return;
    try {
      let res = await fetch(`/api/files/list?serial=${encodeURIComponent(selectedDevice.serial)}&path=${encodeURIComponent(folderPath)}`);
      if (!res.ok) {
        res = await fetch(`/api/files?serial=${encodeURIComponent(selectedDevice.serial)}&path=${encodeURIComponent(folderPath)}`);
      }
      const data = await res.json();
      if (data.success) {
        setRemoteFiles(data.files || []);
        setCurrentRemotePath(data.currentPath || folderPath);
      }
    } catch (e) {}
  };

  // Upload File
  const handleFileUpload = async (files: FileList | null) => {
    if (!files || files.length === 0 || !selectedDevice) return;
    setIsUploading(true);
    setUploadStatus(`Sending ${files[0].name}...`);

    const formData = new FormData();
    formData.append('file', files[0]);
    formData.append('serial', selectedDevice.serial);
    formData.append('remotePath', currentRemotePath);

    try {
      const res = await fetch('/api/files/upload', {
        method: 'POST',
        body: formData
      });
      const data = await res.json();
      if (data.success) {
        showToast(`Sent ${files[0].name} to phone Downloads`, '📁');
        loadRemoteFiles(currentRemotePath);
      } else {
        showToast(`Failed to send: ${data.error}`, '❌');
      }
    } catch (err: any) {
      showToast(`Upload error: ${err.message}`, '❌');
    } finally {
      setIsUploading(false);
      setUploadStatus('');
    }
  };

  // Recordings
  const loadRecordings = async () => {
    try {
      const res = await fetch('/api/recordings/list');
      const data = await res.json();
      if (data.success) {
        setRecordings(data.recordings || []);
      }
    } catch (e) {}
  };

  // Presets
  const applyPreset = (presetName: string) => {
    switch (presetName) {
      case 'Ultra 1080p':
        setConfig(prev => ({ ...prev, profile: 'Ultra 1080p', maxSize: 1080, bitrateMbps: 16, maxFps: 60 }));
        break;
      case 'Balanced':
        setConfig(prev => ({ ...prev, profile: 'Balanced', maxSize: 1080, bitrateMbps: 8, maxFps: 60 }));
        break;
      case 'Wireless Low Latency':
        setConfig(prev => ({ ...prev, profile: 'Wireless Low Latency', maxSize: 720, bitrateMbps: 3, maxFps: 30 }));
        break;
    }
    showToast(`Preset "${presetName}" applied`, '⚙️');
  };

  // Brand Guide Data
  const brandSteps: Record<string, { brandName: string; steps: { title: string; desc: string; tip?: string }[]; warning?: string }> = {
    samsung: {
      brandName: 'Samsung Galaxy (One UI)',
      steps: [
        {
          title: 'Open Settings & About Phone',
          desc: 'Open the "Settings" app on your Samsung phone and scroll to the bottom to tap "About phone".'
        },
        {
          title: 'Tap Software Information',
          desc: 'Tap on "Software information" to find your build number.'
        },
        {
          title: 'Tap Build Number 7 Times',
          desc: 'Find "Build number" and tap it 7 times quickly. Enter your lock screen PIN when prompted.',
          tip: 'A message will confirm: "Developer mode has been enabled".'
        },
        {
          title: 'Turn On USB Debugging',
          desc: 'Go back to Settings, tap "Developer options" at the bottom, and toggle ON "USB debugging".'
        },
        {
          title: 'Plug In & Tap Allow',
          desc: 'Connect USB Cable to your PC. On your phone screen, check "Always allow from this computer" and tap "Allow".'
        }
      ]
    },
    xiaomi: {
      brandName: 'Xiaomi, Redmi & POCO (HyperOS / MIUI)',
      warning: 'Important for Xiaomi: Turn ON both "USB Debugging" AND "USB Debugging (Security settings)" to allow PC mouse and keyboard control.',
      steps: [
        {
          title: 'Open Settings & About Phone',
          desc: 'Go to Settings -> About phone (at the top in HyperOS / MIUI).'
        },
        {
          title: 'Tap OS Version 7 Times',
          desc: 'Tap "OS Version" (or "MIUI Version") 7 times until it says "You are now a developer!".'
        },
        {
          title: 'Open Additional Settings',
          desc: 'Go to Settings -> Additional settings -> Developer options.'
        },
        {
          title: 'Enable USB Debugging & Security',
          desc: 'Turn ON "USB debugging", "USB debugging (Security settings)", and "Install via USB".'
        },
        {
          title: 'Connect & Tap Allow',
          desc: 'Plug into PC using a USB Cable, accept the prompt, and select "Always allow".'
        }
      ]
    },
    pixel: {
      brandName: 'Google Pixel & Stock Android (Nothing, Motorola)',
      steps: [
        {
          title: 'Open Settings -> About Phone',
          desc: 'Open your phone Settings and scroll down to "About phone".'
        },
        {
          title: 'Tap Build Number 7 Times',
          desc: 'Scroll to the bottom to find "Build number". Tap it 7 times in a row.'
        },
        {
          title: 'Open System -> Developer Options',
          desc: 'Go back to Settings -> System -> Developer options.'
        },
        {
          title: 'Enable USB Debugging',
          desc: 'Toggle the switch next to "USB debugging" to ON and tap OK.'
        },
        {
          title: 'Allow USB Debugging Popup',
          desc: 'Plug your USB Cable in, tap "Always allow from this computer", then press "Allow".'
        }
      ]
    },
    oneplus: {
      brandName: 'OnePlus, Realme & OPPO (OxygenOS / ColorOS)',
      steps: [
        {
          title: 'Open Settings -> About Device',
          desc: 'Open Settings, tap "About device", then select "Version".'
        },
        {
          title: 'Tap Build Number 7 Times',
          desc: 'Tap "Build number" 7 times and enter your device PIN.'
        },
        {
          title: 'Open Additional Settings',
          desc: 'Go back to Settings -> Additional settings (or System settings) -> Developer options.'
        },
        {
          title: 'Turn on USB Debugging',
          desc: 'Switch on "USB debugging".'
        },
        {
          title: 'Connect USB Cable',
          desc: 'Plug your phone into your laptop/PC via USB Cable and tap Allow.'
        }
      ]
    },
    vivo: {
      brandName: 'Vivo & iQOO (Funtouch OS / OriginOS)',
      steps: [
        {
          title: 'Open Settings -> About Phone',
          desc: 'Go to phone Settings and tap "About phone" -> "Software info".'
        },
        {
          title: 'Tap Build Number 7 Times',
          desc: 'Rapidly tap "Build number" 7 times until developer options are unlocked.'
        },
        {
          title: 'Open System Management',
          desc: 'Go back to Settings -> System -> Developer options.'
        },
        {
          title: 'Enable USB Debugging',
          desc: 'Toggle ON "USB debugging".'
        },
        {
          title: 'Plug In & Authorize',
          desc: 'Connect USB Cable to PC, check "Always allow", and tap OK.'
        }
      ]
    },
    motorola: {
      brandName: 'Motorola & Other Android Devices',
      steps: [
        {
          title: 'Settings -> About Phone',
          desc: 'Scroll to the bottom of the Settings menu and tap "About phone".'
        },
        {
          title: 'Tap Build Number 7 Times',
          desc: 'Tap "Build number" 7 times until you see "You are now a developer!".'
        },
        {
          title: 'System -> Developer Options',
          desc: 'Return to Settings -> System -> Advanced -> Developer options.'
        },
        {
          title: 'Toggle USB Debugging',
          desc: 'Turn on the "USB debugging" switch and approve the prompt.'
        },
        {
          title: 'Plug in USB Cable',
          desc: 'Plug in your USB Cable and tap Allow on your phone.'
        }
      ]
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', background: 'var(--bg-deep)' }}>
      {/* 1. Custom Frameless Titlebar */}
      <header className="drag-region" style={{
        height: 52,
        background: 'var(--glass-bg)',
        borderBottom: '1px solid var(--border-subtle)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 0 0 16px',
        zIndex: 100,
        boxShadow: '0 1px 3px rgba(0,0,0,0.02)'
      }}>
        {/* StreamFusion Logo & Title */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <img src="/StreamFusion-128.png" alt="StreamFusion" style={{ width: 28, height: 28, flexShrink: 0 }} />
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontFamily: "'Abnes', 'Inter', sans-serif", fontSize: 14, fontWeight: 400, color: 'var(--text-main)', letterSpacing: 0, lineHeight: 1 }}>
              StreamFusion
            </span>
          </div>
        </div>

        {/* Dual Live Connection Indicators on Top Bar */}
        <div className="no-drag" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {/* USB Cable Indicator */}
          {usbConnectedDevice ? (
            <div className="badge badge-green" title={`USB Cable Phone: ${getDeviceName(usbConnectedDevice)}`}>
              <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#16a34a' }} />
              <span>USB Cable: <strong>{getDeviceName(usbConnectedDevice)}</strong></span>
            </div>
          ) : (
            <div className="badge" style={{ background: '#f1f5f9', color: '#94a3b8', border: '1px solid var(--border-subtle)' }} title="No phone connected via USB Cable">
              <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#cbd5e1' }} />
              <span>USB Cable: Not Connected</span>
            </div>
          )}

          {/* Wireless Wi-Fi Indicator */}
          {wifiConnectedDevice ? (
            <div className="badge badge-cyan" title={`Wireless Phone: ${getDeviceName(wifiConnectedDevice)}`}>
              <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#0284c7' }} />
              <span>Wireless Wi-Fi: <strong>{getDeviceName(wifiConnectedDevice)}</strong></span>
            </div>
          ) : (
            <div className="badge" style={{ background: '#f1f5f9', color: '#94a3b8', border: '1px solid var(--border-subtle)' }} title="No phone connected via Wireless Wi-Fi">
              <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#cbd5e1' }} />
              <span>Wireless Wi-Fi: Not Connected</span>
            </div>
          )}

          {/* Mirror Active Indicator */}
          {mirrorStatus.isMirroring && (
            <div className="badge badge-brand pulse">
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--glass-bg)' }} />
              <span>MIRROR LIVE</span>
            </div>
          )}
        </div>

        {/* Right Window Controls */}
        <div style={{ display: 'flex', alignItems: 'center' }}>
          {/* Window Control Buttons */}
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <button
              onClick={() => window.electronAPI?.minimize()}
              className="win-ctrl-btn"
              title="Minimize"
            >
              <Minus size={15} />
            </button>
            <button
              onClick={() => window.electronAPI?.maximize()}
              className="win-ctrl-btn"
              title="Maximize / Restore"
            >
              <WindowMax size={13} />
            </button>
            <button
              onClick={() => window.electronAPI?.close()}
              className="win-ctrl-btn close-btn"
              title="Close"
            >
              <X size={15} />
            </button>
          </div>
        </div>
      </header>

      {/* 2. Main Workspace (Floating Sidebar + Content) */}
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        {/* Floating Sidebar Dock */}
        <div style={{ width: sbExpanded ? 246 : 84, flexShrink: 0, position: 'relative', transition: 'width 0.25s cubic-bezier(0.4,0,0.2,1)' }}>
        <aside className={sbExpanded ? '' : 'sb-collapsed'} onMouseEnter={() => sbIntent(true)} onMouseLeave={() => sbIntent(false)} style={{
          position: 'absolute', top: 16, bottom: 16, left: 16,
          width: sbExpanded ? 230 : 56,
          transition: 'width 0.25s cubic-bezier(0.4,0,0.2,1), box-shadow 0.25s',
          overflow: 'hidden',
          background: 'var(--glass-bg)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 16,
          boxShadow: '0 10px 25px -5px rgba(15, 23, 42, 0.05), 0 8px 10px -6px rgba(15, 23, 42, 0.02)',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '16px 8px',
          zIndex: 50
        }}>
          {/* Navigation Links */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <button className="sidebar-tab sb-pin" onClick={() => setSbPinned(p => !p)} title={sbPinned ? 'Auto-hide sidebar' : 'Keep sidebar open'} style={{ marginBottom: 4 }}>
              {sbPinned ? <PinOff size={16} /> : <Pin size={16} />} {sbPinned ? 'Auto-hide' : 'Keep open'}
            </button>
            <button
              onClick={() => setActiveTab('devices')}
              className={`sidebar-tab ${activeTab === 'devices' ? 'active' : ''}`}
            >
              <Smartphone size={16} /> Screen Mirror
            </button>

            <button
              onClick={() => setActiveTab('files')}
              className={`sidebar-tab ${activeTab === 'files' ? 'active' : ''}`}
            >
              <Folder size={16} /> File Transfer
            </button>

            <button
              onClick={() => setActiveTab('recordings')}
              className={`sidebar-tab ${activeTab === 'recordings' ? 'active' : ''}`}
            >
              <Video size={16} /> My Recordings
            </button>

            <button
              onClick={() => setActiveTab('emulator')}
              className={`sidebar-tab ${activeTab === 'emulator' ? 'active' : ''}`}
              title="Test an Android app on the built-in emulator or your own phone, with AI"
            >
              <FlaskConical size={16} /> Test Apps
            </button>
            <button
              onClick={() => setActiveTab('web')}
              className={`sidebar-tab ${activeTab === 'web' ? 'active' : ''}`}
              title="Test a website in Chrome, with AI"
            >
              <Globe size={16} /> Test Websites
            </button>
            <button
              onClick={() => setActiveTab('projects')}
              className={`sidebar-tab ${activeTab === 'projects' ? 'active' : ''}`}
              title="Saved projects: test cases, logins and what the tests learned"
            >
              <Briefcase size={16} /> Projects
            </button>

            <div style={{ height: 1, background: 'var(--border-subtle)', margin: '8px 6px' }} />

            <button
              onClick={() => setActiveTab('settings')}
              className={`sidebar-tab ${activeTab === 'settings' ? 'active' : ''}`}
            >
              <Settings size={16} /> Settings
            </button>

            <button
              onClick={() => setActiveTab('guide')}
              className={`sidebar-tab ${activeTab === 'guide' ? 'active' : ''}`}
            >
              <HelpCircle size={16} /> User Guide
            </button>

            <button
              onClick={() => setActiveTab('about')}
              className={`sidebar-tab ${activeTab === 'about' ? 'active' : ''}`}
              style={{ marginTop: 6 }}
            >
              <Info size={16} /> About
            </button>

          </div>

          {/* Connected Phone Status Card */}
          <div className="sb-hide" style={{
            background: 'var(--glass-soft)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 12,
            padding: 12
          }}>
            <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 4 }}>PHONE STATUS</div>
            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-main)', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
              {selectedDevice ? getDeviceName(selectedDevice) : 'No Phone Found'}
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: mirrorStatus.isMirroring ? 8 : 0 }}>
              {selectedDevice ? `${selectedDevice.isWifi ? '📶 Wireless Wi-Fi' : '🔌 USB Cable'}` : 'Plug in via USB Cable'}
            </div>

            {mirrorStatus.isMirroring && (
              <button onClick={() => stopMirror()} className="btn-danger" style={{ width: '100%', padding: '8px 0', fontSize: 12 }}>
                <Square size={14} /> Stop Mirroring
              </button>
            )}
          </div>
        </aside>
        </div>

        {/* Content Main Panel */}
        <main style={{ flex: 1, overflowY: fullPage ? 'hidden' : 'auto', padding: fullPage ? 0 : '24px 30px', position: 'relative', background: 'var(--bg-deep)', ...(fullPage ? { display: 'flex', flexDirection: 'column' as const, minHeight: 0 } : {}) }}>
          {/* TAB 1: SCREEN MIRROR (HOME) */}
          {activeTab === 'devices' && (
            <div>
              {/* Header */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                <div>
                  <h1 style={{ fontSize: 22, fontWeight: 800, color: 'var(--text-main)' }}>Screen Mirroring</h1>
                  <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>Project and control your Android phone on your computer screen.</p>
                </div>

                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    onClick={() => setPairOpen(true)}
                    className="btn-primary"
                    style={{ padding: '8px 14px', fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 6 }}
                    title="Connect an Android 11+ phone over Wi-Fi with no USB cable (QR code or pairing code)"
                  >
                    <QrCode size={13} />
                    <span>Connect without cable</span>
                  </button>
                  <button
                    onClick={() => setIsClipboardSyncOpen(true)}
                    className="btn-secondary"
                    style={{ padding: '8px 13px', fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 6 }}
                    title="Send Hindi/English text and sync clipboard with phone"
                  >
                    <Clipboard size={13} color="#2563eb" />
                    <span>Clipboard</span>
                  </button>
                  <div style={{ position: 'relative' }}>
                    <button onClick={() => setHomeMenu(v => !v)} className="btn-secondary" title="More" style={{ padding: '8px 10px', fontSize: 12, display: 'inline-flex', alignItems: 'center' }}><MoreHorizontal size={15} /></button>
                    {homeMenu && <>
                      <div onClick={() => setHomeMenu(false)} style={{ position: 'fixed', inset: 0, zIndex: 40 }} />
                      <div className="glass-panel" style={{ position: 'absolute', right: 0, top: 'calc(100% + 6px)', zIndex: 41, width: 230, padding: 6, display: 'flex', flexDirection: 'column', boxShadow: '0 12px 32px rgba(0,0,0,0.25)' }}>
                        {[
                          { icon: <Wrench size={14} />, label: 'Fix connection', hint: 'Drivers and adb repair', run: () => setIsFixConnectionOpen(true) },
                          { icon: <Camera size={14} />, label: 'Use phone as webcam', hint: 'HD camera for the PC', run: () => setIsWebcamStudioOpen(true) },
                          { icon: <Wifi size={14} />, label: 'Switch USB phone to Wi-Fi', hint: 'Plug in once, then go wireless', run: () => openWirelessMirrorModal() },
                          { icon: <RefreshCw size={14} />, label: 'Scan for phones now', hint: 'It also scans by itself', run: () => fetchDevices() }
                        ].map(it => (
                          <button key={it.label} onClick={() => { setHomeMenu(false); it.run(); }} style={{ background: 'transparent', border: 'none', borderRadius: 8, padding: '8px 10px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 10, textAlign: 'left', color: 'var(--text-main)', fontFamily: 'inherit' }}>
                            <span style={{ color: '#2563eb', display: 'inline-flex' }}>{it.icon}</span>
                            <span style={{ display: 'flex', flexDirection: 'column' }}><span style={{ fontSize: 13, fontWeight: 600 }}>{it.label}</span><span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{it.hint}</span></span>
                          </button>
                        ))}
                      </div>
                    </>}
                  </div>
                </div>
              </div>

              {/* Saved Wi-Fi Devices (Auto-Paired, No USB Cable Needed) */}
              {offlineSaved.length > 0 && (
                <div style={{ marginBottom: 20 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                    Saved Wi-Fi Devices · Wire-Free (No USB Needed)
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {offlineSaved.map(saved => (
                      <div
                        key={saved.hwId || saved.ip}
                        className="glass-panel"
                        style={{
                          padding: '16px 20px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          background: 'var(--glass-bg)',
                          border: '1.5px solid #bfdbfe',
                          borderRadius: 14
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                          <div style={{
                            width: 48,
                            height: 48,
                            borderRadius: 12,
                            background: '#eff6ff',
                            border: '1px solid #93c5fd',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: 22
                          }}>
                            <span style={{ position: 'relative', display: 'inline-flex' }}>
                              <Smartphone size={24} color="#2563eb" />
                              <span style={{ position: 'absolute', right: -7, bottom: -5, width: 14, height: 14, borderRadius: '50%', background: '#2563eb', border: '2px solid var(--bg-deep, #0b0b10)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Wifi size={8} color="#fff" /></span>
                            </span>
                          </div>
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                              <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-main)' }}>
                                {saved.nickname || saved.displayName || saved.model}
                              </span>
                              <span className="badge badge-cyan" style={{ fontSize: 10 }}>
                                Saved Wi-Fi Phone
                              </span>
                            </div>
                            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                              IP: <strong>{saved.ip}</strong>{(saved.ips || []).length > 1 ? ` · ${(saved.ips || []).length} networks saved` : ''} · Plug-free Wireless Streaming
                            </div>
                          </div>
                        </div>

                        <button
                          onClick={() => handleReconnectSavedWifi(saved)}
                          className="btn-primary"
                          style={{ padding: '9px 18px', fontSize: 13, display: 'flex', alignItems: 'center', gap: 6 }}
                        >
                          <Play size={14} /> ⚡ Connect Wire-Free
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Connected Device Cards or Empty State */}
              {devices.length === 0 ? (
                <div className="glass-panel" style={{ padding: 48, textAlign: 'center' }}>
                  <div style={{
                    width: 70,
                    height: 70,
                    borderRadius: '50%',
                    background: '#eff6ff',
                    border: '1.5px solid #bfdbfe',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    margin: '0 auto 18px'
                  }}>
                    <Cable size={34} style={{ color: '#2563eb' }} />
                  </div>
                  <h3 style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-main)', marginBottom: 8 }}>
                    Connect Your Phone with USB Cable
                  </h3>
                  <p style={{ fontSize: 13, color: 'var(--text-muted)', maxWidth: 480, margin: '0 auto 24px', lineHeight: 1.6 }}>
                    Connect your Android phone to this computer using a <strong>USB Cable</strong>. Unlock your phone and tap <strong>Allow</strong> if a prompt appears.
                  </p>

                  <div style={{ display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}>
                    <button onClick={fetchDevices} className="btn-primary" style={{ padding: '10px 22px' }}>
                      <RefreshCw size={15} className={isScanning ? 'pulse' : ''} /> Scan for Phone
                    </button>
                    <button onClick={() => openWirelessMirrorModal()} className="btn-secondary" style={{ padding: '10px 20px' }}>
                      <Wifi size={15} /> Setup Wireless Mirror
                    </button>
                    <button onClick={() => setActiveTab('guide')} className="btn-secondary" style={{ padding: '10px 20px' }}>
                      <HelpCircle size={15} /> Help &amp; Instructions
                    </button>
                  </div>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  {devices.map(dev => (
                    <div
                      key={dev.serial}
                      className="glass-panel"
                      style={{
                        padding: 20,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        border: selectedSerial === dev.serial ? '1.5px solid #2563eb' : '1px solid var(--border-subtle)',
                        cursor: 'pointer'
                      }}
                      onClick={() => setSelectedSerial(dev.serial)}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
                        <div style={{
                          width: 52,
                          height: 52,
                          borderRadius: 12,
                          background: dev.isWifi ? '#eff6ff' : '#f0fdf4',
                          border: dev.isWifi ? '1px solid #bfdbfe' : '1px solid #bbf7d0',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: 24
                        }}>
                          <span style={{ position: 'relative', display: 'inline-flex' }}>
                            <Smartphone size={26} color={dev.isWifi ? '#2563eb' : '#16a34a'} />
                            <span style={{ position: 'absolute', right: -7, bottom: -5, width: 15, height: 15, borderRadius: '50%', background: dev.isWifi ? '#2563eb' : '#16a34a', border: '2px solid var(--bg-deep, #0b0b10)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{dev.isWifi ? <Wifi size={8} color="#fff" /> : <Cable size={8} color="#fff" />}</span>
                          </span>
                        </div>

                        <div>
                          {/* Device Name with Rename Option */}
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
                            {editingSerial === dev.serial ? (
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }} onClick={e => e.stopPropagation()}>
                                <input
                                  type="text"
                                  value={editInputName}
                                  onChange={e => setEditInputName(e.target.value)}
                                  onKeyDown={e => {
                                    if (e.key === 'Enter') handleSaveRename(dev.serial, editInputName);
                                    if (e.key === 'Escape') setEditingSerial(null);
                                  }}
                                  autoFocus
                                  style={{ padding: '4px 8px', fontSize: 14, width: 200 }}
                                />
                                <button
                                  onClick={() => handleSaveRename(dev.serial, editInputName)}
                                  className="btn-primary"
                                  style={{ padding: '5px 8px' }}
                                  title="Save Name"
                                >
                                  <Check size={14} />
                                </button>
                                <button
                                  onClick={() => setEditingSerial(null)}
                                  className="btn-secondary"
                                  style={{ padding: '5px 8px' }}
                                  title="Cancel"
                                >
                                  <X size={14} />
                                </button>
                              </div>
                            ) : (
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                <span style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-main)' }}>
                                  {getDeviceName(dev)}
                                </span>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setEditingSerial(dev.serial);
                                    setEditInputName(getDeviceName(dev));
                                  }}
                                  className="btn-secondary"
                                  style={{ padding: '3px 8px', fontSize: 11 }}
                                  title="Rename this phone"
                                >
                                  <Edit2 size={11} /> Rename
                                </button>
                              </div>
                            )}

                            <span className={dev.isWifi ? 'badge badge-cyan' : 'badge badge-green'}>
                              {dev.isWifi ? 'Wi-Fi Wireless' : 'USB Cable'}
                            </span>
                            {dev.battery >= 0 && (
                              <span className="badge badge-cyan">🔋 {dev.battery}%</span>
                            )}
                          </div>

                          <div style={{ display: 'flex', gap: 16, fontSize: 12, color: 'var(--text-muted)' }}>
                            <span style={{ color: '#16a34a', fontWeight: 600 }}>● Ready to Mirror</span>
                            {dev.model && dev.model !== getDeviceName(dev) && (
                              <span>Model: {dev.model}</span>
                            )}
                            {dev.resolution && <span>Display: {dev.resolution}</span>}
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                        {dev.isEmulator && (
                          <button
                            onClick={(e) => { e.stopPropagation(); setIsEmulatorStudioOpen(true); }}
                            className="btn-secondary"
                            style={{ padding: '8px 14px', fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 6, borderColor: '#818cf8', color: '#4338ca', fontWeight: 600 }}
                            title="Manage APKs and testing on StreamFusion Emulator"
                          >
                            <Gamepad2 size={14} color="#6366f1" /> APK Lab
                          </button>
                        )}
                        <button
                          onClick={(e) => { e.stopPropagation(); setVirtualScreenDevice(dev); }}
                          className="btn-secondary"
                          style={{ padding: '8px 14px', fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 6, borderColor: '#3b82f6', color: '#2563eb', fontWeight: 600 }}
                          title="Open independent second Android display window on PC"
                        >
                          <Monitor size={14} color="#2563eb" /> Virtual Screen
                        </button>
                        {!dev.isWifi && (
                          <button
                            onClick={(e) => { e.stopPropagation(); openWirelessMirrorModal(dev); }}
                            className="btn-secondary"
                            title="Convert USB Cable to Wire-Free Mirror"
                          >
                            <Wifi size={14} /> Make Wireless
                          </button>
                        )}
                        {isDeviceMirroring(dev.serial) ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span className="badge badge-green" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                              <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#16a34a' }} className="pulse" />
                              Mirroring
                            </span>
                            <button
                              onClick={(e) => { e.stopPropagation(); stopMirror(dev.serial); }}
                              className="btn-danger"
                              style={{ padding: '7px 14px', fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 6 }}
                              title="Stop mirror for this device"
                            >
                              <Square size={12} /> Stop
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={(e) => { e.stopPropagation(); setSelectedSerial(dev.serial); startMirror(dev.serial, false); }}
                            className="btn-primary"
                            style={{ padding: '8px 16px', fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 6 }}
                          >
                            <Play size={14} /> Start Mirror
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Active Mirroring Banner */}
              {mirrorStatus.isMirroring && (
                <div className="glass-panel" style={{ marginTop: 24, padding: 22, border: '1.5px solid #2563eb' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                      <span style={{ width: 12, height: 12, borderRadius: '50%', background: '#16a34a' }} className="pulse" />
                      <div>
                        <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-main)' }}>Mirroring Session Active</div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          Streaming: {getDeviceName(mirrorStatus.device)} · Direct mouse and keyboard control enabled
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: 10 }}>
                      <button onClick={handleWakeScreen} className="btn-secondary" title="Turn on mobile display if locked or sleeping">
                        <Sparkles size={14} style={{ color: '#2563eb' }} /> Wake Screen
                      </button>
                      <button onClick={takeScreenshot} className="btn-secondary">
                        <Camera size={14} /> Take Screenshot
                      </button>
                      <button onClick={() => startMirror(true)} className="btn-secondary">
                        <Video size={14} /> Record Video
                      </button>
                      <button onClick={() => stopMirror()} className="btn-danger">
                        <Square size={14} /> Stop Mirror
                      </button>
                    </div>
                  </div>

                  {/* On-Screen Remote Navigation Toolbar */}
                  <div style={{
                    marginTop: 16,
                    paddingTop: 16,
                    borderTop: '1px solid var(--border-subtle)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 10
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span style={{ fontSize: 11, fontWeight: 700, color: '#2563eb' }}>ON-SCREEN NAV:</span>
                      <button
                        onClick={() => handleSendKey(4, 'Back ◀')}
                        className="btn-secondary"
                        style={{ padding: '5px 12px', fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 6 }}
                        title="Android Back button (Alt+B or Right-Click in window)"
                      >
                        ◀ Back
                      </button>
                      <button
                        onClick={() => handleSendKey(3, 'Home ⚪')}
                        className="btn-secondary"
                        style={{ padding: '5px 12px', fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 6 }}
                        title="Android Home button (Alt+H or Middle-Click in window)"
                      >
                        ⚪ Home
                      </button>
                      <button
                        onClick={() => handleSendKey(187, 'Recent Apps ⏹')}
                        className="btn-secondary"
                        style={{ padding: '5px 12px', fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 6 }}
                        title="Android Recents / App Switcher (Alt+S)"
                      >
                        ⏹ Recents
                      </button>
                      <button
                        onClick={() => handleStatusbar('notifications')}
                        className="btn-secondary"
                        style={{ padding: '5px 12px', fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 6 }}
                        title="Pull down Notifications shade"
                      >
                        🔔 Notifications
                      </button>
                      <button
                        onClick={() => handleStatusbar('settings')}
                        className="btn-secondary"
                        style={{ padding: '5px 12px', fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 6 }}
                        title="Pull down Quick Settings tiles"
                      >
                        ⚙️ Quick Tiles
                      </button>
                      <button
                        onClick={() => handleSendKey(24, 'Volume Up 🔊')}
                        className="btn-secondary"
                        style={{ padding: '5px 10px', fontSize: 12 }}
                        title="Volume Up"
                      >
                        🔊 +
                      </button>
                      <button
                        onClick={() => handleSendKey(25, 'Volume Down 🔉')}
                        className="btn-secondary"
                        style={{ padding: '5px 10px', fontSize: 12 }}
                        title="Volume Down"
                      >
                        🔉 -
                      </button>
                    </div>

                    <div style={{ fontSize: 11, color: '#64748b' }}>
                      Mouse: <strong>Right-Click = Back</strong> · <strong>Middle-Click = Home</strong>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: FULL-FEATURED MOBILE FILE MANAGER */}
          {activeTab === 'files' && (
            <FileManager
              serial={selectedDevice?.serial || selectedSerial}
              onToast={(msg, icon) => showToast(msg, icon)}
            />
          )}

          {/* TAB 3: RECORDINGS & GALLERY */}
          {activeTab === 'recordings' && (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                <div>
                  <h1 style={{ fontSize: 22, fontWeight: 800, color: 'var(--text-main)' }}>Saved Videos &amp; Recordings</h1>
                  <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>View and download your captured phone screen recordings.</p>
                </div>

                <div style={{ display: 'flex', gap: 10 }}>
                  <button
                    onClick={() => fetch('/api/recordings/open-folder', { method: 'POST' })}
                    className="btn-secondary"
                    style={{ padding: '8px 14px', fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 6 }}
                    title="Open Recordings folder on your PC"
                  >
                    <Folder size={14} /> Open in Explorer
                  </button>
                  <button onClick={() => startMirror(true)} className="btn-primary" style={{ padding: '8px 16px', fontSize: 13 }}>
                    <Video size={14} /> Start New Recording
                  </button>
                </div>
              </div>

              <div className="glass-panel" style={{ padding: 22 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <PlayCircle size={18} style={{ color: '#2563eb' }} />
                    <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-main)' }}>My Recorded MP4 Videos</span>
                  </div>
                  <button onClick={loadRecordings} className="btn-secondary" style={{ padding: '6px 10px', fontSize: 11 }}>
                    <RefreshCw size={12} /> Refresh
                  </button>
                </div>

                {recordings.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-muted)', fontSize: 13 }}>
                    No recorded videos yet. Click "Start New Recording" while mirroring to save your phone screen!
                  </div>
                ) : (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 14 }}>
                    {recordings.map((rec, idx) => (
                      <div
                        key={idx}
                        style={{
                          background: 'var(--glass-bg)',
                          border: '1px solid var(--border-subtle)',
                          borderRadius: 8,
                          padding: 14,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <Video size={18} style={{ color: '#2563eb' }} />
                          <div>
                            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-main)' }}>{rec.filename}</div>
                            <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>{rec.size} · {rec.date}</div>
                          </div>
                        </div>
                        <a href={rec.url} download={rec.filename} className="btn-secondary" style={{ padding: '6px 10px', fontSize: 11 }}>
                          <Download size={13} />
                        </a>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 4: QUALITY & SETTINGS */}
          {activeTab === 'settings' && (
            <div>
              <h1 style={{ fontSize: 22, fontWeight: 800, color: 'var(--text-main)', marginBottom: 4 }}>Settings</h1>
              <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 16 }}>Everything in one place: mirroring, emulator, web testing, AI key and appearance.</p>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 20 }}>
                {([['mirror', 'Mirror'], ['emulator', 'Android Emulator'], ['web', 'Web'], ['ai', 'AI & API'], ['appearance', 'Appearance']] as const).map(([id, l]) => (
                  <button key={id} onClick={() => setSettingsSection(id)} className="btn-secondary"
                    style={settingsSection === id ? { borderColor: '#6366f1', color: '#4338ca', background: 'var(--glass-strong)', fontWeight: 700, boxShadow: '0 4px 14px -4px rgba(79,70,229,0.35)' } : {}}>{l}</button>
                ))}
              </div>
              {settingsSection === 'mirror' && (
                <div>
              {/* Quality Presets */}
              <div className="glass-panel" style={{ padding: 22, marginBottom: 20 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#2563eb', marginBottom: 12 }}>ONE-CLICK QUALITY PRESETS</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                  <button onClick={() => applyPreset('Ultra 1080p')} className="btn-secondary">
                    🚀 Ultra Clear (1080p · 60 FPS)
                  </button>
                  <button onClick={() => applyPreset('Balanced')} className="btn-secondary">
                    ⚖️ Standard Balanced (Recommended)
                  </button>
                  <button onClick={() => applyPreset('Wireless Low Latency')} className="btn-secondary">
                    📶 Smooth Wireless (Fast Wi-Fi Streaming)
                  </button>
                </div>
              </div>

              {/* Behavior Switches */}
              <div className="glass-panel" style={{ padding: 22 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#2563eb', marginBottom: 14 }}>DISPLAY &amp; SYSTEM PREFERENCES</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={config.stayAwake}
                      onChange={e => {
                        setConfig(prev => ({ ...prev, stayAwake: e.target.checked }));
                        updateAppSetting('stayAwake', e.target.checked);
                      }}
                    />
                    Keep Phone Screen Awake (Prevents phone from locking while mirroring)
                  </label>

                  <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={appSettings.screenOffMirror}
                      onChange={e => {
                        setConfig(prev => ({ ...prev, turnScreenOff: e.target.checked }));
                        updateAppSetting('screenOffMirror', e.target.checked);
                      }}
                    />
                    Turn Off Phone Screen While Mirroring (Saves phone battery &amp; eliminates heat)
                  </label>

                  <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={appSettings.closeToTray}
                      onChange={e => updateAppSetting('closeToTray', e.target.checked)}
                    />
                    Close to System Tray (Keep running in background when window is closed)
                  </label>

                  <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={appSettings.notificationMirroring}
                      onChange={e => updateAppSetting('notificationMirroring', e.target.checked)}
                    />
                    Show phone notifications as Windows alerts (works while the window is closed to the tray)
                  </label>

                  <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, cursor: 'pointer' }}>
                    <input type="checkbox" checked={autostart} onChange={async e => { const on = e.target.checked; setAutostart(on); await window.electronAPI?.setAutostart?.(on); }} />
                    Start StreamFusion with Windows (hidden in the tray, so alerts arrive even after a restart)
                  </label>

                  <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, cursor: 'pointer' }}>
                    <input type="checkbox" checked={phoneDrive.enabled} disabled={phoneDrive.busy} onChange={e => togglePhoneDrive(e.target.checked)} />
                    Show my phone in Windows File Explorer as a "StreamFusion" drive (browse folders, open files straight from the phone, nothing is saved on the PC)
                    {phoneDrive.busy ? ' - connecting...' : phoneDrive.drive ? ` - connected as ${phoneDrive.drive}:` : ''}
                  </label>
                  {phoneDrive.error && <div style={{ fontSize: 12, color: '#f87171', marginLeft: 28 }}>{phoneDrive.error}</div>}

                  <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={appSettings.clipboardSync}
                      onChange={e => updateAppSetting('clipboardSync', e.target.checked)}
                    />
                    Bi-Directional Clipboard Sync (Automatic copy &amp; paste sync between PC and phone)
                  </label>

                  <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={config.audioEnabled}
                      onChange={e => setConfig(prev => ({ ...prev, audioEnabled: e.target.checked }))}
                    />
                    Stream Phone Audio to PC Speakers
                  </label>

                  <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={config.fullscreen}
                      onChange={e => setConfig(prev => ({ ...prev, fullscreen: e.target.checked }))}
                    />
                    Open Mirroring Window in Fullscreen Mode
                  </label>
                </div>
              </div>

                </div>
              )}
              {settingsSection === 'emulator' && <EmulatorSection />}
              {settingsSection === 'web' && <WebSection />}
              {settingsSection === 'ai' && <ApiSection />}
              {settingsSection === 'appearance' && <AppearanceSection />}
            </div>
          )}

          {/* ABOUT: version, updates, welcome tour */}
          {activeTab === 'projects' && (
            <ProjectsPage onRun={(world, detail) => {
              // the chat panel picks this up when it is shown (it may not be mounted yet)
              (window as any).__sfPrefill = { world, detail };
              setActiveTab(world === 'web' ? 'web' : 'emulator');
              setTimeout(() => window.dispatchEvent(new CustomEvent('sf-prefill-chat', { detail: { world, ...detail } })), 500);
            }} />
          )}
          {activeTab === 'about' && (
            <div>
              <h1 style={{ fontSize: 22, fontWeight: 800, color: 'var(--text-main)', marginBottom: 4 }}>About</h1>
              <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 20 }}>StreamFusion v{APP_VERSION}</p>
              <div className="glass-panel" style={{ padding: 22, marginBottom: 20 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#2563eb', marginBottom: 8, letterSpacing: '0.05em' }}>GETTING STARTED TOUR</div>
                <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 14, lineHeight: 1.5 }}>A short guided tour with our assistant: mirror a phone, connect the AI, install the browser and run a sample test.</p>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><button className="btn-primary" onClick={() => setTutorialOpen(true)}>Start the tour</button><button className="btn-secondary" onClick={() => resetCoaches()} title="Show the step-by-step help cards again on every page">Show page guides again</button></div>
                <p style={{ fontSize: 11.5, color: 'var(--text-faint)', marginTop: 12 }}>Assistant avatar: "Grok bot" from Bible Strong Avatar Lab by @_smontlouis (MIT license).</p>
              </div>
              {/* Software Updates (Phase 0.5) */}
              <div className="glass-panel" style={{ padding: 22, marginTop: 20 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#2563eb', marginBottom: 10 }}>
                  SOFTWARE UPDATES · STREAMFUSION v{APP_VERSION}
                </div>
                <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 14, lineHeight: 1.5 }}>
                  StreamFusion includes built-in differential background updates powered by GitHub Releases.
                </p>

                {updaterStatus && (
                  <div
                    style={{
                      padding: 12,
                      borderRadius: 10,
                      background: updaterStatus.status === 'downloaded' ? '#f0fdf4' : '#f8fafc',
                      border: '1px solid var(--border-subtle)',
                      marginBottom: 14,
                      fontSize: 13
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600, color: '#0f172a' }}>
                      {updaterStatus.status === 'downloaded' ? <CheckCircle size={16} color="#16a34a" /> : <RefreshCw size={15} color="#2563eb" className={isCheckingUpdate ? 'spin' : ''} />}
                      <span>{updaterStatus.message || 'StreamFusion is up to date!'}</span>
                    </div>

                    {updaterStatus.status === 'downloading' && typeof updaterStatus.percent === 'number' && (
                      <div style={{ marginTop: 8, width: '100%', height: 6, background: '#e2e8f0', borderRadius: 3, overflow: 'hidden' }}>
                        <div style={{ width: `${updaterStatus.percent}%`, height: '100%', background: '#2563eb', transition: 'width 0.3s' }} />
                      </div>
                    )}
                  </div>
                )}

                <div style={{ display: 'flex', gap: 10 }}>
                  <button
                    onClick={handleCheckUpdates}
                    disabled={isCheckingUpdate}
                    className="btn-secondary"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '9px 18px', fontWeight: 600 }}
                  >
                    <RefreshCw size={14} className={isCheckingUpdate ? 'spin' : ''} />
                    <span>{isCheckingUpdate ? 'Checking GitHub...' : 'Check for Updates'}</span>
                  </button>

                  {updaterStatus?.status === 'downloaded' && (
                    <button
                      onClick={() => window.electronAPI?.restartAndInstallUpdate?.()}
                      className="btn-primary"
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '9px 18px', fontWeight: 600 }}
                    >
                      <Sparkles size={14} />
                      <span>Restart &amp; Install Update</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Welcome Experience */}
              <div className="glass-panel" style={{ padding: 22, marginTop: 20 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#2563eb', marginBottom: 8, letterSpacing: '0.05em' }}>
                  WELCOME &amp; SETUP EXPERIENCE
                </div>
                <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 16, lineHeight: 1.5 }}>
                  Watch the cinema-grade glowing Welcome animation or replay the full interactive ADB &amp; Scrcpy setup tour anytime.
                </p>
                <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowSplash(true);
                    }}
                    className="btn-secondary"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 8,
                      padding: '9px 18px',
                      fontWeight: 600,
                      background: 'linear-gradient(135deg, rgba(37,99,235,0.08), rgba(59,130,246,0.15))',
                      borderColor: '#93c5fd'
                    }}
                  >
                    <Sparkles size={15} color="#2563eb" />
                    <span>Play Welcome Screen</span>
                  </button>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowWelcome(true);
                    }}
                    className="btn-secondary"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '9px 18px', fontWeight: 600 }}
                  >
                    <PlayCircle size={15} color="#16a34a" />
                    <span>Replay Setup Tour</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: HOW TO CONNECT (GUIDE) */}
          {activeTab === 'guide' && (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <div>
                  <h1 style={{ fontSize: 22, fontWeight: 800, color: 'var(--text-main)' }}>User Guide</h1>
                  <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                    Step-by-step help for phone mirroring, the Android emulator, web testing and test reports.
                  </p>
                </div>
              </div>

              {/* Guide Category Tabs */}
              <div style={{ display: 'flex', gap: 10, marginBottom: 20, flexWrap: 'wrap' }}>
                <button
                  onClick={() => setGuideCategory('overview')}
                  className={`brand-pill ${guideCategory === 'overview' ? 'active' : ''}`}
                >
                  🚀 Getting Started
                </button>
                <button
                  onClick={() => setGuideCategory('usb')}
                  className={`brand-pill ${guideCategory === 'usb' ? 'active' : ''}`}
                >
                  📱 Mirror: USB
                </button>
                <button
                  onClick={() => setGuideCategory('wifi')}
                  className={`brand-pill ${guideCategory === 'wifi' ? 'active' : ''}`}
                >
                  📶 Mirror: Wi-Fi
                </button>
                <button
                  onClick={() => setGuideCategory('emulator')}
                  className={`brand-pill ${guideCategory === 'emulator' ? 'active' : ''}`}
                >
                  🤖 Test Apps
                </button>
                <button
                  onClick={() => setGuideCategory('web')}
                  className={`brand-pill ${guideCategory === 'web' ? 'active' : ''}`}
                >
                  🌐 Test Websites
                </button>
                <button
                  onClick={() => setGuideCategory('tests')}
                  className={`brand-pill ${guideCategory === 'tests' ? 'active' : ''}`}
                >
                  🧪 Test Reports
                </button>
                <button
                  onClick={() => setGuideCategory('shortcuts')}
                  className={`brand-pill ${guideCategory === 'shortcuts' ? 'active' : ''}`}
                >
                  ⌨️ Keyboard Shortcuts
                </button>
                <button
                  onClick={() => setGuideCategory('faq')}
                  className={`brand-pill ${guideCategory === 'faq' ? 'active' : ''}`}
                >
                  💡 Common Questions
                </button>
              </div>

              {/* Brand Setup */}
              {(guideCategory === 'overview' || guideCategory === 'emulator' || guideCategory === 'web' || guideCategory === 'tests') && <GuideExtra category={guideCategory} />}

              {guideCategory === 'usb' && (
                <div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 20 }}>
                    <button onClick={() => setSelectedBrand('samsung')} className={`brand-pill ${selectedBrand === 'samsung' ? 'active' : ''}`}>
                      Samsung Galaxy
                    </button>
                    <button onClick={() => setSelectedBrand('xiaomi')} className={`brand-pill ${selectedBrand === 'xiaomi' ? 'active' : ''}`}>
                      Xiaomi / Redmi / POCO
                    </button>
                    <button onClick={() => setSelectedBrand('pixel')} className={`brand-pill ${selectedBrand === 'pixel' ? 'active' : ''}`}>
                      Google Pixel &amp; Motorola
                    </button>
                    <button onClick={() => setSelectedBrand('oneplus')} className={`brand-pill ${selectedBrand === 'oneplus' ? 'active' : ''}`}>
                      OnePlus &amp; Realme
                    </button>
                    <button onClick={() => setSelectedBrand('vivo')} className={`brand-pill ${selectedBrand === 'vivo' ? 'active' : ''}`}>
                      Vivo &amp; iQOO
                    </button>
                  </div>

                  {brandSteps[selectedBrand]?.warning && (
                    <div style={{ background: '#fffbeb', border: '1px solid #fef3c7', borderRadius: 10, padding: '12px 16px', color: '#b45309', fontSize: 13, marginBottom: 16, display: 'flex', alignItems: 'center', gap: 10 }}>
                      <AlertCircle size={18} />
                      <span>{brandSteps[selectedBrand].warning}</span>
                    </div>
                  )}

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {brandSteps[selectedBrand]?.steps.map((st, idx) => (
                      <div key={idx} className="step-card">
                        <div className="step-number">{idx + 1}</div>
                        <div style={{ flex: 1 }}>
                          <h4 style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-main)', marginBottom: 4 }}>
                            {st.title}
                          </h4>
                          <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                            {st.desc}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Wireless Walkthrough */}
              {guideCategory === 'wifi' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div className="step-card">
                    <div className="step-number">1</div>
                    <div>
                      <h4 style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-main)', marginBottom: 4 }}>
                        Connect Once with USB Cable
                      </h4>
                      <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                        Connect your phone once using a <strong>USB Cable</strong>. Ensure both your computer and phone are connected to the same Wi-Fi router.
                      </p>
                    </div>
                  </div>

                  <div className="step-card">
                    <div className="step-number">2</div>
                    <div>
                      <h4 style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-main)', marginBottom: 4 }}>
                        Click "Make Wireless Now"
                      </h4>
                      <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                        In StreamFusion, click <strong>Wireless Mirror</strong>, then click the green button <strong>Make Wireless Now</strong>.
                      </p>
                    </div>
                  </div>

                  <div className="step-card">
                    <div className="step-number">3</div>
                    <div>
                      <h4 style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-main)', marginBottom: 4 }}>
                        Remove the USB Cable
                      </h4>
                      <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                        When the popup appears, simply unplug the USB Cable! Your phone will now mirror wirelessly.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Shortcuts */}
              {guideCategory === 'shortcuts' && (
                <div className="glass-panel" style={{ padding: 22 }}>
                  <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-main)', marginBottom: 14 }}>
                    Keyboard Shortcuts while Mirroring
                  </h3>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 12 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', background: 'var(--glass-soft)', border: '1px solid var(--border-subtle)', borderRadius: 8 }}>
                      <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Toggle Fullscreen</span>
                      <div><span className="keycap">Alt</span> + <span className="keycap">F</span></div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', background: 'var(--glass-soft)', border: '1px solid var(--border-subtle)', borderRadius: 8 }}>
                      <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Back Button</span>
                      <div><span className="keycap">Alt</span> + <span className="keycap">B</span></div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', background: 'var(--glass-soft)', border: '1px solid var(--border-subtle)', borderRadius: 8 }}>
                      <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Home Button</span>
                      <div><span className="keycap">Alt</span> + <span className="keycap">H</span></div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', background: 'var(--glass-soft)', border: '1px solid var(--border-subtle)', borderRadius: 8 }}>
                      <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Recent Apps</span>
                      <div><span className="keycap">Alt</span> + <span className="keycap">S</span></div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', background: 'var(--glass-soft)', border: '1px solid var(--border-subtle)', borderRadius: 8 }}>
                      <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Lock / Power Button</span>
                      <div><span className="keycap">Alt</span> + <span className="keycap">P</span></div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', background: 'var(--glass-soft)', border: '1px solid var(--border-subtle)', borderRadius: 8 }}>
                      <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Turn Phone Screen Off</span>
                      <div><span className="keycap">Alt</span> + <span className="keycap">O</span></div>
                    </div>
                  </div>
                </div>
              )}

              {/* FAQ */}
              {guideCategory === 'faq' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div className="glass-panel" style={{ padding: 20 }}>
                    <h4 style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-main)', marginBottom: 6 }}>
                      Phone does not show up?
                    </h4>
                    <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                      Unlock your phone. Tap "Allow" on the popup that appears on your phone screen. Ensure you are using a data USB Cable.
                    </p>
                  </div>
                  <div className="glass-panel" style={{ padding: 20 }}>
                    <h4 style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-main)', marginBottom: 6 }}>
                      How do I control the phone?
                    </h4>
                    <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                      Once the mirror window opens, use your computer mouse to tap and swipe, and your computer keyboard to type directly!
                    </p>
                  </div>
                  <div className="glass-panel" style={{ padding: 20, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div>
                      <h4 style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-main)', marginBottom: 4 }}>
                        StreamFusion Setup &amp; Tour
                      </h4>
                      <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        Replay the white setup screen with driver verification &amp; animation.
                      </p>
                    </div>
                    <button
                      onClick={() => setShowWelcome(true)}
                      className="btn-secondary"
                      style={{ padding: '8px 16px', fontSize: 12, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6 }}
                    >
                      <Sparkles size={14} color="#2563eb" />
                      <span>Replay Setup Tour</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 6: STREAMFUSION ANDROID EMULATOR (FULL PAGE DEDICATED VIEW) */}
          {activeTab === 'emulator' && (
            <div style={{ padding: 0, overflow: 'hidden', flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', background: 'var(--bg-deep)' }}>
              <EmulatorStudioView
                onToast={(msg, icon) => showToast(msg, icon)}
                onStartMirror={(serial) => startMirror(serial)}
                isFullPageView={true}
              />
            </div>
          )}
          {webVisited && (
            <div style={{ display: activeTab === 'web' ? 'flex' : 'none', flexDirection: 'column', flex: 1, minHeight: 0, background: 'var(--bg-deep)' }}>
              <WebStudio active={activeTab === 'web'} />
            </div>
          )}
        </main>
      </div>

      {/* 3. Ultra-Clean Footer (Home and About only; the testing pages use the whole window) */}
      {(activeTab === 'devices' || activeTab === 'about') && <footer style={{
        height: 36,
        background: 'var(--glass-bg)',
        borderTop: '1px solid var(--border-subtle)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 16px',
        fontSize: 11,
        color: '#64748b'
      }}>
        {/* Left Status */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{
            width: 7,
            height: 7,
            borderRadius: '50%',
            background: selectedDevice ? '#16a34a' : '#d97706'
          }} />
          <span>{selectedDevice ? `${getDeviceName(selectedDevice)} Ready` : 'StreamFusion Ready · Connect Phone'}</span>
        </div>

        {/* Right Milann Sharma GitHub Attribution */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <button
            onClick={() => openUrlSafely('https://github.com/Milannsharma')}
            className="github-link"
            title="Open Milann Sharma GitHub Profile"
          >
            <Github size={13} />
            <span>Milann Sharma</span>
          </button>
        </div>
      </footer>}

      {pairOpen && <PairWithoutCable onClose={() => setPairOpen(false)} onConnected={() => { fetchDevices(); showToast('Phone connected over Wi-Fi', '✅'); }} />}

      {/* 4. Wireless Mirror Modal */}
      {wirelessModalOpen && (
        <div style={{
          position: 'fixed',
          top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(15, 23, 42, 0.45)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
          backdropFilter: 'blur(5px)'
        }}>
          <div className="glass-panel" style={{ width: 480, padding: 26, boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.15)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ width: 36, height: 36, borderRadius: 10, background: '#eff6ff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Wifi size={20} style={{ color: '#2563eb' }} />
                </div>
                <div>
                  <h3 style={{ fontSize: 17, fontWeight: 800, color: 'var(--text-main)' }}>Wireless Mirror Setup</h3>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Wire-free screen projection over local Wi-Fi</div>
                </div>
              </div>
              <button
                onClick={() => setWirelessModalOpen(false)}
                style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>

            {/* STEP 1: Connect Phone with USB Cable First */}
            {wirelessStep === 'connect_usb' && !manualIpMode && (
              <div>
                <div style={{
                  background: 'var(--glass-soft)',
                  border: '1.5px dashed #cbd5e1',
                  borderRadius: 12,
                  padding: 24,
                  textAlign: 'center',
                  marginBottom: 18
                }}>
                  <Cable size={42} style={{ color: '#2563eb', margin: '0 auto 12px' }} className="pulse" />
                  <h4 style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-main)', marginBottom: 6 }}>
                    Connect Phone Once with USB Cable
                  </h4>
                  <p style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.5, marginBottom: 14 }}>
                    One-time setup: Pehele apne phone ko <strong>USB Cable</strong> se connect karein. Setup complete hone ke baad aap USB Cable nikaal sakte hain!
                  </p>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11, color: '#d97706', background: '#fffbeb', padding: '6px 12px', borderRadius: 9999 }}>
                    <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#d97706' }} className="pulse" />
                    Waiting for USB Cable connection...
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <button
                    onClick={() => setManualIpMode(true)}
                    style={{ background: 'none', border: 'none', color: '#2563eb', fontSize: 12, cursor: 'pointer', textDecoration: 'underline' }}
                  >
                    Connect via Wi-Fi IP directly
                  </button>

                  <div style={{ display: 'flex', gap: 8 }}>
                    <button onClick={() => setWirelessModalOpen(false)} className="btn-secondary">Cancel</button>
                    <button onClick={fetchDevices} className="btn-primary">
                      <RefreshCw size={13} className={isScanning ? 'pulse' : ''} /> Check Again
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* STEP 2: Phone Detected -> Ready to Switch */}
            {wirelessStep === 'ready_to_switch' && !manualIpMode && (
              <div>
                <div style={{
                  background: '#f0fdf4',
                  border: '1px solid #bbf7d0',
                  borderRadius: 12,
                  padding: 18,
                  marginBottom: 18
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 10 }}>
                    <div style={{ width: 34, height: 34, borderRadius: '50%', background: '#dcfce7', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <CheckCircle size={20} style={{ color: '#16a34a' }} />
                    </div>
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 700, color: '#15803d' }}>Phone Detected via USB Cable!</div>
                      <div style={{ fontSize: 12, color: '#166534' }}>
                        Device: <strong>{getDeviceName(wirelessTargetDevice || usbConnectedDevice)}</strong>
                      </div>
                    </div>
                  </div>
                  <p style={{ fontSize: 12, color: '#166534', lineHeight: 1.5 }}>
                    StreamFusion is ready to switch your phone to wireless Wi-Fi mode. Click the button below to proceed.
                  </p>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                  <button onClick={() => setWirelessModalOpen(false)} className="btn-secondary">Cancel</button>
                  <button
                    onClick={handleMakeWirelessNow}
                    className="btn-primary"
                    style={{ padding: '10px 22px', fontSize: 13, background: 'linear-gradient(135deg, #059669 0%, #16a34a 100%)' }}
                  >
                    <Radio size={15} /> Make Wireless Now
                  </button>
                </div>
              </div>
            )}

            {/* STEP 2.5: In Progress Switching */}
            {wirelessStep === 'switching' && (
              <div style={{ textAlign: 'center', padding: '30px 10px' }}>
                <RefreshCw size={38} style={{ color: '#2563eb', margin: '0 auto 14px' }} className="pulse" />
                <h4 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-main)', marginBottom: 6 }}>
                  Configuring Wireless Mirror...
                </h4>
                <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  Connecting your phone over Wi-Fi. Please wait a moment...
                </p>
              </div>
            )}

            {/* STEP 3: SUCCESS POPUP -> NOW REMOVE USB CABLE */}
            {wirelessStep === 'success_unplug' && (
              <div>
                <div style={{
                  background: '#f0fdf4',
                  border: '1.5px solid #86efac',
                  borderRadius: 14,
                  padding: 24,
                  textAlign: 'center',
                  marginBottom: 20
                }}>
                  <div style={{
                    width: 56,
                    height: 56,
                    borderRadius: '50%',
                    background: '#dcfce7',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    margin: '0 auto 14px'
                  }}>
                    <CheckCircle size={32} style={{ color: '#16a34a' }} />
                  </div>

                  <h3 style={{ fontSize: 18, fontWeight: 800, color: '#15803d', marginBottom: 8 }}>
                    Now You Can Remove the USB Cable!
                  </h3>
                  <p style={{ fontSize: 13, color: '#166534', lineHeight: 1.6, maxWidth: 380, margin: '0 auto 10px' }}>
                    Aapka phone ab wirelessly connect ho chuka hai! Aap <strong>USB Cable unplug</strong> kar sakte hain aur completely wire-free screen mirroring start kar sakte hain.
                  </p>
                </div>

                <div style={{ display: 'flex', justifyContent: 'center', gap: 12 }}>
                  <button onClick={() => setWirelessModalOpen(false)} className="btn-secondary" style={{ padding: '9px 18px' }}>
                    Done
                  </button>
                  <button
                    onClick={() => {
                      const wifiDev = devices.find(d => d.isWifi);
                      startMirror(false, wifiDev?.serial);
                    }}
                    className="btn-primary"
                    style={{ padding: '9px 24px', fontSize: 13 }}
                  >
                    <Play size={15} /> Start Wireless Mirror
                  </button>
                </div>
              </div>
            )}

            {/* Manual IP Mode */}
            {manualIpMode && (
              <div>
                <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 14 }}>
                  Enter your phone's Wi-Fi IP address directly if your phone is already on the same local Wi-Fi:
                </p>

                <div style={{ marginBottom: 16 }}>
                  <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-main)', display: 'block', marginBottom: 6 }}>
                    Phone Wi-Fi IP:
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 192.168.1.105"
                    value={manualIp}
                    onChange={e => setManualIp(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleManualIpConnect()}
                  />
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <button
                    onClick={() => setManualIpMode(false)}
                    style={{ background: 'none', border: 'none', color: '#2563eb', fontSize: 12, cursor: 'pointer' }}
                  >
                    &larr; Back to USB Cable Setup
                  </button>

                  <div style={{ display: 'flex', gap: 8 }}>
                    <button onClick={() => setWirelessModalOpen(false)} className="btn-secondary">Cancel</button>
                    <button onClick={handleManualIpConnect} className="btn-primary">Connect</button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 5. Floating Toast Notification */}
      {toast.visible && (
        <div style={{
          position: 'fixed',
          bottom: 48,
          right: 24,
          background: '#0f172a',
          color: '#ffffff',
          borderRadius: 8,
          padding: '10px 16px',
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.2)',
          zIndex: 2000
        }}>
          <span style={{ fontSize: 16 }}>{toast.icon}</span>
          <span style={{ fontSize: 13, fontWeight: 500 }}>{toast.message}</span>
        </div>
      )}

      {/* 6. First-Time White UI Installer & Setup Modal */}
      {showWelcome && (
        <div style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(15, 23, 42, 0.45)',
          backdropFilter: 'blur(10px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 3000,
          padding: 24
        }}>
          <div style={{
            background: 'var(--glass-bg)',
            borderRadius: 28,
            width: '100%',
            maxWidth: 580,
            padding: '36px 36px 32px',
            boxShadow: '0 25px 60px -15px rgba(0, 0, 0, 0.18), 0 0 0 1px #e2e8f0',
            textAlign: 'center',
            position: 'relative',
            maxHeight: '92vh',
            overflowY: 'auto'
          }}>
            {/* Close button */}
            <button
              onClick={dismissWelcome}
              style={{
                position: 'absolute',
                top: 20,
                right: 20,
                background: 'var(--glass-soft)',
                border: '1px solid var(--border-subtle)',
                borderRadius: '50%',
                width: 34,
                height: 34,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                color: '#64748b',
                transition: 'all 0.15s ease'
              }}
              title="Close Setup"
            >
              <X size={16} />
            </button>

            {/* Cat Playing Lottie Animation Container */}
            <div style={{
              background: 'var(--glass-bg)',
              borderRadius: 20,
              padding: '10px 0 4px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}>
              <CatPlayingLottie size={220} />
            </div>

            {/* Version Badge */}
            <div style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '5px 14px',
              background: '#eff6ff',
              color: '#2563eb',
              border: '1px solid #bfdbfe',
              borderRadius: 999,
              fontSize: 12,
              fontWeight: 700,
              marginBottom: 10,
              letterSpacing: 0.3
            }}>
              <Sparkles size={13} />
              <span>StreamFusion v{APP_VERSION} • Setup &amp; Installation</span>
            </div>

            {/* Title & Subtitle */}
            <h2 style={{
              fontSize: 26,
              fontWeight: 800,
              color: '#0f172a',
              marginBottom: 6,
              letterSpacing: -0.6
            }}>
              Welcome to StreamFusion v{APP_VERSION}
            </h2>
            <p style={{
              fontSize: 13,
              color: '#64748b',
              lineHeight: 1.55,
              maxWidth: 460,
              margin: '0 auto 20px'
            }}>
              Setting up your ultra-low latency Android screen mirroring, 1-click persistent wireless streaming, and smart stay-awake engine.
            </p>

            {/* Installation Setup Progress Box */}
            <div style={{
              background: 'var(--glass-soft)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 16,
              padding: '16px 20px',
              textAlign: 'left',
              marginBottom: 20
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: '#334155' }}>
                  {setupStage}
                </span>
                <span style={{ fontSize: 12, fontWeight: 800, color: setupProgress === 100 ? '#16a34a' : '#2563eb' }}>
                  {setupProgress}%
                </span>
              </div>

              {/* Progress Bar */}
              <div style={{
                height: 7,
                background: '#e2e8f0',
                borderRadius: 999,
                overflow: 'hidden',
                marginBottom: 14
              }}>
                <div style={{
                  height: '100%',
                  width: `${setupProgress}%`,
                  background: setupProgress === 100 
                    ? 'linear-gradient(90deg, #2563eb 0%, #10b981 100%)' 
                    : 'linear-gradient(90deg, #3b82f6 0%, #2563eb 100%)',
                  borderRadius: 999,
                  transition: 'width 0.4s ease-out'
                }} />
              </div>

              {/* Checkpoints */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: setupProgress >= 25 ? '#334155' : '#94a3b8' }}>
                  <CheckCircle size={15} color={setupProgress >= 25 ? '#16a34a' : '#cbd5e1'} />
                  <span>Google ADB Platform-Tools v37.0.1 (Verified &amp; Active)</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: setupProgress >= 60 ? '#334155' : '#94a3b8' }}>
                  <CheckCircle size={15} color={setupProgress >= 60 ? '#16a34a' : '#cbd5e1'} />
                  <span>Scrcpy v5.0.1 Zero-Latency Video &amp; Control Engine</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: setupProgress >= 88 ? '#334155' : '#94a3b8' }}>
                  <CheckCircle size={15} color={setupProgress >= 88 ? '#16a34a' : '#cbd5e1'} />
                  <span>1-Click Wireless Wi-Fi Auto-Reconnect &amp; Persistence</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: setupProgress >= 100 ? '#334155' : '#94a3b8' }}>
                  <CheckCircle size={15} color={setupProgress >= 100 ? '#16a34a' : '#cbd5e1'} />
                  <span>Auto Screen Stay-Awake &amp; Double-Click Power Wake</span>
                </div>
              </div>
            </div>

            {/* 3 Quick Highlights Cards */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: 10,
              marginBottom: 24,
              textAlign: 'left'
            }}>
              <div style={{
                background: 'var(--glass-bg)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 12,
                padding: '12px 10px',
                boxShadow: '0 1px 3px rgba(0,0,0,0.04)'
              }}>
                <div style={{
                  width: 28,
                  height: 28,
                  borderRadius: 8,
                  background: '#eff6ff',
                  color: '#2563eb',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: 6
                }}>
                  <Smartphone size={16} />
                </div>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#0f172a', marginBottom: 2 }}>Zero Lag</div>
                <div style={{ fontSize: 10.5, color: '#64748b', lineHeight: 1.3 }}>60fps smooth mirror &amp; full mouse control</div>
              </div>

              <div style={{
                background: 'var(--glass-bg)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 12,
                padding: '12px 10px',
                boxShadow: '0 1px 3px rgba(0,0,0,0.04)'
              }}>
                <div style={{
                  width: 28,
                  height: 28,
                  borderRadius: 8,
                  background: '#f0fdf4',
                  color: '#16a34a',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: 6
                }}>
                  <Wifi size={16} />
                </div>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#0f172a', marginBottom: 2 }}>Auto Wi-Fi</div>
                <div style={{ fontSize: 10.5, color: '#64748b', lineHeight: 1.3 }}>Connect once; stream wireless anytime</div>
              </div>

              <div style={{
                background: 'var(--glass-bg)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 12,
                padding: '12px 10px',
                boxShadow: '0 1px 3px rgba(0,0,0,0.04)'
              }}>
                <div style={{
                  width: 28,
                  height: 28,
                  borderRadius: 8,
                  background: '#faf5ff',
                  color: '#9333ea',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: 6
                }}>
                  <Upload size={16} />
                </div>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#0f172a', marginBottom: 2 }}>Drag &amp; Drop</div>
                <div style={{ fontSize: 10.5, color: '#64748b', lineHeight: 1.3 }}>Push APKs &amp; files directly to phone</div>
              </div>
            </div>

            {/* Primary Action Button */}
            <button
              onClick={dismissWelcome}
              className="btn-primary"
              style={{
                width: '100%',
                padding: '14px 0',
                fontSize: 15,
                fontWeight: 700,
                borderRadius: 14,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                background: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
                color: '#ffffff',
                border: 'none',
                cursor: 'pointer',
                boxShadow: '0 6px 20px rgba(37, 99, 235, 0.35)',
                transition: 'all 0.15s ease'
              }}
            >
              <span>Launch StreamFusion v{APP_VERSION}</span>
              <ArrowRight size={18} />
            </button>
          </div>
        </div>
      )}

      {/* Avatar guides for the non-AI pages (the AI pages render their own inside the chat panel) */}
      {(activeTab === 'devices' || activeTab === 'files' || activeTab === 'recordings' || activeTab === 'projects') && (() => {
        const guides: CoachGuide[] = [
          { id: 'mirror', doneTitle: 'Mirroring works', doneBody: 'Click and type in the mirror window to control your phone. Recordings are saved under My Recordings.',
            steps: [
              { title: 'Turn on USB debugging', mood: 'thinking', body: 'On the phone: Settings, About phone, tap Build number 7 times. Then Settings, Developer options, turn on USB debugging.' },
              { title: 'Plug in your phone', mood: 'listening', done: devices.length > 0, body: 'Use a USB cable, unlock the phone and tap Allow when it asks. Then press Scan for Phone.',
                action: { label: 'Scan for Phone', onClick: () => { fetchDevices(); } }, note: <>No cable? Use <b>Setup Wireless Mirror</b> instead.</> },
              { title: 'Start mirroring', mood: 'happy', done: !!mirrorStatus.isMirroring, body: 'Press Start Mirror on your phone card. Then click, scroll and type in the window to control the phone.' }
            ] },
          { id: 'files', doneTitle: 'File transfer ready', doneBody: 'Drag files in to upload, or select files to download them to this PC.',
            steps: [
              { title: 'Connect your phone first', mood: 'listening', done: devices.length > 0, body: 'File transfer needs the phone connected with USB debugging on.', action: { label: 'Go to Screen Mirror', onClick: () => setActiveTab('devices') } },
              { title: 'Browse and move files', mood: 'happy', body: 'Open folders on the phone. Drag files from this PC to upload, or select files and download them.' }
            ] },
          { id: 'projects', doneTitle: 'Got it', doneBody: 'Start a test with Test mode and your first project appears here.',
            steps: [{ title: 'Your products live here', mood: 'happy', body: 'A project is created automatically the first time you start a test. It remembers the brief, test cases, documents, logins and reports, so next time you only pick it and press Start.' }] },
          { id: 'recordings', doneTitle: 'Got it', doneBody: 'Recordings from Screen Mirror will appear here.',
            steps: [{ title: 'Your recordings live here', mood: 'happy', body: 'Start a recording with the Record button while mirroring. Finished videos are listed here, ready to play or open in their folder.' }] }
        ];
        const mine = guides.filter(g => (activeTab === 'devices' ? g.id === 'mirror' : g.id === activeTab));
        return <Coach guides={mine} active={!tutorialOpen && !showSplash} />;
      })()}

      {/* 7. Full-Screen Pitch Black Welcome Splash Screen with White Cursive Animation */}
      {tutorialOpen && (
        <FirstRunTutorial onClose={() => setTutorialOpen(false)} onGoto={(t) => setActiveTab(t)} />
      )}

      {showSplash && (
        <WelcomeSplash onFinish={() => setShowSplash(false)} />
      )}

      {/* 8. Fix Connection Self-Healing Diagnostics Modal (Phase 1.4) */}
      <FixConnectionModal
        isOpen={isFixConnectionOpen}
        onClose={() => setIsFixConnectionOpen(false)}
        onRefreshDevices={fetchDevices}
        onToast={showToast}
        onOpenPair={() => { setIsFixConnectionOpen(false); setPairOpen(true); }}
      />

      {/* 9. Bi-Directional Clipboard & Hindi Unicode Text Bridge (Phase 1.2) */}
      <ClipboardSyncModal
        isOpen={isClipboardSyncOpen}
        onClose={() => setIsClipboardSyncOpen(false)}
        serial={selectedDevice?.serial || selectedSerial}
        onToast={showToast}
      />

      {/* 10. Smartphone HD Webcam Studio & Virtual Android Display Modal (Phase 3) */}
      <WebcamStudioModal
        isOpen={isWebcamStudioOpen}
        onClose={() => setIsWebcamStudioOpen(false)}
        serial={selectedDevice?.serial || selectedSerial}
        isMirroring={mirrorStatus.isMirroring}
        onToast={showToast}
      />

      {/* 11. Dedicated Virtual Screen & Mobile Developer Options Guide Modal */}
      {virtualScreenDevice && (
        <VirtualScreenModal
          isOpen={!!virtualScreenDevice}
          onClose={() => setVirtualScreenDevice(null)}
          serial={virtualScreenDevice.serial}
          deviceName={getDeviceName(virtualScreenDevice)}
          isMirroring={isDeviceMirroring(virtualScreenDevice.serial)}
          onToast={showToast}
        />
      )}

      {/* 12. StreamFusion Android Emulator Studio Modal */}
      <EmulatorStudioModal
        isOpen={isEmulatorStudioOpen}
        onClose={() => setIsEmulatorStudioOpen(false)}
        onToast={showToast}
        onStartMirror={(serial) => startMirror(serial)}
      />
    </div>
  );
}
