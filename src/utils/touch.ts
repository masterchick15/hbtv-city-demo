/** True on phones and tablets, where keyboard instructions don't apply.
 *  Some Android phones (e.g. Samsung with S Pen) and in-app browsers report a "fine" pointer,
 *  so a touch screen with a small short side also counts. */
export const touch = typeof matchMedia !== 'undefined' && (
  matchMedia('(pointer: coarse)').matches ||
  (navigator.maxTouchPoints > 0 && Math.min(screen.width, screen.height) <= 820)
)
if (touch) document.documentElement.classList.add('is-touch')
