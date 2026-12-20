export type VideoCodec = 'h264' | 'h265' | 'av1';
export type VideoSource = 'display' | 'camera';
export type AudioCodec = 'opus' | 'aac' | 'flac' | 'raw';
export type AudioBitrate = '64K' | '128K' | '192K' | '256K' | '320K';
export type InputMode = 'sdk' | 'uhid' | 'aoa' | 'disabled';
export type GamepadMode = 'disabled' | 'uhid' | 'aoa';

export interface ScrcpySettings {
  // Tab 1: Video, Display & Camera
  disable_video: boolean;
  video_source: VideoSource;
  max_size: string;
  custom_max_size: string;
  max_fps: string;
  video_bit_rate: number;
  video_codec: VideoCodec;
  video_encoder: string;
  display_id: string;
  new_display_enabled: boolean;
  new_display_spec: string;
  start_app: string;
  no_vd_destroy_content: boolean;
  no_vd_system_decorations: boolean;
  crop: string;
  camera_id: string;
  camera_facing: string;
  camera_size: string;
  camera_ar: string;
  camera_fps: string;
  camera_high_speed: boolean;
  capture_orientation: string;
  lock_capture_orientation: boolean;
  display_orientation: string;
  angle: string;
  video_buffer: string;
  print_fps: boolean;
  no_downsize_on_error: boolean;
  no_mipmaps: boolean;
  // Tab 2: Audio
  enable_audio: boolean;
  audio_codec: AudioCodec;
  audio_bit_rate: AudioBitrate;
  audio_source: string;
  use_custom_audio_encoder: boolean;
  audio_encoder: string;
  audio_dup: boolean;
  audio_buffer: string;
  audio_output_buffer: string;
  require_audio: boolean;
  // Tab 3: Input & Control
  no_control: boolean;
  otg_mode: boolean;
  keyboard_mode: InputMode;
  prefer_text: boolean;
  raw_key_events: boolean;
  no_key_repeat: boolean;
  mouse_mode: InputMode;
  mouse_bind: string;
  no_mouse_hover: boolean;
  gamepad_mode: GamepadMode;
  stay_awake: boolean;
  turn_screen_off: boolean;
  show_touches: boolean;
  power_off_on_close: boolean;
  no_power_on: boolean;
  screen_off_timeout: string;
  no_clipboard_autosync: boolean;
  legacy_paste: boolean;
  shortcut_mod: string;
  // Tab 4: Window & Recording
  always_on_top: boolean;
  window_borderless: boolean;
  fullscreen: boolean;
  disable_screensaver: boolean;
  no_window: boolean;
  window_title: string;
  window_x: string;
  window_y: string;
  window_width: string;
  window_height: string;
  render_driver: string;
  record_enabled: boolean;
  record_dir: string;
  record_format: string;
  record_orientation: string;
  time_limit: string;
  no_playback: boolean;
  no_video_playback: boolean;
  no_audio_playback: boolean;
  push_target: string;
  port_range: string;
  force_adb_forward: boolean;
  kill_adb_on_close: boolean;
  pause_on_exit: string;
  verbosity: string;
  extra_flags: string;
}

export interface AdbDevice {
  serial: string;
  model: string;
  connection: 'USB' | 'Wi-Fi';
  state: 'device' | 'unauthorized' | 'offline';
  ipAddress?: string;
}

export interface VideoEncoderOption {
  codec: VideoCodec;
  name: string;
  kind: 'hw' | 'sw' | 'hybrid';
}

export interface AudioEncoderOption {
  codec: Exclude<AudioCodec, 'raw'>;
  name: string;
  kind: 'hw' | 'sw' | 'hybrid';
}

export interface DisplayScanOption {
  id: string;
  resolution: string;
}

export interface CameraScanOption {
  id: string;
  facing: string;
  size: string;
  fps: string;
}

export interface AppScanOption {
  name: string;
  pkg: string;
  kind: 'user' | 'system';
}

export interface ActiveSession {
  id: string;
  serial: string;
  deviceLabel: string;
  pid: number;
  startedAt: number;
  command: string;
  summary: string;
}

export interface LogLine {
  id: string;
  timestamp: string;
  source: string;
  level: 'info' | 'cmd' | 'success' | 'warn' | 'error';
  message: string;
}

export const RESOLUTION_OPTIONS = [
  'Original (0)',
  '2560',
  '1920',
  '1600',
  '1280',
  '1024',
  '800',
  'Custom',
] as const;

export const FPS_OPTIONS = ['Unlimited', '144', '120', '90', '60', '30', '24'] as const;
export const VIDEO_CODEC_OPTIONS: VideoCodec[] = ['h264', 'h265', 'av1'];
export const ORIENTATION_OPTIONS = [
  '0 (Natural)',
  '90',
  '180',
  '270',
  'flip0',
  'flip90',
  'flip180',
  'flip270',
] as const;
export const CAMERA_FACING_OPTIONS = ['Auto', 'front', 'back', 'external'] as const;

export const AUDIO_CODEC_OPTIONS: AudioCodec[] = ['opus', 'aac', 'flac', 'raw'];
export const AUDIO_BITRATE_OPTIONS: AudioBitrate[] = ['64K', '128K', '192K', '256K', '320K'];
export const AUDIO_SOURCE_OPTIONS = [
  'output',
  'playback',
  'mic',
  'mic-unprocessed',
  'mic-camcorder',
  'mic-voice-recognition',
  'mic-voice-communication',
  'voice-call',
  'voice-call-uplink',
  'voice-call-downlink',
  'voice-performance',
] as const;

export const INPUT_MODE_OPTIONS: InputMode[] = ['sdk', 'uhid', 'aoa', 'disabled'];
export const GAMEPAD_MODE_OPTIONS: GamepadMode[] = ['disabled', 'uhid', 'aoa'];
export const SHORTCUT_MOD_OPTIONS = [
  'Auto (lalt,lsuper)',
  'lalt',
  'ralt',
  'lctrl',
  'rctrl',
  'lsuper',
  'rsuper',
  'lctrl+lalt',
] as const;

export const RENDER_DRIVER_OPTIONS = [
  'auto',
  'direct3d',
  'opengl',
  'opengles2',
  'software',
] as const;
export const RECORD_FORMAT_OPTIONS = [
  'Auto',
  'mp4',
  'mkv',
  'm4a',
  'mka',
  'opus',
  'aac',
  'flac',
  'wav',
] as const;
export const PAUSE_ON_EXIT_OPTIONS = ['false', 'true', 'if-error'] as const;
export const VERBOSITY_OPTIONS = ['verbose', 'debug', 'info', 'warn', 'error'] as const;

export const DEFAULT_RECORD_DIR = 'C:\\Users\\Public\\Videos\\HUBscrcpy';

export const DEFAULT_SETTINGS: ScrcpySettings = {
  disable_video: false,
  video_source: 'display',
  max_size: 'Original (0)',
  custom_max_size: '',
  max_fps: '60',
  video_bit_rate: 8,
  video_codec: 'h264',
  video_encoder: 'Auto',
  display_id: 'Auto (Main)',
  new_display_enabled: false,
  new_display_spec: '',
  start_app: '',
  no_vd_destroy_content: false,
  no_vd_system_decorations: false,
  crop: '',
  camera_id: 'Auto',
  camera_facing: 'Auto',
  camera_size: '',
  camera_ar: '',
  camera_fps: '',
  camera_high_speed: false,
  capture_orientation: '0 (Natural)',
  lock_capture_orientation: false,
  display_orientation: '0 (Natural)',
  angle: '',
  video_buffer: '',
  print_fps: false,
  no_downsize_on_error: false,
  no_mipmaps: false,
  enable_audio: true,
  audio_codec: 'opus',
  audio_bit_rate: '128K',
  audio_source: 'output',
  use_custom_audio_encoder: false,
  audio_encoder: 'Auto',
  audio_dup: false,
  audio_buffer: '',
  audio_output_buffer: '',
  require_audio: false,
  no_control: false,
  otg_mode: false,
  keyboard_mode: 'sdk',
  prefer_text: false,
  raw_key_events: false,
  no_key_repeat: false,
  mouse_mode: 'sdk',
  mouse_bind: '',
  no_mouse_hover: false,
  gamepad_mode: 'disabled',
  stay_awake: true,
  turn_screen_off: false,
  show_touches: false,
  power_off_on_close: false,
  no_power_on: false,
  screen_off_timeout: '',
  no_clipboard_autosync: false,
  legacy_paste: false,
  shortcut_mod: 'Auto (lalt,lsuper)',
  always_on_top: false,
  window_borderless: false,
  fullscreen: false,
  disable_screensaver: false,
  no_window: false,
  window_title: '',
  window_x: '',
  window_y: '',
  window_width: '',
  window_height: '',
  render_driver: 'auto',
  record_enabled: false,
  record_dir: DEFAULT_RECORD_DIR,
  record_format: 'Auto',
  record_orientation: '0 (Natural)',
  time_limit: '',
  no_playback: false,
  no_video_playback: false,
  no_audio_playback: false,
  push_target: '',
  port_range: '',
  force_adb_forward: false,
  kill_adb_on_close: false,
  pause_on_exit: 'false',
  verbosity: 'info',
  extra_flags: '',
};

export const BUILTIN_PRESETS: Record<string, ScrcpySettings> = {
  'Balanced (8M, 60fps)': {
    ...DEFAULT_SETTINGS,
    max_size: 'Original (0)',
    max_fps: '60',
    video_bit_rate: 8,
    video_codec: 'h264',
    enable_audio: true,
    audio_codec: 'opus',
    audio_bit_rate: '128K',
    audio_source: 'output',
    stay_awake: true,
  },
  'Low Latency Gaming (12M, 120fps, 1280p, UHID)': {
    ...DEFAULT_SETTINGS,
    max_size: '1280',
    max_fps: '120',
    video_bit_rate: 12,
    video_codec: 'h264',
    enable_audio: true,
    audio_codec: 'opus',
    audio_bit_rate: '128K',
    audio_source: 'output',
    keyboard_mode: 'uhid',
    mouse_mode: 'uhid',
    gamepad_mode: 'uhid',
    stay_awake: true,
    turn_screen_off: true,
    disable_screensaver: true,
  },
  'Wi-Fi Saver (2M, 30fps, 1024p)': {
    ...DEFAULT_SETTINGS,
    max_size: '1024',
    max_fps: '30',
    video_bit_rate: 2,
    video_codec: 'h265',
    enable_audio: true,
    audio_codec: 'opus',
    audio_bit_rate: '64K',
    audio_source: 'output',
    video_buffer: '50',
    stay_awake: true,
  },
  'Read-Only Presentation (--no-control, 10M, 60fps)': {
    ...DEFAULT_SETTINGS,
    max_size: '1920',
    max_fps: '60',
    video_bit_rate: 10,
    video_codec: 'h264',
    no_control: true,
    stay_awake: false,
    enable_audio: true,
    audio_codec: 'opus',
    audio_bit_rate: '128K',
    audio_source: 'output',
    disable_screensaver: true,
  },
  'Virtual Display App (1920x1080, --new-display)': {
    ...DEFAULT_SETTINGS,
    max_size: 'Original (0)',
    max_fps: '60',
    video_bit_rate: 10,
    video_codec: 'h264',
    new_display_enabled: true,
    new_display_spec: '1920x1080/240',
    enable_audio: true,
    audio_codec: 'opus',
    audio_bit_rate: '128K',
    audio_source: 'output',
    stay_awake: true,
  },
  'Phone as Webcam (--video-source=camera, 1080p)': {
    ...DEFAULT_SETTINGS,
    video_source: 'camera',
    camera_facing: 'front',
    camera_size: '1920x1080',
    camera_fps: '30',
    max_fps: 'Unlimited',
    video_bit_rate: 8,
    video_codec: 'h264',
    no_control: true,
    stay_awake: false,
    enable_audio: true,
    audio_source: 'mic',
    audio_codec: 'opus',
    audio_bit_rate: '128K',
  },
};

function quoteArg(arg: string): string {
  if (/[\s"&|<>^]/.test(arg)) {
    return `"${arg.replace(/"/g, '\\"')}"`;
  }
  return arg;
}

function splitShellArgs(raw: string): string[] {
  const matches = raw.match(/(?:[^\s"']+|"[^"]*"|'[^']*')+/g);
  if (!matches) return [];
  return matches.map((token) => token.replace(/^["']|["']$/g, ''));
}

export function resolveRecordingExtension(settings: Pick<ScrcpySettings, 'record_format' | 'disable_video'>): string {
  const fmt = (settings.record_format || 'Auto').trim().toLowerCase();
  if (fmt && fmt !== 'auto') return fmt;
  return settings.disable_video ? 'opus' : 'mp4';
}

function slugifyDeviceName(name: string): string {
  const cleaned = (name || '')
    .trim()
    .replace(/[^A-Za-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned ? cleaned.slice(0, 32) : 'device';
}

export function generateRecordingPath(
  recordDir: string,
  deviceLabel: string,
  settings: Pick<ScrcpySettings, 'record_format' | 'disable_video'>,
  when: Date = new Date()
): string {
  const folder = recordDir.trim().replace(/[\\/]+$/, '');
  if (!folder) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = [
    when.getFullYear(),
    pad(when.getMonth() + 1),
    pad(when.getDate()),
  ].join('-') + '_' + [pad(when.getHours()), pad(when.getMinutes()), pad(when.getSeconds())].join('-');
  const ext = resolveRecordingExtension(settings);
  const slug = slugifyDeviceName(deviceLabel);
  const sep = folder.includes('/') && !folder.includes('\\') ? '/' : '\\';
  return `${folder}${sep}HUBscrcpy_${slug}_${stamp}.${ext}`;
}

export function normalizePreset(
  raw: Partial<ScrcpySettings> & { record_path?: string }
): ScrcpySettings {
  const merged: ScrcpySettings = { ...DEFAULT_SETTINGS, ...raw };
  if (!raw.record_dir && typeof raw.record_path === 'string' && raw.record_path.trim()) {
    const legacy = raw.record_path.trim();
    const lastSep = Math.max(legacy.lastIndexOf('\\'), legacy.lastIndexOf('/'));
    if (lastSep > 0) {
      merged.record_dir = legacy.slice(0, lastSep);
    }
  }
  return merged;
}

export function buildScrcpyCommandArgs(
  scrcpyPath: string,
  serial: string | null,
  settings: ScrcpySettings,
  options?: { resolvedRecordPath?: string; deviceLabel?: string }
): string[] {
  const args: string[] = [scrcpyPath.trim() || 'scrcpy.exe'];

  if (serial) {
    args.push('-s', serial);
  }

  // Pure OTG mode bypasses ADB mirroring/audio
  if (settings.otg_mode) {
    args.push('--otg');
    if (settings.keyboard_mode === 'disabled') args.push('--keyboard=disabled');
    if (settings.mouse_mode === 'disabled') args.push('--mouse=disabled');
    if (settings.gamepad_mode !== 'disabled') args.push('--gamepad=aoa');
    if (settings.verbosity !== 'info') args.push(`--verbosity=${settings.verbosity}`);
    if (settings.extra_flags.trim()) {
      args.push(...splitShellArgs(settings.extra_flags.trim()));
    }
    return args;
  }

  // 1. Video, Display & Camera
  if (settings.disable_video) {
    args.push('--no-video');
  } else {
    if (settings.video_source === 'camera') {
      args.push('--video-source=camera');
      if (settings.camera_id !== 'Auto') {
        const cleanId = settings.camera_id.replace(/^ID\s+/, '').split(' — ')[0].trim();
        args.push(`--camera-id=${cleanId}`);
      } else if (settings.camera_facing !== 'Auto') {
        args.push(`--camera-facing=${settings.camera_facing}`);
      }
      if (settings.camera_size.trim()) args.push(`--camera-size=${settings.camera_size.trim()}`);
      if (settings.camera_ar.trim()) args.push(`--camera-ar=${settings.camera_ar.trim()}`);
      if (settings.camera_fps.trim()) args.push(`--camera-fps=${settings.camera_fps.trim()}`);
      if (settings.camera_high_speed) args.push('--camera-high-speed');
    } else {
      if (settings.new_display_enabled) {
        const spec = settings.new_display_spec.trim();
        args.push(spec ? `--new-display=${spec}` : '--new-display');
        if (settings.no_vd_destroy_content) args.push('--no-vd-destroy-content');
        if (settings.no_vd_system_decorations) args.push('--no-vd-system-decorations');
      } else if (settings.display_id !== 'Auto (Main)') {
        const cleanDid = settings.display_id.split(' ')[0].trim();
        args.push(`--display-id=${cleanDid}`);
      }

      if (settings.start_app.trim()) {
        const pkgMatch = settings.start_app.trim().match(/\(([a-zA-Z0-9_]+(?:\.[a-zA-Z0-9_]+)+)\)$/);
        args.push(`--start-app=${pkgMatch ? pkgMatch[1] : settings.start_app.trim()}`);
      }

      if (settings.crop.trim()) args.push(`--crop=${settings.crop.trim()}`);

      if (settings.max_size === 'Custom') {
        const parsed = Number.parseInt(settings.custom_max_size.trim(), 10);
        if (!Number.isNaN(parsed) && parsed > 0) args.push(`--max-size=${parsed}`);
      } else if (settings.max_size !== 'Original (0)') {
        args.push(`--max-size=${settings.max_size}`);
      }
    }

    if (settings.max_fps !== 'Unlimited') {
      args.push(`--max-fps=${settings.max_fps}`);
    }

    const clampedBitrate = Math.max(1, Math.min(50, Math.round(settings.video_bit_rate || 8)));
    args.push(`--video-bit-rate=${clampedBitrate}M`);
    args.push(`--video-codec=${settings.video_codec}`);

    if (settings.video_encoder && settings.video_encoder !== 'Auto') {
      args.push(`--video-encoder=${settings.video_encoder.split(' ')[0]}`);
    }

    if (settings.lock_capture_orientation) {
      const val =
        settings.capture_orientation === '0 (Natural)' ? '0' : settings.capture_orientation;
      args.push(`--capture-orientation=@${val}`);
    } else if (settings.capture_orientation !== '0 (Natural)') {
      args.push(`--capture-orientation=${settings.capture_orientation}`);
    }

    if (settings.display_orientation !== '0 (Natural)') {
      args.push(`--display-orientation=${settings.display_orientation}`);
    }
    if (settings.angle.trim()) args.push(`--angle=${settings.angle.trim()}`);
    if (settings.video_buffer.trim()) args.push(`--video-buffer=${settings.video_buffer.trim()}`);
    if (settings.print_fps) args.push('--print-fps');
    if (settings.no_downsize_on_error) args.push('--no-downsize-on-error');
    if (settings.no_mipmaps) args.push('--no-mipmaps');
  }

  // 2. Audio
  if (!settings.enable_audio) {
    args.push('--no-audio');
  } else {
    args.push(`--audio-codec=${settings.audio_codec}`);
    if (settings.audio_codec !== 'raw') {
      args.push(`--audio-bit-rate=${settings.audio_bit_rate}`);
    }
    const source = settings.audio_dup ? 'playback' : settings.audio_source;
    args.push(`--audio-source=${source}`);
    if (settings.audio_dup) args.push('--audio-dup');

    if (
      settings.use_custom_audio_encoder &&
      settings.audio_codec !== 'raw' &&
      settings.audio_encoder &&
      settings.audio_encoder !== 'Auto'
    ) {
      args.push(`--audio-encoder=${settings.audio_encoder.split(' ')[0]}`);
    }

    if (settings.audio_buffer.trim()) args.push(`--audio-buffer=${settings.audio_buffer.trim()}`);
    if (settings.audio_output_buffer.trim()) {
      args.push(`--audio-output-buffer=${settings.audio_output_buffer.trim()}`);
    }
    if (settings.require_audio) args.push('--require-audio');
  }

  // 3. Input & Control (--no-control automatically omits incompatible control flags)
  if (settings.no_control) {
    args.push('--no-control');
  } else {
    if (settings.keyboard_mode !== 'sdk') args.push(`--keyboard=${settings.keyboard_mode}`);
    if (settings.prefer_text) args.push('--prefer-text');
    if (settings.raw_key_events) args.push('--raw-key-events');
    if (settings.no_key_repeat) args.push('--no-key-repeat');

    if (settings.mouse_mode !== 'sdk') args.push(`--mouse=${settings.mouse_mode}`);
    if (settings.mouse_bind.trim()) args.push(`--mouse-bind=${settings.mouse_bind.trim()}`);
    if (settings.no_mouse_hover) args.push('--no-mouse-hover');

    if (settings.gamepad_mode !== 'disabled') args.push(`--gamepad=${settings.gamepad_mode}`);

    if (settings.stay_awake) args.push('--stay-awake');
    if (settings.turn_screen_off) args.push('--turn-screen-off');
    if (settings.show_touches) args.push('--show-touches');
    if (settings.power_off_on_close) args.push('--power-off-on-close');
    if (settings.no_power_on) args.push('--no-power-on');
    if (settings.screen_off_timeout.trim()) {
      args.push(`--screen-off-timeout=${settings.screen_off_timeout.trim()}`);
    }
    if (settings.no_clipboard_autosync) args.push('--no-clipboard-autosync');
    if (settings.legacy_paste) args.push('--legacy-paste');
    if (settings.shortcut_mod && !settings.shortcut_mod.startsWith('Auto')) {
      args.push(`--shortcut-mod=${settings.shortcut_mod}`);
    }
  }

  // 4. Window & Recording
  if (settings.no_window) {
    args.push('--no-window');
  } else {
    if (settings.always_on_top) args.push('--always-on-top');
    if (settings.window_borderless) args.push('--window-borderless');
    if (settings.fullscreen) args.push('--fullscreen');
    if (settings.disable_screensaver) args.push('--disable-screensaver');
    if (settings.window_title.trim()) args.push(`--window-title=${settings.window_title.trim()}`);
    if (settings.window_x.trim()) args.push(`--window-x=${settings.window_x.trim()}`);
    if (settings.window_y.trim()) args.push(`--window-y=${settings.window_y.trim()}`);
    if (settings.window_width.trim()) args.push(`--window-width=${settings.window_width.trim()}`);
    if (settings.window_height.trim()) args.push(`--window-height=${settings.window_height.trim()}`);
    if (settings.render_driver !== 'auto') args.push(`--render-driver=${settings.render_driver}`);
  }

  if (settings.record_enabled) {
    const outFile =
      (options?.resolvedRecordPath || '').trim() ||
      generateRecordingPath(
        settings.record_dir,
        options?.deviceLabel || serial || 'device',
        settings
      );
    if (outFile) {
      args.push(`--record=${outFile}`);
      if (settings.record_format !== 'Auto') args.push(`--record-format=${settings.record_format}`);
      if (settings.record_orientation !== '0 (Natural)') {
        args.push(`--record-orientation=${settings.record_orientation}`);
      }
    }
  }
  if (settings.time_limit.trim()) args.push(`--time-limit=${settings.time_limit.trim()}`);

  if (settings.no_playback) {
    args.push('--no-playback');
  } else {
    if (settings.no_video_playback) args.push('--no-video-playback');
    if (settings.no_audio_playback) args.push('--no-audio-playback');
  }

  // 5. Connection & Advanced
  if (settings.push_target.trim()) args.push(`--push-target=${settings.push_target.trim()}`);
  if (settings.port_range.trim()) args.push(`--port=${settings.port_range.trim()}`);
  if (settings.force_adb_forward) args.push('--force-adb-forward');
  if (settings.kill_adb_on_close) args.push('--kill-adb-on-close');
  if (settings.pause_on_exit !== 'false') args.push(`--pause-on-exit=${settings.pause_on_exit}`);
  if (settings.verbosity !== 'info') args.push(`--verbosity=${settings.verbosity}`);
  if (settings.extra_flags.trim()) {
    args.push(...splitShellArgs(settings.extra_flags.trim()));
  }

  return args;
}

export function formatCliCommand(args: string[]): string {
  return args.map(quoteArg).join(' ');
}

export function validateScrcpySettings(
  binaryFolder: string,
  serial: string | null,
  settings: ScrcpySettings
): string[] {
  const errors: string[] = [];
  if (!binaryFolder.trim()) {
    errors.push('Configure the scrcpy folder path before launching.');
  }

  if (settings.otg_mode) {
    if (
      settings.keyboard_mode === 'disabled' &&
      settings.mouse_mode === 'disabled' &&
      settings.gamepad_mode === 'disabled'
    ) {
      errors.push('Pure OTG mode requires at least keyboard, mouse, or gamepad enabled.');
    }
    return errors;
  }

  if (!serial) {
    errors.push('Select a connected Android device first.');
  }

  if (settings.disable_video && !settings.enable_audio && settings.no_control) {
    errors.push(
      'Cannot combine --no-video, --no-audio, and --no-control simultaneously (nothing to stream or control).'
    );
  }

  if (!settings.disable_video) {
    if (settings.video_source === 'display') {
      if (settings.max_size === 'Custom') {
        const val = Number.parseInt(settings.custom_max_size.trim(), 10);
        if (Number.isNaN(val) || val < 128 || val > 7680) {
          errors.push('Custom resolution must be a number between 128 and 7680.');
        }
      }
      if (settings.crop.trim() && !/^\d+:\d+:\d+:\d+$/.test(settings.crop.trim())) {
        errors.push('Crop must follow width:height:x:y format (e.g. 1224:1440:0:0).');
      }
      if (
        settings.new_display_enabled &&
        settings.new_display_spec.trim() &&
        !/^(\d+x\d+)?(\/\d+)?$/.test(settings.new_display_spec.trim())
      ) {
        errors.push('Virtual display spec must be WxH, /DPI, or WxH/DPI (e.g. 1920x1080/240).');
      }
    } else {
      if (settings.camera_id !== 'Auto' && settings.camera_facing !== 'Auto') {
        errors.push('--camera-id and --camera-facing cannot be used simultaneously.');
      }
      if (settings.camera_size.trim() && !/^\d+x\d+$/.test(settings.camera_size.trim())) {
        errors.push('Camera size must be WxH (e.g. 1920x1080).');
      }
      if (settings.camera_fps.trim() && !/^\d+$/.test(settings.camera_fps.trim())) {
        errors.push('Camera FPS must be a whole number.');
      }
    }

    if (settings.video_bit_rate < 1 || settings.video_bit_rate > 50) {
      errors.push('Video bitrate must be between 1M and 50M.');
    }
    if (settings.angle.trim() && Number.isNaN(Number(settings.angle.trim()))) {
      errors.push('Rotation angle (--angle) must be numeric degrees.');
    }
    if (settings.video_buffer.trim() && !/^\d+$/.test(settings.video_buffer.trim())) {
      errors.push('Video buffer (--video-buffer) must be a non-negative integer in ms.');
    }
  }

  if (settings.enable_audio) {
    if (settings.audio_buffer.trim() && !/^\d+$/.test(settings.audio_buffer.trim())) {
      errors.push('Audio buffer (--audio-buffer) must be a non-negative integer in ms.');
    }
    if (
      settings.audio_output_buffer.trim() &&
      !/^\d+$/.test(settings.audio_output_buffer.trim())
    ) {
      errors.push('Audio output buffer (--audio-output-buffer) must be a non-negative integer.');
    }
  }

  if (settings.record_enabled && !settings.record_dir.trim()) {
    errors.push('Recording is enabled, but no recordings folder is selected.');
  }

  if (settings.time_limit.trim() && !/^[1-9]\d*$/.test(settings.time_limit.trim())) {
    errors.push('Time limit (--time-limit) must be a positive integer in seconds.');
  }

  return errors;
}
