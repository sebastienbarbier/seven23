export const LOGIN_NOTICE_KEY = "seven23.login.notice";

function clean(notice) {
  if (!notice || typeof notice !== "object") {
    return null;
  }
  const error = typeof notice.error === "string" ? notice.error.trim() : "";
  const code = typeof notice.code === "string" ? notice.code.trim() : "";
  if (!error && !code) {
    return null;
  }
  return { error: error.slice(0, 500), code: code.slice(0, 80) };
}

export function writeLoginNotice(storage, notice) {
  const value = clean(notice);
  if (!storage || !value) {
    return false;
  }
  try {
    storage.setItem(LOGIN_NOTICE_KEY, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function peekLoginNotice(storage) {
  if (!storage) {
    return null;
  }
  try {
    const raw = storage.getItem(LOGIN_NOTICE_KEY);
    if (!raw) {
      return null;
    }
    return clean(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function takeLoginNotice(storage) {
  const notice = peekLoginNotice(storage);
  if (storage) {
    try {
      storage.removeItem(LOGIN_NOTICE_KEY);
    } catch {
      // Ignore storage that cannot be cleared.
    }
  }
  return notice;
}
