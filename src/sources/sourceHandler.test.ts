import { describe, expect, it } from 'vitest';
import SourceHandler from './sourceHandler';
import type { VideojsSourceObject } from './sources';

const canHandle = (source: object) => SourceHandler.canHandleSource(source as VideojsSourceObject);

describe('SourceHandler.canHandleSource', () => {
  it('leaves typed sources that are not Ceeblue ones to the other handlers', () => {
    expect(canHandle({ src: 'https://cdn.example.com/video.mp4', type: 'video/mp4' })).toBe('');
    expect(canHandle({ src: 'https://cdn.example.com/playlist.m3u8', type: 'application/x-mpegURL' })).toBe('');
    expect(canHandle({ src: 'https://cdn.example.com/manifest.mpd', type: 'application/dash+xml' })).toBe('');
  });

  it('leaves Ceeblue HLS and DASH URLs to the other handlers', () => {
    expect(canHandle({ src: 'https://example.com/cmaf/stream/index.m3u8' })).toBe('');
    expect(canHandle({ src: 'https://example.com/cmaf/stream/index.mpd', sourceType: 'dash' })).toBe('');
  });

  it('claims the Ceeblue WebRTC and WRTS sources', () => {
    expect(canHandle({ src: 'wss://example.com/webrtc/stream' })).toBe('probably');
    expect(canHandle({ src: 'https://example.com/webrtc/stream' })).toBe('probably');
    expect(canHandle({ src: 'https://example.com/wrts/stream/index.json' })).toBe('probably');
    expect(canHandle({ src: 'https://example.com/custom', type: 'application/x-ceeblue-webrtc-signaling' })).toBe('probably');
  });

  it('only tries untyped unknown URLs over http(s) or ws(s)', () => {
    expect(canHandle({ src: 'https://example.com/custom' })).toBe('maybe');
    expect(canHandle({ src: 'blob:https://example.com/1234' })).toBe('');
  });
});
