# HUBscrcpy-React

A cross-platform desktop GUI and multi-instance launcher for [Genymobile/scrcpy](https://github.com/Genymobile/scrcpy), built with **Electron**, **React**, **Tailwind CSS**, and **TypeScript**.

Runs natively on **Windows** and **Linux** with real `adb` / `scrcpy` process management, live console logs, hardware scanners, wireless debugging support, and automatic timestamped recording filenames.

---

## Features

- **Device Manager & Wireless ADB**
  - Detects connected USB and Wi-Fi devices via `adb devices -l` and automatically prunes stale `offline` wireless entries.
  - **USB ↔ TCP/IP (5555) Toggle:** Switch a USB device to TCP/IP mode with automatic Wi-Fi IP detection, or revert back to USB mode (`adb usb`).
  - **Unified Pair / Connect:** Supports both Android 11+ Wireless Debugging (`adb pair` with mDNS auto-discovery) and direct TCP/IP connections (`ip:5555` / Tailscale).
- **Multi-Instance Session Manager**
  - Launch and monitor multiple `scrcpy` windows simultaneously with live stdout/stderr streaming, PID tracking, elapsed timers, individual **Stop**, and **Stop All**.
- **Device Scanners**
  - Scans device-specific encoders (`--list-encoders`) for both video and audio codecs.
  - Scans connected displays (`--list-displays`), cameras (`--list-cameras`), and launchable apps (`--list-apps`).
- **5 Control Tabs**
  1. **Video & Camera:** Resolution, FPS, bitrate, codec (`h264`/`h265`/`av1`), hardware encoder, display ID, virtual display (`--new-display`, `--start-app`), crop, camera mirroring, orientation lock, rotation angle, and buffering.
  2. **Audio:** Audio forwarding toggle, codec (`opus`/`aac`/`flac`/`raw`), bitrate, source selection, custom audio encoder, `--audio-dup`, buffers, and `--require-audio`.
  3. **Input & Control:** Read-only mode (`--no-control`, automatically omits incompatible flags), UHID/AOA/SDK keyboard, mouse, and gamepad modes, pure OTG mode (`--otg`), power/clipboard flags, and shortcut modifier.
  4. **Window & Recording:** Window geometry and render driver, `--no-window`, native folder picker with auto-generated timestamped recording filenames, format, record orientation, time limit, and playback toggles.
  5. **Connection & Advanced:** Push target, port range, ADB forward/kill, pause-on-exit, verbosity, and custom extra flags.
- **Presets & Persistence**
  - 6 built-in presets plus custom save/delete presets persisted to `presets.json`.
  - Settings (`config.json`) and theme (`Dark`/`Light`) are stored in:
    - **Windows:** `%LOCALAPPDATA%\HUBscrcpy\`
    - **Linux:** `~/.config/HUBscrcpy/` (or `$XDG_CONFIG_HOME/HUBscrcpy/`)
- **Desktop Quality-of-Life**
  - Native folder pickers for `scrcpy` binaries and recordings.
  - Full-width responsive layout that expands cleanly when maximized or fullscreen.
  - Zoom shortcuts: `Ctrl + +` / `Ctrl + =` (zoom in), `Ctrl + -` (zoom out), `Ctrl + 0` (reset).
  - Live CLI command preview with one-click copy.

---

## Requirements

- **Node.js** 20+ (22 LTS recommended)
- **scrcpy & adb** (auto-detected from, in order):
  1. Folder selected in the app (`config.json`)
  2. Bundled `resources/scrcpy/` folder
  3. System `PATH`

---

## Local Development

```bash
git clone https://github.com/ssit-helix1302/HUBscrcpy-React.git
cd HUBscrcpy-React
npm install
npm start
```

Available scripts:

| Command | Description |
| :--- | :--- |
| `npm run dev` | Run Vite dev server + Electron with live reload |
| `npm start` | Build renderer & Electron main, then launch desktop app |
| `npm run lint` | Type-check both renderer and Electron TypeScript |
| `npm test` | Run parser unit tests (`node --test`) |
| `npm run build` | Production build (`dist/` + `dist-electron/`) |
| `npm run pack:win` | Package Windows NSIS installer + portable `.exe` into `release/` |
| `npm run pack:linux` | Package Linux `.AppImage` + `.tar.gz` into `release/` |

> **Note for npm 11+ users:** If npm blocks install scripts, run `npm install-scripts approve electron esbuild` once before `npm start`.

---

## Building Installers Locally

To bundle `scrcpy` offline inside the packaged app, extract the official [Genymobile/scrcpy](https://github.com/Genymobile/scrcpy/releases) release for your OS into `resources/scrcpy/`, then run:

- **Windows:**
  ```powershell
  npm run pack:win
  ```
  Outputs NSIS installer and portable `.exe` to `release\`.

- **Linux:**
  ```bash
  npm run pack:linux
  ```
  Outputs `.AppImage` and `.tar.gz` to `release/`. *(Note: some Ubuntu/Debian setups require `libfuse2` to run AppImage files.)*

---

## Automated GitHub Actions (CI & Releases)

- **CI (`.github/workflows/ci.yml`):** Runs type-checking, unit tests, and production builds on both `ubuntu-latest` and `windows-latest` for every push and pull request.
- **Releases (`.github/workflows/releases.yml`):** Downloads `Genymobile/scrcpy` for Windows and Linux, bundles it, builds all installers/archives, and publishes a GitHub Release automatically when you push a `v*` tag:

```bash
git tag v1.0.0
git push origin v1.0.0
```

You can also trigger a release manually from **GitHub → Actions → Releases → Run workflow** and choose which `scrcpy` version tag to bundle.

---

## Wireless ADB Quick Start

### Option A: Android 11+ Wireless Debugging (No USB)
1. On your phone, enable **Developer options → Wireless debugging**.
2. Tap **Pair device with pairing code** to get the pairing `IP:Port` and 6-digit code.
3. Enter both in **Wireless ADB**, then click **Pair / Connect**.
4. If not auto-connected via mDNS, enter the main Wireless debugging `IP:Port` with **Pair Code** empty and click **Pair / Connect**.

### Option B: USB to TCP/IP (5555) (LAN & Tailscale)
1. Connect your phone via USB with **USB debugging** enabled and click **Refresh Devices**.
2. Click **Switch to TCP/IP (5555)**.
3. Unplug USB, verify `<ip>:5555` (or Tailscale `100.x.y.z:5555`), leave **Pair Code** empty, and click **Pair / Connect**.
4. Click **Switch to USB** anytime to revert back.

---

## Project Structure

```text
HUBscrcpy-React/
├── electron/
│   ├── config.ts          # OS config dirs, presets persistence, binary discovery
│   ├── main.ts            # BrowserWindow, zoom shortcuts, IPC handlers, dialogs
│   ├── parsers.ts         # ADB & scrcpy output parsers and formatting helpers
│   ├── preload.ts         # Sandboxed contextBridge API (window.hubscrcpy)
│   └── scrcpyRunner.ts    # Child process runner & multi-instance session manager
├── src/
│   ├── components/
│   │   └── Launcher.tsx   # Main 5-tab UI, device bar, sessions, console drawer
│   ├── utils/
│   │   ├── desktopBridge.ts
│   │   └── scrcpyConfig.ts
│   ├── App.tsx
│   ├── index.css
│   └── main.tsx
├── tests/
│   └── parsers.test.ts    # Unit tests for parsers & helpers
├── assets/                # Windows (.ico) & Linux (.png) app icons
├── resources/scrcpy/      # Optional bundled scrcpy binaries for packaging
├── .github/workflows/     # CI and automated Win/Linux Release workflows
├── electron-builder.yml
└── package.json
```

---

## Screenshots

### Video & Camera (Stream Quality & Encoders)
![Video & Camera tab](docs/screenshots/01-video-camera-dark.png)

### Video & Camera (Display, Virtual Display & Orientation)
![Video display and orientation settings](docs/screenshots/02-video-display-orientation-dark.png)

### Input & Control (Light Mode)
![Input & Control tab in light mode](docs/screenshots/03-input-control-light.png)

### Audio
![Audio tab](docs/screenshots/04-audio-dark.png)

### Window & Recording
![Window & Recording tab](docs/screenshots/05-window-recording-dark.png)

### Connection & Advanced
![Connection & Advanced tab](docs/screenshots/06-connection-advanced-dark.png)

---

## License

Built as a GUI wrapper around [Genymobile/scrcpy](https://github.com/Genymobile/scrcpy) (Apache-2.0).
