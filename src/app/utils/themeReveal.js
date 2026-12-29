/**
 * Apply a change of theme behind a circle that opens from the clicked element, like
 * on seven23.io. The colors change at once where the browser cannot animate, or
 * when the user asked for less motion.
 */
export function themeReveal(event, apply) {
  const root = document.documentElement;
  if (
    !document.startViewTransition ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    apply();
    return Promise.resolve();
  }

  // A click from the keyboard has no position: open from the middle of the element.
  const mouse = event.nativeEvent || event;
  const box = event.currentTarget.getBoundingClientRect();
  const x = mouse.detail ? mouse.clientX : box.left + box.width / 2;
  const y = mouse.detail ? mouse.clientY : box.top + box.height / 2;
  root.style.setProperty("--reveal-x", `${x}px`);
  root.style.setProperty("--reveal-y", `${y}px`);

  // The other CSS transitions would fade the old colors inside the circle.
  root.classList.add("theme-reveal");
  const done = () => root.classList.remove("theme-reveal");
  return document.startViewTransition(apply).finished.then(done, done);
}
