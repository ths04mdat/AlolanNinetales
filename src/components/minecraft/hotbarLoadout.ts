export type HotbarItemId =
  | 'totem'
  | 'sword'
  | 'axe'
  | 'pickaxe'
  | 'shovel'
  | 'spear'
  | 'trident'
  | 'fishing-rod'
  | 'bow'
  | 'firework';

export interface SlotVisualSpec {
  slotKey: string;
  itemId: HotbarItemId;
  itemName: string;
  enchanted: boolean;
  isOffhand?: boolean;
  enchants?: readonly string[];
  handHeading?: string;
  stats: readonly string[];
}

const MAIN = 'When in Main Hand:';
const DMG = 'Attack Damage';
const SPD = 'Attack Speed';
const EFF = 'Efficiency V';
const UNB = 'Unbreaking III';
const MND = 'Mending';

export const HOTBAR_SPECS: readonly SlotVisualSpec[] = [
  { slotKey: 'F', itemId: 'totem', itemName: 'Totem of Undying', enchanted: false, isOffhand: true, handHeading: 'When in Off Hand:', stats: ['Regeneration II (0:45)', 'Absorption II (0:05)'] },
  { slotKey: '1', itemId: 'sword', itemName: 'Netherite Sword', enchanted: true, enchants: ['Sharpness V', 'Looting III', MND], handHeading: MAIN, stats: [`11 ${DMG}`, `1.6 ${SPD}`] },
  { slotKey: '2', itemId: 'axe', itemName: 'Netherite Axe', enchanted: true, enchants: [EFF, 'Silk Touch', MND], handHeading: MAIN, stats: [`10 ${DMG}`, `1 ${SPD}`] },
  { slotKey: '3', itemId: 'pickaxe', itemName: 'Netherite Pickaxe', enchanted: true, enchants: [EFF, 'Fortune III', UNB], handHeading: MAIN, stats: [`6 ${DMG}`, `1.2 ${SPD}`] },
  { slotKey: '4', itemId: 'shovel', itemName: 'Netherite Shovel', enchanted: true, enchants: [EFF, UNB, MND], handHeading: MAIN, stats: [`6.5 ${DMG}`, `1 ${SPD}`] },
  { slotKey: '5', itemId: 'spear', itemName: 'Netherite Spear', enchanted: true, enchants: ['Lunge III', UNB, MND], handHeading: MAIN, stats: [`5 ${DMG}`, `0.87 ${SPD}`] },
  { slotKey: '6', itemId: 'trident', itemName: 'Trident', enchanted: true, enchants: ['Riptide III', 'Impaling V', MND], handHeading: MAIN, stats: [`9 ${DMG}`, `1.1 ${SPD}`] },
  { slotKey: '7', itemId: 'fishing-rod', itemName: 'Fishing Rod', enchanted: true, enchants: ['Luck of the Sea III', 'Lure III', MND], handHeading: MAIN, stats: ['+3 Luck of the Sea', '-15s Bite Wait Time'] },
  { slotKey: '8', itemId: 'bow', itemName: 'Bow', enchanted: true, enchants: ['Power V', 'Flame', 'Infinity'], handHeading: MAIN, stats: ['9–25 Ranged Damage', '1.0s Full Draw'] },
  { slotKey: '9', itemId: 'firework', itemName: 'Firework Rocket', enchanted: false, handHeading: 'Flight Duration: 3', stats: ['Elytra Boost Ready'] },
];

export const SOCIAL_FILL_ORDER = [1, 2, 3, 4, 6, 7, 8, 5, 9, 0] as const;
