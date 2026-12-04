import type { CMCD, CMCDMode } from '@ceeblue/wrts-client';
import { normalizeKeySystemsForEME, isFairPlayKeySystem, DRM_DEFAULT_AUDIO_CONTENT_TYPE, DRM_DEFAULT_VIDEO_CONTENT_TYPE } from './drm';

// This fixes a linting error
type BrowserMediaKeySystemConfiguration = globalThis.MediaKeySystemConfiguration;

/**
 * Protocols list supported by Ceeblue sources.
 * The order determines the priority of the protocols.
 */
export const protocols = ['wrts', 'webrtc', 'llhls', 'hls', 'dash'] as const;

type protocol = typeof protocols[number];

export type CeeblueDRMKeySystemConfiguration = {
  url?: string;
  licenseUri?: string;
  certificateUri?: string;
  licenseHeaders?: Record<string, string | null>;
  certificateHeaders?: Record<string, string | null>;
  audioContentType?: string | string[];
  videoContentType?: string | string[];
  audioRobustness?: string | string[];
  videoRobustness?: string | string[];
  supportedConfigurations?: BrowserMediaKeySystemConfiguration[];
  pssh?: Uint8Array;
  [key: string]: unknown;
};

export type CeeblueDRMKeySystems = Record<string, string | CeeblueDRMKeySystemConfiguration>;

type CeeblueHTTPDRMSettings = {
  /**
   * DRM configuration passed through to Video.js HTTP sources.
   */
  keySystems?: CeeblueDRMKeySystems;
};

/**
 * Ceeblue Cloud HLS source settings.
 */
export type CeeblueCloudHLSSettings = CeeblueHTTPDRMSettings & {
  /**
   * HLS format.
   *
   * @default 'cmaf'
   */
  format?: 'cmaf' | 'ts';
}

/**
 * Ceeblue Cloud DASH source settings.
 */
export type CeeblueCloudDASHSettings = CeeblueHTTPDRMSettings;

/**
 * WebRTC Source settings.
 */
export type CeeblueWebRTCSettings = {
  /**
   * signaling server protocol, ceeblue-ws for ceeblue websocket based signaling protocol.
   *
   * @default 'ceeblue-ws'
   */
  signaling?: 'ceeblue-ws' | 'whip';
  /**
   * ICE server configuration.
   */
  iceServers?: RTCIceServer[];
}

export type CeeblueWRTSCMCD = CMCD;
export type CeeblueWRTSCMCDMode = CMCDMode;

/**
 * WebRTS media formats. `cmaf` receives MP4 too, but appends it to MSE as is, without parsing it.
 */
export const wrtsFormats = ['rts', 'mp4', 'cmaf'] as const;

export type CeeblueWRTSFormat = typeof wrtsFormats[number];

/**
 * WebRTS source settings.
 */
export type CeeblueWRTSSettings = {
  /**
   * DRM configuration passed through to Video.js EME for WRTS playback.
   */
  keySystems?: CeeblueDRMKeySystems;
  /**
   * Media format of a Ceeblue Cloud source, sent as the `ext` query parameter.
   * A stream name ending with one of the formats (`<streamName>.cmaf`) takes precedence.
   *
   * @default 'rts'
   */
  format?: CeeblueWRTSFormat;
  /**
   * Low buffer threshold in milliseconds.
   */
  bufferLimitLow?: number;
  /**
   * High buffer threshold in milliseconds. Unset, it's computed from bufferLimitLow and the network conditions.
   */
  bufferLimitHigh?: number;
  /**
   * Reliable playback disables adaptive frame-skipping.
   */
  reliable?: boolean;
  /**
   * CMCD verbosity.
   */
  cmcd?: CeeblueWRTSCMCD;
  /**
   * CMCD delivery mode.
   */
  cmcdMode?: CeeblueWRTSCMCDMode;
  /**
   * CMCD session identifier.
   */
  cmcdSid?: string;
}

/**
 * Ceeblue video sources settings.
 */
export type CeeblueSourcesSettings = {
  webrtc?: CeeblueWebRTCSettings;
  wrts?: CeeblueWRTSSettings;
  hls?: CeeblueCloudHLSSettings;
  dash?: CeeblueCloudDASHSettings;
};

/**
 * Ceeblue Cloud source types.
 */
export type CeeblueCloudSource = {
  /**
   * Ceeblue Cloud endpoint.
   */
  endPoint: string;
  /**
   * Ceeblue Cloud stream name.
   */
  streamName: string;
  /**
   * Ceeblue Cloud access token (optional).
   */
  accessToken?: string;
  /**
   * The list of protocols to use.
   * Protocol priority is determined by the order of the protocols in the array.
   *
   * @default ['wrts', 'webrtc', 'llhls', 'hls', 'dash']
   */
  protocols?: protocol[];
  /**
   * Custom URL query parameters.
   */
  query?: URLSearchParams;
  settings?: CeeblueSourcesSettings;
}

/**
 * Direct URL source.
 * SourceController will try to determine the source type using the URL.
 */
export type CeeblueAutoURLSource = {
  url: string;
  mimeType?: string;
}

/**
 * HLS, LLHLS, DASH URL-based source.
 */
export type CeeblueHTTPURLSource = {
  url: string;
  type: 'hls' | 'llhls' | 'dash';
} & CeeblueHTTPDRMSettings;

/**
 * WebRTC URL-based source.
 */
export type CeeblueWebRTCURLSource = {
  url: string;
  type: 'webrtc';
} & CeeblueWebRTCSettings;

/**
 * WebRTS URL-based source.
 */
export type CeeblueWRTSURLSource = {
  url: string;
  type: 'wrts';
} & CeeblueWRTSSettings;

/**
 * SourceController Direct URL source.
 */
export type CeeblueURLSource = CeeblueAutoURLSource | CeeblueHTTPURLSource | CeeblueWebRTCURLSource | CeeblueWRTSURLSource;

/**
 * General SourceController settings.
 */
export type CeeblueSettings = {
  /**
   * Global DRM configuration applied to DRM-capable protocols unless overridden.
   */
  keySystems?: CeeblueDRMKeySystems;
}

/**
 * SourceController source type.
 */
export type CeeblueSource = CeeblueCloudSource | CeeblueURLSource;

/**
 * SourceController options for a single source.
 */
export type CeeblueSingleSource = CeeblueSettings & CeeblueSource;

/**
 * SourceController options for multiple sources.
 */
export type CeeblueSources = CeeblueSettings & {
  /**
   * The global settings for all sources.
   * If a source has its own settings, It will get merged with these settings.
   * Source settings have higher priority.
   */
  settings?: CeeblueSourcesSettings;
  sources: CeeblueSource[];
}

export type VideojsHTTPSourceObject = {
  src: string;
  type?: string;
  sourceType?: Exclude<protocol, 'webrtc' | 'wrts'>;
  keySystems?: CeeblueDRMKeySystems;
}

// Ceeblue Cloud signaling MIME type for WebRTC over websocket.
export const ceeblueSignalingMimeType = 'application/x-ceeblue-webrtc-signaling';

export type VideojsWebRTCSourceObject = {
  src: string;
  type?: 'application/sdp' | typeof ceeblueSignalingMimeType;
  sourceType: 'webrtc';
  iceServers?: RTCIceServer[];
}

export type VideojsWRTSSourceObject = {
  src: string;
  type?: 'application/json';
  sourceType: 'wrts';
  keySystems?: CeeblueDRMKeySystems;
  bufferLimitLow?: number;
  bufferLimitHigh?: number;
  reliable?: boolean;
  cmcd?: CeeblueWRTSCMCD;
  cmcdMode?: CeeblueWRTSCMCDMode;
  cmcdSid?: string;
}

/**
 * Repesents a Videojs source object.
 */
export type VideojsSourceObject = VideojsHTTPSourceObject | VideojsWebRTCSourceObject | VideojsWRTSSourceObject;

/**
 * Ceeblue sources options.
 */
export type CeeblueSourcesOptions = CeeblueSingleSource | CeeblueSources;

/**
 * Expand Ceeblue plugin options to Videojs sources.
 */
export function expandSourcesToVideoJSSources(option: CeeblueSourcesOptions) {
  const globalSettings = isSourceControllerSingleSource(option) ? undefined : option.settings;
  const globalKeySystems = option.keySystems;

  return getOptionSources(option)
    .map(source => mergeSourceWithGlobalSettings(source, globalSettings))
    .map(source => expandSourceToURLSource(source, globalKeySystems))
    .flat()
    .map(normalizeHTTPSourceKeySystems);
}

/**
 * Reshape the key systems of HLS/DASH sources into a form videojs-contrib-eme can
 * consume. WRTS enriches its own key systems from stream metadata at play time, and
 * WebRTC carries none, so both are left untouched here.
 */
function normalizeHTTPSourceKeySystems(source: VideojsSourceObject): VideojsSourceObject {
  if (source.sourceType !== 'hls' && source.sourceType !== 'llhls' && source.sourceType !== 'dash') {
    return source;
  }

  if (!source.keySystems) {
    return source;
  }

  let keySystems = source.keySystems;

  // FairPlay Streaming is HLS-only: a `com.apple.fps*` entry on a DASH source is invalid.
  // Left in, videojs-contrib-eme picks FairPlay whenever it is the only CDM the browser
  // supports (e.g. Safari, where Widevine/PlayReady are absent) and then crashes running
  // the FairPlay flow against cenc content. Drop it so DASH fails cleanly and falls back.
  if (source.sourceType === 'dash') {
    const entries = Object.entries(keySystems).filter(([keySystem]) => !isFairPlayKeySystem(keySystem));

    keySystems = Object.fromEntries(entries);

    if (!Object.keys(keySystems).length) {
      const withoutKeySystems = { ...source };

      delete withoutKeySystems.keySystems;

      return withoutKeySystems;
    }
  }

  return {
    ...source,
    keySystems: normalizeKeySystemsForEME(keySystems, {
      audioContentTypes: [DRM_DEFAULT_AUDIO_CONTENT_TYPE],
      videoContentTypes: [DRM_DEFAULT_VIDEO_CONTENT_TYPE]
    })
  };
}

type CeeblueDeterminedSourceType = {
  type: 'application/sdp';
  sourceType: 'webrtc';
} | {
  type: typeof ceeblueSignalingMimeType;
  sourceType: 'webrtc';
} | {
  type: 'application/json';
  sourceType: 'wrts';
} | {
  type: 'application/vnd.apple.mpegurl';
  sourceType: 'hls' | 'llhls';
} | {
  type: 'application/dash+xml';
  sourceType: 'dash';
};

/**
 * Determine the source type and mime type from just Ceeblue source.
 * This is based on how we build and handle media URLs at Ceeblue.
 */
export function determineSourceTypeFromURL(src: string): CeeblueDeterminedSourceType | void {
  try {
    const url = new URL(src);
    const pathParts = url.pathname.split('/').filter(Boolean);

    if (!/^(http|ws)s?:/.test(url.protocol)) {
      return void 0;
    }

    if (url.protocol.startsWith('ws')) {
      return {
        type: ceeblueSignalingMimeType,
        sourceType: 'webrtc'
      };
    }

    const application = pathParts[0];

    if (application === 'webrtc') {
      return {
        type: 'application/sdp',
        sourceType: 'webrtc'
      };
    }

    if (application === 'wrts' && pathParts[pathParts.length - 1] === 'index.json') {
      return {
        type: 'application/json',
        sourceType: 'wrts'
      };
    }

    const index = pathParts[pathParts.length - 1];

    if (index === 'index.m3u8') {
      const format = pathParts[0];

      if (format === 'cmaf') {
        return {
          type: 'application/vnd.apple.mpegurl',
          sourceType: 'llhls'
        };
      }

      return {
        type: 'application/vnd.apple.mpegurl',
        sourceType: 'hls'
      };
    }

    if (index === 'index.mpd') {
      return {
        type: 'application/dash+xml',
        sourceType: 'dash'
      };
    }
  } catch {
    return void 0;
  }

  return void 0;
}

function getOptionSources(option: CeeblueSourcesOptions): CeeblueSource[] {
  if (isSourceControllerSingleSource(option)) {
    return [option];
  }

  return option.sources;
}

function expandSourceToURLSource(source: CeeblueSource, globalKeySystems?: CeeblueDRMKeySystems): VideojsSourceObject|VideojsSourceObject[] {
  if (isSourceControllerURLSource(source)) {
    const urlSource: {
      src: string;
      type?: string;
      sourceType?: protocol;
      keySystems?: CeeblueDRMKeySystems;
      iceServers?: RTCIceServer[];
      bufferLimitLow?: number;
      bufferLimitHigh?: number;
      reliable?: boolean;
      cmcd?: CeeblueWRTSCMCD;
      cmcdMode?: CeeblueWRTSCMCDMode;
      cmcdSid?: string;
    } = {
      src: source.url
    };
    const mimeType = (source as CeeblueAutoURLSource).mimeType;

    if (mimeType) {
      urlSource.type = mimeType;
    }

    if ('type' in source && source.type) {
      urlSource.sourceType = source.type;

      if (source.type === 'hls' || source.type === 'llhls' || source.type === 'dash') {
        // Untyped, a URL without .m3u8 or .mpd would be claimed by the WebRTC source handler
        urlSource.type ||= source.type === 'dash' ? 'application/dash+xml' : 'application/vnd.apple.mpegurl';

        if (source.keySystems !== undefined) {
          urlSource.keySystems = source.keySystems;
        } else if (globalKeySystems !== undefined) {
          urlSource.keySystems = globalKeySystems;
        }
      }

      if (source.type === 'webrtc') {
        const webrtcSource = source as CeeblueWebRTCURLSource;

        if (webrtcSource.iceServers !== undefined) {
          urlSource.iceServers = webrtcSource.iceServers;
        }
      }

      if (source.type === 'wrts') {
        const wrtsSource = source as CeeblueWRTSURLSource;

        if (wrtsSource.keySystems !== undefined) {
          urlSource.keySystems = wrtsSource.keySystems;
        } else if (globalKeySystems !== undefined) {
          urlSource.keySystems = globalKeySystems;
        }

        if (wrtsSource.bufferLimitLow !== undefined) {
          urlSource.bufferLimitLow = wrtsSource.bufferLimitLow;
        }

        if (wrtsSource.bufferLimitHigh !== undefined) {
          urlSource.bufferLimitHigh = wrtsSource.bufferLimitHigh;
        }

        if (wrtsSource.reliable !== undefined) {
          urlSource.reliable = wrtsSource.reliable;
        }

        if (wrtsSource.cmcd !== undefined) {
          urlSource.cmcd = wrtsSource.cmcd;
        }

        if (wrtsSource.cmcdMode !== undefined) {
          urlSource.cmcdMode = wrtsSource.cmcdMode;
        }

        if (wrtsSource.cmcdSid !== undefined) {
          urlSource.cmcdSid = wrtsSource.cmcdSid;
        }
      }
    }

    if (!('type' in source) || !source.type) {
      const determined = determineSourceTypeFromURL(source.url);

      if (determined) {
        // Lets the DRM normalization and the protocol list apply to detected URLs too
        urlSource.sourceType = determined.sourceType;
        urlSource.type ||= determined.type;

        if (determined.sourceType !== 'webrtc' && globalKeySystems !== undefined) {
          urlSource.keySystems = globalKeySystems;
        }
      }
    }

    return urlSource as VideojsSourceObject;
  }

  if (!isSourceControllerCloudSource(source)) {
    throw new Error(`Unknown source type expected URL source or Cloud source ${JSON.stringify(source)}`);
  }

  return buildCloudSource(source, globalKeySystems);
}

/**
 * Appends the custom query and the access token (`id`) of a cloud source to a URL.
 */
function withQuery(url: string, source: CeeblueCloudSource, params: Record<string, string> = {}): string {
  // A copy, the caller's query is shared by every protocol of the source
  const query = new URLSearchParams(source.query);

  for (const [name, value] of Object.entries(params)) {
    query.set(name, value);
  }

  if (source.accessToken) {
    query.set('id', source.accessToken);
  }

  const search = query.toString();

  return search ? `${url}?${search}` : url;
}

/**
 * Splits `<streamName>.<format>` into the WRTS format and the name the other protocols play.
 */
function splitWRTSFormat(streamName: string): { streamName: string; format?: CeeblueWRTSFormat } {
  const dot = streamName.lastIndexOf('.');
  const format = wrtsFormats.find(value => value === streamName.slice(dot + 1).toLowerCase());

  return dot > 0 && format ? { streamName: streamName.slice(0, dot), format } : { streamName };
}

function buildCloudSource(cloudSource: CeeblueCloudSource, globalKeySystems?: CeeblueDRMKeySystems): VideojsSourceObject[] {
  const { streamName, format: wrtsFormat } = splitWRTSFormat(cloudSource.streamName);
  const source = { ...cloudSource, streamName };
  const usedProtocols = source.protocols?.length ? source.protocols : protocols;
  const sources: VideojsSourceObject[] = [];
  const hlsFormat = source.settings?.hls?.format ?? 'hls';

  for (const proto of usedProtocols) {
    if (!protocols.includes(proto)) {
      throw new Error(`Unknown protocol ${proto}`);
    }

    if (proto === 'webrtc') {
      sources.push(buildWebRTCSource(source));

      continue;
    }

    if (proto === 'wrts') {
      sources.push(buildWRTSSource(source, globalKeySystems, wrtsFormat));

      continue;
    }

    let urlPorotocol = '';
    let format = '';
    let index = '';
    let type = '';

    switch (proto) {
    case 'hls':
      urlPorotocol = 'https';
      format = hlsFormat;
      index = 'index.m3u8';
      type = 'application/vnd.apple.mpegurl';
      break;
    case 'llhls':
      urlPorotocol = 'https';
      format = 'cmaf';
      index = 'index.m3u8';
      type = 'application/vnd.apple.mpegurl';
      break;
    case 'dash':
      urlPorotocol = 'https';
      format = 'cmaf';
      index = 'index.mpd';
      type = 'application/dash+xml';
      break;
    }

    let url = `${urlPorotocol}://${source.endPoint}/${format}/${source.streamName}`;

    if (index) {
      url += `/${index}`;
    }

    const sourceObject: VideojsHTTPSourceObject = {
      src: withQuery(url, source),
      type,
      sourceType: proto
    };

    const keySystems = proto === 'dash'
      ? source.settings?.dash?.keySystems ?? globalKeySystems
      : source.settings?.hls?.keySystems ?? globalKeySystems;

    if (keySystems !== undefined) {
      sourceObject.keySystems = keySystems;
    }

    sources.push(sourceObject);
  }

  return sources;
}

function buildWebRTCSource(source: CeeblueCloudSource): VideojsWebRTCSourceObject {
  let proto = 'wss';
  let mimeType: VideojsWebRTCSourceObject['type'] = ceeblueSignalingMimeType;

  if (source.settings?.webrtc?.signaling === 'whip') {
    proto = 'https';
    mimeType = 'application/sdp';
  }

  const sourceObject: VideojsWebRTCSourceObject = {
    src: withQuery(`${proto}://${source.endPoint}/webrtc/${source.streamName}`, source),
    sourceType: 'webrtc',
    type: mimeType
  };

  if (source.settings?.webrtc?.iceServers) {
    sourceObject.iceServers = source.settings.webrtc.iceServers;
  }

  return sourceObject;
}

function buildWRTSSource(
  source: CeeblueCloudSource,
  globalKeySystems?: CeeblueDRMKeySystems,
  nameFormat?: CeeblueWRTSFormat
): VideojsWRTSSourceObject {
  const wrtsSettings = source.settings?.wrts;
  // wrts-client reads the format from `ext`, and asks the server for mp4 when it's cmaf
  const format = nameFormat ?? wrtsSettings?.format;
  const sourceObject: VideojsWRTSSourceObject = {
    src: withQuery(`https://${source.endPoint}/wrts/${source.streamName}/index.json`, source, format ? { ext: format } : {}),
    type: 'application/json',
    sourceType: 'wrts'
  };

  if (wrtsSettings?.keySystems !== undefined) {
    sourceObject.keySystems = wrtsSettings.keySystems;
  } else if (globalKeySystems !== undefined) {
    sourceObject.keySystems = globalKeySystems;
  }

  if (wrtsSettings?.bufferLimitLow !== undefined) {
    sourceObject.bufferLimitLow = wrtsSettings.bufferLimitLow;
  }

  if (wrtsSettings?.bufferLimitHigh !== undefined) {
    sourceObject.bufferLimitHigh = wrtsSettings.bufferLimitHigh;
  }

  if (wrtsSettings?.reliable !== undefined) {
    sourceObject.reliable = wrtsSettings.reliable;
  }

  if (wrtsSettings?.cmcd !== undefined) {
    sourceObject.cmcd = wrtsSettings.cmcd;
  }

  if (wrtsSettings?.cmcdMode !== undefined) {
    sourceObject.cmcdMode = wrtsSettings.cmcdMode;
  }

  if (wrtsSettings?.cmcdSid !== undefined) {
    sourceObject.cmcdSid = wrtsSettings.cmcdSid;
  }

  return sourceObject;
}

function isSourceControllerSingleSource(option: CeeblueSourcesOptions): option is CeeblueSingleSource {
  return !('sources' in option);
}

function isSourceControllerURLSource(source: CeeblueSource): source is CeeblueURLSource {
  return 'url' in source;
}

function isSourceControllerCloudSource(source: CeeblueSource): source is CeeblueCloudSource {
  return 'endPoint' in source && 'streamName' in source;
}

function mergeSourceWithGlobalSettings(source: CeeblueSource, globalSettings?: CeeblueSourcesSettings): CeeblueSource {
  if (!globalSettings || !isSourceControllerCloudSource(source)) {
    return source;
  }

  const settings = mergeSourceSettings(globalSettings, source.settings);

  if (settings === undefined) {
    return source;
  }

  return {
    ...source,
    settings
  };
}

function mergeSourceSettings(base?: CeeblueSourcesSettings, override?: CeeblueSourcesSettings): CeeblueSourcesSettings | undefined {
  if (!base && !override) {
    return undefined;
  }

  const mergedSettings: CeeblueSourcesSettings = {};
  const webrtc = mergeNamedSettings(base?.webrtc, override?.webrtc);
  const wrts = mergeNamedSettings(base?.wrts, override?.wrts);
  const hls = mergeNamedSettings(base?.hls, override?.hls);
  const dash = mergeNamedSettings(base?.dash, override?.dash);

  if (webrtc !== undefined) {
    mergedSettings.webrtc = webrtc;
  }

  if (wrts !== undefined) {
    mergedSettings.wrts = wrts;
  }

  if (hls !== undefined) {
    mergedSettings.hls = hls;
  }

  if (dash !== undefined) {
    mergedSettings.dash = dash;
  }

  return mergedSettings;
}

function mergeNamedSettings<T extends object>(base?: T, override?: T): T | undefined {
  if (!base) {
    return override;
  }

  if (!override) {
    return base;
  }

  return {
    ...base,
    ...override
  };
}
