import axios from "axios";
import encryption from "../encryption";
import {
  cipherUnlocksData,
  convertRemoteData,
  hasEncryptedData,
  migrateToVault,
  readRemoteData,
  UnreadableDataError,
} from "./migration";

jest.mock("axios");

const RECOVERY = "AAAA-BBBB-CCCC-DDDD-EEEE";
let server;

async function encrypt(cipher, value) {
  await encryption.key(cipher);
  return encryption.encrypt(value);
}

async function decrypt(cipher, value) {
  await encryption.key(cipher);
  return encryption.decrypt(value);
}

function httpError(status, data = {}) {
  return Object.assign(new Error("http"), { response: { status, data } });
}

function migrate() {
  return migrateToVault({
    oldCipher: "old",
    newCipher: "new",
    recoveryKey: RECOVERY,
    userId: "u1",
  });
}

beforeEach(async () => {
  server = {
    fail: null,
    posts: [],
    slots: [],
    onPost: () => {},
    social: await encrypt("old", { nomadlist: "seb" }),
    accounts: [
      { id: 1, preferences: await encrypt("old", { a: 1 }) },
      { id: 2, preferences: "" },
    ],
    categories: [{ id: 3, account: 1, blob: await encrypt("old", { c: 1 }) }],
    changes: [],
    debitscredits: [
      { id: 4, account: 1, blob: await encrypt("old", { t: 1 }) },
      // Shared by somebody else, under a key this user does not have.
      { id: 5, account: 99, blob: await encrypt("theirs", { t: 2 }) },
    ],
  };
  encryption.reset();
  axios.mockImplementation(async ({ url, method, data }) => {
    const name = url.split("/").filter(Boolean)[2];
    if (method === "POST") {
      server.posts.push(data);
      server.onPost(data);
      return { data: {} };
    }
    if (server.fail === name) {
      throw new Error("network");
    }
    if (name === "user") {
      return { data: { social_networks: server.social } };
    }
    if (name === "vault") {
      return {
        data: { has_vault: server.slots.length > 0, key_slots: server.slots },
      };
    }
    return { data: server[name] };
  });
});

test("converts every value the user owns, in one request", async () => {
  await migrate();
  expect(server.posts).toHaveLength(1);
  const [body] = server.posts;
  expect(body.slot.kind).toBe("recovery_key");
  expect(JSON.stringify(body)).not.toContain('"new"');
  expect(body.accounts.map(({ id }) => id)).toEqual([1]);
  expect(body.debitscredits.map(({ id }) => id)).toEqual([4]);
  expect(body.changes).toEqual([]);
  expect(await decrypt("new", body.accounts[0].value)).toEqual({ a: 1 });
  expect(await decrypt("new", body.categories[0].value)).toEqual({ c: 1 });
  expect(await decrypt("new", body.debitscredits[0].value)).toEqual({ t: 1 });
  expect(await decrypt("new", body.social_networks.value)).toEqual({
    nomadlist: "seb",
  });
  expect(body.debitscredits[0].previous).toMatch(/^[0-9a-f]{64}$/);
});

test("sends nothing when one list cannot be read", async () => {
  server.fail = "debitscredits";
  await expect(migrate()).rejects.toThrow("network");
  expect(server.posts).toHaveLength(0);
});

test("sends nothing when one item cannot be opened", async () => {
  server.debitscredits[0].blob = "not-a-jwe";
  const error = await migrate().catch((exception) => exception);
  expect(error).toBeInstanceOf(UnreadableDataError);
  expect(error).toMatchObject({ unreadable: 1, total: 4, wrongKey: false });
  expect(server.posts).toHaveLength(0);
});

test("tells a wrong key from damaged data", async () => {
  const error = await convertRemoteData(
    await readRemoteData(),
    "wrong",
    "new"
  ).catch((exception) => exception);
  expect(error.wrongKey).toBe(true);
});

test("reads the data again when it changed meanwhile", async () => {
  const late = await encrypt("old", { t: 3 });
  server.onPost = () => {
    if (server.posts.length === 1) {
      server.debitscredits.push({ id: 6, account: 1, blob: late });
      throw httpError(409, { code: "data_changed" });
    }
  };
  await migrate();
  expect(server.posts[1].debitscredits.map(({ id }) => id)).toEqual([4, 6]);
});

test("accepts a migration whose answer was lost", async () => {
  server.onPost = ({ slot }) => {
    server.slots = [slot];
    throw new Error("timeout");
  };
  await expect(migrate()).resolves.toBeUndefined();
});

test("does not mistake another device's vault for its own", async () => {
  server.onPost = ({ slot }) => {
    server.slots = [{ ...slot, wrapped_key: "AAAA" }];
    throw httpError(409, { code: "vault_exists" });
  };
  await expect(migrate()).rejects.toMatchObject({ response: { status: 409 } });
});

test("checks a key without any account preferences", async () => {
  server.accounts[0].preferences = "";
  expect(await cipherUnlocksData("old")).toEqual({ ok: true, checked: true });
  expect(await cipherUnlocksData("no")).toEqual({ ok: false, checked: true });
});

test("knows when there is nothing to convert", async () => {
  Object.assign(server, { social: "", categories: [], debitscredits: [] });
  server.accounts = [{ id: 2, preferences: "" }];
  expect(hasEncryptedData(await readRemoteData())).toBe(false);
  expect(await cipherUnlocksData("old")).toEqual({ ok: false, checked: false });
});

test("keeps the first error when the vault cannot be read either", async () => {
  server.onPost = () => {
    server.fail = "vault";
    throw new Error("timeout");
  };
  await expect(migrate()).rejects.toThrow("timeout");
});

test("refuses an answer that is not a list", async () => {
  server.changes = { detail: "maintenance" };
  await expect(migrate()).rejects.toThrow("unexpected answer");
});
