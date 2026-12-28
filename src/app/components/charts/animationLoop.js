/**
 * Repeat `step` every `duration` ms, with one loop at most. A hidden tab runs
 * timers but draws no frames, so D3 transitions would pile up and freeze the
 * page on return. Steps are skipped until the tab is visible again.
 */
export function createAnimationLoop(
  duration,
  isHidden = () => document.hidden
) {
  let timer = null;

  const stop = () => {
    clearTimeout(timer);
    timer = null;
  };

  const start = (step) => {
    stop();
    const run = () => {
      timer = setTimeout(run, duration);
      if (!isHidden()) {
        step();
      }
    };
    run();
  };

  return { start, stop };
}
