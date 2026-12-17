// Phones and the way they are held (#70). A browser may only lock the screen's orientation in full
// screen, and only some can (Chrome on Android; an iPhone cannot do either). So on a phone the tap on
// the start screen asks for full screen held sideways: where that works the picture turns and the
// browser's bars (which a small hand taps by mistake) are gone; where it does not, nothing happens and
// he turns it himself: phones are played sideways only (owner, #84). Held upright, main.js shows a
// picture of a phone turning (no words) and the game waits behind it (Game.setTurned).

/** A phone: a touch screen whose short side is under 560 px (the same line as the park of three). The device's screen, not the window: World._frame's "how much of a phone" is the window's, on purpose (notes/architecture.md, "Four lines for a phone"). */
export function isPhone() {
  const s = Math.min(window.screen?.width ?? innerWidth, window.screen?.height ?? innerHeight);
  return s < 560 && !!window.matchMedia?.('(pointer: coarse)').matches;
}

/** Can this browser go full screen at all (a grown-up's switch is only shown where it can)? */
export const canFullscreen = () => !!document.documentElement.requestFullscreen;

/**
 * Full screen, held sideways. Must be called from inside a tap (the browser's rule). Quietly does
 * nothing where it is not allowed or not possible.
 */
export function goSideways() {
  const de = document.documentElement;
  if (!de.requestFullscreen || document.fullscreenElement) return;
  try {
    de.requestFullscreen({ navigationUI: 'hide' })
      .then(() => screen.orientation?.lock?.('landscape'))
      .catch(() => {});
  } catch { /* an old browser: fine */ }
}

/** Is the page in full screen now? */
export const isFullscreen = () => !!document.fullscreenElement;

/** Full screen on or off: on goes sideways too where it can (call it from a release: the browser's rule). */
export function toggleFullscreen() {
  if (document.fullscreenElement) { try { document.exitFullscreen?.()?.catch?.(() => {}); } catch { /* fine */ } return; }
  goSideways();
}

/**
 * A grown-up's button (owner, December 2026): only a press held for `ms` counts, so a three-year-old's
 * tap does nothing. A ring fills while it is held (css `.hold`), turns yellow when it is enough
 * (`.armed`), and the action runs on the release: on a phone a browser allows full screen only from a
 * finger lifting, not from a timer while it is still down. Let go early: `onShort` (a hint), nothing else.
 */
export function holdToAct(b, action, { ms = 1300, onShort = null, quick = null } = {}) {
  let t0 = 0, armed = false, down = false, timer = null, fast = false;
  const reset = () => { clearTimeout(timer); timer = null; down = false; armed = false; fast = false; b.classList.remove('holding', 'armed'); };
  b.addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation();
    reset(); down = true; t0 = performance.now();
    if (quick?.()) { fast = true; return; } // (quick: this time a plain tap does it, e.g. into full screen; only the way back needs the hold)
    b.classList.add('holding');
    timer = setTimeout(() => { armed = true; b.classList.add('armed'); }, ms);
  });
  b.addEventListener('pointerup', (e) => {
    e.preventDefault(); e.stopPropagation();
    if (!down) return;
    const held = performance.now() - t0, ok = fast || armed || held >= ms, short = held < 600; // (the time held decides: a busy page can fire the timer late)
    reset();
    if (ok) action(); else if (short) onShort?.();
  });
  for (const n of ['pointercancel', 'pointerleave']) b.addEventListener(n, reset);
  b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); });
  b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); action(); } });
}
