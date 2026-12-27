/** A stuck worker must not keep the user signed in. */
export const CLEAR_TIMEOUT = 5000;

/** Let the host copy the home address before it reads where to come back. */
export const HOST_ROUTE_DELAY = 100;

function wait(delay) {
  return new Promise((resolve) => setTimeout(resolve, delay));
}

/**
 * The shell answers a sign-out by leaving the page, and comes back to the
 * address it was showing. Local data must be gone, saved as gone, and the app
 * back home before `leave` asks for it.
 */
export async function signOutInOrder({ clear, commit, save, goHome, leave }) {
  await Promise.race([
    Promise.resolve().then(clear).catch(console.error),
    wait(CLEAR_TIMEOUT),
  ]);
  try {
    commit();
    goHome();
    await save();
    await wait(HOST_ROUTE_DELAY);
  } catch (exception) {
    console.error(exception);
  } finally {
    leave();
  }
}
