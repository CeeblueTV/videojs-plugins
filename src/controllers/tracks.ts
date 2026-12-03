export type RemovableTrackList<T> = {
  readonly length: number;
  readonly [index: number]: T | undefined;
  removeTrack(track: T): void;
};

/**
 * Removes every track of a Video.js track list, from the front since the list shrinks on each removal.
 */
export function removeAllTracks<T>(list: RemovableTrackList<T>) {
  for (let track = list[0]; track; track = list[0]) {
    list.removeTrack(track);
  }
}
