// Growing up: how much care (xp) it takes to become a kid and a grown-up.
// Pure numbers, no imports: the save code and its tests read this too.
// Changing these needs a save migration (see MIGRATIONS in engine/save.js),
// or dinosaurs that were already big would shrink.
export const XP_KID = 20;
export const XP_ADULT = 80;
/** 0 baby · 1 kid · 2 grown-up */
export const stageForXp = (xp) => (xp >= XP_ADULT ? 2 : xp >= XP_KID ? 1 : 0);
