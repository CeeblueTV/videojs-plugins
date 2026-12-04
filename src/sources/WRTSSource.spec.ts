import { describe, expect, it, vi } from 'vitest';
import { Metadata } from '@ceeblue/wrts-client';
import { enrichWRTSKeySystemsWithMetadata } from './WRTSDRM';
import { WRTSSource } from './WRTSSource';

describe('WRTSSource.bufferLimitHigh', () => {
  // The setter only forwards to the wrts-client Player, no need to start a playback
  function sourceWithPlayer() {
    const source = Object.create(WRTSSource.prototype) as WRTSSource;

    source.wrtsPlayer = { bufferLimitHigh: 1000 } as WRTSSource['wrtsPlayer'];
    return source;
  }

  it('sets a fixed maximum', () => {
    const source = sourceWithPlayer();

    source.bufferLimitHigh = 800;
    expect(source.wrtsPlayer.bufferLimitHigh).toBe(800);
  });

  it('forwards undefined to go back to the automatic maximum', () => {
    const source = sourceWithPlayer();

    source.bufferLimitHigh = undefined;
    expect(source.wrtsPlayer.bufferLimitHigh).toBeUndefined();
  });
});

describe('WRTSSource play/pause', () => {
  function routedSource(running: boolean) {
    const source = Object.create(WRTSSource.prototype) as WRTSSource;
    const techPlay = vi.fn(() => Promise.resolve());
    const techPause = vi.fn();
    const tech = { play: techPlay, pause: techPause };

    source.wrtsPlayer = { running, paused: false, stop: vi.fn() } as unknown as WRTSSource['wrtsPlayer'];
    Object.assign(source, { _player: {} });
    (source as unknown as { _routePlayPause(t: typeof tech): void })._routePlayPause(tech);
    return { source, tech, techPlay, techPause };
  }

  it('pauses and resumes through wrts-client, which would otherwise restart the element', () => {
    const { source, tech, techPlay, techPause } = routedSource(true);

    tech.pause();
    expect(source.wrtsPlayer.paused).toBe(true);
    expect(techPause).not.toHaveBeenCalled();

    tech.play();
    expect(source.wrtsPlayer.paused).toBe(false);
    expect(techPlay).not.toHaveBeenCalled();

    // Not paused by the viewer, e.g. rebuffering: the element's play as before
    tech.play();
    expect(techPlay).toHaveBeenCalledTimes(1);
  });

  it('uses the element when wrts-client is not running', () => {
    const { source, tech, techPause } = routedSource(false);

    tech.pause();
    expect(techPause).toHaveBeenCalledTimes(1);
    expect(source.wrtsPlayer.paused).toBe(false);
  });

  it('restores the tech methods on dispose, the tech outlives the source', () => {
    const { source, tech, techPlay, techPause } = routedSource(true);

    source.dispose();
    expect(tech.play).toBe(techPlay);
    expect(tech.pause).toBe(techPause);
  });
});

describe('enrichWRTSKeySystemsWithMetadata', () => {
  const metadata = new Metadata({
    tracks: [
      {
        id: 1,
        type: 'audio',
        codec: 'mp4a.40.2',
        config: '',
        contentProtection: 'd046a1fcfa495133a60aaca985c3204b'
      },
      {
        id: 4,
        type: 'video',
        codec: 'avc1.64001f',
        config: '',
        contentProtection: 'd046a1fcfa495133a60aaca985c3204b'
      }
    ],
    contentProtection: [
      {
        kid: 'd046a1fcfa495133a60aaca985c3204b',
        scheme: 'cenc',
        pssh: {
          'edef8ba979d64acea3c827dcd51d21ed': 'AAAAP3Bzc2gAAAAA7e+LqXnWSs6jyCfc1R0h7QAAAB8='
        }
      }
    ]
  });

  it('normalizes string-based Widevine and PlayReady configs to supportedConfigurations', () => {
    const keySystems = enrichWRTSKeySystemsWithMetadata({
      'com.widevine.alpha': 'https://widevine.example.com',
      'com.microsoft.playready': 'https://playready.example.com'
    }, metadata);

    expect(keySystems).toMatchObject({
      'com.widevine.alpha': {
        url: 'https://widevine.example.com',
        supportedConfigurations: [{
          audioCapabilities: [{ contentType: 'audio/mp4; codecs="mp4a.40.2"' }],
          videoCapabilities: [{ contentType: 'video/mp4; codecs="avc1.64001f"' }]
        }],
        pssh: expect.any(Uint8Array)
      },
      'com.microsoft.playready': {
        url: 'https://playready.example.com',
        supportedConfigurations: [{
          audioCapabilities: [{ contentType: 'audio/mp4; codecs="mp4a.40.2"' }],
          videoCapabilities: [{ contentType: 'video/mp4; codecs="avc1.64001f"' }]
        }]
      }
    });
  });

  it('keeps supportedConfigurations, adds pssh when available, and leaves FairPlay as-is', () => {
    const supportedConfigurations = [{
      audioCapabilities: [{ contentType: 'audio/mp4; codecs="mp4a.40.2"' }],
      videoCapabilities: [{ contentType: 'video/mp4; codecs="avc1.64001f"' }]
    }];
    const keySystems = enrichWRTSKeySystemsWithMetadata({
      'com.widevine.alpha': {
        url: 'https://widevine.example.com',
        supportedConfigurations
      },
      'com.apple.fps': {
        certificateUri: 'https://fps.example.com/cert',
        licenseUri: 'https://fps.example.com/license'
      }
    }, metadata);

    expect(keySystems).toMatchObject({
      'com.widevine.alpha': {
        url: 'https://widevine.example.com',
        supportedConfigurations,
        pssh: expect.any(Uint8Array)
      },
      'com.apple.fps': {
        certificateUri: 'https://fps.example.com/cert',
        licenseUri: 'https://fps.example.com/license'
      }
    });
  });

  it('converts object configs without supportedConfigurations to the same supportedConfigurations flow', () => {
    const keySystems = enrichWRTSKeySystemsWithMetadata({
      'com.widevine.alpha': {
        url: 'https://widevine.example.com',
        audioContentType: 'audio/mp4; codecs="mp4a.40.2"',
        videoContentType: 'video/mp4; codecs="avc1.64001f"',
        audioRobustness: 'SW_SECURE_CRYPTO',
        videoRobustness: 'SW_SECURE_DECODE'
      }
    }, metadata);

    expect(keySystems).toMatchObject({
      'com.widevine.alpha': {
        url: 'https://widevine.example.com',
        pssh: expect.any(Uint8Array),
        supportedConfigurations: [{
          audioCapabilities: [{
            contentType: 'audio/mp4; codecs="mp4a.40.2"',
            robustness: 'SW_SECURE_CRYPTO'
          }],
          videoCapabilities: [{
            contentType: 'video/mp4; codecs="avc1.64001f"',
            robustness: 'SW_SECURE_DECODE'
          }]
        }]
      }
    });

    expect(keySystems?.['com.widevine.alpha']).not.toHaveProperty('audioContentType');
    expect(keySystems?.['com.widevine.alpha']).not.toHaveProperty('videoContentType');
  });

  it('uses supportedConfigurations when metadata exposes multiple encrypted video codecs', () => {
    const multiCodecMetadata = new Metadata({
      tracks: [
        {
          id: 1,
          type: 'audio',
          codec: 'mp4a.40.2',
          config: '',
          contentProtection: 'd046a1fcfa495133a60aaca985c3204b'
        },
        {
          id: 4,
          type: 'video',
          codec: 'avc1.640028',
          config: '',
          contentProtection: 'd046a1fcfa495133a60aaca985c3204b'
        },
        {
          id: 5,
          type: 'video',
          codec: 'avc1.64001f',
          config: '',
          contentProtection: 'd046a1fcfa495133a60aaca985c3204b'
        }
      ],
      contentProtection: [
        {
          kid: 'd046a1fcfa495133a60aaca985c3204b',
          scheme: 'cenc',
          pssh: {
            'edef8ba979d64acea3c827dcd51d21ed': 'AAAAP3Bzc2gAAAAA7e+LqXnWSs6jyCfc1R0h7QAAAB8='
          }
        }
      ]
    });

    const keySystems = enrichWRTSKeySystemsWithMetadata({
      'com.widevine.alpha': {
        url: 'https://widevine.example.com',
        audioRobustness: 'SW_SECURE_CRYPTO',
        videoRobustness: 'SW_SECURE_DECODE'
      }
    }, multiCodecMetadata);

    expect(keySystems).toMatchObject({
      'com.widevine.alpha': {
        url: 'https://widevine.example.com',
        pssh: expect.any(Uint8Array),
        supportedConfigurations: [{
          audioCapabilities: [{
            contentType: 'audio/mp4; codecs="mp4a.40.2"',
            robustness: 'SW_SECURE_CRYPTO'
          }],
          videoCapabilities: [
            {
              contentType: 'video/mp4; codecs="avc1.640028"',
              robustness: 'SW_SECURE_DECODE'
            },
            {
              contentType: 'video/mp4; codecs="avc1.64001f"',
              robustness: 'SW_SECURE_DECODE'
            }
          ]
        }]
      }
    });

    expect(keySystems?.['com.widevine.alpha']).not.toHaveProperty('videoContentType');
  });
});

describe('WRTSSource contrib-eme options', () => {
  it('restores the player-wide options on dispose, so the next source gets only its own key systems', () => {
    const metadata = new Metadata({
      tracks: [{ id: 1, type: 'video', codec: 'avc1.64001f', config: '', contentProtection: 'd046a1fcfa495133a60aaca985c3204b' }],
      contentProtection: [{
        kid: 'd046a1fcfa495133a60aaca985c3204b',
        scheme: 'cenc',
        pssh: { 'edef8ba979d64acea3c827dcd51d21ed': 'AAAAP3Bzc2gAAAAA7e+LqXnWSs6jyCfc1R0h7QAAAB8=' }
      }]
    });
    const eme = { options: { custom: true } as Record<string, unknown>, initializeMediaKeys: vi.fn() };
    const source = Object.create(WRTSSource.prototype) as WRTSSource;

    Object.assign(source, {
      _player: { eme },
      _source: { keySystems: { 'com.widevine.alpha': 'https://widevine.example.com' } },
      _mediaKeysInitializationAttempted: false,
      wrtsPlayer: { stop: vi.fn() }
    });
    (source as unknown as { _prepareEMEConfiguration(metadata: Metadata): void })._prepareEMEConfiguration(metadata);
    expect(eme.options).toHaveProperty('keySystems');

    source.dispose();
    expect(eme.options).toEqual({ custom: true });
  });
});
