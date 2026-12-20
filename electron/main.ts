import { app, BrowserWindow, clipboard, dialog, ipcMain } from 'electron';
import path from 'path';
import {
  AppConfig,
  loadConfig,
  loadCustomPresets,
  resolveBinaries,
  saveConfig,
  saveCustomPresets,
} from './config';
import { ScrcpyRunner } from './scrcpyRunner';

let mainWindow: BrowserWindow | null = null;

const runner = new ScrcpyRunner(
  (logEvent) => {
    mainWindow?.webContents.send('hub:log', logEvent);
  },
  (sessions) => {
    mainWindow?.webContents.send('hub:sessions', sessions);
  }
);

function syncBinaries(configuredFolder: string) {
  const bins = resolveBinaries(configuredFolder);
  runner.setBinaries(bins.scrcpyPath, bins.adbPath);
  return bins;
}

function createWindow(): void {
  const iconFile =
    process.platform === 'win32'
      ? path.join(__dirname, '..', 'assets', 'icon.ico')
      : path.join(__dirname, '..', 'assets', 'icon.png');

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 960,
    minHeight: 640,
    title: 'HUBscrcpy',
    icon: iconFile,
    backgroundColor: '#0B0F17',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown' || !(input.control || input.meta) || input.alt) {
      return;
    }
    const wc = mainWindow?.webContents;
    if (!wc) return;

    const current = wc.getZoomFactor();
    if (input.key === '=' || input.key === '+' || input.code === 'NumpadAdd') {
      wc.setZoomFactor(Math.min(2.5, Math.round((current + 0.1) * 10) / 10));
      event.preventDefault();
    } else if (input.key === '-' || input.key === '_' || input.code === 'NumpadSubtract') {
      wc.setZoomFactor(Math.max(0.5, Math.round((current - 0.1) * 10) / 10));
      event.preventDefault();
    } else if (input.key === '0' || input.code === 'Numpad0') {
      wc.setZoomFactor(1);
      event.preventDefault();
    }
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    void mainWindow.loadURL(devUrl);
  } else {
    void mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function registerIpcHandlers(): void {
  ipcMain.handle('hub:get-state', () => {
    const config = loadConfig();
    const binaries = syncBinaries(config.scrcpy_folder);
    const customPresets = loadCustomPresets();
    return {
      platform: process.platform,
      config,
      binaries,
      customPresets,
      sessions: runner.getSessions(),
    };
  });

  ipcMain.handle('hub:save-config', (_event, partial: Partial<AppConfig>) => {
    const updated = saveConfig(partial);
    const binaries = syncBinaries(updated.scrcpy_folder);
    return { config: updated, binaries };
  });

  ipcMain.handle('hub:save-presets', (_event, presets: Record<string, Record<string, unknown>>) => {
    saveCustomPresets(presets);
    return true;
  });

  ipcMain.handle('hub:pick-folder', async (_event, title?: string, defaultPath?: string) => {
    if (!mainWindow) return null;
    const result = await dialog.showOpenDialog(mainWindow, {
      title: title || 'Select Folder',
      defaultPath: defaultPath || undefined,
      properties: ['openDirectory', 'createDirectory'],
    });
    if (result.canceled || result.filePaths.length === 0) return null;
    return result.filePaths[0];
  });

  ipcMain.handle('hub:copy-text', (_event, text: string) => {
    clipboard.writeText(text);
    return true;
  });

  ipcMain.handle('hub:list-devices', () => runner.listDevices());
  ipcMain.handle('hub:switch-tcpip', (_event, serial: string, port?: number) =>
    runner.switchUsbToTcpip(serial, port)
  );
  ipcMain.handle('hub:switch-usb', (_event, serial: string) => runner.switchToUsb(serial));
  ipcMain.handle('hub:connect-wifi', (_event, address: string) => runner.connectWifi(address));
  ipcMain.handle('hub:pair-connect-wifi', (_event, address: string, code: string) =>
    runner.pairAndConnectWifi(address, code)
  );
  ipcMain.handle('hub:disconnect-wifi', (_event, address: string) => runner.disconnectWifi(address));
  ipcMain.handle('hub:scan-encoders', (_event, serial: string) => runner.scanEncoders(serial));
  ipcMain.handle('hub:scan-displays', (_event, serial: string) => runner.scanDisplays(serial));
  ipcMain.handle('hub:scan-cameras', (_event, serial: string) => runner.scanCameras(serial));
  ipcMain.handle('hub:scan-apps', (_event, serial: string) => runner.scanApps(serial));
  ipcMain.handle(
    'hub:launch-session',
    (
      _event,
      params: {
        args: string[];
        serial: string;
        deviceLabel: string;
        summary: string;
        recordDir?: string;
      }
    ) => runner.launchSession(params)
  );
  ipcMain.handle('hub:stop-session', (_event, sessionId: string) => runner.stopSession(sessionId));
  ipcMain.handle('hub:stop-all-sessions', () => {
    runner.stopAllSessions();
    return true;
  });
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  void app.whenReady().then(() => {
    registerIpcHandlers();
    createWindow();
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('before-quit', () => {
    runner.stopAllSessions();
  });

  app.on('window-all-closed', () => {
    runner.stopAllSessions();
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
