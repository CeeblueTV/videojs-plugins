import { describe, expect, it } from 'vitest';
import { iceServerOf } from './WebRTCSource';

const turn = { urls: 'turn:turn.example.com:3478', username: 'user', credential: 'pass' };

describe('iceServerOf', () => {
  it('reads the iceServers array of the plugin options', () => {
    expect(iceServerOf({ iceServers: [turn] })).toEqual(turn);
  });

  it('parses the iceservers attribute of a <source> tag', () => {
    expect(iceServerOf({ iceservers: JSON.stringify([turn]) })).toEqual(turn);
  });

  it('parses the legacy iceserver object', () => {
    expect(iceServerOf({ iceserver: JSON.stringify(turn) })).toEqual(turn);
  });

  it('returns undefined when missing or malformed', () => {
    expect(iceServerOf({})).toBeUndefined();
    expect(iceServerOf({ iceservers: '[' })).toBeUndefined();
  });
});
