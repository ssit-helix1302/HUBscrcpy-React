import { contextBridge, ipcRenderer } from 'electron';

export interface HubScrcpyAPI {
  platform: NodeJS.Platform;
  getState: () => Promise<unknown>;
  saveConfig: (partial: Record<string, unknown>) => Promise<unknown>;
  savePresets: (presets: Record<string, Record<string, unknown>>) => Promise<boolean>;
  pickFolder: (title?: string, defaultPath?: string) => Promise<string | null>;
  copyText: (text: string) => Promise<boolean>;
  listDevices: () => Promise<unknown>;
  switchUsbToTcpip: (serial: string, port?: number) => Promise<unknown>;
  switchToUsb: (serial: string) => Promise<unknown>;
  connectWifi: (address: string) => Promise<unknown>;
  pairAndConnectWifi: (address: string, code: string) => Promise<unknown>;
  disconnectWifi: (address: string) => Promise<unknown>;
  scanEncoders: (serial: string) => Promise<unknown>;
  scanDisplays: (serial: string) => Promise<unknown>;
  scanCameras: (serial: string) => Promise<unknown>;
  scanApps: (serial: string) => Promise<unknown>;
  launchSession: (params: {
    args: string[];
    serial: string;
    deviceLabel: string;
    summary: string;
    recordDir?: string;
  }) => Promise<unknown>;
  stopSession: (sessionId: string) => Promise<boolean>;
  stopAllSessions: () => Promise<boolean>;
  onLog: (callback: (payload: unknown) => void) => () => void;
  onSessionsChanged: (callback: (sessions: unknown[]) => void) => () => void;
}

const api: HubScrcpyAPI = {
  platform: process.platform,
  getState: () => ipcRenderer.invoke('hub:get-state'),
  saveConfig: (partial) => ipcRenderer.invoke('hub:save-config', partial),
  savePresets: (presets) => ipcRenderer.invoke('hub:save-presets', presets),
  pickFolder: (title, defaultPath) => ipcRenderer.invoke('hub:pick-folder', title, defaultPath),
  copyText: (text) => ipcRenderer.invoke('hub:copy-text', text),
  listDevices: () => ipcRenderer.invoke('hub:list-devices'),
  switchUsbToTcpip: (serial, port) => ipcRenderer.invoke('hub:switch-tcpip', serial, port),
  switchToUsb: (serial) => ipcRenderer.invoke('hub:switch-usb', serial),
  connectWifi: (address) => ipcRenderer.invoke('hub:connect-wifi', address),
  pairAndConnectWifi: (address, code) => ipcRenderer.invoke('hub:pair-connect-wifi', address, code),
  disconnectWifi: (address) => ipcRenderer.invoke('hub:disconnect-wifi', address),
  scanEncoders: (serial) => ipcRenderer.invoke('hub:scan-encoders', serial),
  scanDisplays: (serial) => ipcRenderer.invoke('hub:scan-displays', serial),
  scanCameras: (serial) => ipcRenderer.invoke('hub:scan-cameras', serial),
  scanApps: (serial) => ipcRenderer.invoke('hub:scan-apps', serial),
  launchSession: (params) => ipcRenderer.invoke('hub:launch-session', params),
  stopSession: (sessionId) => ipcRenderer.invoke('hub:stop-session', sessionId),
  stopAllSessions: () => ipcRenderer.invoke('hub:stop-all-sessions'),
  onLog: (callback) => {
    const listener = (_event: Electron.IpcRendererEvent, payload: unknown) => callback(payload);
    ipcRenderer.on('hub:log', listener);
    return () => ipcRenderer.removeListener('hub:log', listener);
  },
  onSessionsChanged: (callback) => {
    const listener = (_event: Electron.IpcRendererEvent, sessions: unknown[]) => callback(sessions);
    ipcRenderer.on('hub:sessions', listener);
    return () => ipcRenderer.removeListener('hub:sessions', listener);
  },
};

contextBridge.exposeInMainWorld('hubscrcpy', api);
