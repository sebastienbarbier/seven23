import {
  forgetLegacyKey,
  forgetLegacyKeyOf,
  keepLegacyKey,
  readLegacyKey,
} from "./legacyKey";

let values;
const storage = {
  getItem: (name) => (name in values ? values[name] : null),
  setItem: (name, value) => {
    values[name] = value;
  },
  removeItem: (name) => {
    delete values[name];
  },
};

function persist(user) {
  values["persist:root"] = JSON.stringify({ user: JSON.stringify(user) });
}

beforeEach(() => {
  values = {};
});

test("keeps the 2.x key after the state is rewritten without it", () => {
  persist({ cipher: "old-key", profile: { email: "me@x.io" } });
  keepLegacyKey(storage);
  persist({ profile: { email: "me@x.io" } });
  keepLegacyKey(storage);
  expect(readLegacyKey(storage)).toBe("old-key");
  forgetLegacyKey(storage);
  expect(readLegacyKey(storage)).toBe("");
});

test("stores nothing without a 2.x key", () => {
  keepLegacyKey(storage);
  persist({ cipher: null });
  keepLegacyKey(storage);
  values["persist:root"] = "{";
  keepLegacyKey(storage);
  expect(Object.keys(values)).toEqual(["persist:root"]);
});

test("only the owner's vault makes the key useless", () => {
  persist({ cipher: "old-key", profile: { email: "Me@x.io" } });
  keepLegacyKey(storage);
  forgetLegacyKeyOf(storage, "other@x.io");
  forgetLegacyKeyOf(storage, undefined);
  expect(readLegacyKey(storage)).toBe("old-key");
  forgetLegacyKeyOf(storage, "me@x.io");
  expect(readLegacyKey(storage)).toBe("");
});

test("keeps the key when the 2.x profile has no email", () => {
  persist({ cipher: "old-key", profile: null });
  keepLegacyKey(storage);
  forgetLegacyKeyOf(storage, "me@x.io");
  expect(readLegacyKey(storage)).toBe("old-key");
});
