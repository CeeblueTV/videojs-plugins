import videojs from 'video.js';
import type { Metadata, Player as WRTSPlayer } from '@ceeblue/wrts-client';
import type { QualityLevel, QualityLevelList } from '../qualityLevels';
import type AudioTrack from 'video.js/dist/types/tracks/audio-track';
import type HtmlTrackElement from 'video.js/dist/types/tracks/html-track-element';
import type Player from 'video.js/dist/types/player';
import { WRTSSource } from '../sources/WRTSSource';
import { bytesPerSecondToBitsPerSecond, readableByterate } from './bitrate';
import { removeAllTracks, type RemovableTrackList } from './tracks';

// Video.js sets `track` at runtime, its types miss it. TextTrack is the DOM one: Video.js types miss `mode`.
type RemoteTextTrack = HtmlTrackElement & { readonly track: TextTrack | undefined };

const DATA_TRACK_TYPE = 0;
const AUDIO_TRACK_TYPE = 1;
const VIDEO_TRACK_TYPE = 2;

function textDecoderValue(data: Uint8Array): string {
  try {
    return new TextDecoder().decode(data);
  } catch {
    return JSON.stringify(Array.from(data));
  }
}

/**
 * The WRTSTracksController, Implements VideoJS Quality Levels for Ceeblue's WRTS sources.
 */
export class WRTSTracksController {
  private readonly _player: Player;
  private readonly _wrtsPlayer: WRTSPlayer;
  private readonly _qualities: QualityLevelList & ArrayLike<QualityLevel>;
  private readonly _enableMap: Map<number, boolean>;
  private readonly _messageTrackIds = new Set<number>();
  private readonly _selectedSubtitleTrackIds = new Set<number>();
  private _videoTrack: number | undefined;
  private _audioTracks?: AudioTrack[];
  private _timeoutChange: ReturnType<typeof setTimeout> | null;
  private readonly _subtitleTextTracks = new Map<number, TextTrack>();
  private readonly _metadataTextTracks = new Map<number, TextTrack>();
  private readonly _remoteTextTracks = new Map<number, RemoteTextTrack>();

  constructor(wrtsSource: WRTSSource) {
    this._player = wrtsSource.player;
    this._wrtsPlayer = wrtsSource.wrtsPlayer;
    this.update = this.update.bind(this);
    // @ts-expect-error - qualityLevels is not typed.
    this._qualities = this._player.qualityLevels?.();
    if (!this._qualities) {
      throw new Error('QualityLevels not found');
    }

    this._enableMap = new Map();
    this._videoTrack = undefined;
    this._timeoutChange = null;

    // @ts-expect-error - audioTracks is not typed.
    this._audioTracks = this._player.audioTracks();
    this._audioTrackChange = this._audioTrackChange.bind(this);
    this._textTrackChange = this._textTrackChange.bind(this);
    this._handleDataEvent = this._handleDataEvent.bind(this);
    this._handleTrackChange = this._handleTrackChange.bind(this);

    this._wrtsPlayer.onData = this._handleDataEvent;
    this._wrtsPlayer.onTrackChange = this._handleTrackChange;
  }

  update(metadata: Metadata) {
    if (!this._wrtsPlayer.trackSelectable) {
      return;
    }

    this._reset();
    this._messageTrackIds.clear();

    // @ts-expect-error - audioTracks is not typed.
    this._audioTracks?.addTrack(new videojs.AudioTrack({
      id: 'ceeblue-default',
      kind: 'main',
      label: 'AUTO',
      language: 'en',
      enabled: true
    }));

    let audioTrackCount = 0;
    let firstAudioTrack: videojs.AudioTrack | undefined = void 0;

    for (const [trackId, track] of metadata.tracks) {
      switch (track.type) {
      case VIDEO_TRACK_TYPE: {
        const bitrate = bytesPerSecondToBitsPerSecond(track.bandwidth ?? 0);
        const representation = {
          id: trackId,
          width: track.resolution.width,
          height: track.resolution.height,
          bandwidth: bitrate,
          frameRate: track.rate,
          enabled: this._qualityEnabled(trackId)
        };

        this._qualities.addQualityLevel(representation);
        this._enableMap.set(trackId, true);
        break;
      }
      case AUDIO_TRACK_TYPE: {
        const bitrate = bytesPerSecondToBitsPerSecond(track.bandwidth ?? 0);
        const audioTrack = new videojs.AudioTrack({
          id: trackId,
          kind: 'main',
          enabled: false,
          label: `${track.codec} ${readableByterate(bitrate)}`,
          language: track.language ?? 'en',
          bps: bitrate
        });

        if (audioTrackCount++ === 0) {
          firstAudioTrack = audioTrack;
          break;
        }

        if (firstAudioTrack) {
          // @ts-expect-error - audioTracks is not typed.
          this._audioTracks?.addTrack(firstAudioTrack);
          firstAudioTrack = void 0;
        }

        // @ts-expect-error - audioTracks is not typed.
        this._audioTracks?.addTrack(audioTrack);
        break;
      }
      case DATA_TRACK_TYPE: {
        const isSubtitle = track.codec === 'SUBTITLE';
        const label = track.language ? `${track.language}` : `#${trackId}`;
        const remoteTrack = this._player.addRemoteTextTrack({
          kind: isSubtitle ? 'subtitles' : 'metadata',
          label: isSubtitle ? label : `${track.codec} ${label}`,
          language: track.language ?? '',
          default: false
        }, true) as RemoteTextTrack;
        const textTrack = remoteTrack.track;

        if (textTrack) {
          if (isSubtitle) {
            textTrack.mode = 'disabled';
            this._subtitleTextTracks.set(trackId, textTrack);
          } else {
            textTrack.mode = 'hidden';
            this._messageTrackIds.add(trackId);
            this._metadataTextTracks.set(trackId, textTrack);
          }
          this._remoteTextTracks.set(trackId, remoteTrack);
        } else {
          videojs.log.warn('Remote text track was created without a TextTrack');
        }
        break;
      }
      }
    }

    // @ts-expect-error - audioTracks is not typed.
    this._audioTracks?.addEventListener('change', this._audioTrackChange);
    this._player.textTracks()?.addEventListener('change', this._textTrackChange);

    this._textTrackChange();
  }

  private _audioTrackChange() {
    for (let i = 0; i < this._audioTracks!.length; i++) {
      const track = this._audioTracks![i];

      if (!track) {
        continue;
      }

      if (track.enabled) {
        // @ts-expect-error - id is not typed.
        const id = parseInt(track.id, 10) || undefined;

        videojs.log('Setting audio track to ' + id + ' (was ' + this._wrtsPlayer.audioTrack + ')');
        this._wrtsPlayer.audioTrack = id;
        return;
      }
    }
  }

  private _handleDataEvent(trackId: number, time: number, duration: number, data: Uint8Array): void {
    const track = this._subtitleTextTracks.get(trackId) || this._metadataTextTracks.get(trackId);

    if (!track) {
      return;
    }

    const currentTime = this._player.tech_.currentTime();
    // Ensure cues have a minimum duration to ensure they are displayed at least 1 second.
    const cueDuration = Math.max(duration / 1000, 1);
    // If the cue time is in the past, set it to current time to trigger immediately.
    const cueTime = Math.max(time / 1000, currentTime);
    const textTrack = track as TextTrack & { cues_?: TextTrackCueList };

    videojs.log(`Adding cue to track ${trackId} at time ${cueTime} (duration=${duration}, currentTime=${currentTime}): ${textDecoderValue(data)}`);

    textTrack.addCue(new VTTCue(cueTime, cueTime + cueDuration, textDecoderValue(data)));

    if (textTrack.cues_?.length && textTrack.cues_.length > 1) {
      const firstCue = textTrack.cues_[0];

      if (firstCue) {
        textTrack.removeCue(firstCue);
      }
    }
  }

  private _textTrackChange() {
    const selectedTrackIds = new Set<number>(this._messageTrackIds);

    this._selectedSubtitleTrackIds.clear();
    for (const [trackId, textTrack] of this._subtitleTextTracks.entries()) {
      if (textTrack.mode === 'showing') {
        this._selectedSubtitleTrackIds.add(trackId);
        selectedTrackIds.add(trackId);
      }
    }

    const selectedText = Array.from(this._selectedSubtitleTrackIds).join(', ');
    const currentText = Array.from(this._wrtsPlayer.dataTrack ?? []).join(', ');

    if (Array.from(selectedTrackIds).join(', ') === currentText) {
      return;
    }

    videojs.log('Setting data tracks to [' + selectedText + '] (was [' + currentText + '])');
    this._wrtsPlayer.dataTrack = selectedTrackIds;
  }

  private _handleTrackChange(audioTrack: number, videoTrack: number, dataTrack: Set<number>): void {
    if (this._audioTracks) {
      for (let i = 0; i < this._audioTracks.length; i++) {
        const track = this._audioTracks[i];

        if (!track) {
          continue;
        }

        // @ts-expect-error - id is not typed.
        const id = parseInt(track.id, 10) || undefined;

        track.enabled = id === audioTrack || (id === undefined && this._wrtsPlayer.audioTrack === undefined);
      }
    }

    for (const [trackId, textTrack] of this._subtitleTextTracks.entries()) {
      textTrack.mode = this._selectedSubtitleTrackIds.has(trackId) && dataTrack.has(trackId) ? 'showing' : 'disabled';
    }

    if (this._videoTrack === videoTrack) {
      return;
    }

    this._videoTrack = videoTrack;

    for (let i = 0; i < this._qualities.length; i++) {
      const quality = this._qualities[i];

      if (!quality) {
        continue;
      }

      if (quality.id === this._videoTrack) {
        this._qualities.selectedIndex_ = i;
        this._qualities.trigger({selectedIndex: this._qualities.selectedIndex_, type: 'change'});
        break;
      }
    }
  }

  private _qualityEnabled(trackId: number): (value?: boolean) => boolean | undefined {
    return (value?: boolean) => {
      let quality: QualityLevel | undefined;
      let index = -1;

      for (index = 0; index < this._qualities.length; ++index) {
        const currentQuality = this._qualities[index];

        if (currentQuality && trackId === currentQuality.id) {
          quality = currentQuality;
          break;
        }
      }
      if (!quality) {
        videojs.log.error('Quality not found', trackId, this._qualities);
        return;
      }

      if (value === undefined) {
        return this._enableMap.get(trackId);
      }

      this._enableMap.set(trackId, value);
      if (value === true && !this._timeoutChange) {
        this._timeoutChange = setTimeout(() => {
          let enabled = 0;

          for (const [, state] of this._enableMap) {
            if (state) {
              enabled++;
            }
          }
          const newTrackId = enabled > 1 ? undefined : trackId;

          videojs.log('Setting video track to ' + newTrackId + ' (was ' + this._wrtsPlayer.videoTrack + ')');
          this._wrtsPlayer.videoTrack = newTrackId;

          if (enabled === 1) {
            this._videoTrack = newTrackId;
            this._qualities.selectedIndex_ = index;
          }
          this._qualities.trigger({selectedIndex: this._qualities.selectedIndex_, type: 'change'});
          this._timeoutChange = null;
        }, 0);
      }

      return undefined;
    };
  }

  private _reset() {
    if (this._timeoutChange) {
      clearTimeout(this._timeoutChange);
      this._timeoutChange = null;
    }

    while (this._qualities.length > 0) {
      const quality = this._qualities[0];

      if (!quality) {
        break;
      }
      this._qualities.removeQualityLevel(quality);
    }
    this._enableMap.clear();
    this._messageTrackIds.clear();
    this._selectedSubtitleTrackIds.clear();

    if (this._audioTracks) {
      // @ts-expect-error - audioTracks is not typed.
      this._audioTracks?.removeEventListener('change', this._audioTrackChange);

      // The field is typed as an array, it's a Video.js AudioTrackList
      removeAllTracks(this._audioTracks as unknown as RemovableTrackList<AudioTrack>);
    }

    this._player.textTracks()?.removeEventListener('change', this._textTrackChange);

    if (this._remoteTextTracks.size) {
      for (const [id, remoteTrack] of this._remoteTextTracks.entries()) {
        this._player.removeRemoteTextTrack(remoteTrack);
        this._remoteTextTracks.delete(id);
        this._subtitleTextTracks.delete(id);
        this._metadataTextTracks.delete(id);
      }
    }
  }

  public dispose() {
    this._wrtsPlayer.onData = () => {};
    this._wrtsPlayer.onTrackChange = () => {};
    this._reset();
  }
}
