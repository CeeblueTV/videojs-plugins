import { describe, expect, it } from 'vitest';
import { removeAllTracks, type RemovableTrackList } from './tracks';

// Mimics a Video.js TrackList: index access, and removeTrack shifts the next tracks down
function trackList(ids: string[]) {
  const tracks = ids.map(id => ({ id }));
  const list = {
    get length() {
      return tracks.length;
    },
    removeTrack(track: { id: string }) {
      tracks.splice(tracks.indexOf(track), 1);
    }
  };

  return new Proxy(list, {
    get(target, key, receiver) {
      return typeof key === 'string' && /^\d+$/.test(key) ? tracks[Number(key)] : Reflect.get(target, key, receiver);
    }
  }) as unknown as RemovableTrackList<{ id: string }>;
}

describe('removeAllTracks', () => {
  it('removes every track of a list that shrinks on each removal', () => {
    const list = trackList(['auto', '1', '2', '3']);

    removeAllTracks(list);
    expect(list.length).toBe(0);
  });

  it('accepts an empty list', () => {
    const list = trackList([]);

    removeAllTracks(list);
    expect(list.length).toBe(0);
  });
});
