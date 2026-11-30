import type BaseQualityLevel from 'videojs-contrib-quality-levels/dist/types/quality-level';
import type BaseQualityLevelList from 'videojs-contrib-quality-levels/dist/types/quality-level-list';

// videojs-contrib-quality-levels defines these members with Object.defineProperty, its types miss them

export type QualityLevel = BaseQualityLevel & {
  enabled: boolean;
};

export type QualityLevelList = BaseQualityLevelList & {
  readonly selectedIndex: number;
  readonly length: number;
  readonly [index: number]: QualityLevel | undefined;
};
