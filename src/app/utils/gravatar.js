/**
 * Gravatar image for an email address, or "" when it cannot be built.
 * `d=404` makes an address without a Gravatar fail to load, so the avatar falls
 * back to the initial.
 */
export async function gravatarUrl(email) {
  const address = String(email || "")
    .trim()
    .toLowerCase();
  const subtle = globalThis.crypto && globalThis.crypto.subtle;
  if (!address || !subtle) {
    return "";
  }
  const digest = await subtle.digest(
    "SHA-256",
    new TextEncoder().encode(address)
  );
  const hash = Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
  return `https://www.gravatar.com/avatar/${hash}?s=80&d=404`;
}
