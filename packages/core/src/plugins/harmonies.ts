import { isOklch } from '../colordx.js';
import type { Colordx, Plugin, SpaceName, SpaceOption } from '../colordx.js';

type HarmonyType =
  | 'complementary'
  | 'analogous'
  | 'triadic'
  | 'tetradic'
  | 'split-complementary'
  | 'double-split-complementary'
  | 'rectangle';

declare module '@colordx/core' {
  interface Colordx {
    harmonies(type?: HarmonyType, options?: SpaceName | SpaceOption): Colordx[];
  }
}

const HARMONIES: Record<HarmonyType, number[]> = {
  analogous: [-30, 0, 30],
  complementary: [0, 180],
  'double-split-complementary': [-30, 0, 30, 150, 210],
  rectangle: [0, 60, 180, 240],
  tetradic: [0, 90, 180, 270],
  triadic: [0, 120, 240],
  'split-complementary': [0, 150, 210],
};

const harmonies: Plugin = (ColordxClass) => {
  ColordxClass.prototype.harmonies = function (
    this: Colordx,
    type: HarmonyType = 'complementary',
    options?: SpaceName | SpaceOption
  ): Colordx[] {
    const angles = Object.prototype.hasOwnProperty.call(HARMONIES, type) ? HARMONIES[type] : undefined;
    if (!angles) throw new RangeError(`harmonies: unknown type "${String(type)}"`);
    const space = isOklch('harmonies', options) ? 'oklch' : undefined;
    return angles.map((degrees) => this.rotate(degrees, space));
  };
};

export default harmonies;
