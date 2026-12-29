/**
 * Share one run of a task between callers that overlap. `isRunning` tells whether
 * the last run is still going: a logout can end it early.
 *
 * With `insist`, the caller needs a run that succeeds. The task starts again when the
 * run it joined resolves with `false`, for example because it began too early.
 */
export function createSingleRun() {
  let current = null;

  const run = ({ task, isRunning, insist = false }) => {
    if (current && isRunning()) {
      const joined = current;
      return insist
        ? joined.then((result) =>
            result === false ? run({ task, isRunning }) : result
          )
        : joined;
    }
    current = task();
    return current;
  };

  return run;
}
