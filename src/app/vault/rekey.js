import axios from "axios";
import encryption from "../encryption";

const COLLECTIONS = [
  { list: "/api/v1/accounts", field: "preferences", write: "patch" },
  { list: "/api/v1/categories", field: "blob", write: "put" },
  { list: "/api/v1/changes", field: "blob", write: "put" },
  { list: "/api/v1/debitscredits", field: "blob", write: "put" },
];

async function recode(value, oldCipher, newCipher) {
  if (typeof value !== "string" || !value) {
    return value;
  }
  await encryption.key(oldCipher);
  const plain = await encryption.decrypt(value);
  await encryption.key(newCipher);
  return encryption.encrypt(plain);
}

async function writeBack(collection, items) {
  if (collection.write === "patch") {
    for (const item of items) {
      await axios({
        url: collection.list + "/" + item.id,
        method: "PATCH",
        data: { [collection.field]: item[collection.field] },
      });
    }
    return;
  }
  await axios({
    url: collection.list,
    method: "PUT",
    data: items,
  });
}

/**
 * Re-encrypt remote blobs under a new random cipher.
 * The old ciphertext is restored if an upload fails.
 */
export async function rekeyRemoteData(oldCipher, newCipher) {
  for (const collection of COLLECTIONS) {
    let original;
    try {
      const response = await axios({ url: collection.list, method: "GET" });
      original = Array.isArray(response.data) ? response.data : [];
    } catch {
      continue;
    }
    const next = [];
    for (const item of original) {
      const copy = Object.assign({}, item);
      if (typeof copy[collection.field] === "string") {
        copy[collection.field] = await recode(
          copy[collection.field],
          oldCipher,
          newCipher
        );
      }
      next.push(copy);
    }
    try {
      await writeBack(collection, next);
    } catch (exception) {
      await writeBack(collection, original);
      throw exception;
    }
  }
  await encryption.key(newCipher);
}
