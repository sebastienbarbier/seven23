/**
 * Shellui appearance.colorScheme is "light", "dark", or "system".
 * appearance.mode is the resolved "light" or "dark" value.
 * Seven23 only stores the resolved mode.
 */
export function resolvedColorMode(appearance, prefersDark) {
  if (!appearance || typeof appearance !== "object") {
    return null;
  }
  const scheme = appearance.colorScheme;
  if (scheme === "light" || scheme === "dark") {
    return scheme;
  }
  if (scheme === "system") {
    if (typeof prefersDark === "boolean") {
      return prefersDark ? "dark" : "light";
    }
  }
  if (appearance.mode === "light" || appearance.mode === "dark") {
    return appearance.mode;
  }
  return null;
}

/**
 * Keep the theme name and colors the shell already sent, and set the scheme.
 * An explicit light or dark choice also sets the resolved mode.
 */
export function appearanceWithColorScheme(appearance, colorScheme) {
  const next = Object.assign({}, appearance || {}, { colorScheme });
  if (colorScheme === "light" || colorScheme === "dark") {
    next.mode = colorScheme;
  }
  return next;
}

/**
 * After a choice made in the app, the shell can send its previous setting once more
 * before it confirms the new one. Following it would flash the old colors.
 */
export function createChoiceGuard(delay = 2000, now = Date.now) {
  let choice = null;
  let until = 0;
  return {
    expect(colorScheme) {
      choice = colorScheme;
      until = now() + delay;
    },
    isOutdated(appearance) {
      if (choice === null) {
        return false;
      }
      if (appearance.colorScheme === choice || now() >= until) {
        choice = null;
        return false;
      }
      return true;
    },
  };
}
