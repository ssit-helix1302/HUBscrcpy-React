import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  FolderOpen,
  Gamepad2,
  Monitor,
  Moon,
  Play,
  Plus,
  RefreshCw,
  Save,
  ScanSearch,
  Settings2,
  Sliders,
  Square,
  Sun,
  Terminal,
  Trash2,
  Volume2,
  Wifi,
} from 'lucide-react';
import {
  ActiveSession,
  AdbDevice,
  AppScanOption,
  AUDIO_BITRATE_OPTIONS,
  AUDIO_CODEC_OPTIONS,
  AUDIO_SOURCE_OPTIONS,
  AudioBitrate,
  AudioCodec,
  AudioEncoderOption,
  buildScrcpyCommandArgs,
  BUILTIN_PRESETS,
  CAMERA_FACING_OPTIONS,
  CameraScanOption,
  DEFAULT_RECORD_DIR,
  DisplayScanOption,
  formatCliCommand,
  FPS_OPTIONS,
  GAMEPAD_MODE_OPTIONS,
  GamepadMode,
  generateRecordingPath,
  INPUT_MODE_OPTIONS,
  InputMode,
  LogLine,
  normalizePreset,
  ORIENTATION_OPTIONS,
  PAUSE_ON_EXIT_OPTIONS,
  RECORD_FORMAT_OPTIONS,
  RENDER_DRIVER_OPTIONS,
  RESOLUTION_OPTIONS,
  ScrcpySettings,
  SHORTCUT_MOD_OPTIONS,
  validateScrcpySettings,
  VERBOSITY_OPTIONS,
  VIDEO_CODEC_OPTIONS,
  VideoCodec,
  VideoEncoderOption,
  VideoSource,
} from '../utils/scrcpyConfig';
import { getDesktopBridge } from '../utils/desktopBridge';

interface LauncherProps {
  isDark: boolean;
  onToggleTheme: () => void;
}

type ControlTab = 'video' | 'audio' | 'input' | 'window' | 'advanced';

const PRESET_STORAGE_KEY = 'hubscrcpy_custom_presets';
const CONFIG_STORAGE_KEY = 'hubscrcpy_folder';
const RECORD_DIR_STORAGE_KEY = 'hubscrcpy_record_dir';

function nowTime(): string {
  return new Date().toTimeString().slice(0, 8);
}

function formatElapsed(startedAt: number, nowMs: number): string {
  const totalSec = Math.max(0, Math.floor((nowMs - startedAt) / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return hrs > 0 ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

const inputCls =
  'w-full rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 disabled:opacity-45 focus:outline-none focus:ring-2 focus:ring-blue-600';
const monoInputCls = `${inputCls} font-mono`;

const SwitchRow: React.FC<{
  checked: boolean;
  onChange: (next: boolean) => void;
  title: string;
  description?: string;
  disabled?: boolean;
}> = ({ checked, onChange, title, description, disabled }) => (
  <div
    className={`flex items-center justify-between gap-4 ${
      disabled ? 'opacity-45 pointer-events-none' : ''
    }`}
  >
    <div className="min-w-0">
      <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{title}</p>
      {description && (
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{description}</p>
      )}
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-blue-600 ${
        checked ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
      }`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
          checked ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  </div>
);

export const Launcher: React.FC<LauncherProps> = ({
  isDark,
  onToggleTheme,
}) => {
  const bridge = useMemo(() => getDesktopBridge(), []);
  const [platform, setPlatform] = useState<string>(() => bridge?.platform || 'win32');
  const [binaryFolder, setBinaryFolder] = useState<string>(() => {
    try {
      return localStorage.getItem(CONFIG_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [binaryStatus, setBinaryStatus] = useState<{ scrcpy: boolean; adb: boolean }>({
    scrcpy: false,
    adb: false,
  });
  const [editingFolder, setEditingFolder] = useState(false);
  const [folderDraft, setFolderDraft] = useState(binaryFolder);

  const [devices, setDevices] = useState<AdbDevice[]>([]);
  const [selectedSerial, setSelectedSerial] = useState<string>('');
  const [refreshingDevices, setRefreshingDevices] = useState(false);
  const [ipPort, setIpPort] = useState('');
  const [pairCode, setPairCode] = useState('');
  const [tcpipActiveSerials, setTcpipActiveSerials] = useState<string[]>([]);
  const [wirelessBusy, setWirelessBusy] = useState<
    'tcpip' | 'usb' | 'connect' | 'disconnect' | 'pair_connect' | null
  >(null);

  const [activeTab, setActiveTab] = useState<ControlTab>('video');

  const [customPresets, setCustomPresets] = useState<Record<string, ScrcpySettings>>(() => {
    try {
      const raw = localStorage.getItem(PRESET_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          const normalized: Record<string, ScrcpySettings> = {};
          for (const [k, v] of Object.entries(parsed)) {
            if (v && typeof v === 'object') {
              normalized[k] = normalizePreset(v as Partial<ScrcpySettings>);
            }
          }
          return normalized;
        }
      }
    } catch {
      // ignore storage errors
    }
    return {};
  });
  const [selectedPreset, setSelectedPreset] = useState<string>('Balanced (8M, 60fps)');
  const [settings, setSettings] = useState<ScrcpySettings>(() => {
    let savedRecordDir = DEFAULT_RECORD_DIR;
    try {
      savedRecordDir = localStorage.getItem(RECORD_DIR_STORAGE_KEY) || DEFAULT_RECORD_DIR;
    } catch {
      // ignore
    }
    return {
      ...BUILTIN_PRESETS['Balanced (8M, 60fps)'],
      record_dir: savedRecordDir,
    };
  });
  const [recordStamp, setRecordStamp] = useState<Date>(() => new Date());
  const [savingPresetMode, setSavingPresetMode] = useState(false);
  const [newPresetName, setNewPresetName] = useState('');

  const [scannedVideoEncoders, setScannedVideoEncoders] = useState<VideoEncoderOption[]>([]);
  const [scannedAudioEncoders, setScannedAudioEncoders] = useState<AudioEncoderOption[]>([]);
  const [scannedDisplays, setScannedDisplays] = useState<DisplayScanOption[]>([]);
  const [scannedCameras, setScannedCameras] = useState<CameraScanOption[]>([]);
  const [scannedApps, setScannedApps] = useState<AppScanOption[]>([]);
  const [scanningWhat, setScanningWhat] = useState<
    'encoders' | 'displays' | 'cameras' | 'apps' | null
  >(null);

  const [sessions, setSessions] = useState<ActiveSession[]>([]);
  const [nowTick, setNowTick] = useState(() => Date.now());

  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [copiedLogs, setCopiedLogs] = useState(false);

  const [consoleOpen, setConsoleOpen] = useState(true);
  const [logs, setLogs] = useState<LogLine[]>(() => [
    {
      id: 'init-1',
      timestamp: nowTime(),
      source: 'INIT',
      level: 'info',
      message: bridge
        ? 'HUBscrcpy desktop backend connected. Checking binaries and devices...'
        : 'Running outside Electron desktop shell; subprocess controls are disabled.',
    },
  ]);
  const consoleEndRef = useRef<HTMLDivElement | null>(null);

  const appendLog = (source: string, message: string, level: LogLine['level'] = 'info') => {
    setLogs((prev) => [
      ...prev.slice(-249),
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: nowTime(),
        source,
        level,
        message,
      },
    ]);
  };

  useEffect(() => {
    if (!bridge) return;
    const unsubLog = bridge.onLog((entry) => {
      setLogs((prev) => [...prev.slice(-249), entry]);
    });
    const unsubSessions = bridge.onSessionsChanged((nextSessions) => {
      setSessions(nextSessions);
    });

    void (async () => {
      const state = await bridge.getState();
      setPlatform(state.platform);
      const resolvedFolder = state.binaries.folder || state.config.scrcpy_folder || '';
      setBinaryFolder(resolvedFolder);
      setFolderDraft(resolvedFolder);
      setBinaryStatus({
        scrcpy: Boolean(state.binaries.scrcpyPath),
        adb: Boolean(state.binaries.adbPath),
      });
      setConsoleOpen(state.config.console_open);
      setSessions(state.sessions || []);

      if (state.binaries.scrcpyPath && state.binaries.adbPath) {
        appendLog(
          'INIT',
          `Detected scrcpy & adb (${state.binaries.source}): ${state.binaries.folder}`,
          'success'
        );
      } else {
        appendLog(
          'INIT',
          'scrcpy or adb not found. Click "Browse scrcpy Folder" to locate your binaries.',
          'warn'
        );
      }

      if (state.customPresets && typeof state.customPresets === 'object') {
        const normalized: Record<string, ScrcpySettings> = {};
        for (const [k, v] of Object.entries(state.customPresets)) {
          if (v && typeof v === 'object') {
            normalized[k] = normalizePreset(v as Partial<ScrcpySettings>);
          }
        }
        setCustomPresets(normalized);
      }

      if (state.config.record_dir) {
        setSettings((prev) => ({ ...prev, record_dir: state.config.record_dir }));
      }
      if (state.config.last_preset && state.config.last_preset in BUILTIN_PRESETS) {
        setSelectedPreset(state.config.last_preset);
      }

      // Initial device scan
      if (state.binaries.adbPath) {
        setRefreshingDevices(true);
        const res = await bridge.listDevices();
        setRefreshingDevices(false);
        if (!res.error) {
          setDevices(res.devices);
          if (res.devices.length > 0) setSelectedSerial(res.devices[0].serial);
        }
      }
    })();

    return () => {
      unsubLog();
      unsubSessions();
    };
  }, [bridge]);

  useEffect(() => {
    if (sessions.length === 0) return;
    const timer = window.setInterval(() => setNowTick(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [sessions.length]);

  useEffect(() => {
    if (consoleOpen && consoleEndRef.current) {
      consoleEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs, consoleOpen]);

  const allPresets = useMemo(
    () => ({ ...BUILTIN_PRESETS, ...customPresets }),
    [customPresets]
  );

  const presetNames = useMemo(() => {
    const builtins = Object.keys(BUILTIN_PRESETS);
    const customs = Object.keys(customPresets).sort();
    return [...builtins, ...customs];
  }, [customPresets]);

  const selectedDevice = useMemo(
    () => devices.find((d) => d.serial === selectedSerial) || null,
    [devices, selectedSerial]
  );

  const scrcpyExecutable = useMemo(() => {
    const exeName = platform === 'win32' ? 'scrcpy.exe' : 'scrcpy';
    const sep = platform === 'win32' ? '\\' : '/';
    const clean = binaryFolder.trim().replace(/[\\/]+$/, '');
    return clean ? `${clean}${sep}${exeName}` : exeName;
  }, [binaryFolder, platform]);

  const previewRecordPath = useMemo(() => {
    if (!settings.record_enabled) return '';
    const label = selectedDevice?.model || selectedDevice?.serial || 'device';
    return generateRecordingPath(settings.record_dir, label, settings, recordStamp);
  }, [
    settings.record_enabled,
    settings.record_dir,
    settings.record_format,
    settings.disable_video,
    selectedDevice,
    recordStamp,
  ]);

  const cliArgs = useMemo(
    () =>
      buildScrcpyCommandArgs(scrcpyExecutable, selectedDevice?.serial || null, settings, {
        resolvedRecordPath: previewRecordPath,
        deviceLabel: selectedDevice?.model || selectedDevice?.serial || 'device',
      }),
    [scrcpyExecutable, selectedDevice, settings, previewRecordPath]
  );

  const cliPreview = useMemo(() => formatCliCommand(cliArgs), [cliArgs]);

  const videoEncodersForCodec = useMemo(
    () => scannedVideoEncoders.filter((e) => e.codec === settings.video_codec),
    [scannedVideoEncoders, settings.video_codec]
  );

  const audioEncodersForCodec = useMemo(
    () => scannedAudioEncoders.filter((e) => e.codec === settings.audio_codec),
    [scannedAudioEncoders, settings.audio_codec]
  );

  const updateSetting = <K extends keyof ScrcpySettings>(key: K, value: ScrcpySettings[K]) => {
    setValidationErrors([]);
    if (key === 'record_enabled' && value === true) {
      setRecordStamp(new Date());
    } else if (key === 'record_format' || key === 'disable_video') {
      setRecordStamp(new Date());
    } else if (key === 'record_dir' && typeof value === 'string') {
      if (bridge) {
        void bridge.saveConfig({ record_dir: value.trim() });
      }
      try {
        localStorage.setItem(RECORD_DIR_STORAGE_KEY, value.trim());
      } catch {
        // ignore
      }
    }
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  const handleBrowseBinaryFolder = async () => {
    if (!bridge) {
      setFolderDraft(binaryFolder);
      setEditingFolder(true);
      return;
    }
    const picked = await bridge.pickFolder('Select scrcpy Folder', binaryFolder || undefined);
    if (!picked) return;
    const { binaries } = await bridge.saveConfig({ scrcpy_folder: picked });
    setBinaryFolder(binaries.folder || picked);
    setFolderDraft(binaries.folder || picked);
    setBinaryStatus({
      scrcpy: Boolean(binaries.scrcpyPath),
      adb: Boolean(binaries.adbPath),
    });
    appendLog('CONFIG', `Saved scrcpy_folder to config.json: ${picked}`, 'success');
    await handleRefreshDevices();
  };

  const handleSaveBinaryFolder = async () => {
    const clean = folderDraft.trim();
    if (!clean) return;
    setBinaryFolder(clean);
    setEditingFolder(false);
    if (bridge) {
      const { binaries } = await bridge.saveConfig({ scrcpy_folder: clean });
      setBinaryFolder(binaries.folder || clean);
      setBinaryStatus({
        scrcpy: Boolean(binaries.scrcpyPath),
        adb: Boolean(binaries.adbPath),
      });
    }
    try {
      localStorage.setItem(CONFIG_STORAGE_KEY, clean);
    } catch {
      // ignore
    }
    appendLog('CONFIG', `Saved scrcpy_folder to config.json: ${clean}`, 'success');
  };

  const handleRefreshDevices = async () => {
    if (!bridge) {
      appendLog('ADB', 'Desktop bridge unavailable.', 'warn');
      return;
    }
    setRefreshingDevices(true);
    const res = await bridge.listDevices();
    setRefreshingDevices(false);
    if (res.error) return;
    setDevices(res.devices);
    setSelectedSerial((prev) => {
      if (res.devices.some((d) => d.serial === prev)) return prev;
      return res.devices[0]?.serial || '';
    });
  };

  const isSelectedTcpipMode = Boolean(
    selectedDevice &&
      (selectedDevice.connection === 'Wi-Fi' || tcpipActiveSerials.includes(selectedDevice.serial))
  );

  const handleToggleTcpipUsb = async () => {
    if (!bridge) return;
    if (isSelectedTcpipMode && selectedDevice) {
      const targetSerial = selectedDevice.serial;
      setWirelessBusy('usb');
      const res = await bridge.switchToUsb(targetSerial);
      setWirelessBusy(null);
      if (res.ok) {
        setTcpipActiveSerials((prev) => prev.filter((s) => s !== targetSerial));
        await handleRefreshDevices();
      }
      return;
    }

    const usbTarget =
      selectedDevice && selectedDevice.connection === 'USB'
        ? selectedDevice
        : devices.find((d) => d.connection === 'USB');

    if (!usbTarget) {
      appendLog('ADB', 'No USB-connected device available for tcpip 5555.', 'warn');
      return;
    }

    setWirelessBusy('tcpip');
    const res = await bridge.switchUsbToTcpip(usbTarget.serial, 5555);
    setWirelessBusy(null);
    if (res.ok) {
      setTcpipActiveSerials((prev) =>
        prev.includes(usbTarget.serial) ? prev : [...prev, usbTarget.serial]
      );
      if (res.ipAddress) {
        setIpPort(`${res.ipAddress}:5555`);
      }
    }
  };

  const handleConnectWifi = async () => {
    if (!bridge) return;
    const raw = ipPort.trim();
    if (!raw) {
      appendLog('ADB', 'Enter an IP Address:Port (e.g. 192.168.1.42:5555).', 'warn');
      return;
    }
    setWirelessBusy('connect');
    const res = await bridge.connectWifi(raw);
    setWirelessBusy(null);
    if (res.target) setIpPort(res.target);
    if (res.ok) {
      await handleRefreshDevices();
      if (res.target) setSelectedSerial(res.target);
    }
  };

  const handleDisconnectWifi = async () => {
    if (!bridge) return;
    setWirelessBusy('disconnect');
    await bridge.disconnectWifi(ipPort.trim());
    setWirelessBusy(null);
    await handleRefreshDevices();
  };

  const handleConnectOrPairWifi = async () => {
    if (!bridge) return;
    const rawAddr = ipPort.trim();
    const code = pairCode.trim();
    if (!rawAddr) {
      appendLog('ADB', 'Enter an IP:Port address.', 'warn');
      return;
    }
    if (code) {
      setWirelessBusy('pair_connect');
      const res = await bridge.pairAndConnectWifi(rawAddr, code);
      setWirelessBusy(null);
      if (res.ok) {
        setPairCode('');
        if (res.target) setIpPort(res.target);
        await handleRefreshDevices();
      }
      return;
    }
    await handleConnectWifi();
  };

  const handleScanEncoders = async () => {
    if (!bridge || !selectedDevice) {
      appendLog('ENCODER', 'Select a connected device before scanning encoders.', 'warn');
      return;
    }
    setScanningWhat('encoders');
    const res = await bridge.scanEncoders(selectedDevice.serial);
    setScannedVideoEncoders(res.video);
    setScannedAudioEncoders(res.audio);
    setScanningWhat(null);
  };

  const handleScanDisplays = async () => {
    if (!bridge || !selectedDevice) return;
    setScanningWhat('displays');
    const list = await bridge.scanDisplays(selectedDevice.serial);
    setScannedDisplays(list);
    setScanningWhat(null);
  };

  const handleScanCameras = async () => {
    if (!bridge || !selectedDevice) return;
    setScanningWhat('cameras');
    const list = await bridge.scanCameras(selectedDevice.serial);
    setScannedCameras(list);
    setScanningWhat(null);
  };

  const handleScanApps = async () => {
    if (!bridge || !selectedDevice) return;
    setScanningWhat('apps');
    const list = await bridge.scanApps(selectedDevice.serial);
    setScannedApps(list);
    setScanningWhat(null);
  };

  const handleLoadPreset = (name: string) => {
    setSelectedPreset(name);
    const target = allPresets[name];
    if (target) {
      const normalized = normalizePreset(target);
      if (name in BUILTIN_PRESETS && settings.record_dir.trim()) {
        normalized.record_dir = settings.record_dir;
      }
      setSettings(normalized);
      setRecordStamp(new Date());
      setValidationErrors([]);
      if (bridge) {
        void bridge.saveConfig({ last_preset: name });
      }
      appendLog('PRESET', `Loaded preset "${name}"`, 'info');
    }
  };

  const handleSavePreset = () => {
    const clean = newPresetName.trim();
    if (!clean) return;
    const updated = { ...customPresets, [clean]: { ...settings } };
    setCustomPresets(updated);
    setSelectedPreset(clean);
    setNewPresetName('');
    setSavingPresetMode(false);
    if (bridge) {
      void bridge.savePresets(updated);
    }
    try {
      localStorage.setItem(PRESET_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // ignore
    }
    appendLog('PRESET', `Saved custom preset "${clean}" to presets.json`, 'success');
  };

  const handleDeletePreset = () => {
    if (selectedPreset in BUILTIN_PRESETS) return;
    const updated = { ...customPresets };
    delete updated[selectedPreset];
    setCustomPresets(updated);
    if (bridge) {
      void bridge.savePresets(updated);
    }
    try {
      localStorage.setItem(PRESET_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // ignore
    }
    const fallback = 'Balanced (8M, 60fps)';
    appendLog('PRESET', `Deleted custom preset "${selectedPreset}"`, 'info');
    setSelectedPreset(fallback);
    setSettings({ ...BUILTIN_PRESETS[fallback] });
  };

  const handleCopyCommand = async () => {
    try {
      if (bridge) {
        await bridge.copyText(cliPreview);
      } else {
        await navigator.clipboard.writeText(cliPreview);
      }
      setCopiedCmd(true);
      window.setTimeout(() => setCopiedCmd(false), 1600);
    } catch {
      appendLog('UI', 'Clipboard write unavailable in this context.', 'warn');
    }
  };

  const handleCopyLogs = async () => {
    const text = logs.map((l) => `[${l.timestamp}] [${l.source}] ${l.message}`).join('\n');
    try {
      if (bridge) {
        await bridge.copyText(text);
      } else {
        await navigator.clipboard.writeText(text);
      }
      setCopiedLogs(true);
      window.setTimeout(() => setCopiedLogs(false), 1600);
    } catch {
      // ignore
    }
  };

  const handleLaunchScrcpy = async () => {
    const errors = validateScrcpySettings(binaryFolder, selectedDevice?.serial || null, settings);
    if (errors.length > 0) {
      setValidationErrors(errors);
      errors.forEach((err) => appendLog('VALIDATOR', err, 'error'));
      return;
    }
    if (!bridge) {
      appendLog('LAUNCH', 'Desktop bridge unavailable. Run inside Electron to launch scrcpy.', 'error');
      return;
    }

    setValidationErrors([]);
    const launchNow = new Date();
    const deviceLabel = settings.otg_mode
      ? 'USB OTG Device'
      : selectedDevice?.model || 'Android Device';
    const serial = settings.otg_mode ? 'USB-OTG' : selectedDevice?.serial || 'unknown';

    let resolvedRec = '';
    if (settings.record_enabled && !settings.otg_mode) {
      resolvedRec = generateRecordingPath(
        settings.record_dir,
        deviceLabel,
        settings,
        launchNow
      );
      setRecordStamp(launchNow);
    }

    const launchArgs = buildScrcpyCommandArgs(
      scrcpyExecutable,
      selectedDevice?.serial || null,
      settings,
      { resolvedRecordPath: resolvedRec, deviceLabel }
    );

    const summaryParts: string[] = [];
    if (settings.otg_mode) {
      summaryParts.push('Pure OTG HID');
    } else {
      if (settings.disable_video) summaryParts.push('No Video');
      else if (settings.video_source === 'camera') summaryParts.push('Camera');
      else if (settings.new_display_enabled) summaryParts.push('Virtual Display');
      else summaryParts.push(`${settings.video_codec.toUpperCase()} ${settings.video_bit_rate}M`);
      if (!settings.enable_audio) summaryParts.push('No Audio');
      if (settings.no_control) summaryParts.push('Read-Only');
      if (resolvedRec) summaryParts.push('Recording');
    }

    const res = await bridge.launchSession({
      args: launchArgs,
      serial,
      deviceLabel,
      summary: summaryParts.join(' · '),
      recordDir: resolvedRec ? settings.record_dir : undefined,
    });
    if (!res.ok && res.error) {
      appendLog('LAUNCH', res.error, 'error');
    }
  };

  const handleStopSession = async (session: ActiveSession) => {
    if (!bridge) return;
    await bridge.stopSession(session.id);
  };

  const handleStopAllSessions = async () => {
    if (!bridge || sessions.length === 0) return;
    await bridge.stopAllSessions();
  };

  const isBuiltinSelected = selectedPreset in BUILTIN_PRESETS;
  const videoDisabled = settings.otg_mode || settings.disable_video;
  const isCameraSource = settings.video_source === 'camera';
  const audioDisabled = settings.otg_mode || !settings.enable_audio;
  const controlFlagsDisabled = settings.otg_mode || settings.no_control;

  return (
    <div className="space-y-4">
      {/* Settings Header Strip */}
      <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3 min-w-0 flex-1">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
              Binary Folder (config.json)
            </span>
            {editingFolder ? (
              <div className="flex items-center gap-2 flex-1 min-w-[260px]">
                <input
                  type="text"
                  value={folderDraft}
                  onChange={(e) => setFolderDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSaveBinaryFolder();
                    if (e.key === 'Escape') setEditingFolder(false);
                  }}
                  aria-label="scrcpy binary folder path"
                  className={monoInputCls}
                />
                <button
                  type="button"
                  onClick={handleSaveBinaryFolder}
                  className="px-3 py-1.5 text-xs font-medium rounded-md bg-blue-600 text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
                >
                  Save Path
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFolderDraft(binaryFolder);
                    setEditingFolder(false);
                  }}
                  className="px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-xs min-w-0">
                <span className="font-mono text-slate-900 dark:text-slate-100 truncate">
                  {binaryFolder}
                </span>
                <span className="text-slate-400" aria-hidden="true">
                  ·
                </span>
                <span
                  className={
                    binaryStatus.scrcpy && binaryStatus.adb
                      ? 'text-emerald-700 dark:text-emerald-400 font-medium whitespace-nowrap shrink-0'
                      : 'text-amber-600 dark:text-amber-400 font-medium whitespace-nowrap shrink-0'
                  }
                >
                  {binaryStatus.scrcpy && binaryStatus.adb
                    ? `${platform === 'win32' ? 'scrcpy.exe & adb.exe' : 'scrcpy & adb'} ready`
                    : binaryStatus.adb
                      ? `${platform === 'win32' ? 'adb.exe' : 'adb'} ready (${platform === 'win32' ? 'scrcpy.exe' : 'scrcpy'} missing)`
                      : binaryStatus.scrcpy
                        ? `${platform === 'win32' ? 'scrcpy.exe' : 'scrcpy'} ready (${platform === 'win32' ? 'adb.exe' : 'adb'} missing)`
                        : 'scrcpy & adb not found'}
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!editingFolder && (
              <button
                type="button"
                onClick={() => void handleBrowseBinaryFolder()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#161E2E] text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                <FolderOpen className="w-3.5 h-3.5" />
                Browse scrcpy Folder
              </button>
            )}
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#161E2E] text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              {isDark ? 'Light' : 'Dark'}
            </button>
          </div>
        </div>
      </section>

      {/* Top Bar: Device & Connection Manager */}
      <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 space-y-3">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
          <label
            htmlFor="device-select"
            className="lg:col-span-2 text-xs font-semibold text-slate-600 dark:text-slate-300"
          >
            Connected Device
          </label>
          <div className="lg:col-span-6">
            <select
              id="device-select"
              value={selectedSerial}
              onChange={(e) => {
                setSelectedSerial(e.target.value);
                setRecordStamp(new Date());
                setScannedVideoEncoders([]);
                setScannedAudioEncoders([]);
                setScannedDisplays([]);
                setScannedCameras([]);
                setScannedApps([]);
                setSettings((prev) => ({
                  ...prev,
                  video_encoder: 'Auto',
                  audio_encoder: 'Auto',
                  display_id: 'Auto (Main)',
                  camera_id: 'Auto',
                }));
              }}
              className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 font-mono focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              {devices.filter((dev) => dev.state !== 'offline').length === 0 ? (
                <option value="">No devices detected via adb devices -l</option>
              ) : (
                devices
                  .filter((dev) => dev.state !== 'offline')
                  .map((dev) => (
                    <option key={dev.serial} value={dev.serial}>
                      {dev.model} — {dev.serial} ({dev.connection})
                    </option>
                  ))
              )}
            </select>
          </div>
          <div className="lg:col-span-4 flex flex-wrap items-center gap-2 lg:justify-end">
            <button
              type="button"
              onClick={handleToggleTcpipUsb}
              disabled={wirelessBusy !== null}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#161E2E] text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              {isSelectedTcpipMode ? 'Switch to USB' : 'Switch to TCP/IP (5555)'}
            </button>
            <button
              type="button"
              onClick={handleRefreshDevices}
              disabled={refreshingDevices}
              className="inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#161E2E] text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshingDevices ? 'animate-spin' : ''}`} />
              Refresh Devices
            </button>
          </div>
        </div>

        <div className="border-t border-slate-100 dark:border-slate-800/80 pt-3 grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
          <label
            htmlFor="wifi-ip-input"
            className="lg:col-span-2 text-xs font-semibold text-slate-600 dark:text-slate-300"
          >
            Wireless ADB
          </label>
          <div className="lg:col-span-6 grid grid-cols-12 gap-2 items-center">
            <div className="col-span-7 flex items-center gap-1.5">
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
                IP Port:
              </span>
              <input
                id="wifi-ip-input"
                type="text"
                value={ipPort}
                onChange={(e) => setIpPort(e.target.value)}
                placeholder="192.168.1.42:5555"
                className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] px-3 py-2 font-mono text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div className="col-span-5 flex items-center gap-1.5">
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
                Pair Code:
              </span>
              <input
                id="wifi-pair-code-input"
                type="text"
                value={pairCode}
                onChange={(e) => setPairCode(e.target.value)}
                placeholder="Optional (e.g. 482910)"
                className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] px-2.5 py-2 font-mono text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>
          <div className="lg:col-span-4 flex flex-wrap items-center gap-2 lg:justify-end">
            <button
              type="button"
              onClick={handleConnectOrPairWifi}
              disabled={wirelessBusy !== null}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Wifi className="w-3.5 h-3.5" />
              Pair / Connect
            </button>
            <button
              type="button"
              onClick={handleDisconnectWifi}
              disabled={wirelessBusy !== null}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              Disconnect
            </button>
          </div>
        </div>
      </section>

      {/* Main 2-Column Workspace: 5-Tab Settings Panel (8 cols) + Active Sessions (4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <section className="lg:col-span-8 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] flex flex-col">
          {/* 5 Structured Tabs */}
          <div className="border-b border-slate-200 dark:border-slate-800 px-3 pt-2.5 flex items-center gap-1 overflow-x-auto">
            {(
              [
                { id: 'video', label: 'Video & Camera', icon: Monitor },
                { id: 'audio', label: 'Audio', icon: Volume2 },
                { id: 'input', label: 'Input & Control', icon: Gamepad2 },
                { id: 'window', label: 'Window & Recording', icon: Sliders },
                { id: 'advanced', label: 'Connection & Advanced', icon: Settings2 },
              ] as const
            ).map(({ id, label, icon: Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                      : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {label}
                </button>
              );
            })}
          </div>

          <div className="p-5 flex-1 overflow-y-auto max-h-[540px]">
            {/* TAB 1: VIDEO, DISPLAY & CAMERA */}
            {activeTab === 'video' && (
              <div className="space-y-5">
                {settings.otg_mode && (
                  <p className="text-xs text-amber-700 dark:text-amber-400">
                    Pure OTG mode (<code className="font-mono">--otg</code>) is active in Input &amp; Control. Video options are disabled.
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center pb-4 border-b border-slate-100 dark:border-slate-800">
                  <div className="sm:col-span-6">
                    <SwitchRow
                      checked={settings.disable_video}
                      onChange={(v) => updateSetting('disable_video', v)}
                      title="Disable Video (--no-video)"
                      description="Audio-only or HID input-only session."
                      disabled={settings.otg_mode}
                    />
                  </div>
                  <div
                    className={`sm:col-span-6 ${
                      videoDisabled ? 'opacity-45 pointer-events-none' : ''
                    }`}
                  >
                    <span className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                      Video Source (--video-source)
                    </span>
                    <div
                      role="group"
                      aria-label="Video source"
                      className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800"
                    >
                      {(['display', 'camera'] as VideoSource[]).map((src) => (
                        <button
                          key={src}
                          type="button"
                          onClick={() => updateSetting('video_source', src)}
                          className={`py-1.5 text-xs font-semibold rounded-md transition-colors capitalize ${
                            settings.video_source === src
                              ? 'bg-blue-600 text-white'
                              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                          }`}
                        >
                          {src === 'display' ? 'Display' : 'Camera'}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Quality & Hardware Encoding */}
                <div
                  className={`space-y-4 ${
                    videoDisabled ? 'opacity-45 pointer-events-none' : ''
                  }`}
                >
                  <h3 className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                    Stream Quality &amp; Hardware Encoding
                  </h3>

                  {!isCameraSource && (
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                      <div className="sm:col-span-4">
                        <label htmlFor="max-size-select" className="block text-sm font-medium">
                          Resolution
                        </label>
                        <span className="font-mono text-xs text-slate-500">--max-size</span>
                      </div>
                      <div className="sm:col-span-4">
                        <select
                          id="max-size-select"
                          value={settings.max_size}
                          onChange={(e) => updateSetting('max_size', e.target.value)}
                          className={inputCls}
                        >
                          {RESOLUTION_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="sm:col-span-4">
                        <input
                          type="number"
                          min={128}
                          max={7680}
                          disabled={settings.max_size !== 'Custom'}
                          value={settings.custom_max_size}
                          onChange={(e) => updateSetting('custom_max_size', e.target.value)}
                          placeholder="Custom px (128–7680)"
                          className={monoInputCls}
                        />
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                    <div className="sm:col-span-4">
                      <label htmlFor="max-fps-select" className="block text-sm font-medium">
                        Frame Rate
                      </label>
                      <span className="font-mono text-xs text-slate-500">--max-fps</span>
                    </div>
                    <div className="sm:col-span-8">
                      <select
                        id="max-fps-select"
                        value={settings.max_fps}
                        onChange={(e) => updateSetting('max_fps', e.target.value)}
                        className={inputCls}
                      >
                        {FPS_OPTIONS.map((fps) => (
                          <option key={fps} value={fps}>
                            {fps === 'Unlimited' ? 'Unlimited' : `${fps} fps`}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                    <div className="sm:col-span-4">
                      <label htmlFor="video-bitrate-input" className="block text-sm font-medium">
                        Video Bitrate
                      </label>
                      <span className="font-mono text-xs text-slate-500">--video-bit-rate</span>
                    </div>
                    <div className="sm:col-span-8 flex items-center gap-3">
                      <input
                        type="range"
                        min={1}
                        max={50}
                        step={1}
                        value={settings.video_bit_rate}
                        onChange={(e) =>
                          updateSetting('video_bit_rate', Number.parseInt(e.target.value, 10))
                        }
                        aria-label="Video bitrate slider"
                        className="flex-1 accent-blue-600 cursor-pointer"
                      />
                      <div className="flex items-center gap-1.5 shrink-0">
                        <input
                          id="video-bitrate-input"
                          type="number"
                          min={1}
                          max={50}
                          value={settings.video_bit_rate}
                          onChange={(e) => {
                            const num = Number.parseInt(e.target.value, 10);
                            if (!Number.isNaN(num)) {
                              updateSetting('video_bit_rate', Math.max(1, Math.min(50, num)));
                            }
                          }}
                          className="w-16 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] px-2 py-1 text-center font-mono text-xs tabular-nums"
                        />
                        <span className="font-mono text-xs text-slate-500">Mbps</span>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                    <div className="sm:col-span-4">
                      <span className="block text-sm font-medium">Video Codec</span>
                      <span className="font-mono text-xs text-slate-500">--video-codec</span>
                    </div>
                    <div className="sm:col-span-8">
                      <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800">
                        {VIDEO_CODEC_OPTIONS.map((codec) => (
                          <button
                            key={codec}
                            type="button"
                            onClick={() => {
                              updateSetting('video_codec', codec as VideoCodec);
                              updateSetting('video_encoder', 'Auto');
                            }}
                            className={`py-1.5 text-xs font-mono font-semibold uppercase rounded-md transition-colors ${
                              settings.video_codec === codec
                                ? 'bg-blue-600 text-white'
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                            }`}
                          >
                            {codec}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                    <div className="sm:col-span-4">
                      <label htmlFor="video-encoder-select" className="block text-sm font-medium">
                        Hardware Encoder
                      </label>
                      <span className="font-mono text-xs text-slate-500">--video-encoder</span>
                    </div>
                    <div className="sm:col-span-5">
                      <select
                        id="video-encoder-select"
                        value={settings.video_encoder}
                        onChange={(e) => updateSetting('video_encoder', e.target.value)}
                        className={monoInputCls}
                      >
                        <option value="Auto">Auto (Device Default)</option>
                        {videoEncodersForCodec.map((enc) => (
                          <option key={enc.name} value={`${enc.name} (${enc.kind})`}>
                            {enc.name} ({enc.kind})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-3">
                      <button
                        type="button"
                        onClick={handleScanEncoders}
                        disabled={scanningWhat === 'encoders'}
                        className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#161E2E] hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                      >
                        <ScanSearch className="w-3.5 h-3.5" />
                        {scanningWhat === 'encoders' ? 'Scanning...' : 'Scan Encoders'}
                      </button>
                    </div>
                  </div>

                  {/* Display / Virtual Display OR Camera Controls */}
                  {!isCameraSource ? (
                    <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-4">
                      <h3 className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                        Display, Virtual Display &amp; Crop
                      </h3>

                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                        <div className="sm:col-span-4">
                          <label htmlFor="display-id-select" className="block text-sm font-medium">
                            Display ID
                          </label>
                          <span className="font-mono text-xs text-slate-500">--display-id</span>
                        </div>
                        <div className="sm:col-span-5">
                          <select
                            id="display-id-select"
                            disabled={settings.new_display_enabled}
                            value={settings.display_id}
                            onChange={(e) => updateSetting('display_id', e.target.value)}
                            className={monoInputCls}
                          >
                            <option value="Auto (Main)">Auto (Main)</option>
                            {scannedDisplays.map((d) => (
                              <option key={d.id} value={`${d.id} (${d.resolution})`}>
                                {d.id} ({d.resolution})
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="sm:col-span-3">
                          <button
                            type="button"
                            onClick={handleScanDisplays}
                            disabled={scanningWhat === 'displays'}
                            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#161E2E] hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                          >
                            {scanningWhat === 'displays' ? 'Scanning...' : 'Scan Displays'}
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                        <div className="sm:col-span-4">
                          <label className="inline-flex items-center gap-2 text-sm font-medium cursor-pointer">
                            <input
                              type="checkbox"
                              checked={settings.new_display_enabled}
                              onChange={(e) =>
                                updateSetting('new_display_enabled', e.target.checked)
                              }
                              className="w-4 h-4 accent-blue-600"
                            />
                            <span>Virtual Display</span>
                          </label>
                          <span className="block font-mono text-xs text-slate-500">
                            --new-display
                          </span>
                        </div>
                        <div className="sm:col-span-8">
                          <input
                            type="text"
                            disabled={!settings.new_display_enabled}
                            value={settings.new_display_spec}
                            onChange={(e) => updateSetting('new_display_spec', e.target.value)}
                            placeholder="Optional WxH/DPI (e.g. 1920x1080/240)"
                            className={monoInputCls}
                          />
                        </div>
                      </div>

                      {settings.new_display_enabled && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pl-1">
                          <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={settings.no_vd_destroy_content}
                              onChange={(e) =>
                                updateSetting('no_vd_destroy_content', e.target.checked)
                              }
                              className="w-4 h-4 accent-blue-600"
                            />
                            <span>Keep Content (--no-vd-destroy-content)</span>
                          </label>
                          <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={settings.no_vd_system_decorations}
                              onChange={(e) =>
                                updateSetting('no_vd_system_decorations', e.target.checked)
                              }
                              className="w-4 h-4 accent-blue-600"
                            />
                            <span>No System Decor (--no-vd-system-decorations)</span>
                          </label>
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                        <div className="sm:col-span-4">
                          <label htmlFor="start-app-input" className="block text-sm font-medium">
                            Launch App on Start
                          </label>
                          <span className="font-mono text-xs text-slate-500">--start-app</span>
                        </div>
                        <div className="sm:col-span-5">
                          <input
                            id="start-app-input"
                            list="scanned-apps-list"
                            type="text"
                            value={settings.start_app}
                            onChange={(e) => updateSetting('start_app', e.target.value)}
                            placeholder="org.mozilla.firefox or +pkg"
                            className={monoInputCls}
                          />
                          <datalist id="scanned-apps-list">
                            {scannedApps.map((a) => (
                              <option key={a.pkg} value={`${a.name} (${a.pkg})`} />
                            ))}
                          </datalist>
                        </div>
                        <div className="sm:col-span-3">
                          <button
                            type="button"
                            onClick={handleScanApps}
                            disabled={scanningWhat === 'apps'}
                            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#161E2E] hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                          >
                            {scanningWhat === 'apps' ? 'Scanning...' : 'Scan Apps'}
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                        <div className="sm:col-span-4">
                          <label htmlFor="crop-input" className="block text-sm font-medium">
                            Crop Region
                          </label>
                          <span className="font-mono text-xs text-slate-500">--crop</span>
                        </div>
                        <div className="sm:col-span-8">
                          <input
                            id="crop-input"
                            type="text"
                            value={settings.crop}
                            onChange={(e) => updateSetting('crop', e.target.value)}
                            placeholder="width:height:x:y (e.g. 1224:1440:0:0)"
                            className={monoInputCls}
                          />
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-4">
                      <h3 className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                        Camera Mirroring
                      </h3>

                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                        <div className="sm:col-span-4">
                          <label htmlFor="camera-id-select" className="block text-sm font-medium">
                            Camera ID
                          </label>
                          <span className="font-mono text-xs text-slate-500">--camera-id</span>
                        </div>
                        <div className="sm:col-span-5">
                          <select
                            id="camera-id-select"
                            value={settings.camera_id}
                            onChange={(e) => {
                              const val = e.target.value;
                              setSettings((prev) => ({
                                ...prev,
                                camera_id: val,
                                camera_facing: val !== 'Auto' ? 'Auto' : prev.camera_facing,
                              }));
                            }}
                            className={monoInputCls}
                          >
                            <option value="Auto">Auto</option>
                            {scannedCameras.map((c) => (
                              <option
                                key={c.id}
                                value={`ID ${c.id} — ${c.facing} — ${c.size}`}
                              >
                                ID {c.id} — {c.facing} — {c.size}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="sm:col-span-3">
                          <button
                            type="button"
                            onClick={handleScanCameras}
                            disabled={scanningWhat === 'cameras'}
                            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#161E2E] hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                          >
                            {scanningWhat === 'cameras' ? 'Scanning...' : 'Scan Cameras'}
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                        <div className="sm:col-span-4">
                          <label htmlFor="camera-facing" className="block text-sm font-medium">
                            Camera Facing
                          </label>
                          <span className="font-mono text-xs text-slate-500">--camera-facing</span>
                        </div>
                        <div className="sm:col-span-4">
                          <select
                            id="camera-facing"
                            value={settings.camera_facing}
                            onChange={(e) => {
                              const val = e.target.value;
                              setSettings((prev) => ({
                                ...prev,
                                camera_facing: val,
                                camera_id: val !== 'Auto' ? 'Auto' : prev.camera_id,
                              }));
                            }}
                            className={inputCls}
                          >
                            {CAMERA_FACING_OPTIONS.map((f) => (
                              <option key={f} value={f}>
                                {f}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="sm:col-span-4">
                          <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                            <input
                              type="checkbox"
                              checked={settings.camera_high_speed}
                              onChange={(e) =>
                                updateSetting('camera_high_speed', e.target.checked)
                              }
                              className="w-4 h-4 accent-blue-600"
                            />
                            <span>High-Speed (--camera-high-speed)</span>
                          </label>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-xs font-mono text-slate-500 mb-1">
                            --camera-size
                          </label>
                          <input
                            type="text"
                            value={settings.camera_size}
                            onChange={(e) => updateSetting('camera_size', e.target.value)}
                            placeholder="1920x1080"
                            className={monoInputCls}
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-mono text-slate-500 mb-1">
                            --camera-ar
                          </label>
                          <input
                            type="text"
                            value={settings.camera_ar}
                            onChange={(e) => updateSetting('camera_ar', e.target.value)}
                            placeholder="16:9 or sensor"
                            className={monoInputCls}
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-mono text-slate-500 mb-1">
                            --camera-fps
                          </label>
                          <input
                            type="text"
                            value={settings.camera_fps}
                            onChange={(e) => updateSetting('camera_fps', e.target.value)}
                            placeholder="30 or 60"
                            className={monoInputCls}
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Orientation & Buffering */}
                  <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-4">
                    <h3 className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                      Orientation &amp; Buffering
                    </h3>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                      <div className="sm:col-span-4">
                        <label htmlFor="cap-ori" className="block text-sm font-medium">
                          Capture Orientation
                        </label>
                        <span className="font-mono text-xs text-slate-500">
                          --capture-orientation
                        </span>
                      </div>
                      <div className="sm:col-span-4">
                        <select
                          id="cap-ori"
                          value={settings.capture_orientation}
                          onChange={(e) => updateSetting('capture_orientation', e.target.value)}
                          className={inputCls}
                        >
                          {ORIENTATION_OPTIONS.map((o) => (
                            <option key={o} value={o}>
                              {o}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="sm:col-span-4">
                        <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                          <input
                            type="checkbox"
                            checked={settings.lock_capture_orientation}
                            onChange={(e) =>
                              updateSetting('lock_capture_orientation', e.target.checked)
                            }
                            className="w-4 h-4 accent-blue-600"
                          />
                          <span>Lock Orientation (@ prefix)</span>
                        </label>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-mono text-slate-500 mb-1">
                          --display-orientation
                        </label>
                        <select
                          value={settings.display_orientation}
                          onChange={(e) => updateSetting('display_orientation', e.target.value)}
                          className={inputCls}
                        >
                          {ORIENTATION_OPTIONS.map((o) => (
                            <option key={o} value={o}>
                              {o}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-mono text-slate-500 mb-1">
                          --angle (deg)
                        </label>
                        <input
                          type="text"
                          value={settings.angle}
                          onChange={(e) => updateSetting('angle', e.target.value)}
                          placeholder="e.g. 15"
                          className={monoInputCls}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-mono text-slate-500 mb-1">
                          --video-buffer (ms)
                        </label>
                        <input
                          type="text"
                          value={settings.video_buffer}
                          onChange={(e) => updateSetting('video_buffer', e.target.value)}
                          placeholder="e.g. 50"
                          className={monoInputCls}
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-x-6 gap-y-2 pt-1">
                      <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                        <input
                          type="checkbox"
                          checked={settings.print_fps}
                          onChange={(e) => updateSetting('print_fps', e.target.checked)}
                          className="w-4 h-4 accent-blue-600"
                        />
                        <span>Print FPS (--print-fps)</span>
                      </label>
                      <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                        <input
                          type="checkbox"
                          checked={settings.no_downsize_on_error}
                          onChange={(e) => updateSetting('no_downsize_on_error', e.target.checked)}
                          className="w-4 h-4 accent-blue-600"
                        />
                        <span>No Downsize on Error (--no-downsize-on-error)</span>
                      </label>
                      <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                        <input
                          type="checkbox"
                          checked={settings.no_mipmaps}
                          onChange={(e) => updateSetting('no_mipmaps', e.target.checked)}
                          className="w-4 h-4 accent-blue-600"
                        />
                        <span>Disable Mipmaps (--no-mipmaps)</span>
                      </label>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: AUDIO */}
            {activeTab === 'audio' && (
              <div className="space-y-5">
                <div className="pb-4 border-b border-slate-100 dark:border-slate-800">
                  <SwitchRow
                    checked={settings.enable_audio}
                    onChange={(v) => updateSetting('enable_audio', v)}
                    title="Enable Audio Forwarding"
                    description="Unchecking passes --no-audio."
                    disabled={settings.otg_mode}
                  />
                </div>

                <div
                  className={`space-y-4 ${
                    audioDisabled ? 'opacity-45 pointer-events-none' : ''
                  }`}
                >
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                    <div className="sm:col-span-4">
                      <label htmlFor="audio-codec-select" className="block text-sm font-medium">
                        Audio Codec
                      </label>
                      <span className="font-mono text-xs text-slate-500">--audio-codec</span>
                    </div>
                    <div className="sm:col-span-8">
                      <select
                        id="audio-codec-select"
                        value={settings.audio_codec}
                        onChange={(e) => {
                          const nextCodec = e.target.value as AudioCodec;
                          setSettings((prev) => ({
                            ...prev,
                            audio_codec: nextCodec,
                            audio_encoder: 'Auto',
                          }));
                        }}
                        className={monoInputCls}
                      >
                        {AUDIO_CODEC_OPTIONS.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div
                    className={`grid grid-cols-1 sm:grid-cols-12 gap-3 items-center ${
                      settings.audio_codec === 'raw' ? 'opacity-45 pointer-events-none' : ''
                    }`}
                  >
                    <div className="sm:col-span-4">
                      <label htmlFor="audio-bitrate-select" className="block text-sm font-medium">
                        Audio Bitrate
                      </label>
                      <span className="font-mono text-xs text-slate-500">--audio-bit-rate</span>
                    </div>
                    <div className="sm:col-span-8 flex items-center gap-3">
                      <select
                        id="audio-bitrate-select"
                        value={settings.audio_bit_rate}
                        onChange={(e) =>
                          updateSetting('audio_bit_rate', e.target.value as AudioBitrate)
                        }
                        className="w-24 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] px-2.5 py-1.5 font-mono text-xs"
                      >
                        {AUDIO_BITRATE_OPTIONS.map((br) => (
                          <option key={br} value={br}>
                            {br}
                          </option>
                        ))}
                      </select>
                      <input
                        type="range"
                        min={0}
                        max={AUDIO_BITRATE_OPTIONS.length - 1}
                        step={1}
                        value={Math.max(0, AUDIO_BITRATE_OPTIONS.indexOf(settings.audio_bit_rate))}
                        onChange={(e) =>
                          updateSetting(
                            'audio_bit_rate',
                            AUDIO_BITRATE_OPTIONS[Number.parseInt(e.target.value, 10)]
                          )
                        }
                        aria-label="Audio bitrate slider"
                        className="flex-1 accent-blue-600 cursor-pointer"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                    <div className="sm:col-span-4">
                      <label htmlFor="audio-source-select" className="block text-sm font-medium">
                        Audio Source
                      </label>
                      <span className="font-mono text-xs text-slate-500">--audio-source</span>
                    </div>
                    <div className="sm:col-span-8">
                      <select
                        id="audio-source-select"
                        disabled={settings.audio_dup}
                        value={settings.audio_dup ? 'playback' : settings.audio_source}
                        onChange={(e) => updateSetting('audio_source', e.target.value)}
                        className={monoInputCls}
                      >
                        {AUDIO_SOURCE_OPTIONS.map((src) => (
                          <option key={src} value={src}>
                            {src}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Priority Feature: Custom Audio Encoder Toggle + Dropdown + Scanner */}
                  <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
                    <SwitchRow
                      checked={settings.use_custom_audio_encoder}
                      onChange={(v) => updateSetting('use_custom_audio_encoder', v)}
                      title="Use Custom Audio Encoder (--audio-encoder)"
                      description="Select a specific device MediaCodec audio encoder parsed from --list-encoders."
                      disabled={settings.audio_codec === 'raw'}
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                      <div className="sm:col-span-4">
                        <label htmlFor="audio-encoder-select" className="block text-sm font-medium">
                          Audio Encoder
                        </label>
                        <span className="font-mono text-xs text-slate-500">--audio-encoder</span>
                      </div>
                      <div className="sm:col-span-5">
                        <select
                          id="audio-encoder-select"
                          disabled={
                            !settings.use_custom_audio_encoder || settings.audio_codec === 'raw'
                          }
                          value={settings.audio_encoder}
                          onChange={(e) => updateSetting('audio_encoder', e.target.value)}
                          className={monoInputCls}
                        >
                          <option value="Auto">Auto (Device Default)</option>
                          {audioEncodersForCodec.map((enc) => (
                            <option key={enc.name} value={`${enc.name} (${enc.kind})`}>
                              {enc.name} ({enc.kind})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="sm:col-span-3">
                        <button
                          type="button"
                          onClick={handleScanEncoders}
                          disabled={scanningWhat === 'encoders'}
                          className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#161E2E] hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                        >
                          <ScanSearch className="w-3.5 h-3.5" />
                          {scanningWhat === 'encoders' ? 'Scanning...' : 'Scan Audio'}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Audio Duplication & Buffers */}
                  <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-4">
                    <SwitchRow
                      checked={settings.audio_dup}
                      onChange={(v) =>
                        setSettings((prev) => ({
                          ...prev,
                          audio_dup: v,
                          audio_source: v ? 'playback' : prev.audio_source,
                        }))
                      }
                      title="Duplicate Audio to Phone Speaker + PC (--audio-dup)"
                      description="Keeps audio playing on the phone while forwarding to PC (locks source to playback)."
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-mono text-slate-500 mb-1">
                          --audio-buffer (ms, default 50)
                        </label>
                        <input
                          type="text"
                          value={settings.audio_buffer}
                          onChange={(e) => updateSetting('audio_buffer', e.target.value)}
                          placeholder="50"
                          className={monoInputCls}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-mono text-slate-500 mb-1">
                          --audio-output-buffer (ms, default 5)
                        </label>
                        <input
                          type="text"
                          value={settings.audio_output_buffer}
                          onChange={(e) => updateSetting('audio_output_buffer', e.target.value)}
                          placeholder="5"
                          className={monoInputCls}
                        />
                      </div>
                    </div>

                    <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.require_audio}
                        onChange={(e) => updateSetting('require_audio', e.target.checked)}
                        className="w-4 h-4 accent-blue-600"
                      />
                      <span>Fail if Audio Forwarding Cannot Start (--require-audio)</span>
                    </label>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: INPUT & CONTROL (HID, GAMING & OTG) */}
            {activeTab === 'input' && (
              <div className="space-y-5">
                {/* Priority Feature: Prominent Read-Only (--no-control) Switch */}
                <div className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#161E2E] p-4">
                  <SwitchRow
                    checked={settings.no_control}
                    onChange={(v) => updateSetting('no_control', v)}
                    title="Read-Only Mode — Prevent PC Control (--no-control / -n)"
                    description="Blocks mouse clicks, keyboard typing, clipboard sync, and power actions from your PC. Incompatible control flags are automatically omitted."
                    disabled={settings.otg_mode}
                  />
                </div>

                <div className="pb-4 border-b border-slate-100 dark:border-slate-800">
                  <SwitchRow
                    checked={settings.otg_mode}
                    onChange={(v) => updateSetting('otg_mode', v)}
                    title="Pure OTG Mode (--otg)"
                    description="USB-only HID keyboard/mouse/gamepad simulation without USB debugging (disables video & audio)."
                  />
                </div>

                {/* HID Modes */}
                <div
                  className={`space-y-4 ${
                    settings.no_control && !settings.otg_mode
                      ? 'opacity-45 pointer-events-none'
                      : ''
                  }`}
                >
                  <h3 className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                    Keyboard, Mouse &amp; Gamepad Injection
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-mono text-slate-500 mb-1">
                        --keyboard
                      </label>
                      <select
                        value={settings.keyboard_mode}
                        onChange={(e) =>
                          updateSetting('keyboard_mode', e.target.value as InputMode)
                        }
                        className={monoInputCls}
                      >
                        {INPUT_MODE_OPTIONS.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-mono text-slate-500 mb-1">
                        --mouse
                      </label>
                      <select
                        value={settings.mouse_mode}
                        onChange={(e) => updateSetting('mouse_mode', e.target.value as InputMode)}
                        className={monoInputCls}
                      >
                        {INPUT_MODE_OPTIONS.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-mono text-slate-500 mb-1">
                        --gamepad
                      </label>
                      <select
                        value={settings.gamepad_mode}
                        onChange={(e) =>
                          updateSetting('gamepad_mode', e.target.value as GamepadMode)
                        }
                        className={monoInputCls}
                      >
                        {GAMEPAD_MODE_OPTIONS.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                {/* Non-OTG Control Options */}
                <div
                  className={`space-y-4 ${
                    controlFlagsDisabled ? 'opacity-45 pointer-events-none' : ''
                  }`}
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="flex flex-wrap gap-x-5 gap-y-2 items-center">
                      <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                        <input
                          type="checkbox"
                          checked={settings.prefer_text}
                          onChange={(e) => updateSetting('prefer_text', e.target.checked)}
                          className="w-4 h-4 accent-blue-600"
                        />
                        <span>--prefer-text</span>
                      </label>
                      <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                        <input
                          type="checkbox"
                          checked={settings.raw_key_events}
                          onChange={(e) => updateSetting('raw_key_events', e.target.checked)}
                          className="w-4 h-4 accent-blue-600"
                        />
                        <span>--raw-key-events</span>
                      </label>
                      <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                        <input
                          type="checkbox"
                          checked={settings.no_key_repeat}
                          onChange={(e) => updateSetting('no_key_repeat', e.target.checked)}
                          className="w-4 h-4 accent-blue-600"
                        />
                        <span>--no-key-repeat</span>
                      </label>
                      <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                        <input
                          type="checkbox"
                          checked={settings.no_mouse_hover}
                          onChange={(e) => updateSetting('no_mouse_hover', e.target.checked)}
                          className="w-4 h-4 accent-blue-600"
                        />
                        <span>--no-mouse-hover</span>
                      </label>
                    </div>
                    <div>
                      <label className="block text-xs font-mono text-slate-500 mb-1">
                        --mouse-bind
                      </label>
                      <input
                        type="text"
                        value={settings.mouse_bind}
                        onChange={(e) => updateSetting('mouse_bind', e.target.value)}
                        placeholder="e.g. bhsn:++++"
                        className={monoInputCls}
                      />
                    </div>
                  </div>

                  <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
                    <h3 className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                      Device Power, Clipboard &amp; Shortcuts
                    </h3>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {(
                        [
                          ['stay_awake', 'Stay Awake', '--stay-awake'],
                          ['turn_screen_off', 'Turn Screen Off', '--turn-screen-off'],
                          ['show_touches', 'Show Touches', '--show-touches'],
                          ['power_off_on_close', 'Power Off on Close', '--power-off-on-close'],
                          ['no_power_on', "Don't Wake on Start", '--no-power-on'],
                          [
                            'no_clipboard_autosync',
                            'No Clipboard Auto-Sync',
                            '--no-clipboard-autosync',
                          ],
                          ['legacy_paste', 'Legacy Paste', '--legacy-paste'],
                        ] as const
                      ).map(([key, title, flag]) => (
                        <label
                          key={key}
                          className="flex items-start gap-2.5 p-2.5 rounded-md border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-[#161E2E] cursor-pointer transition-colors"
                        >
                          <input
                            type="checkbox"
                            checked={settings[key]}
                            onChange={(e) => updateSetting(key, e.target.checked)}
                            className="mt-0.5 w-4 h-4 accent-blue-600"
                          />
                          <span className="min-w-0">
                            <span className="block text-xs font-medium">{title}</span>
                            <span className="block font-mono text-[11px] text-slate-500">
                              {flag}
                            </span>
                          </span>
                        </label>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      <div>
                        <label className="block text-xs font-mono text-slate-500 mb-1">
                          --screen-off-timeout (seconds)
                        </label>
                        <input
                          type="text"
                          value={settings.screen_off_timeout}
                          onChange={(e) => updateSetting('screen_off_timeout', e.target.value)}
                          placeholder="e.g. 300"
                          className={monoInputCls}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-mono text-slate-500 mb-1">
                          --shortcut-mod
                        </label>
                        <select
                          value={settings.shortcut_mod}
                          onChange={(e) => updateSetting('shortcut_mod', e.target.value)}
                          className={monoInputCls}
                        >
                          {SHORTCUT_MOD_OPTIONS.map((m) => (
                            <option key={m} value={m}>
                              {m}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: WINDOW & RECORDING */}
            {activeTab === 'window' && (
              <div
                className={`space-y-5 ${
                  settings.otg_mode ? 'opacity-45 pointer-events-none' : ''
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                      Window Behavior &amp; Geometry
                    </h3>
                    <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.no_window}
                        onChange={(e) => updateSetting('no_window', e.target.checked)}
                        className="w-4 h-4 accent-blue-600"
                      />
                      <span>Headless / No Window (--no-window)</span>
                    </label>
                  </div>

                  <div
                    className={`space-y-3 ${
                      settings.no_window ? 'opacity-45 pointer-events-none' : ''
                    }`}
                  >
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {(
                        [
                          ['always_on_top', 'Always on Top'],
                          ['window_borderless', 'Borderless'],
                          ['fullscreen', 'Fullscreen'],
                          ['disable_screensaver', 'No Screensaver'],
                        ] as const
                      ).map(([key, label]) => (
                        <label
                          key={key}
                          className="inline-flex items-center gap-2 p-2.5 rounded-md border border-slate-200 dark:border-slate-800 text-xs font-medium cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={settings[key]}
                            onChange={(e) => updateSetting(key, e.target.checked)}
                            className="w-4 h-4 accent-blue-600"
                          />
                          <span>{label}</span>
                        </label>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-mono text-slate-500 mb-1">
                          --window-title
                        </label>
                        <input
                          type="text"
                          value={settings.window_title}
                          onChange={(e) => updateSetting('window_title', e.target.value)}
                          placeholder="Custom window title"
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-mono text-slate-500 mb-1">
                          --render-driver
                        </label>
                        <select
                          value={settings.render_driver}
                          onChange={(e) => updateSetting('render_driver', e.target.value)}
                          className={monoInputCls}
                        >
                          {RENDER_DRIVER_OPTIONS.map((d) => (
                            <option key={d} value={d}>
                              {d}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {(
                        [
                          ['window_x', '--window-x'],
                          ['window_y', '--window-y'],
                          ['window_width', '--window-width'],
                          ['window_height', '--window-height'],
                        ] as const
                      ).map(([key, label]) => (
                        <div key={key}>
                          <label className="block text-xs font-mono text-slate-500 mb-1">
                            {label}
                          </label>
                          <input
                            type="text"
                            value={settings[key]}
                            onChange={(e) => updateSetting(key, e.target.value)}
                            placeholder="auto"
                            className={monoInputCls}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Recording */}
                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
                  <h3 className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                    Screen &amp; Audio Recording
                  </h3>

                  <label className="inline-flex items-center gap-2.5 text-sm font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.record_enabled}
                      onChange={(e) => updateSetting('record_enabled', e.target.checked)}
                      className="w-4 h-4 accent-blue-600"
                    />
                    <span>Record Stream</span>
                    <span className="font-mono text-xs text-slate-500">--record</span>
                  </label>

                  <div className="space-y-2">
                    <label
                      htmlFor="record-dir-input"
                      className="block text-xs font-semibold text-slate-600 dark:text-slate-300"
                    >
                      Recordings Folder
                    </label>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        id="record-dir-input"
                        type="text"
                        value={settings.record_dir}
                        onChange={(e) => updateSetting('record_dir', e.target.value)}
                        placeholder="C:\Users\Public\Videos\HUBscrcpy"
                        className="flex-1 min-w-[220px] rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] px-3 py-1.5 font-mono text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!bridge) {
                            updateSetting('record_dir', DEFAULT_RECORD_DIR);
                            return;
                          }
                          void bridge
                            .pickFolder('Select Recordings Folder', settings.record_dir || undefined)
                            .then((picked) => {
                              if (picked) updateSetting('record_dir', picked);
                            });
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#161E2E] text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                      >
                        <FolderOpen className="w-3.5 h-3.5" />
                        Browse Folder
                      </button>
                    </div>
                    <p className="font-mono text-xs text-slate-500 dark:text-slate-400 break-all">
                      {settings.record_enabled
                        ? previewRecordPath
                          ? `Next file: ${previewRecordPath.split(/[\\/]/).pop()}`
                          : 'Choose a folder to auto-generate recording filenames.'
                        : 'Filenames are generated automatically with device name and timestamp on each recording.'}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-mono text-slate-500 mb-1">
                        --record-format
                      </label>
                      <select
                        disabled={!settings.record_enabled}
                        value={settings.record_format}
                        onChange={(e) => updateSetting('record_format', e.target.value)}
                        className={monoInputCls}
                      >
                        {RECORD_FORMAT_OPTIONS.map((f) => (
                          <option key={f} value={f}>
                            {f}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-mono text-slate-500 mb-1">
                        --record-orientation
                      </label>
                      <select
                        disabled={!settings.record_enabled}
                        value={settings.record_orientation}
                        onChange={(e) => updateSetting('record_orientation', e.target.value)}
                        className={inputCls}
                      >
                        {ORIENTATION_OPTIONS.map((o) => (
                          <option key={o} value={o}>
                            {o}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-mono text-slate-500 mb-1">
                        --time-limit (sec)
                      </label>
                      <input
                        type="text"
                        value={settings.time_limit}
                        onChange={(e) => updateSetting('time_limit', e.target.value)}
                        placeholder="e.g. 120"
                        className={monoInputCls}
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-x-5 gap-y-2 pt-1">
                    <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.no_playback}
                        onChange={(e) => updateSetting('no_playback', e.target.checked)}
                        className="w-4 h-4 accent-blue-600"
                      />
                      <span>No Local Playback (--no-playback)</span>
                    </label>
                    <label
                      className={`inline-flex items-center gap-2 text-xs cursor-pointer ${
                        settings.no_playback ? 'opacity-45 pointer-events-none' : ''
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={settings.no_video_playback}
                        onChange={(e) => updateSetting('no_video_playback', e.target.checked)}
                        className="w-4 h-4 accent-blue-600"
                      />
                      <span>--no-video-playback</span>
                    </label>
                    <label
                      className={`inline-flex items-center gap-2 text-xs cursor-pointer ${
                        settings.no_playback ? 'opacity-45 pointer-events-none' : ''
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={settings.no_audio_playback}
                        onChange={(e) => updateSetting('no_audio_playback', e.target.checked)}
                        className="w-4 h-4 accent-blue-600"
                      />
                      <span>--no-audio-playback</span>
                    </label>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 5: CONNECTION & ADVANCED */}
            {activeTab === 'advanced' && (
              <div className="space-y-4">
                <h3 className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                  ADB Tunnel, Drag-and-Drop Push &amp; Diagnostics
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-mono text-slate-500 mb-1">
                      --push-target
                    </label>
                    <input
                      type="text"
                      value={settings.push_target}
                      onChange={(e) => updateSetting('push_target', e.target.value)}
                      placeholder="/sdcard/Download/"
                      className={monoInputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-mono text-slate-500 mb-1">
                      --port (range)
                    </label>
                    <input
                      type="text"
                      value={settings.port_range}
                      onChange={(e) => updateSetting('port_range', e.target.value)}
                      placeholder="27183:27199"
                      className={monoInputCls}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-mono text-slate-500 mb-1">
                      --pause-on-exit
                    </label>
                    <select
                      value={settings.pause_on_exit}
                      onChange={(e) => updateSetting('pause_on_exit', e.target.value)}
                      className={monoInputCls}
                    >
                      {PAUSE_ON_EXIT_OPTIONS.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-mono text-slate-500 mb-1">
                      --verbosity
                    </label>
                    <select
                      value={settings.verbosity}
                      onChange={(e) => updateSetting('verbosity', e.target.value)}
                      className={monoInputCls}
                    >
                      {VERBOSITY_OPTIONS.map((v) => (
                        <option key={v} value={v}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap gap-x-6 gap-y-2 pt-1">
                  <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.force_adb_forward}
                      onChange={(e) => updateSetting('force_adb_forward', e.target.checked)}
                      className="w-4 h-4 accent-blue-600"
                    />
                    <span>Force ADB Forward (--force-adb-forward)</span>
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.kill_adb_on_close}
                      onChange={(e) => updateSetting('kill_adb_on_close', e.target.checked)}
                      className="w-4 h-4 accent-blue-600"
                    />
                    <span>Kill ADB on Close (--kill-adb-on-close)</span>
                  </label>
                </div>

                <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                  <label className="block text-sm font-medium mb-1">Custom Extra Flags</label>
                  <input
                    type="text"
                    value={settings.extra_flags}
                    onChange={(e) => updateSetting('extra_flags', e.target.value)}
                    placeholder="Appended verbatim (e.g. --video-codec-options=profile=1)"
                    className={monoInputCls}
                  />
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Right: Multi-Instance Active Sessions Panel */}
        <section className="lg:col-span-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] flex flex-col">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              Active Sessions ({sessions.length})
            </h2>
            <button
              type="button"
              disabled={sessions.length === 0}
              onClick={handleStopAllSessions}
              className="px-2.5 py-1 text-xs font-medium rounded-md bg-red-600/10 text-red-700 dark:text-red-400 hover:bg-red-600 hover:text-white disabled:opacity-35 transition-colors whitespace-nowrap shrink-0"
            >
              Stop All
            </button>
          </div>

          <div className="p-4 flex-1 overflow-y-auto max-h-[540px]">
            {sessions.length === 0 ? (
              <div className="h-full flex flex-col justify-center py-8 text-left space-y-2">
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  No active scrcpy instances
                </p>
                <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  Configure your stream options or select one of the 6 built-in presets, then click Launch scrcpy. Multiple devices can run simultaneously.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {sessions.map((session) => (
                  <li key={session.id} className="py-3 first:pt-0 last:pb-0 space-y-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {session.deviceLabel}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 mt-0.5">
                        <span>{session.serial}</span>
                        <span aria-hidden="true">·</span>
                        <span>PID {session.pid}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatElapsed(session.startedAt, nowTick)}</span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {session.summary}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleStopSession(session)}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-red-600 text-white hover:bg-red-700 transition-colors whitespace-nowrap"
                    >
                      <Square className="w-3 h-3 fill-current" />
                      Stop / Kill Session
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      {/* Bottom Action Bar: 6 Built-in + Custom Presets, Live CLI Preview, Launch CTA */}
      <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <label
            htmlFor="preset-select"
            className="text-xs font-semibold text-slate-600 dark:text-slate-300 w-16 shrink-0"
          >
            Presets
          </label>
          <select
            id="preset-select"
            value={selectedPreset}
            onChange={(e) => handleLoadPreset(e.target.value)}
            className="flex-1 min-w-[240px] rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            {presetNames.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>

          {savingPresetMode ? (
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newPresetName}
                onChange={(e) => setNewPresetName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSavePreset();
                  if (e.key === 'Escape') setSavingPresetMode(false);
                }}
                placeholder="Preset name..."
                autoFocus
                className="w-44 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0F17] px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              <button
                type="button"
                onClick={handleSavePreset}
                className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium rounded-md bg-blue-600 text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
              >
                <Save className="w-3.5 h-3.5" />
                Save
              </button>
              <button
                type="button"
                onClick={() => {
                  setSavingPresetMode(false);
                  setNewPresetName('');
                }}
                className="px-2.5 py-2 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                Cancel
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setSavingPresetMode(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#161E2E] text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                Save Preset
              </button>
              <button
                type="button"
                disabled={isBuiltinSelected}
                onClick={handleDeletePreset}
                title={
                  isBuiltinSelected
                    ? 'Built-in default presets cannot be deleted'
                    : 'Delete selected custom preset'
                }
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-red-600 hover:text-white hover:border-red-600 disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:text-slate-500 transition-colors whitespace-nowrap shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete
              </button>
            </div>
          )}
        </div>

        {validationErrors.length > 0 && (
          <div
            role="alert"
            className="rounded-md border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 text-xs text-red-800 dark:text-red-300 flex items-start gap-2.5"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <ul className="space-y-1">
              {validationErrors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-3 pt-1 border-t border-slate-100 dark:border-slate-800">
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Live CLI Command Preview
              </span>
              <span className="text-xs font-mono text-slate-400 dark:text-slate-500 tabular-nums">
                {cliArgs.length} args
              </span>
            </div>
            <div className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B0F17] px-3 py-2.5 font-mono text-xs text-slate-900 dark:text-slate-100 overflow-x-auto whitespace-nowrap">
              {cliPreview}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 lg:self-end">
            <button
              type="button"
              onClick={handleCopyCommand}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#161E2E] text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              {copiedCmd ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copy Command
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleLaunchScrcpy}
              className="inline-flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-semibold rounded-md bg-blue-600 text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
            >
              <Play className="w-4 h-4 fill-current" />
              Launch scrcpy
            </button>
          </div>
        </div>
      </section>

      {/* Collapsible Console Logs Drawer */}
      <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
        <div className="px-4 py-2.5 flex items-center justify-between gap-2 bg-slate-50 dark:bg-[#161E2E]">
          <button
            type="button"
            onClick={() => setConsoleOpen((prev) => !prev)}
            className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:text-blue-600 dark:hover:text-blue-400 transition-colors whitespace-nowrap"
          >
            <Terminal className="w-3.5 h-3.5" />
            <span>Console Logs</span>
            <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
              ({logs.length})
            </span>
            {consoleOpen ? (
              <ChevronDown className="w-3.5 h-3.5" />
            ) : (
              <ChevronUp className="w-3.5 h-3.5" />
            )}
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyLogs}
              className="px-2.5 py-1 text-xs font-medium rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              {copiedLogs ? 'Copied' : 'Copy Logs'}
            </button>
            <button
              type="button"
              onClick={() => setLogs([])}
              className="px-2.5 py-1 text-xs font-medium rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              Clear
            </button>
          </div>
        </div>

        {consoleOpen && (
          <div className="border-t border-slate-200 dark:border-slate-800 bg-[#0B0F17] text-slate-200 p-3.5 font-mono text-xs h-44 overflow-y-auto space-y-1">
            {logs.length === 0 ? (
              <p className="text-slate-500">
                Console output cleared. Run ADB actions, device scanners, or launch scrcpy to inspect stdout/stderr.
              </p>
            ) : (
              logs.map((entry) => {
                const colorClass =
                  entry.level === 'error'
                    ? 'text-red-400'
                    : entry.level === 'warn'
                      ? 'text-amber-400'
                      : entry.level === 'success'
                        ? 'text-emerald-400'
                        : entry.level === 'cmd'
                          ? 'text-sky-300'
                          : 'text-slate-300';
                return (
                  <div key={entry.id} className="leading-relaxed whitespace-pre-wrap break-all">
                    <span className="text-slate-500 tabular-nums">[{entry.timestamp}]</span>{' '}
                    <span className="text-slate-400">[{entry.source}]</span>{' '}
                    <span className={colorClass}>{entry.message}</span>
                  </div>
                );
              })
            )}
            <div ref={consoleEndRef} />
          </div>
        )}
      </section>
    </div>
  );
};
