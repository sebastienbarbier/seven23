import { bytesToB64, b64ToBytes, randomBytes } from "./crypto";

const textEncoder = new TextEncoder();

export async function passkeyPrfAvailable() {
  if (
    typeof window === "undefined" ||
    !window.PublicKeyCredential ||
    typeof PublicKeyCredential.getClientCapabilities !== "function"
  ) {
    return false;
  }
  try {
    const capabilities = await PublicKeyCredential.getClientCapabilities();
    return Boolean(capabilities && capabilities.prf);
  } catch {
    return false;
  }
}

function prfBytes(credential) {
  const results =
    credential.getClientExtensionResults &&
    credential.getClientExtensionResults();
  const first =
    results && results.prf && results.prf.results && results.prf.results.first;
  if (!first) {
    return null;
  }
  return new Uint8Array(first);
}

export async function enrollPasskey({ userId, userName, prfSalt }) {
  const credential = await navigator.credentials.create({
    publicKey: {
      challenge: randomBytes(32),
      rp: { name: "Seven23" },
      user: {
        id: textEncoder.encode(String(userId || "seven23")),
        name: userName || "Seven23",
        displayName: userName || "Seven23",
      },
      pubKeyCredParams: [
        { type: "public-key", alg: -7 },
        { type: "public-key", alg: -257 },
      ],
      authenticatorSelection: {
        residentKey: "preferred",
        userVerification: "required",
      },
      timeout: 60000,
      extensions: {
        prf: { eval: { first: prfSalt } },
      },
    },
  });
  const prf = prfBytes(credential);
  if (!prf) {
    throw new Error(
      "This browser did not return a passkey secret. Use a vault passphrase instead."
    );
  }
  return {
    credentialId: bytesToB64(new Uint8Array(credential.rawId)),
    prf,
  };
}

export async function unlockPasskey(credentialId, prfSalt) {
  const assertion = await navigator.credentials.get({
    publicKey: {
      challenge: randomBytes(32),
      allowCredentials: [
        {
          type: "public-key",
          id: b64ToBytes(credentialId),
        },
      ],
      userVerification: "required",
      timeout: 60000,
      extensions: {
        prf: { eval: { first: prfSalt } },
      },
    },
  });
  const prf = prfBytes(assertion);
  if (!prf) {
    throw new Error("This passkey did not return a secret for the vault.");
  }
  return prf;
}
