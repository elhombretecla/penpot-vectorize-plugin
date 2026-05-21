import type { TracerOptions } from "imagetracerjs";

export type PresetId =
  | "logo"
  | "photo"
  | "illustration"
  | "sketch"
  | "poster"
  | "custom";

export interface PresetMeta {
  id: PresetId;
  label: string;
  description: string;
  icon: string;
}

const BLACK_WHITE_PALETTE = [
  { r: 0, g: 0, b: 0, a: 255 },
  { r: 255, g: 255, b: 255, a: 255 },
];

export const PRESET_OPTS: Record<PresetId, TracerOptions> = {
  logo: {
    pal: BLACK_WHITE_PALETTE,
    ltres: 0.5,
    qtres: 0.5,
    pathomit: 12,
    rightangleenhance: true,
    blurradius: 0,
    strokewidth: 0,
    linefilter: true,
    roundcoords: 1,
    viewbox: true,
    desc: false,
  },
  photo: {
    numberofcolors: 24,
    ltres: 1,
    qtres: 1,
    pathomit: 6,
    blurradius: 2,
    blurdelta: 20,
    colorquantcycles: 3,
    strokewidth: 0,
    linefilter: false,
    roundcoords: 1,
    viewbox: true,
    desc: false,
  },
  illustration: {
    numberofcolors: 12,
    ltres: 0.8,
    qtres: 0.8,
    pathomit: 8,
    blurradius: 1,
    rightangleenhance: false,
    strokewidth: 0,
    linefilter: true,
    roundcoords: 1,
    viewbox: true,
    desc: false,
  },
  sketch: {
    numberofcolors: 4,
    ltres: 0.4,
    qtres: 0.4,
    pathomit: 4,
    blurradius: 0,
    strokewidth: 1,
    linefilter: false,
    roundcoords: 1,
    viewbox: true,
    desc: false,
  },
  poster: {
    numberofcolors: 6,
    ltres: 1.5,
    qtres: 1.5,
    pathomit: 16,
    blurradius: 3,
    colorquantcycles: 4,
    strokewidth: 0,
    linefilter: true,
    roundcoords: 1,
    viewbox: true,
    desc: false,
  },
  custom: {
    numberofcolors: 16,
    ltres: 1,
    qtres: 1,
    pathomit: 8,
    blurradius: 0,
    strokewidth: 0,
    linefilter: false,
    roundcoords: 1,
    viewbox: true,
    desc: false,
  },
};

export const PRESET_LIST: PresetMeta[] = [
  {
    id: "logo",
    label: "Logo",
    description: "Black & white, crisp edges",
    icon: '<path d="M4 18 L12 4 L20 18 Z" stroke="currentColor" stroke-width="2" fill="none"/>',
  },
  {
    id: "photo",
    label: "Photo",
    description: "Full color, many shades",
    icon: '<rect x="3" y="5" width="18" height="14" rx="2" stroke="currentColor" stroke-width="2" fill="none"/><circle cx="9" cy="11" r="2" fill="currentColor"/><path d="M3 18 L9 12 L14 16 L21 9" stroke="currentColor" stroke-width="2" fill="none"/>',
  },
  {
    id: "illustration",
    label: "Illustration",
    description: "Smooth curves, balanced",
    icon: '<path d="M4 16 C 6 4, 12 4, 12 12 S 18 20, 20 8" stroke="currentColor" stroke-width="2" fill="none"/>',
  },
  {
    id: "sketch",
    label: "Sketch",
    description: "Grayscale with strokes",
    icon: '<path d="M4 18 L8 6 M9 18 L13 6 M14 18 L18 6 M3 12 H20" stroke="currentColor" stroke-width="1.5" fill="none"/>',
  },
  {
    id: "poster",
    label: "Poster",
    description: "Bold, posterized colors",
    icon: '<rect x="3" y="3" width="8" height="8" fill="currentColor"/><rect x="13" y="3" width="8" height="8" fill="currentColor" opacity="0.6"/><rect x="3" y="13" width="8" height="8" fill="currentColor" opacity="0.3"/><rect x="13" y="13" width="8" height="8" fill="currentColor" opacity="0.8"/>',
  },
  {
    id: "custom",
    label: "Custom",
    description: "Tune your own",
    icon: '<circle cx="6" cy="6" r="2" stroke="currentColor" stroke-width="2" fill="none"/><circle cx="18" cy="12" r="2" stroke="currentColor" stroke-width="2" fill="none"/><circle cx="9" cy="18" r="2" stroke="currentColor" stroke-width="2" fill="none"/><path d="M8 6 H21 M3 12 H16 M3 18 H7 M11 18 H21" stroke="currentColor" stroke-width="1.5"/>',
  },
];

export interface FineTuning {
  colors: number;
  detail: number;
  smoothing: number;
  ignoreSmall: number;
  strokeMode: boolean;
}

export const DEFAULT_FINE_TUNING: FineTuning = {
  colors: 16,
  detail: 5,
  smoothing: 0,
  ignoreSmall: 8,
  strokeMode: false,
};

export function buildOptions(preset: PresetId, fine: FineTuning): TracerOptions {
  const base = { ...PRESET_OPTS[preset] };
  if (preset !== "custom") return base;
  const detailMapped = mapDetail(fine.detail);
  return {
    ...base,
    numberofcolors: fine.colors,
    ltres: detailMapped,
    qtres: detailMapped,
    blurradius: fine.smoothing,
    pathomit: fine.ignoreSmall,
    strokewidth: fine.strokeMode ? 1 : 0,
    linefilter: !fine.strokeMode,
  };
}

function mapDetail(value: number): number {
  const clamped = Math.max(0, Math.min(10, value));
  return 2.5 - (clamped / 10) * 2.3;
}
