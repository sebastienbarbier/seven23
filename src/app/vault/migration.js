import axios from "axios";
import encryption from "../encryption";
import { unwrapWithSecret, wrapWithSecret } from "./crypto";

// One request carries all the user's data.
const MIGRATION_TIMEOUT = 5 * 60 * 1000;

const LISTS = [
  { name: "accounts", url: "/api/v1/accounts", field: "preferences" },
  { name: "categories", url: "/api/v1/categories", field: "blob" },
  { name: "changes", url: "/api/v1/changes", field: "blob" },
  { name: "debitscredits", url: "/api/v1/debitscredits", field: "blob" },
];

/** The key opens none, or only some, of the stored values. */
export class UnreadableDataError extends Error {
  constructor(unreadable, total) {
    super("The key does not open all the data.");
    this.unreadable = unreadable;
    this.total = total;
    this.wrongKey = unreadable === total;
  }
}

function isEncrypted(value) {
  return typeof value === "string" && value !== "";
}

async function sha256(text) {
  const hash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text)
  );
  return Array.from(new Uint8Array(hash))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Read every encrypted value the user owns. Any failed request rejects: a list
 * that could not be read must not pass for an empty one.
 */
export async function readRemoteData() {
  const [profile, ...lists] = await Promise.all([
    axios({ url: "/api/v1/user/", method: "GET" }),
    ...LISTS.map(({ url }) => axios({ url, method: "GET" })),
  ]);
  if (!lists.every((response) => Array.isArray(response.data))) {
    throw new Error("The server sent an unexpected answer.");
  }
  // Rows of an account shared by somebody else use that person's key.
  const owned = new Set(lists[0].data.map((account) => account.id));
  const data = { social_networks: profile.data.social_networks || "" };
  LISTS.forEach(({ name, field }, index) => {
    data[name] = lists[index].data
      .filter((row) => name === "accounts" || owned.has(row.account))
      .filter((row) => isEncrypted(row[field]))
      .map((row) => ({ id: row.id, value: row[field] }));
  });
  return data;
}

function encryptedValues(data) {
  const values = LISTS.flatMap(({ name }) => data[name]);
  return isEncrypted(data.social_networks)
    ? [...values, { value: data.social_networks }]
    : values;
}

export function hasEncryptedData(data) {
  return encryptedValues(data).length > 0;
}

/**
 * Re-encrypt everything in memory and return the body for
 * `POST /api/v1/vault/migrate/`, without the key slot. Nothing is sent here.
 */
export async function convertRemoteData(data, oldCipher, newCipher) {
  const previousKey = encryption.snapshot();
  try {
    const values = encryptedValues(data);
    await encryption.key(oldCipher);
    const opened = await Promise.allSettled(
      values.map(({ value }) => encryption.decrypt(value))
    );
    const unreadable = opened.filter(({ status }) => status === "rejected");
    if (unreadable.length) {
      throw new UnreadableDataError(unreadable.length, values.length);
    }
    await encryption.key(newCipher);
    const converted = await Promise.all(
      values.map(async ({ id, value }, index) => {
        const item = {
          previous: await sha256(value),
          value: await encryption.encrypt(opened[index].value),
        };
        return id === undefined ? item : { id, ...item };
      })
    );
    const body = {};
    let start = 0;
    LISTS.forEach(({ name }) => {
      body[name] = converted.slice(start, start + data[name].length);
      start += data[name].length;
    });
    body.social_networks = converted[start] || null;
    return body;
  } finally {
    encryption.restore(previousKey);
  }
}

/** Check a key against one stored value. Rejects when nothing can be read. */
export async function cipherUnlocksData(cipher) {
  const [sample] = encryptedValues(await readRemoteData());
  if (!sample) {
    return { ok: false, checked: false };
  }
  const previousKey = encryption.snapshot();
  try {
    await encryption.key(cipher);
    await encryption.decrypt(sample.value);
    return { ok: true, checked: true };
  } catch {
    return { ok: false, checked: true };
  } finally {
    encryption.restore(previousKey);
  }
}

async function sendMigration(slot, oldCipher, newCipher) {
  const data = await readRemoteData();
  const body = await convertRemoteData(data, oldCipher, newCipher);
  await axios({
    url: "/api/v1/vault/migrate/",
    method: "POST",
    data: { slot, ...body },
    timeout: MIGRATION_TIMEOUT,
  });
}

/** True when the server holds a vault that this recovery key opens. */
async function vaultWasSaved(newCipher, recoveryKey, userId) {
  try {
    const vault = await axios({ url: "/api/v1/vault/", method: "GET" });
    const opened = await Promise.allSettled(
      vault.data.key_slots
        .filter((slot) => slot.kind === "recovery_key")
        .map((slot) => unwrapWithSecret(slot, recoveryKey, userId))
    );
    return opened.some(({ value }) => value === newCipher);
  } catch {
    return false;
  }
}

/**
 * Convert all data from the old key to `newCipher`, and store `newCipher`
 * wrapped with the recovery key. The server applies both or neither, so a
 * failure or a closed tab leaves the data under the old key.
 */
export async function migrateToVault(options) {
  const { oldCipher, newCipher, recoveryKey, userId } = options;
  const wrapped = await wrapWithSecret(
    newCipher,
    recoveryKey,
    "recovery_key",
    undefined,
    userId
  );
  const slot = { ...wrapped, label: "Recovery key", credential_id: "" };
  try {
    await sendMigration(slot, oldCipher, newCipher).catch((error) => {
      // Another device saved something in between. Convert that too.
      if (error?.response?.data?.code !== "data_changed") {
        throw error;
      }
      return sendMigration(slot, oldCipher, newCipher);
    });
  } catch (error) {
    // The answer can get lost after the server saved everything.
    if (!(await vaultWasSaved(newCipher, recoveryKey, userId))) {
      throw error;
    }
  }
}
