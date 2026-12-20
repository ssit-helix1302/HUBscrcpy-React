import type {
  ActiveSession,
  AdbDevice,
  AppScanOption,
  AudioEncoderOption,
  CameraScanOption,
  DisplayScanOption,
  LogLine,
  ScrcpySettings,
  VideoEncoderOption,
} from './scrcpyConfig';

export interface DesktopConfig {
  scrcpy_folder: string;
  record_dir: string;
  appearance_mode: 'Dark' | 'Light';
  last_preset: string;
  console_open: boolean;
}

export interface BinaryPaths {
  folder: string;
  scrcpyPath: string | null;
  adbPath: string | null;
  source: 'bundled' | 'configured' | 'path' | 'missing';
}

export interface DesktopState {
  platform: string;
  config: DesktopConfig;
  binaries: BinaryPaths;
  customPresets: Record<string, Partial<ScrcpySettings>>;
  sessions: ActiveSession[];
}

export interface DeviceListResult {
  devices: AdbDevice[];
  error: string | null;
}

export interface ActionResult {
  ok: boolean;
  message: string;
  target?: string;
  ipAddress?: string | null;
}

export interface EncoderScanResult {
  video: VideoEncoderOption[];
  audio: AudioEncoderOption[];
}

export interface LaunchSessionResult {
  ok: boolean;
  session?: ActiveSession;
  error?: string;
}

export interface HubScrcpyBridge {
  platform: string;
  getState: () => Promise<DesktopState>;
  saveConfig: (partial: Partial<DesktopConfig>) => Promise<{ config: DesktopConfig; binaries: BinaryPaths }>;
  savePresets: (presets: Record<string, ScrcpySettings>) => Promise<boolean>;
  pickFolder: (title?: string, defaultPath?: string) => Promise<string | null>;
  copyText: (text: string) => Promise<boolean>;
  listDevices: () => Promise<DeviceListResult>;
  switchUsbToTcpip: (serial: string, port?: number) => Promise<ActionResult>;
  switchToUsb: (serial: string) => Promise<ActionResult>;
  connectWifi: (address: string) => Promise<ActionResult>;
  pairAndConnectWifi: (address: string, code: string) => Promise<ActionResult>;
  disconnectWifi: (address: string) => Promise<ActionResult>;
  scanEncoders: (serial: string) => Promise<EncoderScanResult>;
  scanDisplays: (serial: string) => Promise<DisplayScanOption[]>;
  scanCameras: (serial: string) => Promise<CameraScanOption[]>;
  scanApps: (serial: string) => Promise<AppScanOption[]>;
  launchSession: (params: {
    args: string[];
    serial: string;
    deviceLabel: string;
    summary: string;
    recordDir?: string;
  }) => Promise<LaunchSessionResult>;
  stopSession: (sessionId: string) => Promise<boolean>;
  stopAllSessions: () => Promise<boolean>;
  onLog: (callback: (payload: LogLine) => void) => () => void;
  onSessionsChanged: (callback: (sessions: ActiveSession[]) => void) => () => void;
}

declare global {
  interface Window {
    hubscrcpy?: HubScrcpyBridge;
  }
}

export function getDesktopBridge(): HubScrcpyBridge | null {
  return typeof window !== 'undefined' && window.hubscrcpy ? window.hubscrcpy : null;
}

export function isElectron(): boolean {
  return getDesktopBridge() !== null;
}
