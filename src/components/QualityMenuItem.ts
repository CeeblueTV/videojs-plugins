import videojs from 'video.js';
import type ComponentType from 'video.js/dist/types/component';
import type Player from 'video.js/dist/types/player';
import type { QualityLevel } from '../qualityLevels';
import type MenuItemType from 'video.js/dist/types/menu/menu-item';
import { readableByterate } from '../controllers/bitrate';

const MenuItem = videojs.getComponent('MenuItem') as unknown as typeof MenuItemType;
const Component = videojs.getComponent('Component');

export type QualityMenuItemOptions = {
  label: string;
  value: string;
  selected: boolean;
  // Rendition being played while AUTO is selected
  playing?: boolean;
  enabled?: boolean;
  quality?: QualityLevel;
  selectable?: boolean;
  multiSelectable?: boolean;
  children?: unknown[];
  className?: string;
};
/**
 * The QualityMenuItem component.
 */
export class QualityMenuItem extends MenuItem {
  /**
   * The current quality level.
   */
  get quality(): QualityLevel | undefined {
    return this.options_.quality;
  }

  /**
   * Instantiate the QualityMenuItem component.
   *
   * @param player the player instance
   * @param  options options of the player
   */
  constructor(player: Player, options: QualityMenuItemOptions) {
    options.selectable = true;
    options.multiSelectable = false;
    super(player, options);

    if (options.playing) {
      this.addClass('vjs-quality-menu-item--playing');
    }
  }

  /**
   * Create the menu item element, with the rendition bitrate when known
   *
   * @param type element type
   * @param props element properties
   * @param attrs element attributes
   * @return the menu item element
   */
  override createEl(type?: string, props?: object, attrs?: object) {
    const el = super.createEl(type, props, attrs);
    const bitrate = this.options_.quality?.bitrate;

    if (bitrate) {
      el.appendChild(videojs.dom.createEl('span', {
        className: 'vjs-quality-menu-item-bitrate',
        textContent: readableByterate(bitrate)
      }));
    }

    return el;
  }

  /**
   * Handle click on the menu item, it will trigger a selected event
   */
  override handleClick() {
    this.trigger('selected', this);
  }
}

Component.registerComponent('QualityMenuItem', QualityMenuItem as unknown as ComponentType);
