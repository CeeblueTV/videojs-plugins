import { describe, it, expect } from 'vitest';
import {
  protocols,
  CeeblueCloudSource,
  CeeblueAutoURLSource,
  expandSourcesToVideoJSSources,
  determineSourceTypeFromURL,
  type VideojsSourceObject
} from './sources';

// WebRTC sources have no keySystems
function keySystemsOf(source: VideojsSourceObject | undefined) {
  return source && 'keySystems' in source ? source.keySystems : undefined;
}

describe('sources', () => {
  describe('protocols', () => {
    it('should contain all supported protocols', () => {
      expect(protocols).toEqual(['wrts', 'webrtc', 'llhls', 'hls', 'dash']);
    });
  });

  describe('determineSourceTypeFromURL', () => {
    it('should return undefined for invalid URLs', () => {
      expect(determineSourceTypeFromURL('invalid-url')).toBeUndefined();
    });

    it('should detect WebRTC signaling URLs', () => {
      const result = determineSourceTypeFromURL('wss://example.com/signaling');

      expect(result).toEqual({
        type: 'application/x-ceeblue-webrtc-signaling',
        sourceType: 'webrtc'
      });
    });

    it('should detect WebRTC SDP URLs', () => {
      const result = determineSourceTypeFromURL('https://example.com/webrtc/stream');

      expect(result).toEqual({
        type: 'application/sdp',
        sourceType: 'webrtc'
      });
    });

    it('should detect WRTS URLs', () => {
      const result = determineSourceTypeFromURL('https://example.com/wrts/stream/index.json');

      expect(result).toEqual({
        type: 'application/json',
        sourceType: 'wrts'
      });
    });

    it('should detect HLS URLs', () => {
      const result = determineSourceTypeFromURL('https://example.com/stream/index.m3u8');

      expect(result).toEqual({
        type: 'application/vnd.apple.mpegurl',
        sourceType: 'hls'
      });
    });

    it('should detect DASH URLs', () => {
      const result = determineSourceTypeFromURL('https://example.com/stream/index.mpd');

      expect(result).toEqual({
        type: 'application/dash+xml',
        sourceType: 'dash'
      });
    });
  });

  describe('expandSourcesToVideoJSSources', () => {
    const keySystems = {
      'com.widevine.alpha': 'https://widevine.example.com',
      'com.apple.fps': {
        certificateUri: 'https://fps.example.com/cert',
        licenseUri: 'https://fps.example.com/license'
      }
    };

    it('should expand single Cloud source with default protocols', () => {
      const source: CeeblueCloudSource = {
        endPoint: 'example.com',
        streamName: 'test-stream'
      };

      const result = expandSourcesToVideoJSSources(source);

      // wrts, webrtc, llhls, hls, dash.
      expect(result).toHaveLength(5);
      expect(result[0]?.sourceType).toBe('wrts');
      expect(result[1]?.sourceType).toBe('webrtc');
      expect(result[2]?.sourceType).toBe('llhls');
      expect(result[3]?.sourceType).toBe('hls');
      expect(result[4]?.sourceType).toBe('dash');
    });

    it('should expand single Cloud source with specific protocols', () => {
      const source: CeeblueCloudSource = {
        endPoint: 'example.com',
        streamName: 'test-stream',
        protocols: ['webrtc', 'hls']
      };

      const result = expandSourcesToVideoJSSources(source);

      expect(result).toHaveLength(2);
      expect(result[0]?.sourceType).toBe('webrtc');
      expect(result[1]?.sourceType).toBe('hls');
    });

    it('should expand single URL source', () => {
      const source: CeeblueAutoURLSource = {
        url: 'https://example.com/stream.m3u8',
        mimeType: 'application/vnd.apple.mpegurl'
      };

      const result = expandSourcesToVideoJSSources(source);

      expect(result).toHaveLength(1);
      expect(result[0]?.src).toBe(source.url);
      expect(result[0]?.type).toBe(source.mimeType);
    });

    it('should give typed HLS and DASH URL sources their MIME type, for URLs without extension', () => {
      const result = expandSourcesToVideoJSSources({
        sources: [
          { url: 'https://example.com/live/hls', type: 'hls' },
          { url: 'https://example.com/live/ll', type: 'llhls' },
          { url: 'https://example.com/live/dash', type: 'dash' }
        ]
      });

      expect(result.map(source => source.type)).toEqual([
        'application/vnd.apple.mpegurl',
        'application/vnd.apple.mpegurl',
        'application/dash+xml'
      ]);
    });

    it('should pass DRM keySystems through HTTP URL sources', () => {
      const result = expandSourcesToVideoJSSources({
        url: 'https://example.com/stream.m3u8',
        type: 'hls',
        keySystems
      });

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        src: 'https://example.com/stream.m3u8',
        sourceType: 'hls',
        keySystems
      });
    });

    it('should add DRM keySystems to Cloud HLS and DASH sources', () => {
      const result = expandSourcesToVideoJSSources({
        endPoint: 'example.com',
        streamName: 'test-stream',
        protocols: ['hls', 'dash'],
        settings: {
          hls: {
            keySystems
          },
          dash: {
            keySystems: {
              'com.microsoft.playready': 'https://playready.example.com'
            }
          }
        }
      });

      expect(result).toHaveLength(2);
      expect(result[0]).toMatchObject({
        sourceType: 'hls',
        keySystems
      });
      expect(result[1]).toMatchObject({
        sourceType: 'dash',
        keySystems: {
          'com.microsoft.playready': 'https://playready.example.com'
        }
      });
    });

    it('should normalize robustness on Cloud DASH sources into EME supportedConfigurations', () => {
      const result = expandSourcesToVideoJSSources({
        endPoint: 'example.com',
        streamName: 'test-stream',
        protocols: ['dash'],
        keySystems: {
          'com.widevine.alpha': {
            url: 'https://widevine.example.com',
            audioRobustness: ['SW_SECURE_CRYPTO'],
            videoRobustness: ['HW_SECURE_DECODE', 'SW_SECURE_DECODE']
          }
        }
      });

      expect(result[0]).toMatchObject({
        sourceType: 'dash',
        keySystems: {
          'com.widevine.alpha': {
            url: 'https://widevine.example.com',
            supportedConfigurations: [{
              audioCapabilities: [
                { contentType: 'audio/mp4;codecs="mp4a.40.2"', robustness: 'SW_SECURE_CRYPTO' }
              ],
              videoCapabilities: [
                { contentType: 'video/mp4;codecs="avc1.42E01E"', robustness: 'HW_SECURE_DECODE' },
                { contentType: 'video/mp4;codecs="avc1.42E01E"', robustness: 'SW_SECURE_DECODE' }
              ]
            }]
          }
        }
      });
      expect(keySystemsOf(result[0])?.['com.widevine.alpha']).not.toHaveProperty('audioRobustness');
    });

    it('should drop FairPlay key systems from DASH sources (FairPlay is HLS-only)', () => {
      const [hls, dash] = expandSourcesToVideoJSSources({
        endPoint: 'example.com',
        streamName: 'test-stream',
        protocols: ['hls', 'dash'],
        keySystems: {
          'com.widevine.alpha': 'https://widevine.example.com',
          'com.apple.fps': {
            certificateUri: 'https://fps.example.com/cert',
            licenseUri: 'https://fps.example.com/license'
          }
        }
      });

      // HLS keeps FairPlay.
      expect(keySystemsOf(hls)).toHaveProperty('com.apple.fps');
      // DASH drops it but keeps Widevine.
      expect(keySystemsOf(dash)).toHaveProperty('com.widevine.alpha');
      expect(keySystemsOf(dash)).not.toHaveProperty('com.apple.fps');
    });

    it('should drop keySystems entirely from a DASH source configured with only FairPlay', () => {
      const result = expandSourcesToVideoJSSources({
        endPoint: 'example.com',
        streamName: 'test-stream',
        protocols: ['dash'],
        keySystems: {
          'com.apple.fps': {
            certificateUri: 'https://fps.example.com/cert',
            licenseUri: 'https://fps.example.com/license'
          }
        }
      });

      expect(result[0]).toMatchObject({ sourceType: 'dash' });
      expect(result[0]).not.toHaveProperty('keySystems');
    });

    it('should apply global keySystems to DRM-capable Cloud protocols', () => {
      const result = expandSourcesToVideoJSSources({
        endPoint: 'example.com',
        streamName: 'test-stream',
        protocols: ['wrts', 'webrtc', 'hls', 'dash'],
        keySystems
      });

      expect(result).toHaveLength(4);
      expect(result[0]).toMatchObject({
        sourceType: 'wrts',
        keySystems
      });
      expect(result[1]).toMatchObject({
        sourceType: 'webrtc'
      });
      expect(result[1]).not.toHaveProperty('keySystems');
      expect(result[2]).toMatchObject({
        sourceType: 'hls',
        keySystems
      });
      // DASH drops the HLS-only FairPlay entry, keeping Widevine.
      expect(result[3]).toMatchObject({
        sourceType: 'dash',
        keySystems: { 'com.widevine.alpha': 'https://widevine.example.com' }
      });
      expect(keySystemsOf(result[3])).not.toHaveProperty('com.apple.fps');
    });

    it('should pass DRM keySystems through WRTS URL sources', () => {
      const result = expandSourcesToVideoJSSources({
        url: 'https://example.com/wrts/test-stream/index.json',
        type: 'wrts',
        keySystems
      });

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        src: 'https://example.com/wrts/test-stream/index.json',
        sourceType: 'wrts',
        keySystems
      });
    });

    it('should apply global keySystems to DRM-capable URL sources', () => {
      const dashResult = expandSourcesToVideoJSSources({
        url: 'https://example.com/stream.mpd',
        type: 'dash',
        keySystems
      });
      const wrtsResult = expandSourcesToVideoJSSources({
        url: 'https://example.com/wrts/test-stream/index.json',
        type: 'wrts',
        keySystems
      });

      expect(dashResult[0]).toMatchObject({
        sourceType: 'dash',
        keySystems: { 'com.widevine.alpha': 'https://widevine.example.com' }
      });
      expect(keySystemsOf(dashResult[0])).not.toHaveProperty('com.apple.fps');
      expect(wrtsResult[0]).toMatchObject({
        sourceType: 'wrts',
        keySystems
      });
    });

    it('should apply global keySystems to auto-detected DRM URL sources', () => {
      const result = expandSourcesToVideoJSSources({
        url: 'https://example.com/wrts/test-stream/index.json',
        keySystems
      });

      expect(result[0]).toMatchObject({
        src: 'https://example.com/wrts/test-stream/index.json',
        keySystems
      });
    });

    it('should add DRM keySystems to Cloud WRTS sources', () => {
      const result = expandSourcesToVideoJSSources({
        endPoint: 'example.com',
        streamName: 'test-stream',
        protocols: ['wrts'],
        settings: {
          wrts: {
            keySystems
          }
        }
      });

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        sourceType: 'wrts',
        keySystems
      });
    });

    it('should merge top-level settings into Cloud sources', () => {
      const result = expandSourcesToVideoJSSources({
        settings: {
          hls: {
            keySystems
          }
        },
        sources: [
          {
            endPoint: 'example.com',
            streamName: 'stream-a',
            protocols: ['hls']
          },
          {
            endPoint: 'example.com',
            streamName: 'stream-b',
            protocols: ['hls'],
            settings: {
              hls: {
                format: 'ts'
              }
            }
          }
        ]
      });

      expect(result).toHaveLength(2);
      expect(result[0]).toMatchObject({
        sourceType: 'hls',
        keySystems
      });
      expect(result[1]).toMatchObject({
        sourceType: 'hls',
        keySystems
      });
      expect(result[1]?.src).toContain('/ts/stream-b/');
    });

    it('should merge top-level WRTS keySystems into Cloud sources', () => {
      const result = expandSourcesToVideoJSSources({
        settings: {
          wrts: {
            keySystems
          }
        },
        sources: [
          {
            endPoint: 'example.com',
            streamName: 'stream-a',
            protocols: ['wrts']
          }
        ]
      });

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        sourceType: 'wrts',
        keySystems
      });
    });

    it('should let per-protocol settings override global keySystems', () => {
      const result = expandSourcesToVideoJSSources({
        endPoint: 'example.com',
        streamName: 'test-stream',
        protocols: ['wrts', 'hls', 'dash'],
        keySystems,
        settings: {
          wrts: {
            keySystems: {
              'com.widevine.alpha': 'https://wrts.example.com'
            }
          },
          hls: {
            keySystems: {
              'com.apple.fps': {
                certificateUri: 'https://override.example.com/cert',
                licenseUri: 'https://override.example.com/license'
              }
            }
          }
        }
      });

      expect(result[0]).toMatchObject({
        sourceType: 'wrts',
        keySystems: {
          'com.widevine.alpha': 'https://wrts.example.com'
        }
      });
      expect(result[1]).toMatchObject({
        sourceType: 'hls',
        keySystems: {
          'com.apple.fps': {
            certificateUri: 'https://override.example.com/cert',
            licenseUri: 'https://override.example.com/license'
          }
        }
      });
      // Global keySystems still apply to DASH, minus the HLS-only FairPlay entry.
      expect(result[2]).toMatchObject({
        sourceType: 'dash',
        keySystems: { 'com.widevine.alpha': 'https://widevine.example.com' }
      });
      expect(keySystemsOf(result[2])).not.toHaveProperty('com.apple.fps');
    });

    it('should add the access token and query to every protocol, WebRTC included, keeping the port', () => {
      const query = new URLSearchParams({ foo: 'bar' });
      const result = expandSourcesToVideoJSSources({
        endPoint: 'example.com:8443',
        streamName: 'stream',
        accessToken: 'tok',
        query,
        protocols: ['webrtc', 'hls']
      });

      expect(result[0]?.src).toBe('wss://example.com:8443/webrtc/stream?foo=bar&id=tok');
      expect(result[1]?.src).toBe('https://example.com:8443/hls/stream/index.m3u8?foo=bar&id=tok');
      // The caller's query is left untouched
      expect(query.toString()).toBe('foo=bar');
    });

    it('should take the WRTS format from the stream name extension, the other protocols play the bare name', () => {
      const result = expandSourcesToVideoJSSources({
        endPoint: 'example.com',
        streamName: 'stream.CMAF',
        accessToken: 'tok',
        protocols: ['wrts', 'webrtc', 'dash'],
        settings: { wrts: { format: 'mp4' } }
      });

      expect(result.map(source => source.src)).toEqual([
        'https://example.com/wrts/stream/index.json?ext=cmaf&id=tok',
        'wss://example.com/webrtc/stream?id=tok',
        'https://example.com/cmaf/stream/index.mpd?id=tok'
      ]);
    });

    it('should send the WRTS format setting as the ext query parameter of WRTS only', () => {
      const result = expandSourcesToVideoJSSources({
        endPoint: 'example.com',
        streamName: 'out+name.with.dots',
        protocols: ['wrts', 'hls'],
        query: new URLSearchParams({ ext: 'rts' }),
        settings: { wrts: { format: 'mp4' } }
      });

      expect(result[0]?.src).toBe('https://example.com/wrts/out+name.with.dots/index.json?ext=mp4');
      expect(result[1]?.src).toBe('https://example.com/hls/out+name.with.dots/index.m3u8?ext=rts');
    });

    it('should set the type of URL sources detected from their path, so their DRM is normalized', () => {
      const result = expandSourcesToVideoJSSources({
        url: 'https://example.com/cmaf/stream/index.mpd',
        keySystems: {
          'com.widevine.alpha': 'https://widevine.example.com',
          'com.apple.fps': {
            certificateUri: 'https://fps.example.com/cert',
            licenseUri: 'https://fps.example.com/license'
          }
        }
      });

      expect(result[0]).toMatchObject({ sourceType: 'dash', type: 'application/dash+xml' });
      expect(keySystemsOf(result[0])).toHaveProperty('com.widevine.alpha');
      // DASH drops FairPlay
      expect(keySystemsOf(result[0])).not.toHaveProperty('com.apple.fps');
    });

    it('should keep the ICE servers of WebRTC URL sources', () => {
      const iceServers = [{ urls: 'turn:turn.example.com:3478', username: 'user', credential: 'pass' }];
      const result = expandSourcesToVideoJSSources({
        url: 'wss://example.com/webrtc/stream',
        type: 'webrtc',
        iceServers
      });

      expect(result[0]).toMatchObject({ sourceType: 'webrtc', iceServers });
    });
  });
});
