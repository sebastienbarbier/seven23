/** The shell sent a session the app can restore. */
export function isSignedIn(settings) {
  return Boolean(settings && settings.accessToken && settings.user);
}

/**
 * After a late sign-in, the shell sends the token a moment before the user.
 * Restoring from that message would open a session that belongs to nobody.
 */
export function isPartialSession(settings) {
  return Boolean(settings && settings.accessToken && !settings.user);
}
