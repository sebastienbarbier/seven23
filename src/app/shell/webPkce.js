/**
 * PKCE storage that matches @shellui/core `webPkce` (0.10.3).
 *
 * The host callback reads `shellui.auth.pkce.magic.<flowId>` from localStorage.
 * Magic links open in a new tab, so the verifier cannot live in sessionStorage.
 * The verifier never goes in the URL. Only `shellui_pkce_flow` does.
 */

export const WEB_PKCE_FLOW_PARAM = "shellui_pkce_flow";
const SESSION_PREFIX = "shellui.auth.pkce.";
const MAGIC_LINK_PREFIX = "shellui.auth.pkce.magic.";
const MAGIC_LINK_MAX_AGE_MS = 15 * 60 * 1000;
const OAUTH_MAX_AGE_MS = 30 * 60 * 1000;
const FLOW_ID_PATTERN = /^[mo][0-9a-f]{32}$/;

function bytesToHex(bytes) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(
    ""
  );
}

function base64UrlEncode(bytes) {
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function randomFlowId(kind) {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return (kind === "magic_link" ? "m" : "o") + bytesToHex(bytes);
}

async function sha256(bytes) {
  const subtle = globalThis.crypto && globalThis.crypto.subtle;
  if (subtle && subtle.digest) {
    return new Uint8Array(await subtle.digest("SHA-256", bytes));
  }
  throw new Error("SHA-256 is not available in this browser.");
}

async function createPkcePair() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  const verifier = base64UrlEncode(bytes);
  const digest = await sha256(new TextEncoder().encode(verifier));
  return { verifier, challenge: base64UrlEncode(digest) };
}

function stores(storage) {
  if (!storage) {
    return {
      local: globalThis.localStorage,
      session: globalThis.sessionStorage,
    };
  }
  return {
    local: storage.localStorage,
    session: storage.sessionStorage,
  };
}

function write(store, key, value) {
  if (!store) {
    return false;
  }
  try {
    store.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function readAndRemove(store, key, maxAgeMs) {
  if (!store) {
    return null;
  }
  try {
    const raw = store.getItem(key);
    if (!raw) {
      return null;
    }
    store.removeItem(key);
    const parsed = JSON.parse(raw);
    if (
      !parsed ||
      typeof parsed.verifier !== "string" ||
      typeof parsed.createdAt !== "number"
    ) {
      return null;
    }
    if (Date.now() - parsed.createdAt > maxAgeMs) {
      return null;
    }
    return {
      verifier: parsed.verifier,
      redirectTo:
        typeof parsed.redirectTo === "string" ? parsed.redirectTo : null,
    };
  } catch {
    return null;
  }
}

function pruneMagicLink(store) {
  if (
    !store ||
    typeof store.length !== "number" ||
    typeof store.key !== "function"
  ) {
    return;
  }
  try {
    for (let index = store.length - 1; index >= 0; index -= 1) {
      const key = store.key(index);
      if (!key || key.indexOf(MAGIC_LINK_PREFIX) !== 0) {
        continue;
      }
      try {
        const parsed = JSON.parse(store.getItem(key) || "");
        if (Date.now() - parsed.createdAt <= MAGIC_LINK_MAX_AGE_MS) {
          continue;
        }
      } catch {
        // Drop unreadable entries.
      }
      store.removeItem(key);
    }
  } catch {
    // Ignore storage that cannot be enumerated.
  }
}

export function isMagicLinkFlowId(flowId) {
  return Boolean(
    flowId && flowId.charAt(0) === "m" && FLOW_ID_PATTERN.test(flowId)
  );
}

/**
 * Create a verifier and append its flow id to `redirectTo`.
 * `storage` is `{ localStorage, sessionStorage }` for tests.
 */
export async function prepareWebPkce(redirectTo, kind, storage) {
  const pair = await createPkcePair();
  const flowId = randomFlowId(kind === "magic_link" ? "magic_link" : "oauth");
  const url = new URL(redirectTo);
  url.searchParams.set(WEB_PKCE_FLOW_PARAM, flowId);
  const finalRedirectTo = url.toString();
  const entry = {
    verifier: pair.verifier,
    createdAt: Date.now(),
    redirectTo: finalRedirectTo,
  };
  const box = stores(storage);
  if (kind === "magic_link") {
    pruneMagicLink(box.local);
    if (!write(box.local, MAGIC_LINK_PREFIX + flowId, entry)) {
      throw new Error("This browser blocked sign-in storage.");
    }
  } else if (!write(box.session, SESSION_PREFIX + flowId, entry)) {
    throw new Error("This browser blocked sign-in storage.");
  }
  return {
    flowId,
    challenge: pair.challenge,
    redirectTo: finalRedirectTo,
  };
}

export function takeWebPkceFlow(flowId, storage) {
  const id = typeof flowId === "string" ? flowId.trim() : "";
  if (!FLOW_ID_PATTERN.test(id)) {
    return null;
  }
  const box = stores(storage);
  if (isMagicLinkFlowId(id)) {
    return readAndRemove(
      box.local,
      MAGIC_LINK_PREFIX + id,
      MAGIC_LINK_MAX_AGE_MS
    );
  }
  return readAndRemove(box.session, SESSION_PREFIX + id, OAUTH_MAX_AGE_MS);
}

export function clearWebPkce(flowId, storage) {
  takeWebPkceFlow(flowId, storage);
}
