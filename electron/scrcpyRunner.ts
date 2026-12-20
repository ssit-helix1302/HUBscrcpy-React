import { spawn, ChildProcess } from 'child_process';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  extractDeviceWifiIp,
  formatCommandForDisplay,
  isConnectSuccess,
  isPairSuccess,
  isWirelessSerial,
  normalizeAdbAddress,
  parseAdbDevices,
  parseAdbMdnsServices,
  parsePairInput,
  parseScrcpyApps,
  parseScrcpyCameras,
  parseScrcpyDisplays,
  parseScrcpyEncoders,
  ParsedAppEntry,
  ParsedCameraEntry,
  ParsedDevice,
  ParsedDisplayEntry,
  ParsedEncoderScanResult,
} from './parsers';

export type LogLevel = 'info' | 'cmd' | 'success' | 'warn' | 'error';

export interface LogEventPayload {
  id: string;
  timestamp: string;
  source: string;
  level: LogLevel;
  message: string;
}

export interface SessionInfo {
  id: string;
  serial: string;
  deviceLabel: string;
  pid: number;
  startedAt: number;
  command: string;
  summary: string;
}

interface CaptureResult {
  code: number;
  stdout: string;
  stderr: string;
}

function nowTime(): string {
  return new Date().toTimeString().slice(0, 8);
}

export class ScrcpyRunner {
  private scrcpyPath: string | null = null;
  private adbPath: string | null = null;
  private sessions = new Map<string, { info: SessionInfo; proc: ChildProcess }>();
  private onLog: (event: LogEventPayload) => void;
  private onSessionsChanged: (sessions: SessionInfo[]) => void;

  constructor(
    onLog: (event: LogEventPayload) => void,
    onSessionsChanged: (sessions: SessionInfo[]) => void
  ) {
    this.onLog = onLog;
    this.onSessionsChanged = onSessionsChanged;
  }

  public setBinaries(scrcpyPath: string | null, adbPath: string | null): void {
    this.scrcpyPath = scrcpyPath;
    this.adbPath = adbPath;
  }

  public log(source: string, message: string, level: LogLevel = 'info'): void {
    this.onLog({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: nowTime(),
      source,
      level,
      message,
    });
  }

  private buildEnvAndCwd(executable: string): { env: NodeJS.ProcessEnv; cwd: string } {
    const exeDir = path.isAbsolute(executable) ? path.dirname(executable) : process.cwd();
    const env: NodeJS.ProcessEnv = { ...process.env };
    if (this.adbPath) {
      env.ADB = this.adbPath;
    }
    const serverCandidate = path.join(exeDir, 'scrcpy-server');
    if (fs.existsSync(serverCandidate)) {
      env.SCRCPY_SERVER_PATH = serverCandidate;
    }
    return { env, cwd: exeDir };
  }

  private runCapture(args: string[], source: string, timeoutMs = 25000): Promise<CaptureResult> {
    const [exe, ...rest] = args;
    this.log(source, `$ ${formatCommandForDisplay(args)}`, 'cmd');
    const { env, cwd } = this.buildEnvAndCwd(exe);

    return new Promise((resolve) => {
      let stdout = '';
      let stderr = '';
      let finished = false;

      const finish = (result: CaptureResult) => {
        if (finished) return;
        finished = true;
        clearTimeout(timer);
        resolve(result);
      };

      let proc: ChildProcess;
      try {
        proc = spawn(exe, rest, {
          env,
          cwd,
          windowsHide: true,
          stdio: ['ignore', 'pipe', 'pipe'],
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        this.log(source, `Failed to start process: ${msg}`, 'error');
        finish({ code: -1, stdout: '', stderr: msg });
        return;
      }

      const timer = setTimeout(() => {
        try {
          proc.kill();
        } catch {
          // ignore
        }
        this.log(source, `Command timed out after ${Math.round(timeoutMs / 1000)}s`, 'warn');
        finish({ code: -1, stdout, stderr: stderr || 'Command timed out.' });
      }, timeoutMs);

      proc.stdout?.on('data', (chunk: Buffer) => {
        stdout += chunk.toString('utf-8');
      });
      proc.stderr?.on('data', (chunk: Buffer) => {
        stderr += chunk.toString('utf-8');
      });
      proc.on('error', (err) => {
        this.log(source, err.message, 'error');
        finish({ code: -1, stdout, stderr: err.message });
      });
      proc.on('close', (code) => {
        finish({ code: code ?? -1, stdout, stderr });
      });
    });
  }

  public async listDevices(): Promise<{ devices: ParsedDevice[]; error: string | null }> {
    if (!this.adbPath) {
      return { devices: [], error: 'ADB binary not found. Configure the scrcpy folder path.' };
    }
    const res = await this.runCapture([this.adbPath, 'devices', '-l'], 'ADB');
    if (res.code !== 0) {
      const msg = (res.stderr || res.stdout || 'adb devices failed').trim();
      this.log('ADB', msg, 'error');
      return { devices: [], error: msg };
    }

    const all = parseAdbDevices(res.stdout);
    const offlineWireless = all.filter((d) => d.state === 'offline' && isWirelessSerial(d.serial));
    const visible = all.filter((d) => !(d.state === 'offline' && isWirelessSerial(d.serial)));

    if (offlineWireless.length > 0) {
      void this.pruneOfflineWireless(offlineWireless.map((d) => d.serial));
    }

    const summary =
      visible.length > 0
        ? `Found ${visible.length} attached device(s): ${visible
            .map((d) => `${d.serial} (${d.connection})`)
            .join(', ')}`
        : 'No Android devices attached.';
    this.log('ADB', summary, visible.length > 0 ? 'info' : 'warn');
    return { devices: visible, error: null };
  }

  private async pruneOfflineWireless(serials: string[]): Promise<void> {
    if (!this.adbPath) return;
    for (const serial of serials) {
      this.log('ADB', `Pruning stale offline wireless entry: ${serial}`, 'warn');
      await this.runCapture([this.adbPath, 'disconnect', serial], 'ADB', 8000);
    }
  }

  public async switchUsbToTcpip(
    serial: string,
    port = 5555
  ): Promise<{ ok: boolean; ipAddress: string | null; message: string }> {
    if (!this.adbPath) return { ok: false, ipAddress: null, message: 'ADB binary not found.' };
    const tcpRes = await this.runCapture(
      [this.adbPath, '-s', serial, 'tcpip', String(port)],
      'ADB'
    );
    const tcpMsg = (tcpRes.stdout || tcpRes.stderr || '').trim();
    if (tcpRes.code !== 0) {
      this.log('ADB', tcpMsg || 'Failed to switch to TCP/IP mode.', 'error');
      return { ok: false, ipAddress: null, message: tcpMsg || 'Failed to switch to TCP/IP mode.' };
    }

    let ip: string | null = null;
    const routeRes = await this.runCapture(
      [this.adbPath, '-s', serial, 'shell', 'ip', 'route'],
      'ADB',
      10000
    );
    if (routeRes.code === 0) {
      ip = extractDeviceWifiIp(routeRes.stdout);
    }
    if (!ip) {
      const wlanRes = await this.runCapture(
        [this.adbPath, '-s', serial, 'shell', 'ip', '-f', 'inet', 'addr', 'show', 'wlan0'],
        'ADB',
        10000
      );
      const m = wlanRes.stdout.match(/\binet\s+(\d{1,3}(?:\.\d{1,3}){3})\b/);
      if (m) ip = m[1];
    }

    const msg = ip
      ? `TCP/IP enabled on port ${port}. Detected Wi-Fi IP: ${ip}:${port}`
      : `TCP/IP enabled on port ${port}. Could not auto-detect Wi-Fi IP.`;
    this.log('ADB', msg, 'success');
    return { ok: true, ipAddress: ip, message: msg };
  }

  public async switchToUsb(serial: string): Promise<{ ok: boolean; message: string }> {
    if (!this.adbPath) return { ok: false, message: 'ADB binary not found.' };
    const res = await this.runCapture([this.adbPath, '-s', serial, 'usb'], 'ADB');
    const msg = (res.stdout || res.stderr || '').trim();
    const ok = res.code === 0;
    this.log('ADB', msg || (ok ? 'Switched to USB mode.' : 'Failed to switch to USB mode.'), ok ? 'success' : 'error');
    return { ok, message: msg };
  }

  public async connectWifi(rawAddress: string): Promise<{ ok: boolean; target: string; message: string }> {
    if (!this.adbPath) return { ok: false, target: '', message: 'ADB binary not found.' };
    const target = normalizeAdbAddress(rawAddress, 5555);
    if (!target) return { ok: false, target: '', message: 'Enter an IP:Port address.' };
    const res = await this.runCapture([this.adbPath, 'connect', target], 'ADB');
    const msg = (res.stdout || res.stderr || '').trim();
    const ok = isConnectSuccess(res.code, msg);
    this.log('ADB', msg || (ok ? `Connected to ${target}` : `Failed to connect to ${target}`), ok ? 'success' : 'error');
    return { ok, target, message: msg };
  }

  public async pairAndConnectWifi(
    rawAddress: string,
    rawCode: string
  ): Promise<{ ok: boolean; target: string; message: string }> {
    if (!this.adbPath) return { ok: false, target: '', message: 'ADB binary not found.' };
    const [pairAddress, code] = parsePairInput(rawAddress, rawCode);
    if (!pairAddress) return { ok: false, target: '', message: 'Enter pairing IP:Port.' };
    if (!code) return this.connectWifi(pairAddress);

    const pairRes = await this.runCapture([this.adbPath, 'pair', pairAddress, code], 'ADB');
    const pairMsg = (pairRes.stdout || pairRes.stderr || '').trim();
    if (!isPairSuccess(pairRes.code, pairMsg)) {
      this.log('ADB', pairMsg || 'Pairing failed.', 'error');
      return { ok: false, target: pairAddress, message: pairMsg || 'Pairing failed.' };
    }
    this.log('ADB', pairMsg || `Paired with ${pairAddress}`, 'success');

    // Attempt mDNS auto-discovery for the TLS connect endpoint
    const mdnsRes = await this.runCapture([this.adbPath, 'mdns', 'services'], 'ADB', 10000);
    if (mdnsRes.code === 0) {
      const { connectEndpoint } = parseAdbMdnsServices(mdnsRes.stdout);
      if (connectEndpoint) {
        this.log('ADB', `mDNS discovered connect endpoint: ${connectEndpoint}`, 'info');
        return this.connectWifi(connectEndpoint);
      }
    }

    return {
      ok: true,
      target: pairAddress,
      message: `${pairMsg || 'Paired successfully.'} Enter the Wireless Debugging connect IP:Port (with Pair Code empty) to finish connecting.`,
    };
  }

  public async disconnectWifi(rawAddress: string): Promise<{ ok: boolean; message: string }> {
    if (!this.adbPath) return { ok: false, message: 'ADB binary not found.' };
    const target = normalizeAdbAddress(rawAddress);
    const args = target ? [this.adbPath, 'disconnect', target] : [this.adbPath, 'disconnect'];
    const res = await this.runCapture(args, 'ADB');
    const msg = (res.stdout || res.stderr || '').trim();
    const ok = res.code === 0;
    this.log('ADB', msg || (ok ? 'Disconnected.' : 'Disconnect failed.'), ok ? 'info' : 'error');
    return { ok, message: msg };
  }

  public async scanEncoders(serial: string): Promise<ParsedEncoderScanResult> {
    if (!this.scrcpyPath) return { video: [], audio: [] };
    const res = await this.runCapture([this.scrcpyPath, '-s', serial, '--list-encoders'], 'SCAN');
    const parsed = parseScrcpyEncoders(`${res.stdout}\n${res.stderr}`);
    this.log(
      'SCAN',
      `Detected ${parsed.video.length} video encoder(s) and ${parsed.audio.length} audio encoder(s).`,
      'success'
    );
    return parsed;
  }

  public async scanDisplays(serial: string): Promise<ParsedDisplayEntry[]> {
    if (!this.scrcpyPath) return [];
    const res = await this.runCapture([this.scrcpyPath, '-s', serial, '--list-displays'], 'SCAN');
    const parsed = parseScrcpyDisplays(`${res.stdout}\n${res.stderr}`);
    this.log('SCAN', `Detected ${parsed.length} display(s).`, 'success');
    return parsed;
  }

  public async scanCameras(serial: string): Promise<ParsedCameraEntry[]> {
    if (!this.scrcpyPath) return [];
    const res = await this.runCapture([this.scrcpyPath, '-s', serial, '--list-cameras'], 'SCAN');
    const parsed = parseScrcpyCameras(`${res.stdout}\n${res.stderr}`);
    this.log('SCAN', `Detected ${parsed.length} camera(s).`, 'success');
    return parsed;
  }

  public async scanApps(serial: string): Promise<ParsedAppEntry[]> {
    if (!this.scrcpyPath) return [];
    const res = await this.runCapture([this.scrcpyPath, '-s', serial, '--list-apps'], 'SCAN');
    const parsed = parseScrcpyApps(`${res.stdout}\n${res.stderr}`);
    this.log('SCAN', `Detected ${parsed.length} installed app(s).`, 'success');
    return parsed;
  }

  public launchSession(params: {
    args: string[];
    serial: string;
    deviceLabel: string;
    summary: string;
    recordDir?: string;
  }): { ok: boolean; session?: SessionInfo; error?: string } {
    if (!this.scrcpyPath) {
      return { ok: false, error: 'scrcpy binary not found. Configure the scrcpy folder path.' };
    }
    if (params.recordDir && params.recordDir.trim()) {
      try {
        fs.mkdirSync(params.recordDir.trim(), { recursive: true });
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        return { ok: false, error: `Could not create recordings folder: ${msg}` };
      }
    }

    const fullArgs = [this.scrcpyPath, ...params.args.slice(1)];
    const commandStr = formatCommandForDisplay(fullArgs);
    const { env, cwd } = this.buildEnvAndCwd(this.scrcpyPath);
    const id = crypto.randomUUID().slice(0, 8);
    const tag = `SCRCPY:${id.slice(0, 4)}`;

    this.log('LAUNCH', `$ ${commandStr}`, 'cmd');

    let proc: ChildProcess;
    try {
      proc = spawn(fullArgs[0], fullArgs.slice(1), {
        env,
        cwd,
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.log('LAUNCH', `Failed to launch scrcpy: ${msg}`, 'error');
      return { ok: false, error: msg };
    }

    const info: SessionInfo = {
      id,
      serial: params.serial,
      deviceLabel: params.deviceLabel,
      pid: proc.pid ?? -1,
      startedAt: Date.now(),
      command: commandStr,
      summary: params.summary,
    };

    this.sessions.set(id, { info, proc });
    this.emitSessions();
    this.log(tag, `Started session for ${params.deviceLabel} (PID ${info.pid})`, 'success');

    const streamLines = (chunk: Buffer, defaultLevel: LogLevel) => {
      const text = chunk.toString('utf-8');
      for (const raw of text.split(/\r?\n/)) {
        const line = raw.trim();
        if (!line) continue;
        const lower = line.toLowerCase();
        const level: LogLevel = lower.includes('error')
          ? 'error'
          : lower.includes('warn')
            ? 'warn'
            : defaultLevel;
        this.log(tag, line, level);
      }
    };

    proc.stdout?.on('data', (chunk: Buffer) => streamLines(chunk, 'info'));
    proc.stderr?.on('data', (chunk: Buffer) => streamLines(chunk, 'warn'));
    proc.on('error', (err) => {
      this.log(tag, err.message, 'error');
    });
    proc.on('close', (code) => {
      this.sessions.delete(id);
      this.emitSessions();
      this.log(
        tag,
        `Session ended (exit code ${code ?? 'unknown'}).`,
        code === 0 ? 'info' : 'warn'
      );
    });

    return { ok: true, session: info };
  }

  public getSessions(): SessionInfo[] {
    return Array.from(this.sessions.values()).map((s) => s.info);
  }

  public stopSession(sessionId: string): boolean {
    const entry = this.sessions.get(sessionId);
    if (!entry) return false;
    try {
      entry.proc.kill();
    } catch {
      // ignore
    }
    this.sessions.delete(sessionId);
    this.emitSessions();
    this.log('SESSION', `Stopped PID ${entry.info.pid} (${entry.info.deviceLabel})`, 'warn');
    return true;
  }

  public stopAllSessions(): void {
    const all = Array.from(this.sessions.entries());
    for (const [id, entry] of all) {
      try {
        entry.proc.kill();
      } catch {
        // ignore
      }
      this.sessions.delete(id);
    }
    if (all.length > 0) {
      this.emitSessions();
      this.log('SESSION', `Terminated ${all.length} active session(s).`, 'warn');
    }
  }

  private emitSessions(): void {
    this.onSessionsChanged(this.getSessions());
  }
}
