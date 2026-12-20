import assert from 'node:assert/strict';
import test from 'node:test';
import {
  extractDeviceWifiIp,
  isConnectSuccess,
  isPairSuccess,
  normalizeAdbAddress,
  parseAdbDevices,
  parseAdbMdnsServices,
  parsePairInput,
  parseScrcpyApps,
  parseScrcpyCameras,
  parseScrcpyDisplays,
  parseScrcpyEncoders,
  resolveRecordingExtension,
} from '../electron/parsers';

test('normalizeAdbAddress handles prefixes and default port', () => {
  assert.equal(normalizeAdbAddress('adb connect 100.64.0.1', 5555), '100.64.0.1:5555');
  assert.equal(normalizeAdbAddress('adb.exe connect 192.168.1.42:41231', 5555), '192.168.1.42:41231');
  assert.equal(normalizeAdbAddress('   '), '');
});

test('parsePairInput extracts address and code', () => {
  assert.deepEqual(
    parsePairInput('adb pair 192.168.1.42:37451 482910', ''),
    ['192.168.1.42:37451', '482910']
  );
  assert.deepEqual(
    parsePairInput('192.168.1.42:37451', '123456'),
    ['192.168.1.42:37451', '123456']
  );
});

test('parseAdbMdnsServices finds connect and pair endpoints', () => {
  const sample = [
    'List of discovered mdns services',
    'adb-123\t_adb-tls-connect._tcp\t192.168.1.42:41231',
    'adb-123\t_adb-tls-pairing._tcp\t192.168.1.42:37451',
  ].join('\n');
  assert.deepEqual(parseAdbMdnsServices(sample), {
    connectEndpoint: '192.168.1.42:41231',
    pairEndpoint: '192.168.1.42:37451',
  });
});

test('parseAdbDevices parses USB and wireless devices', () => {
  const sample = [
    'List of devices attached',
    '192.168.1.42:41231 offline model:Phone',
    'RZCW123 device product:shiba model:Pixel_8 device:shiba transport_id:1',
  ].join('\n');
  const devices = parseAdbDevices(sample);
  assert.equal(devices.length, 2);
  assert.equal(devices[0].connection, 'Wi-Fi');
  assert.equal(devices[0].state, 'offline');
  assert.equal(devices[1].connection, 'USB');
  assert.equal(devices[1].model, 'Pixel 8');
});

test('pair and connect success helpers', () => {
  assert.equal(isPairSuccess(0, 'Successfully paired to 192.168.1.42:37451'), true);
  assert.equal(isPairSuccess(1, 'Failed: wrong code'), false);
  assert.equal(isConnectSuccess(0, 'connected to 192.168.1.42:5555'), true);
  assert.equal(isConnectSuccess(0, 'cannot connect to 192.168.1.42:5555'), false);
});

test('parseScrcpyEncoders extracts video and audio encoders', () => {
  const sample = [
    '    --video-codec=h264 --video-encoder=\'OMX.qcom.video.encoder.avc\' (hw)',
    '    --video-codec=h265 --video-encoder=\'c2.android.hevc.encoder\' (sw)',
    '    --audio-codec=opus --audio-encoder=\'c2.android.opus.encoder\' (sw)',
  ].join('\n');
  const res = parseScrcpyEncoders(sample);
  assert.equal(res.video.length, 2);
  assert.equal(res.audio.length, 1);
  assert.equal(res.video[0].name, 'OMX.qcom.video.encoder.avc');
  assert.equal(res.video[0].kind, 'hw');
});

test('parseScrcpyDisplays, parseScrcpyCameras, parseScrcpyApps', () => {
  assert.deepEqual(
    parseScrcpyDisplays('    --display-id=0    (1080x2400)'),
    [{ id: '0', resolution: '1080x2400' }]
  );
  assert.deepEqual(
    parseScrcpyCameras('    --camera-id=0 (facing=back, 4032x3024, fps=[30, 60])'),
    [{ id: '0', facing: 'back', size: '4032x3024', fps: '30, 60' }]
  );
  assert.deepEqual(
    parseScrcpyApps(' - YouTube          com.google.android.youtube\n * Settings         com.android.settings'),
    [
      { name: 'YouTube', pkg: 'com.google.android.youtube', kind: 'user' },
      { name: 'Settings', pkg: 'com.android.settings', kind: 'system' },
    ]
  );
});

test('extractDeviceWifiIp and resolveRecordingExtension', () => {
  assert.equal(extractDeviceWifiIp('192.168.1.0/24 dev wlan0 proto kernel scope link src 192.168.1.42'), '192.168.1.42');
  assert.equal(resolveRecordingExtension({ record_format: 'Auto', disable_video: false }), 'mp4');
  assert.equal(resolveRecordingExtension({ record_format: 'Auto', disable_video: true }), 'opus');
  assert.equal(resolveRecordingExtension({ record_format: 'mkv', disable_video: false }), 'mkv');
});
