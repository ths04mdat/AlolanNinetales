export interface EmailPalette {
  readonly inkPrimary: string;
  readonly inkSecondary: string;
  readonly inkMuted: string;
  readonly chalkBorder: string;
  readonly overworldSurface: string;
  readonly recessedSlot: string;
  readonly recessedShadow: string;
  readonly recessedHighlight: string;
  readonly emptySlotNumber: string;
  readonly amber: string;
  readonly amberInk: string;
  readonly amberSoft: string;
  readonly soulCyan: string;
  readonly soulMid: string;
  readonly soulCore: string;
  readonly soulInk: string;
  readonly soulSoft: string;
  readonly xpLime: string;
  readonly xpInk: string;
  readonly emerald: string;
  readonly emeraldMid: string;
  readonly emeraldInk: string;
  readonly emeraldSoft: string;
  readonly lilac: string;
  readonly lilacInk: string;
  readonly lilacSoft: string;
  readonly oakBark: string;
  readonly oakFrame: string;
  readonly oakHighlight: string;
  readonly oakLeather: string;
  readonly ironDark: string;
  readonly ironSlate: string;
  readonly ironBar: string;
  readonly craftLight: string;
  readonly craftMid: string;
  readonly craftGrid: string;
}

export interface ActiveOverworldSlot {
  readonly slot: number;
  readonly code: string;
  readonly label: string;
  readonly url: string;
  readonly accent: string;
  readonly bg: string;
  readonly ink: string;
  readonly selected?: true;
  readonly empty?: undefined;
}

export interface EmptyOverworldSlot {
  readonly slot: number;
  readonly empty: true;
}

export type OverworldSlot = ActiveOverworldSlot | EmptyOverworldSlot;

export interface WorkLink {
  readonly label: string;
  readonly href: string;
  readonly color: string;
  readonly external: boolean;
}

export interface PixelGridResult {
  html: string;
  width: number;
  height: number;
  cellCount: number;
  rowColSums: number[];
}

export interface BuildPayload {
  overworld: string;
  work: string;
}

export interface BuildAllOptions {
  write?: boolean;
}

export interface BuildAllResult {
  overworld: string;
  work: string;
  workbench: string;
}

export const PALETTE: Readonly<EmailPalette>;
export const OVERWORLD_SLOTS: readonly OverworldSlot[];
export const WORK_LINKS: readonly WorkLink[];

export function compressPixelGrid(
  rows: readonly string[],
  colorMap: Readonly<Record<string, string>>,
  pixelSize?: number,
): PixelGridResult;

export function buildOverworldSignature(): string;
export function buildWorkSignature(): string;
export function buildWorkbenchHtml(payload: BuildPayload): string;
export function buildAll(options?: BuildAllOptions): BuildAllResult;
