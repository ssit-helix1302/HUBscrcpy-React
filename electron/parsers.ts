import path from 'path';

export interface ParsedDevice {
  serial: string;
  state: 'device' | 'unauthorized' | 'offline';
  model: string;
  device: string;
  product: string;
  transportId: string;
  connection: 'USB' | 'Wi-Fi';
}

export interface ParsedEncoderEntry {
  codec: string;
  name: string;
  kind: 'hw' | 'sw' | 'hybrid';
}

export interface ParsedEncoderScanResult {
  video: ParsedEncoderEntry[];
  audio: ParsedEncoderEntry[];
}

export interface ParsedDisplayEntry {
  id: string;
  resolution: string;
}

export interface ParsedCameraEntry {
  id: string;
  facing: string;
  size: string;
  fps: string;
}

export interface ParsedAppEntry {
  name: string;
  pkg: string;
  kind: 'user' | 'system';
}

export function isWirelessSerial(serial: string): boolean {
  return serial.includes(':');
}

export function formatCommandForDisplay(args: string[]): string {
  return args
    .map((arg) => {
      if (/^[A-Za-z0-9_./:=+-]+$/.test(arg)) return arg;
      if (process.platform === 'win32') {
        return `"${arg.replace(/"/g, '\\"')}"`;
      }
      return `'${arg.replace(/'/g, "'\\''")}'`;
    })
    .join(' ');
}

export function resolveRecordingExtension(settings: Record<string, unknown>): string {
  const fmt = String(settings.record_format ?? 'Auto').trim().toLowerCase();
  if (fmt && fmt !== 'auto') return fmt;
  if (Boolean(settings.disable_video)) return 'opus';
  return 'mp4';
}

export function slugifyDeviceName(name: string): string {
  const cleaned = (name || '').trim().replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  return cleaned ? cleaned.slice(0, 32) : 'device';
}

export function generateRecordingPath(
  recordDir: string,
  deviceLabel: string,
  settings: Record<string, unknown>,
  when: Date = new Date()
): string {
  const folder = (recordDir || '').trim();
  if (!folder) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = `${when.getFullYear()}-${pad(when.getMonth() + 1)}-${pad(when.getDate())}_${pad(
    when.getHours()
  )}-${pad(when.getMinutes())}-${pad(when.getSeconds())}`;
  const ext = resolveRecordingExtension(settings);
  const slug = slugifyDeviceName(deviceLabel);
  return path.join(folder, `HUBscrcpy_${slug}_${stamp}.${ext}`);
}

export function parseAdbDevices(output: string): ParsedDevice[] {
  const devices: ParsedDevice[] = [];
  for (const rawLine of output.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('List of devices') || line.startsWith('*')) continue;
    const parts = line.split(/\s+/);
    if (parts.length < 2) continue;
    const serial = parts[0];
    const rawState = parts[1];
    const state: ParsedDevice['state'] =
      rawState === 'device' || rawState === 'unauthorized' ? rawState : 'offline';
    const meta: Record<string, string> = {};
    for (const token of parts.slice(2)) {
      const idx = token.indexOf(':');
      if (idx > 0) {
        meta[token.slice(0, idx)] = token.slice(idx + 1);
      }
    }
    const rawModel = meta.model || meta.device || 'Android Device';
    devices.push({
      serial,
      state,
      model: rawModel.replace(/_/g, ' '),
      device: meta.device || '',
      product: meta.product || '',
      transportId: meta.transport_id || '',
      connection: isWirelessSerial(serial) ? 'Wi-Fi' : 'USB',
    });
  }
  return devices;
}

export function normalizeAdbAddress(raw: string, defaultPort?: number): string {
  let text = (raw || '').trim();
  if (!text) return '';
  const lowered = text.toLowerCase();
  for (const prefix of ['adb.exe connect ', 'adb connect ', 'adb.exe pair ', 'adb pair ']) {
    if (lowered.startsWith(prefix)) {
      text = text.slice(prefix.length).trim();
      break;
    }
  }
  const target = text.split(/\s+/)[0] || '';
  if (!target) return '';
  if (defaultPort !== undefined && !target.includes(':')) {
    return `${target}:${defaultPort}`;
  }
  return target;
}

export function parsePairInput(rawAddress: string, rawCode: string): [string, string] {
  let text = (rawAddress || '').trim();
  const lowered = text.toLowerCase();
  for (const prefix of ['adb.exe pair ', 'adb pair ']) {
    if (lowered.startsWith(prefix)) {
      text = text.slice(prefix.length).trim();
      break;
    }
  }
  const tokens = text.split(/\s+/).filter(Boolean);
  const address = tokens[0] || '';
  let code = (rawCode || '').trim();
  if (!code && tokens.length >= 2) {
    code = tokens[1].trim();
  }
  return [address, code];
}

export function parseAdbMdnsServices(output: string): {
  connectEndpoint: string | null;
  pairEndpoint: string | null;
} {
  let connectEndpoint: string | null = null;
  let pairEndpoint: string | null = null;
  for (const rawLine of output.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('mdns ') || line.startsWith('List of ')) continue;
    const parts = line.split(/\s+/);
    if (parts.length < 3) continue;
    const serviceType = parts[1].toLowerCase();
    const endpoint = parts[parts.length - 1].trim();
    if (!endpoint.includes(':')) continue;
    if (serviceType.includes('_adb-tls-connect._tcp') && !connectEndpoint) {
      connectEndpoint = endpoint;
    } else if (serviceType.includes('_adb-tls-pairing._tcp') && !pairEndpoint) {
      pairEndpoint = endpoint;
    }
  }
  return { connectEndpoint, pairEndpoint };
}

export function isPairSuccess(rc: number, msg: string): boolean {
  const lowered = msg.toLowerCase();
  return (
    rc === 0 &&
    !lowered.includes('failed') &&
    !lowered.includes('error') &&
    (lowered.includes('successfully paired') || lowered.includes('paired') || Boolean(msg.trim()))
  );
}

export function isConnectSuccess(rc: number, msg: string): boolean {
  const lowered = msg.toLowerCase();
  return rc === 0 && lowered.includes('connected to') && !lowered.includes('cannot connect');
}

export function parseScrcpyEncoders(output: string): ParsedEncoderScanResult {
  const video: ParsedEncoderEntry[] = [];
  const audio: ParsedEncoderEntry[] = [];
  const seenVideo = new Set<string>();
  const seenAudio = new Set<string>();

  const videoRe =
    /--video-codec=(h264|h265|av1)\s+--video-encoder=['"]?([^'"\s]+)['"]?(?:.*?\((hw|sw|hybrid)\))?/i;
  const audioRe =
    /--audio-codec=(opus|aac|flac)\s+--audio-encoder=['"]?([^'"\s]+)['"]?(?:.*?\((hw|sw|hybrid)\))?/i;

  for (const line of output.split(/\r?\n/)) {
    const vm = line.match(videoRe);
    if (vm) {
      const codec = vm[1].toLowerCase();
      const name = vm[2].trim();
      const kind = (vm[3] || 'hw').toLowerCase() as 'hw' | 'sw' | 'hybrid';
      const key = `${codec}:${name}`;
      if (!seenVideo.has(key)) {
        seenVideo.add(key);
        video.push({ codec, name, kind });
      }
      continue;
    }
    const am = line.match(audioRe);
    if (am) {
      const codec = am[1].toLowerCase();
      const name = am[2].trim();
      const kind = (am[3] || 'sw').toLowerCase() as 'hw' | 'sw' | 'hybrid';
      const key = `${codec}:${name}`;
      if (!seenAudio.has(key)) {
        seenAudio.add(key);
        audio.push({ codec, name, kind });
      }
    }
  }

  return { video, audio };
}

export function parseScrcpyDisplays(output: string): ParsedDisplayEntry[] {
  const displays: ParsedDisplayEntry[] = [];
  const seen = new Set<string>();
  const pattern = /--display-id=(\d+)(?:\s+\(([^)]+)\))?/;
  for (const line of output.split(/\r?\n/)) {
    const match = line.match(pattern);
    if (!match) continue;
    const id = match[1];
    if (seen.has(id)) continue;
    seen.add(id);
    displays.push({ id, resolution: (match[2] || '').trim() });
  }
  return displays;
}

export function parseScrcpyCameras(output: string): ParsedCameraEntry[] {
  const cameras: ParsedCameraEntry[] = [];
  const seen = new Set<string>();
  const pattern = /--camera-id=([^\s]+)\s+\(([^)]+)\)/;
  for (const line of output.split(/\r?\n/)) {
    const match = line.match(pattern);
    if (!match) continue;
    const id = match[1].trim();
    if (seen.has(id)) continue;
    seen.add(id);
    const details = match[2];
    const facingM = details.match(/facing=([a-zA-Z]+)/);
    const sizeM = details.match(/(\d+x\d+)/);
    const fpsM = details.match(/fps=\[([^\]]+)\]/);
    cameras.push({
      id,
      facing: facingM ? facingM[1] : '',
      size: sizeM ? sizeM[1] : '',
      fps: fpsM ? fpsM[1] : '',
    });
  }
  return cameras;
}

export function parseScrcpyApps(output: string): ParsedAppEntry[] {
  const apps: ParsedAppEntry[] = [];
  const seen = new Set<string>();
  const pattern = /^\s*([*-])\s+(.+?)\s{2,}([a-zA-Z0-9_]+(?:\.[a-zA-Z0-9_]+)+)\s*$/;
  for (const line of output.split(/\r?\n/)) {
    const match = line.match(pattern);
    if (!match) continue;
    const kind = match[1] === '*' ? 'system' : 'user';
    const name = match[2].trim();
    const pkg = match[3].trim();
    if (!seen.has(pkg)) {
      seen.add(pkg);
      apps.push({ name, pkg, kind });
    }
  }
  return apps;
}

export function extractDeviceWifiIp(routeOutput: string): string | null {
  const match = routeOutput.match(/\bsrc\s+(\d{1,3}(?:\.\d{1,3}){3})\b/);
  return match ? match[1] : null;
}
