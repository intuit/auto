/** A color in auto's label palette */
export interface PaletteColor {
  /** The name shown in the color picker */
  name: string;
  /** The color, as `#rrggbb` */
  hex: string;
}

/**
 * The color for each group of labels. The default labels take their color from
 * their group, and the label palette includes every group's color.
 */
export const colorPalette = {
  major: "#c5000b",
  minor: "#f1a60e",
  patch: "#870048",
  skip: "#bf5416",
  /**
   * For low value labels (grey)
   *
   * release, internal, dependencies
   */
  notes: "#cfd3d7",
  /**
   * Core code changes that improve functionality (teal)
   *
   * performance
   */
  improvements: "#a2eeef",
  /**
   * Repo maintenance that doesn't impact core functionality (pink)
   *
   * documentation, tests
   */
  maintenance: "#f4b2d8",
} as const satisfies Record<string, string>;

/**
 * The colors `auto init` offers for labels: every group's color, plus a few
 * more. The order is the picker's order, the tie-break for a new label's
 * starting color, and what a label's name hashes into.
 */
export const labelPalette: readonly PaletteColor[] = [
  { name: "Red", hex: colorPalette.major },
  { name: "Orange", hex: colorPalette.skip },
  { name: "Amber", hex: colorPalette.minor },
  { name: "Green", hex: "#1F883D" },
  { name: "Teal", hex: colorPalette.improvements },
  { name: "Blue", hex: "#1F6FEB" },
  { name: "Purple", hex: "#7B3FC4" },
  { name: "Magenta", hex: colorPalette.patch },
  { name: "Pink", hex: colorPalette.maintenance },
  { name: "Peach", hex: "#FFC9B5" },
  { name: "Sky", hex: "#B6D7F5" },
  { name: "Grey", hex: colorPalette.notes },
];

/** Whether two colors are the same, ignoring case */
const sameColor = (a?: string, b?: string) =>
  a !== undefined && b !== undefined && a.toLowerCase() === b.toLowerCase();

/** The palette entry for a color, if it's in the palette */
export const findPaletteColor = (color?: string) =>
  labelPalette.find((entry) => sameColor(entry.hex, color));

/** FNV-1a, 32-bit */
function hash(text: string) {
  let value = 0x811c9dc5;

  for (let i = 0; i < text.length; i++) {
    value ^= text.charCodeAt(i);
    value = Math.imul(value, 0x01000193) >>> 0;
  }

  return value;
}

/**
 * The palette color for a label that has no color, the same every time for
 * the same name. Case doesn't matter, because labels are matched without it.
 */
export function paletteColorFor(name: string) {
  return labelPalette[hash(name.toLowerCase()) % labelPalette.length]!.hex;
}

/** The palette color the fewest labels use, the earliest one on a tie */
export function leastUsedColor(labels: ReadonlyArray<{ color?: string }>) {
  const uses = (hex: string) =>
    labels.filter((label) => sameColor(label.color, hex)).length;

  return labelPalette.reduce((least, entry) =>
    uses(entry.hex) < uses(least.hex) ? entry : least
  ).hex;
}
