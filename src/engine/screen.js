// Phones and the way they are held (#70). A browser may only lock the screen's orientation in full
// screen, and only some can (Chrome on Android; an iPhone cannot do either). So on a phone the tap on
// the start screen asks for full screen held sideways: where that works the picture turns and the
// browser's bars (which a small hand taps by mistake) are gone; where it does not, nothing happens and
// he turns it himself: phones are played sideways only (owner, #84). Held upright, main.js shows a
// picture of a phone turning (no words) and the game waits behind it (Game.setTurned).

/** A phone: a touch screen whose short side is under 560 px (the same line as the park of three). */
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
