// registerQualityLevels.ts imports the untyped source to register the plugin when it's missing
declare module 'videojs-contrib-quality-levels/src/quality-level-list.js' {
  import QualityLevelList from 'videojs-contrib-quality-levels/dist/types/quality-level-list';

  export default QualityLevelList;
}
