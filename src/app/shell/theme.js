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
