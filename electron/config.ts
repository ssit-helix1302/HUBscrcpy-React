import fs from 'fs';
import os from 'os';
import path from 'path';

export interface AppConfig {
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

export function getConfigDir(): string {
  const base =
    process.platform === 'win32'
      ? process.env.LOCALAPPDATA || os.homedir()
      : process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config');
  const dir = path.join(base, 'HUBscrcpy');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function getConfigPath(): string {
  return path.join(getConfigDir(), 'config.json');
}

export function getPresetsPath(): string {
  return path.join(getConfigDir(), 'presets.json');
}

export function defaultRecordingsDir(): string {
  return path.join(os.homedir(), 'Videos', 'HUBscrcpy');
}

export function defaultConfig(): AppConfig {
  return {
    scrcpy_folder: '',
    record_dir: defaultRecordingsDir(),
    appearance_mode: 'Dark',
    last_preset: 'Balanced (8M, 60fps)',
    console_open: false,
  };
}

export function loadConfig(): AppConfig {
  const defaults = defaultConfig();
  const cfgPath = getConfigPath();
  try {
    if (!fs.existsSync(cfgPath)) return defaults;
    const raw = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as Partial<AppConfig>;
    return {
      scrcpy_folder: typeof raw.scrcpy_folder === 'string' ? raw.scrcpy_folder : defaults.scrcpy_folder,
      record_dir: typeof raw.record_dir === 'string' && raw.record_dir.trim() ? raw.record_dir : defaults.record_dir,
      appearance_mode: raw.appearance_mode === 'Light' ? 'Light' : 'Dark',
      last_preset: typeof raw.last_preset === 'string' && raw.last_preset.trim() ? raw.last_preset : defaults.last_preset,
      console_open: Boolean(raw.console_open),
    };
  } catch {
    return defaults;
  }
}

export function saveConfig(partial: Partial<AppConfig>): AppConfig {
  const merged: AppConfig = {
    ...loadConfig(),
    ...partial,
  };
  fs.writeFileSync(getConfigPath(), JSON.stringify(merged, null, 2), 'utf-8');
  return merged;
}

export function loadCustomPresets(): Record<string, Record<string, unknown>> {
  const pPath = getPresetsPath();
  try {
    if (!fs.existsSync(pPath)) return {};
    const raw = JSON.parse(fs.readFileSync(pPath, 'utf-8'));
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      return raw as Record<string, Record<string, unknown>>;
    }
  } catch {
    // ignore corrupt file
  }
  return {};
}

export function saveCustomPresets(presets: Record<string, Record<string, unknown>>): void {
  fs.writeFileSync(getPresetsPath(), JSON.stringify(presets, null, 2), 'utf-8');
}

function exeNames(baseName: string): string[] {
  return process.platform === 'win32'
    ? [`${baseName}.exe`, baseName]
    : [baseName, `${baseName}.exe`];
}

function ensureExecutable(filePath: string): void {
  if (process.platform === 'win32') return;
  try {
    fs.accessSync(filePath, fs.constants.X_OK);
  } catch {
    try {
      const mode = fs.statSync(filePath).mode;
      fs.chmodSync(filePath, mode | 0o755);
    } catch {
      // ignore chmod failures on read-only paths
    }
  }
}

export function findInFolder(folder: string, baseName: string): string | null {
  if (!folder) return null;
  try {
    if (!fs.statSync(folder).isDirectory()) return null;
  } catch {
    return null;
  }
  for (const name of exeNames(baseName)) {
    const candidate = path.join(folder, name);
    try {
      if (fs.statSync(candidate).isFile()) {
        ensureExecutable(candidate);
        return path.resolve(candidate);
      }
    } catch {
      // continue
    }
  }
  return null;
}

function findInSystemPath(baseName: string): string | null {
  const envPath = process.env.PATH || '';
  const parts = envPath.split(path.delimiter).filter(Boolean);
  for (const dir of parts) {
    const found = findInFolder(dir, baseName);
    if (found) return found;
  }
  return null;
}

function getBundledCandidates(): string[] {
  const candidates: string[] = [];
  if (process.resourcesPath) {
    candidates.push(path.join(process.resourcesPath, 'scrcpy'));
  }
  candidates.push(path.resolve(__dirname, '..', 'resources', 'scrcpy'));
  candidates.push(path.resolve(process.cwd(), 'resources', 'scrcpy'));
  return Array.from(new Set(candidates));
}

export function resolveBinaries(configuredFolder: string): BinaryPaths {
  // 1. User-configured folder override
  if (configuredFolder && configuredFolder.trim()) {
    const scrcpyPath = findInFolder(configuredFolder.trim(), 'scrcpy');
    const adbPath = findInFolder(configuredFolder.trim(), 'adb');
    if (scrcpyPath || adbPath) {
      return {
        folder: path.resolve(configuredFolder.trim()),
        scrcpyPath,
        adbPath: adbPath || findInSystemPath('adb'),
        source: 'configured',
      };
    }
  }

  // 2. Bundled scrcpy directory
  for (const dir of getBundledCandidates()) {
    const scrcpyPath = findInFolder(dir, 'scrcpy');
    const adbPath = findInFolder(dir, 'adb');
    const serverPath = path.join(dir, 'scrcpy-server');
    if (scrcpyPath && adbPath && fs.existsSync(serverPath)) {
      return {
        folder: dir,
        scrcpyPath,
        adbPath,
        source: 'bundled',
      };
    }
  }

  // 3. System PATH fallback
  const pathScrcpy = findInSystemPath('scrcpy');
  const pathAdb = findInSystemPath('adb');
  if (pathScrcpy || pathAdb) {
    return {
      folder: pathScrcpy ? path.dirname(pathScrcpy) : pathAdb ? path.dirname(pathAdb) : '',
      scrcpyPath: pathScrcpy,
      adbPath: pathAdb,
      source: 'path',
    };
  }

  return {
    folder: configuredFolder || '',
    scrcpyPath: null,
    adbPath: null,
    source: 'missing',
  };
}
