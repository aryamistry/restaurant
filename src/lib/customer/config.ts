/**
 * Customer-side curation. No database field marks a dish as a special, so
 * nothing is called a "Chef's Special" unless you list it here.
 *
 * Add menu item IDs (menu_items.id in Supabase), for example:
 *   export const CHEF_SPECIAL_ITEM_IDS: string[] = ["3f0c…", "91ab…"];
 *
 * While this is empty the app shows "<Mascot>'s Picks" instead.
 */
export const CHEF_SPECIAL_ITEM_IDS: string[] = [];

export const RESTAURANT_DISPLAY_NAME = "SpiceCraft Bistro";

/** Scopes browser storage. Table numbers are used in keys, never QR tokens. */
export const STORAGE_PREFIX = "spicecraft";

export const welcomeSeenKey = (tableNumber: number) =>
  `${STORAGE_PREFIX}:welcome-seen:table-${tableNumber}`;
export const FAVOURITES_KEY = `${STORAGE_PREFIX}:favourites`;
export const COMPANION_MINIMISED_KEY = `${STORAGE_PREFIX}:companion-minimised`;
